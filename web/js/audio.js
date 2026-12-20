// SuperSudoku – audio engine: procedural Japanese-flavoured music and sound
// effects with the Web Audio API (no sample files).
//
//   import { Audio } from './audio.js';
//   const audio = new Audio();
//   audio.unlock();                                   // from a user gesture
//   audio.playMusic({ track: 'level', level: 12, scene: 'beach', seed: 0 });
//   audio.sfx('place', { pan: -0.3, pitch: 1.1 });
//
// Graph:
//   song players -> musicIn -> musicVol --------------------------\
//   (per-part sends) -> reverbIn -> convolver -> musicIn           >-> master -> compressor -> limiter -> trim -> out
//   sfx shots -> panner -> sfxVol (+ small reverb send) -----------/
//
// Music is composed on the fly by audio-theory.js (seeded, deterministic) and
// scheduled with a look-ahead timer; switching tracks cross-fades. Everything
// is a silent no-op before unlock() or when Web Audio is unavailable.

import { levelSong, trackSong, describe, swingTime, TRACK_IDS, SCENE_IDS, STYLE_IDS, sceneForLevel } from './audio-theory.js';
import { playTone, playDrum, playAccent, Tracker, INSTR } from './audio-synth.js';
import { playSfx, sfxLife, SFX_NAMES, SFX_EXTRA } from './audio-sfx.js';

export { TRACK_IDS, SCENE_IDS, STYLE_IDS, SFX_NAMES, SFX_EXTRA };

const LOOKAHEAD = 0.15;        // seconds of music scheduled ahead while visible
const LOOKAHEAD_HIDDEN = 1.6;  // background tabs throttle timers to ~1 Hz
const TICK_MS = 30;
const MAX_MUSIC_VOICES = 90;   // polyphony limit for music
const MAX_VOICES = 150;        // hard limit including sound effects
const clamp01 = (x) => Math.max(0, Math.min(1, +x || 0));
const AC = typeof globalThis !== 'undefined' ? (globalThis.AudioContext || globalThis.webkitAudioContext) : null;

/** Procedural stereo impulse response: decaying filtered noise with a few early reflections. */
function makeImpulse(ctx, seconds, decay, seed = 987654321) {
  const sr = ctx.sampleRate, len = Math.max(1, Math.floor(sr * seconds));
  const b = ctx.createBuffer(2, len, sr);
  let s = seed >>> 0;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const w = s / 2147483648 - 1;
      lp += (w - lp) * (0.25 + 0.6 * (1 - i / len)); // darker tail, like wood and paper rooms
      const env = Math.pow(1 - i / len, decay) * (i < sr * 0.01 ? i / (sr * 0.01) : 1);
      d[i] = lp * env * 0.55;
    }
    for (const [ms, g] of [[11, 0.5], [17, 0.35], [29, 0.3], [41, 0.2]]) { // early reflections
      const i = Math.floor(sr * (ms + c * 3) / 1000);
      if (i < len) d[i] += g * (c ? -1 : 1) * 0.6;
    }
  }
  return b;
}

/* ================================================================ song player */

const PARTS = ['lead', 'lead2', 'comp', 'pad', 'bass', 'drums', 'perc', 'bell'];
const REVERB_SEND = { lead: 0.6, lead2: 0.7, comp: 0.55, pad: 0.8, bass: 0.08, drums: 0.3, perc: 0.7, bell: 1 };
const PAN = { lead: 0.05, lead2: -0.3, comp: 0.28, pad: 0, bass: 0, drums: 0, perc: -0.2, bell: 0.15 };

class SongPlayer {
  constructor(eng, song, startAt, fadeIn) {
    this.eng = eng; this.song = song; this.ctx = eng.ctx;
    const ctx = this.ctx;
    this.out = ctx.createGain();
    const G = song.gain || 1; // per-style loudness trim (calm garden vs. thundering taiko)
    this.out.gain.setValueAtTime(fadeIn > 0.02 ? 0.0001 : G, startAt);
    if (fadeIn > 0.02) this.out.gain.exponentialRampToValueAtTime(G, startAt + fadeIn);
    this.out.connect(eng.musicIn);
    // reverb sends go through `send`, which fades together with `out`
    this.send = ctx.createGain();
    this.send.gain.setValueAtTime(fadeIn > 0.02 ? 0.0001 : 1, startAt);
    if (fadeIn > 0.02) this.send.gain.exponentialRampToValueAtTime(1, startAt + fadeIn);
    this.rev = ctx.createGain();
    this.rev.gain.value = song.reverb;
    this.send.connect(this.rev);
    this.rev.connect(eng.reverbIn);
    this.nodes = [this.out, this.send, this.rev];
    this.ch = {};
    for (const p of PARTS) {
      const g = ctx.createGain();
      g.gain.value = song.mix[p] != null ? song.mix[p] : 0.3;
      const pn = ctx.createStereoPanner(); pn.pan.value = PAN[p] || 0;
      g.connect(pn); pn.connect(this.out);
      if (REVERB_SEND[p] && song.reverb) { const sg = ctx.createGain(); sg.gain.value = REVERB_SEND[p]; g.connect(sg); sg.connect(this.send); this.nodes.push(sg); }
      this.nodes.push(g, pn);
      this.ch[p] = g;
    }
    // echo on the leads for the modern scenes (city-pop, chiptune, lounge)
    if (['beach', 'gameroom', 'lounge'].includes(song.style)) {
      const dl = ctx.createDelay(2); dl.delayTime.value = Math.min(1.9, (60 / song.tempo) * 0.75);
      const fb = ctx.createGain(); fb.gain.value = 0.28;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800;
      const wet = ctx.createGain(); wet.gain.value = 0.22;
      dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(this.out);
      this.ch.lead.connect(dl); this.ch.lead2.connect(dl);
      this.nodes.push(dl, fb, lp, wet);
    }
    this.spb = 60 / song.tempo;
    this.barLen = song.beats * this.spb;
    this.nextBar = startAt;
    this.barIdx = 0;
    this.queue = []; this.qi = 0;
    this.stopped = false;
    this.endBar = song.loop ? Infinity : song.introBars + (song.lengthBars || song.formBars);
  }

  loadBar() {
    const evs = this.song.bar(this.barIdx);
    const t0 = this.nextBar, spb = this.spb, sw = this.song.swing;
    for (const e of evs) e.time = t0 + swingTime(e.t, sw) * spb;
    evs.sort((a, b) => a.time - b.time);
    this.queue = evs; this.qi = 0;
    this.barIdx++;
    this.nextBar += this.barLen;
  }

  get finished() { return this.barIdx >= this.endBar && this.qi >= this.queue.length; }

  pump(until) {
    if (this.stopped) return;
    const now = this.ctx.currentTime;
    if (!this.eng.offline && this.nextBar < now - 1 && this.qi >= this.queue.length && this.song.loop) {
      // fell far behind (tab suspended): skip ahead in whole bars
      const skip = Math.ceil((now - this.nextBar) / this.barLen);
      this.nextBar += skip * this.barLen; this.barIdx += skip;
    }
    for (;;) {
      if (this.qi >= this.queue.length) {
        if (this.nextBar >= until || this.barIdx >= this.endBar) return;
        this.loadBar();
        continue;
      }
      const e = this.queue[this.qi];
      if (e.time >= until) return;
      this.qi++;
      if (!this.eng.offline && e.time < now - 0.04) continue; // stale
      this.play(e);
    }
  }

  play(e) {
    const ctx = this.ctx, tr = this.eng.track, s = this.song;
    // polyphony limit (offline renders schedule everything up front, so they skip it)
    if (!this.eng.offline && tr.active > MAX_MUSIC_VOICES && e.p !== 'bass' && !(e.p === 'drums' && e.v > 0.8) && e.p !== 'lead') return;
    const t = Math.max(e.time, ctx.currentTime);
    const dur = e.d * this.spb;
    const out = this.ch[e.p] || this.ch.comp;
    if (e.x) {
      if (e.p === 'bell' || e.p === 'perc') playAccent(ctx, out, t, e.x, e.v, tr, e.seed);
      else playDrum(ctx, out, t, e.x, e.v, tr);
      return;
    }
    const instName = e.inst || s.parts[e.p];
    if (instName === 'none') return;
    const inst = INSTR[instName] || INSTR.koto;
    const opts = e.bend || e.slide ? { bend: e.bend, slide: e.slide } : null;
    if (e.ns) {
      const k = 1 / Math.sqrt(e.ns.length);
      e.ns.forEach((n, i) => {
        const off = e.strum ? (e.strum > 0 ? i : e.ns.length - 1 - i) * Math.abs(e.strum) : 0;
        playTone(ctx, out, t + off, n, dur, e.v * k, inst, tr);
      });
    } else if (e.n != null) playTone(ctx, out, t, e.n, dur, e.v, inst, tr, opts);
  }

  stop(fade) {
    if (this.stopped) return;
    this.stopped = true;
    const now = this.ctx.currentTime;
    for (const g of [this.out.gain, this.send.gain]) {
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      if (fade > 0.02) g.exponentialRampToValueAtTime(0.0001, now + fade);
      else g.linearRampToValueAtTime(0, now + 0.02);
      g.setValueAtTime(0, now + Math.max(0.03, fade) + 0.01);
    }
    if (!this.eng.offline) {
      const nodes = this.nodes;
      // reverb/echo tails die out a few seconds after the fade; then free the bus
      setTimeout(() => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } } }, (Math.max(0.05, fade) + 4) * 1000);
    }
  }
}

/* ================================================================ engine */

/** Song for a playMusic() request. */
export function songFor(req = {}) {
  const track = TRACK_IDS.includes(req.track) ? req.track : 'level';
  return trackSong(track, { level: req.level || 1, scene: req.scene, seed: req.seed | 0 });
}

export class Engine {
  constructor(ctx, { offline = false } = {}) {
    this.ctx = ctx; this.offline = offline;
    this.track = new Tracker();
    this.player = null;
    this.vol = { master: 0.85, music: 0.6, sfx: 0.8 };
    this.muted = false;
    const c = ctx;
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -2.5; this.limiter.knee.value = 0; this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002; this.limiter.release.value = 0.1;
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -18; this.comp.knee.value = 10; this.comp.ratio.value = 3;
    this.comp.attack.value = 0.008; this.comp.release.value = 0.25;
    this.trim = c.createGain(); this.trim.gain.value = 0.92;
    this.master = c.createGain();
    this.master.connect(this.comp); this.comp.connect(this.limiter); this.limiter.connect(this.trim); this.trim.connect(c.destination);
    this.musicVol = c.createGain(); this.musicVol.connect(this.master);
    this.musicIn = c.createGain(); this.musicIn.connect(this.musicVol);
    this.reverbIn = c.createGain(); this.reverbIn.gain.value = 0.5;
    this.reverb = c.createConvolver();
    this.reverb.buffer = makeImpulse(c, 2.6, 3);
    this.reverbIn.connect(this.reverb); this.reverb.connect(this.musicVol);
    this.sfxVol = c.createGain(); this.sfxVol.connect(this.master);
    this.sfxRev = c.createConvolver(); this.sfxRev.buffer = makeImpulse(c, 1.4, 3.5, 4242);
    this.sfxRevIn = c.createGain(); this.sfxRevIn.gain.value = 0.22;
    this.sfxRevIn.connect(this.sfxRev); this.sfxRev.connect(this.sfxVol);
    this.applyVolumes(true);
    this.lastSfx = {};
  }

  applyVolumes(now) {
    const m = this.muted ? 0 : this.vol.master;
    const set = (p, v) => { if (now) p.value = v; else p.setTargetAtTime(v, this.ctx.currentTime, 0.05); };
    set(this.master.gain, m);
    set(this.musicVol.gain, this.vol.music);
    set(this.sfxVol.gain, this.vol.sfx);
  }

  playSong(song, fade = 1.2) {
    const now = this.ctx.currentTime;
    const old = this.player;
    if (old) old.stop(fade);
    this.player = new SongPlayer(this, song, now + 0.05, old ? fade : Math.min(fade, 0.3));
    this.pump();
    return this.player;
  }

  stopMusic(fade = 1) { if (this.player) { this.player.stop(fade); this.player = null; } }

  pump(hidden) {
    const p = this.player;
    if (!p) return;
    p.pump(this.ctx.currentTime + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD));
    if (p.finished && !this.offline && this.ctx.currentTime > p.nextBar + 6) { p.stop(0.1); if (this.player === p) this.player = null; }
  }

  sfx(name, o = {}) {
    const ctx = this.ctx, now = ctx.currentTime;
    if (!this.offline && this.track.active > MAX_VOICES) return false;
    const minGap = name === 'hover' || name === 'tick' ? 0.04 : name === 'place' || name === 'note' || name === 'click' ? 0.02 : 0.01;
    if (now - (this.lastSfx[name] ?? -1) < minGap) return false;
    this.lastSfx[name] = now;
    const g = ctx.createGain(); g.gain.value = o.volume != null ? clamp01(o.volume) : o.vol != null ? clamp01(o.vol) : 1;
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, +o.pan || 0));
    g.connect(p); p.connect(this.sfxVol); p.connect(this.sfxRevIn);
    const delay = Math.max(0, +o.delay || 0);
    const pitch = Math.max(0.25, Math.min(4, +o.pitch || 1));
    const ok = playSfx(ctx, g, now + 0.005 + delay, name, pitch, this.track);
    if (!ok) { g.disconnect(); p.disconnect(); return false; }
    if (!this.offline) setTimeout(() => { try { g.disconnect(); p.disconnect(); } catch (e) { /* ignore */ } }, (sfxLife(name) + delay + 0.5) * 1000);
    return true;
  }

  stats() {
    return { voices: this.track.active, totalVoices: this.track.total, playing: !!this.player, song: this.player ? describe(this.player.song) : null, time: this.ctx.currentTime };
  }
}

/* ================================================================ public class */

export class Audio {
  constructor() {
    this.ctx = null;
    this.eng = null;
    this.vol = { master: 0.85, music: 0.6, sfx: 0.8 };
    this.muted = false;
    this.paused = false;     // suspend() was called (page hidden / boss key)
    this.want = null;        // last requested music; started as soon as we are unlocked
    this.wantKey = null;
    this.timer = null;
    this.available = !!AC;
    this._onVis = () => { if (this.eng) this.eng.pump(typeof document !== 'undefined' && document.hidden); };
  }

  /** Create/resume the AudioContext. Call from a user gesture. Safe to call repeatedly. */
  unlock() {
    if (!AC) return false;
    try {
      if (!this.ctx) {
        this.ctx = new AC({ latencyHint: 'playback' });
        this.eng = new Engine(this.ctx);
        this.eng.vol = { ...this.vol }; this.eng.muted = this.muted;
        this.eng.applyVolumes(true);
        this.timer = setInterval(() => this._tick(), TICK_MS);
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this._onVis);
      }
      if (this.paused) return true;
      if (this.ctx.state !== 'running') {
        const p = this.ctx.resume();
        if (p && p.then) p.then(() => this._startWanted()).catch(() => {});
      } else this._startWanted();
      return true;
    } catch (e) {
      console.warn('audio: unlock failed', e);
      return false;
    }
  }

  get ready() { return !!(this.ctx && this.ctx.state === 'running' && !this.paused); }

  _tick() {
    if (!this.eng || this.ctx.state !== 'running') return;
    try { this.eng.pump(typeof document !== 'undefined' && document.hidden); } catch (e) { console.warn('audio: scheduler', e); }
  }

  _startWanted() {
    if (this.want && this.eng && !this.eng.player && this.ready) this._start(this.want, 0.8);
  }

  _start(req, fade) {
    try { this.eng.playSong(songFor(req), fade); } catch (e) { console.warn('audio: cannot start music', e); }
  }

  setMasterVolume(v) { this.vol.master = clamp01(v); this._vol(); }
  setMusicVolume(v) { this.vol.music = clamp01(v); this._vol(); }
  setSfxVolume(v) { this.vol.sfx = clamp01(v); this._vol(); }
  setMuted(m) { this.muted = !!m; if (this.eng) { this.eng.muted = this.muted; this.eng.applyVolumes(false); } }
  _vol() { if (this.eng) { this.eng.vol = { ...this.vol }; this.eng.applyVolumes(false); } }

  /**
   * Start (or keep) a piece of music. { track: 'menu'|'level'|'boss'|'finale'|'victory', level: 1..40, scene, seed }.
   * Requesting the piece that is already playing does nothing; anything else cross-fades.
   */
  playMusic(opts = {}) {
    const track = TRACK_IDS.includes(opts.track) ? opts.track : 'menu';
    const level = Math.max(1, Math.min(40, (opts.level | 0) || 1));
    const scene = SCENE_IDS.includes(opts.scene) ? opts.scene : (track === 'level' || track === 'boss' ? sceneForLevel(level) : undefined);
    const req = { track, level, scene, seed: opts.seed | 0 };
    if (track === 'menu' || track === 'finale') { req.level = 1; req.scene = undefined; }
    const key = JSON.stringify(req);
    if (key === this.wantKey && this.eng && this.eng.player && track !== 'victory') return;
    this.want = req; this.wantKey = key;
    if (this.ready) this._start(req, track === 'victory' ? 0.4 : opts.fade != null ? +opts.fade : 1.5);
  }

  stopMusic(fade = 1) {
    this.want = null; this.wantKey = null;
    if (this.eng) this.eng.stopMusic(Math.max(0, +fade || 0));
  }

  /** Play a sound effect: sfx(name, { pan: -1..1, pitch: 1, volume: 0..1, delay: s }). No-op before unlock. */
  sfx(name, opts = {}) {
    if (!this.ready || this.muted) return false;
    try { return this.eng.sfx(name, opts || {}); } catch (e) { console.warn('audio: sfx failed', name, e); return false; }
  }

  /** Pause all audio (page hidden, boss key). */
  suspend() {
    this.paused = true;
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resume() {
    this.paused = false;
    if (!this.ctx) return;
    const p = this.ctx.resume();
    if (p && p.then) p.then(() => this._startWanted()).catch(() => {});
  }

  /** Release the AudioContext (tests / exit to launcher). */
  close() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this._onVis);
    if (this.ctx) { try { this.ctx.close(); } catch (e) { /* ignore */ } }
    this.ctx = null; this.eng = null;
  }

  /** What is playing (debug / dev page). */
  stats() { return this.eng ? this.eng.stats() : { voices: 0, totalVoices: 0, playing: false, song: null }; }
}

export default Audio;

/* ================================================================ offline render (tests / dev page) */

/**
 * Render music or an effect into an OfflineAudioContext and measure it.
 * spec: { kind: 'music'|'sfx', track, level, scene, seed, name, pitch, seconds = 10, sampleRate = 22050 }
 * Resolves { peak, rms, minWindowRms, silentWindows, clipped, voicesTotal, voicesActive, song, seconds, ms }.
 */
export async function renderOffline(spec = {}) {
  const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!OAC) throw new Error('OfflineAudioContext not available');
  const seconds = spec.seconds || 10, sr = spec.sampleRate || 22050;
  const ctx = new OAC(2, Math.ceil(seconds * sr), sr);
  const eng = new Engine(ctx, { offline: true });
  let song = null;
  if (spec.kind === 'sfx') {
    eng.sfx(spec.name, { pan: spec.pan || 0, pitch: spec.pitch || 1, delay: spec.delay != null ? spec.delay : 0.2 });
  } else {
    song = songFor(spec);
    const pl = eng.playSong(song, 0);
    pl.pump(seconds);
  }
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const buf = await ctx.startRendering();
  const ms = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
  let peak = 0, sum = 0, n = 0, minWin = Infinity, silent = 0;
  const win = Math.floor(sr * 0.5);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let w = 0; w + win <= L.length; w += win) {
    let ws = 0;
    for (let i = w; i < w + win; i++) {
      const a = L[i], b = R[i];
      const m = Math.max(Math.abs(a), Math.abs(b));
      if (m > peak) peak = m;
      ws += a * a + b * b;
    }
    sum += ws; n += win * 2;
    const r = Math.sqrt(ws / (win * 2));
    if (w >= sr * 1) { if (r < minWin) minWin = r; if (r < 0.002) silent++; }
  }
  return {
    peak, rms: Math.sqrt(sum / Math.max(1, n)), minWindowRms: minWin === Infinity ? 0 : minWin, silentWindows: silent,
    clipped: peak >= 0.999, voicesTotal: eng.track.total, voicesActive: eng.track.active,
    song: song ? describe(song) : null, seconds, ms: Math.round(ms),
  };
}
