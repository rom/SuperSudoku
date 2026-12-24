# SuperSudoku

**Fifteen kinds of Sudoku. One year in Japan.** Classic 9×9 and its whole family –
4×4 to 16×16, diagonal, windoku, centre dot, jigsaw, killer, even-odd, anti-knight
and anti-king – in six difficulties from *Super easy* to *Insane* and four rule
sets, played through a 40-level campaign in a Japanese garden, a castle, a game
room, a living room, a beach and a lounge, with animated hosts, four bosses, films
and music for every level.

One static Go binary serves the whole game. It runs on its own in any browser, from
phones to 4K TVs, and slots into [arcadelauncher](https://github.com/rom/arcadelauncher)
as a catalog game.

![Title screen](docs/images/title.jpg)

| | |
|---|---|
| ![Classic Sudoku in the Japanese garden](docs/images/game-classic.jpg) | ![Killer Sudoku in the living room](docs/images/game-killer.jpg) |
| ![Jigsaw Sudoku in the game room](docs/images/game-jigsaw.jpg) | ![16×16 Mega Sudoku at the castle](docs/images/game-mega16.jpg) |
| ![Windoku on the beach](docs/images/game-windoku.jpg) | ![Even-odd Sudoku in the lounge, time attack](docs/images/game-evenodd.jpg) |

## Features

- **15 variants**: Mini 4×4 and 6×6, Classic 9×9, Big 12×12, Mega 16×16, Diagonal (X),
  Windoku, Centre dot, Jigsaw 9×9 and 6×6, Killer 9×9 and 6×6, Even-odd,
  Anti-knight and Anti-king – all chosen on the free-play screen.
- **Real puzzles, graded like a person would.** The Go server generates every
  puzzle with a unique solution and grades it with a human-style solver (singles,
  locked candidates, pairs and triples, X-wing…), so the six difficulties – super
  easy, easy, normal, hard, super hard, insane – differ in technique, not just in
  clue count. Puzzles are deterministic per seed, cached and pre-generated.
- **Four rule sets**: Standard (hearts), Paper (no checking until the grid is
  full), Zen (no hearts, no clock) and Time attack.
- **A 40-level campaign** through four seasons, with a boss race every tenth
  level – Akaoni the red ogre, the Grand Kappa, the Tengu Master and Ryujin the
  dragon king – stars, hearts, a time bonus and a **top 10** per difficulty.
- **Characters with real personality**: ten procedurally drawn, fully animated
  hosts and bosses with moods, blinking, gaze, talking, bows and brush strokes,
  damage states for bosses, bios and lines in English and Swedish.
- **Six scenes** in day, dusk, night, storm, boss and cosmic moods and all four
  seasons: koi, falling petals, banners, waves, neon, snow.
- **Film sequences**: an opening film, four boss entrances, 40 different level
  clears and an ending with credits – all drawn in real time.
- **Music for every level** composed in the browser from Japanese scales, plus
  synthesized sound effects. No audio files.
- **Pencil marks, candidates, undo, hints that explain the logic**, highlighting,
  six colour themes (including high contrast), a daily puzzle and a **demo mode**.
- **English and Swedish**, switched with the flags in the top right corner or in the settings.
- **Every input**: mouse, touch, keyboard (all keys remappable) and gamepad.
- **Responsive** from a 360 px phone in portrait to a 4K TV.
- **Built-in help** about the game, the rules, every variant, rule sets, controls
  and solving tips.
- **Hardened server**: strict CSP, rate limits, score plausibility checks,
  Landlock, seccomp, dropped capabilities, systemd sandboxing, SELinux and
  AppArmor policies.

| | |
|---|---|
| ![Campaign map](docs/images/campaign.jpg) | ![Boss race against the Grand Kappa](docs/images/boss.jpg) |
| ![Free play setup](docs/images/freeplay.jpg) | ![Top 10](docs/images/top10.jpg) |
| ![Opening film](docs/images/film-intro.jpg) | ![Ryujin arrives](docs/images/film-boss.jpg) |
| ![Level clear](docs/images/film-clear.jpg) | ![Demo mode](docs/images/demo.jpg) |
| ![Settings](docs/images/settings.jpg) | ![Built-in help](docs/images/help.jpg) |
| ![Swedish title screen](docs/images/title-sv.jpg) | ![Tablet portrait](docs/images/tablet.jpg) |

<p>
<img src="docs/images/phone.jpg" alt="Phone, Swedish" width="260">
<img src="docs/images/phone-title.jpg" alt="Phone title screen" width="260">
</p>

[4K TV screenshot (3840×2160)](docs/images/tv.jpg)

## Quick start

```bash
make build
```

```bash
./bin/supersudoku -port 8080
```

Open <http://localhost:8080/>. Other examples:

```bash
./bin/supersudoku -port 9000 -language sv -variant killer -difficulty hard
```

```bash
./bin/supersudoku -demo -skip-intro
```

```bash
./bin/supersudoku -config configs/supersudoku.json
```

Every option can be set on the command line, in a JSON file or as a
`SUPERSUDOKU_*` environment variable; `-h` lists them all.

HTTPS: `scripts/gen-selfsigned.sh` makes a local CA and certificate,
`scripts/letsencrypt.sh` gets a Let's Encrypt certificate (webroot through the
game's own redirect port, or standalone); `scripts/install.sh` installs the
hardened systemd service.

## Documentation

- [docs/USAGE.md](docs/USAGE.md) – how to play: variants, difficulties, rule sets, campaign, controls
- [docs/INSTALL.md](docs/INSTALL.md) – building, configuration, TLS, systemd, reverse proxies, arcade launcher
- [docs/DESIGN.md](docs/DESIGN.md) – game design: puzzles, campaign, characters, scenes, films, sound
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) – how server, puzzle engine and client are built
- [docs/SECURITY.md](docs/SECURITY.md) – threat model and every hardening layer
- [docs/CONTRACTS.md](docs/CONTRACTS.md) – the interfaces of the art, audio and film modules

## Development

```bash
make test
```

runs `go vet`, the Go tests and the JavaScript tests (Node 20+). With the
server running, `node scripts/screenshots.mjs http://localhost:8080/`
retakes the images in `docs/images` and fails on any page error.

The client is plain ES modules without a build step; `web/dev/` holds small
preview pages for the scenes, characters, films and audio
(`python3 web/dev/server.py 8090`, then open `/dev/…`).

## Licence

Code: GNU General Public License v3, see [LICENSE](LICENSE). Fonts (Fredoka, Patrick Hand) are under the
SIL Open Font License, see [web/fonts/LICENSES.txt](web/fonts/LICENSES.txt).
