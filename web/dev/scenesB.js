// Perf probe for scenes: scenesB.html?id=lounge&mood=night&season=summer
// Reports drawBack (uncached) and the steady-state average/max drawAnim+drawFront time
// (second pass over the same frames, so one-off sprite creation is excluded) via console.warn.
import { SCENES, MOODS, SEASONS } from '../js/art/scenes.js';
const q = new URLSearchParams(location.search);
const ids = (q.get('id') || 'livingroom').split(',');
const moods = q.get('mood') ? q.get('mood').split(',') : MOODS;
const seasons = q.get('season') ? q.get('season').split(',') : SEASONS;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1;
cv.width = w * dpr; cv.height = h * dpr;
const off = document.createElement('canvas'); off.width = w * dpr; off.height = h * dpr;
const ox = off.getContext('2d');
for (const id of ids) for (const mood of moods) for (const season of seasons) {
  const sc = SCENES[id], o = { mood, season, seed: 1, quality: 2 };
  ox.setTransform(dpr, 0, 0, dpr, 0, 0);
  let a = performance.now(); sc.drawBack(ox, w, h, o); const back = performance.now() - a;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // warm-up
  for (let i = 0; i < 5; i++) { ctx.drawImage(off, 0, 0, w, h); sc.drawAnim(ctx, w, h, i * 0.37, o); sc.drawFront && sc.drawFront(ctx, w, h, i * 0.37, o); }
  let sum = 0, mx = 0; const N = 60;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    ctx.drawImage(off, 0, 0, w, h);
    ctx.getImageData(0, 0, 1, 1); // flush the queued background blit so it is not charged to the scene
    const t = 3 + i * 0.173;
    a = performance.now();
    sc.drawAnim(ctx, w, h, t, o); sc.drawFront && sc.drawFront(ctx, w, h, t, o);
    ctx.getImageData(0, 0, 1, 1); // force rasterisation of the scene's own work
    const d = performance.now() - a; if (pass) { sum += d; mx = Math.max(mx, d); }
  }
  console.warn(`${id} ${mood}/${season} ${w}x${h}: back ${back.toFixed(0)} ms, anim+front avg ${(sum / N).toFixed(2)} max ${mx.toFixed(2)} ms`);
}
