// Package scores keeps the SuperSudoku top-10 lists, one per difficulty, in a
// JSON file that is replaced atomically on every change.
//
// The campaign is played in the browser, so the server cannot replay a run.
// Instead every submission is checked for plausibility: the score may not
// exceed what a flawless run up to the submitted level could earn
// (MaxScore), and wins, losses and playing time must fit the level.
package scores

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
)

// Campaign constants shared with the client (web/js/campaign.js).
const (
	// Levels is the number of campaign levels; every 10th is a boss and
	// level 40 the megaboss.
	Levels = 40
	// MaxHearts is the most hearts (lives) a player can have left after a
	// level; each one left is worth HeartBonus points.
	MaxHearts  = 6
	HeartBonus = 25
	// FlawlessBonus is awarded for a level solved without a mistake.
	FlawlessBonus = 100
	// MaxTimeBonus is the most a fast solve earns (falling to 0 at the
	// level's par time).
	MaxTimeBonus = 200
	// HintCost is subtracted (after the multiplier) for every hint used.
	HintCost = 20

	maxSeconds = 30 * 24 * 3600
	maxLosses  = 10000
	// minSecondsPerLevel: no level can honestly be won faster.
	minSecondsPerLevel = 10
)

// Multipliers scale level scores by difficulty.
var Multipliers = map[string]float64{
	"super-easy": 0.5,
	"easy":       0.75,
	"normal":     1,
	"hard":       1.5,
	"super-hard": 2,
	"insane":     3,
}

// IsBoss reports whether a level is a boss level (10, 20, 30 and the
// megaboss at 40).
func IsBoss(level int) bool { return level > 0 && level%10 == 0 }

// LevelBase is the points for winning a level before bonuses:
// 100 + 20 per level, doubled for bosses.
func LevelBase(level int) int64 {
	b := int64(100 + 20*level)
	if IsBoss(level) {
		b *= 2
	}
	return b
}

// LevelMax is the most a single level can be worth before the difficulty
// multiplier: the base plus every heart left, the flawless and time bonuses.
func LevelMax(level int) int64 {
	return LevelBase(level) + HeartBonus*MaxHearts + FlawlessBonus + MaxTimeBonus
}

// LevelScore is the client's formula for one solved level (web/js/campaign.js):
//
//	max(0, round(mult * (base + 25*heartsLeft + (flawless ? 100 : 0) + timeBonus)) - 20*hints)
func LevelScore(level int, difficulty string, heartsLeft int, flawless bool, timeBonus, hints int) int64 {
	pts := LevelBase(level) + HeartBonus*int64(min(max(heartsLeft, 0), MaxHearts)) + int64(min(max(timeBonus, 0), MaxTimeBonus))
	if flawless {
		pts += FlawlessBonus
	}
	return max(0, int64(math.Round(Multipliers[difficulty]*float64(pts)))-HintCost*int64(max(hints, 0)))
}

// MaxScore is the upper bound for a run that started at startLevel and has
// beaten levels startLevel..level:
//
//	round(mult[d] * sum_{l=startLevel..level} LevelMax(l))
//
// level == startLevel-1 means nothing was beaten (0 points). It returns -1
// for an unknown difficulty, a startLevel outside 1..Levels or a level
// outside startLevel-1..Levels.
func MaxScore(startLevel, level int, difficulty string) int64 {
	m, ok := Multipliers[difficulty]
	if !ok || startLevel < 1 || startLevel > Levels || level < startLevel-1 || level > Levels {
		return -1
	}
	var sum int64
	for l := startLevel; l <= level; l++ {
		sum += LevelMax(l)
	}
	return int64(math.Round(m * float64(sum)))
}

// Entry is one top-list line.
type Entry struct {
	Name       string    `json:"name"`
	Score      int64     `json:"score"`
	Difficulty string    `json:"difficulty"`
	StartLevel int       `json:"startLevel"` // level the run started at
	Level      int       `json:"level"`      // highest level beaten in the run
	Wins       int       `json:"wins"`
	Losses     int       `json:"losses"`
	Seconds    int       `json:"seconds"`
	Date       time.Time `json:"date"`
}

// Submission is what the client posts at the end of a campaign run.
// StartLevel is the level the run started at (runs may continue from a
// later level); 0 or absent means 1. Level is the highest level beaten
// (StartLevel-1 = none).
type Submission struct {
	Name       string `json:"name"`
	Score      int64  `json:"score"`
	Difficulty string `json:"difficulty"`
	StartLevel int    `json:"startLevel"`
	Level      int    `json:"level"`
	Seconds    int    `json:"seconds"`
	Wins       int    `json:"wins"`
	Losses     int    `json:"losses"`
}

// ErrInvalid wraps validation errors (HTTP 400).
var ErrInvalid = errors.New("invalid submission")

// CleanName normalises a player name: letters, digits, spaces, - _ . only,
// 1-16 characters, whitespace collapsed.
func CleanName(s string) (string, error) {
	var b strings.Builder
	space := false
	for _, r := range strings.TrimSpace(s) {
		switch {
		case unicode.IsLetter(r) || unicode.IsDigit(r) || r == '-' || r == '_' || r == '.':
			b.WriteRune(r)
			space = false
		case unicode.IsSpace(r):
			if !space {
				b.WriteRune(' ')
				space = true
			}
		default:
			return "", fmt.Errorf("%w: name may only contain letters, digits, spaces, - _ .", ErrInvalid)
		}
	}
	name := strings.TrimSpace(b.String())
	if n := utf8.RuneCountInString(name); n < 1 || n > 16 {
		return "", fmt.Errorf("%w: name must be 1-16 characters", ErrInvalid)
	}
	return name, nil
}

// Validate checks a submission for plausibility and returns the entry to
// store.
func (s *Submission) Validate() (Entry, error) {
	var e Entry
	name, err := CleanName(s.Name)
	if err != nil {
		return e, err
	}
	if _, ok := Multipliers[s.Difficulty]; !ok {
		return e, fmt.Errorf("%w: unknown difficulty", ErrInvalid)
	}
	start := s.StartLevel
	if start == 0 {
		start = 1
	}
	if start < 1 || start > Levels {
		return e, fmt.Errorf("%w: startLevel must be 1-%d", ErrInvalid, Levels)
	}
	if s.Level < start-1 || s.Level > Levels {
		return e, fmt.Errorf("%w: level must be %d-%d", ErrInvalid, start-1, Levels)
	}
	beaten := s.Level - start + 1 // levels won in this run
	if s.Wins < beaten || s.Wins > beaten+maxLosses {
		return e, fmt.Errorf("%w: wins do not match the level", ErrInvalid)
	}
	if s.Losses < 0 || s.Losses > maxLosses {
		return e, fmt.Errorf("%w: implausible number of losses", ErrInvalid)
	}
	if s.Seconds < minSecondsPerLevel*beaten || s.Seconds > maxSeconds {
		return e, fmt.Errorf("%w: implausible duration", ErrInvalid)
	}
	if s.Score < 0 {
		return e, fmt.Errorf("%w: negative score", ErrInvalid)
	}
	if top := MaxScore(start, s.Level, s.Difficulty); s.Score > top {
		return e, fmt.Errorf("%w: score %d exceeds the maximum %d for levels %d-%d on %s", ErrInvalid, s.Score, top, start, s.Level, s.Difficulty)
	}
	return Entry{Name: name, Score: s.Score, Difficulty: s.Difficulty, StartLevel: start, Level: s.Level,
		Wins: s.Wins, Losses: s.Losses, Seconds: s.Seconds}, nil
}

type fileFormat struct {
	Version int                `json:"version"`
	Tables  map[string][]Entry `json:"tables"`
}

// Store is a concurrency-safe set of top lists.
type Store struct {
	mu     sync.RWMutex
	path   string
	max    int
	tables map[string][]Entry
	now    func() time.Time
}

// Open loads (or creates) the store in dir.
func Open(dir string, maxEntries int) (*Store, error) {
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return nil, err
	}
	s := &Store{path: filepath.Join(dir, "scores.json"), max: maxEntries, tables: map[string][]Entry{}, now: time.Now}
	b, err := os.ReadFile(s.path)
	switch {
	case errors.Is(err, os.ErrNotExist):
		return s, nil
	case err != nil:
		return nil, err
	}
	var f fileFormat
	if err := json.Unmarshal(b, &f); err != nil {
		// Keep the broken file for inspection and start empty.
		_ = os.Rename(s.path, s.path+".corrupt-"+time.Now().Format("20060102-150405"))
		return s, nil
	}
	for d, list := range f.Tables {
		if _, ok := Multipliers[d]; ok {
			s.tables[d] = trim(list, maxEntries)
		}
	}
	return s, nil
}

func trim(list []Entry, n int) []Entry {
	sort.SliceStable(list, func(i, j int) bool { return better(list[i], list[j]) })
	if len(list) > n {
		list = list[:n]
	}
	return list
}

// better orders by score, then level reached, then the earlier date.
func better(a, b Entry) bool {
	if a.Score != b.Score {
		return a.Score > b.Score
	}
	if a.Level != b.Level {
		return a.Level > b.Level
	}
	return a.Date.Before(b.Date)
}

// Add stores a validated submission and returns its 1-based rank in its
// difficulty table (0 = did not make the list).
func (s *Store) Add(sub Submission) (int, Entry, error) {
	e, err := sub.Validate()
	if err != nil {
		return 0, Entry{}, err
	}
	e.Date = s.now().UTC().Truncate(time.Second)
	s.mu.Lock()
	defer s.mu.Unlock()
	list := trim(append(append([]Entry(nil), s.tables[e.Difficulty]...), e), s.max)
	rank := 0
	for i, x := range list {
		if x == e {
			rank = i + 1
			break
		}
	}
	if rank == 0 {
		return 0, e, nil
	}
	old := s.tables[e.Difficulty]
	s.tables[e.Difficulty] = list
	if err := s.saveLocked(); err != nil {
		s.tables[e.Difficulty] = old
		return 0, e, err
	}
	return rank, e, nil
}

// Top returns the best entries of one difficulty, or of all of them merged
// when difficulty is "all" or "".
func (s *Store) Top(difficulty string) []Entry {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var out []Entry
	if difficulty == "" || difficulty == "all" {
		for _, l := range s.tables {
			out = append(out, l...)
		}
	} else {
		out = append(out, s.tables[difficulty]...)
	}
	out = trim(out, s.max)
	if out == nil {
		out = []Entry{}
	}
	return out
}

// Tables returns a copy of all tables (every difficulty present).
func (s *Store) Tables() map[string][]Entry {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := map[string][]Entry{}
	for d := range Multipliers {
		out[d] = append([]Entry{}, s.tables[d]...)
	}
	return out
}

// KnownDifficulty reports whether d names a difficulty (or "all").
func KnownDifficulty(d string) bool {
	_, ok := Multipliers[d]
	return ok || d == "all" || d == ""
}

func (s *Store) saveLocked() error {
	b, err := json.MarshalIndent(fileFormat{Version: 1, Tables: s.tables}, "", "  ")
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(s.path), ".scores-*.json")
	if err != nil {
		return err
	}
	fail := func(err error) error {
		tmp.Close()
		os.Remove(tmp.Name())
		return err
	}
	if _, err := tmp.Write(b); err != nil {
		return fail(err)
	}
	if err := tmp.Sync(); err != nil {
		return fail(err)
	}
	if err := tmp.Chmod(0o640); err != nil {
		return fail(err)
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmp.Name())
		return err
	}
	return os.Rename(tmp.Name(), s.path)
}
