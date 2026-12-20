// SuperSudoku – pure music theory and the seeded, deterministic composer.
// No Web Audio and no DOM here, so everything in this file can be unit tested
// with `node --test` (see web/test/audio.test.mjs).
//
// A "song" is { style, tempo, beats, key, scale, ..., formBars, loop, bar(i) }
// where bar(i) returns the events of bar i (deterministic, infinite when
// song.loop is true; the form repeats with a different arrangement on each
// pass so a level never sounds like a 30-second loop).
//
// Event format (times and durations in beats, relative to the bar start):
//   { p: part, t, d, v, n?: midi, ns?: midi[], x?: drumName, bend?, slide?, strum? }
// Parts: lead lead2 comp pad bass drums perc bell

/* ================================================================ rng */

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a + murmur finaliser over the joined parts: a stable 32-bit seed. */
export function hash(...parts) {
  let h = 2166136261 >>> 0;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

export function makeRng(seed) {
  const f = mulberry32(seed >>> 0);
  const r = () => f();
  r.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  r.range = (a, b) => a + f() * (b - a);
  r.chance = (p) => f() < p;
  r.pick = (arr) => arr[Math.floor(f() * arr.length)];
  r.wpick = (pairs) => {
    let tot = 0; for (const p of pairs) tot += p[1];
    let x = f() * tot;
    for (const p of pairs) { x -= p[1]; if (x <= 0) return p[0]; }
    return pairs[pairs.length - 1][0];
  };
  return r;
}

/* ================================================================ theory */

/** Scales as semitone offsets from the tonic. */
export const SCALES = {
  in:        [0, 1, 5, 7, 8],      // miyako-bushi: the classic koto "sakura" sound
  yo:        [0, 2, 5, 7, 9],      // folk / min'yō, bright, no semitones
  hirajoshi: [0, 2, 3, 7, 8],      // tuning of the koto, minor and noble
  ryukyu:    [0, 4, 5, 7, 11],     // Okinawan, sunny
  iwato:     [0, 1, 5, 6, 10],     // dark, for bosses
  majpenta:  [0, 2, 4, 7, 9],      // city-pop / j-pop melodies
  minpenta:  [0, 3, 5, 7, 10],     // jazz / blues colour
  major:     [0, 2, 4, 5, 7, 9, 11],
  minor:     [0, 2, 3, 5, 7, 8, 10],
};
export const SCALE_IDS = Object.keys(SCALES);

const mod = (a, n) => ((a % n) + n) % n;
export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Scale degree (0 = tonic, may be negative or beyond one octave) -> midi. */
export function scaleMidi(tonic, scale, deg) {
  const sc = typeof scale === 'string' ? SCALES[scale] : scale;
  const n = sc.length, o = Math.floor(deg / n);
  return tonic + 12 * o + sc[deg - o * n];
}

/** The scale degree whose pitch is closest to `midi` (ties go down). */
export function nearestDeg(tonic, scale, midi) {
  const sc = typeof scale === 'string' ? SCALES[scale] : scale;
  const n = sc.length;
  let best = 0, bd = Infinity;
  const base = Math.floor((midi - tonic) / 12) * n;
  for (let d = base - n; d <= base + 2 * n; d++) {
    const dist = Math.abs(scaleMidi(tonic, sc, d) - midi);
    if (dist < bd) { bd = dist; best = d; }
  }
  return best;
}

/** Chord qualities (semitones above the chord root). */
export const QUALITY = {
  'M': [0, 4, 7], 'm': [0, 3, 7], '5': [0, 7, 12], 'sus': [0, 5, 7], 'sus2': [0, 2, 7],
  'M7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], '7': [0, 4, 7, 10], 'm9': [0, 3, 7, 10, 14],
  'M9': [0, 4, 7, 11, 14], 'add9': [0, 4, 7, 14], 'madd9': [0, 3, 7, 14], '7sus': [0, 5, 7, 10],
  'm7b5': [0, 3, 6, 10], '7b9': [0, 4, 7, 10, 13], 'q': [0, 5, 10], '6': [0, 4, 7, 9],
};

/** "8:M7" -> { r: 8, q: 'M7' } */
export function parseChord(s) {
  const [r, q] = s.split(':');
  return { r: +r, q: QUALITY[q] ? q : 'M' };
}

/** Progression string -> array of bars, each bar an array of 1..2 chords. */
export function parseProg(s) {
  return s.trim().split(/\s+/).map((bar) => bar.split('|').map(parseChord));
}

/** Absolute midi notes of a chord rooted near `base`. */
export function chordMidi(tonic, ch, base = 48) {
  const root = base + mod(tonic + ch.r - base, 12);
  return QUALITY[ch.q].map((iv) => root + iv);
}

/** Pitch classes of a chord. */
export function chordPcs(tonic, ch) { return QUALITY[ch.q].map((iv) => mod(tonic + ch.r + iv, 12)); }

/** Close voicing of a chord's pitch classes in [lo, hi] closest to `prev` (smooth voice leading). */
export function voiceChord(pcs, prev, lo, hi) {
  const uniq = [...new Set(pcs)].slice(0, 4);
  const n = uniq.length;
  let best = null, bestCost = Infinity;
  for (let rot = 0; rot < n; rot++) {
    const order = uniq.slice(rot).concat(uniq.slice(0, rot));
    for (let oct = 0; oct < 2; oct++) {
      const v = [lo + mod(order[0] - lo, 12) + 12 * oct];
      for (let i = 1; i < n; i++) {
        let x = v[i - 1] + mod(order[i] - v[i - 1], 12);
        if (x === v[i - 1]) x += 12;
        v.push(x);
      }
      if (v[n - 1] > hi) continue;
      const mean = v.reduce((s, x) => s + x, 0) / n;
      const target = prev && prev.length ? prev.reduce((s, x) => s + x, 0) / prev.length : (lo + hi) / 2;
      const cost = Math.abs(mean - target) + (v[n - 1] - v[0]) * 0.05;
      if (cost < bestCost) { bestCost = cost; best = v; }
    }
  }
  return best || uniq.map((pc) => lo + mod(pc - lo, 12));
}

/** Swing: delays the off-beat 8th. swing 0 = straight, 0.17 ≈ triplet feel. */
export function swingTime(t, swing) {
  if (!swing) return t;
  const b = Math.floor(t), f = t - b, s = 0.5 + swing;
  return b + (f < 0.5 ? (f * s) / 0.5 : s + ((f - 0.5) * (1 - s)) / 0.5);
}

/* ================================================================ harmony */

export const PROGS = {
  in: ['0:sus2 8:M7 1:M7 0:5', '0:5 5:m 1:M7 7:sus|0:5', '8:M7 1:M7 5:m7 0:sus2', '0:sus2 1:M7 8:M7 7:sus', '5:m7 1:M7 0:5 0:5'],
  yo: ['0:sus2 5:add9 9:m7 7:sus', '9:m7 5:add9 0:sus2 7:sus', '0:sus2 2:m7 5:add9 0:sus2|7:sus', '5:add9 7:sus 9:m7 0:sus2', '2:m7 5:add9 7:7sus 0:sus2'],
  hira: ['0:madd9 8:M7 7:sus 0:madd9', '0:madd9 3:M7 8:M7 7:sus', '8:M7 7:sus 0:madd9 2:m7b5|7:sus', '0:m 8:M7 3:M7 7:7sus'],
  ryukyu: ['0:M 5:M 7:7 0:M', '0:M7 4:m7 5:M7 7:7', '5:M7 7:7 4:m7 9:m7|0:M', '0:M 5:M7 0:M 7:7sus|7:7'],
  jpop: ['5:M7 7:7 4:m7 9:m7', '5:M7 4:7 9:m7 7:m7|0:7', '0:M 7:M 9:m 4:m', '9:m 5:M 7:M 0:M', '5:M7 7:7sus|7:7 0:M7 9:m7', '2:m7 7:7 0:M7 9:m7', '5:M7 7:7 4:7 9:m7|7:m7'],
  jazz: ['0:m9 5:m9 10:7 3:M7', '8:M7 7:7b9 0:m9 0:m9', '0:m9 1:M7 0:m9 1:M7', '2:m7b5 7:7b9 0:m9 5:m9|10:7', '3:M7 8:M7 2:m7b5|7:7b9 0:m9', '5:m9 10:7 3:M7 8:M7'],
  heroic: ['0:5 8:M 10:M 0:5', '0:m 8:M 3:M 10:M', '8:M 10:M 0:m 0:m', '0:5 1:M 0:5 1:M', '5:m 8:M 10:M 0:sus', '0:m 10:M 8:M 7:sus|7:M'],
  lullaby: ['0:M 5:M 0:M 7:M', '0:add9 9:m 5:M 7:sus|7:M', '5:M 0:M 2:m7 7:M', '0:M 4:m 5:M 0:M|7:M'],
};
const HARMONY_FOR_SCALE = { in: 'in', yo: 'yo', hirajoshi: 'hira', ryukyu: 'ryukyu', iwato: 'heroic', majpenta: 'jpop', minpenta: 'jazz', major: 'jpop', minor: 'heroic' };

/* ================================================================ rhythms */

// Rhythm cells for one bar: [[start, duration], ...] in beats.
const RHY = {
  calm: [
    [[0, 2], [2, 1], [3, 1]], [[0, 1.5], [1.5, 0.5], [2, 2]], [[0, 3], [3, 1]], [[0, 1], [1, 1], [2, 2]],
    [[0, 4]], [[0.5, 0.5], [1, 1], [2, 2]], [[0, 1], [1, 0.5], [1.5, 0.5], [2, 2]], [[0, 2], [2, 2]],
  ],
  heroic: [
    [[0, 1], [1, 0.5], [1.5, 0.5], [2, 1], [3, 1]], [[0, 1.5], [1.5, 0.5], [2, 1.5], [3.5, 0.5]], [[0, 0.5], [0.5, 0.5], [1, 1], [2, 2]],
    [[0, 3], [3, 0.5], [3.5, 0.5]], [[0, 1], [1, 1], [2, 0.5], [2.5, 0.5], [3, 1]], [[0, 0.75], [0.75, 0.25], [1, 1], [2, 2]],
  ],
  pop: [
    [[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 1], [2.5, 0.5], [3, 1]], [[0, 0.75], [0.75, 0.75], [1.5, 0.5], [2, 1], [3, 0.5], [3.5, 0.5]],
    [[0, 1], [1, 0.5], [1.5, 1], [2.5, 1.5]], [[0.5, 0.5], [1, 0.5], [1.5, 0.5], [2, 1.5], [3.5, 0.5]], [[0, 1.5], [1.5, 0.5], [2, 0.5], [2.5, 1.5]],
    [[0, 0.5], [0.5, 1], [1.5, 0.5], [2, 0.5], [2.5, 0.5], [3, 1]],
  ],
  chip: [
    [[0, 0.5], [0.5, 0.5], [1, 0.25], [1.25, 0.25], [1.5, 0.5], [2, 1], [3, 0.5], [3.5, 0.5]], [[0, 0.75], [0.75, 0.75], [1.5, 0.5], [2, 0.5], [2.5, 0.5], [3, 1]],
    [[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 0.5], [2, 2]], [[0, 1.5], [1.5, 0.25], [1.75, 0.25], [2, 0.5], [2.5, 1.5]],
  ],
  jazz: [
    [[0, 1.5], [1.5, 0.5], [2, 1], [3, 1]], [[0.5, 1], [1.5, 0.5], [2, 2]], [[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 1.5], [3, 1]],
    [[0, 3], [3, 0.5], [3.5, 0.5]], [[1, 0.5], [1.5, 0.5], [2, 0.5], [2.5, 1.5]], [[0, 2.5], [2.5, 0.5], [3, 1]],
  ],
  waltz: [[[0, 1], [1, 1], [2, 1]], [[0, 2], [2, 1]], [[0, 1.5], [1.5, 0.5], [2, 1]], [[0, 3]], [[0, 1], [1, 0.5], [1.5, 0.5], [2, 1]]],
};

/* ================================================================ styles */

// Drum patterns: one char per 16th step (12 in 3/4). '.' rest, 1-9 velocity.
export const STYLES = {
  garden: {
    gain: 1.5, beats: 4, tempo: [64, 78], scales: ['in', 'yo', 'in', 'hirajoshi'], rhythm: 'calm', tonic: [62, 67],
    leads: [['koto', 'shakuhachi'], ['shakuhachi', 'koto'], ['koto', 'fue']], comp: ['kotoArp', 'kotoRoll', 'kotoSparse'], pad: 'airpad', bass: 'drone', bassInst: 'kotobass',
    drums: { main: { mokugyo: '....3.......3...' }, b: { mokugyo: '3.......3...2...', shime: '..............2.' }, intro: {} },
    accents: ['shishi', 'chime', 'kane'], reverb: 0.55, density: 0.55, swing: 0,
    mix: { lead: 0.55, lead2: 0.4, comp: 0.3, pad: 0.16, bass: 0.36, drums: 0.4, perc: 0.35, bell: 0.3 },
  },
  castle: {
    gain: 1.2, beats: 4, tempo: [96, 116], scales: ['in', 'hirajoshi', 'in', 'iwato'], rhythm: 'heroic', tonic: [60, 65], forceHarmony: 'heroic',
    leads: [['shamisen', 'fue'], ['fue', 'shamisen'], ['shakuhachi', 'shamisen']], comp: ['shamisenOst', 'shamisenOst', 'kotoArp'], pad: 'strings', bass: 'root2', bassInst: 'lowstrings',
    drums: {
      main: { odaiko: '9.......7.......', kodaiko: '....6.......6.5.', shime: '4.3.4.3.4.3.4.34', kane: '6...............' },
      b: { odaiko: '9.....6.9.......', kodaiko: '..5.6...5.6.6666', shime: '43434343434343434', kane: '5.......5.......' },
      intro: { odaiko: '8...............', shime: '........3.3.3.3.' },
    },
    accents: ['kane'], reverb: 0.45, density: 0.7, swing: 0,
    mix: { lead: 0.8, lead2: 0.5, comp: 0.3, pad: 0.13, bass: 0.36, drums: 0.35, perc: 0.3, bell: 0.3 },
  },
  gameroom: {
    gain: 1.3, beats: 4, tempo: [132, 150], scales: ['yo', 'majpenta', 'yo', 'in'], rhythm: 'chip', tonic: [64, 69],
    leads: [['chip', 'chip12'], ['chip12', 'chip'], ['chip', 'koto']], comp: ['chipArp', 'chipArp', 'chipStab'], pad: 'none', bass: 'chipOct', bassInst: 'chipbass',
    drums: {
      main: { chipkick: '9.....7...9.....', chipsnare: '....8.......8...', chiphat: '5.3.5.3.5.3.5.33' },
      b: { chipkick: '9..7..9...9..7..', chipsnare: '....8.......8.66', chiphat: '5353535353535353', shime: '..............5.' },
      intro: { chiphat: '5.3.5.3.5.3.5.3.' },
    },
    accents: ['coin'], reverb: 0.18, density: 0.85, swing: 0,
    mix: { lead: 0.6, lead2: 0.4, comp: 0.2, pad: 0.1, bass: 0.28, drums: 0.4, perc: 0.3, bell: 0.2 },
  },
  livingroom: {
    gain: 2.0, beats: 3, tempo: [70, 84], scales: ['yo', 'majpenta', 'yo', 'ryukyu'], rhythm: 'waltz', tonic: [65, 71], forceHarmony: 'lullaby',
    leads: [['musicbox', 'koto'], ['koto', 'softflute'], ['musicbox', 'softflute']], comp: ['musicboxArp', 'kotoWaltz', 'musicboxArp'], pad: 'warmpad', bass: 'waltz', bassInst: 'softbass',
    drums: { main: { clock: '3...2...2...' }, b: { clock: '3...2...2...', suzu: '........2...' }, intro: {} },
    accents: ['chime'], reverb: 0.38, density: 0.6, swing: 0,
    mix: { lead: 0.6, lead2: 0.36, comp: 0.26, pad: 0.15, bass: 0.2, drums: 0.18, perc: 0.3, bell: 0.25 },
  },
  beach: {
    gain: 1.2, beats: 4, tempo: [104, 118], scales: ['majpenta', 'ryukyu', 'majpenta', 'yo'], rhythm: 'pop', tonic: [62, 68], forceHarmony: 'jpop',
    leads: [['citylead', 'sanshin'], ['sanshin', 'citylead'], ['citylead', 'epiano']], comp: ['epianoPop', 'epianoPop', 'cityGuitar'], pad: 'warmpad', bass: 'cityPop', bassInst: 'synthbass',
    drums: {
      main: { kick: '9.....6...9.....', snare: '....8.......8...', hat: '5353535353535353', shaker: '..3...3...3...3.' },
      b: { kick: '9..6..9...9..6..', snare: '....8.......8..4', hat: '5353535353535353', clap: '....6.......6...', ohat: '..............5.' },
      intro: { hat: '5.3.5.3.5.3.5.3.', shaker: '..3...3...3...3.' },
    },
    accents: ['wave'], reverb: 0.3, density: 0.75, swing: 0.04, chordRhythm: true,
    mix: { lead: 0.6, lead2: 0.32, comp: 0.26, pad: 0.12, bass: 0.36, drums: 0.32, perc: 0.3, bell: 0.2 },
  },
  lounge: {
    gain: 1.4, beats: 4, tempo: [84, 100], scales: ['minpenta', 'in', 'minpenta', 'hirajoshi'], rhythm: 'jazz', tonic: [60, 66], forceHarmony: 'jazz',
    leads: [['shakuhachi', 'vibes'], ['epiano', 'shakuhachi'], ['vibes', 'shakuhachi']], comp: ['jazzComp', 'jazzComp', 'kotoSparse'], pad: 'none', bass: 'walking', bassInst: 'upright',
    drums: {
      main: { ride: '7..57..57..57..5', hatfoot: '....6.......6...', brush: '4.3.4.3.4.3.4.3.' },
      b: { ride: '7..57..57..57..5', hatfoot: '....6.......6...', brush: '4343434343434343', rim: '...........4....' },
      intro: { brush: '4.3.4.3.4.3.4.3.' },
    },
    accents: ['bowl'], reverb: 0.35, density: 0.6, swing: 0.16,
    mix: { lead: 0.44, lead2: 0.32, comp: 0.26, pad: 0.12, bass: 0.36, drums: 0.36, perc: 0.3, bell: 0.22 },
  },
  boss: {
    gain: 0.95, beats: 4, tempo: [140, 160], scales: ['iwato', 'in', 'hirajoshi'], rhythm: 'heroic', tonic: [60, 64], forceHarmony: 'heroic',
    leads: [['shamisen', 'fue'], ['fue', 'shamisen']], comp: ['shamisenOst16', 'shamisenOst16'], pad: 'darkpad', bass: 'pulse8', bassInst: 'synthbass',
    drums: {
      main: { odaiko: '9...9...9...9...', kodaiko: '..6...6...6.6.66', shime: '5353535353535353', kane: '7.......7.......' },
      b: { odaiko: '9..79..79..79.99', kodaiko: '6.6.6.6.66666666', shime: '5555555555555555', kane: '7...7...7...7...' },
      intro: { odaiko: '9.......9.......', shime: '3333444455556666' },
    },
    accents: ['kane'], reverb: 0.32, density: 0.85, swing: 0,
    mix: { lead: 0.85, lead2: 0.5, comp: 0.28, pad: 0.12, bass: 0.36, drums: 0.3, perc: 0.3, bell: 0.3 },
  },
  finale: {
    gain: 1.1, beats: 4, tempo: [112, 120], scales: ['in', 'hirajoshi'], rhythm: 'heroic', tonic: [62, 64], forceHarmony: 'heroic',
    leads: [['shakuhachi', 'koto'], ['fue', 'koto']], comp: ['kotoArp', 'shamisenOst'], pad: 'choir', bass: 'root2', bassInst: 'lowstrings',
    drums: {
      main: { odaiko: '9.......8.......', kodaiko: '....6.....6.6...', shime: '4.3.4.3.4.3.4.34', kane: '7...............' },
      b: { odaiko: '9...8...9...8.88', kodaiko: '..6.6...6.6.6666', shime: '4343434343434343', kane: '7.......7.......' },
      intro: { odaiko: '9...............' },
    },
    accents: ['kane'], reverb: 0.55, density: 0.7, swing: 0,
    mix: { lead: 0.8, lead2: 0.5, comp: 0.3, pad: 0.2, bass: 0.36, drums: 0.35, perc: 0.3, bell: 0.35 },
  },
};
export const SCENE_IDS = ['garden', 'castle', 'gameroom', 'livingroom', 'beach', 'lounge'];
export const STYLE_IDS = Object.keys(STYLES);
export const TRACK_IDS = ['menu', 'level', 'boss', 'finale', 'victory'];

/** Fallback scene of a campaign level if the caller does not pass one (bosses: 10 castle, 20 beach, 30 garden, 40 lounge). */
export function sceneForLevel(level) {
  const L = Math.max(1, Math.min(40, level | 0));
  const boss = { 10: 'castle', 20: 'beach', 30: 'garden', 40: 'lounge' }[L];
  return boss || SCENE_IDS[(L - 1) % 6];
}

/* ================================================================ melody */

const STEPS = [[0, 1], [1, 3.2], [-1, 3.6], [2, 1.6], [-2, 1.8], [3, 0.5], [-3, 0.5], [4, 0.2]];

function chordAt(barChords, t, beats) {
  if (barChords.length === 1) return barChords[0];
  return t < beats / 2 ? barChords[0] : barChords[1];
}

/** Snap a scale degree to a nearby chord tone (if any within 1 degree). */
function snapDeg(song, deg, ch) {
  const pcs = chordPcs(song.tonic, ch);
  const is = (d) => pcs.includes(mod(scaleMidi(song.tonic, song.scale, d), 12));
  if (is(deg)) return deg;
  if (is(deg - 1)) return deg - 1;
  if (is(deg + 1)) return deg + 1;
  return deg;
}

/** A motif = 2 bars of rhythm + relative degree steps. */
function makeMotif(r, S, cells) {
  const bars = [r.pick(cells), r.pick(cells)];
  const steps = [];
  for (const b of bars) for (let i = 0; i < b.length; i++) steps.push(r.wpick(STEPS));
  return { bars, steps };
}

function varyMotif(r, m, amount) {
  return {
    bars: m.bars.map((b) => (r.chance(amount * 0.5) ? b : b)),
    steps: m.steps.map((s) => (r.chance(amount) ? s + r.pick([-1, 1, 2, -2]) : s)),
  };
}

/**
 * Generate one 8-bar section: two 4-bar phrases (question / answer), each the
 * motif followed by a development; the answer resolves to the tonic.
 */
function genSection(r, song, chords, motif, startDeg, kind) {
  const beats = song.beats, n = song.scaleLen;
  const lo = n, hi = 3 * n - 1; // melodic range: 2 octaves above tonic-octave
  const bars = [];
  let deg = startDeg;
  const cells = RHY[song.S.rhythm];
  for (let phrase = 0; phrase < 2; phrase++) {
    const dev = varyMotif(r, motif, phrase ? 0.35 : 0.2);
    const tail = makeMotif(r, song.S, cells);
    const seq = [dev.bars[0], dev.bars[1], tail.bars[0], null];
    const stepSeq = [dev.steps, tail.steps];
    let si = 0, src = 0;
    for (let b = 0; b < 4; b++) {
      const barIdx = phrase * 4 + b;
      const notes = [];
      const ch = chords[barIdx];
      let cell = seq[b];
      if (b === 3) { // cadence bar: a long note, maybe with a pickup
        const end = phrase === 1 || kind === 'B' ? 0 : r.pick([1, 2, n - 2]);
        let target = Math.round((deg - end) / n) * n + end;
        if (target < lo) target += n; if (target > hi) target -= n;
        if (r.chance(0.5)) {
          notes.push({ t: 0, d: beats - 1, deg: deg });
          notes.push({ t: beats - 1, d: 1, deg: target, cad: true });
        } else notes.push({ t: 0, d: beats, deg: target, cad: true });
        deg = target;
        bars.push(notes);
        continue;
      }
      for (const [t, d] of cell) {
        const steps = stepSeq[src];
        let st = steps[si % steps.length]; si++;
        if (si >= steps.length) { si = 0; src = Math.min(1, src + 1); }
        let nd = deg + st;
        if (nd < lo) nd += 2; if (nd > hi) nd -= 2;
        const strong = beats === 3 ? t === 0 : t % 2 === 0;
        if (strong) nd = snapDeg(song, nd, chordAt(ch, t, beats));
        deg = nd;
        notes.push({ t, d, deg: nd });
      }
      bars.push(notes);
    }
  }
  return bars;
}

/* ================================================================ composer */

function sectionChords(prog) {
  const bars = parseProg(prog);
  const out = [];
  for (let i = 0; i < 8; i++) out.push(bars[i % bars.length]);
  // second half: same progression, last bar resolves home
  return out;
}

/**
 * Build the static part of a song (score) from a style and a seed.
 * opts: { label, level, scene, boss, fixed (hand-written score), loop, lengthBars }
 */
export function compose(styleId, seed, opts = {}) {
  const S = STYLES[styleId] || STYLES.garden;
  const r = makeRng(seed);
  const scale = opts.scale || r.pick(S.scales);
  const harmonyId = opts.harmony || S.forceHarmony || HARMONY_FOR_SCALE[scale];
  const prog = PROGS[harmonyId] || PROGS.yo;
  const lvl = opts.level || 1;
  const push = Math.min(1, (lvl - 1) / 39); // later levels a little faster
  const tempo = opts.tempo || Math.round(S.tempo[0] + (S.tempo[1] - S.tempo[0]) * (0.35 * r() + 0.65 * push));
  const tonic = opts.tonic || r.int(S.tonic[0], S.tonic[1]) - 12; // degree n is the tonic one octave up
  const [leadInst, lead2Inst] = r.pick(S.leads);
  const song = {
    id: opts.label || styleId, label: opts.label || styleId, style: styleId, S, seed, scale, harmony: harmonyId,
    tonic, key: NOTE_NAMES[mod(tonic, 12)], tempo, beats: S.beats, swing: S.swing || 0,
    scaleLen: SCALES[scale].length, reverb: S.reverb, mix: { ...S.mix }, gain: opts.gain || S.gain || 1,
    parts: { lead: leadInst, lead2: lead2Inst, comp: r.pick(S.comp), pad: S.pad, bass: S.bassInst },
    bassStyle: S.bass, loop: opts.loop !== false, victory: !!opts.victory, menu: !!opts.menu, boss: !!opts.boss, level: opts.level || 0, scene: opts.scene || null,
  };
  song.compAlt = r.pick(S.comp);
  const n = song.scaleLen;
  let progA = r.pick(prog), progB = r.pick(prog);
  for (let k = 0; k < 4 && progB === progA; k++) progB = r.pick(prog);

  if (opts.fixed) {
    song.sections = opts.fixed.sections;
    song.form = opts.fixed.form;
  } else {
    const cells = RHY[S.rhythm];
    const motifA = makeMotif(r, S, cells), motifB = makeMotif(r, S, cells);
    const chA = sectionChords(progA), chB = sectionChords(progB);
    // last bar of A goes home
    chA[7] = [parseChord(harmonyId === 'jazz' ? '0:m9' : harmonyId === 'jpop' || harmonyId === 'lullaby' || harmonyId === 'ryukyu' ? '0:M7' : '0:sus2')];
    if (harmonyId === 'heroic') chA[7] = [parseChord('0:5')];
    if (harmonyId === 'lullaby') chA[7] = [parseChord('0:M')];
    const A = genSection(r, song, chA, motifA, n + r.int(0, 3), 'A');
    const A2 = genSection(makeRng(hash(seed, 'A2')), song, chA, varyMotif(r, motifA, 0.3), n + r.int(0, 3), 'A');
    const B = genSection(r, song, chB, motifB, n + r.int(2, 4), 'B');
    // A' keeps the first phrase of A (recognisable) and the second phrase of A2
    const Aprime = A.slice(0, 4).concat(A2.slice(4));
    song.sections = {
      A: { chords: chA, mel: A },
      A2: { chords: chA, mel: Aprime },
      B: { chords: chB, mel: B },
    };
    song.form = r.chance(0.5) ? ['A', 'A2', 'B', 'A2'] : ['A', 'B', 'A2', 'B'];
  }
  song.formBars = song.form.length * 8;
  song.introBars = opts.noIntro ? 0 : (opts.introBars != null ? opts.introBars : 2);
  song.lengthBars = opts.lengthBars || 0; // non-looping songs stop after this many bars
  song.progression = [progA, progB];
  song.accentSeed = hash(seed, 'acc');
  song.bar = (i) => barEvents(song, i);
  return song;
}

/* ================================================================ arrangement */

function drumEvents(map, beats, part, vel = 1, keep) {
  const evs = [];
  for (const name in map) {
    const s = map[name];
    const steps = beats * 4, st = beats / steps;
    for (let i = 0; i < steps && i < s.length; i++) {
      const c = s[i];
      if (c === '.' || c === ' ') continue;
      if (keep && !keep(i, name)) continue;
      const v = (c === 'x' ? 9 : +c) / 9;
      evs.push({ p: part, t: i * st, d: st, v: v * vel, x: name });
    }
  }
  return evs;
}

const COMP = {
  // flowing koto broken chords (scale notes around chord tones), 8ths
  kotoArp(song, ch, beats, r, prev) {
    const v = voiceChord(chordPcs(song.tonic, ch), prev, 55, 74);
    const pat = r.pick([[0, 1, 2, 3, 2, 1, 0, 1], [0, 2, 1, 3, 1, 2, 0, 2], [0, 1, 2, 1, 3, 2, 1, 2]]);
    const evs = [];
    for (let k = 0; k < beats * 2; k++) evs.push({ p: 'comp', t: k * 0.5, d: 0.8, v: (k % 2 ? 0.45 : 0.6) * r.range(0.85, 1), n: v[pat[k % 8] % v.length] + (pat[k % 8] >= v.length ? 12 : 0) });
    return { evs, voicing: v };
  },
  // rolled chord on the downbeat with a grace, then silence (very koto)
  kotoRoll(song, ch, beats, r, prev) {
    const v = voiceChord(chordPcs(song.tonic, ch), prev, 50, 72);
    const evs = [{ p: 'comp', t: 0, d: beats, v: 0.6, ns: [v[0] - 12, ...v], strum: 0.05 }];
    if (r.chance(0.6)) evs.push({ p: 'comp', t: beats - 1, d: 1, v: 0.4, n: v[1] });
    return { evs, voicing: v };
  },
  kotoSparse(song, ch, beats, r, prev) {
    const v = voiceChord(chordPcs(song.tonic, ch), prev, 55, 74);
    const evs = [{ p: 'comp', t: 0, d: 2, v: 0.55, ns: [v[0], v[v.length - 1]], strum: 0.03 }];
    if (r.chance(0.5)) evs.push({ p: 'comp', t: 2.5, d: 1, v: 0.4, n: v[1] });
    return { evs, voicing: v };
  },
  kotoWaltz(song, ch, beats, r, prev) {
    const v = voiceChord(chordPcs(song.tonic, ch), prev, 55, 72);
    return { evs: [{ p: 'comp', t: 0, d: 1, v: 0.5, n: v[0] }, { p: 'comp', t: 1, d: 1, v: 0.38, ns: v.slice(1, 3) }, { p: 'comp', t: 2, d: 1, v: 0.38, ns: v.slice(1, 3) }], voicing: v };
  },
  musicboxArp(song, ch, beats, r, prev) {
    const v = voiceChord(chordPcs(song.tonic, ch), prev, 60, 79);
    const evs = [];
    const order = r.pick([[0, 1, 2, 1, 2, 1], [0, 2, 1, 2, 1, 2], [0, 1, 2, 3, 2, 1]]);
    for (let k = 0; k < beats * 2; k++) evs.push({ p: 'comp', t: k * 0.5, d: 0.5, v: k === 0 ? 0.5 : 0.32, n: v[order[k % 6] % v.length] });
    return { evs, voicing: v };
  },
  shamisenOst(song, ch, beats, r) {
    const root = 45 + mod(song.tonic + ch.r - 45, 12);
    const fifth = root + 7, oct = root + 12;
    const pat = r.pick([[root, oct, fifth, oct], [root, fifth, oct, fifth], [root, root, oct, fifth]]);
    const evs = [];
    for (let k = 0; k < beats * 2; k++) evs.push({ p: 'comp', t: k * 0.5, d: 0.45, v: k % 4 === 0 ? 0.7 : 0.45, n: pat[k % 4] });
    return { evs };
  },
  shamisenOst16(song, ch, beats, r) {
    const root = 45 + mod(song.tonic + ch.r - 45, 12);
    const pat = [root, root + 12, root + 7, root + 12, root, root + 12, root + 10, root + 12];
    const evs = [];
    for (let k = 0; k < beats * 4; k++) evs.push({ p: 'comp', t: k * 0.25, d: 0.22, v: k % 4 === 0 ? 0.7 : 0.38, n: pat[(k + (r.chance(0.1) ? 1 : 0)) % 8] });
    return { evs };
  },
  chipArp(song, ch, beats, r, prev) {
    const v = voiceChord(chordPcs(song.tonic, ch), prev, 60, 79);
    const ns = [...v, v[0] + 12];
    const up = r.chance(0.5);
    const evs = [];
    for (let k = 0; k < beats * 4; k++) {
      const i = up ? k % ns.length : (ns.length - 1 - (k % ns.length));
      evs.push({ p: 'comp', t: k * 0.25, d: 0.2, v: k % 4 === 0 ? 0.55 : 0.35, n: ns[i] });
    }
    return { evs, voicing: v };
  },
  chipStab(song, ch, beats, r, prev) {
    const v = voiceChord(chordPcs(song.tonic, ch), prev, 60, 79);
    const evs = [];
    for (const t of [0.5, 1.5, 2.5, 3.5]) if (t < beats) evs.push({ p: 'comp', t, d: 0.3, v: 0.45, ns: v.slice(0, 3) });
    return { evs, voicing: v };
  },
  epianoPop(song, ch, beats, r, prev) {
    const v = voiceChord(chordPcs(song.tonic, ch), prev, 57, 77);
    const rh = r.pick([[[0, 1.5], [1.5, 1], [2.5, 1.5]], [[0, 0.75], [0.75, 1.25], [2, 0.5], [2.5, 1.5]], [[0, 2], [2.5, 1.5]]]);
    return { evs: rh.map(([t, d], i) => ({ p: 'comp', t, d, v: i ? 0.4 : 0.52, ns: v, strum: i ? 0 : 0.012 })), voicing: v };
  },
  cityGuitar(song, ch, beats, r, prev) {
    const v = voiceChord(chordPcs(song.tonic, ch), prev, 60, 79);
    const evs = [];
    for (let k = 0; k < 8; k++) if (k % 2 === 1 || r.chance(0.3)) evs.push({ p: 'comp', t: k * 0.5, d: 0.2, v: k % 2 ? 0.42 : 0.3, ns: v.slice(-3), strum: k % 2 ? 0.008 : -0.008 });
    return { evs, voicing: v };
  },
  jazzComp(song, ch, beats, r, prev) {
    const pcs = chordPcs(song.tonic, ch);
    // rootless voicing: 3rd, 7th, 9th/5th
    const rootless = pcs.length >= 4 ? pcs.slice(1) : pcs;
    const v = voiceChord(rootless, prev, 55, 74);
    const rh = r.pick([[[0, 1.5]], [[1.5, 0.5], [2, 1]], [[0, 0.5], [2.5, 1]], [[-0.5, 1.5], [3, 0.5]]]);
    return { evs: rh.map(([t, d]) => ({ p: 'comp', t: Math.max(0, t), d, v: 0.42 * r.range(0.8, 1.1), ns: v })), voicing: v };
  },
};

const BASS = {
  drone(song, ch, beats, r, bi) {
    const root = 38 + mod(song.tonic + ch.r - 38, 12);
    return bi % 2 === 0 ? [{ p: 'bass', t: 0, d: beats * 2, v: 0.6, n: root }] : (r.chance(0.4) ? [{ p: 'bass', t: beats - 1, d: 1, v: 0.35, n: root + 7 }] : []);
  },
  root2(song, ch, beats) {
    const root = 36 + mod(song.tonic + ch.r - 36, 12);
    return [{ p: 'bass', t: 0, d: beats / 2, v: 0.7, n: root }, { p: 'bass', t: beats / 2, d: beats / 2, v: 0.5, n: root + (ch.q === '5' ? 12 : 7) }];
  },
  waltz(song, ch, beats) {
    const root = 41 + mod(song.tonic + ch.r - 41, 12);
    return [{ p: 'bass', t: 0, d: 2.5, v: 0.6, n: root }];
  },
  chipOct(song, ch, beats) {
    const root = 40 + mod(song.tonic + ch.r - 40, 12);
    const evs = [];
    for (let k = 0; k < beats * 2; k++) evs.push({ p: 'bass', t: k * 0.5, d: 0.4, v: 0.7, n: root + (k % 2 ? 12 : 0) });
    return evs;
  },
  cityPop(song, ch, beats, r) {
    const root = 36 + mod(song.tonic + ch.r - 36, 12);
    const pat = r.pick([
      [[0, 0.5, 0], [0.75, 0.25, 12], [1.5, 0.5, 0], [2, 0.5, 0], [2.75, 0.25, 12], [3, 0.5, 7], [3.5, 0.5, 12]],
      [[0, 0.75, 0], [0.75, 0.75, 0], [1.5, 0.5, 12], [2.5, 0.5, 0], [3, 0.5, 10], [3.5, 0.5, 12]],
      [[0, 1, 0], [1.5, 0.5, 12], [2, 0.5, 7], [2.5, 0.5, 0], [3.5, 0.5, 12]],
    ]);
    return pat.map(([t, d, iv]) => ({ p: 'bass', t, d, v: iv ? 0.55 : 0.72, n: root + iv }));
  },
  walking(song, ch, beats, r, bi, nextCh) {
    const root = 36 + mod(song.tonic + ch.r - 36, 12);
    const tones = QUALITY[ch.q];
    const nextRoot = nextCh ? 36 + mod(song.tonic + nextCh.r - 36, 12) : root;
    const third = root + tones[1], fifth = root + (tones[2] || 7);
    const approach = nextRoot + (r.chance(0.5) ? -1 : 1);
    const line = r.chance(0.5) ? [root, third, fifth, approach] : [root, fifth, root + 12 - (r.chance(0.5) ? 2 : 0), approach];
    return line.map((n, k) => ({ p: 'bass', t: k, d: 0.95, v: k ? 0.55 : 0.7, n }));
  },
  pulse8(song, ch, beats) {
    const root = 36 + mod(song.tonic + ch.r - 36, 12);
    const evs = [];
    for (let k = 0; k < beats * 2; k++) evs.push({ p: 'bass', t: k * 0.5, d: 0.35, v: k % 4 === 0 ? 0.75 : 0.5, n: root + (k % 8 === 7 ? 3 : 0) });
    return evs;
  },
};

function introEvents(song, i) {
  // a short scene-flavoured intro: accent, rolled chord, the accompaniment pattern, a pickup
  const beats = song.beats;
  const ch = song.sections[song.form[0]].chords[0][0];
  const v = voiceChord(chordPcs(song.tonic, ch), null, 55, 76);
  const S = song.S;
  const evs = [];
  const acc = S.accents.includes('kane') ? 'kane' : S.accents[0];
  if (i === 0) {
    evs.push({ p: 'bell', t: 0, d: beats * 2, v: 0.6, x: acc, seed: song.accentSeed });
    if (song.parts.pad !== 'none') evs.push({ p: 'pad', t: 0, d: beats * 2, v: 0.5, ns: v });
    evs.push({ p: 'comp', t: 0, d: beats, v: 0.55, ns: v, strum: 0.06 });
    evs.push({ p: 'bass', t: 0, d: beats * 2, v: 0.5, n: 36 + mod(song.tonic + ch.r - 36, 12) });
  } else {
    evs.push(...drumEvents(S.drums.intro || {}, beats, 'drums', 0.8));
    const fn = COMP[song.parts.comp] || COMP.kotoArp;
    for (const e of fn(song, ch, beats, makeRng(hash(song.seed, 'intro')), null).evs) evs.push({ ...e, v: e.v * 0.8 });
    // rising pickup on the lead instrument into the first bar
    const n = song.scaleLen;
    const firstDeg = song.sections[song.form[0]].mel[0][0] ? song.sections[song.form[0]].mel[0][0].deg : n;
    const pick = [firstDeg - 3, firstDeg - 2, firstDeg - 1];
    pick.forEach((d, k) => evs.push({ p: 'lead2', t: beats - 1.5 + k * 0.5, d: 0.5, v: 0.4 + k * 0.08, n: scaleMidi(song.tonic, song.scale, d) }));
  }
  return evs;
}

/**
 * Arrangement plan for one pass through the form (loop index L, section index s):
 * which layers play and which instrument leads. Every pass differs so the music evolves.
 */
export function arrangement(song, L, s) {
  const r = makeRng(hash(song.seed, 'arr', L, s));
  const sec = song.form[s];
  const first = L === 0;
  const breakdown = L > 0 && L % 3 === 2 && s === 2;
  return {
    lead: !breakdown || r.chance(0.5),
    swap: L % 2 === 1, // lead2 instrument takes the melody on odd passes
    octave: L % 4 === 3 ? 12 : 0,
    counter: sec === 'B' || L > 0,
    compAlt: (L + s) % 3 === 2,
    pad: song.parts.pad !== 'none' && (sec === 'B' || L % 2 === 1 || breakdown),
    bass: !breakdown,
    drums: !breakdown && !(first && s === 0 && song.S.density < 0.7),
    drumsB: sec === 'B' || (L > 0 && s === 3),
    ornament: L > 0 ? 0.25 : 0.1,
  };
}

function barEvents(song, i) {
  const beats = song.beats;
  if (song.victory) return victoryEvents(song, i);
  if (i < song.introBars) return introEvents(song, i);
  const k = i - song.introBars;
  if (song.lengthBars && k >= song.lengthBars) return [];
  const L = Math.floor(k / song.formBars), b = k % song.formBars;
  const s = Math.floor(b / 8), bi = b % 8;
  const sec = song.sections[song.form[s]];
  const plan = arrangement(song, L, s);
  const r = makeRng(hash(song.seed, 'bar', k));
  const evs = [];
  const chords = sec.chords[bi];
  const mel = sec.mel[bi] || [];
  // on "swap" passes the two soloists trade roles (the melody stays on the lead channel)
  const leadPart = 'lead', counterPart = 'lead2';
  const leadInst = plan.swap ? song.parts.lead2 : undefined, counterInst = plan.swap ? song.parts.lead : undefined;
  const Sname = song.style;

  // melody
  if (plan.lead) {
    for (let j = 0; j < mel.length; j++) {
      const nt = mel[j];
      let m = scaleMidi(song.tonic, song.scale, nt.deg) + plan.octave;
      const e = { p: leadPart, t: nt.t, d: nt.d * 0.98, v: (nt.t === 0 ? 0.82 : 0.7) * r.range(0.9, 1.05), n: m, inst: leadInst };
      // Japanese ornaments: koto bend up into long notes, shakuhachi slides from below
      // oshide: press the string up to the next scale degree during a long note
      if (nt.d >= 1.5 && r.chance(0.35)) e.bend = scaleMidi(song.tonic, song.scale, nt.deg + 1) - scaleMidi(song.tonic, song.scale, nt.deg);
      if (r.chance(0.18 + plan.ornament)) e.slide = -r.pick([1, 2]);
      if (nt.d >= 1 && j > 0 && r.chance(plan.ornament) && nt.d >= 1) {
        // grace note from the scale step above
        evs.push({ p: leadPart, t: Math.max(0, nt.t - 0.12), d: 0.12, v: e.v * 0.55, n: scaleMidi(song.tonic, song.scale, nt.deg + 1) + plan.octave, inst: leadInst });
      }
      evs.push(e);
    }
  }
  // counter-melody: answer phrases in the gaps, sustained harmony in B
  if (plan.counter && mel.length) {
    const last = mel[mel.length - 1];
    if (last.d >= 2 && last.t <= beats - 2) {
      const base = last.deg;
      const seq = r.chance(0.5) ? [base + 2, base + 1, base] : [base - 1, base + 1, base + 2];
      seq.forEach((d, q) => evs.push({ p: counterPart, t: last.t + 1 + q * 0.5, d: 0.5, v: 0.42, n: scaleMidi(song.tonic, song.scale, d) - 12 + plan.octave, inst: counterInst }));
    } else if (song.form[s] === 'B' && mel[0]) {
      evs.push({ p: counterPart, t: 0, d: beats * 0.9, v: 0.35, n: scaleMidi(song.tonic, song.scale, mel[0].deg - 2) - (Sname === 'gameroom' ? 0 : 12), inst: counterInst });
    }
  }
  // harmony
  const compName = plan.compAlt ? song.compAlt : song.parts.comp;
  const compFn = COMP[compName] || COMP.kotoArp;
  const nextBarCh = sec.chords[(bi + 1) % 8][0];
  chords.forEach((ch, ci) => {
    const span = chords.length === 1 ? beats : beats / 2;
    const off = ci * span;
    const rc = makeRng(hash(song.seed, 'comp', k, ci));
    const { evs: ce } = compFn(song, ch, beats, rc, null);
    for (const e of ce) if (e.t < span) evs.push({ ...e, t: e.t + off, d: Math.min(e.d, span - e.t + (chords.length === 1 ? 2 : 0)) });
    if (plan.pad) evs.push({ p: 'pad', t: off, d: span, v: 0.5, ns: voiceChord(chordPcs(song.tonic, ch), null, 52, 70) });
    if (plan.bass) {
      const bf = BASS[song.bassStyle] || BASS.drone;
      const be = bf(song, ch, beats, makeRng(hash(song.seed, 'bass', k, ci)), bi, chords.length === 1 ? nextBarCh : chords[1]);
      for (const e of be) if (e.t < span) evs.push({ ...e, t: e.t + off, d: Math.min(e.d, span - e.t + (song.bassStyle === 'drone' ? beats * 2 : 0)) });
    }
  });
  // drums
  if (plan.drums) {
    const map = plan.drumsB ? song.S.drums.b : song.S.drums.main;
    const fill = bi === 7;
    evs.push(...drumEvents(map, beats, 'drums', 1, (st) => !fill || st < beats * 2));
    if (fill) evs.push(...fillEvents(song, beats, r));
  }
  // section accents: temple bell / shishi-odoshi / waves / wind chimes
  if (bi === 0) {
    const acc = song.S.accents[(s + L) % song.S.accents.length];
    evs.push({ p: 'bell', t: 0, d: beats * 2, v: 0.55, x: acc, seed: hash(song.seed, k) });
  } else if (bi === 4 && r.chance(0.5)) {
    const acc = r.pick(song.S.accents);
    if (acc !== 'kane' || song.style === 'garden') evs.push({ p: 'perc', t: r.pick([0, beats - 1]), d: beats, v: 0.4, x: acc, seed: hash(song.seed, k) });
  }
  return evs;
}

function fillEvents(song, beats, r) {
  const st = song.style;
  const evs = [];
  const half = beats * 2 / 4; // second half of the bar, in steps of 0.25
  if (st === 'gameroom') for (let q = 0; q < 8; q++) evs.push({ p: 'drums', t: half + q * 0.25, d: 0.25, v: 0.5 + q * 0.05, x: q % 2 ? 'chipsnare' : 'chiptom' });
  else if (st === 'beach') for (let q = 0; q < 4; q++) evs.push({ p: 'drums', t: 2 + q * 0.5, d: 0.5, v: 0.6, x: ['tomhi', 'tomhi', 'tommid', 'tomlo'][q] });
  else if (st === 'lounge') evs.push({ p: 'drums', t: 3, d: 1, v: 0.5, x: 'brushsweep' }, { p: 'drums', t: 3.5, d: 0.5, v: 0.5, x: 'rim' });
  else if (st === 'livingroom') evs.push({ p: 'drums', t: 2, d: 1, v: 0.35, x: 'suzu' });
  else if (st === 'garden') evs.push({ p: 'drums', t: 2, d: 0.5, v: 0.4, x: 'mokugyo' }, { p: 'drums', t: 3, d: 0.5, v: 0.45, x: 'mokugyo' });
  else for (let q = 0; q < 8; q++) evs.push({ p: 'drums', t: half + q * 0.25, d: 0.25, v: 0.45 + q * 0.06, x: q < 6 ? 'shime' : 'kodaiko' }); // taiko roll
  if (r.chance(0.3) && (st === 'castle' || st === 'boss' || st === 'finale')) evs.push({ p: 'drums', t: beats - 0.5, d: 0.5, v: 0.9, x: 'odaiko' });
  return evs;
}

/* ================================================================ hand-written themes */

// Main theme ("Hanamichi"), yo scale on D, degrees relative to tonic octave (5 = tonic+1 octave).
// Each note: [t, d, deg]. 4/4, 16 bars A (8) + B (8).
const MENU_A = [
  [[0, 1, 8], [1, 0.5, 9], [1.5, 0.5, 8], [2, 1, 7], [3, 1, 6]],
  [[0, 1, 5], [1, 0.5, 6], [1.5, 0.5, 7], [2, 2, 8]],
  [[0, 1, 9], [1, 1, 10], [2, 0.5, 9], [2.5, 0.5, 8], [3, 1, 7]],
  [[0, 3, 8], [3, 0.5, 7], [3.5, 0.5, 8]],
  [[0, 1, 8], [1, 0.5, 9], [1.5, 0.5, 8], [2, 1, 7], [3, 1, 6]],
  [[0, 1, 5], [1, 0.5, 6], [1.5, 0.5, 7], [2, 1, 6], [3, 1, 5]],
  [[0, 1.5, 6], [1.5, 0.5, 7], [2, 1, 8], [3, 0.5, 7], [3.5, 0.5, 6]],
  [[0, 4, 5]],
];
const MENU_B = [
  [[0, 1.5, 10], [1.5, 0.5, 11], [2, 1, 10], [3, 1, 9]],
  [[0, 1, 8], [1, 0.5, 9], [1.5, 0.5, 10], [2, 2, 9]],
  [[0, 1, 7], [1, 0.5, 8], [1.5, 0.5, 9], [2, 1, 8], [3, 1, 7]],
  [[0, 3, 6], [3, 1, 8]],
  [[0, 1.5, 10], [1.5, 0.5, 11], [2, 1, 10], [3, 1, 9]],
  [[0, 1, 8], [1, 0.5, 9], [1.5, 0.5, 10], [2, 2, 11]],
  [[0, 1, 10], [1, 0.5, 9], [1.5, 0.5, 8], [2, 1, 7], [3, 1, 6]],
  [[0, 4, 5]],
];
function victoryEvents(song, i) {
  // a short ceremonial sting: koto run up, taiko, temple bell, sustained chord
  const sm = (d) => scaleMidi(song.tonic, song.scale, d);
  const evs = [];
  if (i === 0) {
    for (let k = 0; k < 7; k++) evs.push({ p: 'comp', t: k * 0.25, d: 1.5, v: 0.5 + k * 0.05, n: sm(5 + k) });
    evs.push({ p: 'drums', t: 0, d: 1, v: 0.8, x: 'kodaiko' }, { p: 'drums', t: 1.5, d: 0.5, v: 0.5, x: 'shime' }, { p: 'drums', t: 1.75, d: 0.5, v: 0.6, x: 'shime' });
    evs.push({ p: 'drums', t: 2, d: 2, v: 1, x: 'odaiko' }, { p: 'bell', t: 2, d: 4, v: 0.7, x: 'kane' });
    evs.push({ p: 'lead', t: 2, d: 5.5, v: 0.8, n: sm(12), slide: -2 });
    evs.push({ p: 'pad', t: 2, d: 6, v: 0.6, ns: [sm(5), sm(7), sm(8), sm(9)] });
    evs.push({ p: 'comp', t: 2, d: 4, v: 0.6, ns: [sm(0), sm(3), sm(5), sm(7), sm(9), sm(10)], strum: 0.045 });
    evs.push({ p: 'bass', t: 2, d: 6, v: 0.7, n: song.tonic - 12 });
  } else if (i === 1) {
    evs.push({ p: 'perc', t: 1, d: 3, v: 0.5, x: 'chime', seed: 7 });
  }
  return evs;
}

const toMel = (bars) => bars.map((b) => b.map(([t, d, deg]) => ({ t, d, deg })));
const chordBars = (s) => parseProg(s);

function menuFixed() {
  // D yo: D E G A B ; chords relative to D
  const cA = chordBars('0:sus2 9:m7 5:M7 7:sus 0:sus2 9:m7 2:m7|7:7sus 0:sus2');
  const cB = chordBars('5:M7 4:m7|9:m7 2:m7 7:sus 5:M7 7:7sus|4:m7 2:m7|7:7sus 0:sus2');
  // roots are semitones above D (0=D, 2=E, 4=F#, 5=G, 7=A, 9=B): major-key colour under a yo melody
  return {
    sections: { A: { chords: cA, mel: toMel(MENU_A) }, B: { chords: cB, mel: toMel(MENU_B) }, A2: { chords: cA, mel: toMel(MENU_A) } },
    form: ['A', 'B', 'A2', 'B'],
  };
}

/* ================================================================ public song builders */

export function levelSeed(level, scene, seed = 0) { return hash('level', level | 0, scene || '', seed | 0); }

/** The piece for a campaign level (1..40). Boss levels (10/20/30/40) get the boss style unless boss === false. */
export function levelSong(level, scene, seed = 0, boss) {
  const L = Math.max(1, Math.min(40, level | 0));
  const sc = SCENE_IDS.includes(scene) ? scene : sceneForLevel(L);
  const isBoss = boss != null ? !!boss : L % 10 === 0;
  const style = isBoss ? (L === 40 ? 'finale' : 'boss') : sc;
  return compose(style, levelSeed(L, sc, seed), { label: `level ${L} (${sc}${isBoss ? ', boss' : ''})`, level: L, scene: sc, boss: isBoss });
}

/** Non-level tracks: 'menu', 'boss', 'finale', 'victory' (and 'level' delegates to levelSong). */
export function trackSong(track, { level = 1, scene, seed = 0 } = {}) {
  switch (track) {
    case 'level': return levelSong(level, scene, seed);
    case 'boss': return compose('boss', hash('boss', level | 0, scene || '', seed | 0), { label: `boss (level ${level})`, level, scene, boss: true });
    case 'finale': return compose('finale', hash('finale', seed | 0), { label: 'finale', level: 40, boss: true });
    case 'victory':
      return compose('garden', hash('victory', seed | 0), { label: 'victory', fixed: menuFixed(), tonic: 62 - 12, scale: 'yo', tempo: 104, loop: false, lengthBars: 3, noIntro: true, victory: true, gain: 1.0 });
    case 'menu':
    default:
      return compose('garden', 20260601, { label: 'menu', fixed: menuFixed(), tonic: 62 - 12, scale: 'yo', tempo: 84, introBars: 2, menu: true, gain: 1.8 });
  }
}

/** A compact, comparable digest of the first `bars` bars of a song (for tests / debug). */
export function songDigest(song, bars = 16) {
  const out = [song.tempo, song.key, song.scale, song.parts.lead, song.parts.comp].join(',');
  const notes = [];
  for (let i = 0; i < bars; i++) for (const e of song.bar(i)) if (e.p === 'lead' || e.p === 'lead2') notes.push(e.n + '@' + e.t);
  return out + '|' + notes.join(' ');
}

export function describe(s) {
  return { label: s.label, style: s.style, key: s.key, scale: s.scale, harmony: s.harmony, tempo: s.tempo, beats: s.beats, parts: s.parts, form: s.form, progression: s.progression, loop: s.loop };
}
