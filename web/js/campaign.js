// The 40-level campaign: a year in Japan. Spring (1-10), summer (11-20),
// autumn (21-30) and winter (31-40); a boss at every tenth level. Scoring
// here must match internal/scores (the server checks plausibility).

export const DIFFICULTIES = ['super-easy', 'easy', 'normal', 'hard', 'super-hard', 'insane'];
export const MULT = { 'super-easy': 0.5, easy: 0.75, normal: 1, hard: 1.5, 'super-hard': 2, insane: 3 };
/** Hearts (mistakes allowed) per difficulty. */
export const HEARTS = { 'super-easy': 6, easy: 5, normal: 4, hard: 3, 'super-hard': 3, insane: 2 };
export const LEVELS_COUNT = 40;
export const MAX_HEARTS = 6;
export const HEART_BONUS = 25;
export const FLAWLESS_BONUS = 100;
export const HINT_COST = 20;

// [scene, host, variant, mood, offset] for each level; offset shifts the
// puzzle grade relative to the chosen difficulty (-1 easier, +1 harder).
const PLAN = [
  // spring: garden and castle; boss: Akaoni at the castle at night
  ['garden', 'kitsune', 'mini4', 'day', -2], ['garden', 'kitsune', 'mini6', 'day', -1], ['garden', 'kitsune', 'classic', 'day', -1],
  ['garden', 'kitsune', 'classic', 'dusk', 0], ['garden', 'kitsune', 'diagonal', 'day', -1], ['castle', 'nekomaru', 'classic', 'day', 0],
  ['castle', 'nekomaru', 'jigsaw6', 'day', 0], ['castle', 'nekomaru', 'windoku', 'dusk', -1], ['castle', 'nekomaru', 'evenodd', 'night', 0],
  ['castle', 'oni', 'classic', 'night', 0],
  // summer: game room and beach; boss: the Grand Kappa in a storm
  ['gameroom', 'tanuki', 'classic', 'day', 0], ['gameroom', 'tanuki', 'centerdot', 'day', 0], ['gameroom', 'tanuki', 'mini6', 'night', 1],
  ['gameroom', 'tanuki', 'antiknight', 'night', -1], ['gameroom', 'tanuki', 'jigsaw', 'dusk', 0], ['beach', 'kai', 'classic', 'day', 0],
  ['beach', 'kai', 'killer6', 'day', 0], ['beach', 'kai', 'diagonal', 'dusk', 0], ['beach', 'kai', 'big12', 'day', -2],
  ['beach', 'kappa', 'windoku', 'storm', 0],
  // autumn: living room and garden; boss: the Tengu Master at dusk
  ['livingroom', 'obaachan', 'classic', 'day', 0], ['livingroom', 'obaachan', 'killer', 'day', -1], ['livingroom', 'obaachan', 'evenodd', 'dusk', 1],
  ['livingroom', 'obaachan', 'antiking', 'night', 0], ['livingroom', 'obaachan', 'jigsaw', 'night', 0], ['garden', 'kitsune', 'classic', 'day', 1],
  ['garden', 'kitsune', 'centerdot', 'dusk', 1], ['garden', 'kitsune', 'mega16', 'day', -3], ['garden', 'kitsune', 'diagonal', 'night', 1],
  ['garden', 'tengu', 'jigsaw', 'dusk', 0],
  // winter: lounge and castle; megaboss: Ryujin in the cosmos
  ['lounge', 'tsuru', 'classic', 'dusk', 1], ['lounge', 'tsuru', 'killer', 'night', 0], ['lounge', 'tsuru', 'windoku', 'night', 1],
  ['lounge', 'tsuru', 'antiknight', 'night', 1], ['lounge', 'tsuru', 'big12', 'day', -1], ['castle', 'nekomaru', 'classic', 'day', 1],
  ['castle', 'nekomaru', 'jigsaw', 'dusk', 1], ['castle', 'nekomaru', 'killer', 'night', 1], ['castle', 'nekomaru', 'diagonal', 'storm', 1],
  ['lounge', 'ryujin', 'classic', 'cosmic', 1],
];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

export const LEVELS = PLAN.map(([scene, host, variant, mood, offset], i) => {
  const n = i + 1;
  const boss = n % 10 === 0;
  return {
    n, scene, host, variant, mood, offset, boss,
    season: SEASONS[Math.floor(i / 10)],
    chapter: Math.floor(i / 10) + 1,
    seed: 7919 * n + 104729,
    // bosses race the player: the boss's solving pace (cells per minute) at normal difficulty
    bossPace: boss ? 6 + n / 5 : 0,
  };
});

/** The puzzle grade (difficulty index 0..5) of a level for a chosen difficulty. */
export function levelGrade(level, difficulty) {
  const base = Math.max(0, DIFFICULTIES.indexOf(difficulty));
  return Math.min(5, Math.max(0, base + level.offset));
}

export const isBoss = (n) => n > 0 && n % 10 === 0;
/** Base points for solving a level (before bonuses and multiplier). */
export const levelBase = (n) => (100 + 20 * n) * (isBoss(n) ? 2 : 1);
/** Points for one won level: round(mult * (base + 25*hearts + flawless 100 + time bonus) - hints*20), never below 0. */
export function levelScore(n, difficulty, heartsLeft, flawless, timeBonus, hints) {
  const pts = levelBase(n) + HEART_BONUS * Math.min(Math.max(heartsLeft, 0), MAX_HEARTS) + (flawless ? FLAWLESS_BONUS : 0) + Math.min(Math.max(timeBonus, 0), 200);
  return Math.max(0, Math.round((MULT[difficulty] || 1) * pts) - HINT_COST * hints);
}
/** Time bonus: 200 points falling to 0 over the par time (seconds) of a level. */
export function timeBonus(seconds, par) {
  return Math.max(0, Math.round(200 * (1 - seconds / par)));
}
