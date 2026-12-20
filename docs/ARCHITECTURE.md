# SuperSudoku – architecture

```
                 browser (ES modules, Canvas 2D, Web Audio)
   ┌──────────────────────────────────────────────────────────────────┐
   │  main.js  App: boot, layout, render loop, game flow, demo         │
   │   ├─ ui.js        DOM screens, dialogs, HUD, number pad            │
   │   ├─ board.js     the grid on canvas (cached layers + animations)   │
   │   ├─ sudoku.js    puzzle state, rule checks, hints, undo            │
   │   ├─ campaign.js  40 levels, hearts, scoring                         │
   │   ├─ art/         scenes (6) and characters (10), procedural        │
   │   ├─ cinema.js    film sequences (intro, bosses, clears, ending)    │
   │   ├─ audio.js     procedural music and sound effects                │
   │   ├─ input.js     keyboard, gamepad, key remapping                  │
   │   ├─ store.js     settings and progress in localStorage             │
   │   ├─ i18n.js      English / Swedish                                 │
   │   └─ arcade.js    arcade launcher bridge                            │
   └───────────────┬──────────────────────────────────────────────────┘
                   │ GET /api/config · GET /api/puzzle · GET/POST /api/scores
   ┌───────────────┴──────────────────────────────────────────────────┐
   │  supersudoku (Go, static binary)                                  │
   │   cmd/supersudoku   flags, config, listeners, sandbox, shutdown    │
   │   internal/server   routes, security headers, rate limits, static   │
   │   internal/sudoku   variants, solver, grader, generator              │
   │   internal/campaign level plan (mirrors web/js/campaign.js)          │
   │   internal/scores   top-10 tables, plausibility checks, storage      │
   │   internal/config   defaults < file < env < flags, validation        │
   │   internal/sandbox  setuid, Landlock, seccomp, capabilities          │
   │   web (embed)       the whole client, embedded with go:embed         │
   └──────────────────────────────────────────────────────────────────┘
```

## Server

**`cmd/supersudoku`** parses the configuration (`internal/config`), opens
the listeners (HTTP, optional HTTPS and an HTTP→HTTPS redirect with an ACME
webroot), loads the scores, then calls `sandbox.Apply` – from then on the
process cannot open new files outside its data directory, execute programs
or make outbound connections. It starts pre-generating the campaign puzzles
in the background, serves, and on `SIGINT`/`SIGTERM` shuts down gracefully.

**`internal/server`** holds the routes:

| route | handler |
|---|---|
| `GET /`, static files | embedded files from memory, with strong `ETag`s, gzip variants and `no-cache` revalidation |
| `GET /healthz`, `/readyz` | liveness and readiness |
| `GET /api/version`, `/api/config` | version; game defaults and allowed values for the client |
| `GET /api/puzzle` | `puzzles.go`: cached, deduplicated, rate-limited generation |
| `GET /api/scores`, `POST /api/scores` | top 10 per difficulty |

Every response gets the security headers (strict CSP, `nosniff`, …, see
[SECURITY.md](SECURITY.md)). Client addresses for rate limits honour
`X-Forwarded-For` only from trusted proxies.

### Puzzle engine

`internal/sudoku` is a self-contained generator for all 15 variants.

- **`variant.go`** describes a variant as data: size, box shape, extra
  houses (diagonals, windows, centre cells), jigsaw regions, killer cages,
  parity marks, anti-knight/anti-king. A `model` precomputes for every cell
  its houses and peers (cells that may not share its digit, including
  knight/king moves and cage mates). `Layout` is the JSON the client gets.
- **`solver.go`** is a bitmask backtracking solver: candidates are `uint32`
  masks, the cell with the fewest candidates is chosen first (MRV), hidden
  singles are propagated, and for killer cages the remaining sum prunes the
  candidates (`cageMask`). It counts solutions up to a limit under a
  *node budget* – a count of search steps, not a time limit, so the result
  is the same on every machine.
- **`grade.go`** is a human-style logic solver used to grade puzzles. It
  applies techniques in order of difficulty – singles, locked candidates and
  cage combinations, naked/hidden subsets, X-wing – and reports the hardest
  one it needed (or "guess" when logic alone stalls).
- **`generate.go`**: a seeded PCG random generator (seed ⊕ hash of variant
  and difficulty) fills a complete grid, builds the jigsaw regions (random
  border swaps that keep every region connected) or killer cages if needed,
  then removes givens – in symmetric pairs where the variant allows – while
  the solution stays unique and the grade stays within the difficulty's
  technique ceiling, down to the difficulty's clue floor. The same seed
  always produces the same puzzle.

`puzzles.go` wraps it: an LRU cache (`puzzles.cacheSize`), in-flight
deduplication (identical concurrent requests wait for one generation), a
semaphore (`puzzles.maxConcurrent`), a 60 s deadline and a per-client rate
limit that only counts cache misses. At start-up the 40 campaign puzzles of
every difficulty are generated in the background, so the campaign never
waits. Typical generation times: 4×4–9×9 a few ms to 0.5 s, 16×16 up to a
few seconds.

### Campaign plan

The level list lives in `web/js/campaign.js` (`PLAN`: scene, host,
variant, mood, difficulty offset per level). `internal/campaign` repeats
the variants, offsets and the seed formula (`7919·n + 104729`) for
pre-generation; its test parses `campaign.js` and fails if the two drift
apart.

### Scores

`internal/scores` keeps one table per difficulty, validates submissions
against the scoring rules (see [SECURITY.md](SECURITY.md#score-plausibility))
and writes `scores.json` atomically.

## Client

No framework, no build step, no third-party code: plain ES modules served
from the binary. `index.html` holds two canvases (`#bg` for scene, host and
board; `#film` for films) and DOM layers for the UI, HUD, number pad,
speech bubbles, banners and toasts.

**Render loop** (`main.js`): one `requestAnimationFrame` loop draws the
scene background (cached bitmap) and its animation, the host character, the
scene's foreground, the board and effects. Quality adapts to the frame
time: three levels (0–2) that the scenes and characters use to skip detail.
The device-pixel ratio is capped (1.5 on 4K screens) so large TVs keep 60 fps.

**Layout:** landscape puts the host on the left, the board in the middle
and the number pad on the right; portrait stacks board, pad and host. CSS
sizes scale with the viewport's short side (`rem` from `vmin`, clamped), so
the same UI works from a 360 px phone to a 3840 px TV.

**Board** (`board.js`): the static parts (paper, regions, cages, parity
marks, grid, givens) are drawn once into an offscreen canvas per size and
theme; the dynamic parts (selection, highlights, user digits, notes,
animations, particles) each frame.

**Puzzle state** (`sudoku.js`): values, notes as bitmasks, wrong cells,
undo history, completed units, and a hint finder (wrong digit → cage with
one cell left → hidden single → naked single → reveal).

**Art** (`art/`): every scene and character is a module that draws with
Canvas 2D paths and gradients – no image files. Scenes provide
`drawBack` (cached), `drawAnim` and `drawFront` with mood (day, dusk,
night, storm, boss, cosmic) and season; characters provide `draw(ctx,
state)` with moods, blinking, gaze, talking and actions (bow, place, hit,
cheer, attack, enter, defeat). The exact interfaces are in
[CONTRACTS.md](CONTRACTS.md).

**Films** (`cinema.js`, `cinema-fx.js`): scripted sequences rendered as
pure functions of time (camera, letterbox, actors, text) so any frame can
be drawn at any moment; skip with any input.

**Audio** (`audio*.js`): a small synthesizer on Web Audio – pentatonic and
Japanese scales, koto/shamisen/shakuhachi/taiko-like voices – composes the
music for each level from a seed, plus all sound effects. Nothing is
downloaded.

**Input** (`input.js`): keyboard with remappable bindings, the Gamepad API
with key repeat, pointer and touch on the canvas.

**Storage** (`store.js`): versioned settings and progress in
`localStorage`, validated on load.

## Tests

- `go test ./...` – solver/generator for every variant and difficulty
  (unique solutions, determinism, difficulty ordering), campaign plan,
  configuration, scores, server routes and the sandbox.
- `node --test web/test/*.test.mjs` – the client puzzle model against
  generator fixtures, and the audio composer.
- `scripts/screenshots.mjs` drives the real game in Chromium and fails on
  page errors; it also produces the README images.
