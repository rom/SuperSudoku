# SuperSudoku – playing the game

Open the server's address in a browser (for example <http://localhost:8080/>).
The first visit plays a short opening film; click, tap or press any key to
skip it. Everything below is also in the game's own **Help** screen, in
English and Swedish.

## The title screen

| button | what it does |
|---|---|
| **Campaign** | 40 levels through a year in Japan, with a boss every tenth level |
| **Free play** | any variant, size, difficulty, rule set and scene |
| **Daily puzzle** | one puzzle per day, the same for everyone (the variant changes daily) |
| **Top 10** | the best campaign runs per difficulty |
| **Settings** | language, name, difficulty, display, sound, keys, data |
| **Help** | how to play, rules, variants, rule sets, controls and tips |
| **Demo** | the computer solves a puzzle on its own and explains its steps |
| **Watch the intro** | replays the opening film |

The flags in the top right corner switch between **English** and
**Svenska** on every menu screen; the language is also under
*Settings → General*. On the first visit the browser's language decides.

## Sudoku in one paragraph

Fill the grid so that every **row**, every **column** and every **box**
(the regions with thick borders) holds each digit exactly once. A 9×9 grid
uses 1–9; 4×4 uses 1–4, 6×6 1–6, 12×12 1–9 and A–C, 16×16 1–9 and A–G.
The printed digits (the *givens*) cannot be changed. Every puzzle has
exactly one solution, so it can be reasoned out without guessing.

## Variants

| family | variant | extra rule |
|---|---|---|
| sizes | **Mini 4×4**, **Mini 6×6**, **Classic 9×9**, **Big 12×12**, **Mega 16×16** | – |
| extra regions | **Diagonal (X)** | both long diagonals hold every digit once |
| | **Windoku** | four extra shaded 3×3 windows hold every digit once |
| | **Centre dot** | the nine centre cells of the boxes hold every digit once |
| | **Jigsaw** 9×9 and **Jigsaw 6×6** | the boxes are irregular coloured shapes |
| extra rules | **Killer** 9×9 and **Killer 6×6** | dashed cages show a sum; a cage's digits add up to it and never repeat |
| | **Even-odd** | grey squares hold even digits, grey circles odd digits |
| | **Anti-knight** | two cells a chess knight's move apart never hold the same digit |
| | **Anti-king** | two diagonally touching cells never hold the same digit |

## Difficulties

**Super easy, Easy, Normal, Hard, Super hard, Insane.** Harder puzzles have
fewer givens *and* need harder solving techniques: super easy is solved with
singles only, normal needs locked candidates, hard needs pairs and triples,
super hard X-wings, and insane may need techniques beyond those
(long chains, or trying a candidate and following where it leads). The server
grades every puzzle with a human-style solver before it is used.

The difficulty also sets the hearts you start with (6, 5, 4, 3, 3, 2), the
score multiplier (×0.5, ×0.75, ×1, ×1.5, ×2, ×3) and how fast the bosses
solve.

## Rule sets

| rule set | mistakes | clock |
|---|---|---|
| **Standard** | a wrong digit is shown in red and costs a heart; with no hearts left the level is lost | counts up, gives a time bonus |
| **Paper** | nothing is checked until the grid is full – like pencil and paper | counts up |
| **Zen** | wrong digits are shown but cost nothing | hidden |
| **Time attack** | like standard | counts down from 110 % of the puzzle's par time |

## Playing

- **Select a cell** with the mouse, a tap, the arrow keys or a gamepad.
- **Enter a digit** with the number keys (A–G on the big grids), by tapping
  the number pad, or by *arming* a digit on the pad first and then tapping
  cells (tap the armed digit again to disarm).
- **Pencil marks (notes):** switch *Notes* on (N) and digits become small
  candidates; enter the same one again to remove it. *Candidates* (K) fills
  in every possible candidate at once. Notes in a row, column and box are
  removed automatically when you place a digit (can be turned off).
- **Erase** (Delete, Backspace or 0) and **Undo** (U or Z) as often as you like.
- **Hint** (H) points at the easiest next step and explains it ("the only
  place for 7 in this box"); a wrong digit is corrected, and when no simple
  step exists the hint fills in a cell. Every hint costs 20 points and the
  third star.
- The number pad shows how many of each digit are still missing; finished
  digits fade out. Highlighting of the selected row, column, box and equal
  digits can be switched off in the settings.
- **Pause** (Esc or P) hides the grid and stops the clock.

Completed rows, columns, boxes and cages flash, and the host reacts to how
you play.

## Campaign

Forty levels in four chapters, one season each. Every chapter visits the
scenes – Japanese garden, castle, game room, living room, beach and lounge –
in different weather and light, each with its own host and music.

| chapter | levels | boss |
|---|---|---|
| Spring – *The cherry blossom path* | 1–10 | **Akaoni** at the castle (level 10) |
| Summer – *Summer festival* | 11–20 | **The Grand Kappa** on the beach in a storm (level 20) |
| Autumn – *Maple moon* | 21–30 | **The Tengu Master** at dusk (level 30) |
| Winter – *Lanterns in the snow* | 31–40 | **Ryujin the Dragon**, megaboss (level 40) |

A **run** starts at level 1 (or any unlocked level) with a difficulty you
choose. The variant changes from level to level and the grids grow; each
level's puzzle is graded around the run's difficulty (a little easier on the
first levels and the big grids). Losing a level costs nothing but time: try again, or end
the run and submit it to the top 10.

**Boss levels** are a race: the boss solves its own copy of the puzzle,
shown as a progress bar at the top. Beat it to the end. From Easy upwards
the bosses also attack and splash ink over parts of the grid for a few
seconds. Each boss has its own film when it arrives.

**Score** per level: `(level base + 25 per heart left + 100 flawless + time bonus up to 200) × difficulty multiplier − 20 per hint`.
Boss levels have double base points. **Stars:** three for no mistakes and
no hints, two for at most one mistake and one hint, one otherwise.

## Daily puzzle and free play

Free play remembers an unfinished puzzle and offers to continue it from the
title screen. The daily puzzle is the same for every player on the same day.

## Demo

**Demo** on the title screen, the `?demo` URL parameter or the `-demo`
server option starts attract mode: the host solves random puzzles step by
step and now and then explains a move. After `demoIdle` seconds (default 60) on the
title screen the demo starts by itself. Any key, click or tap ends it.

## Controls

| action | keyboard (default) | gamepad |
|---|---|---|
| move | arrow keys | D-pad / left stick |
| enter digit | 1–9, A–G | A (the selected pad digit) |
| choose pad digit | X / . (next), Y / , (previous) | RB / LB |
| erase | Delete, Backspace, 0 | B |
| notes on/off | N | X |
| hint | H | Y |
| undo | U, Z | LT |
| fill candidates | K | RT |
| pause | Esc, P | Start / Back |
| mute | M | – |
| fullscreen | O | – |
| help | F1 | – |

Every keyboard action can be rebound under *Settings → Controls* (click an
action, press the new key; up to two keys each).

## Settings

- **General:** language, player name, default difficulty and rule set,
  automatic note removal, characters and speech bubbles, skip films, demo
  speed.
- **Display:** colour theme (Washi, Sumi ink, Sakura, Indigo, Matcha, High
  contrast), ink and accent colours, highlighting, the timer, conflict
  display, scene, graphics quality, reduced motion, fullscreen and a frame
  counter.
- **Sound:** master, music and sound effect volumes, mute.
- **Controls:** key bindings, reset to defaults.
- **Data:** reset progress or settings.

Settings and progress are stored in the browser (`localStorage`); the top
10 lists are stored on the server.

## Arcade launcher

Inside the [arcade launcher](https://github.com/rom/arcadelauncher) the
game shows an **Exit** button on the title screen that returns to the
launcher; holding Esc also exits. Finished runs appear in the launcher's
hall of fame.
