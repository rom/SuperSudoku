// Package sudoku generates, solves and grades Sudoku puzzles in many sizes
// and variants: classic 4×4 to 16×16, diagonal (X), windoku (hyper),
// centre-dot, jigsaw, killer, even-odd, anti-knight and anti-king.
//
// Every puzzle has exactly one solution. Generation is deterministic for a
// given (variant, difficulty, seed): the work limits are counted in search
// nodes, not wall-clock time, so the same request gives the same puzzle on
// every machine.
package sudoku

import (
	"fmt"
	"sort"
)

// Variant describes a rule set.
type Variant struct {
	ID         string
	N          int  // digits 1..N, an N×N grid
	BoxW, BoxH int  // box size (standard regions); jigsaw grids start from these
	Diagonal   bool // both main diagonals hold 1..N
	Windoku    bool // four extra 3×3 windows (9×9 only)
	CenterDot  bool // the centre cells of the boxes hold 1..N (odd box sizes)
	Jigsaw     bool // irregular regions instead of boxes
	Killer     bool // cages with sums; no digit repeats in a cage
	EvenOdd    bool // some cells are marked even (square) or odd (circle)
	AntiKnight bool // equal digits may not be a chess knight's move apart
	AntiKing   bool // equal digits may not touch, not even diagonally
}

// Variants lists every rule set, in menu order.
var Variants = []Variant{
	{ID: "classic", N: 9, BoxW: 3, BoxH: 3},
	{ID: "mini4", N: 4, BoxW: 2, BoxH: 2},
	{ID: "mini6", N: 6, BoxW: 3, BoxH: 2},
	{ID: "big12", N: 12, BoxW: 4, BoxH: 3},
	{ID: "mega16", N: 16, BoxW: 4, BoxH: 4},
	{ID: "diagonal", N: 9, BoxW: 3, BoxH: 3, Diagonal: true},
	{ID: "windoku", N: 9, BoxW: 3, BoxH: 3, Windoku: true},
	{ID: "centerdot", N: 9, BoxW: 3, BoxH: 3, CenterDot: true},
	{ID: "jigsaw", N: 9, BoxW: 3, BoxH: 3, Jigsaw: true},
	{ID: "jigsaw6", N: 6, BoxW: 3, BoxH: 2, Jigsaw: true},
	{ID: "killer", N: 9, BoxW: 3, BoxH: 3, Killer: true},
	{ID: "killer6", N: 6, BoxW: 3, BoxH: 2, Killer: true},
	{ID: "evenodd", N: 9, BoxW: 3, BoxH: 3, EvenOdd: true},
	{ID: "antiknight", N: 9, BoxW: 3, BoxH: 3, AntiKnight: true},
	{ID: "antiking", N: 9, BoxW: 3, BoxH: 3, AntiKing: true},
}

// VariantIDs returns the ids of all variants in menu order.
func VariantIDs() []string {
	ids := make([]string, len(Variants))
	for i, v := range Variants {
		ids[i] = v.ID
	}
	return ids
}

// Lookup finds a variant by id.
func Lookup(id string) (Variant, bool) {
	for _, v := range Variants {
		if v.ID == id {
			return v, true
		}
	}
	return Variant{}, false
}

// Difficulties, easiest first.
var Difficulties = []string{"super-easy", "easy", "normal", "hard", "super-hard", "insane"}

// DifficultyIndex returns 0..5, or -1 for an unknown name.
func DifficultyIndex(d string) int {
	for i, x := range Difficulties {
		if x == d {
			return i
		}
	}
	return -1
}

// Cage is a killer cage: its cells add up to Sum, without repeats.
type Cage struct {
	Cells []int `json:"cells"`
	Sum   int   `json:"sum"`
}

// Parity marks for even-odd cells.
const (
	ParityNone int8 = 0
	ParityOdd  int8 = 1
	ParityEven int8 = 2
)

// Layout is the geometry and constraints of one grid: what the client draws
// and what the solver checks.
type Layout struct {
	Variant    string  `json:"variant"`
	N          int     `json:"size"`
	BoxW       int     `json:"boxW"`
	BoxH       int     `json:"boxH"`
	Regions    []int   `json:"regions"` // region index (0..N-1) per cell
	Extra      [][]int `json:"extra"`   // extra houses (diagonals, windows, centre dots)
	ExtraKind  string  `json:"extraKind,omitempty"`
	Cages      []Cage  `json:"cages,omitempty"`
	Parity     []int8  `json:"parity,omitempty"`
	AntiKnight bool    `json:"antiKnight,omitempty"`
	AntiKing   bool    `json:"antiKing,omitempty"`
}

// standardRegions returns the box index of every cell.
func standardRegions(n, bw, bh int) []int {
	r := make([]int, n*n)
	perRow := n / bw
	for i := range r {
		y, x := i/n, i%n
		r[i] = (y/bh)*perRow + x/bw
	}
	return r
}

// extraHouses builds the variant's extra houses.
func extraHouses(v Variant) ([][]int, string) {
	n := v.N
	switch {
	case v.Diagonal:
		a, b := make([]int, n), make([]int, n)
		for i := 0; i < n; i++ {
			a[i] = i*n + i
			b[i] = i*n + (n - 1 - i)
		}
		return [][]int{a, b}, "diagonal"
	case v.Windoku:
		var hs [][]int
		for _, oy := range []int{1, 5} {
			for _, ox := range []int{1, 5} {
				var h []int
				for y := oy; y < oy+3; y++ {
					for x := ox; x < ox+3; x++ {
						h = append(h, y*n+x)
					}
				}
				hs = append(hs, h)
			}
		}
		return hs, "windoku"
	case v.CenterDot:
		var h []int
		for by := 0; by < n/v.BoxH; by++ {
			for bx := 0; bx < n/v.BoxW; bx++ {
				h = append(h, (by*v.BoxH+v.BoxH/2)*n+bx*v.BoxW+v.BoxW/2)
			}
		}
		return [][]int{h}, "centerdot"
	}
	return [][]int{}, ""
}

// Validate checks that a layout is internally consistent.
func (l *Layout) Validate() error {
	n := l.N
	if n < 4 || n > 16 || len(l.Regions) != n*n {
		return fmt.Errorf("bad size")
	}
	count := make([]int, n)
	for _, r := range l.Regions {
		if r < 0 || r >= n {
			return fmt.Errorf("bad region %d", r)
		}
		count[r]++
	}
	for _, c := range count {
		if c != n {
			return fmt.Errorf("uneven regions")
		}
	}
	seen := make([]bool, n*n)
	for _, c := range l.Cages {
		for _, i := range c.Cells {
			if i < 0 || i >= n*n || seen[i] {
				return fmt.Errorf("bad cage")
			}
			seen[i] = true
		}
	}
	return nil
}

// Check reports whether grid (0 = empty allowed) breaks no rule of the
// layout. A complete grid that passes Check is a solution.
func (l *Layout) Check(grid []int) bool {
	m := newModel(l)
	for i, d := range grid {
		if d == 0 {
			continue
		}
		if d < 1 || d > l.N {
			return false
		}
		for _, p := range m.peers[i] {
			if grid[p] == d {
				return false
			}
		}
		if l.Parity != nil && l.Parity[i] != ParityNone && m.parityMask[i]&bit(d) == 0 {
			return false
		}
	}
	for _, c := range l.Cages {
		sum, full := 0, true
		for _, i := range c.Cells {
			if grid[i] == 0 {
				full = false
			}
			sum += grid[i]
		}
		if sum > c.Sum || (full && sum != c.Sum) {
			return false
		}
	}
	return true
}

func bit(d int) uint32 { return 1 << uint(d-1) }

// model is the solver's precomputed view of a layout.
type model struct {
	n, cells   int
	full       uint32
	peers      [][]int // cells that may not share a digit with this one
	houses     [][]int // houses holding every digit exactly once
	cellHouses [][]int
	cages      []Cage
	cellCage   []int // cage index per cell, -1 if none
	parityMask []uint32
}

func newModel(l *Layout) *model {
	n := l.N
	m := &model{n: n, cells: n * n, full: (1 << uint(n)) - 1}
	// houses: rows, columns, regions, extras
	for y := 0; y < n; y++ {
		h := make([]int, n)
		for x := 0; x < n; x++ {
			h[x] = y*n + x
		}
		m.houses = append(m.houses, h)
	}
	for x := 0; x < n; x++ {
		h := make([]int, n)
		for y := 0; y < n; y++ {
			h[y] = y*n + x
		}
		m.houses = append(m.houses, h)
	}
	regs := make([][]int, n)
	for i, r := range l.Regions {
		regs[r] = append(regs[r], i)
	}
	m.houses = append(m.houses, regs...)
	for _, h := range l.Extra {
		if len(h) == n {
			m.houses = append(m.houses, h)
		}
	}
	m.cellHouses = make([][]int, m.cells)
	peerSet := make([]map[int]bool, m.cells)
	for i := range peerSet {
		peerSet[i] = map[int]bool{}
	}
	for hi, h := range m.houses {
		for _, a := range h {
			m.cellHouses[a] = append(m.cellHouses[a], hi)
			for _, b := range h {
				if a != b {
					peerSet[a][b] = true
				}
			}
		}
	}
	m.cellCage = make([]int, m.cells)
	for i := range m.cellCage {
		m.cellCage[i] = -1
	}
	m.cages = l.Cages
	for ci, c := range l.Cages {
		for _, a := range c.Cells {
			m.cellCage[a] = ci
			for _, b := range c.Cells {
				if a != b {
					peerSet[a][b] = true
				}
			}
		}
	}
	var moves [][2]int
	if l.AntiKnight {
		moves = append(moves, [][2]int{{1, 2}, {2, 1}, {-1, 2}, {-2, 1}, {1, -2}, {2, -1}, {-1, -2}, {-2, -1}}...)
	}
	if l.AntiKing {
		moves = append(moves, [][2]int{{1, 1}, {1, -1}, {-1, 1}, {-1, -1}}...)
	}
	for i := 0; i < m.cells; i++ {
		y, x := i/n, i%n
		for _, mv := range moves {
			yy, xx := y+mv[0], x+mv[1]
			if yy >= 0 && yy < n && xx >= 0 && xx < n {
				peerSet[i][yy*n+xx] = true
			}
		}
	}
	m.peers = make([][]int, m.cells)
	for i, s := range peerSet {
		p := make([]int, 0, len(s))
		for k := range s {
			p = append(p, k)
		}
		sort.Ints(p)
		m.peers[i] = p
	}
	m.parityMask = make([]uint32, m.cells)
	var odd, even uint32
	for d := 1; d <= n; d++ {
		if d%2 == 1 {
			odd |= bit(d)
		} else {
			even |= bit(d)
		}
	}
	for i := range m.parityMask {
		m.parityMask[i] = m.full
		if l.Parity != nil {
			switch l.Parity[i] {
			case ParityOdd:
				m.parityMask[i] = odd
			case ParityEven:
				m.parityMask[i] = even
			}
		}
	}
	return m
}
