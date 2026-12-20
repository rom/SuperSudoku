package campaign

import (
	"os"
	"regexp"
	"strconv"
	"testing"

	"github.com/rom/supersudoku/internal/sudoku"
)

// The client's plan (web/js/campaign.js) must match this package.
func TestMatchesClient(t *testing.T) {
	b, err := os.ReadFile("../../web/js/campaign.js")
	if err != nil {
		t.Fatal(err)
	}
	re := regexp.MustCompile(`\['(\w+)', '(\w+)', '(\w+)', '(\w+)', (-?\d)\]`)
	m := re.FindAllStringSubmatch(string(b), -1)
	if len(m) != len(Levels) || len(Levels) != 40 {
		t.Fatalf("client has %d levels, server %d", len(m), len(Levels))
	}
	for i, x := range m {
		off, _ := strconv.Atoi(x[5])
		if Levels[i].Variant != x[3] || Levels[i].Offset != off || Levels[i].N != i+1 {
			t.Errorf("level %d: client %s %d, server %s %d", i+1, x[3], off, Levels[i].Variant, Levels[i].Offset)
		}
		if _, ok := sudoku.Lookup(x[3]); !ok {
			t.Errorf("level %d: unknown variant %s", i+1, x[3])
		}
	}
	if !regexp.MustCompile(`seed: 7919 \* n \+ 104729`).Match(b) {
		t.Error("client seed formula changed")
	}
}

func TestGrade(t *testing.T) {
	if Grade(Levels[0], "super-easy") != "super-easy" || Grade(Levels[39], "insane") != "insane" || Grade(Levels[39], "normal") != "hard" {
		t.Error("grade clamping")
	}
}
