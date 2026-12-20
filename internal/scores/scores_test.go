package scores

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestMaxScoreFormula(t *testing.T) {
	// levelMax(l) = (100 + 20*l) * (boss ? 2 : 1) + 25*6 + 100 + 200
	if got := LevelMax(1); got != 120+150+100+200 {
		t.Fatalf("LevelMax(1) = %d", got)
	}
	if got := LevelMax(10); got != 600+150+100+200 {
		t.Fatalf("LevelMax(10) = %d", got)
	}
	if got := LevelMax(40); got != 1800+450 {
		t.Fatalf("LevelMax(40) = %d", got)
	}
	// independent re-computation of the documented formula
	mult := map[string]float64{"super-easy": 0.5, "easy": 0.75, "normal": 1, "hard": 1.5, "super-hard": 2, "insane": 3}
	for d, m := range mult {
		for start := 1; start <= Levels; start++ {
			for level := start - 1; level <= Levels; level++ {
				sum := 0.0
				for l := start; l <= level; l++ {
					v := float64(100 + 20*l)
					if l%10 == 0 {
						v *= 2
					}
					sum += v + 25*6 + 100 + 200
				}
				want := int64(sum*m + 0.5)
				if got := MaxScore(start, level, d); got != want {
					t.Errorf("MaxScore(%d, %d, %s) = %d, want %d", start, level, d, got, want)
				}
			}
		}
	}
	// spot checks
	if got := MaxScore(1, 1, "normal"); got != 570 {
		t.Errorf("MaxScore(1, 1, normal) = %d, want 570", got)
	}
	if got := MaxScore(1, 40, "normal"); got != 40800 {
		t.Errorf("MaxScore(1, 40, normal) = %d, want 40800", got)
	}
	if got := MaxScore(1, 40, "insane"); got != 122400 {
		t.Errorf("MaxScore(1, 40, insane) = %d, want 122400", got)
	}
	if got := MaxScore(10, 10, "normal"); got != 1050 {
		t.Errorf("MaxScore(10, 10, normal) = %d, want 1050", got)
	}
	if MaxScore(1, 0, "easy") != 0 || MaxScore(21, 20, "easy") != 0 || MaxScore(1, 41, "easy") != -1 ||
		MaxScore(1, -1, "easy") != -1 || MaxScore(1, 3, "godlike") != -1 || MaxScore(0, 3, "easy") != -1 ||
		MaxScore(41, 41, "easy") != -1 || MaxScore(20, 18, "easy") != -1 {
		t.Error("bounds")
	}
}

func TestLevelScoreWithinMax(t *testing.T) {
	for d := range Multipliers {
		var run int64
		for l := 1; l <= Levels; l++ {
			best := LevelScore(l, d, MaxHearts, true, MaxTimeBonus, 0)
			run += best
			// per-level rounding can exceed rounding of the sum by at most
			// half a point per level; the server bound must still hold for
			// the exact-multiplier difficulties
			if m := Multipliers[d]; m == float64(int(m)) && run > MaxScore(1, l, d) {
				t.Errorf("%s level %d: run %d > max %d", d, l, run, MaxScore(1, l, d))
			}
		}
	}
	if got := LevelScore(10, "hard", 3, false, 0, 1); got != int64(1.5*(600+75)+0.5)-20 {
		t.Errorf("LevelScore(10, hard, 3, false) = %d", got)
	}
}

func sub(name, difficulty string, level int) Submission {
	return Submission{Name: name, Score: MaxScore(1, level, difficulty) - 1, Difficulty: difficulty, Level: level,
		Seconds: 60 * level, Wins: level, Losses: 2}
}

func TestCleanName(t *testing.T) {
	good := map[string]string{"  Ann  ": "Ann", "a  b": "a b", "Zoë_1.x": "Zoë_1.x"}
	for in, want := range good {
		got, err := CleanName(in)
		if err != nil || got != want {
			t.Errorf("CleanName(%q) = %q, %v", in, got, err)
		}
	}
	for _, bad := range []string{"", "   ", "<script>", "abcdefghijklmnopq", "a\x00b"} {
		if _, err := CleanName(bad); !errors.Is(err, ErrInvalid) {
			t.Errorf("CleanName(%q) accepted", bad)
		}
	}
}

func TestValidate(t *testing.T) {
	s := sub(" Ann ", "normal", 12)
	e, err := s.Validate()
	if err != nil {
		t.Fatal(err)
	}
	if e.Name != "Ann" || e.Level != 12 || e.Score != s.Score {
		t.Fatalf("entry %+v", e)
	}
	exact := sub("A", "insane", 40)
	exact.Score = MaxScore(1, 40, "insane")
	if _, err := exact.Validate(); err != nil {
		t.Errorf("maximum score rejected: %v", err)
	}
	zero := Submission{Name: "Z", Difficulty: "easy", Level: 0, Seconds: 0}
	if _, err := zero.Validate(); err != nil {
		t.Errorf("zero run rejected: %v", err)
	}
	mut := map[string]func(*Submission){
		"difficulty":   func(s *Submission) { s.Difficulty = "x" },
		"score high":   func(s *Submission) { s.Score = MaxScore(1, s.Level, s.Difficulty) + 1 },
		"score neg":    func(s *Submission) { s.Score = -1 },
		"level high":   func(s *Submission) { s.Level = 41 },
		"level neg":    func(s *Submission) { s.Level = -1 },
		"wins":         func(s *Submission) { s.Wins = s.Level - 1 },
		"losses neg":   func(s *Submission) { s.Losses = -1 },
		"losses huge":  func(s *Submission) { s.Losses = 10001 },
		"too fast":     func(s *Submission) { s.Seconds = 10*s.Level - 1 },
		"too long":     func(s *Submission) { s.Seconds = 30*24*3600 + 1 },
		"name":         func(s *Submission) { s.Name = "<b>" },
		"easy for max": func(s *Submission) { s.Difficulty = "super-easy" },
	}
	for name, m := range mut {
		b := sub("A", "normal", 12)
		m(&b)
		if _, err := b.Validate(); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: accepted (%v)", name, err)
		}
	}
}

func TestStartLevel(t *testing.T) {
	ok := Submission{Name: "Cont", Difficulty: "hard", StartLevel: 21, Level: 30, Wins: 10, Losses: 1, Seconds: 100,
		Score: MaxScore(21, 30, "hard")}
	e, err := ok.Validate()
	if err != nil {
		t.Fatal(err)
	}
	if e.StartLevel != 21 || e.Level != 30 {
		t.Fatalf("entry %+v", e)
	}
	none := Submission{Name: "None", Difficulty: "hard", StartLevel: 21, Level: 20}
	if _, err := none.Validate(); err != nil {
		t.Errorf("nothing beaten rejected: %v", err)
	}
	def := Submission{Name: "Def", Difficulty: "easy", Level: 2, Wins: 2, Seconds: 20, Score: 10}
	if e, err := def.Validate(); err != nil || e.StartLevel != 1 {
		t.Errorf("default start level: %+v %v", e, err)
	}
	mut := map[string]func(*Submission){
		"start high":  func(s *Submission) { s.StartLevel = 41 },
		"start neg":   func(s *Submission) { s.StartLevel = -1 },
		"below start": func(s *Submission) { s.Level = 19 },
		"few wins":    func(s *Submission) { s.Wins = 9 },
		"too fast":    func(s *Submission) { s.Seconds = 99 },
		"score":       func(s *Submission) { s.Score++ },
		"later start": func(s *Submission) { s.StartLevel = 22 }, // max shrinks, and wins/seconds still fit
	}
	for name, m := range mut {
		b := ok
		m(&b)
		if _, err := b.Validate(); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: accepted", name)
		}
	}
}

func TestStoreRankingAndPersistence(t *testing.T) {
	dir := t.TempDir()
	st, err := Open(dir, 3)
	if err != nil {
		t.Fatal(err)
	}
	clock := time.Date(2026, 12, 20, 12, 0, 0, 0, time.UTC)
	st.now = func() time.Time { clock = clock.Add(time.Minute); return clock }
	for i, d := range []string{"easy", "insane", "hard", "super-easy", "super-hard"} {
		if _, _, err := st.Add(sub(string(rune('A'+i)), d, 20)); err != nil {
			t.Fatal(err)
		}
	}
	all := st.Top("all")
	if len(all) != 3 || all[0].Difficulty != "insane" || all[1].Difficulty != "super-hard" || all[2].Difficulty != "hard" {
		t.Fatalf("unexpected top: %+v", all)
	}
	if got := st.Top("easy"); len(got) != 1 {
		t.Fatalf("easy table: %+v", got)
	}
	// ties: the higher level first, then the earlier date
	a := Submission{Name: "Low", Score: 500, Difficulty: "normal", Level: 2, Seconds: 100, Wins: 2}
	b := Submission{Name: "High", Score: 500, Difficulty: "normal", Level: 5, Seconds: 100, Wins: 5}
	c := Submission{Name: "Later", Score: 500, Difficulty: "normal", Level: 5, Seconds: 100, Wins: 5}
	for _, s := range []Submission{a, b, c} {
		if _, _, err := st.Add(s); err != nil {
			t.Fatal(err)
		}
	}
	n := st.Top("normal")
	if len(n) != 3 || n[0].Name != "High" || n[1].Name != "Later" || n[2].Name != "Low" {
		t.Fatalf("tie order: %+v", n)
	}
	// a fourth, worse entry does not make the list of 3
	if rank, _, err := st.Add(Submission{Name: "Meh", Score: 1, Difficulty: "normal", Level: 1, Seconds: 10, Wins: 1}); err != nil || rank != 0 {
		t.Fatalf("rank %d err %v", rank, err)
	}

	st2, err := Open(dir, 3)
	if err != nil {
		t.Fatal(err)
	}
	if got := st2.Top("all"); len(got) != 3 || got[0].Difficulty != "insane" {
		t.Fatalf("not persisted: %+v", got)
	}
	if fi, err := os.Stat(filepath.Join(dir, "scores.json")); err != nil || fi.Mode().Perm() != 0o640 {
		t.Fatalf("file mode: %v %v", fi, err)
	}
	if tb := st2.Tables(); len(tb) != len(Multipliers) || len(tb["normal"]) != 3 {
		t.Fatalf("tables: %+v", tb)
	}
}

func TestCorruptFileIsSetAside(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "scores.json"), []byte("{nope"), 0o600)
	st, err := Open(dir, 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(st.Top("all")) != 0 {
		t.Fatal("expected empty store")
	}
	m, _ := filepath.Glob(filepath.Join(dir, "scores.json.corrupt-*"))
	if len(m) != 1 {
		t.Fatal("corrupt file not kept")
	}
}
