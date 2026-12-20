// Shared helpers for scene pack A (garden, castle, gameroom): Japanese scenery.
// Mood grading, skies (sun, moon, stars, clouds, nebula), mountains, mist, trees
// (cloud-pruned pine, maple, sakura, bamboo), tiled roofs, shoji, lanterns, and
// cheap deterministic per-frame particle systems (petals, leaves, snow, rain,
// fireflies, lightning, boss smoke and embers, golden floating numerals).
// Everything is deterministic: seeded rng in static layers, positions as pure
// functions of t in animated layers.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, blob, curve, limb, vgrad, hgrad,
} from '../kit.js';

export { TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, blob, curve, limb, vgrad, hgrad };

// ------------------------------------------------------------------ geometry / caching

/** Common layout numbers. U = min(w,h); fy = floor line. */
export function geom(w, h) {
  const U = Math.min(w, h);
  return { w, h, U, fy: h * 0.88, cx: w / 2, portrait: h > w * 1.15, wide: w > h * 1.9 };
}

/** Memo helper for per-size layouts (single entry). */
export function memo(fn) {
  let k = null, v = null;
  return (...a) => { const key = a.join('|'); if (key !== k) { k = key; v = fn(...a); } return v; };
}

function mkCanvas(W, H) {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(W, H);
  c.width = Math.max(1, W); c.height = Math.max(1, H);
  return c;
}
export const dprOf = (ctx) => (ctx.getTransform && ctx.getTransform().a) || 1;

const _pool = [];
/** Offscreen layer with the same CSS-px transform as ctx. Call free() when done. */
export function layer(w, h, ctx) {
  const dpr = dprOf(ctx);
  const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
  let c = _pool.find((p) => !p.used && p.c.width === W && p.c.height === H);
  if (!c) {
    c = { c: mkCanvas(W, H), used: false };
    _pool.push(c);
    if (_pool.length > 6) { const i = _pool.findIndex((p) => !p.used && p !== c); if (i >= 0) _pool.splice(i, 1); }
  }
  c.used = true;
  const x = c.c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, W, H);
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c: c.c, x, dpr, free() { c.used = false; } };
}

const _cache = new Map();
/** Keyed cached canvas of CSS size cw x ch, painted once by fn(x). Small LRU. */
export function cached(key, cw, ch, dpr, fn) {
  let e = _cache.get(key);
  if (e) { _cache.delete(key); _cache.set(key, e); return e; }
  const cv = mkCanvas(Math.ceil(cw * dpr), Math.ceil(ch * dpr));
  const x = cv.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  fn(x);
  e = { cv, cw, ch };
  _cache.set(key, e);
  if (_cache.size > 24) _cache.delete(_cache.keys().next().value);
  return e;
}

// ------------------------------------------------------------------ moods and seasons

export const MOOD = {
  day: { id: 'day', mul: null, lamp: 0.18, haze: '#fff4e0', hazeA: 0.07, dark: 0 },
  dusk: { id: 'dusk', mul: [[0, '#ffc49a'], [0.45, '#f2a08e'], [1, '#a8789a']], sat: 0, lamp: 0.75, haze: '#ff9a62', hazeA: 0.14, dark: 0.25 },
  night: { id: 'night', mul: [[0, '#2a3466'], [0.6, '#38407a'], [1, '#2a2c56']], sat: 0.15, lamp: 1, haze: '#ffb46a', hazeA: 0.05, dark: 0.7 },
  storm: { id: 'storm', mul: [[0, '#5a6274'], [1, '#6a7282']], sat: 0.45, lamp: 0.7, haze: '#9fb0c8', hazeA: 0.1, dark: 0.5 },
  boss: { id: 'boss', mul: [[0, '#5a1838'], [0.5, '#7e2030'], [1, '#5a1020']], sat: 0.3, lamp: 0.85, haze: '#ff3a2a', hazeA: 0.12, dark: 0.75 },
  cosmic: { id: 'cosmic', mul: [[0, '#2e2878'], [0.6, '#4c3e92'], [1, '#3a2c6c']], sat: 0.2, lamp: 0.8, haze: '#b07aff', hazeA: 0.08, dark: 0.6 },
};
export const moodOf = (o) => MOOD[(o && o.mood) || 'day'] || MOOD.day;

/** Season palettes for vegetation and ground. */
export const SEASON = {
  spring: { id: 'spring', leaf: '#5f9e44', leafL: '#9ccc5a', pine: '#3f6e3a', maple: ['#9ac64e', '#b8d860', '#7fb045'], sakura: ['#ffd2e0', '#ffb3cb', '#f7a0bc', '#ffe2ea'], grass: '#7aa84e', moss: '#5f9444', ground: '#cfc4a8', snow: 0, bare: false },
  summer: { id: 'summer', leaf: '#3c8a3a', leafL: '#6fb04a', pine: '#2f5e34', maple: ['#4a9a3a', '#6ab048', '#2f7a30'], sakura: ['#4f9a3e', '#6db54a', '#357a30', '#8ac85a'], grass: '#5e9a40', moss: '#4a8a38', ground: '#d2c6a6', snow: 0, bare: false },
  autumn: { id: 'autumn', leaf: '#9a8a34', leafL: '#d8b040', pine: '#3a5e36', maple: ['#d8341c', '#f06a24', '#b81c22', '#f8a028'], sakura: ['#e0782a', '#c8502a', '#f0a040', '#a8401e'], grass: '#9a9a4a', moss: '#6a8040', ground: '#cdb898', snow: 0, bare: false },
  winter: { id: 'winter', leaf: '#5a6a50', leafL: '#8a9a80', pine: '#2c4a34', maple: ['#6a4a3a'], sakura: ['#6a4a3a'], grass: '#e8eef4', moss: '#c8d6e0', ground: '#eef2f8', snow: 1, bare: true },
};
export const seasonOf = (o) => SEASON[(o && o.season) || 'spring'] || SEASON.spring;

/** Multiply-grade an offscreen layer by mood, preserving its alpha. */
export function gradeLayer(L, w, h, M, k = 1) {
  if (!M.mul) return;
  const x = L.x;
  const m = layer(w, h, x);
  m.x.setTransform(1, 0, 0, 1, 0, 0);
  m.x.drawImage(L.c, 0, 0);
  x.save();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = vgrad(x, 0, h, k === 1 ? M.mul : M.mul.map(([o, c]) => [o, mix(c, '#ffffff', 1 - k)]));
  x.fillRect(0, 0, w, h);
  if (M.sat) {
    x.globalCompositeOperation = 'saturation';
    x.globalAlpha = M.sat;
    x.fillStyle = '#808080';
    x.fillRect(0, 0, w, h);
    x.globalAlpha = 1;
  }
  x.globalCompositeOperation = 'destination-in';
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(m.c, 0, 0);
  x.restore();
  m.free();
}

/** Draw fn into a layer, grade it by mood and composite onto ctx. */
export function graded(ctx, w, h, M, fn, k = 1) {
  const L = layer(w, h, ctx);
  fn(L.x);
  gradeLayer(L, w, h, M, k);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(L.c, 0, 0);
  ctx.restore();
  L.free();
}

// ------------------------------------------------------------------ sprites

const _sprites = new Map();
/** Cached soft radial glow sprite (128 px). */
export function glowSprite(color, soft = 0) {
  const k = 'g' + color + soft;
  let c = _sprites.get(k);
  if (c) return c;
  c = mkCanvas(128, 128);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  if (soft) {
    g.addColorStop(0, rgba(color, 0.55)); g.addColorStop(0.5, rgba(color, 0.2)); g.addColorStop(1, rgba(color, 0));
  } else {
    g.addColorStop(0, rgba(color, 1)); g.addColorStop(0.18, rgba(color, 0.55)); g.addColorStop(0.45, rgba(color, 0.18));
    g.addColorStop(0.75, rgba(color, 0.05)); g.addColorStop(1, rgba(color, 0));
  }
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  _sprites.set(k, c);
  return c;
}
/** Draw a cached glow (set the composite op yourself, e.g. 'lighter'). */
export function sglow(ctx, x, y, r, color, a = 1, sy = 1, soft = 0) {
  if (a <= 0.003 || r <= 0) return;
  const ga = ctx.globalAlpha;
  ctx.globalAlpha = Math.min(1, a * ga);
  ctx.drawImage(glowSprite(color, soft), x - r, y - r * sy, r * 2, r * 2 * sy);
  ctx.globalAlpha = ga;
}
/** Cached soft smoke puff sprite. */
export function smokeSprite(color = '#ffffff', seed = 7) {
  const k = 's' + color + seed;
  let c = _sprites.get(k);
  if (c) return c;
  c = mkCanvas(256, 256);
  const x = c.getContext('2d');
  const R = rng(seed);
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, d = R() * 60, r = 30 + R() * 50;
    const px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d * 0.7;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, rgba(color, 0.16)); g.addColorStop(1, rgba(color, 0));
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  }
  _sprites.set(k, c);
  return c;
}
/** Sakura petal sprite (64 px), notched tip, soft gradient. */
export function petalSprite(color = '#ffc4d6') {
  const k = 'p' + color;
  let c = _sprites.get(k);
  if (c) return c;
  c = mkCanvas(64, 64);
  const x = c.getContext('2d');
  x.translate(32, 32);
  const g = x.createLinearGradient(0, -26, 0, 26);
  g.addColorStop(0, shade(color, 0.5)); g.addColorStop(0.6, color); g.addColorStop(1, shade(color, -0.18));
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(0, 26);
  x.bezierCurveTo(-24, 10, -20, -22, -5, -26);
  x.lineTo(0, -19);
  x.lineTo(5, -26);
  x.bezierCurveTo(20, -22, 24, 10, 0, 26);
  x.fill();
  x.strokeStyle = rgba(shade(color, -0.3), 0.5); x.lineWidth = 1.2;
  x.beginPath(); x.moveTo(0, 22); x.lineTo(0, -8); x.stroke();
  _sprites.set(k, c);
  return c;
}
/** Maple leaf path (7 lobes), centred, radius r. */
export function mapleLeafPath(ctx, x, y, r, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  // star-ish outline: lobe tip, notch, lobe tip...
  const pts = [];
  const angs = [-1.57, -0.82, -0.12, 0.6, 1.57, 2.54, 3.26, 3.96];
  const lens = [1, 0.86, 0.66, 0.42, 0.32, 0.42, 0.66, 0.86];
  for (let i = 0; i < 8; i++) {
    const a = angs[i], L = lens[i];
    pts.push([Math.cos(a) * r * L, Math.sin(a) * r * L]);
    const an = a + (i === 7 ? (angs[0] + TAU - a) / 2 : (angs[i + 1] - a) / 2);
    pts.push([Math.cos(an) * r * 0.3, Math.sin(an) * r * 0.3]);
  }
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.restore();
}
/** Maple leaf sprite (64 px). */
export function mapleSprite(color = '#d8341c') {
  const k = 'm' + color;
  let c = _sprites.get(k);
  if (c) return c;
  c = mkCanvas(64, 64);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(28, 26, 2, 32, 32, 30);
  g.addColorStop(0, shade(color, 0.35)); g.addColorStop(1, shade(color, -0.25));
  x.fillStyle = g;
  mapleLeafPath(x, 32, 34, 28);
  x.fill();
  x.strokeStyle = rgba(shade(color, -0.45), 0.6); x.lineWidth = 1.3;
  x.beginPath();
  for (const a of [-1.57, -0.82, -0.12, 2.54 + 0.72, 3.96]) { x.moveTo(32, 40); x.lineTo(32 + Math.cos(a) * 20, 34 + Math.sin(a) * 20); }
  x.moveTo(32, 40); x.lineTo(32, 58);
  x.stroke();
  _sprites.set(k, c);
  return c;
}

/** Vignette over the whole canvas. */
export function vignette(ctx, w, h, color = '#000000', a = 0.55, inner = 0.45) {
  const g = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * inner * 0.6, w / 2, h * 0.48, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.55, rgba(color, a * 0.35));
  g.addColorStop(1, rgba(color, a));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

// ------------------------------------------------------------------ skies

/** Painterly cumulus cloud (via a temp canvas for shading). */
export function cloud(ctx, x, y, s, R, top = '#ffffff', bottom = '#c9d3e6', a = 1) {
  const dpr = dprOf(ctx);
  const W = Math.ceil(s * 3.2 * dpr), H = Math.ceil(s * 1.7 * dpr);
  if (W < 4 || H < 4) return;
  const cv = mkCanvas(W, H);
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);
  const cx = s * 1.6, base = s * 1.55;
  const n = 9 + Math.floor(R() * 6);
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const u = (i + R() * 0.6) / n * 2 - 1;
    const dome = Math.sqrt(Math.max(0, 1 - u * u));
    const r = s * (0.2 + dome * 0.32 + R() * 0.1);
    puffs.push([cx + u * s * 1.2, base - r * 0.6 - dome * s * 0.35 - R() * s * 0.1, r]);
  }
  for (let i = 0; i < 4; i++) {
    const u = (R() - 0.5) * 1.2, r = s * (0.18 + R() * 0.14);
    puffs.push([cx + u * s, base - s * (0.75 + R() * 0.3) - r * 0.3, r]);
  }
  for (const [px, py, r] of puffs) {
    const g = c.createRadialGradient(px - r * 0.25, py - r * 0.45, r * 0.05, px, py, r);
    g.addColorStop(0, top); g.addColorStop(1, mix(top, bottom, 0.12));
    c.fillStyle = g; circle(c, px, py, r); c.fill();
  }
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = vgrad(c, base - s * 0.08, base + s * 0.05, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,1)']]);
  c.fillRect(0, base - s * 0.08, s * 3.2, s * 0.3);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = vgrad(c, base - s * 1.1, base, [[0, rgba(bottom, 0)], [0.55, rgba(bottom, 0.28)], [1, rgba(bottom, 0.85)]]);
  c.fillRect(0, 0, s * 3.2, s * 1.7);
  c.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.globalAlpha = a;
  ctx.drawImage(cv, x - cx, y - base, s * 3.2, s * 1.7);
  ctx.restore();
}

/** Long stylised cloud band (ukiyo-e kumo) with curled ends. */
export function kumo(ctx, x, y, len, th, fill, edge, a = 1) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.moveTo(x, y);
  const n = Math.max(3, Math.round(len / (th * 1.6)));
  for (let i = 0; i < n; i++) {
    const x0 = x + (i / n) * len, x1 = x + ((i + 1) / n) * len;
    const bh = th * (0.7 + 0.5 * Math.sin(i * 2.3 + x * 0.01) ** 2);
    ctx.bezierCurveTo(x0, y - bh * 1.3, x1, y - bh * 1.3, x1, y);
  }
  ctx.quadraticCurveTo(x + len + th * 0.6, y + th * 0.35, x + len - th * 0.2, y + th * 0.55);
  ctx.lineTo(x + th * 0.2, y + th * 0.55);
  ctx.quadraticCurveTo(x - th * 0.6, y + th * 0.35, x, y);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, th * 0.08); ctx.stroke();
  // curls at the ends
  ctx.beginPath();
  ctx.arc(x + th * 0.15, y + th * 0.05, th * 0.32, Math.PI * 0.4, Math.PI * 1.9);
  ctx.moveTo(x + len - th * 0.15 + th * 0.32, y + th * 0.05);
  ctx.arc(x + len - th * 0.15, y + th * 0.05, th * 0.32, 0, Math.PI * 1.5, true);
  ctx.stroke();
  ctx.restore();
}

function stars(ctx, x, y, w, h, n, R, U, a = 1) {
  const k = Math.max(0.7, U / 900);
  for (let i = 0; i < n; i++) {
    const sx = x + R() * w, sy = y + Math.pow(R(), 1.4) * h, r = (0.5 + Math.pow(R(), 3) * 1.7) * k;
    ctx.fillStyle = ['#ffffff', '#cfe3ff', '#ffe6c8', '#e8e0ff'][i % 4];
    ctx.globalAlpha = a * (0.35 + R() * 0.65);
    ctx.fillRect(sx - r / 2, sy - r / 2, r, r);
    if (r > 1.7 * k) { ctx.globalAlpha *= 0.45; ctx.fillRect(sx - r * 2.2, sy - 0.3, r * 4.4, 0.6); ctx.fillRect(sx - 0.3, sy - r * 2.2, 0.6, r * 4.4); }
  }
  ctx.globalAlpha = 1;
}

/** Moon disc with maria, halo and rim (colors for night / boss). */
export function moon(ctx, x, y, r, R, o = {}) {
  const halo = o.halo || '#7a96e0', a = o.a == null ? 1 : o.a;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  sglow(ctx, x, y, r * 10, halo, 0.38 * a, 1, 1);
  sglow(ctx, x, y, r * 3.2, o.inner || '#e8eeff', 0.35 * a);
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.05, x, y, r);
  g.addColorStop(0, o.c0 || '#fffdf0'); g.addColorStop(0.7, o.c1 || '#ece6cc'); g.addColorStop(1, o.c2 || '#c8c0a4');
  ctx.globalAlpha = a;
  ctx.fillStyle = g; circle(ctx, x, y, r); ctx.fill();
  ctx.save(); circle(ctx, x, y, r); ctx.clip();
  ctx.fillStyle = o.maria || 'rgba(150,140,118,0.2)';
  for (let i = 0; i < 9; i++) { ellipse(ctx, x + (R() - 0.5) * r * 1.3, y + (R() - 0.5) * r * 1.2, r * (0.08 + R() * 0.16), r * (0.06 + R() * 0.12), R() * 3); ctx.fill(); }
  ctx.restore();
  ctx.restore();
}

/**
 * Mood sky into a rectangle. o: { U, sun:{x,y}, seed, clouds: count factor, kumo: bool }
 * Returns nothing; draws gradient, celestial body and static clouds.
 */
export function skyJP(ctx, x, y, w, h, mood, seed = 1, o = {}) {
  const R = rng(seed * 31 + 7);
  const U = Math.max(60, o.U || Math.min(w, h));
  const sun = o.sun || { x: x + w * 0.78, y: y + h * 0.25 };
  const cf = o.clouds == null ? 1 : o.clouds;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (mood === 'night') {
    ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#050a20'], [0.5, '#132050'], [0.85, '#2a3a72'], [1, '#3c4a80']]);
    ctx.fillRect(x, y, w, h);
    stars(ctx, x, y, w, h * 0.9, Math.round(w * h / 1300), R, U, 0.95);
    // milky way wash
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x + w * 0.3, y + h * 0.2); ctx.rotate(0.5);
    for (let i = 0; i < 10; i++) sglow(ctx, (i / 9 - 0.5) * Math.max(w, h) * 1.2, (R() - 0.5) * U * 0.06, U * (0.1 + R() * 0.08), '#6a7ac8', 0.12, 0.4, 1);
    ctx.restore();
    moon(ctx, sun.x, sun.y, U * 0.055, R);
    for (let i = 0; i < 5 * cf; i++) kumo(ctx, x + R() * w, y + h * (0.2 + R() * 0.55), U * (0.18 + R() * 0.2), U * 0.016, 'rgba(60,72,120,0.55)', 'rgba(150,170,230,0.25)');
  } else if (mood === 'dusk') {
    ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#2a2a66'], [0.3, '#6c3c7e'], [0.6, '#d8607a'], [0.82, '#ff9a5e'], [1, '#ffd08a']]);
    ctx.fillRect(x, y, w, h);
    stars(ctx, x, y, w, h * 0.25, Math.round(w * h / 9000), R, U, 0.5);
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, sun.x, sun.y, U * 0.9, '#ff8a3a', 0.45, 0.6, 1);
    sglow(ctx, sun.x, sun.y, U * 0.25, '#ffd080', 0.7);
    ctx.globalCompositeOperation = 'source-over';
    const sr = U * 0.07;
    const sg = ctx.createRadialGradient(sun.x, sun.y - sr * 0.3, 0, sun.x, sun.y, sr);
    sg.addColorStop(0, '#fff4c8'); sg.addColorStop(0.6, '#ffb860'); sg.addColorStop(1, '#ff7a3a');
    ctx.fillStyle = sg; circle(ctx, sun.x, sun.y, sr); ctx.fill();
    // long lit stratus streaks
    for (let i = 0; i < 9 * cf; i++) {
      const cy = y + h * (0.25 + R() * 0.6), cl = U * (0.3 + R() * 0.5);
      const cx = x + R() * w - cl / 2;
      ctx.fillStyle = vgrad(ctx, cy - U * 0.012, cy + U * 0.012, [[0, 'rgba(120,60,110,0.75)'], [0.6, 'rgba(255,140,120,0.7)'], [1, 'rgba(255,210,150,0.8)']]);
      ellipse(ctx, cx + cl / 2, cy, cl / 2, U * (0.008 + R() * 0.01)); ctx.fill();
    }
    for (let i = 0; i < 3 * cf; i++) cloud(ctx, x + R() * w, y + h * (0.3 + R() * 0.3), U * (0.05 + R() * 0.04), R, '#ffb89a', '#8a4a7a', 0.85);
  } else if (mood === 'storm') {
    ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#1e232e'], [0.5, '#3a4250'], [1, '#5a6270']]);
    ctx.fillRect(x, y, w, h);
    const n = Math.max(7, w / (U * 0.1)) * cf;
    for (let i = 0; i < n; i++) cloud(ctx, x + R() * w, y + h * (0.05 + R() * 0.7), U * (0.07 + R() * 0.09), R, '#5a6474', '#1e2430', 0.9);
  } else if (mood === 'boss') {
    ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#0e0208'], [0.35, '#3a0818'], [0.65, '#8a1414'], [0.88, '#e0461a'], [1, '#ff9a3a']]);
    ctx.fillRect(x, y, w, h);
    stars(ctx, x, y, w, h * 0.35, Math.round(w * h / 6000), R, U, 0.35);
    moon(ctx, sun.x, sun.y, U * 0.06, R, { halo: '#ff2a10', inner: '#ff7040', c0: '#ffd0a0', c1: '#f05020', c2: '#901010', maria: 'rgba(90,10,10,0.22)' });
    for (let i = 0; i < Math.max(6, w / (U * 0.13)) * cf; i++) cloud(ctx, x + R() * w, y + h * (0.15 + R() * 0.7), U * (0.06 + R() * 0.08), R, '#4a1020', '#ff5a20', 0.75);
  } else if (mood === 'cosmic') {
    cosmicSky(ctx, x, y, w, h, seed, U);
    moon(ctx, sun.x, sun.y, U * 0.05, R, { halo: '#9a6aff', inner: '#e0d0ff', c0: '#fff8ff', c1: '#e0d8f8', c2: '#a8a0d8' });
  } else {
    ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#3a7cd0'], [0.5, '#7fb6e8'], [0.85, '#cfe6f4'], [1, '#eef6f4']]);
    ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, sun.x, sun.y, U * 0.45, '#fff2c8', 0.5);
    sglow(ctx, sun.x, sun.y, U * 0.06, '#ffffff', 0.9);
    ctx.globalCompositeOperation = 'source-over';
    const n = Math.max(4, Math.round(w / (U * 0.24))) * cf;
    for (let i = 0; i < n; i++) {
      const cy = y + h * (0.12 + R() * 0.5);
      const far = (cy - y) / h;
      cloud(ctx, x + (i + R() * 0.8) * (w / n), cy, U * (0.05 + R() * 0.06) * (1.2 - far * 0.6), R, '#ffffff', '#b8c8e0', 0.92);
    }
    for (let i = 0; i < 4 * cf; i++) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ellipse(ctx, x + R() * w, y + h * (0.5 + R() * 0.4), U * (0.15 + R() * 0.25), U * 0.006); ctx.fill(); }
  }
  ctx.restore();
}

/** Deep space: nebula clouds, milky band, star field. */
export function cosmicSky(ctx, x, y, w, h, seed = 1, U = 900) {
  const R = rng(seed * 97 + 3);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = vgrad(ctx, y, y + h, [[0, '#05031a'], [0.5, '#140a3a'], [1, '#2e1456']]);
  ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = 'lighter';
  const cols = ['#c02a9a', '#3a4adc', '#20a0c8', '#8a2ad8', '#e0508a', '#d89a2a'];
  const n = Math.max(10, Math.round((w * h) / (U * U) * 14));
  for (let i = 0; i < n; i++) {
    const px = x + R() * w, py = y + R() * h, r = U * (0.08 + R() * 0.22);
    sglow(ctx, px, py, r, cols[i % cols.length], 0.26 + R() * 0.3, 0.55 + R() * 0.6, 1);
  }
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-0.35);
  for (let i = 0; i < 14; i++) sglow(ctx, (i / 13 - 0.5) * Math.max(w, h) * 1.3, (R() - 0.5) * U * 0.08, U * (0.12 + R() * 0.1), i % 2 ? '#8a7ad8' : '#e8b0e8', 0.22, 0.45, 1);
  ctx.restore();
  for (let i = 0; i < Math.round(w * h / 700); i++) {
    const r = (0.4 + Math.pow(R(), 4) * 2) * Math.max(0.7, U / 900);
    ctx.globalAlpha = 0.3 + R() * 0.7;
    ctx.fillStyle = ['#ffffff', '#cfe3ff', '#ffd8f4', '#fff2c8'][i % 4];
    ctx.fillRect(x + R() * w, y + R() * h, r, r);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < Math.round(w * h / (U * U) * 8); i++) sglow(ctx, x + R() * w, y + R() * h, U * (0.01 + R() * 0.015), '#bfd8ff', 0.8);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

// ------------------------------------------------------------------ land forms

/** Layered mountain ranges between yTop..yBase across [x0,x1]. o: {fuji:{x,w}, cols:[far..near], seed} */
export function mountains(ctx, x0, x1, yBase, hgt, R, o = {}) {
  const cols = o.cols || ['#9fb6cf', '#7e98b4', '#5f7c98'];
  const n = cols.length;
  for (let L = 0; L < n; L++) {
    const amp = hgt * (1 - L * 0.22), yb = yBase + L * hgt * 0.08;
    const ph = R() * 100, step = (x1 - x0) / 60;
    ctx.beginPath(); ctx.moveTo(x0, yb + hgt);
    for (let x = x0; x <= x1 + step; x += step) {
      const u = (x - x0) / Math.max(1, hgt * 3);
      const v = 0.55 * Math.abs(noise1(u * 0.9 + ph, L + 1)) + 0.3 * noise1(u * 2.3 + ph, L + 5) * 0.5 + 0.15 * noise1(u * 6 + ph, L + 9) * 0.5;
      ctx.lineTo(x, yb - amp * (0.25 + v));
    }
    ctx.lineTo(x1, yb + hgt); ctx.closePath();
    ctx.fillStyle = vgrad(ctx, yb - amp, yb + hgt * 0.4, [[0, shade(cols[L], 0.08)], [1, mix(cols[L], '#ffffff', 0.35)]]);
    ctx.fill();
    if (L === 0 && o.fuji) {
      const { x, w } = o.fuji, top = yb - hgt * 1.35;
      ctx.beginPath(); ctx.moveTo(x - w, yb + hgt * 0.1);
      ctx.quadraticCurveTo(x - w * 0.35, top + hgt * 0.35, x - w * 0.12, top);
      ctx.lineTo(x + w * 0.12, top);
      ctx.quadraticCurveTo(x + w * 0.35, top + hgt * 0.35, x + w, yb + hgt * 0.1);
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, top, yb, [[0, shade(cols[0], -0.12)], [1, mix(cols[0], '#ffffff', 0.3)]]);
      ctx.fill();
      // snow cap with drips
      ctx.beginPath(); ctx.moveTo(x - w * 0.12, top);
      ctx.lineTo(x + w * 0.12, top);
      const sy = top + hgt * 0.32;
      ctx.quadraticCurveTo(x + w * 0.24, top + hgt * 0.18, x + w * 0.3, sy);
      for (let i = 6; i >= -6; i--) { const px = x + (i / 6) * w * 0.3; ctx.lineTo(px, sy - (i % 2 ? hgt * 0.07 : -hgt * 0.04) - Math.abs(i) * hgt * 0.01); }
      ctx.quadraticCurveTo(x - w * 0.24, top + hgt * 0.18, x - w * 0.12, top);
      ctx.fillStyle = vgrad(ctx, top, sy, [[0, '#ffffff'], [1, '#dce6f2']]); ctx.fill();
      ctx.fillStyle = 'rgba(120,140,180,0.25)';
      ctx.beginPath(); ctx.moveTo(x + w * 0.02, top); ctx.lineTo(x + w * 0.12, top); ctx.quadraticCurveTo(x + w * 0.24, top + hgt * 0.18, x + w * 0.3, sy); ctx.lineTo(x + w * 0.08, sy); ctx.fill();
    }
    // mist between ranges
    ctx.fillStyle = vgrad(ctx, yb - amp * 0.3, yb + hgt * 0.1, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.45)']]);
    ctx.fillRect(x0, yb - amp * 0.3, x1 - x0, amp * 0.3 + hgt * 0.1);
  }
}

/** Horizontal soft mist band. */
export function mist(ctx, x, y, w, hh, color = '#ffffff', a = 0.5) {
  ctx.fillStyle = vgrad(ctx, y - hh, y + hh, [[0, rgba(color, 0)], [0.5, rgba(color, a)], [1, rgba(color, 0)]]);
  ctx.fillRect(x, y - hh, w, hh * 2);
}

/** Golden kasumi (stylised mist) bands, as on byōbu screens. */
export function kasumi(ctx, x, y, len, th, a = 0.55, col = '#f2d27a') {
  ctx.save();
  ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(0, y - th, 0, y + th);
  g.addColorStop(0, shade(col, 0.25)); g.addColorStop(1, shade(col, -0.15));
  ctx.fillStyle = g;
  roundRect(ctx, x, y - th / 2, len, th, th / 2); ctx.fill();
  roundRect(ctx, x + len * 0.18, y - th * 1.35, len * 0.5, th * 0.9, th * 0.45); ctx.fill();
  ctx.strokeStyle = rgba(shade(col, -0.35), 0.6); ctx.lineWidth = Math.max(0.8, th * 0.06);
  roundRect(ctx, x, y - th / 2, len, th, th / 2); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ vegetation

/** Recursive branch structure; returns tip points [{x,y,a,d}]. Draws tapered limbs. */
export function branches(ctx, x, y, ang, len, wid, depth, R, col, o = {}, tips = []) {
  const bend = (R() - 0.5) * len * 0.35;
  const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
  ctx.fillStyle = col;
  limb(ctx, x, y, ex, ey, wid, wid * 0.62, bend);
  ctx.fill();
  if (o.light && wid > 1.5) {
    ctx.fillStyle = o.light;
    limb(ctx, x - wid * 0.12, y - wid * 0.08, ex - wid * 0.08, ey - wid * 0.06, wid * 0.35, wid * 0.2, bend);
    ctx.fill();
  }
  if (depth <= 0 || wid < 0.8) { tips.push({ x: ex, y: ey, a: ang, d: depth }); return tips; }
  const kids = o.kids || 2;
  for (let i = 0; i < kids; i++) {
    const spread = (o.spread || 0.55) * (i === 0 ? -1 : 1) * (0.6 + R() * 0.7) + (o.up || 0) * (R() - 0.3) * 0.3;
    const na = ang + spread + (o.droop || 0) * (Math.abs(ang + Math.PI / 2) < 1.2 ? 0 : 0.1);
    branches(ctx, ex, ey, na, len * (0.62 + R() * 0.22), wid * 0.62, depth - 1, R, col, o, tips);
  }
  if (depth > 1 && R() < 0.4) tips.push({ x: ex, y: ey, a: ang, d: depth });
  return tips;
}

/** Cluster of lit blobs (foliage / blossom mass). cols: array of colours. */
export function foliage(ctx, x, y, rx, ry, R, cols, n = 40, o = {}) {
  const sz = o.size || 0.22;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = Math.sqrt(R());
    const px = x + Math.cos(a) * d * rx, py = y + Math.sin(a) * d * ry;
    const lit = (-Math.cos(a) * 0.3 - Math.sin(a) * 0.7) * d;
    const base = cols[Math.floor(R() * cols.length)];
    const amt = clamp(lit * (o.light || 0.22) + (R() - 0.5) * 0.12 - (i < n * 0.3 ? 0.18 : 0), -0.6, 0.6);
    ctx.fillStyle = o.tint && amt < 0 ? mix(base, o.tint, -amt * 1.4) : shade(base, amt);
    const rr = Math.min(rx, ry) * (sz * 0.7 + R() * sz);
    ellipse(ctx, px, py, rr * 1.15, rr * 0.9, R() * 3); ctx.fill();
  }
  if (o.dots) {
    for (let i = 0; i < o.dots; i++) {
      const a = R() * TAU, d = Math.sqrt(R());
      ctx.fillStyle = o.dotCol || '#ffffff';
      ctx.globalAlpha = 0.5 + R() * 0.5;
      circle(ctx, x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry - ry * 0.1, Math.min(rx, ry) * (0.03 + R() * 0.04)); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

/** Snow cap blob on top of an ellipse-ish mass. */
export function snowCap(ctx, x, y, rx, ry, R) {
  ctx.beginPath();
  ctx.moveTo(x - rx, y);
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const u = i / n, px = x - rx + u * rx * 2;
    const py = y - Math.sin(u * Math.PI) * ry - (R() - 0.3) * ry * 0.25;
    ctx.lineTo(px, py);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n, px = x - rx + u * rx * 2;
    ctx.lineTo(px, y - Math.sin(u * Math.PI) * ry * 0.35 + (i % 2 ? ry * 0.18 : 0));
  }
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, y - ry, y, [[0, '#ffffff'], [1, '#d4e0ee']]);
  ctx.fill();
}

/** One niwaki pine pad: flat cloud of needles. */
export function pinePad(ctx, x, y, pw, R, S, q = 2) {
  const ph = pw * 0.3;
  const base = S.pine;
  ctx.fillStyle = shade(base, -0.45);
  ellipse(ctx, x, y + ph * 0.15, pw * 0.5, ph * 0.5); ctx.fill();
  const n = q > 0 ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n * 2 - 1;
    const dome = Math.sqrt(1 - u * u);
    const bx = x + u * pw * 0.42, by = y - dome * ph * 0.35, br = pw * (0.1 + dome * 0.08);
    ctx.fillStyle = vgrad(ctx, by - br * 0.7, by + br * 0.5, [[0, shade(base, 0.22)], [0.5, base], [1, shade(base, -0.3)]]);
    ellipse(ctx, bx, by, br * 1.2, br * 0.65); ctx.fill();
  }
  if (q > 0) {
    ctx.strokeStyle = rgba(shade(base, 0.45), 0.7);
    ctx.lineWidth = Math.max(0.5, pw * 0.006);
    ctx.beginPath();
    const m = q > 1 ? 46 : 22;
    for (let i = 0; i < m; i++) {
      const u = R() * 2 - 1, dome = Math.sqrt(1 - u * u);
      const px = x + u * pw * 0.45, py = y - dome * ph * 0.55 + R() * ph * 0.25;
      const l = pw * (0.03 + R() * 0.03), a = -Math.PI / 2 + u * 0.9 + (R() - 0.5) * 0.6;
      ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    }
    ctx.stroke();
  }
  if (S.snow) snowCap(ctx, x, y - ph * 0.25, pw * 0.46, ph * 0.55, R);
}

/** Cloud-pruned pine (niwaki). (x,y) base, s height, lean -1..1. */
export function pine(ctx, x, y, s, R, S, o = {}) {
  const lean = o.lean || 0, q = o.q == null ? 2 : o.q;
  // trunk as a sequence of joints
  const pts = [[x, y]];
  let px = x, py = y;
  const segs = 6;
  for (let i = 1; i <= segs; i++) {
    px += (lean * 0.11 * Math.cos(i * 1.3) + lean * 0.05 + (R() - 0.5) * 0.1) * s; py -= s * 0.8 / segs;
    pts.push([px, py]);
  }
  const bark = o.bark || '#5a4030';
  // trunk
  for (let i = 0; i < segs; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const w0 = s * 0.085 * (1 - i / segs * 0.7), w1 = s * 0.085 * (1 - (i + 1) / segs * 0.7);
    ctx.fillStyle = hgrad(ctx, Math.min(ax, bx) - w0, Math.max(ax, bx) + w0, [[0, shade(bark, -0.35)], [0.35, shade(bark, 0.15)], [1, shade(bark, -0.5)]]);
    limb(ctx, ax, ay, bx, by, w0, w1, (R() - 0.5) * s * 0.03);
    ctx.fill();
  }
  // bark plates
  ctx.strokeStyle = rgba(shade(bark, -0.6), 0.55); ctx.lineWidth = Math.max(0.6, s * 0.004);
  ctx.beginPath();
  for (let i = 0; i < 18; i++) {
    const k = Math.floor(R() * segs), u = R();
    const ax = lerp(pts[k][0], pts[k + 1][0], u), ay = lerp(pts[k][1], pts[k + 1][1], u);
    const ww = s * 0.05 * (1 - k / segs * 0.75);
    ctx.moveTo(ax - ww * 0.4, ay); ctx.quadraticCurveTo(ax, ay - s * 0.01, ax + ww * 0.3, ay + s * 0.004);
  }
  ctx.stroke();
  // pads: alternating sides, bigger at the bottom
  const pads = [];
  const nP = o.pads || 6;
  for (let i = 0; i < nP; i++) {
    const u = 0.32 + (i / (nP - 1)) * 0.68;
    const k = Math.min(segs - 1, Math.floor(u * segs)), f = u * segs - k;
    const tx = lerp(pts[k][0], pts[k + 1][0], f), ty = lerp(pts[k][1], pts[k + 1][1], f);
    const side = i === nP - 1 ? 0 : (i % 2 ? 1 : -1) * (o.flip ? -1 : 1);
    const reach = s * (0.42 - u * 0.25) * (0.8 + R() * 0.4);
    const ex = tx + side * reach, ey = ty - s * 0.04 + R() * s * 0.03;
    if (side) {
      const bw = s * 0.03 * (1.1 - u * 0.6);
      ctx.fillStyle = shade(bark, -0.15);
      limb(ctx, tx, ty, ex, ey, bw, bw * 0.5, -side * s * 0.04); ctx.fill();
    }
    pads.push([ex, ey - s * 0.02, s * (0.42 - u * 0.2) * (0.85 + R() * 0.3)]);
  }
  pads.push([px, py - s * 0.06, s * 0.2]);
  for (const [ex, ey, pw] of pads) pinePad(ctx, ex, ey, pw, R, S, q);
  return pads;
}

/** Deciduous / blossom tree. kind: 'maple' | 'sakura'. Returns blossom centres. */
export function blossomTree(ctx, x, y, s, R, S, kind = 'sakura', o = {}) {
  const bark = kind === 'sakura' ? '#4a3030' : '#5a4434';
  const q = o.q == null ? 2 : o.q;
  // trunk & limbs
  const trunkTop = [x + (o.lean || 0) * s * 0.12, y - s * 0.42];
  ctx.fillStyle = hgrad(ctx, x - s * 0.06, x + s * 0.06, [[0, shade(bark, -0.4)], [0.4, shade(bark, 0.15)], [1, shade(bark, -0.5)]]);
  limb(ctx, x, y + s * 0.01, trunkTop[0], trunkTop[1], s * 0.1, s * 0.06, s * 0.04 * (o.lean || 0.3));
  ctx.fill();
  // root flare
  ctx.beginPath(); ctx.moveTo(x - s * 0.1, y + s * 0.01); ctx.quadraticCurveTo(x - s * 0.04, y - s * 0.04, x - s * 0.03, y - s * 0.12);
  ctx.lineTo(x + s * 0.03, y - s * 0.12); ctx.quadraticCurveTo(x + s * 0.04, y - s * 0.04, x + s * 0.11, y + s * 0.01); ctx.closePath();
  ctx.fillStyle = shade(bark, -0.2); ctx.fill();
  if (kind === 'sakura') {
    // horizontal lenticels
    ctx.strokeStyle = rgba('#c8a8a0', 0.35); ctx.lineWidth = Math.max(0.6, s * 0.004);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const yy = y - s * (0.05 + R() * 0.35), xx = lerp(x, trunkTop[0], (y - yy) / (s * 0.42)); ctx.moveTo(xx - s * 0.03, yy); ctx.lineTo(xx + s * 0.02, yy); }
    ctx.stroke();
  }
  const tips = [];
  const nb = o.limbs || 4;
  for (let i = 0; i < nb; i++) {
    const a = -Math.PI / 2 + (i / (nb - 1) - 0.5) * (o.width || 2.1) + (R() - 0.5) * 0.3;
    branches(ctx, trunkTop[0], trunkTop[1], a, s * (0.2 + R() * 0.08), s * 0.05, q > 0 ? 3 : 2, R, bark, { spread: 0.5, light: rgba('#ffffff', 0.08) }, tips);
  }
  const masses = [];
  if (S.bare) {
    // winter: fine twigs + snow along limbs
    ctx.strokeStyle = shade(bark, 0.1); ctx.lineWidth = Math.max(0.5, s * 0.003);
    ctx.beginPath();
    for (const tp of tips) for (let k = 0; k < 3; k++) { const a = tp.a + (R() - 0.5) * 1.4, l = s * (0.04 + R() * 0.05); ctx.moveTo(tp.x, tp.y); ctx.lineTo(tp.x + Math.cos(a) * l, tp.y + Math.sin(a) * l); }
    ctx.stroke();
    ctx.fillStyle = '#f4f8ff';
    for (const tp of tips) { ellipse(ctx, tp.x, tp.y - s * 0.004, s * 0.022, s * 0.007, tp.a); ctx.fill(); }
    if (kind === 'sakura' && S.id === 'winter') {
      // a few plum-like early buds for colour
      for (let i = 0; i < 18; i++) { const tp = tips[Math.floor(R() * tips.length)]; ctx.fillStyle = '#e05a7a'; circle(ctx, tp.x + (R() - 0.5) * s * 0.04, tp.y + (R() - 0.5) * s * 0.03, s * 0.005); ctx.fill(); }
    }
    return masses;
  }
  const cols = kind === 'sakura' ? S.sakura : S.maple;
  for (const tp of tips) masses.push([tp.x + (R() - 0.5) * s * 0.05, tp.y - s * 0.02, s * (0.09 + R() * 0.06)]);
  // dark interior pass, then lit pass
  const tint = kind === 'sakura' && (S.id === 'spring') ? '#a8506e' : null;
  const dark = cols.map((c) => (tint ? mix(c, tint, 0.45) : shade(c, -0.32)));
  for (const [mx, my, mr] of masses) foliage(ctx, mx, my + mr * 0.25, mr * 1.1, mr * 0.75, R, dark, q > 0 ? 26 : 8, { size: 0.18 });
  for (const [mx, my, mr] of masses) {
    foliage(ctx, mx, my, mr, mr * 0.72, R, cols, q > 1 ? 64 : q > 0 ? 34 : 12, { size: 0.13, light: 0.3, tint, dots: kind === 'sakura' && S.id === 'spring' && q > 0 ? 14 : 0, dotCol: '#fff6fa' });
  }
  if (kind === 'maple' && q > 0) {
    // individual leaf silhouettes on the outer edge
    for (const [mx, my, mr] of masses) {
      for (let k = 0; k < (q > 1 ? 6 : 3); k++) {
        const a = R() * TAU;
        ctx.fillStyle = shade(cols[k % cols.length], (R() - 0.3) * 0.3);
        mapleLeafPath(ctx, mx + Math.cos(a) * mr * 0.95, my + Math.sin(a) * mr * 0.7, mr * 0.16, R() * TAU); ctx.fill();
      }
    }
  }
  return masses;
}

/** Bamboo stalk with nodes and leaves. */
export function bamboo(ctx, x, y, hgt, wid, R, o = {}) {
  const col = o.col || '#6aa048', lean = o.lean || 0;
  const tx = x + lean * hgt;
  ctx.fillStyle = hgrad(ctx, x - wid, x + wid, [[0, shade(col, -0.35)], [0.35, shade(col, 0.25)], [0.7, col], [1, shade(col, -0.4)]]);
  ctx.beginPath();
  ctx.moveTo(x - wid / 2, y); ctx.lineTo(tx - wid * 0.4, y - hgt); ctx.lineTo(tx + wid * 0.4, y - hgt); ctx.lineTo(x + wid / 2, y); ctx.closePath();
  ctx.fill();
  const seg = wid * (5 + R() * 2);
  ctx.strokeStyle = shade(col, -0.45); ctx.lineWidth = Math.max(0.6, wid * 0.16);
  ctx.beginPath();
  for (let yy = y - seg; yy > y - hgt; yy -= seg) { const u = (y - yy) / hgt, cx = lerp(x, tx, u); ctx.moveTo(cx - wid * 0.5, yy); ctx.lineTo(cx + wid * 0.5, yy); }
  ctx.stroke();
  ctx.strokeStyle = rgba(shade(col, 0.5), 0.6); ctx.lineWidth = Math.max(0.5, wid * 0.08);
  ctx.beginPath();
  for (let yy = y - seg; yy > y - hgt; yy -= seg) { const u = (y - yy) / hgt, cx = lerp(x, tx, u); ctx.moveTo(cx - wid * 0.45, yy + wid * 0.2); ctx.lineTo(cx + wid * 0.45, yy + wid * 0.2); }
  ctx.stroke();
  if (o.leaves !== false) {
    const lc = o.leafCol || '#5a9a3a';
    for (let i = 0; i < (o.nLeaves || 10); i++) {
      const u = 0.45 + R() * 0.55, cx = lerp(x, tx, u), cy = y - hgt * u;
      const side = R() < 0.5 ? -1 : 1, len = wid * (5 + R() * 4);
      const a = side > 0 ? 0.3 + R() * 0.6 : Math.PI - 0.3 - R() * 0.6;
      ctx.fillStyle = shade(lc, (R() - 0.5) * 0.35);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -len * 0.14, len, 0); ctx.quadraticCurveTo(len * 0.5, len * 0.1, 0, 0); ctx.fill();
      ctx.restore();
    }
  }
}

/** Moss-covered rock. */
export function mossRock(ctx, x, y, rx, ry, R, S, o = {}) {
  const pts = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI;
    const k = 0.8 + R() * 0.35;
    pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k * (i === 0 || i === n - 1 ? 0.1 : 1)]);
  }
  pts.push([x + rx * 0.9, y + ry * 0.12], [x - rx * 0.9, y + ry * 0.12]);
  const stone = o.stone || '#8a8a86';
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(ctx, x + rx * 0.1, y + ry * 0.1, rx * 1.15, ry * 0.22); ctx.fill();
  blob(ctx, pts, 0.4);
  ctx.fillStyle = vgrad(ctx, y - ry, y, [[0, shade(stone, 0.25)], [0.6, stone], [1, shade(stone, -0.4)]]);
  ctx.fill();
  ctx.save(); ctx.clip();
  // facets
  ctx.strokeStyle = rgba(shade(stone, -0.5), 0.45); ctx.lineWidth = Math.max(0.6, rx * 0.02);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) { const sx = x + (R() - 0.5) * rx * 1.4; ctx.moveTo(sx, y - ry * (0.2 + R() * 0.8)); ctx.lineTo(sx + (R() - 0.5) * rx * 0.4, y); }
  ctx.stroke();
  ctx.fillStyle = vgrad(ctx, y - ry, y, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.3)']]);
  ctx.fillRect(x + rx * 0.1, y - ry * 1.2, rx * 1.2, ry * 1.4);
  // moss on top
  if (o.moss !== false) {
    const mc = S.snow ? ['#ffffff', '#e6eef8', '#d0dcea'] : [S.moss, shade(S.moss, 0.2), shade(S.moss, -0.15)];
    foliage(ctx, x - rx * 0.1, y - ry * 0.85, rx * 0.8, ry * 0.35, R, mc, 24, { size: 0.3, light: 0.2 });
  }
  ctx.restore();
}

// ------------------------------------------------------------------ architecture

/**
 * Japanese tiled roof (front elevation). cx centre, yE eave line y, hw half width
 * at the eave, rh roof height. o: { tile, ridgeHW (0..1 of hw), flare, snow, shachi, gable:'chidori'|'kara'|null, fascia, depth }
 */
export function jpRoof(ctx, cx, yE, hw, rh, o = {}) {
  const tile = o.tile || '#3e4656';
  const flare = (o.flare == null ? 0.12 : o.flare) * hw;
  const rhw = (o.ridgeHW == null ? 0.55 : o.ridgeHW) * hw;
  const yR = yE - rh;
  const lift = rh * 0.28;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(cx - hw - flare, yE - lift);
    ctx.quadraticCurveTo(cx - hw * 0.7, yE + rh * 0.06, cx, yE + rh * 0.05);
    ctx.quadraticCurveTo(cx + hw * 0.7, yE + rh * 0.06, cx + hw + flare, yE - lift);
    ctx.quadraticCurveTo(cx + hw * 0.8, yE - rh * 0.3, cx + rhw, yR);
    ctx.lineTo(cx - rhw, yR);
    ctx.quadraticCurveTo(cx - hw * 0.8, yE - rh * 0.3, cx - hw - flare, yE - lift);
    ctx.closePath();
  };
  // eave shadow underneath
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.92, yE); ctx.lineTo(cx + hw * 0.92, yE); ctx.lineTo(cx + hw * 0.86, yE + rh * 0.3); ctx.lineTo(cx - hw * 0.86, yE + rh * 0.3); ctx.fill();
  // fascia underside (white plaster for castles)
  if (o.fascia) {
    ctx.beginPath();
    ctx.moveTo(cx - hw - flare, yE - lift);
    ctx.quadraticCurveTo(cx - hw * 0.7, yE + rh * 0.06, cx, yE + rh * 0.05);
    ctx.quadraticCurveTo(cx + hw * 0.7, yE + rh * 0.06, cx + hw + flare, yE - lift);
    ctx.lineTo(cx + hw + flare * 0.7, yE - lift + rh * 0.14);
    ctx.quadraticCurveTo(cx + hw * 0.7, yE + rh * 0.2, cx, yE + rh * 0.19);
    ctx.quadraticCurveTo(cx - hw * 0.7, yE + rh * 0.2, cx - hw - flare * 0.7, yE - lift + rh * 0.14);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, yE, yE + rh * 0.2, [[0, o.fascia], [1, shade(o.fascia, -0.3)]]); ctx.fill();
  }
  path();
  ctx.fillStyle = vgrad(ctx, yR, yE, [[0, shade(tile, 0.18)], [0.6, tile], [1, shade(tile, -0.3)]]);
  ctx.fill();
  ctx.save(); path(); ctx.clip();
  // tile rows (marugawara): vertical ribs converging slightly
  const n = Math.max(8, Math.round(hw * 2 / Math.max(3, rh * 0.09)));
  ctx.lineWidth = Math.max(0.6, hw * 2 / n * 0.4);
  for (let i = 0; i <= n; i++) {
    const u = i / n - 0.5;
    const bx = cx + u * (hw + flare) * 2, tx = cx + u * rhw * 2.1;
    ctx.strokeStyle = rgba(shade(tile, 0.35), 0.5);
    ctx.beginPath(); ctx.moveTo(tx, yR); ctx.quadraticCurveTo(lerp(tx, bx, 0.6), lerp(yR, yE, 0.55), bx, yE + rh * 0.1); ctx.stroke();
    ctx.strokeStyle = rgba(shade(tile, -0.5), 0.45);
    ctx.beginPath(); ctx.moveTo(tx + ctx.lineWidth * 0.9, yR); ctx.quadraticCurveTo(lerp(tx, bx, 0.6) + ctx.lineWidth * 0.9, lerp(yR, yE, 0.55), bx + ctx.lineWidth * 0.9, yE + rh * 0.1); ctx.stroke();
  }
  // courses
  ctx.strokeStyle = rgba(shade(tile, -0.45), 0.25); ctx.lineWidth = Math.max(0.5, rh * 0.012);
  for (let k = 1; k < 6; k++) { const yy = lerp(yR, yE, k / 6); ctx.beginPath(); ctx.moveTo(cx - hw * 1.3, yy + rh * 0.04 * (k / 6)); ctx.quadraticCurveTo(cx, yy + rh * 0.06 * (k / 6), cx + hw * 1.3, yy + rh * 0.04 * (k / 6)); ctx.stroke(); }
  // light sheen on the upper slope
  ctx.fillStyle = vgrad(ctx, yR, yR + rh * 0.4, [[0, 'rgba(255,255,255,0.18)'], [1, 'rgba(255,255,255,0)']]);
  ctx.fillRect(cx - hw * 1.3, yR, hw * 2.6, rh * 0.4);
  if (o.snow) {
    ctx.fillStyle = vgrad(ctx, yR, yE, [[0, '#ffffff'], [1, '#d8e4f0']]);
    ctx.beginPath(); ctx.moveTo(cx - rhw - hw * 0.05, yR);
    ctx.lineTo(cx + rhw + hw * 0.05, yR);
    ctx.quadraticCurveTo(cx + hw * 0.8, yE - rh * 0.3, cx + hw + flare * 0.8, yE - lift - rh * 0.05);
    ctx.quadraticCurveTo(cx + hw * 0.6, yE - rh * 0.12, cx, yE - rh * 0.1);
    ctx.quadraticCurveTo(cx - hw * 0.6, yE - rh * 0.12, cx - hw - flare * 0.8, yE - lift - rh * 0.05);
    ctx.quadraticCurveTo(cx - hw * 0.8, yE - rh * 0.3, cx - rhw - hw * 0.05, yR);
    ctx.fill();
  }
  ctx.restore();
  // eave edge tiles (row of round end-caps)
  ctx.fillStyle = shade(tile, -0.25);
  const ne = Math.round(n * 1.1);
  for (let i = 0; i <= ne; i++) {
    const u = i / ne;
    const px = lerp(cx - hw - flare, cx + hw + flare, u);
    const k = Math.abs(u - 0.5) * 2;
    const py = yE + rh * 0.05 - (k > 0.7 ? Math.pow((k - 0.7) / 0.3, 2) * (lift + rh * 0.05) : 0);
    circle(ctx, px, py, Math.max(0.8, rh * 0.035)); ctx.fill();
  }
  // ridge
  const rt = Math.max(2, rh * 0.12);
  ctx.fillStyle = vgrad(ctx, yR - rt, yR + rt * 0.3, [[0, shade(tile, 0.1)], [1, shade(tile, -0.45)]]);
  roundRect(ctx, cx - rhw - rt * 0.3, yR - rt, rhw * 2 + rt * 0.6, rt * 1.2, rt * 0.3); ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.25); ctx.fillRect(cx - rhw, yR - rt * 0.85, rhw * 2, rt * 0.18);
  if (o.snow) { ctx.fillStyle = '#f4f8ff'; roundRect(ctx, cx - rhw - rt * 0.3, yR - rt * 1.35, rhw * 2 + rt * 0.6, rt * 0.6, rt * 0.3); ctx.fill(); }
  // onigawara at ridge ends
  for (const sx of [-1, 1]) {
    const ox = cx + sx * (rhw + rt * 0.1);
    ctx.fillStyle = shade(tile, -0.15);
    ctx.beginPath(); ctx.moveTo(ox - rt * 0.6, yR + rt * 0.2); ctx.lineTo(ox - rt * 0.5, yR - rt * 1.5); ctx.quadraticCurveTo(ox + sx * rt * 0.9, yR - rt * 2.1, ox + rt * 0.6, yR - rt * 1.1); ctx.lineTo(ox + rt * 0.6, yR + rt * 0.2); ctx.closePath(); ctx.fill();
    if (o.shachi) shachihoko(ctx, ox + sx * rt * 0.2, yR - rt * 1.0, rt * 4.2, sx);
  }
  // gables
  if (o.gable === 'chidori') {
    const gw = hw * 0.36, gy = yE - rh * 0.1, gt = yE - rh * 0.95;
    ctx.beginPath(); ctx.moveTo(cx - gw * 1.15, gy + rh * 0.04); ctx.quadraticCurveTo(cx - gw * 0.4, gt + rh * 0.3, cx, gt); ctx.quadraticCurveTo(cx + gw * 0.4, gt + rh * 0.3, cx + gw * 1.15, gy + rh * 0.04);
    ctx.lineTo(cx + gw * 0.95, gy + rh * 0.08); ctx.quadraticCurveTo(cx + gw * 0.3, gt + rh * 0.42, cx, gt + rh * 0.14); ctx.quadraticCurveTo(cx - gw * 0.3, gt + rh * 0.42, cx - gw * 0.95, gy + rh * 0.08); ctx.closePath();
    ctx.fillStyle = shade(tile, -0.1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - gw * 0.95, gy + rh * 0.08); ctx.quadraticCurveTo(cx - gw * 0.3, gt + rh * 0.42, cx, gt + rh * 0.14); ctx.quadraticCurveTo(cx + gw * 0.3, gt + rh * 0.42, cx + gw * 0.95, gy + rh * 0.08); ctx.closePath();
    ctx.fillStyle = vgrad(ctx, gt, gy, [[0, o.fascia || '#f2efe6'], [1, shade(o.fascia || '#f2efe6', -0.2)]]); ctx.fill();
    // gegyo ornament (gold)
    ctx.fillStyle = '#d8a83a'; ellipse(ctx, cx, gt + rh * 0.24, gw * 0.12, rh * 0.06); ctx.fill();
    ctx.strokeStyle = '#a07020'; ctx.lineWidth = Math.max(0.5, rh * 0.012); ctx.stroke();
    ctx.strokeStyle = rgba(shade(o.fascia || '#f2efe6', -0.35), 0.5);
    ctx.beginPath(); ctx.moveTo(cx - gw * 0.55, gy + rh * 0.02); ctx.lineTo(cx + gw * 0.55, gy + rh * 0.02); ctx.stroke();
  } else if (o.gable === 'kara') {
    const gw = hw * 0.32, gy = yE + rh * 0.04;
    ctx.beginPath(); ctx.moveTo(cx - gw, gy); ctx.bezierCurveTo(cx - gw * 0.6, gy, cx - gw * 0.5, gy - rh * 0.55, cx, gy - rh * 0.6);
    ctx.bezierCurveTo(cx + gw * 0.5, gy - rh * 0.55, cx + gw * 0.6, gy, cx + gw, gy);
    ctx.lineTo(cx + gw * 0.88, gy + rh * 0.1); ctx.bezierCurveTo(cx + gw * 0.5, gy + rh * 0.05, cx + gw * 0.4, gy - rh * 0.42, cx, gy - rh * 0.45);
    ctx.bezierCurveTo(cx - gw * 0.4, gy - rh * 0.42, cx - gw * 0.5, gy + rh * 0.05, cx - gw * 0.88, gy + rh * 0.1); ctx.closePath();
    ctx.fillStyle = shade(tile, -0.05); ctx.fill();
    ctx.fillStyle = '#d8a83a'; circle(ctx, cx, gy - rh * 0.3, rh * 0.06); ctx.fill();
  }
}

/** Golden shachihoko (tiger-headed carp) on a ridge end, facing inward. */
export function shachihoko(ctx, x, y, s, side = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(-side, 1);
  const g = ctx.createLinearGradient(-s * 0.4, -s, s * 0.4, 0);
  g.addColorStop(0, '#fff0a0'); g.addColorStop(0.45, '#e8b840'); g.addColorStop(1, '#9a6a14');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-s * 0.18, 0);
  ctx.quadraticCurveTo(-s * 0.36, -s * 0.2, -s * 0.24, -s * 0.42); // head
  ctx.quadraticCurveTo(-s * 0.05, -s * 0.55, s * 0.08, -s * 0.6);   // back
  ctx.quadraticCurveTo(s * 0.12, -s * 0.85, s * 0.02, -s * 1.02);   // body up
  ctx.lineTo(s * 0.22, -s * 1.12); ctx.lineTo(s * 0.12, -s * 0.95); ctx.lineTo(s * 0.32, -s * 0.98); // tail fins
  ctx.quadraticCurveTo(s * 0.26, -s * 0.6, s * 0.12, -s * 0.3);
  ctx.quadraticCurveTo(s * 0.1, -s * 0.1, s * 0.16, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a5010'; ctx.lineWidth = Math.max(0.5, s * 0.03); ctx.stroke();
  // scales
  ctx.strokeStyle = rgba('#8a5a10', 0.6); ctx.lineWidth = Math.max(0.4, s * 0.02);
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(s * 0.08, -s * (0.25 + i * 0.13), s * 0.07, 0.2, Math.PI - 0.2); ctx.stroke(); }
  ctx.fillStyle = '#2a1a08'; circle(ctx, -s * 0.2, -s * 0.33, s * 0.035); ctx.fill();
  ctx.fillStyle = '#fff8d0'; circle(ctx, -s * 0.05, -s * 0.8, s * 0.05); ctx.fill();
  ctx.restore();
}

/** Shoji panel: frame + kumiko grid + paper. o: {cols, rows, frame, paper, lit (0..1), glowCol} */
export function shoji(ctx, x, y, w, hh, o = {}) {
  const frame = o.frame || '#6a4a30', paper = o.paper || '#f4ecd8';
  const fw = Math.max(2, Math.min(w, hh) * 0.04);
  ctx.fillStyle = paper;
  ctx.fillRect(x, y, w, hh);
  ctx.fillStyle = vgrad(ctx, y, y + hh, [[0, rgba('#ffffff', 0.25)], [0.5, rgba('#ffffff', 0)], [1, rgba('#7a6040', 0.12)]]);
  ctx.fillRect(x, y, w, hh);
  if (o.lit) {
    ctx.fillStyle = vgrad(ctx, y, y + hh, [[0, rgba(o.glowCol || '#ffd08a', 0.75 * o.lit)], [1, rgba(o.glowCol || '#ffb060', 0.95 * o.lit)]]);
    ctx.fillRect(x, y, w, hh);
  }
  const cols = o.cols || 3, rows = o.rows || 6;
  ctx.fillStyle = shade(frame, 0.12);
  const kw = Math.max(0.8, fw * 0.3);
  for (let i = 1; i < cols; i++) ctx.fillRect(x + (w * i) / cols - kw / 2, y, kw, hh);
  for (let j = 1; j < rows; j++) ctx.fillRect(x, y + (hh * j) / rows - kw / 2, w, kw);
  if (o.koshi) { ctx.fillStyle = vgrad(ctx, y + hh * 0.82, y + hh, [[0, shade(frame, 0.1)], [1, shade(frame, -0.2)]]); ctx.fillRect(x, y + hh * 0.84, w, hh * 0.16); }
  ctx.fillStyle = hgrad(ctx, x, x + w, [[0, shade(frame, -0.2)], [0.5, frame], [1, shade(frame, -0.3)]]);
  ctx.fillRect(x, y, fw, hh); ctx.fillRect(x + w - fw, y, fw, hh);
  ctx.fillStyle = frame;
  ctx.fillRect(x, y, w, fw); ctx.fillRect(x, y + hh - fw, w, fw);
}

/** Stone lantern (kasuga-dōrō). (x,y) base, s height. Returns firebox centre {x,y,r}. */
export function stoneLantern(ctx, x, y, s, R, S, o = {}) {
  const st = o.stone || '#9a978e';
  const lit = o.lit || 0;
  const g = (x0, x1) => hgrad(ctx, x0, x1, [[0, shade(st, 0.2)], [0.45, st], [1, shade(st, -0.45)]]);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ellipse(ctx, x + s * 0.03, y, s * 0.32, s * 0.05); ctx.fill();
  // base (kiso) hexagon
  ctx.fillStyle = g(x - s * 0.2, x + s * 0.2);
  ctx.beginPath(); ctx.moveTo(x - s * 0.22, y); ctx.lineTo(x - s * 0.18, y - s * 0.08); ctx.lineTo(x + s * 0.18, y - s * 0.08); ctx.lineTo(x + s * 0.22, y); ctx.fill();
  // lotus kerb
  ctx.fillStyle = shade(st, 0.05);
  ellipse(ctx, x, y - s * 0.09, s * 0.15, s * 0.025); ctx.fill();
  // pillar (sao)
  ctx.fillStyle = g(x - s * 0.06, x + s * 0.06);
  ctx.fillRect(x - s * 0.055, y - s * 0.48, s * 0.11, s * 0.39);
  ctx.strokeStyle = rgba(shade(st, -0.5), 0.6); ctx.lineWidth = Math.max(0.6, s * 0.008);
  ctx.beginPath(); ctx.moveTo(x - s * 0.06, y - s * 0.3); ctx.lineTo(x + s * 0.06, y - s * 0.3); ctx.stroke();
  // middle platform (chūdai)
  ctx.fillStyle = g(x - s * 0.17, x + s * 0.17);
  ctx.beginPath(); ctx.moveTo(x - s * 0.08, y - s * 0.48); ctx.lineTo(x - s * 0.17, y - s * 0.55); ctx.lineTo(x + s * 0.17, y - s * 0.55); ctx.lineTo(x + s * 0.08, y - s * 0.48); ctx.fill();
  ctx.fillRect(x - s * 0.17, y - s * 0.59, s * 0.34, s * 0.04);
  // firebox (hibukuro)
  const fy = y - s * 0.68;
  ctx.fillStyle = g(x - s * 0.13, x + s * 0.13);
  ctx.fillRect(x - s * 0.12, y - s * 0.78, s * 0.24, s * 0.19);
  // window: deer / moon openings
  ctx.fillStyle = lit ? mix('#ffcf6a', '#fff2c0', 0.4) : '#2a2622';
  ctx.fillRect(x - s * 0.07, y - s * 0.75, s * 0.14, s * 0.13);
  ctx.fillStyle = g(x - s * 0.13, x + s * 0.13);
  ctx.fillRect(x - s * 0.008, y - s * 0.75, s * 0.016, s * 0.13);
  if (lit) {
    ctx.fillStyle = rgba('#fff6d0', 0.8);
    circle(ctx, x, fy, s * 0.03); ctx.fill();
  }
  // roof (kasa) with warabi curls
  ctx.fillStyle = g(x - s * 0.3, x + s * 0.3);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y - s * 0.8);
  ctx.quadraticCurveTo(x - s * 0.18, y - s * 0.84, x - s * 0.05, y - s * 0.95);
  ctx.lineTo(x + s * 0.05, y - s * 0.95);
  ctx.quadraticCurveTo(x + s * 0.18, y - s * 0.84, x + s * 0.3, y - s * 0.8);
  ctx.quadraticCurveTo(x + s * 0.34, y - s * 0.84, x + s * 0.32, y - s * 0.87);
  ctx.lineTo(x + s * 0.28, y - s * 0.77); ctx.lineTo(x - s * 0.28, y - s * 0.77);
  ctx.lineTo(x - s * 0.32, y - s * 0.87);
  ctx.quadraticCurveTo(x - s * 0.34, y - s * 0.84, x - s * 0.3, y - s * 0.8);
  ctx.fill();
  // jewel (hōju)
  ctx.fillStyle = g(x - s * 0.05, x + s * 0.05);
  ctx.fillRect(x - s * 0.04, y - s * 0.98, s * 0.08, s * 0.03);
  ctx.beginPath(); ctx.moveTo(x, y - s * 1.09); ctx.quadraticCurveTo(x + s * 0.06, y - s * 1.02, x + s * 0.045, y - s * 0.985); ctx.lineTo(x - s * 0.045, y - s * 0.985); ctx.quadraticCurveTo(x - s * 0.06, y - s * 1.02, x, y - s * 1.09); ctx.fill();
  // moss / lichen speckles
  ctx.fillStyle = rgba(S.snow ? '#ffffff' : S.moss, 0.55);
  const R2 = rng(Math.floor(x * 7 + y));
  for (let i = 0; i < 14; i++) { ellipse(ctx, x + (R2() - 0.5) * s * 0.5, y - s * (0.78 + R2() * 0.05), s * (0.01 + R2() * 0.02), s * 0.008); ctx.fill(); }
  if (S.snow) {
    ctx.fillStyle = '#f6faff';
    ctx.beginPath(); ctx.moveTo(x - s * 0.3, y - s * 0.81); ctx.quadraticCurveTo(x - s * 0.15, y - s * 0.9, x - s * 0.05, y - s * 0.97); ctx.lineTo(x + s * 0.05, y - s * 0.97); ctx.quadraticCurveTo(x + s * 0.15, y - s * 0.9, x + s * 0.3, y - s * 0.81); ctx.quadraticCurveTo(x, y - s * 0.86, x - s * 0.3, y - s * 0.81); ctx.fill();
    ctx.fillRect(x - s * 0.17, y - s * 0.6, s * 0.34, s * 0.015);
  }
  return { x, y: fy, r: s * 0.07 };
}

/** Paper lantern (chōchin). (x,y) centre, r radius (height = 2.6 r). */
export function paperLantern(ctx, x, y, r, col = '#d8342a', lit = 0, o = {}) {
  const hh = r * (o.tall || 1.3);
  ctx.save();
  if (lit > 0 && !o.noGlow) {
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, x, y, r * 4.5, '#ffb050', 0.4 * lit);
    ctx.globalCompositeOperation = 'source-over';
  }
  const g = ctx.createRadialGradient(x - r * 0.35, y - hh * 0.3, r * 0.1, x, y, r * 1.3);
  const c0 = lit ? mix(col, '#fff0b0', 0.55 * lit) : shade(col, 0.3);
  g.addColorStop(0, c0); g.addColorStop(0.6, lit ? mix(col, '#ffb060', 0.3 * lit) : col); g.addColorStop(1, shade(col, -0.45));
  ctx.fillStyle = g;
  ellipse(ctx, x, y, r, hh); ctx.fill();
  // ribs
  ctx.save(); ellipse(ctx, x, y, r, hh); ctx.clip();
  ctx.strokeStyle = rgba(shade(col, -0.55), 0.45); ctx.lineWidth = Math.max(0.5, r * 0.035);
  ctx.beginPath();
  for (let i = -5; i <= 5; i++) { const yy = y + (i / 6) * hh; const ww = r * Math.sqrt(Math.max(0, 1 - Math.pow(i / 6, 2))); ctx.moveTo(x - ww, yy); ctx.quadraticCurveTo(x, yy + r * 0.08, x + ww, yy); }
  ctx.stroke();
  if (o.band) {
    ctx.fillStyle = rgba(o.band, 0.9);
    ctx.fillRect(x - r, y - hh * 0.12, r * 2, hh * 0.24);
  }
  if (o.mark) {
    // a simple brush mark (painted shape, not text)
    ctx.strokeStyle = rgba('#1a0a0a', 0.75); ctx.lineWidth = r * 0.14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 0.3, y - hh * 0.35); ctx.lineTo(x + r * 0.3, y - hh * 0.35);
    ctx.moveTo(x, y - hh * 0.5); ctx.lineTo(x, y + hh * 0.45);
    ctx.moveTo(x - r * 0.35, y + hh * 0.05); ctx.quadraticCurveTo(x, y - hh * 0.05, x + r * 0.35, y + hh * 0.15);
    ctx.stroke();
  }
  ctx.restore();
  // caps
  ctx.fillStyle = '#1e1410';
  roundRect(ctx, x - r * 0.55, y - hh - r * 0.14, r * 1.1, r * 0.22, r * 0.06); ctx.fill();
  roundRect(ctx, x - r * 0.55, y + hh - r * 0.08, r * 1.1, r * 0.22, r * 0.06); ctx.fill();
  ctx.fillStyle = rgba('#d8b060', 0.6); ctx.fillRect(x - r * 0.5, y - hh - r * 0.06, r, r * 0.04);
  ctx.restore();
}

// ------------------------------------------------------------------ static mood finishing

/** Static mood pass for drawBack: boss glow + smoke, cosmic bleed, haze, vignette. */
export function moodFinish(ctx, w, h, M, seed = 1, o = {}) {
  const U = Math.min(w, h);
  ctx.save();
  if (M.id === 'cosmic' && o.bleed !== false) {
    const L = layer(w, h, ctx);
    cosmicSky(L.x, 0, 0, w, h, seed, U);
    L.x.globalCompositeOperation = 'destination-in';
    const g = L.x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(0,0,0,${o.bleedTop || 0.75})`); g.addColorStop(0.3, 'rgba(0,0,0,0.35)'); g.addColorStop(0.6, 'rgba(0,0,0,0.08)'); g.addColorStop(0.8, 'rgba(0,0,0,0)');
    L.x.fillStyle = g; L.x.fillRect(0, 0, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(L.c, 0, 0);
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    L.free();
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, w * 0.15, h * 0.35, U * 0.7, '#6a2ac0', 0.2, 1, 1);
    sglow(ctx, w * 0.85, h * 0.3, U * 0.7, '#2a6ad0', 0.18, 1, 1);
    sglow(ctx, w * 0.5, h * 0.95, U * 0.8, '#d8a030', 0.1, 0.4, 1);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (M.id === 'boss') {
    ctx.globalCompositeOperation = 'lighter';
    sglow(ctx, 0, h, U * 0.9, '#ff2a10', 0.35, 1, 1);
    sglow(ctx, w, h, U * 0.9, '#ff2a10', 0.35, 1, 1);
    sglow(ctx, w / 2, 0, U * 0.9, '#a01aff', 0.2, 0.6, 1);
    ctx.globalCompositeOperation = 'source-over';
    const sm = smokeSprite('#401018', 11);
    const R = rng(seed + 91);
    for (let i = 0; i < 14; i++) {
      const px = (i / 13) * w + (R() - 0.5) * U * 0.2, r = U * (0.25 + R() * 0.2);
      ctx.globalAlpha = 0.5;
      ctx.drawImage(sm, px - r, h * 0.9 - r * 0.5, r * 2, r);
    }
    ctx.globalAlpha = 1;
  }
  if (M.id === 'storm') { ctx.fillStyle = 'rgba(40,60,90,0.12)'; ctx.fillRect(0, 0, w, h); }
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = vgrad(ctx, h * 0.3, h * 0.92, [[0, rgba(M.haze, 0)], [0.5, rgba(M.haze, M.hazeA)], [1, rgba(M.haze, 0)]]);
  ctx.fillRect(0, h * 0.3, w, h * 0.62);
  ctx.globalCompositeOperation = 'source-over';
  vignette(ctx, w, h, M.id === 'boss' ? '#1a0008' : '#06040c', o.vig != null ? o.vig : (M.id === 'day' ? 0.28 : 0.5));
  ctx.restore();
}

// ------------------------------------------------------------------ per-frame systems (cheap)

const _parts = new Map();
/** Cached Float32Array of n*k random values for a key. */
export function parts(key, n, k, seed) {
  const id = key + '|' + n + '|' + seed;
  let a = _parts.get(id);
  if (a) return a;
  a = new Float32Array(n * k);
  const R = rng(seed * 7919 + n + key.length * 131);
  for (let i = 0; i < a.length; i++) a[i] = R();
  _parts.set(id, a);
  return a;
}

/** Rain streaks over a rect (two depth layers). */
export function rain(ctx, x0, y0, w, h, t, o = {}) {
  const n = o.n || 220, seed = o.seed || 1, U = o.U || 900;
  const P = parts('rain', n, 4, seed);
  const wind = o.wind != null ? o.wind : 0.25;
  const len = U * (o.len || 0.05), spd = U * (o.speed || 2.2);
  ctx.save();
  ctx.lineCap = 'round';
  for (let li = 0; li < 2; li++) {
    ctx.beginPath();
    const near = li === 1;
    for (let i = li; i < n; i += 2) {
      const px = P[i * 4], py = P[i * 4 + 1], sp = 0.7 + P[i * 4 + 2] * 0.6;
      const L = len * (near ? 1.4 : 0.8) * (0.7 + P[i * 4 + 3] * 0.6);
      const travel = (py * (h + L) + t * spd * sp * (near ? 1.3 : 1)) % (h + L);
      const y = y0 + travel - L;
      const x = x0 + ((px * w + travel * wind) % w);
      ctx.moveTo(x, y); ctx.lineTo(x + L * wind, y + L);
    }
    ctx.strokeStyle = o.color || (near ? 'rgba(205,220,245,0.45)' : 'rgba(170,190,220,0.3)');
    ctx.lineWidth = Math.max(0.8, U * (near ? 0.0022 : 0.0013));
    ctx.stroke();
  }
  ctx.restore();
}

/** Splash rings on the floor during rain. */
export function splashes(ctx, x0, x1, y0, y1, t, U, seed = 1, n = 18) {
  const P = parts('splash', n, 3, seed);
  ctx.save();
  ctx.strokeStyle = 'rgba(210,225,250,0.5)'; ctx.lineWidth = Math.max(0.6, U * 0.0012);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const ph = (t * (1.6 + P[i * 3 + 2]) + P[i * 3] * 7) % 1;
    const k = Math.floor(t * (1.6 + P[i * 3 + 2]) + P[i * 3] * 7);
    const R = rng(k * 31 + i);
    const x = lerp(x0, x1, R()), y = lerp(y0, y1, R());
    const r = U * 0.012 * ph;
    ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.3, 0, 0, TAU);
  }
  ctx.globalAlpha = 0.8;
  ctx.stroke();
  ctx.restore();
}

/** Lightning intensity 0..1 at time t (deterministic). */
export function flash(t, seed = 1) {
  const period = 7.5;
  const k = Math.floor(t / period);
  const R = rng(k * 131 + seed * 17);
  const at = 1 + R() * (period - 2.5);
  const d = t - k * period - at;
  if (d < 0 || d > 0.7) return 0;
  const a = Math.exp(-d * 9) * (d < 0.06 ? d / 0.06 : 1);
  const b = d > 0.18 ? Math.exp(-(d - 0.18) * 12) * 0.8 : 0;
  return clamp(Math.max(a, b));
}
let _bolt = { k: -1, pts: null };
/** Bolt polyline (cached per strike) from (x0,y0) going down len. */
export function boltPoints(t, x0, y0, len, seed = 1) {
  const k = Math.floor(t / 7.5);
  if (_bolt.k !== k || _bolt.x0 !== x0 || _bolt.len !== len) {
    const R = rng(k * 77 + seed);
    const pts = [];
    let x = x0 + (R() - 0.5) * len * 0.8, y = y0;
    const steps = 16;
    const fork = [];
    for (let i = 0; i <= steps; i++) {
      pts.push([x, y]);
      if (i === 6 || i === 10) fork.push([x, y, R() < 0.5 ? -1 : 1]);
      x += (R() - 0.5) * len * 0.14;
      y += len / steps;
    }
    const forks = fork.map(([fx, fy, s]) => { const f = [[fx, fy]]; let xx = fx, yy = fy; for (let j = 0; j < 5; j++) { xx += s * len * (0.03 + R() * 0.04); yy += len / steps * 0.8; f.push([xx, yy]); } return f; });
    _bolt = { k, x0, len, pts, forks };
  }
  return _bolt;
}
export function drawBolt(ctx, B, a, U) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  const line = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
  ctx.strokeStyle = `rgba(160,190,255,${0.35 * a})`; ctx.lineWidth = U * 0.014;
  line(B.pts);
  ctx.strokeStyle = `rgba(240,245,255,${a})`; ctx.lineWidth = U * 0.003;
  line(B.pts);
  ctx.lineWidth = U * 0.0016;
  for (const f of B.forks) line(f);
  ctx.restore();
}
/** Full-screen lightning flash tint. */
export function flashOverlay(ctx, w, h, f, a = 0.35, color = '#cfe0ff') {
  if (f <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(color, f * a);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Falling sakura petals (sprites), drifting with wind. */
export function petals(ctx, w, h, t, U, seed, n = 24, o = {}) {
  const P = parts('petal', n, 5, seed);
  const cols = o.cols || ['#ffc4d6', '#ffd8e4', '#f8a8c0'];
  const sprs = cols.map((c) => petalSprite(c));
  const x0 = o.x0 || 0, ww = o.w || w, y0 = o.y0 || 0, hh = o.h || h;
  const wind = o.wind || 1;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const sp = 0.035 + P[i * 5 + 1] * 0.04;
    const life = (P[i * 5] + t * sp) % 1;
    const x = x0 + ((P[i * 5 + 2] * 1.3 - 0.15) * ww + life * U * 0.5 * wind + Math.sin(t * 1.1 + i * 2.3) * U * 0.03 + ww * 2) % (ww * 1.2) - ww * 0.1;
    const y = y0 + life * (hh + U * 0.1) - U * 0.05;
    const r = U * (0.007 + P[i * 5 + 3] * 0.007) * (o.scale || 1);
    const spin = t * (1 + P[i * 5 + 4] * 2) + i;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(spin * 0.7);
    ctx.scale(1, 0.3 + Math.abs(Math.sin(spin)) * 0.7);
    ctx.globalAlpha = o.a || 0.95;
    ctx.drawImage(sprs[i % sprs.length], -r, -r, r * 2, r * 2);
    ctx.restore();
  }
  ctx.restore();
}

/** Falling maple leaves (tumbling). */
export function leaves(ctx, w, h, t, U, seed, n = 16, o = {}) {
  const P = parts('leaf', n, 5, seed);
  const cols = o.cols || ['#d8341c', '#f06a24', '#f8a028', '#b81c22'];
  const sprs = cols.map((c) => mapleSprite(c));
  const x0 = o.x0 || 0, ww = o.w || w, y0 = o.y0 || 0, hh = o.h || h;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const sp = 0.03 + P[i * 5 + 1] * 0.03;
    const life = (P[i * 5] + t * sp) % 1;
    const sw = Math.sin(t * 1.4 + i * 1.7);
    const x = x0 + ((P[i * 5 + 2] * 1.2 - 0.1) * ww + sw * U * 0.06 + life * U * 0.2 + ww * 2) % (ww * 1.2) - ww * 0.1;
    const y = y0 + life * (hh + U * 0.1) - U * 0.05;
    const r = U * (0.011 + P[i * 5 + 3] * 0.008) * (o.scale || 1);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(sw * 0.9 + i);
    ctx.scale(0.35 + Math.abs(Math.cos(t * 2 + i)) * 0.65, 1);
    ctx.drawImage(sprs[i % sprs.length], -r, -r, r * 2, r * 2);
    ctx.restore();
  }
  ctx.restore();
}

/** Falling snow (two layers, soft discs). */
export function snow(ctx, w, h, t, U, seed, n = 90, o = {}) {
  const P = parts('snow', n, 4, seed);
  const x0 = o.x0 || 0, ww = o.w || w, y0 = o.y0 || 0, hh = o.h || h;
  ctx.save();
  ctx.fillStyle = o.col || '#ffffff';
  for (let li = 0; li < 2; li++) {
    ctx.globalAlpha = li ? 0.9 : 0.55;
    ctx.beginPath();
    for (let i = li; i < n; i += 2) {
      const sp = (li ? 0.07 : 0.04) + P[i * 4 + 1] * 0.03;
      const life = (P[i * 4] + t * sp) % 1;
      const x = x0 + ((P[i * 4 + 2] * ww + Math.sin(t * 0.8 + i) * U * 0.025 + life * U * 0.08 * (o.wind || 1)) % ww + ww) % ww;
      const y = y0 + life * (hh + U * 0.02) - U * 0.01;
      const r = U * (li ? 0.0035 : 0.002) * (0.6 + P[i * 4 + 3] * 0.8) * (o.scale || 1);
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  }
  ctx.restore();
}

/** Fireflies blinking (glow sprites) in a region. */
export function fireflies(ctx, x0, y0, ww, hh, t, U, seed, n = 24, col = '#d8ff7a') {
  const F = parts('ffly', n, 4, seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const spr = glowSprite(col);
  for (let i = 0; i < n; i++) {
    const x = x0 + F[i * 4] * ww + Math.sin(t * 0.4 + i) * U * 0.05 + Math.sin(t * 1.3 + i * 3) * U * 0.01;
    const y = y0 + F[i * 4 + 1] * hh + Math.sin(t * 0.6 + i * 2) * U * 0.03;
    const a = Math.pow(Math.max(0, Math.sin(t * (0.9 + F[i * 4 + 2]) + i * 3)), 2);
    const r = U * 0.014;
    ctx.globalAlpha = a * 0.95; ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = a; ctx.fillStyle = '#ffffe0'; ctx.fillRect(x - U * 0.0012, y - U * 0.0012, U * 0.0024, U * 0.0024);
  }
  ctx.restore();
}

/** Golden dust motes / pollen. */
export function motes(ctx, x0, y0, ww, hh, t, n, seed, U, color = '#fff2d0', a = 0.6) {
  const P = parts('mote', n, 4, seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = x0 + ((P[i * 4] + noise1(t * 0.15 + i, 3) * 0.08 + 1) % 1) * ww;
    const y = y0 + ((P[i * 4 + 1] + t * 0.01 * (P[i * 4 + 2] - 0.3) + 1) % 1) * hh;
    const r = U * (0.0012 + P[i * 4 + 3] * 0.0022);
    ctx.globalAlpha = a * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + i)));
    ctx.fillRect(x, y, r, r);
  }
  ctx.restore();
}

/** Boss smoke drifting along the ground + rising embers. */
export function bossFx(ctx, w, h, t, U, seed, q = 2, o = {}) {
  ctx.save();
  const sm = smokeSprite('#5a1020', 5);
  const P = parts('bsmoke', 5, 4, seed);
  const ns = q === 0 ? 1 : 3;
  for (let i = 0; i < ns; i++) {
    const r = U * (0.18 + P[i * 4 + 2] * 0.12);
    const x = ((P[i * 4] * (w + r * 2) + t * U * (0.02 + P[i * 4 + 3] * 0.03)) % (w + r * 2)) - r;
    const y = h * (0.78 + P[i * 4 + 1] * 0.2) + Math.sin(t * 0.3 + i) * U * 0.02;
    ctx.globalAlpha = o.smokeA || 0.4;
    ctx.drawImage(sm, x - r, y - r * 0.5, r * 2, r);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  const n = q === 0 ? 20 : o.n || 46;
  const E = parts('bember', n, 4, seed);
  const spr = glowSprite('#ff6a20');
  for (let i = 0; i < n; i++) {
    const life = (E[i * 4 + 1] + t * (0.05 + E[i * 4 + 2] * 0.08)) % 1;
    const x = E[i * 4] * w + Math.sin(t * 1.3 + i) * U * 0.02 + life * U * 0.08;
    const y = h * (1.02 - life * 0.95);
    const r = U * (0.0016 + E[i * 4 + 3] * 0.003);
    const a = Math.sin(life * Math.PI) * (0.6 + 0.4 * Math.sin(t * 9 + i * 5));
    ctx.globalAlpha = Math.max(0, a) * 0.8;
    ctx.drawImage(spr, x - r * 4, y - r * 4, r * 8, r * 8);
    ctx.fillStyle = '#ffd890'; ctx.fillRect(x - r * 0.6, y - r * 0.6, r * 1.2, r * 1.2);
  }
  ctx.globalAlpha = 1;
  const p = 0.5 + 0.5 * Math.sin(t * 1.6);
  sglow(ctx, w * 0.1, h, U * 0.35, '#ff2010', 0.12 + p * 0.12, 0.5, 1);
  sglow(ctx, w * 0.9, h, U * 0.35, '#ff2010', 0.12 + (1 - p) * 0.12, 0.5, 1);
  ctx.restore();
}

/** Golden glowing numeral sprite (128 px) with halo. */
export function digitSprite(d) {
  const k = 'd' + d;
  let c = _sprites.get(k);
  if (c) return c;
  c = mkCanvas(128, 128);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,200,72,0.55)'); g.addColorStop(0.4, 'rgba(255,190,60,0.2)'); g.addColorStop(1, 'rgba(255,190,60,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = "bold 58px Georgia, 'Times New Roman', serif";
  const gg = x.createLinearGradient(0, 36, 0, 92);
  gg.addColorStop(0, '#fff6c0'); gg.addColorStop(0.5, '#f0c040'); gg.addColorStop(1, '#b07a18');
  x.lineWidth = 3; x.strokeStyle = 'rgba(120,70,10,0.8)';
  x.strokeText(String(d), 64, 66);
  x.fillStyle = gg; x.fillText(String(d), 64, 66);
  _sprites.set(k, c);
  return c;
}

/** Cosmic: twinkling stars + floating golden numerals 1..9 at the sides. */
export function cosmicFx(ctx, w, h, t, U, seed, n = 14) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const S = parts('cstar', 50, 4, seed);
  const spr = glowSprite('#d8e6ff');
  for (let i = 0; i < 50; i++) {
    const x = S[i * 4] * w, y = Math.pow(S[i * 4 + 1], 1.5) * h * 0.8;
    const a = 0.2 + 0.8 * Math.max(0, Math.sin(t * (0.8 + S[i * 4 + 2] * 2.5) + S[i * 4 + 3] * 40));
    const r = U * (0.003 + S[i * 4 + 2] * 0.005);
    ctx.globalAlpha = a; ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  const G = parts('numer', n, 5, seed);
  for (let i = 0; i < n; i++) {
    const side = G[i * 5] < 0.5 ? G[i * 5] * 0.36 : 0.82 + (G[i * 5] - 0.5) * 0.36;
    const x = side * w + Math.sin(t * 0.25 + i * 2.1) * U * 0.03;
    const span = h * 0.85;
    let y = (h * 0.05 + G[i * 5 + 1] * span - t * U * 0.012 * (0.5 + G[i * 5 + 2])) % span;
    if (y < 0) y += span;
    const s = U * (0.024 + G[i * 5 + 3] * 0.03);
    const a = 0.5 + 0.35 * Math.sin(t * 1.1 + i);
    const spr = digitSprite(1 + Math.floor(G[i * 5 + 4] * 9));
    ctx.globalAlpha = a;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.4 + i) * 0.25);
    ctx.drawImage(spr, -s * 1.6, -s * 1.6, s * 3.2, s * 3.2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Drifting cloud sprites for the sky (cached). Returns array of canvases. */
const _cloudSpr = new Map();
export function cloudSprites(M, U, seed = 1) {
  const k = M.id + '|' + Math.round(U) + '|' + seed;
  let a = _cloudSpr.get(k);
  if (a) return a;
  const cols = { day: ['#ffffff', '#b8c8e0'], dusk: ['#ffc0a0', '#8a4a7a'], night: ['#3a4878', '#141c3c'], storm: ['#5a6474', '#262c38'], boss: ['#5a1428', '#ff4a20'], cosmic: ['#6a4aa0', '#201040'] }[M.id];
  const R = rng(seed * 3 + 11);
  a = [];
  for (let i = 0; i < 3; i++) {
    const s = U * (0.05 + i * 0.015);
    const cv = mkCanvas(Math.ceil(s * 3.3), Math.ceil(s * 1.8));
    const x = cv.getContext('2d');
    cloud(x, s * 1.65, s * 1.6, s, R, cols[0], cols[1], 1);
    a.push(cv);
  }
  _cloudSpr.set(k, a);
  if (_cloudSpr.size > 12) _cloudSpr.delete(_cloudSpr.keys().next().value);
  return a;
}

/** Bird silhouettes flying across (V shape with flapping). */
export function birds(ctx, w, h, t, U, seed, n = 5, o = {}) {
  const P = parts('bird', n, 4, seed);
  ctx.save();
  ctx.strokeStyle = o.col || 'rgba(30,30,40,0.75)'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const sp = U * (0.03 + P[i * 4 + 2] * 0.02);
    const span = w + U * 0.4;
    const x = ((P[i * 4] * span + t * sp) % span) - U * 0.2;
    const y = h * (o.y0 || 0.08) + P[i * 4 + 1] * h * (o.hh || 0.2) + Math.sin(t * 0.7 + i) * U * 0.01;
    const s = U * (0.008 + P[i * 4 + 3] * 0.008);
    const f = Math.sin(t * 7 + i * 2);
    ctx.lineWidth = Math.max(0.8, s * 0.22);
    ctx.beginPath();
    ctx.moveTo(x - s, y - f * s * 0.6); ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.3 - f * s * 0.2, x, y);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.3 - f * s * 0.2, x + s, y - f * s * 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Season/mood weather for an outdoor front layer. o: { seed, quality, mood, season }, region opts
 */
export function weatherFront(ctx, w, h, t, o, opt = {}) {
  const M = moodOf(o), S = seasonOf(o), U = Math.min(w, h), seed = o.seed || 1, q = o.quality == null ? 2 : o.quality;
  const k = q === 0 ? 0.5 : q === 1 ? 0.75 : 1;
  if (M.id === 'storm') {
    if (S.snow) snow(ctx, w, h, t * 1.8, U, seed, Math.round(140 * k), { wind: 4, scale: 1.1 });
    else rain(ctx, 0, 0, w, h, t, { n: Math.round(220 * k), U, seed, wind: 0.32 });
    flashOverlay(ctx, w, h, flash(t, seed), 0.4);
    return;
  }
  if (S.id === 'spring') petals(ctx, w, h, t, U, seed, Math.round((opt.petals || 22) * k), { cols: M.id === 'boss' ? ['#c02a3a', '#801a2a'] : M.id === 'cosmic' ? ['#d8b0ff', '#ffc4e8'] : undefined });
  else if (S.id === 'autumn') leaves(ctx, w, h, t, U, seed, Math.round((opt.leaves || 14) * k));
  else if (S.id === 'winter') snow(ctx, w, h, t, U, seed, Math.round((opt.snow || 100) * k));
  else if (S.id === 'summer' && (M.id === 'night' || M.id === 'dusk')) fireflies(ctx, 0, h * 0.45, w, h * 0.45, t, U, seed + 3, Math.round(20 * k));
  if (M.id === 'boss') bossFx(ctx, w, h, t, U, seed, q);
  if (M.id === 'cosmic') cosmicFx(ctx, w, h, t, U, seed, Math.round(14 * k));
}

/** Multiply-grade a cached canvas context (pixel space) by mood, preserving alpha. */
export function gradeCtx(x, M, k = 1) {
  if (!M.mul) return;
  const cv = x.canvas;
  const tmp = mkCanvas(cv.width, cv.height);
  tmp.getContext('2d').drawImage(cv, 0, 0);
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = vgrad(x, 0, cv.height, k === 1 ? M.mul : M.mul.map(([o, c]) => [o, mix(c, '#ffffff', 1 - k)]));
  x.fillRect(0, 0, cv.width, cv.height);
  if (M.sat) { x.globalCompositeOperation = 'saturation'; x.globalAlpha = M.sat; x.fillStyle = '#808080'; x.fillRect(0, 0, cv.width, cv.height); x.globalAlpha = 1; }
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(tmp, 0, 0);
  x.restore();
}
