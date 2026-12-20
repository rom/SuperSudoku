package sudoku

import (
	"fmt"
	"slices"
	"testing"
	"time"
)

func TestEveryVariantAndDifficulty(t *testing.T) {
	for _, v := range Variants {
		for _, d := range Difficulties {
			t.Run(v.ID+"/"+d, func(t *testing.T) {
				t0 := time.Now()
				p, err := Generate(v.ID, d, 42)
				if err != nil {
					t.Fatal(err)
				}
				el := time.Since(t0)
				if err := p.Layout.Validate(); err != nil {
					t.Fatal(err)
				}
				if !p.Layout.Check(p.Solution) {
					t.Fatal("solution breaks a rule")
				}
				for i, g := range p.Givens {
					if g != 0 && g != p.Solution[i] {
						t.Fatal("given differs from solution")
					}
				}
				sol, ok := Solve(&p.Layout, p.Givens)
				if !ok || !slices.Equal(sol, p.Solution) {
					t.Fatal("puzzle is not uniquely solvable")
				}
				t.Logf("%-10s %-10s clues %3d/%3d technique %d  %v", v.ID, d, p.Clues, v.N*v.N, p.Technique, el.Round(time.Millisecond))
			})
		}
	}
}

func TestDeterministic(t *testing.T) {
	for _, id := range []string{"classic", "jigsaw", "killer", "evenodd"} {
		a, _ := Generate(id, "hard", 7)
		b, _ := Generate(id, "hard", 7)
		c, _ := Generate(id, "hard", 8)
		if fmt.Sprint(a) != fmt.Sprint(b) {
			t.Errorf("%s: same seed, different puzzles", id)
		}
		if slices.Equal(a.Givens, c.Givens) {
			t.Errorf("%s: different seeds, same puzzle", id)
		}
	}
}

func TestEasierHasMoreClues(t *testing.T) {
	e, _ := Generate("classic", "super-easy", 3)
	h, _ := Generate("classic", "insane", 3)
	if e.Clues <= h.Clues {
		t.Errorf("super-easy %d clues, insane %d", e.Clues, h.Clues)
	}
	if e.Technique != TechSingles {
		t.Errorf("super-easy needs technique %d", e.Technique)
	}
}

func TestUnknown(t *testing.T) {
	if _, err := Generate("nope", "easy", 1); err == nil {
		t.Error("unknown variant accepted")
	}
	if _, err := Generate("classic", "nope", 1); err == nil {
		t.Error("unknown difficulty accepted")
	}
}

func TestCheckRejects(t *testing.T) {
	p, _ := Generate("antiknight", "easy", 1)
	g := slices.Clone(p.Solution)
	g[0], g[1] = g[1], g[0]
	if p.Layout.Check(g) {
		t.Error("swapped cells accepted")
	}
}
