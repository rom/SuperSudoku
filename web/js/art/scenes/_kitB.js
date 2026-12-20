// Private helpers (scenesB) for the scenes livingroom, beach and lounge: sprite caches, mood colour grading, sky pieces (clouds, stars,
// nebula, moon), particle systems (rain, embers, fireflies, leaves, mist,
// floating golden numerals), lightning, petals/snow/fireworks and Japanese
// motifs (pines, seasonal trees, seigaiha waves, ink brush shapes).
// Everything is deterministic (seeded) and the per-frame helpers only use
// pre-generated data plus cached sprites, so they stay cheap.
import { rng, clamp, lerp, mix, shade, rgba, hex2rgb, rgb2hex, TAU, noise1, curve } from '../kit.js';

/** Scale unit: big pieces scale with the shorter side, but phones in portrait get a bit more. */
export const unit = (w, h) => Math.min(h / 1000, w / 600);
export const dprOf = (ctx) => { const m = ctx.getTransform(); return Math.hypot(m.a, m.b) || 1; };

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

// ------------------------------------------------------------------ memo

const MEMO = new Map();
/** Memoise a value by key (bounded). */
export function memo(key, make) {
  let v = MEMO.get(key);
  if (v === undefined) {
    v = make();
    MEMO.set(key, v);
    if (MEMO.size > 300) MEMO.delete(MEMO.keys().next().value);
  }
  return v;
}

// ------------------------------------------------------------------ sprites

const SPR = new Map();
/** Cached offscreen sprite of size (sw x sh) device px; draw(ctx, sw, sh) paints it once. */
export function sprite(key, sw, sh, draw) {
  let s = SPR.get(key);
  if (!s) {
    s = makeCanvas(sw, sh);
    draw(s.getContext('2d'), s.width, s.height);
    SPR.set(key, s);
    if (SPR.size > 500) SPR.delete(SPR.keys().next().value);
  }
  return s;
}

// Software canvas rasterisers resample scaled/rotated images slowly, so large
// animated sprites are cached at their exact device size (radius quantised in
// 5 % steps) and blitted unscaled at device-pixel-aligned positions.
const QSPR = new Map();
function qsprite(key, make) {
  let s = QSPR.get(key);
  if (s) { QSPR.delete(key); QSPR.set(key, s); return s; }
  s = make();
  QSPR.set(key, s);
  if (QSPR.size > 900) QSPR.delete(QSPR.keys().next().value);
  return s;
}
const qstep = (v) => Math.max(2, Math.round(Math.exp(Math.round(Math.log(Math.max(2, v)) / 0.05) * 0.05)));
/** Draw a device-pixel sprite unscaled at CSS position (x, y), snapped to the device grid. */
export function blit(ctx, spr, x, y) {
  const d = dprOf(ctx);
  ctx.drawImage(spr, Math.round(x * d) / d, Math.round(y * d) / d, spr.width / d, spr.height / d);
}
/** A puff/smoke sprite rendered at (quantised) device width dw. */
export function puffAt(ctx, x, y, w, color, variant = 0, alpha = 1, aspect = 0.8) {
  if (alpha <= 0.003 || w <= 0) return;
  const d = dprOf(ctx);
  const W = qstep(w * d);
  const spr = qsprite(`pq|${color}|${variant}|${W}|${aspect}`, () => {
    const c = makeCanvas(W, Math.round(W * aspect));
    c.getContext('2d').drawImage(puffSprite(color, variant), 0, 0, c.width, c.height);
    return c;
  });
  const a = ctx.globalAlpha; ctx.globalAlpha = a * alpha;
  blit(ctx, spr, x - spr.width / d / 2, y - spr.height / d / 2);
  ctx.globalAlpha = a;
}

/** Soft round glow sprite (white core -> colour -> transparent). */
export function glowSprite(color, core = 0.0) {
  return sprite(`glow|${color}|${core}`, 128, 128, (c, w) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    if (core > 0) g.addColorStop(0, rgba('#ffffff', core));
    g.addColorStop(core > 0 ? 0.08 : 0, rgba(color, 1));
    g.addColorStop(0.22, rgba(color, 0.5));
    g.addColorStop(0.5, rgba(color, 0.14));
    g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
}
/** Draw a glow of radius r using the sprite (cheap, use 'lighter' for bloom). */
export function glowAt(ctx, x, y, r, color, alpha = 1, core = 0) {
  if (alpha <= 0.003 || r <= 0) return;
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * Math.min(1, alpha);
  const d = dprOf(ctx);
  if (r * d > 20) {
    const R = qstep(r * d);
    const spr = qsprite(`gq|${color}|${core}|${R}`, () => {
      const c = makeCanvas(R * 2, R * 2);
      c.getContext('2d').drawImage(glowSprite(color, core), 0, 0, R * 2, R * 2);
      return c;
    });
    blit(ctx, spr, x - R / d, y - R / d);
  } else ctx.drawImage(glowSprite(color, core), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = a;
}
/** Additive glow (bloom-ish). */
export function bloom(ctx, x, y, r, color, alpha = 1, core = 0) {
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y, r, color, alpha, core);
  ctx.globalCompositeOperation = op;
}

/** Irregular soft puff (smoke, steam, mist, cloud fluff). */
export function puffSprite(color, variant = 0) {
  return sprite(`puff|${color}|${variant}`, 160, 128, (c, w, h) => {
    const r = rng(77 + variant * 13);
    for (let i = 0; i < 9; i++) {
      const x = w * (0.28 + r() * 0.44), y = h * (0.35 + r() * 0.3), rr = h * (0.18 + r() * 0.2);
      const g = c.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, rgba(color, 0.34));
      g.addColorStop(0.5, rgba(color, 0.18));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
  });
}

/** Glowing golden numeral sprite (1-9) for the cosmic mood (the only place scenes draw text). */
export function numeralSprite(n, color = '#ffd36a') {
  return sprite(`num|${n}|${color}`, 128, 128, (c, w) => {
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 84px Georgia, "Times New Roman", serif';
    c.save(); c.shadowColor = color; c.shadowBlur = 26; c.fillStyle = rgba(color, 0.85); c.fillText(String(n), 64, 68); c.restore();
    const g = c.createLinearGradient(0, 30, 0, 100);
    g.addColorStop(0, '#fff8dc'); g.addColorStop(0.5, color); g.addColorStop(1, shade(color, -0.35));
    c.fillStyle = g; c.fillText(String(n), 64, 68);
    c.lineWidth = 1.5; c.strokeStyle = rgba('#fffbe8', 0.8); c.strokeText(String(n), 64, 68);
  });
}

// ------------------------------------------------------------------ colour grading

/** Multiply-grade stops per mood (top -> bottom). */
export const GRADE = {
  day: null,
  dusk: [[0, '#ffd2b0'], [0.6, '#f0a88a'], [1, '#c07a78']],
  night: [[0, '#3a4c98'], [0.55, '#2e3c80'], [1, '#232c60']],
  storm: [[0, '#5e6a7c'], [1, '#434c5a']],
  boss: [[0, '#8a2a5a'], [0.5, '#6a1c3c'], [1, '#4a1026']],
  cosmic: [[0, '#6a48b4'], [0.6, '#4a3488'], [1, '#2e2260']],
};
const _mul = (a, b) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A[0] * B[0] / 255, A[1] * B[1] / 255, A[2] * B[2] / 255); };
/** Apply the mood grade to a single colour (for animated pieces drawn after the cached layer). y01 = vertical position. */
export function mc(hex, mood, y01 = 0.5) {
  const st = GRADE[mood];
  if (!st) return hex;
  let g = st[0][1];
  for (let i = 0; i < st.length - 1; i++) {
    if (y01 >= st[i][0] && y01 <= st[i + 1][0]) { g = mix(st[i][1], st[i + 1][1], (y01 - st[i][0]) / ((st[i + 1][0] - st[i][0]) || 1)); break; }
    if (y01 > st[i + 1][0]) g = st[i + 1][1];
  }
  return _mul(hex, g);
}

const SCRATCH = {};
function scratch(name, cw, ch) {
  let c = SCRATCH[name];
  if (!c || c.width !== cw || c.height !== ch) { c = makeCanvas(cw, ch); SCRATCH[name] = c; }
  return c;
}
/**
 * Draw `world(ctx)` into an offscreen layer, multiply-grade it by `stops`
 * (respecting its alpha, so the sky behind is untouched), then composite.
 */
export function gradedLayer(ctx, w, h, stops, world) {
  const T = ctx.getTransform();
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const W = scratch('W', cw, ch), wc = W.getContext('2d');
  wc.setTransform(1, 0, 0, 1, 0, 0); wc.globalCompositeOperation = 'source-over'; wc.globalAlpha = 1;
  wc.clearRect(0, 0, cw, ch);
  wc.setTransform(T);
  world(wc);
  if (stops) {
    const G = scratch('G', cw, ch), gc = G.getContext('2d');
    gc.setTransform(1, 0, 0, 1, 0, 0); gc.globalCompositeOperation = 'source-over';
    gc.clearRect(0, 0, cw, ch);
    gc.setTransform(T);
    const g = gc.createLinearGradient(0, 0, 0, h);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    gc.fillStyle = g; gc.fillRect(0, 0, w, h);
    gc.setTransform(1, 0, 0, 1, 0, 0);
    gc.globalCompositeOperation = 'destination-in';
    gc.drawImage(W, 0, 0);
    gc.globalCompositeOperation = 'source-over';
    wc.setTransform(1, 0, 0, 1, 0, 0);
    wc.globalCompositeOperation = 'multiply';
    wc.drawImage(G, 0, 0);
    wc.globalCompositeOperation = 'source-over';
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(W, 0, 0);
  ctx.restore();
  wc.setTransform(1, 0, 0, 1, 0, 0);
}

/** Edge vignette. */
export function vignette(ctx, w, h, alpha = 0.5, color = '#000000', inner = 0.45) {
  const r = Math.hypot(w, h) / 2;
  const g = ctx.createRadialGradient(w / 2, h * 0.48, r * inner, w / 2, h * 0.48, r * 1.05);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.7, rgba(color, alpha * 0.55));
  g.addColorStop(1, rgba(color, alpha));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/** Soft additive light pool (ellipse) on a floor. */
export function lightPool(ctx, x, y, rx, ry, color, alpha = 0.5) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, ry / rx);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(color, alpha)); g.addColorStop(0.5, rgba(color, alpha * 0.35)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

/** Diagonal god rays from a point (screen blend). */
export function godRays(ctx, x, y, ang, spread, n, len, color, alpha, rand) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < n; i++) {
    const a = ang + (rand() - 0.5) * spread;
    const wd = len * (0.03 + rand() * 0.07);
    const L = len * (0.7 + rand() * 0.5);
    const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
    const nx = -Math.sin(a), ny = Math.cos(a);
    const g = ctx.createLinearGradient(x, y, ex, ey);
    const al = alpha * (0.4 + rand() * 0.6);
    g.addColorStop(0, rgba(color, al)); g.addColorStop(0.6, rgba(color, al * 0.45)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + nx * wd * 0.15, y + ny * wd * 0.15);
    ctx.lineTo(ex + nx * wd, ey + ny * wd);
    ctx.lineTo(ex - nx * wd, ey - ny * wd);
    ctx.lineTo(x - nx * wd * 0.15, y - ny * wd * 0.15);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ sky

export function skyFill(ctx, w, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g; ctx.fillRect(0, y0, w, y1 - y0);
}

/** Static star field in rect. */
export function stars(ctx, rand, x, y, w, h, n, u, color = '#ffffff') {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const sx = x + rand() * w, sy = y + Math.pow(rand(), 1.4) * h;
    const r = (0.4 + Math.pow(rand(), 4) * 1.8) * Math.max(0.6, u);
    const a = 0.35 + rand() * 0.65;
    ctx.fillStyle = rgba(rand() < 0.15 ? '#ffd9a8' : rand() < 0.2 ? '#a8c8ff' : color, a);
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
    if (r > 1.6 * u) glowAt(ctx, sx, sy, r * 6, '#cfe0ff', 0.35);
  }
  ctx.restore();
}

/** Cosmic nebula wash (screen blended), plus a dust band and a ringed planet. */
export function nebula(ctx, rand, x, y, w, h, u, opt = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const cols = opt.colors || ['#ff3fa4', '#7a4bff', '#2fd6ff', '#ff8a3d', '#b03cff'];
  for (let i = 0; i < (opt.n || 14); i++) {
    const cx = x + rand() * w, cy = y + rand() * h * 0.9;
    const r = (0.15 + rand() * 0.35) * Math.max(w, h);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const c = cols[i % cols.length];
    const a = (opt.alpha || 0.32) * (0.5 + rand() * 0.5);
    g.addColorStop(0, rgba(c, a)); g.addColorStop(0.45, rgba(c, a * 0.35)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rand() * TAU); ctx.scale(1, 0.35 + rand() * 0.5); ctx.translate(-cx, -cy);
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  }
  // milky dust band
  ctx.translate(x + w * 0.5, y + h * 0.45); ctx.rotate(-0.35);
  for (let i = 0; i < 260; i++) {
    const px = (rand() - 0.5) * Math.max(w, h) * 1.4, py = (rand() + rand() + rand() - 1.5) * h * 0.12;
    const r = u * (2 + rand() * 16);
    glowAt(ctx, px, py, r, rand() < 0.5 ? '#d9c8ff' : '#ffc8ec', 0.08 + rand() * 0.1);
  }
  ctx.restore();
}

/** Planet with rings (for cosmic skies). */
export function planet(ctx, x, y, r, base = '#7a5cff', ring = '#ffd6a0', tilt = -0.25) {
  ctx.save();
  const ringPath = (front) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.1, r * 0.48, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
    ctx.lineWidth = r * 0.16; ctx.strokeStyle = rgba(ring, 0.55); ctx.stroke();
    ctx.lineWidth = r * 0.05; ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.stroke();
    ctx.restore();
  };
  ringPath(false);
  glowAt(ctx, x, y, r * 2.4, base, 0.35);
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
  g.addColorStop(0, shade(base, 0.55)); g.addColorStop(0.5, base); g.addColorStop(1, shade(base, -0.75));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = rgba(i % 2 ? '#ffffff' : '#000000', 0.07);
    ctx.fillRect(x - r, y - r + (i / 6) * r * 2 + r * 0.12, r * 2, r * 0.14);
  }
  ctx.restore();
  ringPath(true);
  ctx.restore();
}

/** Moon with craters and glow. */
export function moon(ctx, x, y, r, color = '#f4f0dc', glowCol = '#cfe0ff', glowA = 0.5) {
  glowAt(ctx, x, y, r * 7, glowCol, glowA * 0.5);
  glowAt(ctx, x, y, r * 2.6, glowCol, glowA);
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, shade(color, 0.3)); g.addColorStop(1, shade(color, -0.12));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  const cr = [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.17], [-0.05, 0.4, 0.12], [0.35, -0.35, 0.1], [-0.45, 0.25, 0.08]];
  cr.forEach(([cx, cy, rr]) => { ctx.fillStyle = rgba(shade(color, -0.3), 0.35); ctx.beginPath(); ctx.arc(x + cx * r, y + cy * r, rr * r, 0, TAU); ctx.fill(); });
}

/** Painterly cumulus cloud. s = size. Colours: light top, body, shadow underside. */
export function cloud(ctx, rand, x, y, s, light, body, dark, flat = 0.55) {
  const puffs = [];
  const n = 6 + Math.floor(rand() * 5);
  for (let i = 0; i < n; i++) {
    const px = (i / (n - 1) - 0.5) * s * 2;
    const top = Math.sin((i / (n - 1)) * Math.PI);
    puffs.push([x + px + (rand() - 0.5) * s * 0.2, y - top * s * (0.25 + rand() * 0.35), s * (0.28 + top * 0.32 + rand() * 0.12)]);
  }
  const lay = (dx, dy, k, col, a) => {
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath();
    puffs.forEach(([px, py, r]) => { ctx.moveTo(px + dx + r * k, py + dy); ctx.arc(px + dx, py + dy, r * k, 0, TAU); });
    ctx.fill();
  };
  ctx.save();
  // flat bottom
  ctx.beginPath(); ctx.rect(x - s * 2, y - s * 2, s * 4, s * 2 + s * 0.22 * flat * 2); ctx.clip();
  lay(0, s * 0.08, 1.02, dark, 0.9);
  lay(-s * 0.04, -s * 0.02, 0.94, body, 0.95);
  lay(-s * 0.08, -s * 0.12, 0.72, light, 0.85);
  lay(-s * 0.1, -s * 0.18, 0.45, shade(light, 0.4), 0.5);
  ctx.restore();
}

/** Soft, volumetric cloud mass built from puff sprites: dark underside, lit top. */
export function softCloud(ctx, rand, x, y, s, light, dark, opt = {}) {
  const n = opt.n || 9;
  const a0 = ctx.globalAlpha;
  for (let i = 0; i < n; i++) {
    const px = x + (rand() - 0.5) * s * 2.4, py = y + (rand() - 0.5) * s * 0.5;
    const sw = s * (1.2 + rand() * 1.2), sh = sw * 0.8;
    ctx.globalAlpha = a0 * (opt.alpha || 1);
    ctx.drawImage(puffSprite(dark, i % 4), px - sw / 2, py - sh / 2, sw, sh);
    ctx.drawImage(puffSprite(dark, (i + 1) % 4), px - sw / 2, py - sh / 2, sw, sh);
    ctx.globalAlpha = a0 * (opt.alpha || 1) * (opt.lit || 0.8);
    ctx.drawImage(puffSprite(light, (i + 2) % 4), px - sw * 0.42, py - sh * 0.62, sw * 0.8, sh * 0.7);
  }
  ctx.globalAlpha = a0;
}

/** Layer of distant stratus streaks. */
export function streaks(ctx, rand, w, y0, y1, n, color, a, u) {
  for (let i = 0; i < n; i++) {
    const x = rand() * w, y = lerp(y0, y1, rand()), len = u * (120 + rand() * 380), th = u * (3 + rand() * 9);
    const g = ctx.createLinearGradient(x - len, 0, x + len, 0);
    g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.5, rgba(color, a * (0.4 + rand() * 0.6))); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, len, th, 0, 0, TAU); ctx.fill();
  }
}

// ------------------------------------------------------------------ lightning

const hash = (n, s = 0) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Lightning schedule. Returns { f: flash 0..1, k: strike id, bolt: 0..1 visibility, x: 0..1 position }. */
export function lightning(t, seed = 1, period = 7) {
  const k = Math.floor(t / period);
  const start = k * period + hash(k, seed) * period * 0.55;
  const d = t - start;
  let f = 0;
  if (d >= 0 && d < 1.2) {
    f = Math.max(d < 0.07 ? 1 : 0, Math.exp(-(d - 0.07) * 9) * (d >= 0.07 ? 0.8 : 0));
    if (d > 0.16 && d < 0.26) f = Math.max(f, 0.85);
    f = Math.max(f, d > 0.26 ? Math.exp(-(d - 0.26) * 7) * 0.6 : 0);
  }
  return { f: clamp(f), k, bolt: d >= 0 && d < 0.32 ? 1 : 0, x: 0.12 + hash(k, seed + 5) * 0.76, side: hash(k, seed + 9) };
}
/** Draw a branching bolt from (x, y0) down to y1. */
export function drawBolt(ctx, x, y0, y1, k, u, alpha = 1, color = '#dfe8ff') {
  const r = rng(k * 7919 + 13);
  const segs = 14;
  const pts = [[x, y0]];
  let cx = x;
  for (let i = 1; i <= segs; i++) { cx += (r() - 0.5) * u * 70; pts.push([cx, lerp(y0, y1, i / segs)]); }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const stroke = (lw, col, a) => {
    ctx.strokeStyle = rgba(col, a * alpha); ctx.lineWidth = lw;
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
    for (let b = 0; b < 3; b++) {
      const i0 = 2 + Math.floor(r() * (segs - 5));
      let bx = pts[i0][0], by = pts[i0][1];
      ctx.beginPath(); ctx.moveTo(bx, by);
      const dir = r() < 0.5 ? -1 : 1;
      for (let j = 0; j < 4; j++) { bx += dir * u * (10 + r() * 30); by += u * (15 + r() * 25); ctx.lineTo(bx, by); }
      ctx.lineWidth = lw * 0.5; ctx.stroke();
    }
  };
  stroke(u * 14, color, 0.18);
  stroke(u * 5, color, 0.5);
  stroke(u * 1.8, '#ffffff', 1);
  ctx.restore();
}
export function drawFlash(ctx, w, h, f, color = '#cfd8ff') {
  if (f <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(color, f * 0.28);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// ------------------------------------------------------------------ particles

/** Rain streaks (two depth layers) + optional splashes on a floor band. */
export function rain(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 220;
  const P = memo(`rain|${n}|${opt.seed || 1}`, () => {
    const r = rng(opt.seed || 1);
    return Array.from({ length: n }, () => ({ x: r(), p: r(), s: 0.7 + r() * 0.6, z: r() }));
  });
  const ang = opt.angle == null ? 0.22 : opt.angle;
  const dx = Math.sin(ang), dy = Math.cos(ang);
  const span = h * 1.15;
  ctx.save();
  if (opt.clip) opt.clip(ctx);
  ctx.lineCap = 'round';
  for (let layer = 0; layer < 2; layer++) {
    ctx.beginPath();
    const near = layer === 1;
    for (let i = layer; i < n; i += 2) {
      const d = P[i];
      const sp = (near ? 1.5 : 1.0) * d.s;
      const yy = ((d.p + t * sp) % 1) * span - h * 0.08;
      const len = u * (near ? 46 : 26) * d.s;
      const xx = ((d.x * (w + h * dx)) - yy * dx / dy * 0.9) % (w + 40) - 20;
      ctx.moveTo(xx, yy); ctx.lineTo(xx - dx * len, yy - dy * len);
    }
    ctx.strokeStyle = rgba(opt.color || '#c8d6ea', (near ? 0.42 : 0.24) * (opt.alpha || 1));
    ctx.lineWidth = u * (near ? 1.9 : 1.1);
    ctx.stroke();
  }
  if (opt.floor) {
    const [fy0, fy1] = opt.floor;
    ctx.beginPath();
    for (let i = 0; i < n * 0.35; i++) {
      const d = P[i];
      const ph = (d.p * 3 + t * 2.2 * d.s) % 1;
      const x = d.x * w, y = lerp(fy0, fy1, d.z);
      const rr = u * (2 + ph * 9) * (0.5 + d.z);
      ctx.moveTo(x + rr, y); ctx.ellipse(x, y, rr, rr * 0.3, 0, 0, TAU);
    }
    ctx.strokeStyle = rgba(opt.color || '#c8d6ea', 0.22 * (opt.alpha || 1));
    ctx.lineWidth = u * 1.2; ctx.stroke();
  }
  ctx.restore();
}

/** Rising embers (boss mood). */
export function embers(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 40;
  const P = memo(`emb|${n}|${opt.seed || 3}`, () => { const r = rng(opt.seed || 3); return Array.from({ length: n }, () => ({ x: r(), p: r(), s: 0.4 + r() * 0.8, w: r() * 6, sz: 0.5 + r() })); });
  const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  const col = opt.color || '#ff5a2a';
  for (const d of P) {
    const k = (d.p + t * 0.08 * d.s) % 1;
    const x = d.x * w + Math.sin(t * 0.9 + d.w) * u * 30 + k * u * 60;
    const y = h * (1.02 - k * (opt.rise || 0.9));
    const a = Math.sin(k * Math.PI) * (0.6 + 0.4 * Math.sin(t * 7 + d.w * 3));
    glowAt(ctx, x, y, u * 9 * d.sz, col, a * 0.9, 0.9);
  }
  ctx.globalCompositeOperation = op;
}

/** Fireflies wandering in a region (x0,x1,y0,y1 in px). */
export function fireflies(ctx, t, u, region, opt = {}) {
  const n = opt.n || 24;
  const P = memo(`ff|${n}|${opt.seed || 5}`, () => { const r = rng(opt.seed || 5); return Array.from({ length: n }, () => ({ x: r(), y: r(), a: r() * 10, b: r() * 10, s: 0.3 + r() * 0.5, bl: r() * 6 })); });
  const [x0, x1, y0, y1] = region;
  const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  for (const d of P) {
    const x = x0 + (x1 - x0) * (d.x + 0.06 * Math.sin(t * d.s + d.a) + 0.03 * Math.sin(t * d.s * 2.3 + d.b));
    const y = y0 + (y1 - y0) * (d.y + 0.08 * Math.sin(t * d.s * 0.8 + d.b));
    const bl = Math.max(0, Math.sin(t * 1.3 + d.bl * 2)) ** 3;
    const a = (0.25 + 0.75 * bl) * (opt.alpha || 1);
    glowAt(ctx, x, y, u * (opt.size || 18), opt.color || '#d8ff6a', a, 0.9);
  }
  ctx.globalCompositeOperation = op;
}

/** Leaf sprite (almond leaf with midrib). */
export function leafSprite(color, kind = 0) {
  return sprite(`leaf|${color}|${kind}`, 64, 40, (c, w, h) => {
    c.translate(4, h / 2);
    const L = w - 8, W = h * (kind === 1 ? 0.42 : 0.32);
    c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(L * 0.3, -W, L * 0.75, -W * 0.8, L, 0);
    c.bezierCurveTo(L * 0.75, W * 0.8, L * 0.3, W, 0, 0);
    const g = c.createLinearGradient(0, -W, 0, W);
    g.addColorStop(0, shade(color, 0.25)); g.addColorStop(1, shade(color, -0.3));
    c.fillStyle = g; c.fill();
    c.strokeStyle = rgba(shade(color, -0.45), 0.7); c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(L * 0.92, 0); c.stroke();
  });
}

/** Falling / blowing leaves. */
export function fallingLeaves(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 16;
  const cols = opt.colors || ['#c8782a', '#d9a23a', '#8a9a2a', '#b04a22'];
  const P = memo(`fl|${n}|${opt.seed || 7}`, () => { const r = rng(opt.seed || 7); return Array.from({ length: n }, () => ({ x: r(), p: r(), s: 0.5 + r() * 0.7, sw: r() * 6, c: Math.floor(r() * 4), sz: 0.6 + r() * 0.8 })); });
  const wind = opt.wind || 0;
  const y0 = opt.y0 == null ? -0.05 : opt.y0, y1 = opt.y1 == null ? 1.0 : opt.y1;
  for (const d of P) {
    const k = (d.p + t * 0.05 * d.s * (1 + wind * 2)) % 1;
    const y = h * lerp(y0, y1, k);
    const x = ((d.x * w + Math.sin(t * 1.1 * d.s + d.sw) * u * 50 + k * wind * w * 0.8) % (w + 60) + w + 60) % (w + 60) - 30;
    const rot = Math.sin(t * 1.7 * d.s + d.sw) * 1.4 + d.sw;
    const s = u * 22 * d.sz;
    const flip = Math.cos(t * 2.3 * d.s + d.sw);
    const a = Math.min(1, (1 - k) * 4) * (opt.alpha || 1);
    if (a <= 0) continue;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.35 + 0.65 * Math.abs(flip));
    ctx.drawImage(leafSprite(opt.mood ? mc(cols[d.c % cols.length], opt.mood) : cols[d.c % cols.length], 0), -s / 2, -s * 0.31, s, s * 0.62);
    ctx.restore();
  }
}

/** Drifting mist bank (puff sprites) between y0..y1. */
export function mist(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 8;
  const P = memo(`mist|${n}|${opt.seed || 9}`, () => { const r = rng(opt.seed || 9); return Array.from({ length: n }, () => ({ x: r(), y: r(), s: 0.6 + r() * 0.8, v: r() })); });
  const col = opt.color || '#ffffff';
  const sp = opt.speed == null ? 0.012 : opt.speed;
  for (const d of P) {
    const sw = u * 700 * d.s * (opt.scale || 1), sh = sw * 0.45;
    const x = (((d.x + t * sp * (0.5 + d.s * 0.5)) % 1) * (w + sw * 2)) - sw * 1.5;
    const y = lerp(opt.y0, opt.y1, d.y);
    puffAt(ctx, x + sw / 2, y, sw, col, Math.floor(d.v * 4), opt.alpha == null ? 0.5 : opt.alpha, 0.45);
  }
  ctx.globalAlpha = 1;
}

/** Floating golden numerals 1-9 for the cosmic mood (kept away from the board area). */
export function cosmicNumerals(ctx, w, h, t, u, opt = {}) {
  const n = opt.n || 12;
  const P = memo(`cn|${n}|${opt.seed || 11}`, () => { const r = rng(opt.seed || 11); return Array.from({ length: n }, (_, i) => ({ x: r(), y: r(), s: 0.5 + r(), ph: r() * TAU, sp: 0.2 + r() * 0.4, d: 1 + (i % 9), c: i % 3 })); });
  const cols = opt.colors || ['#ffd36a', '#ffe9a8', '#ffb84a'];
  const y0 = opt.y0 == null ? 0.04 : opt.y0, y1 = opt.y1 == null ? 0.9 : opt.y1;
  const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  for (const d of P) {
    let fx = d.x;
    if (opt.avoidCentre !== false) fx = d.x < 0.5 ? d.x * 0.5 : 0.5 + (d.x - 0.5) * 0.5 + 0.25;
    const x = fx * w + Math.sin(t * d.sp + d.ph) * u * 30;
    const y = h * lerp(y0, y1, d.y) + Math.sin(t * d.sp * 1.3 + d.ph * 2) * u * 24;
    const s = u * 40 * d.s * (opt.scale || 1);
    const a = 0.55 + 0.35 * Math.sin(t * 1.2 + d.ph);
    const dd = dprOf(ctx), S = qstep(s * 2 * dd);
    const spr = qsprite(`cn|${d.d}|${cols[d.c]}|${S}`, () => { const c = makeCanvas(S, S); c.getContext('2d').drawImage(numeralSprite(d.d, cols[d.c]), 0, 0, S, S); return c; });
    ctx.globalAlpha = a * (opt.alpha || 1);
    blit(ctx, spr, x - S / dd / 2, y - S / dd / 2);
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = op;
}

/** Twinkling sparkle stars (pre-generated positions in a region). */
export function twinkles(ctx, t, u, region, opt = {}) {
  const n = opt.n || 30;
  const P = memo(`tw|${n}|${opt.seed || 13}`, () => { const r = rng(opt.seed || 13); return Array.from({ length: n }, () => ({ x: r(), y: r(), ph: r() * TAU, sp: 1 + r() * 3, s: 0.5 + r() })); });
  const [x0, x1, y0, y1] = region;
  const col = opt.color || '#ffffff';
  const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(col, 0.9); ctx.lineCap = 'round';
  for (const d of P) {
    const k = Math.max(0, Math.sin(t * d.sp + d.ph));
    const a = k * k * k * (opt.alpha || 1);
    if (a < 0.03) continue;
    const x = x0 + (x1 - x0) * d.x, y = y0 + (y1 - y0) * (opt.yPow ? Math.pow(d.y, opt.yPow) : d.y);
    const s = u * (opt.size || 10) * d.s * (0.5 + k * 0.5);
    glowAt(ctx, x, y, s * 1.6, col, a * 0.7, 0.8);
    ctx.globalAlpha = a;
    ctx.lineWidth = Math.max(0.7, u * 1.2);
    ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = op;
}

/** Low rolling smoke along the floor (boss) – uses puff sprites. */
export function floorSmoke(ctx, w, h, t, u, opt = {}) {
  mist(ctx, w, h, t, u, { n: opt.n || 7, seed: opt.seed || 21, y0: opt.y0 || h * 0.86, y1: opt.y1 || h * 1.02, color: opt.color || '#3a1030', alpha: opt.alpha || 0.55, speed: opt.speed || 0.01, scale: opt.scale || 0.9 });
}

/** Standard per-mood animated effects behind the board. sky = [y0,y1] region where bolts may be drawn. */
export function moodAnim(ctx, w, h, t, u, mood, opt = {}) {
  if (mood === 'storm' && opt.sky) {
    const L = lightning(t, opt.seed || 1, opt.period || 7);
    if (L.bolt && opt.bolts !== false) {
      const bx = (L.side < 0.5 ? lerp(0.03, 0.3, L.x) : lerp(0.7, 0.97, L.x)) * w;
      drawBolt(ctx, bx, opt.sky[0], opt.sky[1], L.k, u, 1);
    }
    if (L.f > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba('#b8c8ff', L.f * 0.22);
      ctx.fillRect(0, opt.sky[0], w, opt.sky[1] - opt.sky[0]);
      ctx.restore();
    }
  } else if (mood === 'boss') {
    // the ominous under-glow itself is static (bossUnderglow in drawBack); only the embers move
    embers(ctx, w, h, t, u, { n: opt.embers || 36 });
  } else if (mood === 'cosmic') {
    twinkles(ctx, t, u, [0, w, 0, h * 0.7], { n: 26, color: '#fff0c8', size: 9, yPow: 1.6 });
    cosmicNumerals(ctx, w, h, t, u, { n: opt.glyphs || 12 });
  }
}

/** Static red/violet under-glow for the boss mood (draw it in drawBack). */
export function bossUnderglow(ctx, w, h, alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const R = Math.max(w * 0.8, h * 0.42 * 1.8) * 0.75;
  const gr = ctx.createRadialGradient(w / 2, h * 1.04, 0, w / 2, h * 1.04, R);
  gr.addColorStop(0, rgba('#ff2a3a', 0.26 * alpha)); gr.addColorStop(0.5, rgba('#a0186a', 0.09 * alpha)); gr.addColorStop(1, rgba('#300018', 0));
  ctx.fillStyle = gr; ctx.fillRect(0, h * 0.4, w, h * 0.6);
  ctx.restore();
}

/** Standard per-mood foreground (over characters + board). */
export function moodFront(ctx, w, h, t, u, mood, opt = {}) {
  if (mood === 'storm') {
    if (opt.rain !== false) rain(ctx, w, h, t, u, { n: opt.rainN || 200, angle: opt.angle == null ? 0.25 : opt.angle, floor: opt.floor, clip: opt.clip, seed: 3 });
    drawFlash(ctx, w, h, lightning(t, opt.seed || 1, opt.period || 7).f * (opt.flash || 1));
  } else if (mood === 'boss') {
    floorSmoke(ctx, w, h, t, u, { alpha: 0.5, color: '#2a0a24', n: 5, scale: 0.55, y0: h * 0.9 });
  }
}


// ------------------------------------------------------------------ seasons

/** Season palettes for foliage, blossoms and the falling particles. */
export const SEASON = {
  spring: { leaf: '#7fb24a', leaf2: '#a8cf62', bloom: '#ffc2d4', bloom2: '#ff9ab8', grass: '#88b850', fall: ['#ffd0de', '#ffb6cb', '#fff0f4'] },
  summer: { leaf: '#3f8a34', leaf2: '#5fa840', bloom: '#4f9a3a', bloom2: '#2f7428', grass: '#5a9a3a', fall: null },
  autumn: { leaf: '#c8461e', leaf2: '#e8862a', bloom: '#d8521f', bloom2: '#f0a030', grass: '#a89048', fall: ['#d8401c', '#e8742a', '#f0a830', '#b02a1a'] },
  winter: { leaf: '#5a6a5a', leaf2: '#7a8a7a', bloom: '#f4f8ff', bloom2: '#dfe8f4', grass: '#c8d2da', fall: ['#ffffff'] },
};
export const seasonOf = (o) => (o && SEASON[o.season] ? o.season : 'spring');

/** Sakura petal sprite (notched tip). */
export function petalSprite(color) {
  return sprite(`petal|${color}`, 48, 40, (c, w, h) => {
    c.translate(w / 2, h / 2);
    c.beginPath();
    c.moveTo(-18, 0);
    c.bezierCurveTo(-14, -16, 8, -17, 18, -6);
    c.lineTo(12, 0); c.lineTo(18, 6);
    c.bezierCurveTo(8, 17, -14, 16, -18, 0);
    const g = c.createLinearGradient(-18, 0, 18, 0);
    g.addColorStop(0, shade(color, -0.12)); g.addColorStop(0.6, color); g.addColorStop(1, shade(color, 0.4));
    c.fillStyle = g; c.fill();
    c.strokeStyle = rgba(shade(color, -0.3), 0.5); c.lineWidth = 1; c.stroke();
  });
}
/** Momiji (Japanese maple) leaf sprite, 7 lobes. */
export function mapleSprite(color) {
  return sprite(`maple|${color}`, 64, 64, (c, w, h) => {
    c.translate(w / 2, h * 0.56);
    c.beginPath();
    const n = 7;
    for (let i = 0; i <= n * 2; i++) {
      const a = -Math.PI / 2 + (i / (n * 2) - 0.5) * Math.PI * 1.55;
      const k = i % 2 === 0 ? (i === n ? 1 : 0.62 + 0.3 * Math.cos((i - n) / n * 1.6)) : 0.28;
      const r = 28 * k;
      if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r); else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    const g = c.createRadialGradient(0, 0, 2, 0, 0, 30);
    g.addColorStop(0, shade(color, 0.3)); g.addColorStop(1, shade(color, -0.2));
    c.fillStyle = g; c.fill();
    c.strokeStyle = rgba(shade(color, -0.4), 0.6); c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i <= n * 2; i += 2) { const a = -Math.PI / 2 + (i / (n * 2) - 0.5) * Math.PI * 1.55; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 20, Math.sin(a) * 20); }
    c.moveTo(0, 0); c.lineTo(2, 10); c.stroke();
  });
}

/**
 * Seasonal falling particles in a region: petals (spring), maple leaves (autumn),
 * snow (winter). opt: { n, seed, wind, alpha, region:[x0,x1,y0,y1], size, mood }.
 */
export function seasonFall(ctx, w, h, t, u, season, opt = {}) {
  const S = SEASON[season] || SEASON.spring;
  if (!S.fall) return;
  const [x0, x1, y0, y1] = opt.region || [0, w, -h * 0.05, h];
  const n = opt.n || (season === 'winter' ? 70 : 22);
  const P = memo(`sf|${season}|${n}|${opt.seed || 7}`, () => { const r = rng(opt.seed || 7); return Array.from({ length: n }, () => ({ x: r(), p: r(), s: 0.5 + r() * 0.7, sw: r() * 6, c: Math.floor(r() * 4), sz: 0.5 + r() * 0.9 })); });
  const wind = opt.wind == null ? 0.3 : opt.wind;
  const RW = x1 - x0, RH = y1 - y0;
  ctx.save();
  if (opt.clip) opt.clip(ctx);
  if (season === 'winter') {
    ctx.fillStyle = rgba(opt.mood ? mc('#ffffff', opt.mood) : '#ffffff', 0.85 * (opt.alpha || 1));
    ctx.beginPath();
    for (const d of P) {
      const k = (d.p + t * 0.06 * d.s) % 1;
      const y = y0 + RH * k;
      const x = x0 + ((d.x * RW + Math.sin(t * 0.8 * d.s + d.sw) * u * 22 + k * wind * RW * 0.4) % RW + RW) % RW;
      const r = u * (opt.size || 2.6) * d.sz;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  } else {
    const kind = season === 'autumn' ? 'maple' : 'petal';
    for (const d of P) {
      const k = (d.p + t * 0.05 * d.s * (1 + wind)) % 1;
      const y = y0 + RH * k;
      const x = x0 + ((d.x * RW + Math.sin(t * 1.1 * d.s + d.sw) * u * 40 + k * wind * RW * 0.6) % RW + RW) % RW;
      const rot = Math.sin(t * 1.7 * d.s + d.sw) * 1.4 + d.sw + t * 0.6 * (d.s - 0.8);
      const s = u * (opt.size || (kind === 'maple' ? 20 : 11)) * d.sz;
      const flip = Math.cos(t * 2.3 * d.s + d.sw);
      const a = Math.min(1, (1 - k) * 5, k * 8) * (opt.alpha || 1);
      if (a <= 0.02) continue;
      const col = S.fall[d.c % S.fall.length];
      const cc = opt.mood ? mc(col, opt.mood) : col;
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.3 + 0.7 * Math.abs(flip));
      if (kind === 'maple') ctx.drawImage(mapleSprite(cc), -s / 2, -s / 2, s, s);
      else ctx.drawImage(petalSprite(cc), -s / 2, -s * 0.42, s, s * 0.84);
      ctx.restore();
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ fireworks

const FW_COLS = ['#ff5a6a', '#ffd36a', '#7ae0ff', '#c88bff', '#8aff9a', '#ff9a3a', '#ffffff'];
/** Deterministic hanabi fireworks inside region [x0,x1,y0,y1]. */
export function fireworks(ctx, t, u, region, opt = {}) {
  const [x0, x1, y0, y1] = region;
  const period = opt.period || 2.6, n = opt.slots || 3, life = 2.4;
  ctx.save();
  if (opt.clip) opt.clip(ctx);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let s = 0; s < n; s++) {
    const tt = t + s * period / n * 1.37;
    const k = Math.floor(tt / period);
    const local = tt - k * period;
    const r = rng(k * 131 + s * 977 + (opt.seed || 1) * 17);
    const bx = lerp(x0, x1, 0.08 + r() * 0.84), by = lerp(y0, y1, 0.15 + r() * 0.45);
    const col = FW_COLS[Math.floor(r() * FW_COLS.length)], col2 = FW_COLS[Math.floor(r() * FW_COLS.length)];
    const R = u * (opt.size || 70) * (0.6 + r() * 0.6);
    const rise = 0.55;
    if (local < rise) {
      const kk = local / rise;
      const yy = lerp(y1 + (y1 - y0) * 0.2, by, 1 - (1 - kk) * (1 - kk));
      glowAt(ctx, bx, yy, u * 6, '#ffe0a0', 0.8, 0.8);
      continue;
    }
    const e = (local - rise) / life;
    if (e > 1) continue;
    const ex = 1 - Math.pow(1 - Math.min(1, e * 1.6), 3);
    const fade = Math.pow(1 - e, 1.6);
    const rays = 26 + Math.floor(r() * 14);
    const g = u * 26 * e * e;
    ctx.strokeStyle = rgba(col, 0.75 * fade);
    ctx.lineWidth = Math.max(0.8, u * 2.2);
    ctx.beginPath();
    const pts = [];
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + r() * 0.1;
      const rr = R * ex * (0.85 + r() * 0.2);
      const px = bx + Math.cos(a) * rr, py = by + Math.sin(a) * rr + g;
      const tl = R * 0.25 * (1 - e);
      ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(a) * tl, py - Math.sin(a) * tl - g * 0.2);
      pts.push([px, py]);
    }
    ctx.stroke();
    ctx.fillStyle = rgba(col2, 0.9 * fade);
    ctx.beginPath();
    for (const [px, py] of pts) { const rr = u * 2.2 * (0.6 + 0.4 * Math.sin(t * 30 + px)); ctx.moveTo(px + rr, py); ctx.arc(px, py, rr, 0, TAU); }
    ctx.fill();
    if (e < 0.25) glowAt(ctx, bx, by, R * 1.6, col, (0.25 - e) * 2.2);
    if (opt.onFlash && e < 0.2) opt.onFlash(col, (0.2 - e) * 5);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ ink + pattern

/** Tapered brush stroke along a smooth path through pts; width profile: pressure start, taper end. */
export function brush(ctx, pts, wd, color, opt = {}) {
  // sample Catmull-Rom
  const S = [];
  const seg = opt.seg || 8;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < seg; j++) {
      const t = j / seg, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      S.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  S.push(pts[pts.length - 1]);
  const n = S.length;
  const L = [], R = [];
  const head = opt.head == null ? 0.15 : opt.head, tail = opt.tail == null ? 0.5 : opt.tail;
  for (let i = 0; i < n; i++) {
    const a = S[Math.max(0, i - 1)], b = S[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const k = i / (n - 1);
    let wk = 1;
    if (k < head) wk = 0.55 + 0.45 * Math.sin((k / head) * Math.PI / 2);
    if (k > 1 - tail) wk *= Math.max(opt.end || 0.05, 1 - (k - (1 - tail)) / tail);
    const ww = wd * wk / 2;
    L.push([S[i][0] - dy / len * ww, S[i][1] + dx / len * ww]);
    R.push([S[i][0] + dy / len * ww, S[i][1] - dx / len * ww]);
  }
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
}

/** The kanji 氷 ("ice", the kakigōri flag) painted with brush strokes in a box of size s centred at (x, y). */
export function kanjiIce(ctx, x, y, s, color) {
  const P = (pts) => pts.map(([a, b]) => [x + a * s, y + b * s]);
  const W = s * 0.1;
  brush(ctx, P([[-0.32, -0.42], [-0.22, -0.34]]), W * 0.9, color, { head: 0.3, tail: 0.6, end: 0.3 });           // dot
  brush(ctx, P([[0.02, -0.46], [0.03, 0.0], [0.03, 0.36], [-0.06, 0.44]]), W, color, { tail: 0.12, end: 0.2 }); // central hook
  brush(ctx, P([[-0.36, -0.12], [-0.1, -0.14], [-0.2, 0.08], [-0.38, 0.26]]), W * 0.9, color, { tail: 0.4 });     // left
  brush(ctx, P([[0.36, -0.28], [0.12, -0.06]]), W * 0.85, color, { tail: 0.6, end: 0.2 });                        // right upper
  brush(ctx, P([[0.08, -0.1], [0.22, 0.14], [0.42, 0.36]]), W, color, { head: 0.1, tail: 0.25, end: 0.35 });      // right sweep
}

/** Seigaiha (blue ocean waves) pattern filling rect; r = scale radius. */
export function seigaiha(ctx, x, y, w, h, r, c1, c2, lw = 1) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = c1; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = c2; ctx.lineWidth = lw;
  const rows = Math.ceil(h / (r * 0.5)) + 2, cols = Math.ceil(w / (r * 2)) + 2;
  for (let j = 0; j < rows; j++) {
    const cy = y + j * r * 0.5;
    const off = (j % 2) * r;
    for (let i = -1; i < cols; i++) {
      const cx = x + i * r * 2 + off;
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, TAU); ctx.fill();
      for (let q = 1; q <= 3; q++) { ctx.beginPath(); ctx.arc(cx, cy, r * q / 3.3, Math.PI, TAU); ctx.stroke(); }
    }
  }
  ctx.restore();
}

/** Wood-grain filled rect. vertical: grain direction. */
export function woodRect(ctx, x, y, w, h, base, rand, opt = {}) {
  const vert = !!opt.vertical;
  const g = vert ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(base, opt.hi || 0.08)); g.addColorStop(0.5, base); g.addColorStop(1, shade(base, -(opt.lo || 0.18)));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const n = opt.lines || Math.max(4, Math.round((vert ? w : h) / 3));
  ctx.lineWidth = opt.lw || 0.8;
  for (let i = 0; i < n; i++) {
    const k = (i + rand() * 0.8) / n;
    ctx.strokeStyle = rgba(rand() < 0.5 ? shade(base, -0.35) : shade(base, 0.25), 0.18 + rand() * 0.22);
    ctx.beginPath();
    const A = (rand() - 0.5) * (vert ? w : h) * 0.06, f = 0.5 + rand() * 2;
    if (vert) {
      const px = x + k * w;
      ctx.moveTo(px, y);
      for (let yy = 0; yy <= h; yy += Math.max(6, h / 30)) ctx.lineTo(px + Math.sin(yy / h * f * TAU + i) * A, y + yy);
    } else {
      const py = y + k * h;
      ctx.moveTo(x, py);
      for (let xx = 0; xx <= w; xx += Math.max(6, w / 40)) ctx.lineTo(x + xx, py + Math.sin(xx / w * f * TAU + i) * A);
    }
    ctx.stroke();
  }
  if (opt.knots) {
    for (let i = 0; i < opt.knots; i++) {
      const kx = x + rand() * w, ky = y + rand() * h, kr = Math.min(w, h) * (0.08 + rand() * 0.1);
      ctx.strokeStyle = rgba(shade(base, -0.4), 0.35);
      for (let q = 1; q <= 3; q++) { ctx.beginPath(); ctx.ellipse(kx, ky, kr * q * (vert ? 0.5 : 1.6), kr * q * (vert ? 1.6 : 0.5), 0, 0, TAU); ctx.stroke(); }
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ trees

/**
 * Japanese black pine: leaning twisted trunk with flat cloud-pruned needle pads.
 * (x, y) = base, s = height. col: needle colour. snow: draws snow caps.
 */
export function pine(ctx, x, y, s, rand, col = '#2f5a34', opt = {}) {
  const lean = opt.lean == null ? (rand() - 0.5) * 0.6 : opt.lean;
  const bark = opt.bark || '#4a3426';
  const top = [x + lean * s * 0.6, y - s * 0.9];
  const mid = [x + lean * s * 0.1 + (rand() - 0.5) * s * 0.15, y - s * 0.45];
  // trunk
  const tw = s * 0.06;
  ctx.fillStyle = bark;
  ctx.beginPath();
  ctx.moveTo(x - tw, y);
  ctx.quadraticCurveTo(mid[0] - tw * 0.8, mid[1], top[0] - tw * 0.2, top[1]);
  ctx.lineTo(top[0] + tw * 0.2, top[1]);
  ctx.quadraticCurveTo(mid[0] + tw * 0.8, mid[1], x + tw * 1.2, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = Math.max(0.6, tw * 0.15);
  for (let i = 0; i < 4; i++) { ctx.beginPath(); const k = 0.15 + i * 0.2; ctx.moveTo(lerp(x, top[0], k) - tw * 0.5, lerp(y, top[1], k)); ctx.lineTo(lerp(x, top[0], k) + tw * 0.4, lerp(y, top[1], k) - tw * 0.3); ctx.stroke(); }
  // branches + pads
  const pads = [];
  const nb = opt.pads || 5;
  for (let i = 0; i < nb; i++) {
    const k = 0.35 + (i / (nb - 1 || 1)) * 0.65;
    const bx = lerp(x, top[0], k), by = lerp(y, top[1], k);
    const side = i === nb - 1 ? 0 : (i % 2 ? 1 : -1) * (0.6 + rand() * 0.6);
    const ex = bx + side * s * (0.32 - k * 0.15) + lean * s * 0.1, ey = by - s * (0.03 + rand() * 0.05);
    ctx.strokeStyle = bark; ctx.lineWidth = Math.max(1, tw * (1 - k * 0.6)); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + ex) / 2, by - s * 0.06, ex, ey); ctx.stroke();
    pads.push([ex, ey, s * (0.2 - k * 0.07) * (0.85 + rand() * 0.3)]);
  }
  for (const [px, py, pr] of pads) {
    const ry = pr * 0.38;
    // underside shadow, body, lit top
    ctx.fillStyle = shade(col, -0.45);
    ctx.beginPath(); ctx.ellipse(px, py + ry * 0.25, pr * 1.02, ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let j = 0; j < 5; j++) { const a = (j / 4 - 0.5) * 1.8; ctx.moveTo(px + Math.sin(a) * pr * 0.7 + pr * 0.35, py - ry * 0.25); ctx.ellipse(px + Math.sin(a) * pr * 0.7, py - ry * 0.25, pr * 0.38, ry * 0.75, 0, 0, TAU); }
    ctx.fill();
    ctx.fillStyle = shade(col, 0.22);
    ctx.beginPath(); ctx.ellipse(px - pr * 0.15, py - ry * 0.6, pr * 0.6, ry * 0.35, 0, 0, TAU); ctx.fill();
    // needle ticks
    if (opt.detail !== false && pr > 6) {
      ctx.strokeStyle = rgba(shade(col, 0.35), 0.5); ctx.lineWidth = Math.max(0.5, pr * 0.025);
      ctx.beginPath();
      for (let j = 0; j < 14; j++) { const qx = px + (rand() - 0.5) * pr * 1.7, qy = py - ry * (0.2 + rand() * 0.6); ctx.moveTo(qx, qy); ctx.lineTo(qx + pr * 0.06, qy - ry * 0.3); }
      ctx.stroke();
    }
    if (opt.snow) {
      ctx.fillStyle = '#f4f8ff';
      ctx.beginPath(); ctx.ellipse(px - pr * 0.05, py - ry * 0.75, pr * 0.85, ry * 0.4, 0, Math.PI, TAU); ctx.fill();
    }
  }
}

/**
 * Deciduous / flowering tree by season (sakura in spring, green in summer,
 * momiji in autumn, bare with snow in winter). (x, y) base, s height.
 */
export function seasonTree(ctx, x, y, s, rand, season, opt = {}) {
  const S = SEASON[season] || SEASON.spring;
  const bark = opt.bark || '#4a3a30';
  const branches = [];
  const grow = (bx, by, ang, len, wd, depth) => {
    const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
    const cx = (bx + ex) / 2 + Math.cos(ang + 1.57) * len * (rand() - 0.5) * 0.3, cy = (by + ey) / 2 + Math.sin(ang + 1.57) * len * (rand() - 0.5) * 0.3;
    branches.push([bx, by, cx, cy, ex, ey, wd]);
    if (depth <= 0 || len < s * 0.05) { return; }
    const nb = depth > 2 ? 2 : 2 + (rand() < 0.4 ? 1 : 0);
    for (let i = 0; i < nb; i++) {
      const da = (i / (nb - 1 || 1) - 0.5) * (0.9 + rand() * 0.5) + (rand() - 0.5) * 0.3;
      grow(ex, ey, ang + da, len * (0.62 + rand() * 0.18), wd * 0.66, depth - 1);
    }
  };
  grow(x, y, -Math.PI / 2 + (opt.lean || 0), s * 0.32, s * 0.07, opt.depth || 5);
  const tips = branches.filter((b) => b[6] < s * 0.02);
  // back foliage
  const blob = (c, a, k, dy) => {
    ctx.fillStyle = rgba(c, a);
    ctx.beginPath();
    for (const b of tips) { const r = s * k * (0.6 + rand() * 0.5); ctx.moveTo(b[4] + r, b[5] + dy); ctx.arc(b[4], b[5] + dy, r, 0, TAU); }
    ctx.fill();
  };
  if (season !== 'winter') blob(shade(S.bloom, -0.3), 1, 0.1, s * 0.02);
  ctx.strokeStyle = bark; ctx.lineCap = 'round';
  for (const [bx, by, cx, cy, ex, ey, wd] of branches) {
    ctx.lineWidth = Math.max(0.8, wd);
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
  }
  if (season === 'winter') {
    ctx.strokeStyle = '#f4f8ff';
    for (const [bx, by, cx, cy, ex, ey, wd] of branches) {
      if (Math.abs(ey - by) > Math.abs(ex - bx) * 1.5) continue;
      ctx.lineWidth = Math.max(0.6, wd * 0.45);
      ctx.beginPath(); ctx.moveTo(bx, by - wd * 0.45); ctx.quadraticCurveTo(cx, cy - wd * 0.45, ex, ey - wd * 0.45); ctx.stroke();
    }
    return;
  }
  blob(S.bloom, 0.95, 0.085, 0);
  blob(S.bloom2, 0.7, 0.05, -s * 0.012);
  blob(shade(S.bloom, 0.35), 0.55, 0.03, -s * 0.025);
  if (season === 'spring' && opt.detail !== false) {
    ctx.fillStyle = rgba('#ffffff', 0.85);
    ctx.beginPath();
    for (const b of tips) for (let j = 0; j < 3; j++) { const px = b[4] + (rand() - 0.5) * s * 0.12, py = b[5] + (rand() - 0.6) * s * 0.1, r = Math.max(0.6, s * 0.006); ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, TAU); }
    ctx.fill();
  }
}

/** Stone lantern (tōrō). lit: 0..1 glow in the fire box. */
export function stoneLantern(ctx, x, y, s, lit = 0, opt = {}) {
  const st = opt.stone || '#8a8a82', dk = shade(st, -0.35), hi = shade(st, 0.25);
  const r = (x0, y0, w0, h0, c) => { ctx.fillStyle = c; ctx.fillRect(x + x0 * s, y + y0 * s, w0 * s, h0 * s); };
  // base, pillar
  r(-0.3, -0.12, 0.6, 0.12, dk); r(-0.26, -0.14, 0.52, 0.04, hi);
  r(-0.1, -0.62, 0.2, 0.5, st); r(-0.1, -0.62, 0.05, 0.5, hi); r(0.05, -0.62, 0.05, 0.5, dk);
  // platform
  r(-0.28, -0.72, 0.56, 0.1, dk); r(-0.28, -0.74, 0.56, 0.03, hi);
  // fire box
  r(-0.2, -0.98, 0.4, 0.26, st);
  ctx.fillStyle = lit > 0 ? mix('#3a2a20', '#ffcf7a', lit) : '#2a2622';
  ctx.fillRect(x - 0.1 * s, y - 0.93 * s, 0.2 * s, 0.15 * s);
  // roof
  ctx.fillStyle = st;
  ctx.beginPath();
  ctx.moveTo(x - 0.42 * s, y - 0.98 * s); ctx.quadraticCurveTo(x - 0.2 * s, y - 1.04 * s, x - 0.08 * s, y - 1.22 * s);
  ctx.lineTo(x + 0.08 * s, y - 1.22 * s); ctx.quadraticCurveTo(x + 0.2 * s, y - 1.04 * s, x + 0.42 * s, y - 0.98 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = dk; ctx.fillRect(x - 0.42 * s, y - 0.99 * s, 0.84 * s, 0.03 * s);
  ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(x, y - 1.26 * s, 0.07 * s, 0, TAU); ctx.fill();
  if (opt.snow) {
    ctx.fillStyle = '#f4f8ff';
    ctx.beginPath(); ctx.ellipse(x, y - 1.06 * s, 0.4 * s, 0.07 * s, 0, Math.PI, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y - 0.74 * s, 0.28 * s, 0.035 * s, 0, Math.PI, TAU); ctx.fill();
  }
  if (lit > 0) glowAt(ctx, x, y - 0.86 * s, s * 0.9, '#ffb84a', 0.55 * lit, 0.4);
}
