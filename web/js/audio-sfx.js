// SuperSudoku – procedural sound effects with a Japanese colour: wood blocks,
// brush strokes, koto plucks, wind chimes, temple bells and taiko. Every effect
// is soft-edged (never harsh). An effect is a function (k, t) where k is a small
// kit bound to the context, output, pitch and voice tracker.

import { playTone, playDrum, playAccent, Voice, INSTR, noiseHit, toneHit, metal } from './audio-synth.js';
import { midiToFreq, makeRng, scaleMidi } from './audio-theory.js';

function kit(ctx, out, track, pitch) {
  const pf = pitch > 0 ? pitch : 1;
  const ps = 12 * Math.log2(pf);
  return {
    ctx, out, track, pf,
    note(m, t, d, v, spec, opts) { playTone(ctx, out, t, m + ps, d, v, typeof spec === 'string' ? INSTR[spec] : spec, track, opts); },
    drum(name, t, v) { playDrum(ctx, out, t, name, v, track); },
    acc(name, t, v, seed) { playAccent(ctx, out, t, name, v, track, seed); },
    voice() { return new Voice(ctx, track); },
    /** noise stroke through a moving band-pass (brush, paper, wind) */
    sweep(t, { f0, f1, dur, peak, q = 1.2, a = 0.01, type = 'bandpass', rate = 1 }) {
      const v = new Voice(ctx, track);
      const n = v.noise(t, rate);
      const fl = v.filt(type, f0 * pf, q);
      fl.frequency.exponentialRampToValueAtTime(Math.max(40, Math.min(f1 * pf, ctx.sampleRate * 0.45)), t + dur);
      const g = v.gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.setValueAtTime(peak, t + Math.max(a, dur * 0.45)); g.gain.linearRampToValueAtTime(0, t + dur);
      n.connect(fl); fl.connect(g); g.connect(out);
      v.end(t + dur + 0.02);
    },
    /** a single percussive hit built from the drum primitives, pitch-scaled */
    tok(t, f0, f1, peak, d, nf, nq = 6) {
      const v = new Voice(ctx, track);
      const e = Math.max(toneHit(v, out, t, { f0: f0 * pf, f1: f1 ? f1 * pf : undefined, pt: d * 0.4, peak, d }),
        noiseHit(v, out, t, { type: 'bandpass', f: (nf || f0 * 2) * pf, q: nq, peak: peak * 0.8, d: d * 0.5 }));
      v.end(e);
    },
    bells(t, freqs, gap, peak, decay = 1.4) {
      const v = new Voice(ctx, track);
      let e = t;
      freqs.forEach((f, i) => { e = Math.max(e, metal(v, out, t + i * gap, f * pf, [[1, 1, decay, 0], [2.76, 0.28, decay * 0.5, 0], [5.4, 0.08, decay * 0.25, 0]], peak)); });
      v.end(e);
    },
  };
}

const YO = (deg, tonic = 74) => scaleMidi(tonic, 'yo', deg);
const IN = (deg, tonic = 62) => scaleMidi(tonic, 'in', deg);
const f = midiToFreq;

export const SFX = {
  // ---------------------------------------------------------------- UI
  hover(k, t) { k.tok(t, 2300, 2100, 0.05, 0.03, 3400, 4); },
  click(k, t) { k.tok(t, 1500, 1250, 0.22, 0.06, 2300, 6); },
  tick(k, t) { k.drum('clock', t, 0.55); },
  select(k, t) { k.note(YO(5), t, 0.4, 0.5, 'koto'); k.note(YO(7), t + 0.07, 0.6, 0.55, 'koto'); },
  open(k, t) { // shoji sliding open, then a soft wooden stop
    k.sweep(t, { f0: 700, f1: 2200, dur: 0.24, peak: 0.12, q: 0.9, a: 0.04, rate: 0.7 });
    k.tok(t + 0.22, 900, 780, 0.16, 0.07, 1500, 5);
  },
  close(k, t) {
    k.sweep(t, { f0: 2200, f1: 700, dur: 0.2, peak: 0.11, q: 0.9, a: 0.03, rate: 0.7 });
    k.tok(t + 0.19, 700, 600, 0.2, 0.08, 1200, 5);
  },
  start(k, t) { // kabuki hyōshigi: clack ... clack-clack, then taiko
    for (const [dt, v] of [[0, 0.8], [0.42, 0.7], [0.62, 0.75], [0.74, 0.8]]) k.drum('hyoshigi', t + dt, v);
    k.drum('kodaiko', t + 0.9, 0.7); k.drum('odaiko', t + 1.05, 0.8);
    k.acc('chime', t + 1.1, 0.7, 5);
  },

  // ---------------------------------------------------------------- board
  place(k, t) { // ink brush stroke + soft wood tap
    k.sweep(t, { f0: 3400, f1: 1700, dur: 0.11, peak: 0.13, q: 0.8, a: 0.012, rate: 0.8 });
    k.tok(t + 0.05, 820, 700, 0.2, 0.08, 1300, 5);
  },
  note(k, t) { k.note(YO(9), t, 0.25, 0.32, 'koto'); }, // pencil mark: soft little pluck
  erase(k, t) { // brush lifted: upward paper rub
    k.sweep(t, { f0: 1300, f1: 4200, dur: 0.16, peak: 0.1, q: 0.7, a: 0.03, type: 'bandpass', rate: 0.9 });
    k.sweep(t + 0.08, { f0: 4000, f1: 2500, dur: 0.1, peak: 0.05, q: 0.7 });
  },
  undo(k, t) {
    k.tok(t, 1100, 980, 0.15, 0.05, 1800, 5); k.tok(t + 0.08, 860, 760, 0.15, 0.06, 1400, 5);
    k.sweep(t, { f0: 2600, f1: 1200, dur: 0.14, peak: 0.05, q: 0.7 });
  },
  wrong(k, t) { // muted wooden thunk, two soft knocks
    const v = k.voice();
    const lp = v.filt('lowpass', 900, 0.6); lp.connect(k.out);
    let e = toneHit(v, lp, t, { f0: 240 * k.pf, f1: 175 * k.pf, pt: 0.07, peak: 0.42, d: 0.16 });
    e = Math.max(e, noiseHit(v, lp, t, { type: 'bandpass', f: 520 * k.pf, q: 3, peak: 0.3, d: 0.06 }));
    e = Math.max(e, toneHit(v, lp, t + 0.13, { f0: 200 * k.pf, f1: 150 * k.pf, pt: 0.07, peak: 0.32, d: 0.2 }));
    v.end(e);
  },
  hint(k, t) { // a little sparkle of wind chime and a singing bowl
    k.bells(t, [f(YO(10, 74)), f(YO(12, 74)), f(YO(13, 74))], 0.07, 0.05, 1.2);
    k.acc('bowl', t + 0.05, 0.35);
  },
  unit(k, t) { // row / column / box complete: furin arpeggio
    k.bells(t, [f(YO(5, 79)), f(YO(6, 79)), f(YO(7, 79)), f(YO(8, 79))], 0.06, 0.06, 1.3);
    k.note(YO(5, 67), t, 0.8, 0.35, 'koto');
  },
  heart(k, t) { // a heart (life) changes: doki-doki
    k.drum('kodaiko', t, 0.45); k.drum('kodaiko', t + 0.16, 0.32);
    k.bells(t + 0.05, [f(81)], 0, 0.035, 0.8);
  },
  star(k, t) {
    k.bells(t, [f(88), f(93)], 0.06, 0.06, 1.1);
    k.sweep(t, { f0: 6000, f1: 9000, dur: 0.3, peak: 0.03, type: 'highpass', q: 0.7 });
  },
  petal(k, t) { // falling sakura: breathy swirl + a tiny chime
    k.sweep(t, { f0: 2400, f1: 1200, dur: 0.6, peak: 0.035, q: 1.5, a: 0.2, rate: 0.5 });
    k.bells(t + 0.15, [f(YO(12, 79))], 0, 0.02, 0.9);
  },

  // ---------------------------------------------------------------- results
  solved(k, t) { // puzzle solved: rising bell arpeggio over a koto roll
    const ds = [5, 6, 7, 8, 9, 10, 12];
    k.bells(t, ds.map((d) => f(YO(d, 67))), 0.07, 0.055, 1.6);
    k.note(YO(0, 55), t, 2, 0.5, 'koto'); k.note(YO(3, 55), t + 0.04, 2, 0.45, 'koto'); k.note(YO(5, 55), t + 0.08, 2, 0.45, 'koto');
    k.acc('kane', t + 0.5, 0.4);
  },
  levelWin(k, t) { // fanfare: taiko don-don, koto run, bells, temple bell, flute
    k.drum('kodaiko', t, 0.7); k.drum('kodaiko', t + 0.2, 0.6); k.drum('odaiko', t + 0.45, 0.9);
    for (let i = 0; i < 8; i++) k.note(YO(5 + i, 55), t + i * 0.06, 1.5, 0.45 + i * 0.03, 'koto');
    k.bells(t + 0.45, [f(YO(10, 67)), f(YO(12, 67)), f(YO(13, 67)), f(YO(15, 67))], 0.09, 0.06, 2);
    k.note(YO(10, 55), t + 0.45, 1.6, 0.6, 'shakuhachi', { slide: -2 });
    k.acc('kane', t + 0.45, 0.6);
    k.acc('chime', t + 1.2, 0.8, 11);
  },
  levelLose(k, t) { // a gentle descending shakuhachi phrase in the in-scale
    k.note(IN(7), t, 0.5, 0.55, 'shakuhachi');
    k.note(IN(6), t + 0.5, 0.5, 0.5, 'shakuhachi');
    k.note(IN(5), t + 1.0, 1.4, 0.5, 'shakuhachi', { bend: -1 });
    k.acc('bowl', t + 1.0, 0.35);
  },

  // ---------------------------------------------------------------- boss
  bossHit(k, t) { // player lands a hit: taiko don + shime crack
    k.drum('odaiko', t, 0.9); k.drum('shime', t, 0.7); k.drum('kane', t + 0.02, 0.5);
    k.sweep(t, { f0: 2500, f1: 800, dur: 0.12, peak: 0.07, q: 0.8 });
  },
  bossAttack(k, t) { // boss strikes: rising wind, taiko roll, boom
    k.sweep(t, { f0: 300, f1: 2400, dur: 0.5, peak: 0.12, q: 1.1, a: 0.3, rate: 0.6 });
    for (let i = 0; i < 6; i++) k.drum('shime', t + 0.1 + i * 0.06, 0.4 + i * 0.06);
    k.drum('odaiko', t + 0.5, 1); k.drum('kodaiko', t + 0.5, 0.7);
    k.note(IN(0, 38), t + 0.5, 0.8, 0.6, 'lowstrings');
  },
  gong(k, t) { // large dora gong: low shimmering partials, soft swell
    const v = k.voice();
    const e = metal(v, k.out, t, 98 * k.pf, [[1, 0.6, 5, 0.6], [1.47, 0.4, 4, 0.9], [2.09, 0.35, 3.5, 1.4], [2.56, 0.25, 3, 0], [3.3, 0.18, 2.2, 0], [4.2, 0.12, 1.6, 0]], 0.16, 0.02);
    noiseHit(v, k.out, t, { type: 'lowpass', f: 600, peak: 0.12, d: 0.4 });
    v.end(e);
  },

  // ---------------------------------------------------------------- extras for films / UI (optional names)
  whoosh(k, t) { k.sweep(t, { f0: 400, f1: 2600, dur: 0.35, peak: 0.1, q: 0.9, a: 0.15, rate: 0.6 }); },
  swish(k, t) { k.sweep(t, { f0: 2800, f1: 1200, dur: 0.18, peak: 0.08, q: 0.9, a: 0.02 }); },
  sparkle(k, t) { k.bells(t, [f(91), f(95), f(98), f(103)], 0.05, 0.03, 0.9); },
  pop(k, t) { k.tok(t, 900, 1500, 0.2, 0.06, 1800, 4); },
  bell(k, t) { k.acc('kane', t, 0.7); },
  kane(k, t) { k.acc('kane', t, 0.7); },
  chime(k, t) { k.acc('chime', t, 0.8, Math.floor(t * 100)); },
  bowl(k, t) { k.acc('bowl', t, 0.7); },
  shishi(k, t) { k.acc('shishi', t, 0.8); },
  wave(k, t) { k.acc('wave', t, 0.9); },
  coin(k, t) { k.acc('coin', t, 0.9); },
  taiko(k, t) { k.drum('odaiko', t, 0.9); },
  drumroll(k, t) { for (let i = 0; i < 12; i++) k.drum('shime', t + i * 0.05, 0.3 + i * 0.04); k.drum('odaiko', t + 0.62, 0.9); },
  thunder(k, t) {
    k.sweep(t, { f0: 1200, f1: 120, dur: 2.2, peak: 0.2, q: 0.6, a: 0.02, type: 'lowpass', rate: 0.4 });
    k.drum('odaiko', t + 0.05, 0.7);
  },
  splash(k, t) { k.sweep(t, { f0: 3000, f1: 700, dur: 0.6, peak: 0.12, q: 0.6, a: 0.01, rate: 0.8 }); k.tok(t, 400, 260, 0.15, 0.1, 700, 3); },
  firework(k, t) {
    k.sweep(t, { f0: 600, f1: 3500, dur: 0.6, peak: 0.05, q: 4, a: 0.3 });
    k.drum('kodaiko', t + 0.65, 0.8);
    k.sweep(t + 0.66, { f0: 6000, f1: 2500, dur: 0.9, peak: 0.08, type: 'highpass', q: 0.6 });
  },
};

export const SFX_NAMES = ['click', 'hover', 'open', 'close', 'select', 'place', 'note', 'erase', 'undo', 'wrong', 'hint', 'unit', 'solved',
  'levelWin', 'levelLose', 'heart', 'bossHit', 'bossAttack', 'gong', 'start', 'tick', 'star', 'petal'];
export const SFX_EXTRA = Object.keys(SFX).filter((n) => !SFX_NAMES.includes(n));

/** Approximate tail length of each effect (s), for disconnecting the per-shot bus. */
export function sfxLife(name) {
  return { levelWin: 6, solved: 6, gong: 7, levelLose: 4, hint: 6, bell: 8, kane: 8, bowl: 7, thunder: 3, wave: 5, start: 3, chime: 4, bossAttack: 3 }[name] || 2.2;
}

/** Play an effect. Returns false for unknown names. */
export function playSfx(ctx, out, t, name, pitch, track) {
  const fx = SFX[name];
  if (!fx) return false;
  fx(kit(ctx, out, track, pitch), t);
  return true;
}

export { makeRng };
