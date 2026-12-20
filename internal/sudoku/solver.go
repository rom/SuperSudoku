package sudoku

import (
	"math/bits"
	"math/rand/v2"
)

// searcher is a depth-first solver with bitmask candidates, minimum
// remaining values, hidden singles and killer-cage sum pruning.
type searcher struct {
	m      *model
	grid   []int
	limit  int // stop after this many solutions
	found  int
	first  []int // the first solution found
	nodes  int   // remaining node budget; <0 means exhausted
	rng    *rand.Rand
	order  []int // scratch: digit order
	failed bool  // budget exhausted
	used   int   // nodes visited
	bufs   [][]uint32
	depth  int
}

// candidates returns the digits still possible in empty cell i.
func (s *searcher) candidates(i int) uint32 {
	m := s.m
	var used uint32
	for _, p := range m.peers[i] {
		if d := s.grid[p]; d != 0 {
			used |= bit(d)
		}
	}
	c := m.full &^ used & m.parityMask[i]
	if ci := m.cellCage[i]; ci >= 0 && c != 0 {
		c &= s.cageMask(ci, used)
	}
	return c
}

// cageMask: digits d that still allow the cage to reach its sum.
func (s *searcher) cageMask(ci int, _ uint32) uint32 {
	cg := &s.m.cages[ci]
	sum, empty := 0, 0
	var usedInCage uint32
	for _, c := range cg.Cells {
		if d := s.grid[c]; d != 0 {
			sum += d
			usedInCage |= bit(d)
		} else {
			empty++
		}
	}
	rem := cg.Sum - sum
	if empty == 0 {
		return 0
	}
	var mask uint32
	n := s.m.n
	for d := 1; d <= n; d++ {
		if usedInCage&bit(d) != 0 {
			continue
		}
		r := rem - d
		k := empty - 1
		if k == 0 {
			if r == 0 {
				mask |= bit(d)
			}
			continue
		}
		// smallest and largest sums of k distinct unused digits other than d
		lo, hi, cnt := 0, 0, 0
		for e := 1; e <= n && cnt < k; e++ {
			if e != d && usedInCage&bit(e) == 0 {
				lo += e
				cnt++
			}
		}
		if cnt < k {
			continue
		}
		cnt = 0
		for e := n; e >= 1 && cnt < k; e-- {
			if e != d && usedInCage&bit(e) == 0 {
				hi += e
				cnt++
			}
		}
		if r >= lo && r <= hi {
			mask |= bit(d)
		}
	}
	return mask
}

// solve searches from the current grid. It returns false when it should stop.
func (s *searcher) solve() bool {
	s.nodes--
	s.used++
	if s.nodes < 0 {
		s.failed = true
		return false
	}
	m := s.m
	best, bestCount := -1, 99
	var bestMask uint32
	if s.depth >= len(s.bufs) {
		s.bufs = append(s.bufs, make([]uint32, m.cells))
	}
	cands := s.bufs[s.depth]
	for i := 0; i < m.cells; i++ {
		if s.grid[i] != 0 {
			continue
		}
		c := s.candidates(i)
		if c == 0 {
			return true // dead end, keep searching elsewhere
		}
		cands[i] = c
		if n := bits.OnesCount32(c); n < bestCount {
			best, bestCount, bestMask = i, n, c
		}
	}
	if best < 0 {
		s.found++
		if s.first == nil {
			s.first = append([]int(nil), s.grid...)
		}
		return s.found < s.limit
	}
	if bestCount > 1 {
		// hidden singles: a digit with one place in a full house
		for _, h := range m.houses {
			var placed, once, twice uint32
			for _, c := range h {
				if d := s.grid[c]; d != 0 {
					placed |= bit(d)
					continue
				}
				twice |= once & cands[c]
				once |= cands[c]
			}
			if once|placed != m.full {
				return true // a digit has no place left in this house
			}
			single := once &^ twice &^ placed
			if single != 0 {
				d := bits.TrailingZeros32(single) + 1
				for _, c := range h {
					if s.grid[c] == 0 && cands[c]&bit(d) != 0 {
						best, bestMask, bestCount = c, bit(d), 1
						break
					}
				}
				break
			}
		}
	}
	digits := s.order[:0]
	for mask := bestMask; mask != 0; mask &= mask - 1 {
		digits = append(digits, bits.TrailingZeros32(mask)+1)
	}
	if s.rng != nil && len(digits) > 1 {
		s.rng.Shuffle(len(digits), func(a, b int) { digits[a], digits[b] = digits[b], digits[a] })
	}
	var local [16]int
	nd := copy(local[:], digits)
	for _, d := range local[:nd] {
		s.grid[best] = d
		s.depth++
		cont := s.solve()
		s.depth--
		if !cont {
			s.grid[best] = 0
			return false
		}
	}
	s.grid[best] = 0
	return true
}

// countSolutions counts solutions of grid up to limit. ok is false when
// the node budget ran out before the answer was certain.
func countSolutions(m *model, grid []int, limit, budget int) (n int, ok bool, used int) {
	s := &searcher{m: m, grid: append([]int(nil), grid...), limit: limit, nodes: budget, order: make([]int, 0, 16)}
	s.solve()
	return s.found, !s.failed, s.used
}

// fill finds a random complete grid that satisfies the model.
func fill(m *model, rng *rand.Rand, budget int) ([]int, bool) {
	s := &searcher{m: m, grid: make([]int, m.cells), limit: 1, nodes: budget, rng: rng, order: make([]int, 0, 16)}
	s.solve()
	if s.first == nil {
		return nil, false
	}
	return s.first, true
}

// Solve returns the unique solution of a puzzle, or ok=false if it has none,
// more than one, or is too hard to decide within the work limit.
func Solve(l *Layout, givens []int) ([]int, bool) {
	m := newModel(l)
	s := &searcher{m: m, grid: append([]int(nil), givens...), limit: 2, nodes: 2_000_000, order: make([]int, 0, 16)}
	s.solve()
	if s.failed || s.found != 1 {
		return nil, false
	}
	return s.first, true
}
