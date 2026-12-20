// Registry of the scene art modules and the Stage, which draws a scene with
// its static layer cached in an offscreen canvas (see docs/CONTRACTS.md).
import garden from './scenes/garden.js';
import castle from './scenes/castle.js';
import gameroom from './scenes/gameroom.js';
import livingroom from './scenes/livingroom.js';
import beach from './scenes/beach.js';
import lounge from './scenes/lounge.js';

export const SCENES = Object.fromEntries(
  [garden, castle, gameroom, livingroom, beach, lounge].map((s) => [s.id, s]));
export const SCENE_IDS = Object.keys(SCENES);
export const MOODS = ['day', 'dusk', 'night', 'storm', 'boss', 'cosmic'];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

export class Stage {
  constructor() {
    this.cache = null;
    this.key = '';
    this.scene = SCENES.garden;
    this.opts = { mood: 'day', season: 'spring', seed: 1, quality: 2 };
    this.fade = 1; // cross-fade from the previous cached image
    this.prev = null;
  }
  set(sceneId, mood = 'day', seed = 1, season = 'spring') {
    const sc = SCENES[sceneId] || SCENES.garden;
    if (sc === this.scene && mood === this.opts.mood && seed === this.opts.seed && season === this.opts.season) return;
    if (this.cache) { this.prev = this.cache; this.fade = 0; this.cache = null; }
    this.scene = sc;
    this.opts = { ...this.opts, mood, seed, season };
    this.key = '';
  }
  setQuality(q) { if (q !== this.opts.quality) { this.opts = { ...this.opts, quality: q }; this.key = ''; } }
  _ensure(w, h, dpr) {
    const key = `${this.scene.id}|${this.opts.mood}|${this.opts.season}|${this.opts.seed}|${this.opts.quality}|${w}x${h}@${dpr}`;
    if (key === this.key && this.cache) return;
    this.key = key;
    const c = this.cache && this.cache.width === Math.round(w * dpr) && this.cache.height === Math.round(h * dpr) ? this.cache : document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, w, h);
    try { this.scene.drawBack(x, w, h, this.opts); } catch (e) { console.error('scene', this.scene.id, e); x.fillStyle = '#223'; x.fillRect(0, 0, w, h); }
    this.cache = c;
  }
  /** Draw the background + animated layer. */
  drawBack(ctx, w, h, t, dpr, dt = 0.016) {
    this._ensure(w, h, dpr);
    ctx.drawImage(this.cache, 0, 0, w, h);
    try { this.scene.drawAnim && this.scene.drawAnim(ctx, w, h, t, this.opts); } catch (e) { console.error(e); }
    if (this.prev) {
      this.fade = Math.min(1, this.fade + dt * 1.8);
      ctx.globalAlpha = 1 - this.fade;
      ctx.drawImage(this.prev, 0, 0, w, h);
      ctx.globalAlpha = 1;
      if (this.fade >= 1) this.prev = null;
    }
  }
  drawFront(ctx, w, h, t) {
    try { this.scene.drawFront && this.scene.drawFront(ctx, w, h, t, this.opts); } catch (e) { console.error(e); }
  }
}
