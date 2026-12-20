// SuperSudoku – procedural instruments (Web Audio). No samples: plucked
// strings are Karplus-Strong waveforms computed once per pitch into small
// cached AudioBuffers; winds, pads, bells and drums are oscillator/noise graphs.
//
// Every voice is a short-lived node graph that disconnects itself once its
// sources have ended, so the node count stays flat however long music plays.
// `Tracker` counts live voices (used for the polyphony limit and stats).

import { midiToFreq, makeRng, SCALES } from './audio-theory.js';

/* ================================================================ caches */

const noiseCache = new WeakMap();
export function noiseBuffer(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    const len = Math.floor(ctx.sampleRate * 2);
    b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < len; i++) { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
    noiseCache.set(ctx, b);
  }
  return b;
}

const waveCache = new WeakMap();
function periodic(ctx, kind) {
  let m = waveCache.get(ctx);
  if (!m) { m = {}; waveCache.set(ctx, m); }
  if (m[kind]) return m[kind];
  const N = 48;
  const re = new Float32Array(N), im = new Float32Array(N);
  if (kind === 'pulse25' || kind === 'pulse12') {
    const duty = kind === 'pulse12' ? 0.125 : 0.25;
    for (let n = 1; n < N; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  } else if (kind === 'reedy') { // odd-heavy, like a double reed / hichiriki
    for (let n = 1; n < N; n++) im[n] = (n % 2 ? 1 : 0.35) / Math.pow(n, 1.1);
  } else if (kind === 'breath') { // flute body: strong fundamental, few soft harmonics
    im[1] = 1; im[2] = 0.18; im[3] = 0.09; im[4] = 0.03; im[5] = 0.02;
  }
  m[kind] = ctx.createPeriodicWave(re, im);
  return m[kind];
}

/* ---------------------------------------------------------------- Karplus-Strong */

// Plucked-string models. t60: decay time (s) at 220 Hz; bright: excitation
// brightness 0..1; damp: loop low-pass mix (0.5 = classic average, higher =
// brighter/longer); pos: pluck position (comb), buzz: sawari / skin buzz;
// body: membrane thump (shamisen/sanshin skin) in Hz; click: pick noise.
const KS = {
  koto:     { dur: 2.2, t60: 2.6, bright: 0.75, damp: 0.5, pos: 0.18, buzz: 0.06, body: 0, click: 0.25 },
  kotolow:  { dur: 2.6, t60: 3.4, bright: 0.45, damp: 0.5, pos: 0.22, buzz: 0.02, body: 0, click: 0.1 },
  shamisen: { dur: 1.2, t60: 1.2, bright: 0.95, damp: 0.56, pos: 0.1, buzz: 0.42, body: 190, click: 0.55 },
  sanshin:  { dur: 1.6, t60: 1.4, bright: 0.7, damp: 0.52, pos: 0.15, buzz: 0.14, body: 160, click: 0.3 },
  upright:  { dur: 1.6, t60: 1.5, bright: 0.25, damp: 0.5, pos: 0.25, buzz: 0, body: 0, click: 0.05 },
  guitar:   { dur: 1.2, t60: 1.0, bright: 0.65, damp: 0.5, pos: 0.2, buzz: 0, body: 0, click: 0.12 },
};

const ksCaches = new WeakMap();
const KS_CACHE_MAX = 64;
const KS_MAX_RATE = 32000; // strings are rendered at <= 32 kHz (resampled on playback) to save memory

/** Compute (or fetch) the Karplus-Strong waveform for one pitch. Returns { buffer, rate }. */
export function ksBuffer(ctx, kind, midi) {
  let cache = ksCaches.get(ctx);
  if (!cache) { cache = new Map(); ksCaches.set(ctx, cache); }
  const key = kind + ':' + midi;
  let hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; } // LRU touch
  const K = KS[kind] || KS.koto;
  const sr = Math.min(ctx.sampleRate, KS_MAX_RATE), f = midiToFreq(midi);
  const P = Math.max(4, Math.round(sr / f));
  const rate = (f * P) / sr; // playbackRate that corrects the integer period
  const len = Math.floor(K.dur * sr);
  const y = new Float32Array(len);
  // excitation: seeded noise, one-pole low-passed for brightness, comb for pluck position
  let s = (midi * 7919 + kind.length * 104729) >>> 0;
  const ex = new Float32Array(P);
  let lp = 0;
  const a = 0.08 + 0.9 * K.bright;
  for (let i = 0; i < P; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const w = s / 2147483648 - 1;
    lp += (w - lp) * a;
    ex[i] = lp;
  }
  const pp = Math.max(1, Math.floor(K.pos * P));
  for (let i = P - 1; i >= pp; i--) ex[i] -= ex[i - pp];
  const t60 = K.t60 * Math.pow(220 / f, 0.35);
  const g = Math.pow(10, -3 / Math.max(1, t60 * f));
  const d = K.damp;
  for (let n = 0; n < len; n++) {
    const a1 = n >= P ? y[n - P] : 0, a2 = n >= P + 1 ? y[n - P - 1] : 0;
    y[n] = (n < P ? ex[n] : 0) + g * (d * a1 + (1 - d) * a2);
  }
  // normalise
  let peak = 1e-6;
  for (let n = 0; n < len; n++) { const v = Math.abs(y[n]); if (v > peak) peak = v; }
  const norm = 0.85 / peak;
  const buzz = K.buzz, sk = 3.2, tk = Math.tanh(sk);
  const bodyW = K.body ? 2 * Math.PI * K.body / sr : 0, bodyDecay = 1 / (0.045 * sr);
  const clickLen = Math.floor(0.004 * sr);
  for (let n = 0; n < len; n++) {
    let v = y[n] * norm;
    if (buzz) v = v * (1 - buzz) + buzz * (Math.tanh(sk * v + 0.25) - Math.tanh(0.25)) / tk; // sawari: asymmetric buzz
    if (bodyW) v += 0.45 * Math.exp(-n * bodyDecay) * Math.sin(bodyW * n * (1 - n / (sr * 0.6))); // skin thump
    if (n < clickLen) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; v += K.click * (s / 2147483648 - 1) * (1 - n / clickLen); }
    y[n] = v;
  }
  const fade = Math.floor(0.05 * sr);
  for (let i = 0; i < fade; i++) y[len - 1 - i] *= i / fade;
  const buffer = ctx.createBuffer(1, len, sr);
  if (buffer.copyToChannel) buffer.copyToChannel(y, 0); else buffer.getChannelData(0).set(y);
  hit = { buffer, rate };
  cache.set(key, hit);
  if (cache.size > KS_CACHE_MAX) cache.delete(cache.keys().next().value);
  return hit;
}

/* ================================================================ voice */

export class Tracker {
  constructor() { this.active = 0; this.total = 0; }
}

export class Voice {
  constructor(ctx, track) { this.ctx = ctx; this.track = track; this.nodes = []; this.srcs = []; }
  osc(type, f, t) {
    const o = this.ctx.createOscillator();
    if (type === 'pulse25' || type === 'pulse12' || type === 'reedy' || type === 'breath') o.setPeriodicWave(periodic(this.ctx, type));
    else o.type = type;
    o.frequency.setValueAtTime(Math.max(1, Math.min(f, 20000)), t);
    o.start(t);
    this.nodes.push(o); this.srcs.push(o);
    return o;
  }
  noise(t, rate = 1, offset) {
    const s = this.ctx.createBufferSource();
    s.buffer = noiseBuffer(this.ctx);
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(t, offset != null ? offset : Math.random() * 1.5);
    this.nodes.push(s); this.srcs.push(s);
    return s;
  }
  buf(buffer, t, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer; s.playbackRate.setValueAtTime(rate, t);
    s.start(t);
    this.nodes.push(s); this.srcs.push(s);
    return s;
  }
  gain(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; this.nodes.push(g); return g; }
  filt(type, f, q = 0.7) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = Math.max(20, Math.min(f, this.ctx.sampleRate * 0.45));
    b.Q.value = q;
    this.nodes.push(b);
    return b;
  }
  pan(p) { const n = this.ctx.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p)); this.nodes.push(n); return n; }
  end(stopAt) {
    if (!this.srcs.length) return;
    const tr = this.track;
    if (tr) { tr.active++; tr.total++; }
    for (const s of this.srcs) { try { s.stop(stopAt); } catch (e) { /* already stopped */ } }
    const nodes = this.nodes;
    let left = this.srcs.length;
    const done = () => {
      if (--left > 0) return;
      for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
      if (tr) tr.active--;
    };
    for (const s of this.srcs) s.onended = done;
  }
}

/** Attack / decay-to-sustain / release on a gain param. Returns the time the voice may stop. */
export function adsr(p, t, a, peak, d, s, tEnd, r) {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  if (d > 0) p.setTargetAtTime(peak * s, t + a, d / 4);
  const rel = Math.max(tEnd, t + a + 0.005);
  p.setTargetAtTime(0, rel, Math.max(0.005, r / 4));
  return rel + r * 1.4 + 0.02;
}

/* ================================================================ instruments */

// ks: Karplus-Strong string (kind, low-pass multiplier, release). Others: additive/subtractive spec:
//   osc: [[type, ratio, detuneCents, gain]], amp {a,d,s,r}, filter {f|kf, q, env, ed, type},
//   vib {rate, depth (cents), delay}, noise {gain, kf|f, q, d, sus} (breath), fm {ratio, index, decay, sus},
//   trem (Hz), formants [[f, q, g]], ring (ignore note length; decay naturally), slide (semitones from below at attack), oct.
export const INSTR = {
  koto: { ks: 'koto', lp: 9, rel: 0.5, gain: 0.95, minRing: 1.2 },
  kotobass: { ks: 'kotolow', lp: 6, rel: 1.2, gain: 0.9, minRing: 2 },
  shamisen: { ks: 'shamisen', lp: 14, rel: 0.12, gain: 0.65, minRing: 0.25 },
  sanshin: { ks: 'sanshin', lp: 10, rel: 0.2, gain: 0.7, minRing: 0.4 },
  upright: { ks: 'upright', lp: 5, rel: 0.12, gain: 1.2, minRing: 0 },
  guitar: { ks: 'guitar', lp: 8, rel: 0.08, gain: 0.6, minRing: 0 },
  shakuhachi: {
    osc: [['breath', 1, 0, 1], ['triangle', 1, 3, 0.12]], amp: { a: 0.09, d: 0.4, s: 0.8, r: 0.22 },
    filter: { kf: 5, q: 0.6 }, vib: { rate: 4.6, depth: 22, delay: 0.45 },
    noise: { gain: 0.32, kf: 1.6, q: 1.4, d: 0.18, sus: 0.22 }, slide: -0.7, gain: 0.16,
  },
  fue: {
    osc: [['breath', 1, 0, 1], ['sine', 2, 0, 0.14]], amp: { a: 0.04, d: 0.2, s: 0.85, r: 0.12 },
    vib: { rate: 6.2, depth: 16, delay: 0.25 }, noise: { gain: 0.18, kf: 2, q: 2.5, d: 0.08, sus: 0.08 }, slide: -0.5, oct: 12, gain: 0.13,
  },
  softflute: {
    osc: [['breath', 1, 0, 1]], amp: { a: 0.07, d: 0.3, s: 0.8, r: 0.2 }, vib: { rate: 5, depth: 10, delay: 0.3 },
    noise: { gain: 0.14, kf: 2, q: 2, d: 0.1, sus: 0.06 }, gain: 0.15,
  },
  musicbox: { osc: [['sine', 1, 0, 1], ['sine', 3, 0, 0.16], ['sine', 5.95, 0, 0.07], ['sine', 9.2, 0, 0.025]], amp: { a: 0.001, d: 1.5, s: 0, r: 1 }, ring: true, oct: 12, gain: 0.3 },
  vibes: { osc: [['sine', 1, 0, 1], ['sine', 4, 0, 0.2], ['sine', 10, 0, 0.03]], amp: { a: 0.002, d: 2.4, s: 0, r: 0.5 }, trem: 5.2, gain: 0.24 },
  epiano: { osc: [['sine', 1, 0, 1], ['sine', 1, 4, 0.45]], fm: { ratio: 1, index: 1.3, decay: 0.55, sus: 0.08 }, filter: { f: 3400, q: 0.4 }, amp: { a: 0.006, d: 2.2, s: 0.05, r: 0.3 }, trem: 4.5, gain: 0.22 },
  citylead: {
    osc: [['sawtooth', 1, -6, 1], ['sawtooth', 1, 6, 0.8], ['square', 0.5, 0, 0.25]], filter: { kf: 3.2, q: 1.6, env: 2.2, ed: 0.2 },
    amp: { a: 0.02, d: 0.3, s: 0.75, r: 0.15 }, vib: { rate: 5.4, depth: 12, delay: 0.3 }, gain: 0.16,
  },
  chip: { osc: [['pulse25', 1, 0, 1]], amp: { a: 0.003, d: 0.12, s: 0.7, r: 0.04 }, vib: { rate: 6, depth: 22, delay: 0.22 }, gain: 0.18 },
  chip12: { osc: [['pulse12', 1, 0, 1]], amp: { a: 0.002, d: 0.1, s: 0.5, r: 0.03 }, oct: 12, gain: 0.2 },
  chipbass: { osc: [['triangle', 1, 0, 1]], amp: { a: 0.003, d: 0.1, s: 0.9, r: 0.03 }, gain: 0.2 },
  synthbass: { osc: [['sawtooth', 1, 0, 1], ['sine', 1, 0, 0.9]], filter: { kf: 2.4, q: 5, env: 4, ed: 0.09 }, amp: { a: 0.004, d: 0.25, s: 0.6, r: 0.06 }, gain: 0.13 },
  softbass: { osc: [['sine', 1, 0, 1], ['triangle', 1, 0, 0.35]], amp: { a: 0.02, d: 0.8, s: 0.5, r: 0.3 }, gain: 0.18 },
  lowstrings: { osc: [['sawtooth', 1, -7, 1], ['sawtooth', 1, 7, 1]], filter: { f: 650, q: 0.8 }, amp: { a: 0.08, d: 0.4, s: 0.85, r: 0.3 }, gain: 0.16 },
  strings: { osc: [['sawtooth', 1, -9, 1], ['sawtooth', 1, 9, 1]], filter: { f: 1800, q: 0.6 }, amp: { a: 0.4, d: 0.5, s: 0.9, r: 0.7 }, vib: { rate: 5, depth: 6, delay: 0.4 }, gain: 0.09 },
  warmpad: { osc: [['triangle', 1, -7, 1], ['sawtooth', 1, 7, 0.25]], filter: { f: 1100, q: 0.4 }, amp: { a: 0.7, d: 0.6, s: 0.9, r: 1.1 }, gain: 0.11 },
  airpad: { osc: [['sine', 1, -5, 1], ['triangle', 1, 5, 0.5], ['sine', 2, 0, 0.12]], amp: { a: 1.1, d: 0.8, s: 0.85, r: 1.6 }, noise: { gain: 0.05, kf: 3, q: 0.8, d: 1, sus: 0.9 }, gain: 0.1 },
  darkpad: { osc: [['sawtooth', 1, -10, 1], ['sawtooth', 0.5, 10, 0.6]], filter: { f: 680, q: 1.4 }, amp: { a: 0.5, d: 0.6, s: 0.9, r: 0.8 }, gain: 0.11 },
  choir: { osc: [['sawtooth', 1, -11, 1], ['sawtooth', 1, 11, 1]], formants: [[650, 6, 1], [1080, 7, 0.5], [2650, 8, 0.2]], amp: { a: 0.7, d: 0.5, s: 0.9, r: 1.0 }, vib: { rate: 4.8, depth: 8, delay: 0.3 }, gain: 0.3 },
  bell: { osc: [['sine', 1, 0, 1], ['sine', 2.0, 0, 0.45], ['sine', 2.76, 0, 0.3], ['sine', 5.4, 0, 0.12], ['sine', 8.9, 0, 0.05]], amp: { a: 0.002, d: 2.4, s: 0, r: 1 }, ring: true, gain: 0.22 },
  chimebar: { osc: [['sine', 1, 0, 1], ['sine', 2.76, 0, 0.25], ['sine', 5.4, 0, 0.08]], amp: { a: 0.002, d: 1.6, s: 0, r: 0.8 }, ring: true, gain: 0.22 },
  mallet: { osc: [['sine', 1, 0, 1], ['sine', 4, 0, 0.15]], amp: { a: 0.002, d: 0.6, s: 0, r: 0.1 }, ring: true, noise: { gain: 0.1, kf: 4, q: 2, d: 0.015 }, gain: 0.45 },
};

/** Play a Karplus-Strong note. opts: bend (semitones, oshide), slide (semitones from below at attack). */
function playPluck(ctx, out, t, midi, dur, vel, spec, track, opts) {
  const m = Math.round(midi);
  const { buffer, rate } = ksBuffer(ctx, spec.ks, m);
  const v = new Voice(ctx, track);
  const src = v.buf(buffer, t, rate);
  const pr = src.playbackRate;
  const fine = Math.pow(2, (midi - m) / 12);
  if (opts && opts.slide) {
    pr.setValueAtTime(rate * fine * Math.pow(2, opts.slide / 12), t);
    pr.exponentialRampToValueAtTime(rate * fine, t + 0.09);
  } else if (fine !== 1) pr.setValueAtTime(rate * fine, t);
  if (opts && opts.bend) {
    const b0 = t + Math.min(0.6, dur * 0.35);
    pr.setValueAtTime(rate * fine, b0);
    pr.linearRampToValueAtTime(rate * fine * Math.pow(2, opts.bend / 12), b0 + 0.16);
  }
  const lp = v.filt('lowpass', Math.min(ctx.sampleRate * 0.45, midiToFreq(midi) * spec.lp * (0.55 + 0.6 * vel)), 0.5);
  const g = v.gain(0);
  const peak = vel * spec.gain;
  g.gain.setValueAtTime(peak, t);
  const ring = Math.max(dur, spec.minRing || 0);
  const tEnd = Math.min(t + buffer.duration / rate, t + ring);
  g.gain.setTargetAtTime(0, tEnd, spec.rel / 4);
  src.connect(lp); lp.connect(g); g.connect(out);
  v.end(Math.min(t + buffer.duration / Math.max(0.25, rate), tEnd + spec.rel * 1.5 + 0.02));
}

/** Play one note on any instrument. */
export function playTone(ctx, out, t, midi, dur, vel, spec, track, opts) {
  if (typeof spec === 'string') spec = INSTR[spec] || INSTR.koto;
  if (spec.ks) { playPluck(ctx, out, t, midi + (spec.oct || 0), dur, vel, spec, track, opts); return; }
  const f = midiToFreq(midi + (spec.oct || 0));
  const nyq = ctx.sampleRate * 0.45;
  const v = new Voice(ctx, track);
  const amp = v.gain(0);
  amp.connect(out);
  let head = amp;
  if (spec.trem) {
    const tg = v.gain(1); tg.connect(amp); head = tg;
    const lfo = v.osc('sine', spec.trem, t); const lg = v.gain(0.16); lfo.connect(lg); lg.connect(tg.gain);
  }
  if (spec.formants) {
    const sum = v.gain(1); sum.connect(head);
    const fin = v.gain(1);
    for (const [ff, q, g] of spec.formants) { const b = v.filt('bandpass', ff, q); const bg = v.gain(g); fin.connect(b); b.connect(bg); bg.connect(sum); }
    head = fin;
  }
  if (spec.filter) {
    const F = spec.filter;
    const base = Math.min(nyq, F.f || f * F.kf);
    const fl = v.filt(F.type || 'lowpass', base, F.q || 0.7);
    if (F.env) {
      fl.frequency.setValueAtTime(Math.min(nyq, base * (1 + F.env * vel)), t);
      fl.frequency.setTargetAtTime(base, t, (F.ed || 0.1) / 3);
    }
    fl.connect(head); head = fl;
  }
  const A = spec.amp;
  const peak = vel * (spec.gain || 0.4);
  const tEnd = spec.ring ? t + A.a + A.d : t + dur;
  const stop = adsr(amp.gain, t, A.a, peak, A.d, A.s, tEnd, A.r);
  let vg = null;
  if (spec.vib && dur > spec.vib.delay * 0.8) {
    const lfo = v.osc('sine', spec.vib.rate, t);
    vg = v.gain(0);
    lfo.connect(vg);
    vg.gain.setValueAtTime(0, t + spec.vib.delay * 0.5);
    vg.gain.linearRampToValueAtTime(spec.vib.depth * (dur > 1.2 ? 1.4 : 1), t + spec.vib.delay + 0.35); // nayashi: vibrato grows
  }
  let fmg = null;
  if (spec.fm) {
    const m = v.osc('sine', f * spec.fm.ratio, t);
    fmg = v.gain(0); m.connect(fmg);
    fmg.gain.setValueAtTime(f * spec.fm.index * Math.min(1.2, 0.5 + vel), t);
    fmg.gain.setTargetAtTime(f * (spec.fm.sus || 0), t, spec.fm.decay / 3);
  }
  const slide = opts && opts.slide != null ? opts.slide : spec.slide || 0;
  for (const [type, ratio = 1, det = 0, g = 1] of spec.osc) {
    const fr = f * ratio;
    if (fr > nyq) continue;
    const o = v.osc(type, fr, t);
    if (det) o.detune.setValueAtTime(det, t);
    if (slide) { o.detune.setValueAtTime(det + slide * 100, t); o.detune.linearRampToValueAtTime(det, t + Math.min(0.14, dur * 0.4)); }
    if (opts && opts.bend) { const b0 = t + Math.min(0.6, dur * 0.4); o.detune.setValueAtTime(det, b0); o.detune.linearRampToValueAtTime(det + opts.bend * 100, b0 + 0.18); }
    if (vg) vg.connect(o.detune);
    if (fmg) fmg.connect(o.frequency);
    if (g !== 1) { const og = v.gain(g); o.connect(og); og.connect(head); } else o.connect(head);
  }
  if (spec.noise) {
    const N = spec.noise;
    const n = v.noise(t);
    const bp = v.filt('bandpass', Math.min(nyq, N.f || f * N.kf), N.q || 1);
    const ng = v.gain(0);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(N.gain * 2, t + 0.012);
    ng.gain.setTargetAtTime(N.gain * 2 * (N.sus || 0), t + 0.012, N.d / 3);
    n.connect(bp); bp.connect(ng); ng.connect(head);
  }
  v.end(stop);
}

/* ================================================================ drums */

function noiseHit(v, out, t, { type = 'highpass', f = 5000, q = 0.7, peak = 0.5, a = 0.001, d = 0.1, f2, sweep, rate = 1 }) {
  const n = v.noise(t, rate);
  const fl = v.filt(type, f, q);
  if (sweep) fl.frequency.exponentialRampToValueAtTime(Math.max(30, Math.min(sweep, v.ctx.sampleRate * 0.45)), t + a + d);
  const g = v.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + a, d / 4);
  n.connect(fl);
  if (f2) { const f2n = v.filt(f2.type, f2.f, f2.q || 0.7); fl.connect(f2n); f2n.connect(g); } else fl.connect(g);
  g.connect(out);
  return t + a + d * 1.4;
}

function toneHit(v, out, t, { type = 'sine', f0, f1, pt = 0.1, peak = 0.8, a = 0.001, d = 0.3 }) {
  const o = v.osc(type, f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + pt);
  const g = v.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + a, d / 4);
  o.connect(g); g.connect(out);
  return t + a + d * 1.4;
}

const mx = (...a) => Math.max(...a);

export const DRUMS = {
  // --- Japanese percussion
  odaiko: (v, o, t, x) => mx(toneHit(v, o, t, { f0: 70, f1: 41, pt: 0.28, peak: x * 0.95, a: 0.003, d: 1.3 }),
    toneHit(v, o, t, { f0: 128, f1: 74, pt: 0.12, peak: x * 0.3, d: 0.35 }),
    noiseHit(v, o, t, { type: 'lowpass', f: 380, q: 0.9, peak: x * 0.45, a: 0.002, d: 0.22 }),
    noiseHit(v, o, t, { type: 'bandpass', f: 1300, q: 1.2, peak: x * 0.08, d: 0.03 })),
  kodaiko: (v, o, t, x) => mx(toneHit(v, o, t, { f0: 150, f1: 92, pt: 0.13, peak: x * 0.75, a: 0.002, d: 0.55 }),
    noiseHit(v, o, t, { type: 'lowpass', f: 700, peak: x * 0.3, d: 0.08 }),
    noiseHit(v, o, t, { type: 'bandpass', f: 2000, q: 1.5, peak: x * 0.08, d: 0.02 })),
  shime: (v, o, t, x) => mx(toneHit(v, o, t, { f0: 460, f1: 360, pt: 0.05, peak: x * 0.35, d: 0.11 }),
    noiseHit(v, o, t, { type: 'bandpass', f: 2600, q: 1.6, peak: x * 0.32, d: 0.05 })),
  kane: (v, o, t, x) => { // atarigane / chappa: small hand gong, bright and short
    let e = 0;
    for (const [f, g] of [[1180, 1], [1735, 0.7], [2630, 0.5], [3410, 0.3]]) e = mx(e, toneHit(v, o, t, { type: 'square', f0: f, peak: x * 0.03 * g, d: 0.32 }));
    return mx(e, noiseHit(v, o, t, { type: 'bandpass', f: 5200, q: 2, peak: x * 0.16, d: 0.22 }));
  },
  mokugyo: (v, o, t, x) => mx(toneHit(v, o, t, { f0: 560, f1: 500, pt: 0.04, peak: x * 0.45, d: 0.12 }),
    noiseHit(v, o, t, { type: 'bandpass', f: 1050, q: 7, peak: x * 0.4, d: 0.06 })),
  hyoshigi: (v, o, t, x) => mx(toneHit(v, o, t, { f0: 2100, peak: x * 0.28, d: 0.04 }), noiseHit(v, o, t, { type: 'bandpass', f: 3200, q: 5, peak: x * 0.4, d: 0.03 })),
  suzu: (v, o, t, x) => { // shrine bell cluster
    let e = noiseHit(v, o, t, { f: 7000, peak: x * 0.1, a: 0.005, d: 0.3 });
    const r = makeRng(Math.floor(t * 1000));
    for (let i = 0; i < 5; i++) e = mx(e, toneHit(v, o, t + i * 0.025 + r() * 0.02, { f0: 3400 + r() * 2400, peak: x * 0.05, d: 0.35 }));
    return e;
  },
  clock: (v, o, t, x) => mx(toneHit(v, o, t, { f0: 2600, peak: x * 0.12, d: 0.02 }), noiseHit(v, o, t, { type: 'bandpass', f: 4200, q: 6, peak: x * 0.18, d: 0.02 })),
  // --- chiptune
  chipkick: (v, o, t, x) => toneHit(v, o, t, { type: 'square', f0: 220, f1: 45, pt: 0.07, peak: x * 0.3, d: 0.14 }),
  chipsnare: (v, o, t, x) => mx(noiseHit(v, o, t, { type: 'bandpass', f: 3000, q: 0.6, peak: x * 0.45, d: 0.12 }),
    toneHit(v, o, t, { type: 'square', f0: 240, f1: 120, pt: 0.04, peak: x * 0.12, d: 0.05 })),
  chiphat: (v, o, t, x) => noiseHit(v, o, t, { f: 6500, peak: x * 0.2, d: 0.03, rate: 0.7 }),
  chiptom: (v, o, t, x) => toneHit(v, o, t, { type: 'triangle', f0: 330, f1: 110, pt: 0.1, peak: x * 0.45, d: 0.14 }),
  // --- city-pop kit
  kick: (v, o, t, x) => mx(toneHit(v, o, t, { f0: 140, f1: 46, pt: 0.1, peak: x, d: 0.36 }), noiseHit(v, o, t, { f: 2500, peak: x * 0.1, d: 0.012 })),
  snare: (v, o, t, x) => mx(noiseHit(v, o, t, { type: 'highpass', f: 1400, peak: x * 0.5, d: 0.17, f2: { type: 'peaking', f: 3800, q: 1 } }),
    toneHit(v, o, t, { type: 'triangle', f0: 210, f1: 170, pt: 0.05, peak: x * 0.45, d: 0.09 })),
  clap: (v, o, t, x) => mx(noiseHit(v, o, t, { type: 'bandpass', f: 1600, q: 1.2, peak: x * 0.35, d: 0.03 }),
    noiseHit(v, o, t + 0.012, { type: 'bandpass', f: 1500, q: 1.2, peak: x * 0.35, d: 0.03 }),
    noiseHit(v, o, t + 0.025, { type: 'bandpass', f: 1400, q: 1, peak: x * 0.4, d: 0.16 })),
  hat: (v, o, t, x) => noiseHit(v, o, t, { f: 8000, peak: x * 0.22, d: 0.04 }),
  ohat: (v, o, t, x) => noiseHit(v, o, t, { f: 7200, peak: x * 0.2, d: 0.35 }),
  shaker: (v, o, t, x) => noiseHit(v, o, t, { f: 5600, peak: x * 0.14, a: 0.012, d: 0.05 }),
  tomhi: (v, o, t, x) => toneHit(v, o, t, { f0: 240, f1: 170, pt: 0.15, peak: x * 0.55, d: 0.25 }),
  tommid: (v, o, t, x) => toneHit(v, o, t, { f0: 170, f1: 120, pt: 0.15, peak: x * 0.55, d: 0.3 }),
  tomlo: (v, o, t, x) => toneHit(v, o, t, { f0: 120, f1: 80, pt: 0.18, peak: x * 0.6, d: 0.35 }),
  // --- jazz brushes
  ride: (v, o, t, x) => mx(noiseHit(v, o, t, { type: 'bandpass', f: 6500, q: 2.5, peak: x * 0.16, d: 0.7 }), toneHit(v, o, t, { f0: 3900, peak: x * 0.03, d: 0.9 })),
  hatfoot: (v, o, t, x) => noiseHit(v, o, t, { type: 'bandpass', f: 3000, q: 1.2, peak: x * 0.2, d: 0.05 }),
  brush: (v, o, t, x) => noiseHit(v, o, t, { type: 'bandpass', f: 3800, q: 0.6, peak: x * 0.16, a: 0.025, d: 0.12 }),
  brushsweep: (v, o, t, x) => noiseHit(v, o, t, { type: 'bandpass', f: 2500, q: 0.8, peak: x * 0.14, a: 0.25, d: 0.3, sweep: 4500 }),
  rim: (v, o, t, x) => mx(toneHit(v, o, t, { type: 'triangle', f0: 1750, peak: x * 0.25, d: 0.03 }), noiseHit(v, o, t, { type: 'bandpass', f: 2600, q: 3, peak: x * 0.2, d: 0.025 })),
};

// loudness trims so that a kit sits together (measured RMS of 8 hits)
const DRUM_TRIM = { odaiko: 0.38, kodaiko: 0.55, kick: 0.55, tomhi: 0.7, tommid: 0.65, tomlo: 0.6, snare: 0.85, mokugyo: 0.8, chiphat: 1.2 };

export function playDrum(ctx, out, t, name, vel, track) {
  const fn = DRUMS[name];
  if (!fn) return false;
  const v = new Voice(ctx, track);
  const stop = fn(v, out, t, Math.min(1.2, vel) * (DRUM_TRIM[name] || 1));
  v.end(stop);
  return true;
}

/* ================================================================ accents (bells, nature) */

/** Struck metal: list of [ratio, gain, decay, detuneHz] partials with optional beating pairs. */
function metal(v, out, t, f, partials, peak, attack = 0.002) {
  let end = t;
  for (const [ratio, g, d, beat] of partials) {
    const fr = f * ratio;
    if (fr > v.ctx.sampleRate * 0.45) continue;
    const gg = v.gain(0);
    gg.gain.setValueAtTime(0, t);
    gg.gain.linearRampToValueAtTime(peak * g, t + attack);
    gg.gain.setTargetAtTime(0, t + attack, d / 4.5);
    gg.connect(out);
    const o = v.osc('sine', fr, t); o.connect(gg);
    if (beat) { const o2 = v.osc('sine', fr + beat, t); o2.connect(gg); }
    end = Math.max(end, t + attack + d * 1.3);
  }
  return end;
}

export const ACCENTS = {
  // bonshō temple bell: deep hum, strike tone and slowly beating partials
  kane(v, out, t, vel) {
    const f = 196;
    const e = metal(v, out, t, f, [[0.5, 0.55, 7, 0.35], [1, 0.5, 5, 0.6], [1.19, 0.32, 4, 0.8], [1.5, 0.22, 3.2, 0], [2.0, 0.2, 3, 1.1], [2.53, 0.14, 2.2, 0], [3.01, 0.1, 1.6, 0], [4.1, 0.06, 1.1, 0]], vel * 0.13, 0.004);
    noiseHit(v, out, t, { type: 'bandpass', f: 900, q: 2, peak: vel * 0.08, d: 0.06 });
    return e;
  },
  // singing bowl: soft mallet, long shimmering beats
  bowl(v, out, t, vel) {
    return metal(v, out, t, 392, [[1, 0.6, 6, 0.9], [2.71, 0.3, 4.5, 1.3], [5.15, 0.12, 3, 2.1]], vel * 0.12, 0.03);
  },
  // furin / wind chimes: a few glassy notes from the pentatonic, scattered
  chime(v, out, t, vel, seed = 1) {
    const r = makeRng(seed >>> 0);
    const sc = SCALES.yo;
    let end = t;
    const n = r.int(3, 6);
    let tt = t;
    for (let i = 0; i < n; i++) {
      const m = 84 + sc[r.int(0, 4)] + (r.chance(0.3) ? 12 : 0);
      const f = midiToFreq(m);
      const p = v.pan(r.range(-0.6, 0.6)); p.connect(out);
      end = Math.max(end, metal(v, p, tt, f, [[1, 1, 1.6, 0], [2.76, 0.3, 0.8, 0], [5.4, 0.1, 0.4, 0]], vel * r.range(0.03, 0.06)));
      tt += r.range(0.08, 0.45);
    }
    return end;
  },
  // shishi-odoshi: the bamboo water-scare in the garden, hollow "tok"
  shishi(v, out, t, vel) {
    const e = mx(toneHit(v, out, t, { f0: 760, f1: 520, pt: 0.05, peak: vel * 0.35, d: 0.16 }),
      noiseHit(v, out, t, { type: 'bandpass', f: 1400, q: 9, peak: vel * 0.35, d: 0.08 }),
      toneHit(v, out, t + 0.16, { f0: 700, f1: 520, pt: 0.04, peak: vel * 0.08, d: 0.1 }));
    // trickle of water afterwards
    return mx(e, noiseHit(v, out, t + 0.05, { type: 'bandpass', f: 2400, q: 3, peak: vel * 0.04, a: 0.2, d: 0.9 }));
  },
  // ocean wave: slow low-passed noise swell
  wave(v, out, t, vel) {
    const n = v.noise(t, 0.6);
    const fl = v.filt('lowpass', 500, 0.5);
    fl.frequency.setValueAtTime(400, t); fl.frequency.linearRampToValueAtTime(1500, t + 1.4); fl.frequency.linearRampToValueAtTime(350, t + 3.8);
    const g = v.gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.12, t + 1.4); g.gain.linearRampToValueAtTime(0, t + 3.9);
    n.connect(fl); fl.connect(g); g.connect(out);
    return t + 4;
  },
  // game-centre coin chime
  coin(v, out, t, vel) {
    const o = v.osc('pulse25', midiToFreq(83), t);
    o.frequency.setValueAtTime(midiToFreq(88), t + 0.07);
    const g = v.gain(0); g.gain.setValueAtTime(vel * 0.07, t); g.gain.setValueAtTime(vel * 0.07, t + 0.07); g.gain.setTargetAtTime(0, t + 0.08, 0.08);
    o.connect(g); g.connect(out);
    return t + 0.5;
  },
};

export function playAccent(ctx, out, t, name, vel, track, seed) {
  const fn = ACCENTS[name];
  if (!fn) return playDrum(ctx, out, t, name, vel, track);
  const v = new Voice(ctx, track);
  const stop = fn(v, out, t, Math.min(1.2, vel), seed);
  v.end(stop);
  return true;
}

export { noiseHit, toneHit, metal };
