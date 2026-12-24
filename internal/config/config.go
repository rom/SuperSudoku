// Package config holds the SuperSudoku server configuration.
//
// Values are resolved in this order, later sources winning:
//
//	built-in defaults < JSON config file (-config) < SUPERSUDOKU_* environment < command line flags
//
// Every option has a command line flag; Register lists them. The same names,
// upper-cased with "-" replaced by "_" and prefixed with SUPERSUDOKU_, are
// read from the environment (e.g. -data-dir -> SUPERSUDOKU_DATA_DIR).
package config

import (
	"bytes"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"github.com/rom/supersudoku/internal/sudoku"
	"net"
	"net/netip"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Duration is a time.Duration that reads and writes "15s"-style JSON strings.
type Duration struct{ time.Duration }

// MarshalJSON implements json.Marshaler.
func (d Duration) MarshalJSON() ([]byte, error) { return json.Marshal(d.String()) }

// UnmarshalJSON implements json.Unmarshaler (string or number of seconds).
func (d *Duration) UnmarshalJSON(b []byte) error {
	var s string
	if err := json.Unmarshal(b, &s); err == nil {
		v, err := time.ParseDuration(s)
		if err != nil {
			return err
		}
		d.Duration = v
		return nil
	}
	var n float64
	if err := json.Unmarshal(b, &n); err != nil {
		return fmt.Errorf("duration must be a string like \"15s\" or a number of seconds")
	}
	d.Duration = time.Duration(n * float64(time.Second))
	return nil
}

// TLS configures HTTPS.
type TLS struct {
	Enabled  bool   `json:"enabled"`
	CertFile string `json:"certFile"`
	KeyFile  string `json:"keyFile"`
	// RedirectHTTPPort, when > 0, opens a plain HTTP listener on that port
	// that redirects to HTTPS (and serves ACME http-01 challenges).
	RedirectHTTPPort int `json:"redirectHttpPort"`
	// ACMEWebroot is served at /.well-known/acme-challenge/ on the redirect
	// listener (for certbot --webroot renewals without downtime).
	ACMEWebroot string `json:"acmeWebroot"`
	// HSTS max-age in seconds (0 = no Strict-Transport-Security header).
	HSTSMaxAge int `json:"hstsMaxAge"`
	// MinVersion: "1.2" or "1.3".
	MinVersion string `json:"minVersion"`
}

// Scores configures the top-10 lists.
type Scores struct {
	Enabled bool `json:"enabled"`
	// MaxEntries kept per difficulty (the "top 10").
	MaxEntries int `json:"maxEntries"`
	// SubmitPerMinute is the per client address submission rate.
	SubmitPerMinute int `json:"submitPerMinute"`
}

// Game holds gameplay defaults that are sent to the browser client.
// Players can still change their own settings in the game.
type Game struct {
	// DefaultDifficulty: super-easy, easy, normal, hard, super-hard, insane.
	DefaultDifficulty string `json:"defaultDifficulty"`
	// Variant is the default Sudoku variant for free play (see Variants).
	Variant string `json:"variant"`
	// Ruleset is the default rule set: standard (hearts, mistakes shown),
	// paper (no checking until the grid is full), zen (no hearts, no clock),
	// timeattack (beat the clock).
	Ruleset string `json:"ruleset"`
	// Theme is the look of the board and the digits.
	Theme string `json:"theme"`
	// Scenario is the default background for free play ("auto" = changes
	// with the variant).
	Scenario string `json:"scenario"`
	// Language is for browsers that prefer none of the game's: "auto" (English), "en" or "sv".
	Language    string  `json:"language"`
	MusicVolume float64 `json:"musicVolume"`
	SfxVolume   float64 `json:"sfxVolume"`
	// DemoIdle starts the demo (the computer solves puzzles) after this
	// many seconds on the title screen without input (0 = never).
	DemoIdle int `json:"demoIdle"`
	// Demo starts the client directly in demo mode (kiosk / attract mode).
	Demo bool `json:"demo"`
	// SkipIntro skips the opening film.
	SkipIntro bool `json:"skipIntro"`
	// UnlockAll makes all 40 campaign levels available at once.
	UnlockAll bool `json:"unlockAll"`
	// StartLevel is the campaign level a new run starts at (1-40).
	StartLevel int `json:"startLevel"`
	// DemoSpeed multiplies the speed of the demo solver (0.25-4).
	DemoSpeed float64 `json:"demoSpeed"`
	// PlayerName pre-fills the name for the top 10 ("" = ask).
	PlayerName string `json:"playerName"`
	// ExitURL is where "Exit" goes when the game is not inside the arcade
	// launcher ("" = the title screen only).
	ExitURL string `json:"exitUrl"`
}

// Puzzles configures the puzzle generator.
type Puzzles struct {
	// CacheSize is the number of generated puzzles kept in memory.
	CacheSize int `json:"cacheSize"`
	// MaxConcurrent limits simultaneous generations (CPU protection).
	MaxConcurrent int `json:"maxConcurrent"`
	// PerMinute limits uncached puzzle requests per client address.
	PerMinute int `json:"perMinute"`
	// Pregenerate warms the cache with the campaign at the default
	// difficulty in the background at start-up.
	Pregenerate bool `json:"pregenerate"`
}

// Sandbox configures the in-process confinement (Linux).
type Sandbox struct {
	Enabled          bool   `json:"enabled"`
	User             string `json:"user"`
	Group            string `json:"group"`
	NoNewPrivs       bool   `json:"noNewPrivs"`
	Landlock         bool   `json:"landlock"`
	Seccomp          bool   `json:"seccomp"`
	DropCapabilities bool   `json:"dropCapabilities"`
	Strict           bool   `json:"strict"`
}

// Timeouts for the HTTP server.
type Timeouts struct {
	ReadHeader Duration `json:"readHeader"`
	Read       Duration `json:"read"`
	Write      Duration `json:"write"`
	Idle       Duration `json:"idle"`
	Shutdown   Duration `json:"shutdown"`
}

// Config is the complete configuration.
type Config struct {
	Listen    string `json:"listen"`
	Port      int    `json:"port"`
	DataDir   string `json:"dataDir"`
	LogLevel  string `json:"logLevel"`
	LogFormat string `json:"logFormat"`

	// TrustProxyHeaders trusts X-Forwarded-For from any peer. Prefer
	// TrustedProxies, which trusts it only from the listed networks.
	TrustProxyHeaders bool     `json:"trustProxyHeaders"`
	TrustedProxies    []string `json:"trustedProxies"`
	// FrameAncestors is the CSP frame-ancestors list ("'self'" by default).
	// The arcade launcher rewrites it to its own origin.
	FrameAncestors []string `json:"frameAncestors"`
	MaxBodyBytes   int64    `json:"maxBodyBytes"`

	TLS      TLS      `json:"tls"`
	Scores   Scores   `json:"scores"`
	Game     Game     `json:"game"`
	Puzzles  Puzzles  `json:"puzzles"`
	Sandbox  Sandbox  `json:"sandbox"`
	Timeouts Timeouts `json:"timeouts"`
}

// Difficulties known to the game, easiest first.
var Difficulties = []string{"super-easy", "easy", "normal", "hard", "super-hard", "insane"}

// Variants, themes, scenarios, views and languages known to the client.
var (
	Variants  = sudoku.VariantIDs()
	Rulesets  = []string{"standard", "paper", "zen", "timeattack"}
	Themes    = []string{"washi", "sumi", "sakura", "indigo", "matcha", "contrast"}
	Scenarios = []string{"auto", "garden", "castle", "gameroom", "livingroom", "beach", "lounge"}
	Languages = []string{"auto", "en", "sv"}
)

// Levels is the length of the campaign.
const Levels = 40

// Default returns the built-in defaults.
func Default() Config {
	return Config{
		Listen:         "0.0.0.0",
		Port:           8080,
		DataDir:        "data",
		LogLevel:       "info",
		LogFormat:      "text",
		FrameAncestors: []string{"'self'"},
		MaxBodyBytes:   16384,
		TLS:            TLS{MinVersion: "1.2", HSTSMaxAge: 0},
		Scores:         Scores{Enabled: true, MaxEntries: 10, SubmitPerMinute: 6},
		Game: Game{
			DefaultDifficulty: "normal", Variant: "classic", Ruleset: "standard", Theme: "washi",
			Scenario: "auto", Language: "auto", MusicVolume: 0.6,
			SfxVolume: 0.8, DemoIdle: 60, StartLevel: 1, DemoSpeed: 1,
		},
		Puzzles: Puzzles{CacheSize: 512, MaxConcurrent: 2, PerMinute: 30, Pregenerate: true},
		Sandbox: Sandbox{
			Enabled: true, User: "supersudoku", Group: "supersudoku",
			NoNewPrivs: true, Landlock: true, Seccomp: true, DropCapabilities: true,
		},
		Timeouts: Timeouts{
			ReadHeader: Duration{5 * time.Second}, Read: Duration{15 * time.Second},
			Write: Duration{30 * time.Second}, Idle: Duration{120 * time.Second},
			Shutdown: Duration{10 * time.Second},
		},
	}
}

// Load reads a JSON config file over the defaults. Unknown keys are errors,
// so typos do not pass silently.
func Load(path string, into *Config) error {
	b, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if err := dec.Decode(into); err != nil {
		return fmt.Errorf("%s: %w", path, err)
	}
	return nil
}

// ---------------------------------------------------------------------------
// Flags

// Flags is the set of command line options bound to a Config.
type Flags struct {
	fs   *flag.FlagSet
	cfg  *Config
	sets map[string]func(string) error
}

type setter struct {
	name, usage string
	get         func() string
	set         func(string) error
	isBool      bool
}

type flagValue struct{ s *setter }

func (v flagValue) String() string {
	if v.s == nil || v.s.get == nil {
		return ""
	}
	return v.s.get()
}
func (v flagValue) Set(x string) error { return v.s.set(x) }
func (v flagValue) IsBoolFlag() bool   { return v.s.isBool }

// Register adds every configuration option to fs. The values are applied to
// cfg by Apply, after the config file has been loaded.
func Register(fs *flag.FlagSet, cfg *Config) *Flags {
	f := &Flags{fs: fs, cfg: cfg, sets: map[string]func(string) error{}}
	str := func(name, usage string, p *string) {
		f.add(setter{name: name, usage: usage, get: func() string { return *p }, set: func(s string) error { *p = s; return nil }})
	}
	integer := func(name, usage string, p *int) {
		f.add(setter{name: name, usage: usage, get: func() string { return strconv.Itoa(*p) }, set: func(s string) error {
			n, err := strconv.Atoi(s)
			if err != nil {
				return err
			}
			*p = n
			return nil
		}})
	}
	boolean := func(name, usage string, p *bool) {
		f.add(setter{name: name, usage: usage, isBool: true, get: func() string { return strconv.FormatBool(*p) }, set: func(s string) error {
			b, err := strconv.ParseBool(s)
			if err != nil {
				return err
			}
			*p = b
			return nil
		}})
	}
	float := func(name, usage string, p *float64) {
		f.add(setter{name: name, usage: usage, get: func() string { return strconv.FormatFloat(*p, 'g', -1, 64) }, set: func(s string) error {
			n, err := strconv.ParseFloat(s, 64)
			if err != nil {
				return err
			}
			*p = n
			return nil
		}})
	}
	list := func(name, usage string, p *[]string) {
		f.add(setter{name: name, usage: usage, get: func() string { return strings.Join(*p, ",") }, set: func(s string) error {
			*p = splitList(s)
			return nil
		}})
	}
	dur := func(name, usage string, p *Duration) {
		f.add(setter{name: name, usage: usage, get: func() string { return p.String() }, set: func(s string) error {
			v, err := time.ParseDuration(s)
			if err != nil {
				return err
			}
			p.Duration = v
			return nil
		}})
	}

	str("listen", "address to listen on (e.g. 0.0.0.0, 127.0.0.1, ::)", &cfg.Listen)
	integer("port", "TCP port to listen on", &cfg.Port)
	str("data-dir", "directory for persistent data (the top-10 lists)", &cfg.DataDir)
	str("log-level", "log level: debug, info, warn, error", &cfg.LogLevel)
	str("log-format", "log format: text or json", &cfg.LogFormat)
	boolean("trust-proxy-headers", "trust X-Forwarded-For from any peer (only behind a reverse proxy)", &cfg.TrustProxyHeaders)
	list("trusted-proxies", "comma separated networks whose X-Forwarded-For is trusted (e.g. 127.0.0.1/32)", &cfg.TrustedProxies)
	list("frame-ancestors", "comma separated CSP frame-ancestors (who may embed the game)", &cfg.FrameAncestors)
	f.add(setter{name: "max-body-bytes", usage: "largest accepted request body", get: func() string { return strconv.FormatInt(cfg.MaxBodyBytes, 10) }, set: func(s string) error {
		n, err := strconv.ParseInt(s, 10, 64)
		cfg.MaxBodyBytes = n
		return err
	}})

	boolean("tls", "serve HTTPS", &cfg.TLS.Enabled)
	str("tls-cert", "TLS certificate chain (PEM)", &cfg.TLS.CertFile)
	str("tls-key", "TLS private key (PEM)", &cfg.TLS.KeyFile)
	integer("http-redirect-port", "plain HTTP port redirecting to HTTPS (0 = off)", &cfg.TLS.RedirectHTTPPort)
	str("acme-webroot", "directory served at /.well-known/acme-challenge/ on the redirect port", &cfg.TLS.ACMEWebroot)
	integer("hsts-max-age", "Strict-Transport-Security max-age in seconds (0 = off)", &cfg.TLS.HSTSMaxAge)
	str("tls-min-version", "minimum TLS version: 1.2 or 1.3", &cfg.TLS.MinVersion)

	boolean("scores", "enable the top-10 lists", &cfg.Scores.Enabled)
	integer("max-scores", "entries kept per difficulty", &cfg.Scores.MaxEntries)
	integer("score-rate", "score submissions per minute per client address", &cfg.Scores.SubmitPerMinute)

	str("difficulty", "default difficulty: "+strings.Join(Difficulties, ", "), &cfg.Game.DefaultDifficulty)
	str("variant", "default variant: "+strings.Join(Variants, ", "), &cfg.Game.Variant)
	str("theme", "default theme: "+strings.Join(Themes, ", "), &cfg.Game.Theme)
	str("scenario", "default scenario: "+strings.Join(Scenarios, ", "), &cfg.Game.Scenario)
	str("ruleset", "default rule set: "+strings.Join(Rulesets, ", "), &cfg.Game.Ruleset)
	str("language", "language for browsers that prefer none of these: auto (= English), en, sv", &cfg.Game.Language)
	float("music-volume", "default music volume 0..1", &cfg.Game.MusicVolume)
	float("sfx-volume", "default sound effect volume 0..1", &cfg.Game.SfxVolume)
	integer("demo-idle", "seconds on the title screen before the demo starts (0 = never)", &cfg.Game.DemoIdle)
	boolean("demo", "start in demo mode (the computer solves puzzles, attract mode)", &cfg.Game.Demo)
	boolean("skip-intro", "skip the opening film", &cfg.Game.SkipIntro)
	boolean("unlock-all", "unlock all 40 campaign levels", &cfg.Game.UnlockAll)
	integer("start-level", "campaign level a new run starts at (1-40)", &cfg.Game.StartLevel)
	float("demo-speed", "speed of the demo solver (0.25-4)", &cfg.Game.DemoSpeed)
	integer("puzzle-cache", "generated puzzles kept in memory", &cfg.Puzzles.CacheSize)
	integer("puzzle-workers", "simultaneous puzzle generations", &cfg.Puzzles.MaxConcurrent)
	integer("puzzle-rate", "uncached puzzle requests per minute per client address", &cfg.Puzzles.PerMinute)
	boolean("pregenerate", "generate the campaign puzzles in the background at start-up", &cfg.Puzzles.Pregenerate)
	str("player-name", "default player name for the top 10 (\"\" = ask)", &cfg.Game.PlayerName)
	str("exit-url", "URL the Exit button opens when not running in the arcade launcher", &cfg.Game.ExitURL)

	boolean("sandbox", "confine the process (Landlock, seccomp, capabilities, no_new_privs)", &cfg.Sandbox.Enabled)
	boolean("sandbox-strict", "fail when a sandbox mechanism is unavailable", &cfg.Sandbox.Strict)
	str("user", "user to switch to when started as root", &cfg.Sandbox.User)
	str("group", "group to switch to when started as root", &cfg.Sandbox.Group)
	boolean("landlock", "apply Landlock file system and network rules", &cfg.Sandbox.Landlock)
	boolean("seccomp", "apply the seccomp system call filter", &cfg.Sandbox.Seccomp)
	boolean("no-new-privs", "set no_new_privs (always set when Landlock or seccomp is on)", &cfg.Sandbox.NoNewPrivs)
	boolean("sandbox-drop-caps", "drop all capabilities after binding the sockets", &cfg.Sandbox.DropCapabilities)

	dur("read-timeout", "HTTP read timeout", &cfg.Timeouts.Read)
	dur("write-timeout", "HTTP write timeout", &cfg.Timeouts.Write)
	dur("idle-timeout", "HTTP keep-alive idle timeout", &cfg.Timeouts.Idle)
	return f
}

func (f *Flags) add(s setter) {
	sp := &s
	f.fs.Var(flagValue{sp}, s.name, s.usage)
	f.sets[s.name] = s.set
}

// EnvName returns the environment variable for a flag name.
func EnvName(flagName string) string {
	return "SUPERSUDOKU_" + strings.ToUpper(strings.ReplaceAll(flagName, "-", "_"))
}

// Snapshot records the flags given on the command line so that they can be
// re-applied after the config file and environment were read.
func (f *Flags) Snapshot() map[string]string {
	out := map[string]string{}
	f.fs.Visit(func(fl *flag.Flag) {
		if _, ok := f.sets[fl.Name]; ok {
			out[fl.Name] = fl.Value.String()
		}
	})
	return out
}

// ApplyEnv sets options from SUPERSUDOKU_* variables.
func (f *Flags) ApplyEnv(lookup func(string) (string, bool)) error {
	for name, set := range f.sets {
		if v, ok := lookup(EnvName(name)); ok {
			if err := set(v); err != nil {
				return fmt.Errorf("%s: %w", EnvName(name), err)
			}
		}
	}
	return nil
}

// ApplyFlags re-applies a Snapshot.
func (f *Flags) ApplyFlags(snap map[string]string) error {
	for name, v := range snap {
		if err := f.sets[name](v); err != nil {
			return fmt.Errorf("-%s: %w", name, err)
		}
	}
	return nil
}

func splitList(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// ---------------------------------------------------------------------------
// Validation

var (
	exitURLRe = regexp.MustCompile(`^(https?://[^\s"'<>]+|/[^\s"'<>]*)$`)
	// the same rule as the top 10 (internal/scores.CleanName), in ASCII
	// and Unicode letters
	playerNameRe = regexp.MustCompile(`^[\p{L}\p{N}_.-]([\p{L}\p{N} _.-]{0,14}[\p{L}\p{N}_.-])?$`)
	ancestorRe   = regexp.MustCompile(`^('self'|'none'|https?://[A-Za-z0-9.*-]+(:[0-9]+|:\*)?|[A-Za-z0-9.*-]+(:[0-9]+)?)$`)
)

// Validate checks the configuration and normalises a few values.
func (c *Config) Validate() error {
	var errs []error
	bad := func(format string, a ...any) { errs = append(errs, fmt.Errorf(format, a...)) }

	if c.Listen != "" && net.ParseIP(c.Listen) == nil && c.Listen != "localhost" {
		bad("listen: %q is not an IP address", c.Listen)
	}
	if c.Port < 1 || c.Port > 65535 {
		bad("port: %d out of range 1-65535", c.Port)
	}
	if c.DataDir == "" {
		bad("dataDir must not be empty")
	}
	switch c.LogLevel {
	case "debug", "info", "warn", "error":
	default:
		bad("logLevel: %q (debug, info, warn, error)", c.LogLevel)
	}
	switch c.LogFormat {
	case "text", "json":
	default:
		bad("logFormat: %q (text, json)", c.LogFormat)
	}
	for _, p := range c.TrustedProxies {
		if _, err := ParsePrefix(p); err != nil {
			bad("trustedProxies: %v", err)
		}
	}
	if len(c.FrameAncestors) == 0 {
		c.FrameAncestors = []string{"'none'"}
	}
	for _, a := range c.FrameAncestors {
		if !ancestorRe.MatchString(a) {
			bad("frameAncestors: %q is not a valid CSP source", a)
		}
	}
	if c.MaxBodyBytes < 256 || c.MaxBodyBytes > 1<<20 {
		bad("maxBodyBytes: %d out of range 256-1048576", c.MaxBodyBytes)
	}
	if c.TLS.Enabled {
		if c.TLS.CertFile == "" || c.TLS.KeyFile == "" {
			bad("tls: certFile and keyFile are required")
		}
		if c.TLS.RedirectHTTPPort == c.Port {
			bad("tls.redirectHttpPort must differ from port")
		}
	}
	if c.TLS.RedirectHTTPPort < 0 || c.TLS.RedirectHTTPPort > 65535 {
		bad("tls.redirectHttpPort out of range")
	}
	switch c.TLS.MinVersion {
	case "1.2", "1.3":
	default:
		bad("tls.minVersion: %q (1.2 or 1.3)", c.TLS.MinVersion)
	}
	if c.TLS.HSTSMaxAge < 0 {
		bad("tls.hstsMaxAge must be >= 0")
	}
	if c.Scores.MaxEntries < 1 || c.Scores.MaxEntries > 100 {
		bad("scores.maxEntries: %d out of range 1-100", c.Scores.MaxEntries)
	}
	if c.Scores.SubmitPerMinute < 1 || c.Scores.SubmitPerMinute > 600 {
		bad("scores.submitPerMinute: %d out of range 1-600", c.Scores.SubmitPerMinute)
	}
	if !contains(Difficulties, c.Game.DefaultDifficulty) {
		bad("game.defaultDifficulty: %q (%s)", c.Game.DefaultDifficulty, strings.Join(Difficulties, ", "))
	}
	if !contains(Variants, c.Game.Variant) {
		bad("game.variant: %q (%s)", c.Game.Variant, strings.Join(Variants, ", "))
	}
	if !contains(Themes, c.Game.Theme) {
		bad("game.theme: %q (%s)", c.Game.Theme, strings.Join(Themes, ", "))
	}
	if !contains(Scenarios, c.Game.Scenario) {
		bad("game.scenario: %q (%s)", c.Game.Scenario, strings.Join(Scenarios, ", "))
	}
	if !contains(Rulesets, c.Game.Ruleset) {
		bad("game.ruleset: %q (%s)", c.Game.Ruleset, strings.Join(Rulesets, ", "))
	}
	if c.Puzzles.CacheSize < 0 || c.Puzzles.CacheSize > 100000 {
		bad("puzzles.cacheSize: %d out of range 0-100000", c.Puzzles.CacheSize)
	}
	if c.Puzzles.MaxConcurrent < 1 || c.Puzzles.MaxConcurrent > 64 {
		bad("puzzles.maxConcurrent: %d out of range 1-64", c.Puzzles.MaxConcurrent)
	}
	if c.Puzzles.PerMinute < 1 || c.Puzzles.PerMinute > 6000 {
		bad("puzzles.perMinute: %d out of range 1-6000", c.Puzzles.PerMinute)
	}
	if !contains(Languages, c.Game.Language) {
		bad("game.language: %q (auto, en, sv)", c.Game.Language)
	}
	if !(c.Game.MusicVolume >= 0 && c.Game.MusicVolume <= 1) || !(c.Game.SfxVolume >= 0 && c.Game.SfxVolume <= 1) {
		bad("game volumes must be within 0..1")
	}
	if c.Game.DemoIdle < 0 || c.Game.DemoIdle > 3600 {
		bad("game.demoIdle: %d out of range 0-3600", c.Game.DemoIdle)
	}
	if c.Game.StartLevel < 1 || c.Game.StartLevel > Levels {
		bad("game.startLevel: %d out of range 1-%d", c.Game.StartLevel, Levels)
	}
	if !(c.Game.DemoSpeed >= 0.25 && c.Game.DemoSpeed <= 4) {
		bad("game.demoSpeed: %v out of range 0.25-4", c.Game.DemoSpeed)
	}
	if c.Game.PlayerName != "" && !playerNameRe.MatchString(c.Game.PlayerName) {
		bad("game.playerName: %q must be 1-16 letters, digits, spaces, - _ .", c.Game.PlayerName)
	}
	if c.Game.ExitURL != "" && !exitURLRe.MatchString(c.Game.ExitURL) {
		bad("game.exitUrl: %q must be an http(s) URL or an absolute path", c.Game.ExitURL)
	}
	for name, d := range map[string]Duration{"readHeader": c.Timeouts.ReadHeader, "read": c.Timeouts.Read, "write": c.Timeouts.Write, "idle": c.Timeouts.Idle, "shutdown": c.Timeouts.Shutdown} {
		if d.Duration <= 0 || d.Duration > time.Hour {
			bad("timeouts.%s: %v out of range (0, 1h]", name, d.Duration)
		}
	}
	return errors.Join(errs...)
}

// ParsePrefix accepts "10.0.0.0/8" or a single address.
func ParsePrefix(s string) (netip.Prefix, error) {
	if strings.Contains(s, "/") {
		return netip.ParsePrefix(s)
	}
	a, err := netip.ParseAddr(s)
	if err != nil {
		return netip.Prefix{}, err
	}
	return netip.PrefixFrom(a, a.BitLen()), nil
}

func contains(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}

// Addr returns host:port for the main listener.
func (c *Config) Addr() string { return net.JoinHostPort(c.Listen, strconv.Itoa(c.Port)) }
