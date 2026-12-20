# SuperSudoku – game design

SuperSudoku keeps what people love about Sudoku – a quiet grid of paper and
ink, one solution, pure logic – and wraps it in a year-long journey through
Japan: fifteen variants, six difficulties, four rule sets, a 40-level
campaign with hosts and bosses, films, music for every level, a daily
puzzle, a top 10 and a demo mode.

*What* the game is and why is described here. *How* it is built is in
[ARCHITECTURE.md](ARCHITECTURE.md); how to play and run it is in
[USAGE.md](USAGE.md) and [INSTALL.md](INSTALL.md).

## 1. Goals

- **The feel of a Sudoku book.** The grid is warm washi paper with thick box
  lines; givens are printed in a round typeface, your digits are written in
  a handwriting font, pencil marks sit small in the corners. Nothing in the
  board moves unless you did something.
- **Calm play, lively world.** The scene around the grid is animated – koi,
  falling petals, banners, waves – but the centre behind the board is always
  calm and foreground scenery is drawn *behind* the puzzle, so it never
  hides a cell. Hosts talk in short speech bubbles and can be switched off.
- **Real puzzles.** Every puzzle has exactly one solution and is graded by a
  human-style solver, so "hard" means a harder technique, not just fewer
  clues.
- **Plays anywhere.** Mouse, touch, keyboard (remappable) and gamepad; phone
  portrait to 4K TV; English and Swedish, switched with a flag on every menu.
- **No downloads.** All graphics, animation, film, music and sound are
  generated in the browser; the whole game is one Go binary.

## 2. Variants

| id | name | grid | houses besides rows and columns |
|----|------|------|------|
| `mini4` | Mini 4×4 | 4×4, digits 1–4 | 2×2 boxes |
| `mini6` | Mini 6×6 | 6×6 | 3×2 boxes |
| `classic` | Classic | 9×9 | 3×3 boxes |
| `big12` | Big 12×12 | 12×12, 1–9 A–C | 4×3 boxes |
| `mega16` | Mega 16×16 | 16×16, 1–9 A–G | 4×4 boxes |
| `diagonal` | Diagonal (X) | 9×9 | boxes + both diagonals |
| `windoku` | Windoku | 9×9 | boxes + four 3×3 windows |
| `centerdot` | Centre dot | 9×9 | boxes + the nine box centres |
| `jigsaw` / `jigsaw6` | Jigsaw | 9×9 / 6×6 | irregular regions |
| `killer` / `killer6` | Killer | 9×9 / 6×6 | boxes; cages with sums, no repeats in a cage |
| `evenodd` | Even-odd | 9×9 | boxes; marked cells must be even (square) or odd (circle) |
| `antiknight` | Anti-knight | 9×9 | boxes; no equal digits a knight's move apart |
| `antiking` | Anti-king | 9×9 | boxes; no equal digits diagonally adjacent |

Each variant has a small icon (drawn from the real layout rules) used in
the menus, the briefing and the help.

## 3. Difficulty

The generator removes givens until it reaches the difficulty's clue floor
or the next removal would break uniqueness or need a technique above the
difficulty's ceiling:

| difficulty | clue floor (share of cells) | hardest technique allowed | hearts | score × |
|---|---|---|---|---|
| Super easy | 56 % | singles | 6 | 0.5 |
| Easy | 46 % | singles | 5 | 0.75 |
| Normal | 38 % | locked candidates | 4 | 1 |
| Hard | 32 % | naked/hidden pairs and triples | 3 | 1.5 |
| Super hard | 27 % | X-wing | 3 | 2 |
| Insane | none | anything (trial and error) | 2 | 3 |

Killer puzzles keep far fewer givens (the cage sums carry the information)
and allow one technique level more, because cage arithmetic is itself a
technique. In the campaign the run's difficulty is the base and every
level adds a small offset (−2…+1), so the big grids and the first levels of
a run are gentler and a few levels are a step harder than the run's
difficulty.

## 4. Rule sets

Standard (hearts), Paper (no checking until the grid is full), Zen (no
hearts, no clock) and Time attack (countdown at 110 % of par time). Par time
is estimated from grid size, empty cells and difficulty; it also sets the
time bonus and the boss's pace.

## 5. Campaign: a year in Japan

Four chapters, one season each; every scene appears in several moods (day,
dusk, night, storm) and in the colours of its season (blossoms, summer
green, maple red, snow).

| levels | scene | host | variants |
|---|---|---|---|
| 1–5 | Japanese garden, spring | **Yuki the Fox**, keeper of the garden | mini 4×4, mini 6×6, classic, diagonal |
| 6–9 | Japanese castle | **Lord Nekomaru**, samurai cat | classic, jigsaw 6×6, windoku, even-odd |
| 10 | castle at night | boss **Akaoni**, the red ogre | classic |
| 11–15 | Japanese game room, summer | **Ponta the Tanuki**, game-room champion | classic, centre dot, 6×6, anti-knight, jigsaw |
| 16–19 | Japanese beach | **Kai**, lifeguard | classic, killer 6×6, diagonal, 12×12 |
| 20 | beach in a storm | boss **the Grand Kappa** | windoku |
| 21–25 | Japanese living room, autumn | **Grandma Fumiko**, retired Sudoku champion | classic, killer, even-odd, anti-king, jigsaw |
| 26–29 | garden in autumn | Yuki | classic, centre dot, 16×16, diagonal |
| 30 | garden at dusk | boss **the Tengu Master** | jigsaw |
| 31–35 | Japanese lounge, winter | **Madame Tsuru**, crane songbird | classic, killer, windoku, anti-knight, 12×12 |
| 36–39 | castle in snow | Lord Nekomaru | classic, jigsaw, killer, diagonal |
| 40 | the lounge among the stars | megaboss **Ryujin**, dragon king | classic |

Levels use fixed seeds, so every player gets the same campaign puzzles for
a difficulty (which also makes the top 10 fair) and the server can
generate them in advance.

**Bosses** turn a level into a race: the boss's own progress bar fills at
a pace set by par time and difficulty; you must finish first. From Easy up,
bosses attack every 25–50 seconds and splash ink that hides part of the
grid for a few seconds. Each boss arrives in a short film and is defeated in
another; level 40 ends the game with the ending film and credits.

**Stars** reward clean play (no mistakes and no hints = three stars) and
show on the campaign map. **Hearts** are lost per wrong digit in Standard
and Time attack. Losing a level costs no progress.

## 6. Characters

Six hosts and four bosses, all drawn procedurally at high detail with layered
shading, textile patterns (asanoha, seigaiha, kikko, sakura), secondary
motion (sleeves, tails, banners, hair ornaments) and a shared animation
model:

- **moods** – idle, think, happy, sad, angry, taunt, surprised, win, lose –
  blended over a short cross-fade;
- **life** – breathing, blinking, gaze following the cursor, talking mouth
  or beak in sync with speech bubbles;
- **actions** – bow (ojigi) when a level starts, a brush stroke when you
  place a digit, cheer on a completed unit, hit when you make a mistake,
  attack (bosses), enter and defeat.

Each has a name, title, biography and lines in both languages (greeting,
cheering, worried, hint, taunt, lose, win). The hosts react to the game:
worried when hearts run low, delighted on a completed box, smug in boss
levels.

## 7. Scenes

Six scenes, each with a cached background, an animated middle layer and a
foreground: the **garden** (koi pond, red bridge, raked gravel, bamboo
fountain, tea house), the **castle** (white keep, moat reflections,
banners), the **game room** (tatami, go and shogi boards, a retro arcade
corner with a claw machine), the **living room** (kotatsu, tokonoma, cat,
seasonal view), the **beach** (waves, torii in the sea, beach stalls,
fireworks at night) and the **lounge** (jazz-bar lounge with a view over the
night city). Moods change light, sky and weather; the boss and cosmic moods
add embers, smoke and a starfield of golden numerals.

## 8. Films

Intro (≈27 s), four boss entrances (≈10 s each), a short level-clear film
with 15 effect types combined differently for each of the 40 levels, and
the ending with credits. Films are skippable and fully localized.

## 9. Sound

Music is composed in the browser from a seed per level, so every one of the
40 levels has its own piece: Japanese scales (in, yo, hirajoshi, iwato,
ryukyu) and pentatonics, an intro and an A/B song form with question-and-
answer phrases, and an arrangement that changes on every pass. Each scene
has a style – koto and shakuhachi in the garden, shamisen and taiko at the
castle, chiptune in the game room, a music-box lullaby in the living room,
city pop on the beach, swing jazz in the lounge – plus boss and finale
styles with driving taiko, a hand-written menu theme and a victory sting.
Plucked strings use Karplus-Strong synthesis; everything else is oscillators
and noise. Sound effects (brush and wood tap, koto notes, wind chimes, the
wrong-digit knock, gongs, bells, taiko) are synthesized too. Master, music
and effects volumes are separate.

## 10. Accessibility and comfort

High-contrast theme, adjustable ink and accent colours, highlight options,
reduced motion (no shake, fewer particles), speech bubbles and characters
can be turned off, the whole game is playable by keyboard or gamepad, and
pausing hides the grid so the clock is fair.

## 11. Demo mode

The demo uses the client's hint finder: it walks the cursor to the next
logical step, places the digit and moves on, and every few steps it
highlights the house and explains the step ("the only place for 4 in this
column"), through random variants and scenes. It is meant for
attract mode on a kiosk or in the arcade launcher.
