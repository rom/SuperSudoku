package sudoku

import (
	"errors"
	"hash/fnv"
	"math/rand/v2"
)

// Puzzle is a generated puzzle with its unique solution.
type Puzzle struct {
	Layout
	Givens     []int  `json:"givens"`
	Solution   []int  `json:"solution"`
	Difficulty string `json:"difficulty"`
	// Technique is the hardest solving technique needed (1..5, see Tech*).
	Technique int   `json:"technique"`
	Clues     int   `json:"clues"`
	Seed      int64 `json:"seed"`
}

// per difficulty: share of cells kept as clues at least, and the hardest
// technique allowed.
var (
	clueFloor       = [6]float64{0.56, 0.46, 0.38, 0.32, 0.27, 0}
	killerClueFloor = [6]float64{0.30, 0.20, 0.10, 0.05, 0, 0}
	techCeiling     = [6]int{TechSingles, TechSingles, TechLocked, TechSubsets, TechFish, TechGuess}
	killerCeiling   = [6]int{TechLocked, TechLocked, TechSubsets, TechFish, TechGuess, TechGuess}
	cageSizes       = [6][2]int{{2, 3}, {2, 3}, {2, 4}, {2, 4}, {2, 5}, {3, 5}}
)

// work limits, counted in search nodes so that generation is deterministic
const (
	fillBudget   = 400_000
	checkBudget  = 60_000
	totalBudget  = 6_000_000
	maxJigsawTry = 30
)

// ErrUnknown is returned for an unknown variant or difficulty.
var ErrUnknown = errors.New("unknown variant or difficulty")

// Generate makes a puzzle. The same arguments always give the same puzzle.
func Generate(variantID, difficulty string, seed int64) (*Puzzle, error) {
	v, ok := Lookup(variantID)
	di := DifficultyIndex(difficulty)
	if !ok || di < 0 {
		return nil, ErrUnknown
	}
	h := fnv.New64a()
	h.Write([]byte(variantID + "/" + difficulty))
	rng := rand.New(rand.NewPCG(uint64(seed), h.Sum64()))

	n := v.N
	l := Layout{Variant: v.ID, N: n, BoxW: v.BoxW, BoxH: v.BoxH, AntiKnight: v.AntiKnight, AntiKing: v.AntiKing}
	l.Extra, l.ExtraKind = extraHouses(v)

	var solution []int
	for try := 0; ; try++ {
		if v.Jigsaw {
			l.Regions = jigsawRegions(n, v.BoxW, v.BoxH, rng)
		} else {
			l.Regions = standardRegions(n, v.BoxW, v.BoxH)
		}
		sol, ok := fill(newModel(&l), rng, fillBudget)
		if ok {
			solution = sol
			break
		}
		if !v.Jigsaw || try >= maxJigsawTry {
			return nil, errors.New("could not fill the grid")
		}
	}

	if v.Killer {
		l.Cages = makeCages(n, solution, cageSizes[di], rng)
	}
	if v.EvenOdd {
		l.Parity = make([]int8, n*n)
		share := []float64{0.6, 0.55, 0.5, 0.45, 0.4, 0.35}[di]
		for i, d := range solution {
			if rng.Float64() < share {
				if d%2 == 0 {
					l.Parity[i] = ParityEven
				} else {
					l.Parity[i] = ParityOdd
				}
			}
		}
	}

	m := newModel(&l)
	floorShare, ceiling := clueFloor[di], techCeiling[di]
	if v.Killer {
		floorShare, ceiling = killerClueFloor[di], killerCeiling[di]
	}
	cells := n * n
	floor := int(floorShare*float64(cells) + 0.5)
	if n == 4 {
		floor = max(floor, 4)
	}
	givens := append([]int(nil), solution...)
	clues := cells

	// removal order: pairs symmetric under 180° rotation for the classic
	// look, single cells for irregular grids
	symmetric := !v.Jigsaw && !v.Killer
	order := rng.Perm(cells)
	budget, check := totalBudget, checkBudget
	if n >= 12 {
		// big grids: cheaper checks; a clue whose removal cannot be proven
		// safe quickly simply stays
		budget, check = totalBudget/2, checkBudget/12
	}
	passes := 1
	if symmetric && di >= 4 {
		passes = 2 // then single cells, to get closer to a minimal puzzle
	}
	for pass := 0; pass < passes; pass++ {
		for _, i := range order {
			if budget <= 0 || clues <= floor {
				break
			}
			group := []int{i}
			if j := cells - 1 - i; symmetric && pass == 0 && j != i {
				group = append(group, j)
			}
			removable := true
			for _, c := range group {
				if givens[c] == 0 {
					removable = false
				}
			}
			if !removable || clues-len(group) < floor {
				continue
			}
			for _, c := range group {
				givens[c] = 0
			}
			cnt, ok, used := countSolutions(m, givens, 2, check)
			budget -= used
			keep := ok && cnt == 1
			if keep && ceiling < TechGuess {
				keep = grade(m, givens, ceiling) <= ceiling
			}
			if keep {
				clues -= len(group)
			} else {
				for _, c := range group {
					givens[c] = solution[c]
				}
			}
		}
	}

	p := &Puzzle{Layout: l, Givens: givens, Solution: solution, Difficulty: difficulty, Clues: clues, Seed: seed}
	p.Technique = grade(m, givens, TechGuess)
	return p, nil
}

// jigsawRegions perturbs the standard boxes into irregular, connected
// regions of equal size by swapping cells along region borders.
func jigsawRegions(n, bw, bh int, rng *rand.Rand) []int {
	reg := standardRegions(n, bw, bh)
	neighbours := func(i int) []int {
		y, x := i/n, i%n
		var out []int
		if y > 0 {
			out = append(out, i-n)
		}
		if y < n-1 {
			out = append(out, i+n)
		}
		if x > 0 {
			out = append(out, i-1)
		}
		if x < n-1 {
			out = append(out, i+1)
		}
		return out
	}
	connected := func(r int) bool {
		start := -1
		size := 0
		for i, v := range reg {
			if v == r {
				size++
				if start < 0 {
					start = i
				}
			}
		}
		seen := map[int]bool{start: true}
		stack := []int{start}
		for len(stack) > 0 {
			c := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			for _, nb := range neighbours(c) {
				if reg[nb] == r && !seen[nb] {
					seen[nb] = true
					stack = append(stack, nb)
				}
			}
		}
		return len(seen) == size
	}
	swaps := 0
	for iter := 0; iter < n*n*60 && swaps < n*n; iter++ {
		a := rng.IntN(n * n)
		nb := neighbours(a)
		b := nb[rng.IntN(len(nb))]
		r1, r2 := reg[a], reg[b]
		if r1 == r2 {
			continue
		}
		// a cell of r2 bordering r1 (not b's position necessarily) moves to r1
		var cands []int
		for c, rv := range reg {
			if rv != r2 || c == b {
				continue
			}
			for _, x := range neighbours(c) {
				if reg[x] == r1 && x != a {
					cands = append(cands, c)
					break
				}
			}
		}
		if len(cands) == 0 {
			continue
		}
		c := cands[rng.IntN(len(cands))]
		reg[a], reg[c] = r2, r1
		if connected(r1) && connected(r2) {
			swaps++
		} else {
			reg[a], reg[c] = r1, r2
		}
	}
	return reg
}

// makeCages cuts the solved grid into connected cages without repeated
// digits, sized within sz.
func makeCages(n int, sol []int, sz [2]int, rng *rand.Rand) []Cage {
	owner := make([]int, n*n)
	for i := range owner {
		owner[i] = -1
	}
	var cages []Cage
	for _, start := range rng.Perm(n * n) {
		if owner[start] >= 0 {
			continue
		}
		target := sz[0] + rng.IntN(sz[1]-sz[0]+1)
		cells := []int{start}
		used := bit(sol[start])
		owner[start] = len(cages)
		for len(cells) < target {
			var front []int
			for _, c := range cells {
				y, x := c/n, c%n
				for _, d := range [][2]int{{0, 1}, {1, 0}, {0, -1}, {-1, 0}} {
					yy, xx := y+d[0], x+d[1]
					if yy < 0 || yy >= n || xx < 0 || xx >= n {
						continue
					}
					nb := yy*n + xx
					if owner[nb] < 0 && used&bit(sol[nb]) == 0 && !contains(front, nb) {
						front = append(front, nb)
					}
				}
			}
			if len(front) == 0 {
				break
			}
			nb := front[rng.IntN(len(front))]
			owner[nb] = len(cages)
			used |= bit(sol[nb])
			cells = append(cells, nb)
		}
		sum := 0
		for _, c := range cells {
			sum += sol[c]
		}
		cages = append(cages, Cage{Cells: cells, Sum: sum})
	}
	return cages
}
