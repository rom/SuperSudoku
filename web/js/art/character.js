// Character runtime: owns the animation state of one character (blinking,
// breathing, gaze, moods, actions, speech) and draws it through the art
// module from art/characters.js. Art modules are pure drawing functions.
import { CHARACTERS } from './characters.js';
import { clamp, lerp, contactShadow } from './kit.js';

const ACTION_LEN = { place: 0.7, bow: 1.3, hit: 0.6, attack: 1.4, cheer: 1.2, enter: 1.1, defeat: 1.6 };

export class Character {
  constructor(id, opts = {}) {
    this.art = CHARACTERS[id];
    if (!this.art) throw new Error('unknown character ' + id);
    this.id = id;
    this.s = {
      t: Math.random() * 10, mood: 'idle', moodT: 0, prevMood: 'idle', blink: 0,
      look: { x: 0, y: 0 }, talk: 0, breath: 0, action: null, actionT: 0, hp: 1, quality: opts.quality ?? 2,
    };
    this.lookTarget = { x: 0, y: 0 };
    this.nextBlink = 1 + Math.random() * 3;
    this.blinkT = -1;
    this.actionLen = 1;
    this.talkUntil = 0;
    this.moodUntil = 0;
    this.restMood = 'idle';
    this.lookWander = 0;
  }
  get boss() { return !!this.art.boss; }
  setQuality(q) { this.s.quality = q; }
  /** Set a mood; with hold > 0 it returns to the rest mood after hold seconds. */
  setMood(m, hold = 0) {
    if (m !== this.s.mood) { this.s.prevMood = this.s.mood; this.s.mood = m; this.s.moodT = 0; }
    this.moodUntil = hold > 0 ? this.s.t + hold : 0;
  }
  setRestMood(m) { this.restMood = m; if (!this.moodUntil) this.setMood(m); }
  act(action) { this.s.action = action; this.s.actionT = 0; this.actionLen = ACTION_LEN[action] || 1; }
  lookAt(x, y) { this.lookTarget.x = clamp(x, -1, 1); this.lookTarget.y = clamp(y, -1, 1); this.lookWander = 2.5; }
  say(seconds) { this.talkUntil = this.s.t + seconds; }
  setHP(v) { this.s.hp = clamp(v); }
  update(dt) {
    const s = this.s;
    s.t += dt; s.moodT += dt;
    s.breath = Math.sin(s.t * (s.mood === 'angry' ? 3.2 : 1.7));
    if (this.moodUntil && s.t > this.moodUntil) { this.moodUntil = 0; this.setMood(this.restMood); }
    // blinking
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const p = this.blinkT / 0.16;
      s.blink = p < 0.5 ? p * 2 : Math.max(0, 2 - p * 2);
      if (p >= 1) { this.blinkT = -1; s.blink = 0; }
    } else if (s.t > this.nextBlink) {
      this.blinkT = 0;
      this.nextBlink = s.t + 1.8 + Math.random() * 3.5 + (Math.random() < 0.15 ? -1.5 : 0);
    }
    // gaze: wander when not directed
    this.lookWander -= dt;
    if (this.lookWander <= 0) {
      this.lookWander = 1.2 + Math.random() * 2.5;
      this.lookTarget.x = (Math.random() * 2 - 1) * 0.6;
      this.lookTarget.y = (Math.random() * 2 - 1) * 0.3;
    }
    const k = 1 - Math.pow(0.0005, dt);
    s.look.x = lerp(s.look.x, this.lookTarget.x, k);
    s.look.y = lerp(s.look.y, this.lookTarget.y, k);
    // speech
    s.talk = s.t < this.talkUntil ? Math.abs(Math.sin(s.t * 13)) * (0.6 + 0.4 * Math.sin(s.t * 3.1)) : Math.max(0, s.talk - dt * 6);
    // action
    if (s.action) {
      s.actionT += dt / this.actionLen;
      if (s.actionT >= 1) { s.action = s.action === 'defeat' ? 'defeat' : null; s.actionT = s.action ? 1 : 0; }
    }
  }
  /** Draw with feet at (x, y), scaled so the art height maps to h pixels. flip mirrors. */
  draw(ctx, x, y, h, flip = false) {
    const a = this.art, sc = h / a.height;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -sc : sc, sc);
    try { a.draw(ctx, this.s); } catch (e) { console.error(this.id, e); }
    ctx.restore();
  }
  /** Draw only the head and shoulders into a circle (portrait). */
  portrait(ctx, cx, cy, r, flip = false) {
    const a = this.art, hd = a.head, sc = r / (hd.r * 2.1);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy + r * 0.15);
    ctx.scale(flip ? -sc : sc, sc);
    ctx.translate(-hd.x, -hd.y);
    try { a.draw(ctx, this.s); } catch (e) { console.error(this.id, e); }
    ctx.restore();
  }
}

export { contactShadow };
