package server

import (
	"container/list"
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/rom/supersudoku/internal/campaign"
	"github.com/rom/supersudoku/internal/sudoku"
)

// puzzleService generates puzzles on demand, deduplicates simultaneous
// requests for the same puzzle, limits concurrent generations and keeps an
// LRU cache of the encoded results.
type puzzleService struct {
	mu       sync.Mutex
	size     int
	lru      *list.List // of *cached, most recent first
	byKey    map[string]*list.Element
	inflight map[string]*call
	sem      chan struct{}
	gen      func(variant, difficulty string, seed int64) (*sudoku.Puzzle, error)
}

type cached struct {
	key  string
	body []byte
}

type call struct {
	done chan struct{}
	body []byte
	err  error
}

func newPuzzleService(cacheSize, workers int) *puzzleService {
	return &puzzleService{size: cacheSize, lru: list.New(), byKey: map[string]*list.Element{},
		inflight: map[string]*call{}, sem: make(chan struct{}, workers), gen: sudoku.Generate}
}

func puzzleKey(v, d string, seed int64) string {
	return v + "/" + d + "/" + strconv.FormatInt(seed, 10)
}

// cachedBody returns a cached puzzle, if any.
func (p *puzzleService) cachedBody(key string) ([]byte, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if e, ok := p.byKey[key]; ok {
		p.lru.MoveToFront(e)
		return e.Value.(*cached).body, true
	}
	return nil, false
}

// get returns the JSON of a puzzle, generating it when needed.
func (p *puzzleService) get(ctx context.Context, v, d string, seed int64) ([]byte, error) {
	key := puzzleKey(v, d, seed)
	if b, ok := p.cachedBody(key); ok {
		return b, nil
	}
	p.mu.Lock()
	if c, ok := p.inflight[key]; ok {
		p.mu.Unlock()
		select {
		case <-c.done:
			return c.body, c.err
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
	c := &call{done: make(chan struct{})}
	p.inflight[key] = c
	p.mu.Unlock()

	go func() { // generation continues even if this client goes away
		defer close(c.done)
		p.sem <- struct{}{}
		defer func() { <-p.sem }()
		pz, err := p.gen(v, d, seed)
		if err == nil {
			c.body, err = json.Marshal(pz)
		}
		c.err = err
		p.mu.Lock()
		delete(p.inflight, key)
		if err == nil && p.size > 0 {
			p.byKey[key] = p.lru.PushFront(&cached{key: key, body: c.body})
			for p.lru.Len() > p.size {
				old := p.lru.Remove(p.lru.Back()).(*cached)
				delete(p.byKey, old.key)
			}
		}
		p.mu.Unlock()
	}()
	select {
	case <-c.done:
		return c.body, c.err
	case <-ctx.Done():
		return nil, ctx.Err()
	}
}

// pregenerate fills the cache with the campaign at one difficulty, one
// puzzle at a time, so that players never wait for a campaign level.
func (p *puzzleService) pregenerate(ctx context.Context, difficulty string, log *slog.Logger) {
	start := time.Now()
	for _, l := range campaign.Levels {
		if ctx.Err() != nil {
			return
		}
		if _, err := p.get(ctx, l.Variant, campaign.Grade(l, difficulty), campaign.Seed(l.N)); err != nil {
			log.Warn("pregenerating puzzle", "level", l.N, "err", err)
		}
	}
	log.Info("campaign puzzles ready", "difficulty", difficulty, "took", time.Since(start).Round(time.Millisecond))
}

// handlePuzzle serves GET /api/puzzle?variant=classic&difficulty=normal&seed=123.
func (s *Server) handlePuzzle(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	v, d := q.Get("variant"), q.Get("difficulty")
	seed, err := strconv.ParseInt(q.Get("seed"), 10, 64)
	if _, ok := sudoku.Lookup(v); !ok || sudoku.DifficultyIndex(d) < 0 || err != nil || seed < 0 || seed > 1<<40 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "need variant, difficulty and seed (0..2^40)"})
		return
	}
	key := puzzleKey(v, d, seed)
	if _, ok := s.puzzles.cachedBody(key); !ok {
		if !s.puzzleLimiter.allow(s.clientIP(r).String()) {
			w.Header().Set("Retry-After", "60")
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "too many new puzzles, try again in a minute"})
			return
		}
	}
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	body, err := s.puzzles.get(ctx, v, d, seed)
	if err != nil {
		s.log.Warn("puzzle", "variant", v, "difficulty", d, "seed", seed, "err", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "could not make the puzzle"})
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "private, max-age=3600")
	w.Write(body)
}

// Pregenerate starts warming the puzzle cache (see config.Puzzles).
func (s *Server) Pregenerate(ctx context.Context) {
	if s.cfg.Puzzles.Pregenerate && s.cfg.Puzzles.CacheSize >= len(campaign.Levels) {
		go s.puzzles.pregenerate(ctx, s.cfg.Game.DefaultDifficulty, s.log)
	}
}
