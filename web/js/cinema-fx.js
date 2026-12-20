// Drawing helpers for the film sequences (cinema.js): keyframe tracks, ink and
// brush rendering (washi paper, brush bands, ink-revealed text, hanko seals),
// stateless particle systems (petals, leaves, snow, embers, rain, sparks,
// fireworks, sky lanterns...), weather and cinematic overlays (letterbox,
// vignette, light rays, lightning, flashes) and Japanese props used by the
// level-clear celebrations (koi, cranes, daruma, maneki-neko, taiko...).
//
// Everything is a pure function of time (no hidden state apart from caches
// of pre-rendered images and random tables), so every film can be rendered
// at any timestamp: seeking, freezing and skipping are trivial.
import {
  TAU, rng, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, noise1, mix, shade, rgba, glow, roundRect, ellipse, circle,
} from './art/kit.js';

export { TAU, rng, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, noise1, mix, shade, rgba, glow, roundRect, ellipse, circle };

// ------------------------------------------------------------------ basics

/** Deterministic hash -> [0,1). */
export const hash = (n, s = 0) => { const x = Math.sin(n * 127.1 + s * 311.7 + 74.7) * 43758.5453; return x - Math.floor(x); };
/** Progress of t through [a, b], clamped to 0..1. */
export const win = (t, a, b) => clamp((t - a) / (b - a));
/** 0 -> 1 -> 0 envelope: fade in over [a, a+fi], out over [b-fo, b]. */
export const env = (t, a, b, fi = 0.3, fo = 0.3) => Math.min(win(t, a, a + fi), 1 - win(t, b - fo, b));
/** Exponentially decaying pulse after t0. */
export const pulse = (t, t0, k = 6) => (t < t0 ? 0 : Math.exp(-(t - t0) * k));
export const easeOutQuint = (t) => 1 - Math.pow(1 - clamp(t), 5);

export const EASE = { io: easeInOut, o: easeOut, i: easeIn, l: (t) => clamp(t), s: smooth, back: easeOutBack, o5: easeOutQuint };
/** Numeric keyframe track: number, or keys [[t, v, ease?], ...] (ease names the segment ending at that key). */
export function track(keys, t) {
  if (keys == null || typeof keys === 'number') return keys;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t < k[0]) {
      const p = keys[i - 1];
      return lerp(p[1], k[1], (EASE[k[2] || 'io'] || easeInOut)((t - p[0]) / (k[0] - p[0] || 1e-6)));
    }
  }
  return keys[keys.length - 1][1];
}
/** Discrete track: { v, at, prev } of the last key at or before t. */
export function step(keys, t) {
  if (typeof keys === 'string') return { v: keys, at: -99, prev: keys };
  let v = keys[0][1], at = keys[0][0], prev = v;
  for (const k of keys) if (t >= k[0]) { prev = v; v = k[1]; at = k[0]; }
  return { v, at, prev };
}

/** Cached table of n random tuples (k numbers each) for a seed. */
const RT = new Map();
export function rands(seed, n, k = 8) {
  const key = seed + ':' + n + ':' + k;
  let a = RT.get(key);
  if (!a) {
    const r = rng(seed * 7919 + n * 13 + 1);
    a = [];
    for (let i = 0; i < n; i++) { const t = new Float32Array(k); for (let j = 0; j < k; j++) t[j] = r(); a.push(t); }
    if (RT.size > 300) RT.clear();
    RT.set(key, a);
  }
  return a;
}
const wrapv = (v, m) => ((v % m) + m) % m;

// ------------------------------------------------------------------ fonts

export const FONT = '"SSFilm", "Fredoka", "Trebuchet MS", "Segoe UI", Roboto, Arial, sans-serif';
export const HAND = '"SSHand", "Patrick Hand", "Segoe Print", "Trebuchet MS", sans-serif';
export const font = (px, weight = 700, fam = FONT) => `${weight} ${Math.max(1, Math.round(px))}px ${fam}`;

let fontsP = null;
/** Load the bundled fonts once (web/fonts); resolves within ~1 s even if they fail. */
export function loadFonts() {
  if (fontsP) return fontsP;
  const load = async () => {
    if (typeof FontFace === 'undefined' || !document.fonts) return;
    const list = [
      ['SSFilm', '../fonts/fredoka-latin-700-normal.woff2', '700'],
      ['SSFilm', '../fonts/fredoka-latin-600-normal.woff2', '600'],
      ['SSFilm', '../fonts/fredoka-latin-400-normal.woff2', '400'],
      ['SSHand', '../fonts/patrick-hand-latin-400-normal.woff2', '400'],
    ];
    await Promise.all(list.map(async ([fam, url, weight]) => {
      try {
        const f = new FontFace(fam, `url(${new URL(url, import.meta.url).href})`, { weight });
        await f.load();
        document.fonts.add(f);
      } catch { /* fall back to system fonts */ }
    }));
  };
  fontsP = Promise.race([load(), new Promise((r) => setTimeout(r, 1200))]);
  return fontsP;
}

/** Word wrap; returns lines. */
export function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const cand = line ? line + ' ' + word : word;
      if (line && ctx.measureText(cand).width > maxW) { out.push(line); line = word; } else line = cand;
    }
    out.push(line);
  }
  return out;
}
/** Font size that makes text fit maxW (never above px). */
export function fitPx(ctx, text, px, maxW, weight = 700, fam = FONT) {
  ctx.font = font(px, weight, fam);
  const tw = ctx.measureText(text).width;
  return tw > maxW ? px * maxW / tw : px;
}

// ------------------------------------------------------------------ paper & ink

const paperCache = { key: '', c: null };
/** Washi paper: warm off-white with fibres and soft blotches (cached per size). */
export function washi(ctx, w, h, dpr, tint = '#f3ead6') {
  const key = `${w}x${h}@${dpr}|${tint}`;
  if (paperCache.key !== key) {
    const c = document.createElement('canvas');
    const s = Math.min(1, 1600 / Math.max(w, h)); // texture resolution (upscaled, it is soft anyway)
    c.width = Math.max(2, Math.round(w * s * dpr)); c.height = Math.max(2, Math.round(h * s * dpr));
    const g = c.getContext('2d'), W = c.width, H = c.height, r = rng(11);
    const gr = g.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.6);
    gr.addColorStop(0, shade(tint, 0.25)); gr.addColorStop(0.7, tint); gr.addColorStop(1, shade(tint, -0.18));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const U = Math.min(W, H);
    for (let i = 0; i < 40; i++) { // blotches
      const x = r() * W, y = r() * H, rr = U * (0.05 + r() * 0.2);
      const b = g.createRadialGradient(x, y, 0, x, y, rr);
      b.addColorStop(0, rgba(r() < 0.5 ? '#c9b48a' : '#ffffff', 0.08 + r() * 0.06)); b.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = b; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    g.lineCap = 'round';
    for (let i = 0; i < 900; i++) { // fibres
      const x = r() * W, y = r() * H, a = r() * TAU, l = U * (0.005 + r() * 0.03);
      g.strokeStyle = rgba(r() < 0.7 ? '#a8946c' : '#ffffff', 0.05 + r() * 0.12);
      g.lineWidth = 0.5 + r() * 1.2;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.6, y + Math.sin(a + 0.6) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    paperCache.key = key; paperCache.c = c;
  }
  ctx.drawImage(paperCache.c, 0, 0, w, h);
}

/**
 * A sumi-e brush band from (x0,y0) to (x1,y1), revealed to prog (0..1):
 * round pressed start, smooth wet body, and a dry-brush tail splitting into bristles.
 */
export function brushBand(ctx, x0, y0, x1, y1, thick, prog, color, seed = 1, o = {}) {
  prog = clamp(prog);
  if (prog <= 0) return;
  const R = rands(seed, 24, 6);
  const L = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
  const bend = o.bend ?? 0.05, bodyEnd = 0.8;
  const cyAt = (u) => Math.sin(u * Math.PI) * -bend * L;
  const thAt = (u) => thick * (0.8 + 0.2 * smooth(u * 10)) * (1 - 0.3 * smooth((u - 0.5) / 0.45)) * (1 + 0.05 * noise1(u * 6, seed));
  ctx.save();
  ctx.translate(x0, y0); ctx.rotate(ang);
  ctx.globalAlpha *= o.alpha ?? 1;
  const ub = Math.min(prog, bodyEnd), n = 40, top = [], bot = [];
  for (let i = 0; i <= n; i++) {
    const u = ub * i / n, x = u * L, c = cyAt(u), th = thAt(u) / 2;
    top.push([x, c - th + thick * 0.02 * noise1(u * 40, seed + 1)]);
    bot.push([x, c + th + thick * 0.025 * noise1(u * 33, seed + 2)]);
  }
  ctx.beginPath();
  ctx.moveTo(top[0][0], top[0][1]);
  for (const p of top) ctx.lineTo(p[0], p[1]);
  const e = top.length - 1, ex = top[e][0], ty = top[e][1], by = bot[e][1];
  if (prog < bodyEnd) ctx.bezierCurveTo(ex + thick * 0.35, ty, ex + thick * 0.35, by, bot[e][0], by);
  else for (let k = 1; k <= 7; k++) ctx.lineTo(ex + (k % 2 ? thick * (0.1 + 0.15 * R[k][0]) : 0), lerp(ty, by, k / 7));
  for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.bezierCurveTo(-thick * 0.55, bot[0][1] + thick * 0.05, -thick * 0.55, top[0][1] - thick * 0.05, top[0][0], top[0][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -thick / 2, 0, thick / 2);
  g.addColorStop(0, shade(color, 0.14)); g.addColorStop(0.45, color); g.addColorStop(1, shade(color, -0.3));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineCap = 'round';
  // dry-brush bristles in the tail
  for (let k = 0; k < 11; k++) {
    const r = R[k], off = (r[0] - 0.5) * 0.9, u0 = 0.55, u1 = bodyEnd + (1 - bodyEnd) * (0.35 + 0.65 * r[1]);
    const ue = Math.min(u1, prog);
    if (ue <= u0) continue;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const u = lerp(u0, ue, i / 10);
      const y = cyAt(u) + off * thAt(u) * (1 - 0.25 * (u - u0)) * 0.95;
      if (i) ctx.lineTo(u * L, y); else ctx.moveTo(u * L, y);
    }
    ctx.strokeStyle = rgba(shade(color, (r[3] - 0.5) * 0.2), 0.75 + r[4] * 0.25);
    ctx.lineWidth = thick * (0.04 + 0.07 * r[2]);
    ctx.stroke();
  }
  // ink striations and a wet sheen
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= n; i++) ctx.lineTo(top[i][0], top[i][1]);
  for (let i = n; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.clip();
  for (let k = 0; k < 6; k++) {
    const r = R[12 + k], off = (r[0] - 0.5) * 0.8, us = r[1] * 0.5, ue = Math.min(prog, us + 0.2 + r[2] * 0.4);
    if (ue <= us) continue;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) { const u = lerp(us, ue, i / 8); const y = cyAt(u) + off * thAt(u) * 0.5; if (i) ctx.lineTo(u * L, y); else ctx.moveTo(u * L, y); }
    ctx.strokeStyle = rgba(shade(color, -0.4), 0.22); ctx.lineWidth = thick * 0.025; ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 1; i < n; i++) { const p = top[i]; const y = p[1] + thick * 0.14; if (i > 1) ctx.lineTo(p[0], y); else ctx.moveTo(p[0], y); }
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = thick * 0.07; ctx.stroke();
  ctx.restore();
  if (o.splat !== false) {
    ctx.fillStyle = color;
    for (let i = 0; i < 7; i++) {
      const r = R[i];
      const a = Math.PI * (0.65 + r[2] * 0.7), d = thick * (0.6 + r[3] * 0.7);
      circle(ctx, Math.cos(a) * d, Math.sin(a) * d, thick * (0.012 + r[4] * 0.035)); ctx.fill();
    }
  }
  ctx.restore();
}

/** Ragged vertical reveal edge clip: keeps x < x0 + prog*(width) with a brushy edge. */
function revealClip(ctx, x0, y0, w, h, prog, seed) {
  const edge = x0 + (w + h * 0.6) * prog - h * 0.3;
  ctx.beginPath();
  ctx.moveTo(x0 - 4, y0 - 4);
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const y = y0 - 4 + (h + 8) * (i / n);
    const x = edge + (i / n - 0.5) * h * 0.6 + h * 0.12 * noise1(i * 1.7, seed);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(x0 - 4, y0 + h + 4);
  ctx.closePath();
  ctx.clip();
}

const textCache = new Map();
/**
 * Pre-render a text with ink/gold styling into an offscreen canvas.
 * o: { color, gold, outline, outlineColor, weight, fam, rough }
 */
function inkTextImg(text, px, dpr, o) {
  const key = [text, Math.round(px), dpr, o.color, o.gold, o.outline, o.outlineColor, o.weight, o.fam, o.rough, o.glowColor].join('|');
  let e = textCache.get(key);
  if (e) { textCache.delete(key); textCache.set(key, e); return e; }
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const f = font(px, o.weight ?? 700, o.fam ?? FONT);
  g.font = f;
  const tw = g.measureText(text).width, pad = px * 0.45;
  const W = tw + pad * 2, H = px * 1.6 + pad;
  c.width = Math.max(2, Math.ceil(W * dpr)); c.height = Math.max(2, Math.ceil(H * dpr));
  g.scale(dpr, dpr);
  g.font = f; g.textAlign = 'left'; g.textBaseline = 'middle';
  const x = pad, y = H / 2;
  g.lineJoin = 'round';
  if (o.glowColor) { g.shadowColor = o.glowColor; g.shadowBlur = px * 0.35; }
  if (o.outline) {
    g.strokeStyle = o.outlineColor || '#1a1012';
    g.lineWidth = px * o.outline;
    g.strokeText(text, x, y + px * 0.04);
  }
  g.shadowBlur = 0;
  if (o.gold) {
    const gr = g.createLinearGradient(0, y - px * 0.5, 0, y + px * 0.5);
    gr.addColorStop(0, '#fff8d6'); gr.addColorStop(0.3, '#ffd866'); gr.addColorStop(0.52, '#c8861c');
    gr.addColorStop(0.56, '#f7c64a'); gr.addColorStop(0.8, '#ffe9a0'); gr.addColorStop(1, '#a8650f');
    g.fillStyle = gr;
  } else g.fillStyle = o.color || '#1a1012';
  g.fillText(text, x, y);
  if (o.gold) { // engraved highlight
    g.save(); g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, y - px * 0.5, W, px * 0.18);
    g.restore();
  }
  // dry-brush texture: thin diagonal gaps in the ink
  const rough = o.rough ?? 0.5;
  if (rough > 0) {
    g.save(); g.globalCompositeOperation = 'destination-out';
    const r = rng(text.length * 31 + Math.round(px));
    g.lineCap = 'round';
    for (let i = 0; i < 26 * rough * (W / px); i++) {
      const sx = r() * W, sy = y + (r() - 0.5) * px, l = px * (0.15 + r() * 0.6);
      g.strokeStyle = `rgba(0,0,0,${0.25 + r() * 0.5})`;
      g.lineWidth = 0.5 + r() * px * 0.025;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + l, sy - l * 0.18); g.stroke();
    }
    g.restore();
  }
  e = { c, W, H, pad };
  textCache.set(key, e);
  if (textCache.size > 48) textCache.delete(textCache.keys().next().value);
  return e;
}

/**
 * Brush-revealed text centred at (x, y). prog 0..1 sweeps the ink in from
 * left to right with a ragged edge. o: style (see inkTextImg) + { dpr, alpha, scale, rot, maxW }.
 */
export function inkText(ctx, text, x, y, px, prog, o = {}) {
  if (prog <= 0 || !text) return;
  const dpr = o.dpr || 1;
  if (o.maxW) {
    ctx.font = font(px, o.weight ?? 700, o.fam ?? FONT);
    const tw = ctx.measureText(text).width;
    if (tw > o.maxW) px *= o.maxW / tw;
  }
  // rasterise at a quantised size so the cache stays small during zooms
  const qpx = Math.max(6, Math.round(px / 4) * 4);
  const e = inkTextImg(text, qpx, dpr, o);
  const k = px / qpx, W = e.W * k, H = e.H * k;
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.scale && o.scale !== 1) ctx.scale(o.scale, o.scale);
  ctx.globalAlpha *= o.alpha ?? 1;
  if (prog < 1) revealClip(ctx, -W / 2 + e.pad * k * 0.6, -H / 2, W - e.pad * k * 1.2, H, prog, text.length);
  ctx.drawImage(e.c, -W / 2, -H / 2, W, H);
  ctx.restore();
}

/** Red hanko seal with a short text, stamped in at prog (0..1). */
export function hanko(ctx, x, y, s, text, prog, o = {}) {
  if (prog <= 0) return;
  const p = clamp(prog);
  const sc = p < 0.5 ? lerp(2.2, 0.92, easeIn(p * 2)) : lerp(0.92, 1, easeOut((p - 0.5) * 2));
  ctx.save();
  ctx.translate(x, y); ctx.rotate(o.rot ?? -0.08); ctx.scale(sc, sc);
  ctx.globalAlpha *= clamp(p * 3);
  const col = o.color || '#c8202a';
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.14);
  ctx.fillStyle = col; ctx.fill();
  roundRect(ctx, -s * 0.42, -s * 0.42, s * 0.84, s * 0.84, s * 0.08);
  ctx.strokeStyle = '#fff3e6'; ctx.lineWidth = s * 0.045; ctx.stroke();
  ctx.fillStyle = '#fff3e6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = String(text).split('\n');
  const lp = fitPx(ctx, lines.reduce((a, b) => (b.length > a.length ? b : a), ''), s * (lines.length > 1 ? 0.3 : 0.42), s * 0.7, 700);
  ctx.font = font(lp, 700);
  lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * lp * 1.05 + lp * 0.04));
  // worn stamp texture
  ctx.globalCompositeOperation = 'destination-out';
  const R = rands(77, 30, 4);
  for (const r of R) { ctx.fillStyle = `rgba(0,0,0,${0.2 + r[2] * 0.5})`; circle(ctx, (r[0] - 0.5) * s, (r[1] - 0.5) * s, s * 0.01 + r[3] * s * 0.025); ctx.fill(); }
  ctx.restore();
}

// ------------------------------------------------------------------ cinematic overlays

export const barSize = (w, h) => Math.round(h * (w >= h ? 0.11 : 0.075));
/** Letterbox bars sliding in (a = 0..1). */
export function letterbox(ctx, w, h, a) {
  if (a <= 0) return;
  const b = barSize(w, h) * easeInOut(a);
  ctx.fillStyle = '#050304';
  ctx.fillRect(0, -2, w, b + 2); ctx.fillRect(0, h - b, w, b + 2);
  const g1 = ctx.createLinearGradient(0, b, 0, b + h * 0.03);
  g1.addColorStop(0, 'rgba(5,3,4,0.55)'); g1.addColorStop(1, 'rgba(5,3,4,0)');
  ctx.fillStyle = g1; ctx.fillRect(0, b, w, h * 0.03);
  const g2 = ctx.createLinearGradient(0, h - b, 0, h - b - h * 0.03);
  g2.addColorStop(0, 'rgba(5,3,4,0.55)'); g2.addColorStop(1, 'rgba(5,3,4,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, h - b - h * 0.03, w, h * 0.03);
  // thin gold hairline on the bar edges
  ctx.fillStyle = `rgba(214,170,80,${0.35 * a})`;
  ctx.fillRect(0, b - 1, w, 1); ctx.fillRect(0, h - b, w, 1);
}
/** Vignette (strength 0..1). */
export function vignette(ctx, w, h, k = 0.5, color = '#000000') {
  if (k <= 0) return;
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.62);
  g.addColorStop(0, rgba(color, 0)); g.addColorStop(0.65, rgba(color, k * 0.35)); g.addColorStop(1, rgba(color, k));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}
export function flash(ctx, w, h, a, color = '#ffffff') {
  if (a <= 0.003) return;
  ctx.fillStyle = rgba(color, clamp(a)); ctx.fillRect(0, 0, w, h);
}
export function fade(ctx, w, h, a, color = '#000000') { flash(ctx, w, h, a, color); }

/** Subtitle at the bottom (inside the letterbox bar when there is room). */
export function subtitle(ctx, w, h, text, a, o = {}) {
  if (a <= 0 || !text) return;
  const U = Math.min(w, h);
  const px = clamp(U * (w >= h ? 0.034 : 0.042), 13, 72);
  ctx.save();
  ctx.font = font(px, 500, FONT);
  const lines = wrap(ctx, text, w * (w >= h ? 0.78 : 0.9));
  const lh = px * 1.28, bar = barSize(w, h), n = lines.length;
  const fits = n * lh <= bar * 0.92;
  const cy = o.y ?? (fits ? h - bar / 2 : h - h * 0.035 - (n * lh) / 2);
  const y0 = cy - ((n - 1) * lh) / 2;
  ctx.globalAlpha = clamp(a);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (!fits) { // too tall for the bar: soft dark backing
    const g = ctx.createLinearGradient(0, y0 - lh, 0, h);
    g.addColorStop(0, 'rgba(5,3,4,0)'); g.addColorStop(0.35, 'rgba(5,3,4,0.6)'); g.addColorStop(1, 'rgba(5,3,4,0.75)');
    ctx.fillStyle = g; ctx.fillRect(0, y0 - lh, w, h - y0 + lh);
  }
  lines.forEach((l, i) => {
    const y = y0 + i * lh;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = px * 0.18; ctx.strokeText(l, w / 2, y);
    ctx.fillStyle = o.color || '#f7efdc'; ctx.fillText(l, w / 2, y);
  });
  ctx.restore();
}

/** Light rays (god rays) fanning from (x, y). */
export function lightRays(ctx, x, y, len, a, t, color = '#ffe2a8', n = 9, seed = 3, spread = 1.4, dir = Math.PI / 2) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const R = rands(seed, n, 4);
  for (let i = 0; i < n; i++) {
    const r = R[i];
    const ang = dir + (i / (n - 1) - 0.5) * spread + Math.sin(t * (0.2 + r[0] * 0.3) + i) * 0.03;
    const wd = 0.025 + r[1] * 0.05;
    const al = a * (0.12 + r[2] * 0.18) * (0.75 + 0.25 * Math.sin(t * (0.6 + r[3]) + i * 2));
    const g = ctx.createRadialGradient(x, y, 0, x, y, len);
    g.addColorStop(0, rgba(color, al)); g.addColorStop(0.6, rgba(color, al * 0.35)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang - wd) * len, y + Math.sin(ang - wd) * len);
    ctx.lineTo(x + Math.cos(ang + wd) * len, y + Math.sin(ang + wd) * len);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** Ragged ink-blot clip path (for ink-wipe transitions). */
export function inkBlotPath(ctx, x, y, r, seed = 1) {
  ctx.beginPath();
  const n = 56;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const rr = r * (1 + 0.12 * noise1(i * 0.7, seed) + 0.05 * noise1(i * 2.3, seed + 5));
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

// ------------------------------------------------------------------ particle systems

function petalPath(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, s);
  ctx.bezierCurveTo(-s * 0.9, s * 0.4, -s * 0.7, -s * 0.7, -s * 0.12, -s * 0.9);
  ctx.lineTo(0, -s * 0.65);
  ctx.lineTo(s * 0.12, -s * 0.9);
  ctx.bezierCurveTo(s * 0.7, -s * 0.7, s * 0.9, s * 0.4, 0, s);
  ctx.closePath();
}
/** Falling sakura petals with depth (near petals larger and softer). */
export function petals(ctx, w, h, t, o = {}) {
  const n = Math.round(o.n ?? 40), U = Math.min(w, h), wind = o.wind ?? 1, a = o.a ?? 1;
  if (n <= 0 || a <= 0) return;
  const R = rands(o.seed ?? 5, n, 8), cols = o.colors || ['#ffd3e0', '#ffb7cb', '#fbe2ea', '#f799b4'];
  ctx.save();
  for (let i = 0; i < n; i++) {
    const r = R[i], z = r[0], s = U * (0.006 + z * z * 0.016) * (o.size ?? 1);
    const sp = (0.05 + z * 0.08) * h * (o.speed ?? 1);
    const tt = t + r[1] * 50;
    const x = wrapv(r[2] * (w + 200) + tt * sp * 0.9 * wind + Math.sin(tt * (0.7 + r[3]) + i) * U * 0.05, w + 200) - 100;
    const y = wrapv(r[4] * (h + 200) + tt * sp, h + 200) - 100;
    const rot = tt * (1 + r[5] * 2) + i, flip = Math.cos(tt * (1.5 + r[6] * 2) + i);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(Math.max(0.15, Math.abs(flip)), 1);
    ctx.globalAlpha = a * (0.45 + z * 0.55);
    petalPath(ctx, s);
    const c = cols[i % cols.length];
    ctx.fillStyle = flip > 0 ? c : shade(c, -0.1); ctx.fill();
    if (z > 0.6 && (o.q ?? 2) > 0) { ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.lineWidth = s * 0.12; ctx.beginPath(); ctx.moveTo(0, s * 0.6); ctx.lineTo(0, -s * 0.3); ctx.stroke(); }
    ctx.restore();
  }
  ctx.restore();
}

/** Soft elliptical floor shadow under a prop. */
export function contactShadowLike(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.22); ctx.translate(-x, -y);
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
/** A filled maple leaf with veins at the origin. */
export function mapleLeafFill(ctx, s, c) {
  mapleLeaf(ctx, s); ctx.fillStyle = c; ctx.fill();
  ctx.strokeStyle = shade(c, -0.35); ctx.lineWidth = s * 0.07;
  ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.lineTo(0, -s * 0.6); ctx.moveTo(0, 0); ctx.lineTo(-s * 0.6, -s * 0.3); ctx.moveTo(0, 0); ctx.lineTo(s * 0.6, -s * 0.3); ctx.stroke();
}
function mapleLeaf(ctx, s) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * TAU;
    const rr = i % 2 === 0 ? s * (i === 0 ? 1 : i === 2 || i === 8 ? 0.95 : 0.7) : s * 0.38;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
}
/** Swirling maple leaves. o.gust: extra horizontal velocity factor. */
export function leaves(ctx, w, h, t, o = {}) {
  const n = Math.round(o.n ?? 30), U = Math.min(w, h), a = o.a ?? 1;
  if (n <= 0 || a <= 0) return;
  const R = rands(o.seed ?? 9, n, 8), cols = o.colors || ['#d9381e', '#ef6c1a', '#f2a024', '#b5261b', '#c94a1a'];
  const gust = o.gust ?? 0;
  for (let i = 0; i < n; i++) {
    const r = R[i], z = r[0], s = U * (0.008 + z * z * 0.02) * (o.size ?? 1);
    const tt = t + r[1] * 40;
    const sp = (0.04 + z * 0.06) * h;
    const x = wrapv(r[2] * (w + 300) + tt * sp * (o.wind ?? 0.6) + gust * (0.6 + z) * w + Math.sin(tt * (0.9 + r[3])) * U * 0.06, w + 300) - 150;
    const y = wrapv(r[4] * (h + 300) + tt * sp + Math.cos(tt * 1.3 + i) * U * 0.02, h + 300) - 150;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(tt * (1 + r[5] * 2.5)); ctx.scale(Math.max(0.2, Math.abs(Math.cos(tt * 2 + i))), 1);
    ctx.globalAlpha = a * (0.5 + z * 0.5);
    mapleLeaf(ctx, s);
    const c = cols[i % cols.length];
    ctx.fillStyle = c; ctx.fill();
    ctx.strokeStyle = shade(c, -0.35); ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.lineTo(0, -s * 0.6); ctx.moveTo(0, 0); ctx.lineTo(-s * 0.6, -s * 0.3); ctx.moveTo(0, 0); ctx.lineTo(s * 0.6, -s * 0.3); ctx.stroke();
    ctx.restore();
  }
}

/** Snow with depth of field (near flakes big and soft). */
export function snow(ctx, w, h, t, o = {}) {
  const n = Math.round(o.n ?? 80), U = Math.min(w, h), a = o.a ?? 1;
  if (n <= 0 || a <= 0) return;
  const R = rands(o.seed ?? 13, n, 6);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const r = R[i], z = r[0], s = U * (0.0015 + z * z * 0.008);
    const tt = t + r[1] * 60;
    const x = wrapv(r[2] * (w + 100) + tt * U * 0.02 * (o.wind ?? 0.5) + Math.sin(tt * (0.5 + r[3]) + i) * U * 0.02, w + 100) - 50;
    const y = wrapv(r[4] * (h + 100) + tt * h * (0.03 + z * 0.06), h + 100) - 50;
    const al = a * (0.35 + z * 0.6);
    if (z > 0.75) { // out-of-focus bokeh flake
      const g = ctx.createRadialGradient(x, y, 0, x, y, s * 1.8);
      g.addColorStop(0, `rgba(255,255,255,${al * 0.7})`); g.addColorStop(0.5, `rgba(255,255,255,${al * 0.3})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - s * 2, y - s * 2, s * 4, s * 4);
    } else {
      ctx.fillStyle = `rgba(255,255,255,${al})`;
      circle(ctx, x, y, s); ctx.fill();
    }
  }
  ctx.restore();
}

/** Rising embers / sparks (glowing, flickering). */
export function embers(ctx, w, h, t, o = {}) {
  const n = Math.round(o.n ?? 40), U = Math.min(w, h), a = o.a ?? 1;
  if (n <= 0 || a <= 0) return;
  const R = rands(o.seed ?? 17, n, 6), col = o.color || '#ff8a2a';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const r = R[i], z = r[0];
    const tt = t + r[1] * 30, life = 3 + r[2] * 3, ph = wrapv(tt, life) / life;
    const x = (o.x0 ?? 0) + r[3] * (o.wspan ?? w) + Math.sin(tt * (1 + r[4] * 2) + i) * U * 0.03 + ph * U * 0.08 * (o.wind ?? 0.3);
    const y = (o.y0 ?? h) - ph * h * (0.5 + z * 0.6);
    const s = U * (0.002 + z * 0.005) * (1 - ph * 0.5);
    const fl = 0.6 + 0.4 * Math.sin(tt * 17 + i * 3);
    const al = a * Math.sin(ph * Math.PI) * fl;
    glow(ctx, x, y, s * 6, col, al * 0.5);
    ctx.fillStyle = rgba('#fff2c0', al); circle(ctx, x, y, s); ctx.fill();
  }
  ctx.restore();
}

/** Slanted rain streaks. */
export function rain(ctx, w, h, t, o = {}) {
  const n = Math.round(o.n ?? 120), a = o.a ?? 1, U = Math.min(w, h);
  if (n <= 0 || a <= 0) return;
  const R = rands(o.seed ?? 21, n, 4), slant = o.slant ?? 0.25;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const r = R[i], z = r[0];
    const sp = h * (1.6 + z * 1.6), len = U * (0.03 + z * 0.06);
    const y = wrapv(r[1] * (h + len * 2) + t * sp, h + len * 2) - len;
    const x = wrapv(r[2] * (w + h * slant) + t * sp * slant, w + h * slant) - h * slant * 0.5;
    ctx.strokeStyle = `rgba(200,220,255,${a * (0.15 + z * 0.35)})`;
    ctx.lineWidth = 0.6 + z * 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * slant, y - len); ctx.stroke();
  }
  ctx.restore();
}

/** Fireflies drifting and pulsing. */
export function fireflies(ctx, w, h, t, o = {}) {
  const n = Math.round(o.n ?? 30), U = Math.min(w, h), a = o.a ?? 1;
  if (n <= 0 || a <= 0) return;
  const R = rands(o.seed ?? 23, n, 6), col = o.color || '#d8ff7a';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const r = R[i];
    const x = (o.x0 ?? 0) + (o.wspan ?? w) * (r[0] + 0.08 * noise1(t * 0.3 + i * 7, 1));
    const y = (o.y0 ?? h * 0.3) + (o.hspan ?? h * 0.6) * (r[1] + 0.08 * noise1(t * 0.27 + i * 5, 2));
    const p = Math.pow(0.5 + 0.5 * Math.sin(t * (1.2 + r[2] * 2) + r[3] * 9), 3);
    const s = U * (0.003 + r[4] * 0.004);
    glow(ctx, x, y, s * 9, col, a * p * 0.55);
    ctx.fillStyle = rgba('#fbffe0', a * (0.3 + p * 0.7)); circle(ctx, x, y, s); ctx.fill();
  }
  ctx.restore();
}

/** Burst of sparks from (x, y) at t0 (radial, gravity, fading). */
export function sparks(ctx, x, y, t, t0, U, o = {}) {
  const dt = t - t0, life = o.life ?? 0.9;
  if (dt < 0 || dt > life) return;
  const n = o.n ?? 26, R = rands(o.seed ?? 29, n, 4), col = o.color || '#ffd27a';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const r = R[i];
    const ang = (o.dir ?? -Math.PI / 2) + (r[0] - 0.5) * (o.spread ?? TAU);
    const v = U * (o.speed ?? 0.6) * (0.4 + r[1] * 0.8);
    const p = 1 - Math.exp(-dt * 3);
    const px = x + Math.cos(ang) * v * p / 3 * 3, py = y + Math.sin(ang) * v * p + U * 0.5 * (o.g ?? 1) * dt * dt;
    const al = (1 - dt / life) * (0.6 + 0.4 * r[2]);
    const tl = U * 0.02 * (1 - p);
    ctx.strokeStyle = rgba(col, al); ctx.lineWidth = U * 0.004 * (0.5 + r[3]);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(ang) * tl, py - Math.sin(ang) * tl); ctx.stroke();
  }
  ctx.restore();
}

/** Dust puff/cloud ring from the floor at (x, y). */
export function dustPuff(ctx, x, y, t, t0, U, o = {}) {
  const dt = t - t0, life = o.life ?? 1.4;
  if (dt < 0 || dt > life) return;
  const n = o.n ?? 16, R = rands(o.seed ?? 31, n, 4), col = o.color || '#b9a789';
  const p = easeOut(dt / life);
  for (let i = 0; i < n; i++) {
    const r = R[i];
    const side = i % 2 ? 1 : -1;
    const d = U * (o.spread ?? 0.35) * p * (0.4 + r[0] * 0.8);
    const px = x + side * d, py = y - U * 0.06 * p * r[1] - U * 0.01;
    const rr = U * (0.03 + r[2] * 0.05) * (0.5 + p);
    const g = ctx.createRadialGradient(px, py, 0, px, py, rr);
    const al = (1 - dt / life) * 0.55;
    g.addColorStop(0, rgba(col, al)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.fillRect(px - rr, py - rr, rr * 2, rr * 2);
  }
}

/** Expanding shockwave ellipse on the floor. */
export function shockwave(ctx, x, y, t, t0, U, color = '#fff0c8', o = {}) {
  const dt = t - t0, life = o.life ?? 0.8;
  if (dt < 0 || dt > life) return;
  const p = easeOut(dt / life), r = U * (o.r ?? 0.6) * p;
  ctx.save();
  ctx.globalAlpha = 1 - dt / life;
  ctx.strokeStyle = color; ctx.lineWidth = U * 0.012 * (1 - p) + 1;
  ellipse(ctx, x, y, r, r * (o.flat ?? 0.22)); ctx.stroke();
  ctx.lineWidth = U * 0.005; ctx.globalAlpha *= 0.6;
  ellipse(ctx, x, y, r * 0.75, r * 0.75 * (o.flat ?? 0.22)); ctx.stroke();
  ctx.restore();
}

/** Jagged ground cracks spreading from (x, y). */
export function cracks(ctx, x, y, prog, U, seed = 5, a = 1) {
  if (prog <= 0 || a <= 0) return;
  const R = rands(seed, 9, 6);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let k = 0; k < 9; k++) {
    const r = R[k];
    const dir = k % 2 ? 1 : -1, len = U * (0.08 + r[0] * 0.22) * easeOut(prog);
    const pts = [[x, y]];
    const segs = 9;
    for (let i = 1; i <= segs; i++) {
      pts.push([x + dir * len * (i / segs), y + (r[1] - 0.5) * U * 0.05 * (i / segs) + noise1(i * 1.9, seed + k) * U * 0.007]);
    }
    const path = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); };
    path(); ctx.strokeStyle = 'rgba(12,6,4,0.85)'; ctx.lineWidth = U * 0.0045 * (1 - k / 14); ctx.stroke();
    path(); ctx.strokeStyle = `rgba(255,140,50,${0.7 * (1 - prog * 0.3)})`; ctx.lineWidth = U * 0.0015; ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ fireworks

/**
 * Fireworks: bursts [{ t0, x, y, r, c1, c2, kind: 'peony'|'chrys'|'willow'|'ring'|'heart', n }],
 * x/y/r in px. A rocket rises during the 0.7 s before t0.
 */
export function fireworks(ctx, w, h, t, bursts, U, q = 2) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  bursts.forEach((b, bi) => {
    const dt = t - b.t0;
    if (dt < -0.7 || dt > 2.6) return;
    if (dt < 0) { // rocket
      const p = easeOut((dt + 0.7) / 0.7);
      const sx = b.x + Math.sin(bi) * U * 0.05, sy = h + 10;
      const x = lerp(sx, b.x, p), y = lerp(sy, b.y, p);
      ctx.strokeStyle = rgba(b.c2 || '#ffe8b0', 0.8);
      ctx.lineWidth = U * 0.003;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lerp(sx, b.x, Math.max(0, p - 0.12)), lerp(sy, b.y, Math.max(0, p - 0.12))); ctx.stroke();
      glow(ctx, x, y, U * 0.02, '#fff0c0', 0.8);
      return;
    }
    const life = b.kind === 'willow' ? 2.6 : 1.9;
    if (dt > life) return;
    if (dt < 0.25) glow(ctx, b.x, b.y, b.r * 0.9, b.c1, 0.5 * (1 - dt / 0.25)); // bloom
    const n = Math.round((b.n ?? 48) * (q === 0 ? 0.5 : q === 1 ? 0.75 : 1));
    const R = rands(1000 + bi * 7 + Math.round(b.t0 * 10), n, 4);
    const fade = 1 - dt / life;
    for (let i = 0; i < n; i++) {
      const r = R[i];
      let ang = (i / n) * TAU + r[0] * 0.15, sp = 1;
      if (b.kind === 'ring') sp = 1;
      else if (b.kind === 'heart') {
        const a = (i / n) * TAU;
        const hx = 16 * Math.pow(Math.sin(a), 3), hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        ang = Math.atan2(hy, hx); sp = Math.hypot(hx, hy) / 17;
      } else sp = 0.55 + r[1] * 0.45;
      const k = b.kind === 'willow' ? 1.6 : 2.6;
      const pr = (1 - Math.exp(-dt * k)) / (1 - Math.exp(-life * k));
      const grav = U * (b.kind === 'willow' ? 0.16 : 0.08) * dt * dt;
      const x = b.x + Math.cos(ang) * b.r * sp * pr, y = b.y + Math.sin(ang) * b.r * sp * pr + grav;
      const pr2 = (1 - Math.exp(-(Math.max(0, dt - 0.12)) * k)) / (1 - Math.exp(-life * k));
      const x2 = b.x + Math.cos(ang) * b.r * sp * pr2, y2 = b.y + Math.sin(ang) * b.r * sp * pr2 + U * (b.kind === 'willow' ? 0.16 : 0.08) * Math.max(0, dt - 0.12) ** 2;
      const tw = b.kind === 'chrys' || b.kind === 'willow' ? 1 : 0.6 + 0.4 * Math.sin(dt * 30 + i);
      const col = i % 3 === 0 && b.c2 ? b.c2 : b.c1;
      ctx.strokeStyle = rgba(col, fade * 0.85 * tw);
      ctx.lineWidth = U * 0.0035 * (0.6 + fade * 0.6);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
      if (q > 0 && fade > 0.2) { ctx.fillStyle = rgba('#ffffff', fade * tw * 0.9); circle(ctx, x, y, U * 0.0025); ctx.fill(); }
    }
  });
  ctx.restore();
}

// ------------------------------------------------------------------ lanterns

/** Japanese paper lantern (chōchin), centred at (x, y), height s. lit 0..1; label optional (a numeral). */
export function chochin(ctx, x, y, s, o = {}) {
  const lit = o.lit ?? 1, col = o.color || '#d8322a', rot = o.rot ?? 0;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  if (lit > 0) glow(ctx, 0, 0, s * 1.5, o.glowColor || '#ffb347', 0.45 * lit);
  // cord
  if (o.cord !== false) { ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = s * 0.03; ctx.beginPath(); ctx.moveTo(0, -s * 0.6); ctx.lineTo(0, -s * (o.cord || 1.2)); ctx.stroke(); }
  const rw = s * 0.42, rh = s * 0.46;
  const g = ctx.createRadialGradient(-rw * 0.25, -rh * 0.1, s * 0.05, 0, 0, s * 0.6);
  const lc = mix(shade(col, -0.35), '#ffd27a', lit * 0.6);
  g.addColorStop(0, mix(col, '#fff1b8', lit * 0.75)); g.addColorStop(0.6, mix(col, '#ffb347', lit * 0.3)); g.addColorStop(1, lc);
  ellipse(ctx, 0, 0, rw, rh);
  ctx.fillStyle = g; ctx.fill();
  // ribs
  ctx.strokeStyle = rgba('#3a1510', 0.35); ctx.lineWidth = Math.max(0.6, s * 0.012);
  for (let i = -4; i <= 4; i++) {
    const yy = (i / 5) * rh, ww = rw * Math.sqrt(1 - (yy / rh) ** 2);
    ctx.beginPath(); ctx.moveTo(-ww, yy); ctx.quadraticCurveTo(0, yy + s * 0.025, ww, yy); ctx.stroke();
  }
  // caps
  ctx.fillStyle = '#1d1414';
  roundRect(ctx, -rw * 0.55, -rh - s * 0.07, rw * 1.1, s * 0.1, s * 0.02); ctx.fill();
  roundRect(ctx, -rw * 0.55, rh - s * 0.03, rw * 1.1, s * 0.1, s * 0.02); ctx.fill();
  ctx.fillStyle = '#c9a248'; ctx.fillRect(-rw * 0.55, -rh + s * 0.015, rw * 1.1, s * 0.012); ctx.fillRect(-rw * 0.55, rh - s * 0.03, rw * 1.1, s * 0.012);
  if (o.tassel !== false) {
    ctx.strokeStyle = '#b81d22'; ctx.lineWidth = s * 0.03;
    ctx.beginPath(); ctx.moveTo(0, rh + s * 0.07); ctx.lineTo(Math.sin(rot * 3) * s * 0.03, rh + s * 0.28); ctx.stroke();
  }
  if (o.label != null) {
    ctx.font = font(s * 0.42, 700);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = lit > 0.3 ? rgba('#2a0f08', 0.85) : rgba('#140808', 0.7);
    ctx.fillText(String(o.label), 0, s * 0.02);
  }
  ctx.restore();
}

/** A paper sky lantern (rising, glowing). */
export function skyLantern(ctx, x, y, s, flick = 1, col = '#ffb347') {
  glow(ctx, x, y, s * 2.6, col, 0.35 * flick);
  const g = ctx.createLinearGradient(0, y - s, 0, y + s);
  g.addColorStop(0, '#fff6d8'); g.addColorStop(0.5, mix('#ffd27a', col, 0.4)); g.addColorStop(1, shade(col, -0.2));
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y - s * 0.75);
  ctx.quadraticCurveTo(x, y - s * 0.95, x + s * 0.5, y - s * 0.75);
  ctx.lineTo(x + s * 0.38, y + s * 0.7);
  ctx.quadraticCurveTo(x, y + s * 0.8, x - s * 0.38, y + s * 0.7);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = rgba('#8a4a12', 0.35); ctx.lineWidth = Math.max(0.5, s * 0.04);
  ctx.beginPath(); ctx.moveTo(x, y - s * 0.85); ctx.lineTo(x, y + s * 0.75); ctx.stroke();
  ctx.fillStyle = rgba('#fff9e0', 0.9 * flick); ellipse(ctx, x, y + s * 0.62, s * 0.16, s * 0.08); ctx.fill();
}
/** Field of rising sky lanterns. */
export function lanternsRise(ctx, w, h, t, o = {}) {
  const n = Math.round(o.n ?? 24), U = Math.min(w, h), a = o.a ?? 1;
  if (n <= 0 || a <= 0) return;
  const R = rands(o.seed ?? 37, n, 6);
  const cols = o.colors || ['#ffb347', '#ff9a3c', '#ffc76b', '#ff8a5c'];
  ctx.save();
  ctx.globalAlpha = a;
  const list = [];
  for (let i = 0; i < n; i++) {
    const r = R[i], z = 0.2 + r[0] * 0.8;
    const t0 = (o.t0 ?? 0) + r[1] * (o.spawn ?? 3);
    const dt = t - t0;
    if (dt < 0) continue;
    const sp = h * (0.05 + z * 0.07) * (o.speed ?? 1);
    const y = (o.y0 ?? h * 1.05) - dt * sp;
    if (y < -U * 0.1) continue;
    const x = (o.x0 ?? 0) + r[2] * (o.wspan ?? w) + Math.sin(dt * (0.5 + r[3]) + i) * U * 0.02 + dt * U * 0.01 * (o.wind ?? 0.5);
    list.push([z, x, y, i, r]);
  }
  list.sort((p, q) => p[0] - q[0]);
  for (const [z, x, y, i, r] of list) {
    const s = U * (0.012 + z * 0.03) * (o.size ?? 1);
    const fl = 0.8 + 0.2 * Math.sin(t * 9 + i * 1.7) * Math.sin(t * 5.3 + i);
    skyLantern(ctx, x, y, s, fl, cols[i % cols.length]);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ skies

/** Night/cosmic starfield. */
export function starSky(ctx, w, h, t, o = {}) {
  const n = Math.round(o.n ?? 160), U = Math.min(w, h), a = o.a ?? 1;
  const R = rands(o.seed ?? 41, n, 4);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const r = R[i];
    const x = r[0] * w, y = r[1] * h * (o.hspan ?? 1);
    const tw = 0.55 + 0.45 * Math.sin(t * (1 + r[2] * 3) + i);
    const s = U * (0.0008 + r[3] * r[3] * 0.003);
    ctx.fillStyle = `rgba(255,250,235,${a * tw * (0.35 + r[3] * 0.65)})`;
    circle(ctx, x, y, s); ctx.fill();
    if (r[3] > 0.93) { // cross sparkle
      ctx.strokeStyle = `rgba(255,248,220,${a * tw * 0.6})`; ctx.lineWidth = Math.max(0.5, s * 0.5);
      ctx.beginPath(); ctx.moveTo(x - s * 6, y); ctx.lineTo(x + s * 6, y); ctx.moveTo(x, y - s * 6); ctx.lineTo(x, y + s * 6); ctx.stroke();
    }
  }
  ctx.restore();
}

/** Nebula clouds (cosmic sky). */
export function nebula(ctx, w, h, t, a = 1, cols = ['#6a2c91', '#1d4e89', '#b8336a', '#2a9d8f']) {
  if (a <= 0) return;
  const U = Math.max(w, h);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const x = w * (0.15 + 0.7 * hash(i, 3)) + Math.sin(t * 0.07 + i) * U * 0.04;
    const y = h * (0.1 + 0.6 * hash(i, 5)) + Math.cos(t * 0.05 + i) * U * 0.03;
    glow(ctx, x, y, U * (0.25 + 0.2 * hash(i, 7)), cols[i % cols.length], 0.22 * a);
  }
  ctx.restore();
}

/** Golden numerals 1-9 floating/orbiting. o: { n, cx, cy, rx, ry, spin, a, size, scatter } */
export function goldNumerals(ctx, w, h, t, o = {}) {
  const n = o.n ?? 18, U = Math.min(w, h), a = o.a ?? 1;
  if (a <= 0) return;
  const R = rands(o.seed ?? 43, n, 6);
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const r = R[i];
    let x, y;
    if (o.cx != null) {
      const ang = r[0] * TAU + t * (o.spin ?? 0.3) * (0.6 + r[1] * 0.8);
      const rr = 0.5 + r[2] * 0.5;
      x = o.cx + Math.cos(ang) * o.rx * rr; y = o.cy + Math.sin(ang) * o.ry * rr;
    } else {
      x = wrapv(r[0] * w + t * U * 0.02 * (r[1] - 0.5), w); y = wrapv(r[2] * h - t * U * 0.015 * (0.3 + r[1]), h);
    }
    const s = U * (0.025 + r[3] * 0.04) * (o.size ?? 1);
    const tw = 0.6 + 0.4 * Math.sin(t * (1.5 + r[4]) + i);
    glow(ctx, x, y, s * 1.4, '#ffc94a', 0.35 * a * tw);
    ctx.font = font(s, 700);
    ctx.fillStyle = rgba('#ffe7a0', a * (0.55 + 0.45 * tw));
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.7 + i) * 0.3);
    ctx.fillText(String(1 + (i % 9)), 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/** Jagged lightning bolt with glow; returns nothing. a = intensity 0..1. */
export function lightning(ctx, x0, y0, x1, y1, a, seed = 1, U = 800) {
  if (a <= 0) return;
  const pts = [[x0, y0]];
  const n = 14, R = rands(seed, n + 6, 4);
  for (let i = 1; i < n; i++) {
    const u = i / n;
    pts.push([lerp(x0, x1, u) + (R[i][0] - 0.5) * U * 0.09, lerp(y0, y1, u) + (R[i][1] - 0.5) * U * 0.02]);
  }
  pts.push([x1, y1]);
  const draw = (lw, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    for (let b = 0; b < 3; b++) { // branches
      const k = 3 + Math.floor(R[n + b][0] * (n - 6)), p = pts[k];
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      let bx = p[0], by = p[1];
      for (let j = 0; j < 4; j++) { bx += (R[n + b][1] - 0.5) * U * 0.08 + (j % 2 ? 1 : -1) * U * 0.01; by += U * 0.04; ctx.lineTo(bx, by); }
      ctx.lineWidth = lw * 0.5; ctx.stroke();
    }
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  draw(U * 0.03, `rgba(140,170,255,${0.18 * a})`);
  draw(U * 0.012, `rgba(190,210,255,${0.5 * a})`);
  draw(U * 0.004, `rgba(255,255,255,${a})`);
  ctx.restore();
}

/** Stormy sea foreground: layered waves rising to baseY. */
export function stormWaves(ctx, w, h, t, baseY, U, o = {}) {
  const layers = o.layers ?? 4;
  for (let L = 0; L < layers; L++) {
    const k = L / Math.max(1, layers - 1);
    const y0 = baseY + k * U * 0.07, amp = U * (0.022 + k * 0.03) * (o.amp ?? 1);
    const sp = 1.1 + k * 0.9, wl = (1.0 - k * 0.35) * U;
    const col = mix('#2c5a6a', '#0a1e2a', k);
    const crest = [];
    for (let x = -10; x <= w + 20; x += Math.max(5, U * 0.01)) {
      const ph = x / wl * TAU + t * sp + L * 1.3;
      const sharp = Math.pow(0.5 + 0.5 * (0.65 * Math.sin(ph) + 0.35 * Math.sin(ph * 0.47 + 1.3 + L)), 2.4);
      const y = y0 - sharp * amp * 2 + Math.sin(x / wl * 9.7 + t * 3.1) * amp * 0.1 + noise1(x / U * 6 + t, L) * amp * 0.25;
      crest.push([x, y, sharp]);
    }
    ctx.beginPath(); ctx.moveTo(-10, h + 10);
    for (const [x, y] of crest) ctx.lineTo(x, y);
    ctx.lineTo(w + 20, h + 10); ctx.closePath();
    const g = ctx.createLinearGradient(0, y0 - amp * 2, 0, y0 + U * 0.25);
    g.addColorStop(0, shade(col, 0.35)); g.addColorStop(0.25, col); g.addColorStop(1, shade(col, -0.55));
    ctx.fillStyle = g; ctx.fill();
    // foam: a soft band hugging the crest plus bright caps on the peaks
    ctx.save(); ctx.clip();
    ctx.beginPath();
    crest.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = `rgba(220,240,248,${0.1 + k * 0.08})`; ctx.lineWidth = amp * 1.2; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = `rgba(240,250,255,${0.45 + k * 0.35})`;
    ctx.lineWidth = U * 0.0035 * (1 + k); ctx.lineCap = 'round';
    ctx.beginPath();
    let on = false;
    for (const [x, y, s] of crest) {
      if (s > 0.7) { if (!on) { ctx.moveTo(x, y); on = true; } else ctx.lineTo(x, y); } else on = false;
    }
    ctx.stroke();
    // flecks of spume
    const R = rands(200 + L, 24, 3);
    ctx.fillStyle = `rgba(235,248,255,${0.5 + k * 0.3})`;
    for (const r of R) {
      const x = ((r[0] * (w + 40) + t * U * 0.05 * (1 + k)) % (w + 40)) - 20;
      const ph = x / wl * TAU + t * sp + L * 1.3, sharp = Math.pow(0.5 + 0.5 * (0.65 * Math.sin(ph) + 0.35 * Math.sin(ph * 0.47 + 1.3 + L)), 2.4);
      if (sharp < 0.5) continue;
      circle(ctx, x, y0 - sharp * amp * 2 - r[1] * amp * 0.6, U * 0.002 * (1 + r[2] * 2)); ctx.fill();
    }
  }
}

/** Water spray droplets bursting from (x, y) at t0. */
export function spray(ctx, x, y, t, t0, U, o = {}) {
  sparks(ctx, x, y, t, t0, U, { color: '#d8f0ff', n: o.n ?? 34, speed: o.speed ?? 0.8, spread: o.spread ?? Math.PI * 0.9, dir: -Math.PI / 2, g: 2.2, life: o.life ?? 1.2, seed: o.seed ?? 53 });
}

// ------------------------------------------------------------------ ink-wash landscape (intro title)

/** Ink-wash Mt Fuji on paper. prog paints it in (0..1). */
export function inkFuji(ctx, w, h, t, prog, o = {}) {
  const U = Math.min(w, h), cx = o.cx ?? w * 0.5, base = o.base ?? h * 0.78, H = Math.min(h * 0.4, w * 0.36);
  const W = H * 2.6;
  ctx.save();
  // red sun
  const sp = smooth(win(prog, 0, 0.35));
  if (sp > 0) {
    const sx = cx + W * 0.3, sy = base - H * 0.88, sr = U * 0.1;
    ctx.globalAlpha = sp;
    glow(ctx, sx, sy, sr * 2.4, '#e8603a', 0.25);
    const g = ctx.createRadialGradient(sx - sr * 0.3, sy - sr * 0.3, 0, sx, sy, sr);
    g.addColorStop(0, '#ef5a3c'); g.addColorStop(1, '#c42a24');
    ctx.fillStyle = g; circle(ctx, sx, sy, sr); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // distant ranges (light ink)
  const rp = smooth(win(prog, 0.1, 0.5));
  for (let L = 0; L < 2; L++) {
    if (rp <= 0) break;
    ctx.globalAlpha = rp * (0.22 + L * 0.12);
    ctx.fillStyle = L ? '#4a5866' : '#7d8a96';
    ctx.beginPath(); ctx.moveTo(-10, base + U * 0.05);
    for (let x = -10; x <= w + 10; x += 12) {
      const y = base - U * (0.06 + L * 0.03) - noise1(x / U * (3 + L * 2), 7 + L) * U * 0.05 - Math.abs(noise1(x / U * 9, L + 2)) * U * 0.02;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + 10, h + 10); ctx.lineTo(-10, h + 10); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Fuji: brush-revealed from the summit down
  const fp = smooth(win(prog, 0.2, 0.85));
  if (fp > 0) {
    ctx.save();
    ctx.beginPath(); ctx.rect(-10, base - H * 1.1, w + 20, (H * 1.3) * fp + 2); ctx.clip();
    const top = base - H, sw = W * 0.09;
    const fuji = () => {
      ctx.beginPath();
      ctx.moveTo(cx - W / 2, base);
      ctx.bezierCurveTo(cx - W * 0.25, base - H * 0.25, cx - sw * 1.4, top + H * 0.12, cx - sw, top);
      ctx.lineTo(cx - sw * 0.4, top - H * 0.015); ctx.lineTo(cx, top + H * 0.01); ctx.lineTo(cx + sw * 0.45, top - H * 0.02);
      ctx.lineTo(cx + sw, top);
      ctx.bezierCurveTo(cx + sw * 1.4, top + H * 0.12, cx + W * 0.25, base - H * 0.25, cx + W / 2, base);
      ctx.closePath();
    };
    fuji();
    const g = ctx.createLinearGradient(cx - W / 2, 0, cx + W / 2, 0);
    g.addColorStop(0, '#3b4a5c'); g.addColorStop(0.45, '#2a3646'); g.addColorStop(0.55, '#1c2532'); g.addColorStop(1, '#2d394a');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    // ink gradations (wash bleeding downwards)
    const g2 = ctx.createLinearGradient(0, top, 0, base);
    g2.addColorStop(0, 'rgba(243,234,214,0)'); g2.addColorStop(0.55, 'rgba(243,234,214,0.1)'); g2.addColorStop(1, 'rgba(243,234,214,0.75)');
    ctx.fillStyle = g2; ctx.fillRect(cx - W, top, W * 2, H);
    // snow cap with drips
    ctx.beginPath();
    ctx.moveTo(cx - W * 0.4, top - 10);
    ctx.lineTo(cx + W * 0.4, top - 10);
    const sn = 11;
    for (let i = sn; i >= 0; i--) {
      const u = i / sn, xx = lerp(cx - W * 0.21, cx + W * 0.21, u);
      const dy = H * (0.25 + (i % 2 ? 0.12 : 0.02) + 0.06 * noise1(i * 1.9, 4)) * (1 - Math.abs(u - 0.5) * 0.9);
      ctx.lineTo(xx, top + dy);
    }
    ctx.closePath();
    const sg = ctx.createLinearGradient(cx - sw, 0, cx + sw * 2, 0);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.6, '#e9eef4'); sg.addColorStop(1, '#b9c6d6');
    ctx.fillStyle = sg; ctx.fill();
    // soft ink ridges (wash streaks below the snow)
    for (let i = 0; i < 9; i++) {
      const xx = cx + (i - 4) * sw * 0.5, x2 = cx + (i - 4) * W * 0.09;
      ctx.strokeStyle = `rgba(15,20,30,${0.035 + 0.04 * hash(i, 3)})`; ctx.lineWidth = sw * (0.3 + 0.5 * hash(i, 5));
      ctx.beginPath(); ctx.moveTo(xx, top + H * 0.3); ctx.quadraticCurveTo(lerp(xx, x2, 0.4), top + H * 0.6, x2, base); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }
  // mist bands drifting across
  const mp = smooth(win(prog, 0.4, 1));
  if (mp > 0) {
    for (let i = 0; i < 4; i++) {
      const y = base - H * (0.15 + i * 0.12), x = wrapv(t * U * 0.02 * (1 + i * 0.3) + i * w * 0.31, w + U) - U * 0.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, U * 0.5);
      g.addColorStop(0, `rgba(248,242,228,${0.55 * mp})`); g.addColorStop(1, 'rgba(248,242,228,0)');
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.12); ctx.translate(-x, -y);
      ctx.fillStyle = g; ctx.fillRect(x - U * 0.5, y - U * 0.5, U, U);
      ctx.restore();
    }
  }
  // foreground ink hills
  const hp = smooth(win(prog, 0.3, 0.7));
  if (hp > 0) {
    ctx.globalAlpha = hp;
    const hg = ctx.createLinearGradient(0, base - U * 0.1, 0, h);
    hg.addColorStop(0, '#18202a'); hg.addColorStop(0.5, '#222c38'); hg.addColorStop(1, '#3a4450');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.moveTo(-10, h + 10);
    for (let x = -10; x <= w + 10; x += 10) ctx.lineTo(x, base + U * 0.06 - noise1(x / U * 4, 11) * U * 0.04 + Math.pow(Math.abs(x - cx) / w, 2) * -U * 0.2);
    ctx.lineTo(w + 10, h + 10); ctx.closePath(); ctx.fill();
    // pines on the hill
    for (let i = 0; i < 14; i++) {
      const x = hash(i, 9) * w, side = Math.abs(x - cx) / w;
      if (side < 0.18) continue;
      const y = base + U * 0.06 - noise1(x / U * 4, 11) * U * 0.04 - Math.pow(side, 2) * U * 0.2;
      const s = U * (0.03 + hash(i, 2) * 0.03), lean = (hash(i, 6) - 0.5) * s * 0.6;
      ctx.fillStyle = '#141a22';
      ctx.strokeStyle = '#141a22'; ctx.lineWidth = s * 0.08; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y + s * 0.2); ctx.quadraticCurveTo(x + lean * 0.3, y - s * 0.8, x + lean, y - s * 1.6); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const px = x + lean * (k / 3) + (k % 2 ? 0.35 : -0.35) * s, py = y - s * (0.35 + k * 0.42), pw = s * (0.75 - k * 0.13);
        for (let j = -2; j <= 2; j++) { ellipse(ctx, px + j * pw * 0.32, py - Math.abs(j) * -s * 0.03, pw * 0.3, s * 0.14); ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Ink cherry branch from a corner with blossoms; side: 1 = top-left, -1 = top-right. */
export function sakuraBranch(ctx, w, h, t, prog, side = 1, U = 800) {
  if (prog <= 0) return;
  ctx.save();
  if (side < 0) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  const sway = Math.sin(t * 0.8) * U * 0.004;
  const main = [[-U * 0.05, U * 0.05], [U * 0.25, U * 0.12], [U * 0.45, U * 0.1 + sway], [U * 0.62, U * 0.2 + sway]];
  ctx.lineCap = 'round'; ctx.strokeStyle = '#1d1512';
  const drawSeg = (pts, wd, pr) => {
    const n = pts.length - 1, m = n * clamp(pr);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= Math.ceil(m); i++) {
      const f = Math.min(1, m - (i - 1));
      ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f));
    }
    ctx.lineWidth = wd; ctx.stroke();
  };
  drawSeg(main, U * 0.018, prog * 1.3);
  drawSeg([[U * 0.25, U * 0.12], [U * 0.3, U * 0.24], [U * 0.36, U * 0.3 + sway]], U * 0.01, (prog - 0.3) * 2);
  drawSeg([[U * 0.45, U * 0.1 + sway], [U * 0.52, U * 0.03 + sway]], U * 0.008, (prog - 0.45) * 2.5);
  const bp = win(prog, 0.4, 1);
  const R = rands(61, 22, 4);
  for (let i = 0; i < R.length; i++) {
    const r = R[i];
    const k = r[0] * 2.6, seg = Math.floor(k), f = k - seg, p0 = main[seg], p1 = main[seg + 1];
    const x = lerp(p0[0], p1[0], f) + (r[1] - 0.5) * U * 0.07, y = lerp(p0[1], p1[1], f) + (r[2] - 0.5) * U * 0.06;
    const s = U * (0.012 + r[3] * 0.012) * easeOutBack(win(bp, i / R.length * 0.6, i / R.length * 0.6 + 0.4));
    if (s <= 0) continue;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * TAU + r[1] * 3;
      ctx.save(); ctx.translate(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55); ctx.rotate(a + Math.PI / 2);
      petalPath(ctx, s * 0.55); ctx.fillStyle = p % 2 ? '#ffc4d4' : '#ffd8e3'; ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#d23a5e'; circle(ctx, x, y, s * 0.18); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ dragon body (boss 40)

/**
 * A sinuous dragon body along a path function p(u) -> [x, y] (u 0 = head end, 1 = tail),
 * radius r(u). Scales, belly plates, dorsal fins, glints.
 */
export function dragonBody(ctx, path, rad, t, o = {}) {
  const n = o.n ?? 70;
  const pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([...path(u), rad(u), u]); }
  const c1 = o.c1 || '#1f8a70', c2 = o.c2 || '#e9c46a';
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // dorsal fin flames along the back
  for (let i = n; i > 0; i -= 2) {
    const [x, y, r] = pts[i], [x2, y2] = pts[i - 1];
    const ang = Math.atan2(y2 - y, x2 - x) - Math.PI / 2;
    const fl = r * (0.9 + 0.3 * Math.sin(t * 6 + i));
    ctx.fillStyle = i % 4 ? '#d64933' : '#f08a24';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang - 0.5) * r * 0.8, y + Math.sin(ang - 0.5) * r * 0.8);
    ctx.lineTo(x + Math.cos(ang) * (r + fl), y + Math.sin(ang) * (r + fl));
    ctx.lineTo(x + Math.cos(ang + 0.6) * r * 0.8, y + Math.sin(ang + 0.6) * r * 0.8);
    ctx.fill();
  }
  // tail tuft (flame-like fin)
  {
    const [x, y, r] = pts[n], [x2, y2] = pts[n - 2];
    const a = Math.atan2(y - y2, x - x2);
    for (let k = -2; k <= 2; k++) {
      const aa = a + k * 0.35 + Math.sin(t * 5 + k) * 0.12, L = r * (3.2 - Math.abs(k) * 0.6);
      ctx.fillStyle = k % 2 ? '#f08a24' : '#d64933';
      ctx.beginPath(); ctx.moveTo(x + Math.cos(aa + 1.4) * r, y + Math.sin(aa + 1.4) * r);
      ctx.quadraticCurveTo(x + Math.cos(aa) * L * 0.6, y + Math.sin(aa) * L * 0.6 + r, x + Math.cos(aa) * L, y + Math.sin(aa) * L);
      ctx.quadraticCurveTo(x + Math.cos(aa) * L * 0.5, y + Math.sin(aa) * L * 0.5 - r, x + Math.cos(aa - 1.4) * r, y + Math.sin(aa - 1.4) * r);
      ctx.fill();
    }
  }
  // body: overlapping disks from tail to head
  for (let i = n; i >= 0; i--) {
    const [x, y, r, u] = pts[i];
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, shade(c1, 0.35)); g.addColorStop(0.6, c1); g.addColorStop(1, shade(c1, -0.55));
    ctx.fillStyle = g; circle(ctx, x, y, r); ctx.fill();
    // scale arcs
    if ((o.q ?? 2) > 0 && i % 1 === 0) {
      ctx.strokeStyle = rgba(shade(c1, 0.5), 0.45); ctx.lineWidth = Math.max(0.6, r * 0.06);
      ctx.beginPath(); ctx.arc(x, y - r * 0.15, r * 0.55, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
    // belly plate
    ctx.fillStyle = rgba(c2, 0.85);
    ellipse(ctx, x, y + r * 0.55, r * 0.55, r * 0.28); ctx.fill();
    // moving glint
    const gl = Math.pow(Math.max(0, Math.sin(u * 20 - t * 5)), 8);
    if (gl > 0.05) glow(ctx, x, y - r * 0.3, r * 0.9, '#fff4c2', gl * 0.5);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ celebration props

/** Koi (side view) of length L facing +x. pattern: 'kohaku'|'ogon'|'showa'|'asagi'. */
export function koi(ctx, L, t, pattern = 'kohaku') {
  const body = pattern === 'ogon' ? '#f2b636' : pattern === 'asagi' ? '#8fb3c9' : '#fbf6ee';
  const spot = pattern === 'showa' ? '#1b1416' : '#e2461f';
  const sw = Math.sin(t * 12) * 0.12;
  // tail
  ctx.save();
  ctx.translate(-L * 0.42, 0); ctx.rotate(sw);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.18, -L * 0.2, -L * 0.3, -L * 0.18); ctx.quadraticCurveTo(-L * 0.18, 0, -L * 0.3, L * 0.18); ctx.quadraticCurveTo(-L * 0.18, L * 0.2, 0, 0);
  ctx.fillStyle = rgba(pattern === 'showa' ? '#f3ece0' : body, 0.85); ctx.fill();
  ctx.strokeStyle = rgba('#7a5040', 0.3); ctx.lineWidth = L * 0.008;
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-L * 0.28, i * L * 0.05); ctx.stroke(); }
  ctx.restore();
  // fins
  ctx.fillStyle = rgba(body, 0.8);
  ctx.beginPath(); ctx.moveTo(L * 0.1, L * 0.08); ctx.quadraticCurveTo(L * 0.02, L * 0.25 + sw * L * 0.2, -L * 0.08, L * 0.2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(L * 0.05, -L * 0.1); ctx.quadraticCurveTo(-L * 0.1, -L * 0.22, -L * 0.25, -L * 0.1); ctx.closePath(); ctx.fill();
  // body
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.45, -L * 0.14, L * 0.1, -L * 0.17, -L * 0.2, -L * 0.1);
  ctx.quadraticCurveTo(-L * 0.4, -L * 0.04, -L * 0.45, 0);
  ctx.quadraticCurveTo(-L * 0.4, L * 0.05, -L * 0.2, L * 0.09);
  ctx.bezierCurveTo(L * 0.1, L * 0.15, L * 0.45, L * 0.12, L * 0.5, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -L * 0.17, 0, L * 0.15);
  g.addColorStop(0, shade(body, -0.1)); g.addColorStop(0.4, shade(body, 0.2)); g.addColorStop(1, shade(body, -0.2));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = spot;
  if (pattern !== 'ogon') {
    ellipse(ctx, L * 0.32, -L * 0.06, L * 0.12, L * 0.08, 0.3); ctx.fill();
    ellipse(ctx, L * 0.02, -L * 0.1, L * 0.16, L * 0.07, -0.2); ctx.fill();
    ellipse(ctx, -L * 0.25, -L * 0.03, L * 0.08, L * 0.06); ctx.fill();
    if (pattern === 'showa') { ctx.fillStyle = '#e2461f'; ellipse(ctx, L * 0.15, L * 0.02, L * 0.1, L * 0.05); ctx.fill(); }
  }
  // scale shimmer
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = L * 0.006;
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(L * (0.3 - i * 0.07), -L * 0.02, L * 0.05, -1.2, 1.2); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = rgba('#3a2620', 0.5); ctx.lineWidth = L * 0.01; ctx.stroke();
  // eye + whisker
  ctx.fillStyle = '#16100e'; circle(ctx, L * 0.4, -L * 0.035, L * 0.022); ctx.fill();
  ctx.fillStyle = '#fff'; circle(ctx, L * 0.405, -L * 0.04, L * 0.007); ctx.fill();
  ctx.strokeStyle = rgba('#3a2620', 0.6); ctx.beginPath(); ctx.moveTo(L * 0.48, L * 0.02); ctx.quadraticCurveTo(L * 0.52, L * 0.07, L * 0.47, L * 0.1); ctx.stroke();
}

/** Flying tancho crane (side), size s, wing phase. */
export function crane(ctx, x, y, s, phase, dir = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir, 1);
  const f = Math.sin(phase);
  // far wing
  ctx.fillStyle = '#d9dde2';
  ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.05); ctx.quadraticCurveTo(-s * 0.2, -s * (0.2 + f * 0.6), -s * 0.55, -s * (0.1 + f * 0.75)); ctx.lineTo(-s * 0.25, s * 0.02); ctx.closePath(); ctx.fill();
  // body
  ctx.fillStyle = '#ffffff'; ellipse(ctx, 0, 0, s * 0.32, s * 0.09, -0.05); ctx.fill();
  // tail black
  ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.moveTo(-s * 0.25, -s * 0.03); ctx.lineTo(-s * 0.45, s * 0.02); ctx.lineTo(-s * 0.25, s * 0.06); ctx.fill();
  // neck & head
  ctx.strokeStyle = '#141414'; ctx.lineWidth = s * 0.05; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(s * 0.25, -s * 0.02); ctx.quadraticCurveTo(s * 0.45, -s * 0.05, s * 0.6, -s * 0.06); ctx.stroke();
  ctx.fillStyle = '#d7262e'; circle(ctx, s * 0.6, -s * 0.085, s * 0.025); ctx.fill();
  ctx.strokeStyle = '#a7a06a'; ctx.lineWidth = s * 0.02; ctx.beginPath(); ctx.moveTo(s * 0.62, -s * 0.06); ctx.lineTo(s * 0.75, -s * 0.05); ctx.stroke();
  // legs trailing
  ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = s * 0.015; ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.05); ctx.lineTo(-s * 0.62, s * 0.1); ctx.stroke();
  // near wing with black primaries
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(s * 0.05, -s * 0.03); ctx.quadraticCurveTo(-s * 0.05, -s * (0.25 + f * 0.7), -s * 0.45, -s * (0.15 + f * 0.85)); ctx.lineTo(-s * 0.2, s * 0.04); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#151515';
  ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * (0.12 + f * 0.62)); ctx.lineTo(-s * 0.45, -s * (0.15 + f * 0.85)); ctx.lineTo(-s * 0.22, s * 0.035); ctx.lineTo(-s * 0.15, s * 0.0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** Origami crane (folded paper, side view), size s, colour col; flap -1..1 moves the wings. */
export function origamiCrane(ctx, x, y, s, rot, col, flap = 0) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  const lt = shade(col, 0.28), dk = shade(col, -0.28), wy = -s * (0.75 + flap * 0.2);
  const tri = (pts, c) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); };
  tri([-s * 0.05, -s * 0.05, -s * 0.35 + flap * s * 0.05, wy, s * 0.12, -s * 0.05], dk); // far wing
  tri([-s * 0.25, 0, s * 0.25, 0, 0, s * 0.2], col); // body keel
  tri([-s * 0.25, 0, 0, -s * 0.06, 0, s * 0.2], dk);
  tri([s * 0.12, 0, s * 0.22, 0, s * 0.6, -s * 0.5], lt); // neck
  tri([s * 0.6, -s * 0.5, s * 0.66, -s * 0.48, s * 0.74, -s * 0.36], dk); // head (folded beak)
  tri([-s * 0.12, 0, -s * 0.22, 0, -s * 0.62, -s * 0.42], col); // tail
  tri([s * 0.02, -s * 0.04, s * 0.05 + flap * s * 0.05, wy * 1.05, s * 0.28, -s * 0.03], lt); // near wing
  ctx.strokeStyle = rgba(shade(col, -0.5), 0.45); ctx.lineWidth = Math.max(0.5, s * 0.012);
  ctx.beginPath(); ctx.moveTo(s * 0.02, -s * 0.04); ctx.lineTo(s * 0.05 + flap * s * 0.05, wy * 1.05); ctx.moveTo(-s * 0.25, 0); ctx.lineTo(s * 0.25, 0); ctx.stroke();
  ctx.restore();
}

/** Daruma doll on the floor (feet y), height s. eyeP: second eye painting progress. wob: rotation. */
export function daruma(ctx, x, y, s, eyeP, wob = 0, col = '#c8202a') {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(wob); ctx.translate(0, -s * 0.5);
  // body
  const g = ctx.createRadialGradient(-s * 0.15, -s * 0.2, s * 0.05, 0, 0, s * 0.55);
  g.addColorStop(0, shade(col, 0.3)); g.addColorStop(0.6, col); g.addColorStop(1, shade(col, -0.45));
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.5, 0, 0, TAU); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#2a0c0c'; ctx.lineWidth = s * 0.015; ctx.stroke();
  // gold belly pattern
  ctx.strokeStyle = '#e9b949'; ctx.lineWidth = s * 0.02;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, s * 0.42, s * (0.12 + i * 0.07), Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
  // face
  const fg = ctx.createRadialGradient(0, -s * 0.12, 0, 0, -s * 0.1, s * 0.25);
  fg.addColorStop(0, '#fff8ec'); fg.addColorStop(1, '#f0dcc0');
  ctx.beginPath(); ctx.ellipse(0, -s * 0.1, s * 0.26, s * 0.22, 0, 0, TAU); ctx.fillStyle = fg; ctx.fill();
  ctx.strokeStyle = '#1a1010'; ctx.lineWidth = s * 0.012; ctx.stroke();
  // eyebrows (crane-shaped) and moustache (turtle-shaped)
  ctx.strokeStyle = '#1a1010'; ctx.lineCap = 'round'; ctx.lineWidth = s * 0.035;
  ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.2); ctx.quadraticCurveTo(-s * 0.12, -s * 0.28, -s * 0.04, -s * 0.22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.2, -s * 0.2); ctx.quadraticCurveTo(s * 0.12, -s * 0.28, s * 0.04, -s * 0.22); ctx.stroke();
  ctx.lineWidth = s * 0.03;
  ctx.beginPath(); ctx.moveTo(-s * 0.12, s * 0.0); ctx.quadraticCurveTo(-s * 0.05, -s * 0.04, 0, s * 0.0); ctx.quadraticCurveTo(s * 0.05, -s * 0.04, s * 0.12, s * 0.0); ctx.stroke();
  // eyes: white circles; left eye painted
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#ffffff'; circle(ctx, sx * s * 0.1, -s * 0.12, s * 0.055); ctx.fill();
    ctx.strokeStyle = '#1a1010'; ctx.lineWidth = s * 0.008; ctx.stroke();
  }
  ctx.fillStyle = '#120a0a'; circle(ctx, -s * 0.1, -s * 0.12, s * 0.04); ctx.fill();
  if (eyeP > 0) { // brush painting the second eye: a spiral fill
    ctx.beginPath(); ctx.moveTo(s * 0.1, -s * 0.12);
    ctx.arc(s * 0.1, -s * 0.12, s * 0.042, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(eyeP)); ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Maneki-neko (beckoning cat) sitting on the floor at (x, y), height s; wave phase. */
export function manekiNeko(ctx, x, y, s, wave) {
  ctx.save();
  ctx.translate(x, y);
  // body
  const g = ctx.createRadialGradient(-s * 0.1, -s * 0.4, s * 0.05, 0, -s * 0.3, s * 0.45);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e6ddd2');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, -s * 0.28, s * 0.27, s * 0.3, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#3a2a24'; ctx.lineWidth = s * 0.012; ctx.stroke();
  // calico spots
  ctx.fillStyle = '#e59a3a'; ellipse(ctx, s * 0.15, -s * 0.35, s * 0.08, s * 0.1); ctx.fill();
  ctx.fillStyle = '#2a2220'; ellipse(ctx, -s * 0.16, -s * 0.15, s * 0.06, s * 0.07); ctx.fill();
  // koban coin held
  const cg = ctx.createLinearGradient(-s * 0.15, -s * 0.3, s * 0.15, -s * 0.1);
  cg.addColorStop(0, '#fff1a8'); cg.addColorStop(0.5, '#e8b030'); cg.addColorStop(1, '#b07a14');
  ctx.fillStyle = cg; ellipse(ctx, s * 0.02, -s * 0.2, s * 0.12, s * 0.16); ctx.fill();
  ctx.strokeStyle = '#8a5a0a'; ctx.lineWidth = s * 0.01; ctx.stroke();
  // head
  const hy = -s * 0.68;
  ctx.fillStyle = '#ffffff';
  for (const sx of [-1, 1]) { // ears
    ctx.beginPath(); ctx.moveTo(sx * s * 0.2, hy - s * 0.05); ctx.lineTo(sx * s * 0.24, hy - s * 0.28); ctx.lineTo(sx * s * 0.05, hy - s * 0.16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f4a0a8'; ctx.beginPath(); ctx.moveTo(sx * s * 0.19, hy - s * 0.09); ctx.lineTo(sx * s * 0.22, hy - s * 0.23); ctx.lineTo(sx * s * 0.09, hy - s * 0.15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
  }
  ctx.beginPath(); ctx.ellipse(0, hy, s * 0.25, s * 0.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
  // face: happy closed eyes, nose, whiskers
  ctx.strokeStyle = '#2a1a16'; ctx.lineWidth = s * 0.014; ctx.lineCap = 'round';
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * s * 0.09, hy, s * 0.04, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  ctx.fillStyle = '#e06070'; circle(ctx, 0, hy + s * 0.04, s * 0.016); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-s * 0.03, hy + s * 0.08); ctx.quadraticCurveTo(0, hy + s * 0.1, 0, hy + s * 0.06); ctx.quadraticCurveTo(0, hy + s * 0.1, s * 0.03, hy + s * 0.08); ctx.stroke();
  ctx.lineWidth = s * 0.006;
  for (const sx of [-1, 1]) for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(sx * s * 0.12, hy + s * 0.05); ctx.lineTo(sx * s * 0.3, hy + s * (0.03 + k * 0.03)); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,120,140,0.35)'; ellipse(ctx, -s * 0.15, hy + s * 0.05, s * 0.04, s * 0.025); ctx.fill(); ellipse(ctx, s * 0.15, hy + s * 0.05, s * 0.04, s * 0.025); ctx.fill();
  // collar + bell
  ctx.strokeStyle = '#c8202a'; ctx.lineWidth = s * 0.04;
  ctx.beginPath(); ctx.arc(0, hy - s * 0.02, s * 0.2, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
  const bg = ctx.createRadialGradient(-s * 0.01, hy + s * 0.18, 0, 0, hy + s * 0.2, s * 0.045);
  bg.addColorStop(0, '#fff3b0'); bg.addColorStop(1, '#c08a10');
  ctx.fillStyle = bg; circle(ctx, 0, hy + s * 0.2, s * 0.04); ctx.fill();
  // raised beckoning paw
  ctx.save();
  ctx.translate(s * 0.2, hy + s * 0.1); ctx.rotate(-0.25 + Math.sin(wave) * 0.45);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#3a2a24'; ctx.lineWidth = s * 0.012;
  ctx.beginPath(); ctx.ellipse(s * 0.03, -s * 0.12, s * 0.07, s * 0.15, 0.1, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f4a0a8'; ellipse(ctx, s * 0.035, -s * 0.18, s * 0.03, s * 0.025); ctx.fill();
  for (let k = -1; k <= 1; k++) { circle(ctx, s * (0.035 + k * 0.03), -s * 0.235, s * 0.012); ctx.fill(); }
  ctx.strokeStyle = '#3a2a24'; ctx.lineWidth = s * 0.008;
  for (let k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(s * (0.035 + k * 0.018), -s * 0.27); ctx.lineTo(s * (0.035 + k * 0.016), -s * 0.245); ctx.stroke(); }
  ctx.restore();
  ctx.restore();
}

/** Taiko drum (3/4 view) on a stand, base at (x, y), size s; hit pulse 0..1. */
export function taiko(ctx, x, y, s, hit, tomoeRot = 0) {
  ctx.save();
  ctx.translate(x, y);
  // stand (wooden X legs)
  ctx.strokeStyle = '#3a2214'; ctx.lineWidth = s * 0.06; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.4, 0); ctx.lineTo(s * 0.2, -s * 0.45); ctx.moveTo(s * 0.4, 0); ctx.lineTo(-s * 0.2, -s * 0.45); ctx.stroke();
  const cy = -s * 0.62, sc = 1 + hit * 0.05;
  ctx.translate(0, cy); ctx.scale(sc, sc);
  const hx = -s * 0.1, bx = s * 0.22, R = s * 0.36;
  // barrel (between the front head and the back head)
  const g = ctx.createLinearGradient(0, -R * 1.1, 0, R * 1.1);
  g.addColorStop(0, '#d07a3a'); g.addColorStop(0.35, '#a0522d'); g.addColorStop(0.8, '#5a2810'); g.addColorStop(1, '#3a1a0a');
  ctx.beginPath();
  ctx.moveTo(hx, -R);
  ctx.bezierCurveTo(hx + s * 0.1, -R * 1.18, bx - s * 0.05, -R * 1.12, bx, -R * 0.92);
  ctx.ellipse(bx, 0, R * 0.32, R * 0.92, 0, -Math.PI / 2, Math.PI / 2);
  ctx.bezierCurveTo(bx - s * 0.05, R * 1.12, hx + s * 0.1, R * 1.18, hx, R);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(40,15,5,0.8)'; ctx.lineWidth = s * 0.012; ctx.stroke();
  // wood staves
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(60,25,8,0.35)'; ctx.lineWidth = s * 0.008;
  for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(hx, i * R * 0.22); ctx.quadraticCurveTo((hx + bx) / 2, i * R * 0.26, bx, i * R * 0.2); ctx.stroke(); }
  ctx.restore();
  // studs along the rim
  ctx.fillStyle = '#f0d070';
  for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + (i / 13) * Math.PI; circle(ctx, hx + Math.cos(a) * R * 0.36 + s * 0.015, Math.sin(a) * R * 1.02, s * 0.014); ctx.fill(); }
  // front head
  const hg = ctx.createRadialGradient(hx - R * 0.1, -R * 0.2, 0, hx, 0, R);
  hg.addColorStop(0, mix('#f8ecd0', '#ffffff', hit)); hg.addColorStop(1, '#cdb487');
  ctx.beginPath(); ctx.ellipse(hx, 0, R * 0.34, R, 0, 0, TAU);
  ctx.fillStyle = hg; ctx.fill();
  ctx.strokeStyle = '#2a1206'; ctx.lineWidth = s * 0.02; ctx.stroke();
  // mitsudomoe painted on the head (squashed for the 3/4 view)
  ctx.save(); ctx.translate(hx, 0); ctx.scale(0.34, 1); ctx.rotate(tomoeRot);
  const cols = ['#c8202a', '#1a1a1a', '#e2a400'];
  for (let i = 0; i < 3; i++) {
    ctx.rotate(TAU / 3);
    ctx.fillStyle = cols[i];
    ctx.beginPath(); ctx.arc(0, -R * 0.3, R * 0.22, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(R * 0.22, -R * 0.3); ctx.quadraticCurveTo(R * 0.32, R * 0.3, -R * 0.35, R * 0.42); ctx.quadraticCurveTo(R * 0.05, R * 0.12, -R * 0.22, -R * 0.3); ctx.fill();
  }
  ctx.restore();
  if (hit > 0.05) glow(ctx, hx, 0, R * 1.2, '#fff4d0', hit * 0.5);
  ctx.restore();
}

/** Folding fan (sensu) opened by open (0..1), radius s, pointing up from the pivot (x, y). */
export function sensu(ctx, x, y, s, rot, open, c1 = '#c8202a', c2 = '#f6efe0') {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  const half = (Math.PI * 0.43) * clamp(open) + 0.05, n = 14;
  // paper
  const g = ctx.createRadialGradient(0, 0, s * 0.35, 0, 0, s);
  g.addColorStop(0, c2); g.addColorStop(1, mix(c2, c1, 0.25));
  ctx.beginPath(); ctx.arc(0, 0, s, -Math.PI / 2 - half, -Math.PI / 2 + half); ctx.arc(0, 0, s * 0.38, -Math.PI / 2 + half, -Math.PI / 2 - half, true); ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  // red sun / waves design
  ctx.save(); ctx.clip();
  ctx.fillStyle = c1; circle(ctx, 0, -s * 0.72, s * 0.17); ctx.fill();
  ctx.strokeStyle = rgba(c1, 0.6); ctx.lineWidth = s * 0.02;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, s * (0.48 + i * 0.07), -Math.PI / 2 - half, -Math.PI / 2 + half); ctx.stroke(); }
  // pleats
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 - half + (2 * half) * (i / n);
    ctx.strokeStyle = i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = s * 0.012;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.38, Math.sin(a) * s * 0.38); ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); ctx.stroke();
  }
  ctx.restore();
  // ribs
  ctx.strokeStyle = '#3a2214'; ctx.lineWidth = s * 0.025;
  for (const k of [-1, 1]) { const a = -Math.PI / 2 + k * half; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * s * 1.02, Math.sin(a) * s * 1.02); ctx.stroke(); }
  ctx.fillStyle = '#c9a248'; circle(ctx, 0, 0, s * 0.04); ctx.fill();
  ctx.restore();
}

/** Koinobori (carp streamer) attached at (x, y), length L, waving in wind. */
export function koinobori(ctx, x, y, L, t, c = '#c8202a', seed = 1) {
  const n = 16, pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push([x + u * L, y + Math.sin(t * 5 - u * 6 + seed) * L * 0.06 * u + u * L * 0.08, L * 0.12 * (1 - u * 0.45) * (0.85 + 0.15 * Math.sin(t * 7 - u * 8 + seed))]);
  }
  ctx.save();
  ctx.beginPath();
  pts.forEach(([px, py, r], i) => (i ? ctx.lineTo(px, py - r) : ctx.moveTo(px, py - r)));
  const tail = pts[n];
  ctx.lineTo(tail[0] + L * 0.08, tail[1] - tail[2] * 1.4); ctx.lineTo(tail[0] + L * 0.02, tail[1]); ctx.lineTo(tail[0] + L * 0.08, tail[1] + tail[2] * 1.4);
  for (let i = n; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1] + pts[i][2]);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y - L * 0.12, 0, y + L * 0.12);
  g.addColorStop(0, shade(c, 0.25)); g.addColorStop(0.5, c); g.addColorStop(1, shade(c, -0.35));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba('#ffffff', 0.45); ctx.lineWidth = L * 0.008;
  for (let i = 3; i < n; i++) { const [px, py, r] = pts[i]; ctx.beginPath(); ctx.arc(px - r * 0.3, py, r * 0.7, -1, 1); ctx.stroke(); }
  ctx.restore();
  // mouth ring and eye
  const [hx, hy, hr] = pts[0];
  ctx.strokeStyle = '#e8d8a0'; ctx.lineWidth = L * 0.02; ctx.beginPath(); ctx.ellipse(hx, hy, L * 0.02, hr, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#ffffff'; circle(ctx, hx + L * 0.09, hy - hr * 0.2, hr * 0.38); ctx.fill();
  ctx.fillStyle = '#111'; circle(ctx, hx + L * 0.09, hy - hr * 0.2, hr * 0.2); ctx.fill();
  ctx.restore();
}

/** Gold koban coin (spinning). */
export function koban(ctx, x, y, s, spin) {
  const sx = Math.max(0.12, Math.abs(Math.cos(spin)));
  const g = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#e8b030'); g.addColorStop(1, '#a86e10');
  ctx.fillStyle = g;
  ellipse(ctx, x, y, s * 0.7 * sx, s); ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,0,0.6)'; ctx.lineWidth = Math.max(0.5, s * 0.08); ctx.stroke();
}

/** Confetti/paper streamers falling from (x0..x0+span, y0) after t0. */
export function confetti(ctx, w, h, t, t0, o = {}) {
  const dt = t - t0;
  if (dt < 0) return;
  const n = o.n ?? 60, U = Math.min(w, h), R = rands(o.seed ?? 71, n, 6), cols = o.colors || ['#e63946', '#f4a261', '#ffd166', '#2a9d8f', '#ffffff', '#ff8fab'];
  for (let i = 0; i < n; i++) {
    const r = R[i];
    const vx = (r[0] - 0.5) * U * (o.burst ?? 1.2), vy = -U * (0.2 + r[1] * 0.6) * (o.up ?? 1);
    const drag = 1 - Math.exp(-dt * 2.5);
    const x = (o.x ?? w / 2) + vx * drag / 2.5 * 2 + Math.sin(dt * 3 + i) * U * 0.02;
    const y = (o.y ?? h * 0.2) + vy * drag / 2.5 * 2 + dt * U * (0.12 + r[2] * 0.1);
    if (y > h + 20) continue;
    const s = U * (0.006 + r[3] * 0.008);
    ctx.save(); ctx.translate(x, y); ctx.rotate(dt * (2 + r[4] * 6) + i);
    ctx.scale(1, Math.cos(dt * (4 + r[5] * 6) + i));
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
    ctx.restore();
  }
}

/** Shooting star streak from (x, y) heading ang, progress p (0..1). */
export function shootingStar(ctx, x, y, ang, len, p, U) {
  if (p <= 0 || p >= 1) return;
  const hx = x + Math.cos(ang) * len * p, hy = y + Math.sin(ang) * len * p;
  const tl = len * 0.35 * Math.sin(p * Math.PI);
  const g = ctx.createLinearGradient(hx, hy, hx - Math.cos(ang) * tl, hy - Math.sin(ang) * tl);
  g.addColorStop(0, 'rgba(255,250,220,0.95)'); g.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.save();
  ctx.strokeStyle = g; ctx.lineWidth = U * 0.006; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - Math.cos(ang) * tl, hy - Math.sin(ang) * tl); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, hx, hy, U * 0.025, '#fff2c0', 0.8 * Math.sin(p * Math.PI));
  ctx.restore();
}

/** Four-point sparkle star. */
export function twinkle(ctx, x, y, r, a, color = '#fff6c8') {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(a);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}
