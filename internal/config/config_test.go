package config

import (
	"flag"
	"math"
	"os"
	"path/filepath"
	"testing"
)

func TestDefaultsValidate(t *testing.T) {
	c := Default()
	if err := c.Validate(); err != nil {
		t.Fatalf("defaults invalid: %v", err)
	}
}

func TestPrecedence(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "c.json")
	if err := os.WriteFile(file, []byte(`{"port":9000,"logLevel":"debug","game":{"variant":"killer","theme":"sakura"}}`), 0o600); err != nil {
		t.Fatal(err)
	}
	cfg := Default()
	fs := flag.NewFlagSet("t", flag.ContinueOnError)
	f := Register(fs, &cfg)
	if err := fs.Parse([]string{"-port", "9100", "-unlock-all"}); err != nil {
		t.Fatal(err)
	}
	snap := f.Snapshot()
	cfg = Default()
	if err := Load(file, &cfg); err != nil {
		t.Fatal(err)
	}
	env := map[string]string{"SUPERSUDOKU_VARIANT": "jigsaw", "SUPERSUDOKU_PORT": "9050", "SUPERSUDOKU_START_LEVEL": "12"}
	if err := f.ApplyEnv(func(k string) (string, bool) { v, ok := env[k]; return v, ok }); err != nil {
		t.Fatal(err)
	}
	if err := f.ApplyFlags(snap); err != nil {
		t.Fatal(err)
	}
	if cfg.Port != 9100 {
		t.Errorf("port = %d, want flag value 9100", cfg.Port)
	}
	if cfg.Game.Variant != "jigsaw" {
		t.Errorf("variant = %q, want env value jigsaw", cfg.Game.Variant)
	}
	if cfg.Game.Theme != "sakura" || cfg.LogLevel != "debug" {
		t.Errorf("theme %q / logLevel %q, want file values", cfg.Game.Theme, cfg.LogLevel)
	}
	if cfg.Game.StartLevel != 12 || !cfg.Game.UnlockAll {
		t.Errorf("startLevel %d unlockAll %v", cfg.Game.StartLevel, cfg.Game.UnlockAll)
	}
	if err := cfg.Validate(); err != nil {
		t.Fatal(err)
	}
}

func TestEveryGameFlagExists(t *testing.T) {
	cfg := Default()
	fs := flag.NewFlagSet("t", flag.ContinueOnError)
	Register(fs, &cfg)
	for _, name := range []string{"listen", "port", "data-dir", "trusted-proxies", "difficulty", "variant", "theme",
		"scenario", "language", "music-volume", "sfx-volume", "demo-idle", "demo", "skip-intro",
		"unlock-all", "start-level", "demo-speed", "ruleset", "puzzle-cache", "puzzle-workers", "player-name", "exit-url", "sandbox", "tls", "tls-cert", "tls-key"} {
		if fs.Lookup(name) == nil {
			t.Errorf("missing flag -%s", name)
		}
	}
}

func TestUnknownFieldRejected(t *testing.T) {
	file := filepath.Join(t.TempDir(), "c.json")
	os.WriteFile(file, []byte(`{"prot":1}`), 0o600)
	cfg := Default()
	if err := Load(file, &cfg); err == nil {
		t.Fatal("expected error for unknown field")
	}
}

func TestValidateRejects(t *testing.T) {
	cases := map[string]func(*Config){
		"port":        func(c *Config) { c.Port = 70000 },
		"difficulty":  func(c *Config) { c.Game.DefaultDifficulty = "godlike" },
		"variant":     func(c *Config) { c.Game.Variant = "chess" },
		"theme":       func(c *Config) { c.Game.Theme = "nope" },
		"tls":         func(c *Config) { c.TLS.Enabled = true },
		"volume":      func(c *Config) { c.Game.MusicVolume = 2 },
		"nan volume":  func(c *Config) { c.Game.SfxVolume = math.NaN() },
		"ruleset":     func(c *Config) { c.Game.Ruleset = "chaos" },
		"scenario":    func(c *Config) { c.Game.Scenario = "moon" },
		"language":    func(c *Config) { c.Game.Language = "de" },
		"start level": func(c *Config) { c.Game.StartLevel = 41 },
		"level zero":  func(c *Config) { c.Game.StartLevel = 0 },
		"demo speed":  func(c *Config) { c.Game.DemoSpeed = 9 },
		"workers":     func(c *Config) { c.Puzzles.MaxConcurrent = 0 },
		"demo idle":   func(c *Config) { c.Game.DemoIdle = -1 },
		"player name": func(c *Config) { c.Game.PlayerName = "<script>" },
		"long name":   func(c *Config) { c.Game.PlayerName = "abcdefghijklmnopq" },
		"exit url":    func(c *Config) { c.Game.ExitURL = "javascript:alert(1)" },
		"proxy":       func(c *Config) { c.TrustedProxies = []string{"not-a-net"} },
	}
	for name, mut := range cases {
		c := Default()
		mut(&c)
		if err := c.Validate(); err == nil {
			t.Errorf("%s: expected validation error", name)
		}
	}
}

func TestValidateAccepts(t *testing.T) {
	c := Default()
	c.Game.PlayerName = "Zoë Ann_1"
	c.Game.StartLevel = 40
	c.Game.Scenario = "castle"
	c.Game.ExitURL = "https://arcade.example.com/"
	if err := c.Validate(); err != nil {
		t.Fatal(err)
	}
}

func TestEnvName(t *testing.T) {
	if got := EnvName("tls-cert"); got != "SUPERSUDOKU_TLS_CERT" {
		t.Fatal(got)
	}
}
