package sudoku

import "math/bits"

// Technique levels used to grade puzzles, the way a person would solve them.
const (
	TechSingles = 1 // naked and hidden singles
	TechLocked  = 2 // locked candidates (pointing / claiming), killer cage combinations
	TechSubsets = 3 // naked pairs and triples, hidden pairs
	TechFish    = 4 // X-wing
	TechGuess   = 5 // needs trial and error or techniques beyond these
)

// logic is a candidate grid solved with human techniques only.
type logic struct {
	m    *model
	grid []int
	cand []uint32
	bad  bool
}

func newLogic(m *model, givens []int) *logic {
	g := &logic{m: m, grid: make([]int, m.cells), cand: make([]uint32, m.cells)}
	for i := range g.cand {
		g.cand[i] = m.full & m.parityMask[i]
	}
	for i, d := range givens {
		if d != 0 {
			g.place(i, d)
		}
	}
	return g
}

func (g *logic) place(i, d int) {
	if g.cand[i]&bit(d) == 0 && g.grid[i] == 0 {
		g.bad = true
	}
	g.grid[i] = d
	g.cand[i] = 0
	for _, p := range g.m.peers[i] {
		g.cand[p] &^= bit(d)
		if g.grid[p] == 0 && g.cand[p] == 0 {
			g.bad = true
		}
	}
}

func (g *logic) solved() bool {
	for _, d := range g.grid {
		if d == 0 {
			return false
		}
	}
	return true
}

// singles places every naked and hidden single it finds.
func (g *logic) singles() bool {
	progress := false
	for i := range g.grid {
		if g.grid[i] == 0 && bits.OnesCount32(g.cand[i]) == 1 {
			g.place(i, bits.TrailingZeros32(g.cand[i])+1)
			progress = true
		}
	}
	for _, h := range g.m.houses {
		var once, twice uint32
		for _, c := range h {
			if g.grid[c] == 0 {
				twice |= once & g.cand[c]
				once |= g.cand[c]
			}
		}
		single := once &^ twice
		for ; single != 0; single &= single - 1 {
			d := bits.TrailingZeros32(single) + 1
			for _, c := range h {
				if g.grid[c] == 0 && g.cand[c]&bit(d) != 0 {
					g.place(c, d)
					progress = true
					break
				}
			}
		}
	}
	return progress
}

// locked: if a digit's candidates in house A all lie inside house B,
// remove it from the rest of B.
func (g *logic) locked() bool {
	progress := false
	hs := g.m.houses
	for a := range hs {
		for d := 1; d <= g.m.n; d++ {
			b := bit(d)
			var cells []int
			for _, c := range hs[a] {
				if g.grid[c] == 0 && g.cand[c]&b != 0 {
					cells = append(cells, c)
				}
			}
			if len(cells) < 2 {
				continue
			}
			// houses containing all those cells
			for _, hb := range g.m.cellHouses[cells[0]] {
				if hb == a {
					continue
				}
				inAll := true
				for _, c := range cells[1:] {
					if !contains(g.m.cellHouses[c], hb) {
						inAll = false
						break
					}
				}
				if !inAll {
					continue
				}
				for _, c := range hs[hb] {
					if g.grid[c] == 0 && g.cand[c]&b != 0 && !containsInt(cells, c) {
						g.cand[c] &^= b
						progress = true
					}
				}
			}
		}
	}
	return progress
}

// cages removes digits that fit no possible combination of a killer cage.
func (g *logic) cages() bool {
	progress := false
	n := g.m.n
	for _, cg := range g.m.cages {
		var placed uint32
		var empty []int
		sum := 0
		for _, c := range cg.Cells {
			if d := g.grid[c]; d != 0 {
				placed |= bit(d)
				sum += d
			} else {
				empty = append(empty, c)
			}
		}
		if len(empty) == 0 {
			continue
		}
		var avail uint32
		for _, c := range empty {
			avail |= g.cand[c]
		}
		var union uint32
		k := len(empty)
		rem := cg.Sum - sum
		// enumerate k-subsets of the available digits summing to rem
		var rec func(start int, left int, s int, set uint32)
		rec = func(start, left, s int, set uint32) {
			if left == 0 {
				if s == rem && coverable(g, empty, set) {
					union |= set
				}
				return
			}
			for d := start; d <= n; d++ {
				if avail&bit(d) == 0 || placed&bit(d) != 0 || s+d > rem {
					continue
				}
				rec(d+1, left-1, s+d, set|bit(d))
			}
		}
		rec(1, k, 0, 0)
		for _, c := range empty {
			if nc := g.cand[c] & union; nc != g.cand[c] {
				g.cand[c] = nc
				progress = true
				if nc == 0 {
					g.bad = true
				}
			}
		}
	}
	return progress
}

// coverable: every cell can take a digit of set (cheap necessary check).
func coverable(g *logic, cells []int, set uint32) bool {
	var all uint32
	for _, c := range cells {
		if g.cand[c]&set == 0 {
			return false
		}
		all |= g.cand[c] & set
	}
	return all == set
}

// subsets finds naked pairs/triples and hidden pairs.
func (g *logic) subsets() bool {
	progress := false
	for _, h := range g.m.houses {
		var empty []int
		for _, c := range h {
			if g.grid[c] == 0 {
				empty = append(empty, c)
			}
		}
		// naked pairs and triples
		for size := 2; size <= 3; size++ {
			if len(empty) <= size {
				continue
			}
			idx := make([]int, size)
			var rec func(start, depth int, union uint32)
			rec = func(start, depth int, union uint32) {
				if depth == size {
					if bits.OnesCount32(union) != size {
						return
					}
					for _, c := range empty {
						in := false
						for _, j := range idx {
							if empty[j] == c {
								in = true
							}
						}
						if !in && g.cand[c]&union != 0 {
							g.cand[c] &^= union
							progress = true
						}
					}
					return
				}
				for j := start; j < len(empty); j++ {
					u := union | g.cand[empty[j]]
					if bits.OnesCount32(u) > size {
						continue
					}
					idx[depth] = j
					rec(j+1, depth+1, u)
				}
			}
			rec(0, 0, 0)
		}
		// hidden pairs
		pos := make([]uint64, g.m.n+1)
		for j, c := range empty {
			for m := g.cand[c]; m != 0; m &= m - 1 {
				pos[bits.TrailingZeros32(m)+1] |= 1 << uint(j)
			}
		}
		for d1 := 1; d1 <= g.m.n; d1++ {
			if bits.OnesCount64(pos[d1]) != 2 {
				continue
			}
			for d2 := d1 + 1; d2 <= g.m.n; d2++ {
				if pos[d2] != pos[d1] {
					continue
				}
				keep := bit(d1) | bit(d2)
				for j, c := range empty {
					if pos[d1]&(1<<uint(j)) != 0 && g.cand[c]&^keep != 0 {
						g.cand[c] &= keep
						progress = true
					}
				}
			}
		}
	}
	return progress
}

// xwing on rows and columns.
func (g *logic) xwing() bool {
	n := g.m.n
	progress := false
	for _, byRow := range []bool{true, false} {
		for d := 1; d <= n; d++ {
			b := bit(d)
			lines := make([]uint32, n) // positions of d in each line
			for l := 0; l < n; l++ {
				for p := 0; p < n; p++ {
					c := l*n + p
					if !byRow {
						c = p*n + l
					}
					if g.grid[c] == 0 && g.cand[c]&b != 0 {
						lines[l] |= 1 << uint(p)
					}
				}
			}
			for l1 := 0; l1 < n; l1++ {
				if bits.OnesCount32(lines[l1]) != 2 {
					continue
				}
				for l2 := l1 + 1; l2 < n; l2++ {
					if lines[l2] != lines[l1] {
						continue
					}
					for m := lines[l1]; m != 0; m &= m - 1 {
						p := bits.TrailingZeros32(m)
						for l := 0; l < n; l++ {
							if l == l1 || l == l2 {
								continue
							}
							c := l*n + p
							if !byRow {
								c = p*n + l
							}
							if g.grid[c] == 0 && g.cand[c]&b != 0 {
								g.cand[c] &^= b
								progress = true
							}
						}
					}
				}
			}
		}
	}
	return progress
}

// Grade solves givens with human techniques and returns the hardest
// technique needed (TechGuess when they are not enough). maxLevel stops
// early once a harder technique would be needed.
func grade(m *model, givens []int, maxLevel int) int {
	g := newLogic(m, givens)
	level := TechSingles
	for !g.bad && !g.solved() {
		if g.singles() {
			continue
		}
		if maxLevel < TechLocked {
			return TechGuess
		}
		if g.cages() || g.locked() {
			level = max(level, TechLocked)
			continue
		}
		if maxLevel < TechSubsets {
			return TechGuess
		}
		if g.subsets() {
			level = max(level, TechSubsets)
			continue
		}
		if maxLevel < TechFish {
			return TechGuess
		}
		if g.xwing() {
			level = max(level, TechFish)
			continue
		}
		return TechGuess
	}
	if g.bad {
		return TechGuess
	}
	return level
}

func contains(s []int, v int) bool {
	for _, x := range s {
		if x == v {
			return true
		}
	}
	return false
}

func containsInt(s []int, v int) bool { return contains(s, v) }
