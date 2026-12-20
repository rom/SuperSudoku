// Japanese living room (washitsu): tatami floor with heri borders, a
// sao-buchi wooden ceiling, tokonoma alcove with a seasonal hanging scroll and
// ikebana, chigaidana shelves, gold fusuma painted with cranes and waves,
// glowing shoji, an engawa veranda open onto a small seasonal garden, a
// kotatsu with mikan and a steaming dobin teapot, a calico cat asleep on a
// zabuton, an andon floor lantern and a hanging lamp.
// Static parts are drawn once by drawBack (cached by the Stage); drawAnim
// adds the cheap living details (steam, the cat breathing, the fūrin, falling
// petals/leaves/snow in the garden, dust in the sunbeam, lamp flicker).
import {
  unit, dprOf, memo, makeCanvas, blit, glowAt, bloom, puffAt, gradedLayer, GRADE, mc, vignette, lightPool,
  bossUnderglow, skyFill, stars, nebula, moon, softCloud, cloud, lightning, drawFlash, rain, fireflies, twinkles, moodAnim, moodFront,
  SEASON, seasonFall, brush, seigaiha, woodRect, pine, seasonTree, stoneLantern, planet,
} from './_kitB.js';
import { rng, clamp, lerp, mix, shade, rgba, TAU, noise1, curve, contactShadow, roundRect } from '../kit.js';

const ZB = 8;      // distance to the back wall (m)
const HE = 1.05;   // eye height (seated, m)
const HC = 2.45;   // ceiling height (m)
const TOK = [-3.4, -1.8], TANA = [-4.9, -3.4], SHO = [-1.8, 1.8], ENG = [1.8, 5.4];

function layout(w, h) {
  const u = unit(w, h), port = h > w * 1.1;
  const cx = w / 2, S = 0.8 * Math.min(w, h);
  const m = u * 200;
  const yB = h * (port ? 0.52 : 0.66);
  const vy = yB - HE * m;
  const P = (X, Y, Z) => { const k = ZB / Z; return [cx + X * m * k, vy + (HE - Y) * m * k]; };
  const kAt = (y) => (y - vy) / (HE * m);
  const ZAt = (y) => ZB / kAt(y);
  const XAt = (x, y) => (x - cx) / (m * kAt(y));
  const bx = (X) => cx + X * m, by = (Y) => yB - Y * m;
  const side = Math.max(0, (w - S) / 2);
  const L = { u, port, cx, S, m, yB, vy, P, kAt, ZAt, XAt, bx, by, side, w, h };
  // anchors (screen space): cat on zabuton (left front), kotatsu (right), andon (left)
  L.ps = port ? 0.62 : 1; // prop scale (phones get smaller furniture)
  L.cat = port ? { x: w * 0.24, y: h * 0.905 } : { x: Math.max(u * 150, cx - S / 2 - side * 0.45), y: h * 0.905 };
  L.kot = port ? { x: w * 0.73, y: h * 0.86 } : { x: Math.min(w - u * 170, cx + S / 2 + side * 0.5), y: h * 0.78 };
  L.andon = port ? { x: w * 0.07, y: h * 0.77 } : { x: Math.max(u * 70, cx - S / 2 - side * 0.8), y: h * 0.73 };
  L.opening = [bx(ENG[0]), by(1.8), bx(ENG[1]) - bx(ENG[0]), yB - by(1.8)];
  L.shoji = [bx(SHO[0]), by(1.8), bx(SHO[1]) - bx(SHO[0]), yB - by(1.8)];
  L.lamp = port ? P(0, 2.05, ZB * 0.6) : P(-1.4, 2.05, ZB * 0.62);
  return L;
}

const SKY = {
  day: [[0, '#5d9ad8'], [0.6, '#a8d0ee'], [1, '#e8f2f4']],
  dusk: [[0, '#4a4a8a'], [0.45, '#d8708a'], [0.8, '#ffb070'], [1, '#ffe0a0']],
  night: [[0, '#070d24'], [0.6, '#14204a'], [1, '#2a3864']],
  storm: [[0, '#1e252e'], [0.6, '#3a4652'], [1, '#56646c']],
  boss: [[0, '#14020c'], [0.5, '#5a0a2a'], [1, '#d8303a']],
  cosmic: [[0, '#06031c'], [0.6, '#24105a'], [1, '#6a3a9a']],
};
const ROOM_GRADE = {
  day: null,
  dusk: [[0, '#f8c8a8'], [0.6, '#f0b090'], [1, '#d89880']],
  night: [[0, '#4a5694'], [0.6, '#3c4680'], [1, '#2e3664']],
  storm: [[0, '#6a7282'], [1, '#4a5260']],
  boss: [[0, '#9a3050'], [0.5, '#7a2040'], [1, '#521230']],
  cosmic: [[0, '#7a5ac0'], [0.6, '#5a4098'], [1, '#3a2a70']],
};
const GARDEN_GRADE = {
  day: null, dusk: [[0, '#ffc898'], [1, '#c87868']], night: [[0, '#3a4a8a'], [1, '#1e2650']],
  storm: [[0, '#5a6470'], [1, '#3a424e']], boss: [[0, '#8a2040'], [1, '#3a0a1e']], cosmic: [[0, '#6a48b0'], [1, '#2a1c58']],
};
const lit = (mood) => (mood === 'night' ? 1 : mood === 'storm' ? 0.85 : mood === 'boss' ? 0.6 : mood === 'dusk' ? 0.45 : mood === 'cosmic' ? 0.7 : 0);
const LAMP = { night: '#ffb860', storm: '#ffb860', dusk: '#ffc070', boss: '#ff5a3a', cosmic: '#ffd080', day: '#ffd8a0' };

// ------------------------------------------------------------------ helpers

function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
function quadFill(ctx, pts, fill) { poly(ctx, pts); ctx.fillStyle = fill; ctx.fill(); }

/** Earth plaster (tsuchikabe) with fine speckles. */
function plaster(ctx, x, y, w, h, base, rand, u) {
  ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, rgba('#000000', 0.12)); g.addColorStop(0.4, rgba('#000000', 0)); g.addColorStop(1, rgba('#000000', 0.08));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  const n = Math.min(2500, Math.round(w * h / (u * u * 90)));
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rgba(rand() < 0.5 ? shade(base, -0.3) : shade(base, 0.3), 0.25 + rand() * 0.3);
    const s = Math.max(0.6, u * (0.6 + rand() * 1.2));
    ctx.fillRect(x + rand() * w, y + rand() * h, s, s);
  }
}

/** Square wooden post (hashira). */
function post(ctx, x, y0, y1, wd, base, rand) {
  woodRect(ctx, x - wd / 2, y0, wd, y1 - y0, base, rand, { vertical: true, lines: 6, hi: 0.18, lo: 0.3 });
  ctx.fillStyle = rgba('#000000', 0.18); ctx.fillRect(x + wd * 0.28, y0, wd * 0.22, y1 - y0);
  ctx.fillStyle = rgba('#ffffff', 0.12); ctx.fillRect(x - wd / 2, y0, wd * 0.12, y1 - y0);
}

/** Horizontal beam (kamoi / nageshi). */
function beam(ctx, x0, x1, y, hh, base, rand) {
  woodRect(ctx, x0, y, x1 - x0, hh, base, rand, { lines: 4, hi: 0.2, lo: 0.35 });
  ctx.fillStyle = rgba('#000000', 0.25); ctx.fillRect(x0, y + hh - Math.max(1, hh * 0.15), x1 - x0, Math.max(1, hh * 0.15));
}

// ------------------------------------------------------------------ crane + waves (fusuma painting)

function crane(ctx, x, y, s, dir, flap, ink = '#1a1410') {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
  const wing = (f, far) => {
    const ty = -0.75 * f, tx = -0.28 + Math.abs(f) * 0.05;
    ctx.beginPath();
    ctx.moveTo(0.12, -0.04);
    ctx.quadraticCurveTo(0.05, ty * 0.6 - 0.05, tx, ty);
    ctx.lineTo(tx - 0.12, ty + 0.06 * Math.sign(f || 1));
    ctx.quadraticCurveTo(-0.2, ty * 0.4, -0.12, 0.02);
    ctx.closePath();
    ctx.fillStyle = far ? '#e6e0d4' : '#fbf8f0'; ctx.fill();
    ctx.lineWidth = 0.012; ctx.strokeStyle = ink; ctx.stroke();
    // black primaries
    ctx.fillStyle = ink;
    for (let i = 0; i < 4; i++) {
      const k = i / 4;
      const px = lerp(tx, -0.17, k * 0.6), py = lerp(ty, ty * 0.45, k * 0.6);
      ctx.beginPath(); ctx.ellipse(px - 0.04, py + 0.02 * Math.sign(f || 1), 0.075, 0.018, Math.atan2(ty, tx) + 0.3, 0, TAU); ctx.fill();
    }
  };
  wing(flap * 0.9 + 0.1, true);
  // legs
  ctx.strokeStyle = ink; ctx.lineWidth = 0.014; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-0.22, 0.05); ctx.lineTo(-0.82, 0.12); ctx.moveTo(-0.22, 0.06); ctx.lineTo(-0.8, 0.16); ctx.stroke();
  // tail (black bustle)
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.moveTo(-0.18, -0.03); ctx.quadraticCurveTo(-0.4, -0.02, -0.42, 0.06); ctx.quadraticCurveTo(-0.3, 0.08, -0.15, 0.05); ctx.fill();
  // body
  ctx.beginPath(); ctx.ellipse(0, 0, 0.3, 0.085, -0.05, 0, TAU); ctx.fillStyle = '#fbf8f0'; ctx.fill();
  ctx.lineWidth = 0.012; ctx.stroke();
  // neck + head
  ctx.lineWidth = 0.05; ctx.strokeStyle = '#fbf8f0';
  ctx.beginPath(); ctx.moveTo(0.22, -0.02); ctx.quadraticCurveTo(0.5, -0.1, 0.82, -0.06); ctx.stroke();
  ctx.lineWidth = 0.045; ctx.strokeStyle = ink;
  ctx.beginPath(); ctx.moveTo(0.5, -0.085); ctx.quadraticCurveTo(0.68, -0.09, 0.82, -0.06); ctx.stroke();
  ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0.84, -0.06, 0.035, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d8202a'; ctx.beginPath(); ctx.arc(0.845, -0.085, 0.02, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 0.014;
  ctx.beginPath(); ctx.moveTo(0.87, -0.06); ctx.lineTo(1.02, -0.035); ctx.stroke();
  wing(flap, false);
  ctx.restore();
}

/** Rinpa-style golden cloud band (suyari-gasumi). */
function goldCloud(ctx, x, y, wd, hh, col) {
  ctx.beginPath();
  ctx.moveTo(x, y + hh / 2);
  ctx.arc(x + hh / 2, y + hh / 2, hh / 2, Math.PI, Math.PI * 1.5);
  ctx.lineTo(x + wd - hh / 2, y);
  ctx.arc(x + wd - hh / 2, y + hh / 2, hh / 2, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + hh / 2, y + hh);
  ctx.arc(x + hh / 2, y + hh / 2, hh / 2, Math.PI / 2, Math.PI);
  const g = ctx.createLinearGradient(0, y, 0, y + hh);
  g.addColorStop(0, shade(col, 0.35)); g.addColorStop(1, shade(col, 0.05));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = rgba(shade(col, -0.35), 0.7); ctx.lineWidth = Math.max(0.7, hh * 0.05); ctx.stroke();
}

/** Stylised curling waves (indigo with white foam claws) across [x0,x1], crest line at y. */
function paintedWaves(ctx, x0, x1, y, y1, s, rand) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y - s * 2, x1 - x0, y1 - y + s * 2); ctx.clip();
  const g = ctx.createLinearGradient(0, y - s, 0, y1);
  g.addColorStop(0, '#2c5a92'); g.addColorStop(1, '#13284e');
  // body under crests
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x0, y1);
  for (let x = x0; x <= x1 + s; x += s * 1.6) {
    const hh = s * (0.6 + rand() * 0.8);
    ctx.lineTo(x, y + s * 0.3);
    ctx.quadraticCurveTo(x + s * 0.4, y - hh, x + s * 1.1, y - hh * 0.6);
    ctx.quadraticCurveTo(x + s * 0.9, y - hh * 0.1, x + s * 1.6, y + s * 0.3);
  }
  ctx.lineTo(x1, y1); ctx.closePath(); ctx.fill();
  // flowing lines
  ctx.strokeStyle = rgba('#eaf2ff', 0.75); ctx.lineWidth = Math.max(0.8, s * 0.06);
  for (let j = 1; j < 6; j++) {
    const yy = y + (y1 - y) * j / 6;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += s * 0.5) { const py = yy + Math.sin(x / s * 1.3 + j * 1.7) * s * 0.2; if (x === x0) ctx.moveTo(x, py); else ctx.lineTo(x, py); }
    ctx.stroke();
  }
  // foam claws on crests
  rand = rng(17);
  for (let x = x0; x <= x1 + s; x += s * 1.6) {
    const cx0 = x + s * 0.9, cy0 = y - s * 0.6;
    ctx.fillStyle = '#f6f8fc';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.arc(cx0 + k * s * 0.13, cy0 + k * s * 0.08 + rand() * s * 0.1, s * (0.12 - k * 0.02), 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

/** One gold-leaf fusuma panel ground (with kinpaku squares). */
function goldGround(ctx, x, y, w, h, u, rand) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#e6c46e'); g.addColorStop(0.5, '#cfa850'); g.addColorStop(1, '#b88e3a');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  const sq = Math.max(6, w / 8);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (let yy = y; yy < y + h; yy += sq) for (let xx = x; xx < x + w; xx += sq) {
    ctx.fillStyle = rgba(rand() < 0.5 ? '#fff0b8' : '#8a6420', 0.05 + rand() * 0.07);
    ctx.fillRect(xx, yy, sq, sq);
  }
  ctx.strokeStyle = rgba('#7a5a20', 0.18); ctx.lineWidth = Math.max(0.5, u * 0.6);
  ctx.beginPath();
  for (let yy = y; yy < y + h; yy += sq) { ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); }
  for (let xx = x; xx < x + w; xx += sq) { ctx.moveTo(xx, y); ctx.lineTo(xx, y + h); }
  ctx.stroke();
  ctx.restore();
}

function fusumaFrames(ctx, L, X0, X1, rand) {
  const { bx, by, u } = L;
  const pw = 0.9;
  for (let X = X0; X < X1 - 0.01; X += pw) {
    const x = bx(X), x2 = bx(Math.min(X1, X + pw));
    const fw = Math.max(1.5, L.m * 0.028);
    ctx.fillStyle = '#1a1210';
    ctx.fillRect(x, by(1.8), fw, by(0) - by(1.8)); ctx.fillRect(x2 - fw, by(1.8), fw, by(0) - by(1.8));
    ctx.fillRect(x, by(1.8), x2 - x, fw); ctx.fillRect(x, by(0) - fw, x2 - x, fw);
    ctx.fillStyle = rgba('#ffffff', 0.18); ctx.fillRect(x + fw * 0.2, by(1.8), fw * 0.25, by(0) - by(1.8));
    // hikite (recessed round pull)
    const hx = (Math.round(X / pw) % 2 === 0) ? x2 - L.m * 0.09 : x + L.m * 0.09, hy = by(0.82), hr = L.m * 0.032;
    const hg = ctx.createRadialGradient(hx - hr * 0.3, hy - hr * 0.3, 0, hx, hy, hr);
    hg.addColorStop(0, '#f0d890'); hg.addColorStop(0.7, '#a07830'); hg.addColorStop(1, '#5a4018');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.fill();
    ctx.fillStyle = '#20160e'; ctx.beginPath(); ctx.arc(hx, hy, hr * 0.62, 0, TAU); ctx.fill();
  }
}

function fusumaCranes(ctx, L, X0, X1, rand) {
  const { bx, by, u, m } = L;
  const x0 = bx(X0), x1 = bx(X1), y0 = by(1.8), y1 = by(0);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  goldGround(ctx, x0, y0, x1 - x0, y1 - y0, u, rand);
  for (let i = 0; i < 4; i++) goldCloud(ctx, x0 + (rand() - 0.2) * (x1 - x0) * 0.8, by(1.55 - i * 0.32), (x1 - x0) * (0.35 + rand() * 0.3), m * 0.12, '#e8c870');
  // distant pine island
  ctx.fillStyle = '#5a6a3a';
  const ix = x1 - m * 1.2;
  ctx.beginPath(); ctx.ellipse(ix, by(0.42), m * 0.6, m * 0.12, 0, Math.PI, TAU); ctx.fill();
  pine(ctx, ix - m * 0.15, by(0.45), m * 0.6, rand, '#3a5a34', { lean: -0.3, pads: 4, detail: false });
  paintedWaves(ctx, x0, x1, by(0.36), y1, m * 0.16, rand);
  const flock = [[0.25, 1.35, 0.55, 0.6], [0.5, 1.1, 0.48, -0.5], [0.72, 1.45, 0.4, 0.9], [0.4, 0.75, 0.36, -0.2]];
  for (const [fx, fy, fs, fl] of flock) crane(ctx, lerp(x0, x1, fx), by(fy), m * fs, 1, fl);
  ctx.restore();
  fusumaFrames(ctx, L, X0, X1, rand);
}

function fusumaWaves(ctx, L, X0, X1, rand) {
  const { bx, by, u, m } = L;
  const x0 = bx(X0), x1 = bx(X1), y0 = by(1.8), y1 = by(0);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  goldGround(ctx, x0, y0, x1 - x0, y1 - y0, u, rand);
  for (let i = 0; i < 3; i++) goldCloud(ctx, x0 + rand() * (x1 - x0) * 0.6, by(1.6 - i * 0.28), (x1 - x0) * (0.3 + rand() * 0.3), m * 0.11, '#e8c870');
  // rock with old pine
  ctx.fillStyle = '#3a3a3a';
  const rx = x0 + m * 0.9;
  ctx.beginPath(); ctx.moveTo(rx - m * 0.6, by(0.4)); ctx.lineTo(rx - m * 0.3, by(0.95)); ctx.lineTo(rx + m * 0.1, by(1.05)); ctx.lineTo(rx + m * 0.5, by(0.6)); ctx.lineTo(rx + m * 0.7, by(0.35)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a7a4a'; ctx.beginPath(); ctx.ellipse(rx - m * 0.1, by(0.98), m * 0.3, m * 0.06, 0, Math.PI, TAU); ctx.fill();
  pine(ctx, rx, by(1.0), m * 0.8, rand, '#2f5230', { lean: 0.5, pads: 5, detail: false });
  paintedWaves(ctx, x0, x1, by(0.55), y1, m * 0.22, rand);
  ctx.restore();
  fusumaFrames(ctx, L, X0, X1, rand);
}

// ------------------------------------------------------------------ shoji

function shoji(ctx, x, y, w, h, m, rand, glowCol, opt = {}) {
  const fw = Math.max(1.5, m * 0.035), koshi = m * 0.32;
  // paper
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(glowCol, -0.06)); g.addColorStop(0.5, glowCol); g.addColorStop(1, shade(glowCol, -0.1));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h - koshi);
  // washi fibres
  ctx.strokeStyle = rgba('#ffffff', 0.25); ctx.lineWidth = Math.max(0.4, m * 0.002);
  ctx.beginPath();
  for (let i = 0; i < 26; i++) { const fx = x + rand() * w, fy = y + rand() * (h - koshi); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + m * 0.02, fy + m * 0.01, fx + m * (0.02 + rand() * 0.04), fy - m * 0.01); }
  ctx.stroke();
  // koshi-ita (wood panel at the bottom)
  woodRect(ctx, x, y + h - koshi, w, koshi, '#9a6e44', rand, { lines: 8 });
  // kumiko lattice
  ctx.fillStyle = '#6a4a2e';
  const kw = Math.max(1, m * 0.012);
  for (let i = 1; i < 3; i++) ctx.fillRect(x + w * i / 3 - kw / 2, y, kw, h - koshi);
  for (let j = 1; j < 8; j++) ctx.fillRect(x, y + (h - koshi) * j / 8 - kw / 2, w, kw);
  ctx.fillStyle = rgba('#ffffff', 0.2);
  for (let j = 1; j < 8; j++) ctx.fillRect(x, y + (h - koshi) * j / 8 - kw / 2, w, kw * 0.3);
  // frame
  ctx.fillStyle = '#7a5434';
  ctx.fillRect(x, y, fw, h); ctx.fillRect(x + w - fw, y, fw, h); ctx.fillRect(x, y, w, fw); ctx.fillRect(x, y + h - koshi - fw / 2, w, fw); ctx.fillRect(x, y + h - fw, w, fw);
  ctx.fillStyle = rgba('#000000', 0.2); ctx.fillRect(x + w - fw * 0.4, y, fw * 0.4, h);
}

// ------------------------------------------------------------------ scroll + ikebana (season)

function scrollPainting(ctx, x, y, w, h, season, rand) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#f2ead6'); g.addColorStop(1, '#e4d8bc');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  const ink = '#2a2420', s = w;
  const B = (pts, wd, c = ink, o) => brush(ctx, pts.map(([a, b]) => [x + a * w, y + b * h]), wd * s, c, o);
  if (season === 'spring') {
    B([[1.05, 0.12], [0.7, 0.2], [0.45, 0.34], [0.2, 0.42]], 0.05);
    B([[0.62, 0.23], [0.55, 0.12], [0.42, 0.06]], 0.025);
    B([[0.45, 0.34], [0.38, 0.5], [0.3, 0.6]], 0.02);
    const fl = [[0.42, 0.06], [0.2, 0.42], [0.3, 0.6], [0.55, 0.12], [0.5, 0.3], [0.35, 0.36], [0.62, 0.2], [0.28, 0.5], [0.8, 0.17]];
    for (const [fx, fy] of fl) {
      for (let p = 0; p < 5; p++) { const a = p / 5 * TAU; ctx.fillStyle = rgba('#f0a0b8', 0.85); ctx.beginPath(); ctx.arc(x + fx * w + Math.cos(a) * s * 0.035, y + fy * h + Math.sin(a) * s * 0.035, s * 0.03, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#c84060'; ctx.beginPath(); ctx.arc(x + fx * w, y + fy * h, s * 0.015, 0, TAU); ctx.fill();
    }
    // uguisu (bush warbler)
    const bx0 = x + 0.48 * w, by0 = y + 0.315 * h;
    ctx.fillStyle = '#7a8a3a'; ctx.beginPath(); ctx.ellipse(bx0, by0 - s * 0.04, s * 0.07, s * 0.04, -0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(bx0 + s * 0.06, by0 - s * 0.07, s * 0.03, 0, TAU); ctx.fill();
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(bx0 + s * 0.068, by0 - s * 0.075, s * 0.006, 0, TAU); ctx.fill();
    B([[0.5, 0.29], [0.38, 0.31]], 0.02, '#5a6a2a');
  } else if (season === 'summer') {
    // waterfall between ink rocks, with a pine
    ctx.fillStyle = rgba('#7a9ab0', 0.35); ctx.fillRect(x + w * 0.42, y + h * 0.15, w * 0.16, h * 0.6);
    ctx.strokeStyle = rgba('#5a7a90', 0.5); ctx.lineWidth = s * 0.006;
    for (let i = 0; i < 8; i++) { const fx = x + w * (0.43 + i * 0.018); ctx.beginPath(); ctx.moveTo(fx, y + h * 0.15); ctx.lineTo(fx + (rand() - 0.5) * s * 0.02, y + h * 0.75); ctx.stroke(); }
    B([[0.1, 0.25], [0.3, 0.2], [0.42, 0.3], [0.4, 0.55], [0.3, 0.8], [0.05, 0.85]], 0.06, rgba(ink, 0.85));
    B([[0.9, 0.2], [0.65, 0.22], [0.58, 0.4], [0.62, 0.7], [0.75, 0.85], [0.95, 0.8]], 0.06, rgba(ink, 0.85));
    ctx.fillStyle = rgba('#ffffff', 0.7); ctx.beginPath(); ctx.ellipse(x + w * 0.5, y + h * 0.78, w * 0.2, h * 0.03, 0, 0, TAU); ctx.fill();
    B([[0.2, 0.22], [0.25, 0.08], [0.38, 0.04]], 0.025);
    ctx.fillStyle = rgba('#3a5a3a', 0.8); ctx.beginPath(); ctx.ellipse(x + w * 0.36, y + h * 0.05, w * 0.12, h * 0.022, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba('#d84030', 0.9); ctx.fillRect(x + w * 0.82, y + h * 0.88, s * 0.05, s * 0.05);
  } else if (season === 'autumn') {
    ctx.fillStyle = rgba('#d8b060', 0.25); ctx.beginPath(); ctx.arc(x + w * 0.62, y + h * 0.22, s * 0.22, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(ink, 0.5); ctx.lineWidth = s * 0.006; ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const bx0 = x + w * (0.1 + i * 0.09), by0 = y + h * 0.95;
      B([[0.1 + i * 0.09, 0.95], [0.12 + i * 0.09 + (rand() - 0.3) * 0.1, 0.62 + rand() * 0.1], [0.2 + i * 0.09, 0.45 + rand() * 0.1]], 0.012, rgba(ink, 0.8), { tail: 0.8 });
      void bx0; void by0;
    }
    for (let i = 0; i < 4; i++) B([[0.15 + i * 0.2, 0.5 + rand() * 0.1], [0.12 + i * 0.2, 0.42], [0.16 + i * 0.2, 0.36]], 0.03, rgba('#b89060', 0.8), { tail: 0.7 });
    // wild geese
    for (let i = 0; i < 3; i++) { const gx = 0.25 + i * 0.12, gy = 0.4 - i * 0.05; B([[gx - 0.05, gy - 0.02], [gx, gy], [gx + 0.05, gy - 0.025]], 0.012); }
    ctx.fillStyle = rgba('#d84030', 0.9); ctx.fillRect(x + w * 0.1, y + h * 0.88, s * 0.05, s * 0.05);
  } else {
    // snowy mountain with a plum branch
    ctx.fillStyle = rgba('#8a9aaa', 0.35);
    ctx.beginPath(); ctx.moveTo(x, y + h * 0.7); ctx.lineTo(x + w * 0.42, y + h * 0.3); ctx.lineTo(x + w * 0.55, y + h * 0.33); ctx.lineTo(x + w, y + h * 0.68); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.fill();
    B([[0.0, 0.7], [0.22, 0.5], [0.42, 0.3]], 0.012, rgba(ink, 0.7));
    B([[0.55, 0.33], [0.8, 0.52], [1.0, 0.68]], 0.012, rgba(ink, 0.7));
    B([[0.0, 0.95], [0.3, 0.82], [0.55, 0.72], [0.62, 0.6]], 0.04);
    B([[0.3, 0.82], [0.25, 0.7], [0.3, 0.6]], 0.02);
    for (const [fx, fy] of [[0.62, 0.6], [0.3, 0.6], [0.45, 0.75], [0.2, 0.86], [0.55, 0.68]]) {
      ctx.fillStyle = '#d83048';
      for (let p = 0; p < 5; p++) { const a = p / 5 * TAU; ctx.beginPath(); ctx.arc(x + fx * w + Math.cos(a) * s * 0.03, y + fy * h + Math.sin(a) * s * 0.03, s * 0.025, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#ffe080'; ctx.beginPath(); ctx.arc(x + fx * w, y + fy * h, s * 0.012, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = rgba('#d84030', 0.9); ctx.fillRect(x + w * 0.82, y + h * 0.08, s * 0.05, s * 0.05);
  }
  ctx.restore();
}

function hangingScroll(ctx, x, top, w, len, season, rand, u) {
  // cord + hook
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = Math.max(0.8, u * 1.2);
  ctx.beginPath(); ctx.moveTo(x - w * 0.25, top); ctx.lineTo(x, top - w * 0.18); ctx.lineTo(x + w * 0.25, top); ctx.stroke();
  const x0 = x - w / 2;
  contactShadow(ctx, x + w * 0.06, top + len * 0.5, w * 0.7, len * 0.55, 0.18);
  // ten / chi (plain silk)
  ctx.fillStyle = '#b8c0b4'; ctx.fillRect(x0, top, w, len);
  // chūmawashi brocade
  const cm = [x0 + w * 0.08, top + len * 0.17, w * 0.84, len * 0.7];
  ctx.fillStyle = '#5a3a2a'; ctx.fillRect(...cm);
  ctx.fillStyle = rgba('#d8b060', 0.5);
  for (let yy = cm[1]; yy < cm[1] + cm[3]; yy += w * 0.06) for (let xx = cm[0] + ((yy / (w * 0.06)) % 2) * w * 0.03; xx < cm[0] + cm[2]; xx += w * 0.06) { ctx.beginPath(); ctx.arc(xx, yy, w * 0.008, 0, TAU); ctx.fill(); }
  // ichimonji
  ctx.fillStyle = '#c89a48';
  ctx.fillRect(x0 + w * 0.13, cm[1] + len * 0.02, w * 0.74, len * 0.035);
  ctx.fillRect(x0 + w * 0.13, cm[1] + cm[3] - len * 0.045, w * 0.74, len * 0.025);
  // painting
  scrollPainting(ctx, x0 + w * 0.13, cm[1] + len * 0.055, w * 0.74, cm[3] - len * 0.1, season, rand);
  // fūtai strips
  ctx.fillStyle = '#c0c8bc';
  ctx.fillRect(x0 + w * 0.3, top, w * 0.06, len * 0.16); ctx.fillRect(x0 + w * 0.64, top, w * 0.06, len * 0.16);
  ctx.fillStyle = '#c89a48'; ctx.fillRect(x0 + w * 0.3, top + len * 0.15, w * 0.06, len * 0.012); ctx.fillRect(x0 + w * 0.64, top + len * 0.15, w * 0.06, len * 0.012);
  // top rod + bottom roller (jiku)
  ctx.fillStyle = '#2a1a10'; ctx.fillRect(x0 - w * 0.02, top - w * 0.02, w * 1.04, w * 0.04);
  const ry = top + len;
  ctx.fillStyle = '#1a120c'; ctx.fillRect(x0 - w * 0.02, ry - w * 0.02, w * 1.04, w * 0.05);
  for (const ex of [x0 - w * 0.08, x0 + w * 1.02]) {
    const g = ctx.createLinearGradient(0, ry - w * 0.03, 0, ry + w * 0.04);
    g.addColorStop(0, '#f0e8d8'); g.addColorStop(1, '#a89878');
    ctx.fillStyle = g; roundRect(ctx, ex, ry - w * 0.03, w * 0.06, w * 0.07, w * 0.02); ctx.fill();
  }
  ctx.fillStyle = rgba('#000000', 0.08); ctx.fillRect(x0 + w * 0.85, top, w * 0.15, len);
}

function ikebana(ctx, x, y, s, season, rand) {
  // vase
  if (season === 'winter') {
    // bamboo vase
    const g = ctx.createLinearGradient(x - s * 0.08, 0, x + s * 0.08, 0);
    g.addColorStop(0, '#6a7a3a'); g.addColorStop(0.4, '#b8c070'); g.addColorStop(1, '#4a5a2a');
    ctx.fillStyle = g; ctx.fillRect(x - s * 0.08, y - s * 0.42, s * 0.16, s * 0.42);
    ctx.fillStyle = '#5a6a2a'; ctx.fillRect(x - s * 0.085, y - s * 0.2, s * 0.17, s * 0.02);
    ctx.fillStyle = '#2a2a1a'; ctx.beginPath(); ctx.ellipse(x, y - s * 0.42, s * 0.08, s * 0.02, 0, 0, TAU); ctx.fill();
  } else {
    const col = season === 'summer' ? '#2a3a4a' : season === 'autumn' ? '#6a3a20' : '#8ab0a0';
    ctx.beginPath();
    ctx.moveTo(x - s * 0.05, y - s * 0.34);
    ctx.quadraticCurveTo(x - s * 0.06, y - s * 0.24, x - s * 0.14, y - s * 0.14);
    ctx.quadraticCurveTo(x - s * 0.16, y, x - s * 0.08, y);
    ctx.lineTo(x + s * 0.08, y);
    ctx.quadraticCurveTo(x + s * 0.16, y, x + s * 0.14, y - s * 0.14);
    ctx.quadraticCurveTo(x + s * 0.06, y - s * 0.24, x + s * 0.05, y - s * 0.34);
    ctx.closePath();
    const g = ctx.createLinearGradient(x - s * 0.15, 0, x + s * 0.15, 0);
    g.addColorStop(0, shade(col, -0.3)); g.addColorStop(0.35, shade(col, 0.35)); g.addColorStop(1, shade(col, -0.45));
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.25); ctx.beginPath(); ctx.ellipse(x - s * 0.07, y - s * 0.12, s * 0.015, s * 0.05, 0.2, 0, TAU); ctx.fill();
  }
  const top = y - s * 0.4;
  const stem = (pts, wd, c) => { ctx.strokeStyle = c; ctx.lineWidth = Math.max(0.8, s * wd); ctx.lineCap = 'round'; curve(ctx, pts.map(([a, b]) => [x + a * s, top + b * s])); ctx.stroke(); };
  const dot = (a, b, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + a * s, top + b * s, r * s, 0, TAU); ctx.fill(); };
  if (season === 'spring') {
    stem([[0, 0], [-0.15, -0.4], [-0.38, -0.62]], 0.018, '#4a3028');
    stem([[0, 0], [0.12, -0.25], [0.3, -0.32]], 0.014, '#4a3028');
    stem([[-0.15, -0.4], [-0.05, -0.55]], 0.01, '#4a3028');
    for (let i = 0; i < 26; i++) {
      const k = rand(), br = rand() < 0.6;
      const px = br ? lerp(0, -0.38, k) : lerp(0.02, 0.3, k), py = br ? lerp(0, -0.62, k) : lerp(0, -0.32, k);
      dot(px + (rand() - 0.5) * 0.06, py + (rand() - 0.5) * 0.06, 0.028, rand() < 0.5 ? '#ffc6d6' : '#ffdbe4');
      dot(px + (rand() - 0.5) * 0.02, py, 0.008, '#d85070');
    }
  } else if (season === 'summer') {
    // kakitsubata irises
    for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.12; stem([[0, 0], [a * 0.5, -0.3], [a * 1.2, -0.62 - rand() * 0.1]], 0.02, i % 2 ? '#3a7a3a' : '#4a8a40'); }
    for (const [fx, fy] of [[-0.12, -0.55], [0.1, -0.68], [0.18, -0.42]]) {
      stem([[0, 0], [fx * 0.6, fy * 0.6], [fx, fy]], 0.01, '#3a6a30');
      for (let p = 0; p < 3; p++) { const a = -Math.PI / 2 + (p - 1) * 1.3; ctx.fillStyle = p === 1 ? '#6a4ac0' : '#5a38a8'; ctx.beginPath(); ctx.ellipse(x + (fx + Math.cos(a) * 0.05) * s, top + (fy + Math.sin(a) * 0.05) * s, s * 0.055, s * 0.025, a, 0, TAU); ctx.fill(); }
      dot(fx, fy + 0.01, 0.012, '#f0d040');
    }
  } else if (season === 'autumn') {
    stem([[0, 0], [-0.1, -0.35], [-0.32, -0.55]], 0.014, '#4a2a1a');
    stem([[0, 0], [0.15, -0.3], [0.32, -0.36]], 0.012, '#4a2a1a');
    for (let i = 0; i < 14; i++) {
      const k = rand(), br = rand() < 0.55;
      const px = br ? lerp(-0.05, -0.32, k) : lerp(0.05, 0.32, k), py = br ? lerp(-0.1, -0.55, k) : lerp(-0.1, -0.36, k);
      ctx.save(); ctx.translate(x + px * s, top + py * s); ctx.rotate(rand() * TAU);
      ctx.fillStyle = rand() < 0.5 ? '#d83a1a' : '#e8702a';
      ctx.beginPath(); for (let p = 0; p < 7; p++) { const a = -Math.PI / 2 + (p - 3) * 0.42; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.12) * s * 0.035, Math.sin(a - 0.12) * s * 0.035); ctx.lineTo(Math.cos(a) * s * 0.055, Math.sin(a) * s * 0.055); ctx.lineTo(Math.cos(a + 0.12) * s * 0.035, Math.sin(a + 0.12) * s * 0.035); } ctx.fill();
      ctx.restore();
    }
    // susuki plumes
    for (let i = 0; i < 3; i++) { const a = 0.15 + i * 0.1; stem([[0, 0], [a * 0.6, -0.5], [a + 0.1, -0.8 + i * 0.05]], 0.008, '#a89060'); brush(ctx, [[x + (a + 0.02) * s, top - (0.68 - i * 0.05) * s], [x + (a + 0.12) * s, top - (0.8 - i * 0.05) * s]], s * 0.04, rgba('#f0e0c0', 0.85)); }
  } else {
    // pine sprig + camellia
    stem([[0, 0], [-0.12, -0.3], [-0.3, -0.45]], 0.016, '#4a3020');
    for (let i = 0; i < 18; i++) { const k = rand(); const px = lerp(-0.05, -0.3, k), py = lerp(-0.15, -0.45, k); ctx.strokeStyle = '#2f5a30'; ctx.lineWidth = Math.max(0.5, s * 0.006); ctx.beginPath(); for (let n = 0; n < 6; n++) { const a = n / 6 * TAU; ctx.moveTo(x + px * s, top + py * s); ctx.lineTo(x + (px + Math.cos(a) * 0.05) * s, top + (py + Math.sin(a) * 0.04) * s); } ctx.stroke(); }
    stem([[0, 0], [0.08, -0.15], [0.16, -0.22]], 0.012, '#3a2a1a');
    for (const [fx, fy] of [[0.16, -0.22], [0.05, -0.12]]) {
      for (let p = 0; p < 5; p++) { const a = p / 5 * TAU; dot(fx + Math.cos(a) * 0.03, fy + Math.sin(a) * 0.03, 0.032, '#c81a2a'); }
      dot(fx, fy, 0.02, '#f0d060');
      ctx.fillStyle = '#1f4a24'; ctx.beginPath(); ctx.ellipse(x + (fx - 0.06) * s, top + (fy + 0.04) * s, s * 0.05, s * 0.022, 0.5, 0, TAU); ctx.fill();
    }
    dot(-0.3, -0.48, 0.03, '#f4f8ff');
  }
}

// ------------------------------------------------------------------ floor + ceiling

function tatami(ctx, L, rand) {
  const { P, w, h, vy, m } = L;
  const Zn = ZB * HE * m / (h - vy) * 0.98;
  const heriW = 0.04;
  const mat = (X0, X1, Z0, Z1, horiz) => {
    const a = P(X0, 0, Z1), b = P(X1, 0, Z1), c = P(X1, 0, Z0), d = P(X0, 0, Z0);
    if (Math.max(a[0], b[0], c[0], d[0]) < -2 || Math.min(a[0], b[0], c[0], d[0]) > w + 2) return;
    const base = horiz ? '#cfc890' : '#bdb47a';
    const g = ctx.createLinearGradient(0, a[1], 0, d[1]);
    g.addColorStop(0, shade(base, -0.06 + (rand() - 0.5) * 0.06)); g.addColorStop(1, shade(base, 0.06 + (rand() - 0.5) * 0.06));
    quadFill(ctx, [a, b, c, d], g);
    // weave lines (parallel to the short edge)
    ctx.save(); poly(ctx, [a, b, c, d]); ctx.clip();
    ctx.strokeStyle = rgba('#6a6a30', 0.2); ctx.lineWidth = Math.max(0.5, m * 0.003);
    ctx.beginPath();
    const step = 0.035;
    if (horiz) for (let X = X0 + step; X < X1; X += step) { const p = P(X, 0, Z0), q = P(X, 0, Z1); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
    else for (let Z = Z0 + step * 0.6; Z < Z1; Z += step * (Z / ZB) * 0.9) { const p = P(X0, 0, Z), q = P(X1, 0, Z); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
    ctx.stroke();
    // sheen
    ctx.fillStyle = rgba('#fffbe0', horiz ? 0.08 : 0.03);
    ctx.fillRect(Math.min(a[0], d[0]), a[1], Math.abs(c[0] - d[0]) + 4, (d[1] - a[1]) * 0.5);
    ctx.restore();
    // heri along the long edges
    const heri = (pts) => {
      quadFill(ctx, pts, '#1e2236');
      ctx.strokeStyle = rgba('#8a90b0', 0.35); ctx.lineWidth = Math.max(0.4, m * 0.002);
      ctx.beginPath(); ctx.moveTo((pts[0][0] + pts[3][0]) / 2, (pts[0][1] + pts[3][1]) / 2); ctx.lineTo((pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2); ctx.stroke();
    };
    if (horiz) {
      heri([P(X0, 0, Z1), P(X1, 0, Z1), P(X1, 0, Z1 - heriW), P(X0, 0, Z1 - heriW)]);
      heri([P(X0, 0, Z0 + heriW), P(X1, 0, Z0 + heriW), P(X1, 0, Z0), P(X0, 0, Z0)]);
    } else {
      heri([P(X0, 0, Z1), P(X0 + heriW, 0, Z1), P(X0 + heriW, 0, Z0), P(X0, 0, Z0)]);
      heri([P(X1 - heriW, 0, Z1), P(X1, 0, Z1), P(X1, 0, Z0), P(X1 - heriW, 0, Z0)]);
    }
    // seams
    ctx.strokeStyle = rgba('#3a3418', 0.5); ctx.lineWidth = Math.max(0.6, m * 0.004);
    poly(ctx, [a, b, c, d]); ctx.stroke();
  };
  for (let j = 0; j < 6; j++) {
    const Z1 = ZB - j * 1.8, Z0 = Z1 - 1.8;
    if (Z1 < Zn) break;
    for (let i = -8; i < 8; i++) {
      const X0 = i * 1.8;
      if ((i + j) % 2 === 0) { mat(X0, X0 + 1.8, Z0 + 0.9, Z1, true); mat(X0, X0 + 1.8, Math.max(Z0, 0.2), Z0 + 0.9, true); }
      else { mat(X0, X0 + 0.9, Math.max(Z0, 0.2), Z1, false); mat(X0 + 0.9, X0 + 1.8, Math.max(Z0, 0.2), Z1, false); }
    }
  }
  // depth darkening near the back wall, soft light near the camera
  const g = ctx.createLinearGradient(0, L.yB, 0, h);
  g.addColorStop(0, rgba('#2a1a08', 0.28)); g.addColorStop(0.35, rgba('#2a1a08', 0.06)); g.addColorStop(1, rgba('#000000', 0.12));
  ctx.fillStyle = g; ctx.fillRect(0, L.yB, w, h - L.yB);
}

function ceiling(ctx, L, rand) {
  const { P, w, m, cx, vy } = L;
  const yC = L.by(HC);
  if (yC <= 0) return;
  const g = ctx.createLinearGradient(0, 0, 0, yC);
  g.addColorStop(0, '#6a4a2e'); g.addColorStop(1, '#a88258');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, yC);
  // board grain streaks converging to the vanishing point
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, yC); ctx.clip();
  for (let X = -12; X <= 12; X += 0.06) {
    const a = P(X, HC, ZB), b = P(X, HC, 0.4);
    ctx.strokeStyle = rgba(rand() < 0.5 ? '#3a2412' : '#d8b080', 0.06 + rand() * 0.1);
    ctx.lineWidth = Math.max(0.5, m * 0.004 * (1 + rand()));
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  // sao battens
  for (let X = -12.15; X <= 12; X += 0.45) {
    const a = P(X, HC, ZB), b = P(X, HC, 0.4), a2 = P(X + 0.035, HC, ZB), b2 = P(X + 0.035, HC, 0.4);
    quadFill(ctx, [a, a2, b2, b], '#4a301a');
    const side = X > 0 ? -1 : 1;
    const c = P(X + (side > 0 ? 0.035 : 0), HC - 0.03, ZB), d = P(X + (side > 0 ? 0.035 : 0), HC - 0.03, 0.4);
    quadFill(ctx, [side > 0 ? a2 : a, side > 0 ? b2 : b, d, c], '#3a2412');
  }
  // cross beam near the camera
  const z = ZB * 0.55;
  const p0 = P(-12, HC, z), p1 = P(12, HC, z);
  if (p0[1] > -m * 0.3) { woodRect(ctx, 0, p0[1] - m * 0.1, w, m * 0.12, '#5a3a20', rand, { lines: 4 }); }
  ctx.restore();
  // mawari-buchi (cornice)
  beam(ctx, 0, w, yC - m * 0.02, m * 0.06, '#6a4628', rand);
  void cx; void vy;
}

// ------------------------------------------------------------------ back wall

function backWall(ctx, L, mood, season, rand) {
  const { bx, by, m, u, w, yB } = L;
  const yK = by(1.8), yC = by(HC);
  // plaster above the nageshi across everything
  plaster(ctx, 0, yC, w, yK - yC, '#cdb48a', rand, u);
  // ranma over the shoji bay: openwork waves and clouds lit from behind
  const rx0 = bx(SHO[0]) + m * 0.05, rx1 = bx(SHO[1]) - m * 0.05, ry0 = by(2.36), ry1 = by(1.98);
  woodRect(ctx, rx0, ry0, rx1 - rx0, ry1 - ry0, '#7a5232', rand, { lines: 6 });
  const holeCol = mood === 'boss' ? '#ff8a6a' : mood === 'night' || mood === 'storm' ? '#ffd8a0' : mood === 'cosmic' ? '#e8c8ff' : '#fff4dc';
  asanoha(ctx, rx0 + m * 0.03, ry0 + m * 0.03, rx1 - m * 0.03, ry1 - m * 0.03, holeCol, m);
  ctx.strokeStyle = rgba('#2a1a0a', 0.6); ctx.lineWidth = Math.max(1, m * 0.01); ctx.strokeRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
  // lattice ranma over the engawa
  const ex0 = bx(ENG[0]), ex1 = bx(ENG[1]);
  ctx.fillStyle = '#2a1e14'; ctx.fillRect(ex0, ry0, ex1 - ex0, ry1 - ry0);
  for (let x = ex0 + m * 0.04; x < ex1; x += m * 0.07) woodRect(ctx, x, ry0, m * 0.025, ry1 - ry0, '#8a6038', rand, { vertical: true, lines: 2 });
  ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = Math.max(1, m * 0.02); ctx.strokeRect(ex0, ry0, ex1 - ex0, ry1 - ry0);

  // bays
  if (bx(TANA[0]) > -m * 4) fusumaCranes(ctx, L, Math.min(TANA[0] - 3.6 * Math.ceil((bx(TANA[0])) / (3.6 * m) + 0.01), TANA[0] - 3.6), TANA[0], rand);
  fusumaWaves(ctx, L, ENG[1], ENG[1] + 3.6 * Math.max(1, Math.ceil((w - bx(ENG[1])) / (3.6 * m))), rand);
  chigaidana(ctx, L, rand);
  tokonoma(ctx, L, mood, season, rand);
  // centre shoji
  const shojiCol = mood === 'boss' ? '#f0b0a0' : mood === 'cosmic' ? '#eadcf8' : mood === 'night' || mood === 'storm' ? '#f4dcb0' : mood === 'dusk' ? '#fbe2c0' : '#fbf6e6';
  for (let i = 0; i < 4; i++) shoji(ctx, bx(SHO[0] + i * 0.9), yK, 0.9 * m, yB - yK, m, rand, shojiCol);
  // engawa opening: slid-open shoji stacked at the right edge
  for (let i = 0; i < 2; i++) shoji(ctx, bx(ENG[1] - 0.9 - i * 0.06), yK, 0.9 * m, yB - yK, m, rand, mood === 'day' ? '#fff8ea' : shojiCol);
  // kamoi + nageshi + shikii (sill)
  beam(ctx, 0, w, by(1.92), m * 0.1, '#8a5e36', rand);
  beam(ctx, 0, w, yK - m * 0.02, m * 0.04, '#6e4a2a', rand);
  woodRect(ctx, 0, yB - m * 0.03, w, m * 0.04, '#7a5232', rand, { lines: 3 });
  // posts
  const pw = m * 0.12;
  for (const X of [TANA[0], SHO[0], SHO[1], ENG[1]]) post(ctx, bx(X), yC, yB, pw, '#a07448', rand);
  for (let X = TANA[0] - 3.6; bx(X) > -pw; X -= 3.6) post(ctx, bx(X), yC, yB, pw, '#a07448', rand);
  for (let X = ENG[1] + 3.6; bx(X) < w + pw; X += 3.6) post(ctx, bx(X), yC, yB, pw, '#a07448', rand);
  tokobashira(ctx, bx(TOK[0]), yC, yB, pw * 1.15, rand);
  // baseboard shadow on the floor
  const sg = ctx.createLinearGradient(0, yB, 0, yB + m * 0.12);
  sg.addColorStop(0, rgba('#000000', 0.3)); sg.addColorStop(1, rgba('#000000', 0));
  ctx.fillStyle = sg; ctx.fillRect(0, yB, w, m * 0.12);
}

/** Kumiko ranma: a lit asanoha (hemp-leaf) lattice. */
function asanoha(ctx, x0, y0, x1, y1, lightCol, m) {
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, shade(lightCol, -0.05)); g.addColorStop(0.5, lightCol); g.addColorStop(1, shade(lightCol, -0.15));
  ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const a = (y1 - y0) / 1.732 * 1.0, hh = a * 0.866;
  const tris = [];
  for (let j = -1; j * hh < y1 - y0 + hh; j++) {
    for (let i = -2; i * a < x1 - x0 + a * 2; i++) {
      const ox = x0 + i * a + (j % 2 ? a / 2 : 0), oy = y0 + j * hh;
      tris.push([[ox, oy], [ox + a, oy], [ox + a / 2, oy + hh]]);
      tris.push([[ox + a, oy], [ox + a * 1.5, oy + hh], [ox + a / 2, oy + hh]]);
    }
  }
  const draw = (lw, col, dy) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [A, B, C] of tris) {
      const gx = (A[0] + B[0] + C[0]) / 3, gy = (A[1] + B[1] + C[1]) / 3 + dy;
      ctx.moveTo(A[0], A[1] + dy); ctx.lineTo(B[0], B[1] + dy); ctx.lineTo(C[0], C[1] + dy); ctx.lineTo(A[0], A[1] + dy);
      for (const V of [A, B, C]) { ctx.moveTo(V[0], V[1] + dy); ctx.lineTo(gx, gy); }
    }
    ctx.stroke();
  };
  draw(Math.max(1.2, m * 0.016), '#4a2e18', 0);
  draw(Math.max(0.5, m * 0.005), rgba('#c89a68', 0.7), -Math.max(0.5, m * 0.004));
  ctx.restore();
}

function goldCloudHole(ctx, x, y, wd, hh, col) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(x, y, wd / 2, hh / 2, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x - wd * 0.2, y - hh * 0.4, hh * 0.6, 0, TAU); ctx.arc(x + wd * 0.1, y - hh * 0.5, hh * 0.75, 0, TAU); ctx.fill();
}

function tokobashira(ctx, x, y0, y1, wd, rand) {
  // natural polished cedar log
  const g = ctx.createLinearGradient(x - wd / 2, 0, x + wd / 2, 0);
  g.addColorStop(0, '#7a5a3a'); g.addColorStop(0.25, '#e8c898'); g.addColorStop(0.5, '#c89a68'); g.addColorStop(1, '#5a3a20');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x - wd / 2, y0);
  for (let y = y0; y <= y1; y += (y1 - y0) / 12) ctx.lineTo(x - wd / 2 + Math.sin(y * 0.05) * wd * 0.04, y);
  ctx.lineTo(x + wd / 2, y1);
  for (let y = y1; y >= y0; y -= (y1 - y0) / 12) ctx.lineTo(x + wd / 2 + Math.sin(y * 0.07 + 1) * wd * 0.04, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba('#5a3a1a', 0.35); ctx.lineWidth = Math.max(0.6, wd * 0.03);
  for (let i = 0; i < 7; i++) {
    const px = x + (rand() - 0.5) * wd * 0.7;
    ctx.beginPath(); ctx.moveTo(px, y0); ctx.bezierCurveTo(px + wd * 0.1, lerp(y0, y1, 0.3), px - wd * 0.1, lerp(y0, y1, 0.7), px + (rand() - 0.5) * wd * 0.1, y1); ctx.stroke();
  }
  for (let i = 0; i < 3; i++) { const ky = lerp(y0, y1, 0.2 + rand() * 0.6); ctx.fillStyle = rgba('#4a2a10', 0.5); ctx.beginPath(); ctx.ellipse(x + (rand() - 0.5) * wd * 0.4, ky, wd * 0.06, wd * 0.12, 0, 0, TAU); ctx.fill(); }
}

function tokonoma(ctx, L, mood, season, rand) {
  const { P, bx, by, m, u } = L;
  const D = ZB + 0.9, Yt = 2.0, Yf = 0.14;
  const X0 = TOK[0], X1 = TOK[1];
  // back wall of the alcove
  const a = P(X0, Yt, D), b = P(X1, Yt, D), c = P(X1, Yf, D), d = P(X0, Yf, D);
  ctx.save(); poly(ctx, [[bx(X0), by(Yt)], [bx(X1), by(Yt)], [bx(X1), by(Yf)], [bx(X0), by(Yf)]]); ctx.clip();
  plaster(ctx, bx(X0), by(Yt), bx(X1) - bx(X0), by(0) - by(Yt), '#b89c74', rand, u);
  // left inner side wall (visible)
  quadFill(ctx, [[bx(X0), by(Yt)], a, d, [bx(X0), by(Yf)]], rgba('#5a4430', 0.55));
  // alcove ceiling (underside)
  quadFill(ctx, [[bx(X0), by(Yt)], [bx(X1), by(Yt)], b, a], '#4a3420');
  // alcove floor (wood board)
  const fl = [[bx(X0), by(Yf)], [bx(X1), by(Yf)], c, d];
  poly(ctx, fl); ctx.fillStyle = '#6a4024'; ctx.fill();
  ctx.save(); poly(ctx, fl); ctx.clip();
  woodRect(ctx, bx(X0), d[1], bx(X1) - bx(X0), by(Yf) - d[1], '#7a4a2a', rand, { lines: 6, hi: 0.3 });
  ctx.restore();
  // soft shadow at the top of the alcove
  const sg = ctx.createLinearGradient(0, by(Yt), 0, by(Yt) + m * 0.6);
  sg.addColorStop(0, rgba('#000000', 0.45)); sg.addColorStop(1, rgba('#000000', 0));
  ctx.fillStyle = sg; ctx.fillRect(bx(X0), by(Yt), bx(X1) - bx(X0), m * 0.6);
  // scroll on the alcove back wall
  const k = ZB / D;
  const sx = L.cx + (X0 + X1) / 2 * m * k;
  hangingScroll(ctx, sx, P(0, 1.88, D)[1], 0.46 * m * k, 1.4 * m * k, season, rand, u);
  // incense burner (koro) left, ikebana right
  const kp = P(X0 + 0.35, Yf, ZB + 0.45);
  koro(ctx, kp[0], kp[1], m * 0.13 * (ZB / (ZB + 0.45)), mood);
  const ip = P(X1 - 0.38, Yf, ZB + 0.38);
  ikebana(ctx, ip[0], ip[1], m * 0.85 * (ZB / (ZB + 0.38)), season, rand);
  ctx.restore();
  // toko-gamachi (lacquered front edge of the raised floor)
  const g = ctx.createLinearGradient(0, by(Yf), 0, by(0));
  g.addColorStop(0, '#5a3a30'); g.addColorStop(0.2, '#2a1410'); g.addColorStop(1, '#140806');
  ctx.fillStyle = g; ctx.fillRect(bx(X0), by(Yf), bx(X1) - bx(X0), by(0) - by(Yf));
  ctx.fillStyle = rgba('#ffffff', 0.25); ctx.fillRect(bx(X0), by(Yf), bx(X1) - bx(X0), Math.max(1, m * 0.008));
  // otoshigake (small lintel) and the plaster strip above it
  plaster(ctx, bx(X0), by(1.92) + m * 0.1, bx(X1) - bx(X0), by(Yt) - by(1.92) - m * 0.1, '#cdb48a', rand, u);
  beam(ctx, bx(X0), bx(X1), by(Yt) - m * 0.05, m * 0.06, '#4a2e1a', rand);
}

function koro(ctx, x, y, s, mood) {
  const g = ctx.createLinearGradient(x - s, 0, x + s, 0);
  g.addColorStop(0, '#3a2a1a'); g.addColorStop(0.35, '#a88a4a'); g.addColorStop(1, '#2a1a0a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.55, s * 0.7, s * 0.5, 0, 0, Math.PI); ctx.lineTo(x - s * 0.7, y - s * 0.55); ctx.fill();
  ctx.fillRect(x - s * 0.5, y - s * 0.12, s * 0.12, s * 0.12); ctx.fillRect(x + s * 0.38, y - s * 0.12, s * 0.12, s * 0.12);
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.6, s * 0.55, s * 0.15, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - s * 0.85, s * 0.12, 0, TAU); ctx.fill();
  void mood;
}

function chigaidana(ctx, L, rand) {
  const { P, bx, by, m, u } = L;
  const X0 = TANA[0], X1 = TANA[1], D = ZB + 0.45;
  if (bx(X1) < -10) return;
  plaster(ctx, bx(X0), by(1.8), bx(X1) - bx(X0), by(0) - by(1.8), '#bda27a', rand, u);
  // inner side wall (left, visible)
  quadFill(ctx, [[bx(X0), by(1.8)], P(X0, 1.8, D), P(X0, 0, D), [bx(X0), by(0)]], rgba('#4a3420', 0.45));
  // upper cupboard (tenbukuro) with gold sliding doors
  const ty0 = by(1.8), ty1 = by(1.5);
  woodRect(ctx, bx(X0), ty0, bx(X1) - bx(X0), ty1 - ty0, '#4a2e1a', rand, { lines: 3 });
  for (let i = 0; i < 2; i++) {
    const x0 = lerp(bx(X0), bx(X1), i / 2) + m * 0.03, x1 = lerp(bx(X0), bx(X1), (i + 1) / 2) - m * 0.03;
    goldGround(ctx, x0, ty0 + m * 0.03, x1 - x0, ty1 - ty0 - m * 0.06, u, rand);
    goldCloud(ctx, x0 + (x1 - x0) * 0.1, ty0 + (ty1 - ty0) * 0.35, (x1 - x0) * 0.7, (ty1 - ty0) * 0.3, '#f0d080');
  }
  // staggered shelves
  const shelf = (xa, xb, Y) => {
    const t = P(xa, Y, D), t2 = P(xb, Y, D);
    quadFill(ctx, [[bx(xa), by(Y)], [bx(xb), by(Y)], t2, t], '#8a5a34');
    woodRect(ctx, bx(xa), by(Y), bx(xb) - bx(xa), m * 0.035, '#5a3a20', rand, { lines: 2 });
    contactShadow(ctx, (bx(xa) + bx(xb)) / 2, by(Y) + m * 0.06, (bx(xb) - bx(xa)) * 0.5, m * 0.04, 0.3);
  };
  shelf(X0, X0 + 0.95, 1.12); shelf(X0 + 0.55, X1, 0.92);
  // ebizuka post
  woodRect(ctx, bx(X0 + 0.7), by(1.12), m * 0.025, by(0.92) - by(1.12), '#5a3a20', rand, { vertical: true, lines: 2 });
  // items: lacquer box, celadon bowl
  const bp = P(X0 + 0.35, 1.12, ZB + 0.2);
  ctx.fillStyle = '#1a0a0a'; roundRect(ctx, bp[0] - m * 0.12, bp[1] - m * 0.1, m * 0.24, m * 0.1, m * 0.015); ctx.fill();
  ctx.fillStyle = '#a01a1a'; ctx.fillRect(bp[0] - m * 0.12, bp[1] - m * 0.1, m * 0.24, m * 0.02);
  ctx.strokeStyle = '#d8b060'; ctx.lineWidth = Math.max(0.6, m * 0.004); ctx.beginPath(); ctx.moveTo(bp[0] - m * 0.05, bp[1] - m * 0.06); ctx.quadraticCurveTo(bp[0], bp[1] - m * 0.09, bp[0] + m * 0.06, bp[1] - m * 0.05); ctx.stroke();
  const cp = P(X1 - 0.3, 0.92, ZB + 0.2);
  const cg = ctx.createRadialGradient(cp[0] - m * 0.03, cp[1] - m * 0.08, 0, cp[0], cp[1] - m * 0.05, m * 0.1);
  cg.addColorStop(0, '#d8f0e0'); cg.addColorStop(1, '#6a9a88');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(cp[0], cp[1] - m * 0.05, m * 0.09, m * 0.06, 0, 0, TAU); ctx.fill();
  // lower cupboard (jibukuro)
  const ly0 = by(0.38);
  woodRect(ctx, bx(X0), ly0, bx(X1) - bx(X0), by(0) - ly0, '#3a2414', rand, { lines: 3 });
  for (let i = 0; i < 2; i++) {
    const x0 = lerp(bx(X0), bx(X1), i / 2) + m * 0.03, x1 = lerp(bx(X0), bx(X1), (i + 1) / 2) - m * 0.03;
    seigaiha(ctx, x0, ly0 + m * 0.03, x1 - x0, by(0) - ly0 - m * 0.06, m * 0.05, '#2a3a6a', rgba('#d8c890', 0.8), Math.max(0.5, m * 0.004));
  }
}

// ------------------------------------------------------------------ the garden outside the engawa

function garden(ctx, L, mood, season, rand) {
  const { P, m, u, vy } = L;
  const [ox, oy, ow, oh] = L.opening;
  const S = SEASON[season];
  const Q = (Xs, Y, Z) => P(Xs * Z / ZB, Y, Z);  // Xs in back-wall units
  ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, ow, oh); ctx.clip();
  // sky
  skyFill(ctx, L.w, oy, vy + m * 0.2, SKY[mood]);
  const sr = rng(91);
  if (mood === 'day') { for (let i = 0; i < 3; i++) cloud(ctx, sr, ox + sr() * ow, oy + oh * (0.1 + sr() * 0.2), m * 0.3, '#ffffff', '#f2f6fb', '#b9c8dc'); }
  else if (mood === 'dusk') { glowAt(ctx, ox + ow * 0.6, vy, m * 1.2, '#ffd080', 0.7, 0.6); for (let i = 0; i < 4; i++) { ctx.fillStyle = rgba('#a84a6a', 0.5); ctx.beginPath(); ctx.ellipse(ox + sr() * ow, oy + oh * (0.1 + sr() * 0.25), m * (0.4 + sr() * 0.4), m * 0.03, 0, 0, TAU); ctx.fill(); } }
  else if (mood === 'night') { stars(ctx, sr, ox, oy, ow, oh * 0.5, 50, u); moon(ctx, ox + ow * 0.35, oy + oh * 0.12, m * 0.08, '#f3efd8', '#b8ccff', 0.6); }
  else if (mood === 'storm') { for (let i = 0; i < 6; i++) softCloud(ctx, sr, ox + sr() * ow, oy + oh * (0.05 + sr() * 0.3), m * 0.4, '#7a8690', '#2a323a', { n: 5 }); }
  else if (mood === 'boss') { glowAt(ctx, ox + ow * 0.4, oy + oh * 0.1, m * 0.9, '#ff3a3a', 0.6); ctx.fillStyle = '#12020a'; ctx.beginPath(); ctx.arc(ox + ow * 0.4, oy + oh * 0.1, m * 0.08, 0, TAU); ctx.fill(); ctx.strokeStyle = '#ffb080'; ctx.lineWidth = u * 2; ctx.stroke(); }
  else if (mood === 'cosmic') { nebula(ctx, sr, ox, oy, ow, oh * 0.7, u, { n: 8, alpha: 0.6 }); stars(ctx, sr, ox, oy, ow, oh * 0.7, 70, u); planet(ctx, ox + ow * 0.62, oy + oh * 0.14, m * 0.09, '#8c5cff', '#ffcf9a', -0.3); }
  ctx.restore();

  // garden pieces are placed by depth factor k = ZB / Z (1 = back-wall plane) and Xs in back-wall metres
  const GY = -0.32;
  const Qk = (Xs, Y, k) => [L.cx + Xs * m, vy + (HE - Y) * m * k];
  gradedLayer(ctx, L.w, L.h, GARDEN_GRADE[mood], (c) => {
    c.save(); c.beginPath(); c.rect(ox, oy, ow, oh); c.clip();
    const r = rng(55);
    // distant hills
    c.fillStyle = mood === 'day' ? '#8aa0b0' : '#7a8898';
    c.beginPath(); c.moveTo(ox, vy + m * 0.1);
    for (let x = ox; x <= ox + ow + m * 0.2; x += m * 0.2) c.lineTo(x, vy - m * (0.12 + 0.1 * Math.sin(x / m * 1.7) + 0.05 * Math.sin(x / m * 4.1)));
    c.lineTo(ox + ow, vy + m * 0.1); c.fill();
    // far trees behind the wall
    for (let i = 0; i < 11; i++) {
      const Xs = ENG[0] - 0.4 + i * 0.4 + r() * 0.3, k = 0.3 + r() * 0.05;
      const p = Qk(Xs, GY, k);
      if (r() < 0.45) pine(c, p[0], p[1], m * (3.2 + r() * 1.2) * k, r, mood === 'cosmic' ? '#2a3a4a' : '#2a4a30', { snow: season === 'winter', detail: false });
      else {
        const col = season === 'autumn' ? (r() < 0.5 ? '#c0602a' : '#a8782a') : season === 'winter' ? '#7a8590' : season === 'spring' ? (r() < 0.4 ? '#f0b8c8' : '#7a9a50') : '#3a6a32';
        const rx = m * (0.9 + r() * 0.5) * k, ry = m * (1.2 + r() * 0.6) * k;
        c.fillStyle = shade(col, -0.25); c.beginPath(); c.ellipse(p[0], p[1] - ry * 1.1, rx, ry, 0, 0, TAU); c.fill();
        c.fillStyle = col; c.beginPath(); c.ellipse(p[0] - rx * 0.15, p[1] - ry * 1.25, rx * 0.8, ry * 0.75, 0, 0, TAU); c.fill();
      }
    }
    // garden wall (tsuiji-bei) with tiled cap
    const kW = 0.4;
    const w0 = Qk(ENG[0] - 1, GY, kW), t0 = Qk(ENG[0] - 1, 1.6, kW);
    const wx0 = ox, wx1 = ox + ow;
    const wg = c.createLinearGradient(0, t0[1], 0, w0[1]);
    wg.addColorStop(0, '#f0eadc'); wg.addColorStop(1, '#c8c0aa');
    c.fillStyle = wg; c.fillRect(wx0, t0[1], wx1 - wx0, w0[1] - t0[1]);
    c.fillStyle = rgba('#8a7a5a', 0.18); c.fillRect(wx0, w0[1] - (w0[1] - t0[1]) * 0.15, wx1 - wx0, (w0[1] - t0[1]) * 0.15);
    c.strokeStyle = rgba('#8a7a5a', 0.45); c.lineWidth = Math.max(0.6, u * 1);
    for (let x = wx0; x < wx1; x += m * 0.45 * kW * 2) { c.beginPath(); c.moveTo(x, t0[1]); c.lineTo(x, w0[1]); c.stroke(); }
    c.fillStyle = '#2e3236'; c.fillRect(wx0, t0[1] - m * 0.07, wx1 - wx0, m * 0.09);
    c.fillStyle = '#4a5056'; for (let x = wx0; x < wx1; x += m * 0.05) c.fillRect(x, t0[1] - m * 0.065, m * 0.025, m * 0.07);
    if (season === 'winter') { c.fillStyle = '#f4f8ff'; c.fillRect(wx0, t0[1] - m * 0.1, wx1 - wx0, m * 0.04); }
    // ground: moss (or snow) and a raked gravel bed
    const g0 = w0[1], g1 = L.yB;
    const gg = c.createLinearGradient(0, g0, 0, g1);
    const moss = season === 'winter' ? ['#e4ecf4', '#c8d4e0'] : season === 'autumn' ? ['#7a7a3a', '#4a5a28'] : ['#6a9a40', '#3a6a2a'];
    gg.addColorStop(0, moss[0]); gg.addColorStop(1, moss[1]);
    c.fillStyle = gg; c.fillRect(ox, g0, ow, g1 - g0);
    const ga = Qk(0, GY, 0.5)[1], gb = Qk(0, GY, 0.72)[1];
    c.fillStyle = season === 'winter' ? '#eef2f8' : '#dcd6c4'; c.fillRect(ox, ga, ow, gb - ga);
    c.strokeStyle = rgba('#8a8270', 0.55); c.lineWidth = Math.max(0.5, u * 0.8);
    for (let k = 0.51; k < 0.72; k += 0.018) { const y = Qk(0, GY, k)[1]; c.beginPath(); c.moveTo(ox, y); for (let x = ox; x <= ox + ow; x += m * 0.1) c.lineTo(x, y + Math.sin(x / m * 3) * m * 0.004); c.stroke(); }
    // rocks in the gravel with ripple rings
    for (const [Xs, k, s] of [[2.5, 0.6, 0.45], [4.2, 0.64, 0.32]]) {
      const p = Qk(Xs, GY, k), rs = m * s * k;
      c.strokeStyle = rgba('#8a8270', 0.6);
      for (let q = 1; q <= 3; q++) { c.beginPath(); c.ellipse(p[0], p[1], rs * (1 + q * 0.4), rs * (0.25 + q * 0.1), 0, 0, TAU); c.stroke(); }
      const rg = c.createLinearGradient(0, p[1] - rs, 0, p[1]);
      rg.addColorStop(0, '#7a7a72'); rg.addColorStop(1, '#3a3a36');
      c.fillStyle = rg; c.beginPath(); c.moveTo(p[0] - rs, p[1]); c.quadraticCurveTo(p[0] - rs * 0.6, p[1] - rs * 1.2, p[0] + rs * 0.2, p[1] - rs * 1.1); c.quadraticCurveTo(p[0] + rs, p[1] - rs * 0.5, p[0] + rs, p[1]); c.fill();
      c.fillStyle = rgba('#4a7a3a', 0.8); c.beginPath(); c.ellipse(p[0] - rs * 0.5, p[1] - rs * 0.1, rs * 0.4, rs * 0.12, 0, 0, TAU); c.fill();
      if (season === 'winter') { c.fillStyle = '#f4f8ff'; c.beginPath(); c.ellipse(p[0] - rs * 0.2, p[1] - rs * 1.0, rs * 0.55, rs * 0.18, -0.2, 0, TAU); c.fill(); }
    }
    // clipped azalea balls (karikomi) along the wall
    for (let i = 0; i < 7; i++) {
      const k = 0.43, p = Qk(ENG[0] - 0.2 + i * 0.6 + r() * 0.2, GY, k), rs = m * 0.45 * k * (0.8 + r() * 0.5);
      const col = season === 'autumn' ? '#9a5a2a' : season === 'winter' ? '#3a5a3a' : '#3a7a34';
      const ag = c.createRadialGradient(p[0] - rs * 0.4, p[1] - rs * 1.1, rs * 0.1, p[0], p[1] - rs * 0.6, rs * 1.4);
      ag.addColorStop(0, shade(col, 0.3)); ag.addColorStop(0.6, col); ag.addColorStop(1, shade(col, -0.45));
      c.fillStyle = ag; c.beginPath(); c.ellipse(p[0], p[1] - rs * 0.62, rs * 1.3, rs * 0.72, 0, 0, TAU); c.fill();
      if (season === 'spring' || season === 'summer') { c.fillStyle = season === 'spring' ? '#ff6a9a' : '#f4f0f8'; for (let j = 0; j < 14; j++) { c.beginPath(); c.arc(p[0] + (r() - 0.5) * rs * 2.2, p[1] - rs * (0.3 + r() * 0.75), Math.max(0.6, rs * 0.09), 0, TAU); c.fill(); } }
      if (season === 'winter') { c.fillStyle = '#f4f8ff'; c.beginPath(); c.ellipse(p[0] - rs * 0.1, p[1] - rs * 1.05, rs * 1.05, rs * 0.32, 0, Math.PI, TAU); c.fill(); }
    }
    // the seasonal tree (sakura / green maple / momiji / snowy bare) and a pine
    const tp = Qk(3.05, GY, 0.46);
    const pp = Qk(4.75, GY, 0.52);
    pine(c, pp[0], pp[1], m * 2.9 * 0.52, r, '#2c5230', { lean: -0.45, snow: season === 'winter' });
    seasonTree(c, tp[0], tp[1], m * 3.1 * 0.46, r, season, { lean: 0.12, depth: 6 });
    // stone lantern + stepping stones
    const lp = Qk(4.2, GY, 0.58);
    stoneLantern(c, lp[0], lp[1], m * 1.0 * 0.58, 0, { snow: season === 'winter' });
    for (let i = 0; i < 5; i++) { const k = 0.86 - i * 0.07, p = Qk(2.1 + i * 0.35, GY, k), rs = m * 0.25 * k; c.fillStyle = '#7a7870'; c.beginPath(); c.ellipse(p[0], p[1], rs, rs * 0.28, 0, 0, TAU); c.fill(); c.fillStyle = rgba('#ffffff', season === 'winter' ? 0.8 : 0.15); c.beginPath(); c.ellipse(p[0], p[1] - rs * 0.05, rs * 0.8, rs * 0.18, 0, 0, TAU); c.fill(); }
    // fallen petals / leaves on the moss
    if (season === 'spring' || season === 'autumn') for (let j = 0; j < 50; j++) { c.fillStyle = season === 'spring' ? rgba('#ffd0dc', 0.9) : (r() < 0.5 ? '#c83a1a' : '#e8802a'); c.beginPath(); c.ellipse(ox + r() * ow, Qk(0, GY, 0.45 + r() * 0.45)[1], m * 0.012, m * 0.005, r(), 0, TAU); c.fill(); }
    c.restore();
  });
  // lit stone lantern at night
  if (lit(mood) > 0.5) { const lp = Qk(4.2, GY, 0.58); stoneLanternGlow(ctx, lp[0], lp[1], m * 1.0 * 0.58, mood); }
  void Q; void S; void rand;
}

function stoneLanternGlow(ctx, x, y, s, mood) {
  ctx.fillStyle = '#ffcf7a'; ctx.fillRect(x - 0.1 * s, y - 0.93 * s, 0.2 * s, 0.15 * s);
  bloom(ctx, x, y - 0.86 * s, s * 0.7, mood === 'boss' ? '#ff5a3a' : '#ffb84a', 0.6, 0.5);
}

function engawa(ctx, L, mood, rand) {
  const { P, m } = L;
  const [ox, oy, ow, oh] = L.opening;
  ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, ow, oh); ctx.clip();
  const Ze = ZB + 1.0;
  const a = P(-20, 0, ZB), b = P(20, 0, ZB), c = P(20, 0, Ze), d = P(-20, 0, Ze);
  // boards (running along X) with gloss
  const g = ctx.createLinearGradient(0, d[1], 0, a[1]);
  g.addColorStop(0, '#6a4426'); g.addColorStop(1, '#a87a4c');
  quadFill(ctx, [a, b, c, d], g);
  for (let Z = ZB; Z < Ze; Z += 0.13) {
    const y = P(0, 0, Z)[1];
    ctx.fillStyle = rgba('#2a1608', 0.5); ctx.fillRect(ox, y, ow, Math.max(0.6, m * 0.005));
    ctx.fillStyle = rgba('#ffe0b0', 0.12); ctx.fillRect(ox, y + m * 0.006, ow, Math.max(0.6, m * 0.008));
  }
  // reflection of the sky on the polished boards
  ctx.fillStyle = rgba(mood === 'day' ? '#ffffff' : mood === 'dusk' ? '#ffc080' : '#8aa0d0', 0.12);
  ctx.fillRect(ox, d[1], ow, (a[1] - d[1]) * 0.5);
  // edge beam + veranda post
  const e0 = P(-20, 0, Ze), e1 = P(-20, -0.12, Ze);
  ctx.fillStyle = '#4a2c16'; ctx.fillRect(ox, e0[1], ow, e1[1] - e0[1]);
  const pp = P(5.0 * Ze / ZB, 0, Ze), pt = P(5.0 * Ze / ZB, 2.4, Ze);
  post(ctx, pp[0], pt[1], pp[1], m * 0.1 * ZB / Ze, '#8a6038', rand);
  // eave underside at the top of the opening
  const eg = ctx.createLinearGradient(0, oy, 0, oy + m * 0.12);
  eg.addColorStop(0, '#2a1a0e'); eg.addColorStop(1, rgba('#2a1a0e', 0));
  ctx.fillStyle = eg; ctx.fillRect(ox, oy, ow, m * 0.12);
  ctx.restore();
}

// ------------------------------------------------------------------ furniture

function andon(ctx, x, y, s, rand, glowA) {
  contactShadow(ctx, x, y, s * 0.4, s * 0.08, 0.4);
  const w2 = s * 0.2, top = y - s * 0.95, bot = y - s * 0.12;
  // legs
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(x - w2 - s * 0.02, bot, s * 0.035, s * 0.12); ctx.fillRect(x + w2 - s * 0.015, bot, s * 0.035, s * 0.12);
  // paper (two visible faces)
  const pg = ctx.createLinearGradient(0, top, 0, bot);
  const pc = glowA > 0 ? mix('#f4e8cc', '#ffd890', glowA) : '#f0e6d0';
  pg.addColorStop(0, pc); pg.addColorStop(1, shade(pc, -0.08));
  ctx.fillStyle = pg; ctx.fillRect(x - w2, top, w2 * 2, bot - top);
  ctx.fillStyle = rgba('#000000', 0.08); ctx.fillRect(x + w2 * 0.35, top, w2 * 0.65, bot - top);
  // frame
  ctx.fillStyle = '#3a2416';
  const fw = Math.max(1, s * 0.02);
  ctx.fillRect(x - w2 - fw / 2, top - s * 0.05, fw, bot - top + s * 0.05); ctx.fillRect(x + w2 - fw / 2, top - s * 0.05, fw, bot - top + s * 0.05);
  ctx.fillRect(x - w2 * 0.35, top, fw * 0.6, bot - top);
  for (const yy of [top, top + (bot - top) * 0.5, bot]) ctx.fillRect(x - w2, yy - fw / 2, w2 * 2, fw);
  // carrying bar
  ctx.fillRect(x - fw / 2, top - s * 0.12, fw, s * 0.12); ctx.fillRect(x - w2, top - s * 0.12, w2 * 2, fw);
  void rand;
}

function hangingLamp(ctx, x, y, s, glowA) {
  ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = Math.max(0.8, s * 0.015);
  ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x, y - s * 0.3); ctx.stroke();
  // round washi lantern with bamboo ribs
  const pc = glowA > 0 ? mix('#efe4cc', '#ffe0a0', glowA) : '#ece2cc';
  const g = ctx.createRadialGradient(x - s * 0.1, y - s * 0.1, s * 0.05, x, y, s * 0.36);
  g.addColorStop(0, shade(pc, 0.15)); g.addColorStop(1, shade(pc, -0.18));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, s * 0.34, s * 0.3, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, s * 0.34, s * 0.3, 0, 0, TAU); ctx.clip();
  ctx.strokeStyle = rgba('#7a5a3a', 0.45); ctx.lineWidth = Math.max(0.5, s * 0.008);
  for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.ellipse(x, y + i * s * 0.06, s * 0.34, s * 0.02, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#2a1a10'; ctx.fillRect(x - s * 0.1, y - s * 0.32, s * 0.2, s * 0.04); ctx.fillRect(x - s * 0.12, y + s * 0.28, s * 0.24, s * 0.04);
}

function catTop(L) {
  const Z = L.ZAt(L.cat.y), X = L.XAt(L.cat.x, L.cat.y);
  const ps = L.ps;
  return (L.P(X, 0.07 * ps, Z - 0.32 * ps)[1] * 0.4 + L.P(X, 0.07 * ps, Z + 0.32 * ps)[1] * 0.6);
}

function zabuton(ctx, L, cx0, cy0) {
  const { P, XAt, ZAt, m } = L;
  const Z = ZAt(cy0), X = XAt(cx0, cy0);
  const hw = 0.32, H = 0.06;
  const ps = L.ps, c = (dx, dz, y) => P(X + dx * ps, y * ps, Z + dz * ps);
  const sc = m * (ZB / Z) * ps; // px per metre here
  contactShadow(ctx, cx0, c(0, -0.05, 0)[1], sc * 0.55, sc * 0.12, 0.45);
  const base = '#4a2a66';
  const f0 = c(-hw, -hw, 0), f1 = c(hw, -hw, 0), t1 = c(hw, -hw, H), t0 = c(-hw, -hw, H);
  const a = c(-hw, hw, H), b = c(hw, hw, H), fa = c(-hw, hw, 0.01), fb = c(hw, hw, 0.01);
  const bul = sc * 0.025;
  // body silhouette (front + sides, plump)
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.quadraticCurveTo(a[0] - bul * 1.6, (a[1] + f0[1]) / 2, f0[0] + bul * 0.3, f0[1]);
  ctx.quadraticCurveTo((f0[0] + f1[0]) / 2, f0[1] + bul * 0.9, f1[0] - bul * 0.3, f1[1]);
  ctx.quadraticCurveTo(b[0] + bul * 1.6, (b[1] + f1[1]) / 2, b[0], b[1]);
  ctx.lineTo(a[0], a[1]);
  const sg = ctx.createLinearGradient(0, t0[1], 0, f0[1]);
  sg.addColorStop(0, shade(base, -0.1)); sg.addColorStop(1, shade(base, -0.5));
  ctx.fillStyle = sg; ctx.fill();
  void fa; void fb;
  // top surface
  const topPath = () => {
    ctx.beginPath(); ctx.moveTo(t0[0], t0[1]);
    ctx.quadraticCurveTo((t0[0] + t1[0]) / 2, t0[1] + bul * 0.8, t1[0], t1[1]);
    ctx.quadraticCurveTo(t1[0] + bul * 1.2, (t1[1] + b[1]) / 2, b[0], b[1]);
    ctx.quadraticCurveTo((a[0] + b[0]) / 2, a[1] - bul, a[0], a[1]);
    ctx.quadraticCurveTo(a[0] - bul * 1.2, (a[1] + t0[1]) / 2, t0[0], t0[1]);
  };
  topPath();
  const g = ctx.createRadialGradient((a[0] + t1[0]) / 2 - sc * 0.1, (a[1] + t1[1]) / 2 - sc * 0.03, sc * 0.02, (a[0] + t1[0]) / 2, (a[1] + t1[1]) / 2, sc * 0.45);
  g.addColorStop(0, shade(base, 0.3)); g.addColorStop(0.7, base); g.addColorStop(1, shade(base, -0.2));
  ctx.fillStyle = g; ctx.fill();
  // shippō pattern + gold piping
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba('#e0b8f0', 0.28); ctx.lineWidth = Math.max(0.5, sc * 0.004);
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const p = c(i * 0.09, j * 0.09, H); ctx.beginPath(); ctx.ellipse(p[0], p[1], sc * 0.045, sc * 0.016, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
  topPath(); ctx.strokeStyle = rgba('#d8a840', 0.8); ctx.lineWidth = Math.max(0.6, sc * 0.006); ctx.stroke();
  // centre tuft stitch
  const cc = c(0, 0, H);
  ctx.strokeStyle = '#d8a840'; ctx.lineWidth = Math.max(0.8, sc * 0.008);
  ctx.beginPath(); ctx.moveTo(cc[0] - sc * 0.03, cc[1]); ctx.lineTo(cc[0] + sc * 0.03, cc[1]); ctx.moveTo(cc[0], cc[1] - sc * 0.012); ctx.lineTo(cc[0], cc[1] + sc * 0.012); ctx.stroke();
  // tassels at the corners
  for (const p of [t0, t1, a, b]) {
    ctx.fillStyle = '#e8b848'; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] - sc * 0.014, p[1] + sc * 0.05); ctx.lineTo(p[0] + sc * 0.014, p[1] + sc * 0.05); ctx.fill();
    ctx.fillStyle = '#a87820'; ctx.beginPath(); ctx.arc(p[0], p[1] + sc * 0.004, sc * 0.008, 0, TAU); ctx.fill();
  }
}

function mikan(ctx, x, y, r, rand) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffc86a'); g.addColorStop(0.6, '#f08a1a'); g.addColorStop(1, '#b8500a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.88, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba('#8a3a00', 0.25);
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(x + (rand() - 0.5) * r * 1.4, y + (rand() - 0.5) * r * 1.2, Math.max(0.4, r * 0.04), 0, TAU); ctx.fill(); }
  ctx.fillStyle = rgba('#ffffff', 0.45); ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.25, r * 0.15, -0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a5a1a'; ctx.beginPath(); ctx.arc(x + r * 0.05, y - r * 0.85, r * 0.12, 0, TAU); ctx.fill();
}

/** Kotatsu anchor geometry (also used by drawAnim for the steam). */
function kotGeom(L) {
  const { P, XAt, ZAt, m } = L;
  const Z0 = ZAt(L.kot.y), X0 = XAt(L.kot.x, L.kot.y);
  const ps = L.ps, Zc = Z0 + 0.62 * ps, k = ZB / Zc, s = m * k * ps, Hb = 0.42 + 0.035;
  const p = (dx, y, dz) => P(X0 + dx * ps, y * ps, Zc + dz * ps);
  const tp = p(0.2, Hb, 0.18), tr = s * 0.09;
  L.spout = [tp[0] - tr * 1.4, tp[1] - tr * 1.4];
  L.cups = [[-0.3, -0.22], [0.02, -0.3]].map(([dx, dz]) => { const cp = p(dx, Hb, dz), cr = s * 0.04; return [cp[0], cp[1] - cr * 1.9, cr]; });
  L.kotK = k;
}

function kotatsu(ctx, L, rand, mood) {
  const { P, XAt, ZAt, m } = L;
  const kx = L.kot.x, ky = L.kot.y;
  const Z0 = ZAt(ky), X0 = XAt(kx, ky);
  const sgn = X0 >= 0 ? 1 : -1;
  const Hq = 0.42, Wf = 0.62, Wt = 0.48;
  const ps = L.ps, Zc = Z0 + Wf * ps;
  const p = (dx, y, dz) => P(X0 + dx * ps, y * ps, Zc + dz * ps);
  contactShadow(ctx, p(0, 0, 0)[0], p(0, 0, -0.1)[1], m * 0.95 * ZB / Zc, m * 0.3 * ZB / Zc, 0.5);
  const quilt = '#2a3a6c';
  const patt = (clipPts, dark) => {
    ctx.save(); poly(ctx, clipPts); ctx.clip();
    const xs = clipPts.map((q) => q[0]), ys = clipPts.map((q) => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const st = m * 0.075 * ZB / Zc * L.ps;
    ctx.strokeStyle = rgba('#e8dcc0', dark ? 0.22 : 0.42); ctx.lineWidth = Math.max(0.7, st * 0.09); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let yy = y0 + st * 0.5, j = 0; yy < y1; yy += st, j++) for (let xx = x0 + (j % 2) * st * 0.5; xx < x1; xx += st) {
      // kasuri "igeta" marks
      const s = st * 0.14;
      ctx.moveTo(xx - s, yy - s * 0.4); ctx.lineTo(xx + s, yy - s * 0.4); ctx.moveTo(xx - s, yy + s * 0.4); ctx.lineTo(xx + s, yy + s * 0.4);
      ctx.moveTo(xx - s * 0.4, yy - s); ctx.lineTo(xx - s * 0.4, yy + s); ctx.moveTo(xx + s * 0.4, yy - s); ctx.lineTo(xx + s * 0.4, yy + s);
    }
    ctx.stroke();
    ctx.restore();
  };
  // inner side drape (facing the vanishing point)
  const sx = -sgn;
  const sd = [p(sx * Wt, Hq, -Wt), p(sx * Wt, Hq, Wt), p(sx * Wf, 0, Wf), p(sx * Wf, 0, -Wf)];
  quadFill(ctx, sd, shade(quilt, -0.35)); patt(sd, true);
  // front drape with a soft hem
  const f = [p(-Wt, Hq, -Wt), p(Wt, Hq, -Wt), p(Wf, 0, -Wf), p(-Wf, 0, -Wf)];
  ctx.beginPath(); ctx.moveTo(f[0][0], f[0][1]); ctx.lineTo(f[1][0], f[1][1]);
  ctx.quadraticCurveTo(f[1][0] + m * 0.02, (f[1][1] + f[2][1]) / 2, f[2][0], f[2][1]);
  for (let i = 1; i <= 4; i++) { const xx = lerp(f[2][0], f[3][0], i / 4); ctx.quadraticCurveTo(lerp(f[2][0], f[3][0], (i - 0.5) / 4), f[2][1] + m * 0.03, xx, f[2][1] - (i < 4 ? m * 0.005 : 0)); }
  ctx.quadraticCurveTo(f[3][0] - m * 0.02, (f[3][1] + f[0][1]) / 2, f[0][0], f[0][1]);
  const fg = ctx.createLinearGradient(0, f[0][1], 0, f[2][1]);
  fg.addColorStop(0, shade(quilt, 0.12)); fg.addColorStop(1, shade(quilt, -0.2));
  ctx.fillStyle = fg; ctx.fill();
  patt(f, false);
  // fold shadows
  ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = Math.max(1, m * 0.012);
  for (let i = 1; i < 4; i++) { const t = i / 4; ctx.beginPath(); ctx.moveTo(lerp(f[0][0], f[1][0], t), f[0][1] + m * 0.02); ctx.quadraticCurveTo(lerp(f[3][0], f[2][0], t) + m * 0.02, lerp(f[0][1], f[2][1], 0.6), lerp(f[3][0], f[2][0], t), f[2][1]); ctx.stroke(); }
  // red piping
  ctx.strokeStyle = '#b02a2a'; ctx.lineWidth = Math.max(1, m * 0.012);
  ctx.beginPath(); ctx.moveTo(f[3][0], f[3][1]); for (let i = 1; i <= 4; i++) ctx.quadraticCurveTo(lerp(f[3][0], f[2][0], (i - 0.5) / 4), f[2][1] + m * 0.03, lerp(f[3][0], f[2][0], i / 4), f[2][1]); ctx.stroke();
  // heater glow leaking from under the hem
  const hg = lit(mood) * 0.5 + 0.12;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gy = f[2][1];
  const gg = ctx.createLinearGradient(0, gy - m * 0.06, 0, gy + m * 0.02);
  gg.addColorStop(0, rgba('#ff4a1a', 0)); gg.addColorStop(1, rgba('#ff6a2a', hg * 0.5));
  ctx.fillStyle = gg; ctx.fillRect(f[3][0], gy - m * 0.06, f[2][0] - f[3][0], m * 0.08);
  ctx.restore();
  // quilt top
  const tq = [p(-Wt, Hq, Wt), p(Wt, Hq, Wt), p(Wt, Hq, -Wt), p(-Wt, Hq, -Wt)];
  quadFill(ctx, tq, shade(quilt, 0.05)); patt(tq, false);
  // board
  const Hb = Hq + 0.035, Wb = 0.47;
  const bt = [p(-Wb, Hb, Wb), p(Wb, Hb, Wb), p(Wb, Hb, -Wb), p(-Wb, Hb, -Wb)];
  const bf = [p(-Wb, Hb, -Wb), p(Wb, Hb, -Wb), p(Wb, Hq, -Wb), p(-Wb, Hq, -Wb)];
  const bs = [p(sx * Wb, Hb, -Wb), p(sx * Wb, Hb, Wb), p(sx * Wb, Hq, Wb), p(sx * Wb, Hq, -Wb)];
  quadFill(ctx, bs, '#4a2a14');
  quadFill(ctx, bf, '#5a3218');
  ctx.save(); poly(ctx, bt); ctx.clip();
  const xs = bt.map((q) => q[0]), ys = bt.map((q) => q[1]);
  woodRect(ctx, Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), '#9a6438', rand, { lines: 14, hi: 0.25, knots: 1 });
  ctx.fillStyle = rgba('#ffffff', 0.12); ctx.beginPath(); ctx.ellipse((xs[0] + xs[1]) / 2, ys[0] + (ys[2] - ys[0]) * 0.3, (xs[1] - xs[0]) * 0.3, (ys[2] - ys[0]) * 0.15, 0, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rgba('#2a1408', 0.6); ctx.lineWidth = Math.max(0.6, m * 0.004); poly(ctx, bt); ctx.stroke();
  // basket of mikan
  const k = ZB / Zc, s = m * k * ps;
  const bp = p(-0.15, Hb, 0.08);
  ctx.fillStyle = '#7a5a2a'; ctx.beginPath(); ctx.ellipse(bp[0], bp[1], s * 0.17, s * 0.06, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b89050'; ctx.beginPath(); ctx.ellipse(bp[0], bp[1] - s * 0.012, s * 0.16, s * 0.05, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#5a3a10', 0.5); ctx.lineWidth = Math.max(0.5, s * 0.003);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; ctx.beginPath(); ctx.moveTo(bp[0], bp[1] - s * 0.012); ctx.lineTo(bp[0] + Math.cos(a) * s * 0.16, bp[1] - s * 0.012 + Math.sin(a) * s * 0.05); ctx.stroke(); }
  const mr = s * 0.045;
  for (const [dx, dy] of [[-0.07, 0], [0.0, 0.01], [0.07, 0], [-0.035, -0.045], [0.035, -0.04], [0, -0.085]]) mikan(ctx, bp[0] + dx * s, bp[1] - s * 0.03 + dy * s, mr, rand);
  // leaf
  ctx.fillStyle = '#2f6a2a'; ctx.beginPath(); ctx.ellipse(bp[0] + s * 0.06, bp[1] - s * 0.13, s * 0.035, s * 0.014, -0.6, 0, TAU); ctx.fill();
  // peeled mikan on the board
  const pm = p(0.25, Hb, -0.25);
  ctx.fillStyle = '#f08a1a';
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ctx.beginPath(); ctx.ellipse(pm[0] + Math.cos(a) * s * 0.035, pm[1] + Math.sin(a) * s * 0.012, s * 0.03, s * 0.012, a, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#ffb848'; ctx.beginPath(); ctx.ellipse(pm[0], pm[1] - s * 0.015, s * 0.028, s * 0.02, 0, 0, TAU); ctx.fill();
  // dobin teapot
  const tp = p(0.2, Hb, 0.18);
  const tr = s * 0.09;
  contactShadow(ctx, tp[0], tp[1], tr * 1.2, tr * 0.3, 0.4);
  const tg = ctx.createRadialGradient(tp[0] - tr * 0.4, tp[1] - tr * 1.2, tr * 0.1, tp[0], tp[1] - tr * 0.8, tr * 1.2);
  tg.addColorStop(0, '#9a6a48'); tg.addColorStop(0.6, '#5a3422'); tg.addColorStop(1, '#2a160c');
  // spout
  ctx.fillStyle = '#4a2a1a';
  ctx.beginPath(); ctx.moveTo(tp[0] - tr * 0.7, tp[1] - tr * 0.8); ctx.quadraticCurveTo(tp[0] - tr * 1.3, tp[1] - tr * 0.9, tp[0] - tr * 1.45, tp[1] - tr * 1.35); ctx.lineTo(tp[0] - tr * 1.3, tp[1] - tr * 1.4); ctx.quadraticCurveTo(tp[0] - tr * 1.1, tp[1] - tr * 1.1, tp[0] - tr * 0.6, tp[1] - tr * 1.1); ctx.fill();
  ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(tp[0], tp[1] - tr * 0.85, tr, tr * 0.85, 0, 0, TAU); ctx.fill();
  // glaze drip
  ctx.fillStyle = rgba('#3a6a6a', 0.55); ctx.beginPath(); ctx.ellipse(tp[0], tp[1] - tr * 1.45, tr * 0.85, tr * 0.3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a160c'; ctx.beginPath(); ctx.ellipse(tp[0], tp[1] - tr * 1.62, tr * 0.42, tr * 0.12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5a3422'; ctx.beginPath(); ctx.arc(tp[0], tp[1] - tr * 1.72, tr * 0.1, 0, TAU); ctx.fill();
  // bamboo handle
  ctx.strokeStyle = '#c8a860'; ctx.lineWidth = Math.max(1, tr * 0.09);
  ctx.beginPath(); ctx.moveTo(tp[0] - tr * 0.6, tp[1] - tr * 1.4); ctx.bezierCurveTo(tp[0] - tr * 0.6, tp[1] - tr * 2.6, tp[0] + tr * 0.6, tp[1] - tr * 2.6, tp[0] + tr * 0.6, tp[1] - tr * 1.4); ctx.stroke();
  ctx.strokeStyle = rgba('#5a4010', 0.6); ctx.lineWidth = Math.max(0.6, tr * 0.03);
  for (const t of [0.25, 0.5, 0.75]) { const hx = lerp(tp[0] - tr * 0.6, tp[0] + tr * 0.6, t), hy = tp[1] - tr * (2.25 - Math.abs(t - 0.5) * 1.2); ctx.beginPath(); ctx.moveTo(hx - tr * 0.05, hy - tr * 0.05); ctx.lineTo(hx + tr * 0.05, hy + tr * 0.05); ctx.stroke(); }
  ctx.fillStyle = rgba('#ffffff', 0.3); ctx.beginPath(); ctx.ellipse(tp[0] - tr * 0.45, tp[1] - tr * 1.05, tr * 0.18, tr * 0.32, 0.3, 0, TAU); ctx.fill();
  // yunomi cups
  for (const [dx, dz] of [[-0.3, -0.22], [0.02, -0.3]]) {
    const cp = p(dx, Hb, dz), cr = s * 0.04;
    contactShadow(ctx, cp[0], cp[1], cr * 1.4, cr * 0.4, 0.4);
    const cg = ctx.createLinearGradient(cp[0] - cr, 0, cp[0] + cr, 0);
    cg.addColorStop(0, '#5a6a6a'); cg.addColorStop(0.35, '#b8c8c0'); cg.addColorStop(1, '#3a4a4a');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(cp[0] - cr, cp[1] - cr * 1.9); ctx.lineTo(cp[0] - cr * 0.85, cp[1]); ctx.quadraticCurveTo(cp[0], cp[1] + cr * 0.25, cp[0] + cr * 0.85, cp[1]); ctx.lineTo(cp[0] + cr, cp[1] - cr * 1.9); ctx.fill();
    ctx.fillStyle = '#e8ece0'; ctx.beginPath(); ctx.ellipse(cp[0], cp[1] - cr * 1.9, cr, cr * 0.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8aa040'; ctx.beginPath(); ctx.ellipse(cp[0], cp[1] - cr * 1.83, cr * 0.82, cr * 0.22, 0, 0, TAU); ctx.fill();
  }
}

// ------------------------------------------------------------------ the cat (sprite, breathing in drawAnim)

function drawCat(c, s) {
  // local: origin at bottom centre of the curled body, s = body width
  const ink = '#3a2a22';
  const white = '#faf4ea', orange = '#e8882e', black = '#2a2220';
  c.lineJoin = 'round'; c.lineCap = 'round';
  // tail wrapped around the front
  c.lineWidth = s * 0.11; c.strokeStyle = ink;
  c.beginPath(); c.moveTo(s * 0.42, -s * 0.12); c.bezierCurveTo(s * 0.5, s * 0.02, s * 0.1, s * 0.03, -s * 0.2, -s * 0.0); c.stroke();
  c.lineWidth = s * 0.085; c.strokeStyle = orange;
  c.beginPath(); c.moveTo(s * 0.42, -s * 0.12); c.bezierCurveTo(s * 0.5, s * 0.02, s * 0.1, s * 0.03, -s * 0.2, -s * 0.0); c.stroke();
  c.strokeStyle = black; c.lineWidth = s * 0.085;
  c.beginPath(); c.moveTo(s * 0.1, s * 0.025); c.lineTo(-s * 0.05, s * 0.018); c.stroke();
  // body loaf
  c.beginPath(); c.ellipse(s * 0.05, -s * 0.2, s * 0.46, s * 0.22, 0, 0, TAU);
  const bg = c.createRadialGradient(-s * 0.05, -s * 0.34, s * 0.05, s * 0.05, -s * 0.2, s * 0.5);
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.6, white); bg.addColorStop(1, '#c8b8a8');
  c.fillStyle = bg; c.fill();
  c.save(); c.clip();
  // calico patches
  c.fillStyle = orange; c.beginPath(); c.ellipse(s * 0.28, -s * 0.33, s * 0.24, s * 0.16, 0.3, 0, TAU); c.fill();
  c.fillStyle = black; c.beginPath(); c.ellipse(s * 0.02, -s * 0.38, s * 0.16, s * 0.1, -0.2, 0, TAU); c.fill();
  c.fillStyle = orange; c.beginPath(); c.ellipse(-s * 0.12, -s * 0.36, s * 0.1, s * 0.08, 0.2, 0, TAU); c.fill();
  c.fillStyle = black; c.beginPath(); c.ellipse(s * 0.42, -s * 0.16, s * 0.1, s * 0.12, 0.4, 0, TAU); c.fill();
  // under-shadow + fur strokes
  const sg = c.createLinearGradient(0, -s * 0.3, 0, 0);
  sg.addColorStop(0, rgba('#000000', 0)); sg.addColorStop(1, rgba('#3a2010', 0.3));
  c.fillStyle = sg; c.fillRect(-s * 0.5, -s * 0.3, s * 1.1, s * 0.32);
  c.strokeStyle = rgba('#ffffff', 0.5); c.lineWidth = s * 0.006;
  for (let i = 0; i < 18; i++) { const a = -2.6 + i * 0.12; c.beginPath(); c.moveTo(s * 0.05 + Math.cos(a) * s * 0.4, -s * 0.2 + Math.sin(a) * s * 0.18); c.lineTo(s * 0.05 + Math.cos(a) * s * 0.44, -s * 0.2 + Math.sin(a) * s * 0.21); c.stroke(); }
  c.restore();
  c.strokeStyle = rgba(ink, 0.7); c.lineWidth = s * 0.012;
  c.beginPath(); c.ellipse(s * 0.05, -s * 0.2, s * 0.46, s * 0.22, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  // front paws
  c.fillStyle = white;
  c.beginPath(); c.ellipse(-s * 0.3, -s * 0.03, s * 0.09, s * 0.04, 0, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(-s * 0.16, -s * 0.02, s * 0.09, s * 0.04, 0, 0, TAU); c.fill(); c.stroke();
}
function drawCatHead(c, s, ear) {
  const ink = '#3a2a22', white = '#faf4ea', orange = '#e8882e', black = '#2a2220';
  c.lineJoin = 'round'; c.lineCap = 'round';
  const hx = -s * 0.28, hy = -s * 0.15, r = s * 0.16;
  // ears
  const earP = (sx, tw) => { c.beginPath(); c.moveTo(hx + sx * r * 0.85, hy - r * 0.45); c.lineTo(hx + sx * r * 0.95 + tw * r * 0.3, hy - r * 1.25 - Math.abs(tw) * r * 0.1); c.lineTo(hx + sx * r * 0.2, hy - r * 0.85); c.closePath(); };
  earP(-1, -ear); c.fillStyle = black; c.fill(); c.strokeStyle = ink; c.lineWidth = s * 0.01; c.stroke();
  earP(1, 0); c.fillStyle = orange; c.fill(); c.stroke();
  c.fillStyle = '#f0a8a8'; c.beginPath(); c.moveTo(hx + r * 0.75, hy - r * 0.55); c.lineTo(hx + r * 0.85, hy - r * 1.05); c.lineTo(hx + r * 0.35, hy - r * 0.8); c.fill();
  // head
  c.beginPath(); c.ellipse(hx, hy, r * 1.08, r * 0.88, 0.1, 0, TAU);
  const hg = c.createRadialGradient(hx - r * 0.3, hy - r * 0.4, r * 0.1, hx, hy, r * 1.1);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(1, '#d8ccc0');
  c.fillStyle = hg; c.fill();
  c.save(); c.clip();
  c.fillStyle = black; c.beginPath(); c.ellipse(hx - r * 0.65, hy - r * 0.5, r * 0.55, r * 0.5, 0, 0, TAU); c.fill();
  c.fillStyle = orange; c.beginPath(); c.ellipse(hx + r * 0.7, hy - r * 0.55, r * 0.5, r * 0.45, 0, 0, TAU); c.fill();
  c.restore();
  c.strokeStyle = rgba(ink, 0.8); c.lineWidth = s * 0.01;
  c.beginPath(); c.ellipse(hx, hy, r * 1.08, r * 0.88, 0.1, 0, TAU); c.stroke();
  // closed eyes, nose, mouth, whiskers
  c.strokeStyle = ink; c.lineWidth = s * 0.012;
  c.beginPath(); c.arc(hx - r * 0.4, hy - r * 0.02, r * 0.2, 0.2, Math.PI - 0.2); c.stroke();
  c.beginPath(); c.arc(hx + r * 0.35, hy - r * 0.02, r * 0.2, 0.2, Math.PI - 0.2); c.stroke();
  c.fillStyle = '#e88a8a'; c.beginPath(); c.moveTo(hx - r * 0.06, hy + r * 0.25); c.lineTo(hx + r * 0.06, hy + r * 0.25); c.lineTo(hx, hy + r * 0.33); c.fill();
  c.beginPath(); c.moveTo(hx, hy + r * 0.33); c.quadraticCurveTo(hx - r * 0.08, hy + r * 0.45, hx - r * 0.16, hy + r * 0.4); c.moveTo(hx, hy + r * 0.33); c.quadraticCurveTo(hx + r * 0.08, hy + r * 0.45, hx + r * 0.16, hy + r * 0.4); c.stroke();
  c.strokeStyle = rgba('#ffffff', 0.9); c.lineWidth = s * 0.004;
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(hx + sd * r * 0.3, hy + r * 0.32); c.quadraticCurveTo(hx + sd * r * 0.8, hy + r * (0.2 + i * 0.12), hx + sd * r * 1.3, hy + r * (0.15 + i * 0.18)); c.stroke(); }
  c.fillStyle = rgba('#f0a0a0', 0.35); c.beginPath(); c.ellipse(hx - r * 0.55, hy + r * 0.2, r * 0.15, r * 0.08, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(hx + r * 0.5, hy + r * 0.2, r * 0.15, r * 0.08, 0, 0, TAU); c.fill();
}

/** Multiply a sprite by a single colour (keeps alpha). */
function tintSprite(cv, col) {
  if (!col || col === '#ffffff') return cv;
  const t = makeCanvas(cv.width, cv.height), tc = t.getContext('2d');
  tc.fillStyle = col; tc.fillRect(0, 0, t.width, t.height);
  tc.globalCompositeOperation = 'destination-in'; tc.drawImage(cv, 0, 0);
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'multiply'; c.drawImage(t, 0, 0); c.globalCompositeOperation = 'source-over';
  return cv;
}
function catSprites(L, mood, dpr) {
  const s = L.catS;
  return memo(`lrcat|${Math.round(s * dpr)}|${mood}`, () => {
    const W = Math.ceil(s * 1.25 * dpr), H = Math.ceil(s * 0.65 * dpr);
    const tc = mood === 'dusk' ? '#f0b090' : mood === 'night' ? '#4a5490' : mood === 'storm' ? '#5a6272' : mood === 'boss' ? '#7a2a44' : mood === 'cosmic' ? '#5a4098' : null;
    const mk = (fn, ear) => {
      const cv = makeCanvas(W, H), c = cv.getContext('2d');
      c.scale(dpr, dpr); c.translate(s * 0.6, s * 0.6);
      fn(c, s, ear);
      return tintSprite(cv, tc);
    };
    return { body: mk(drawCat), head: mk(drawCatHead, 0), headT: mk(drawCatHead, 0.6), W, H };
  });
}

// ------------------------------------------------------------------ lights

function lights(ctx, L, mood) {
  const { m, u, w, h } = L;
  const k = lit(mood), col = LAMP[mood];
  ctx.save();
  if (mood === 'day' || mood === 'dusk') {
    // sunbeam through the engawa onto the tatami
    const { P } = L;
    const sh = mood === 'dusk' ? 3.2 : 1.8;
    const a = P(ENG[0], 0, ZB), b = P(ENG[1], 0, ZB), c = P(ENG[1] - sh, 0, ZB * 0.62), d = P(ENG[0] - sh, 0, ZB * 0.62);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, a[1], 0, c[1]);
    const sc = mood === 'dusk' ? '#ff9a4a' : '#fff0c8';
    g.addColorStop(0, rgba(sc, mood === 'dusk' ? 0.32 : 0.22)); g.addColorStop(1, rgba(sc, 0));
    poly(ctx, [a, b, c, d]); ctx.fillStyle = g; ctx.fill();
    // shoji glow
    lightPool(ctx, L.cx, L.yB + m * 0.15, m * 2.2, m * 0.3, '#fff4dc', mood === 'dusk' ? 0.12 : 0.18);
  }
  if (k > 0) {
    ctx.globalCompositeOperation = 'lighter';
    // andon pool + halo
    const ax = L.andon.x, ay = L.andon.y, as = L.andonS;
    lightPool(ctx, ax, ay, as * 1.6, as * 0.35, col, 0.45 * k);
    glowAt(ctx, ax, ay - as * 0.55, as * 1.4, col, 0.55 * k, 0.3);
    // hanging lamp
    glowAt(ctx, L.lamp[0], L.lamp[1], L.lampS * 2.4, col, 0.55 * k, 0.4);
    lightPool(ctx, L.lamp[0], L.yB + m * 0.4, m * 1.6, m * 0.35, col, 0.2 * k);
    // the shoji glow warmly from a lamp behind them
    const [sx, sy, sw, shh] = L.shoji;
    const sg = ctx.createRadialGradient(sx + sw / 2, sy + shh * 0.5, 0, sx + sw / 2, sy + shh * 0.5, sw * 0.7);
    sg.addColorStop(0, rgba(col, 0.25 * k)); sg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = sg; ctx.fillRect(sx, sy, sw, shh);
    // moonlight through the opening
    if (mood === 'night') {
      const { P } = L;
      const a = P(ENG[0], 0, ZB), b = P(ENG[1], 0, ZB), c = P(ENG[1] - 1.4, 0, ZB * 0.65), d = P(ENG[0] - 1.4, 0, ZB * 0.65);
      const g = ctx.createLinearGradient(0, a[1], 0, c[1]);
      g.addColorStop(0, rgba('#9ab4ff', 0.16)); g.addColorStop(1, rgba('#9ab4ff', 0));
      poly(ctx, [a, b, c, d]); ctx.fillStyle = g; ctx.fill();
    }
    // tokonoma spotlight
    glowAt(ctx, L.bx((TOK[0] + TOK[1]) / 2), L.by(1.2), m * 0.9, col, 0.18 * k);
  }
  ctx.restore();
  // vignette
  vignette(ctx, w, h, mood === 'day' ? 0.3 : 0.5, mood === 'boss' ? '#1a0008' : '#0a0604', 0.5);
  void u;
}

// ------------------------------------------------------------------ module

let LAST = null; // anchors from the last drawBack (spout, cups, sprites...) keyed by size

function build(w, h) {
  const L = layout(w, h);
  // derived sizes the animation needs
  L.andonS = L.m * 0.95 * L.kAt(L.andon.y) * L.ps;
  L.lampS = L.m * 0.5 * (ZB / (ZB * 0.62));
  const zk = L.kAt(L.cat.y);
  L.catS = L.m * 0.5 * zk * L.ps;
  kotGeom(L);
  L.catTop = catTop(L);
  return L;
}
function anchors(w, h) {
  if (LAST && LAST.w === w && LAST.h === h) return LAST;
  const L = build(w, h);
  kotGeom(L);
  LAST = L;
  return L;
}

export default {
  id: 'livingroom',
  name: { en: 'Japanese Living Room', sv: 'Japanskt vardagsrum' },
  palette: { bg: '#2a1e16', accent: '#c8452e', ink: '#fff8ec', panel: '#f6efe0' },
  musicStyle: 'livingroom',

  drawBack(ctx, w, h, o = {}) {
    const mood = o.mood || 'day', season = SEASON[o.season] ? o.season : 'spring', seed = o.seed || 1;
    const L = build(w, h);
    ctx.save();
    ctx.fillStyle = '#1a120c'; ctx.fillRect(0, 0, w, h);
    garden(ctx, L, mood, season, rng(seed * 31 + 7));
    gradedLayer(ctx, w, h, ROOM_GRADE[mood], (c) => {
      const r = rng(seed * 17 + 3);
      engawa(c, L, mood, r);
      ceiling(c, L, r);
      backWall(c, L, mood, season, r);
      tatami(c, L, r);
      andon(c, L.andon.x, L.andon.y, L.andonS, r, lit(mood));
      hangingLamp(c, L.lamp[0], L.lamp[1], L.lampS, lit(mood));
      zabuton(c, L, L.cat.x, L.cat.y);
      kotatsu(c, L, r, mood);
    });
    lights(ctx, L, mood);
    if (mood === 'boss') bossUnderglow(ctx, w, h, 1.2);
    ctx.restore();
    LAST = L;
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day', season = SEASON[o.season] ? o.season : 'spring';
    const L = anchors(w, h);
    const { m, u } = L;
    const dpr = dprOf(ctx);
    const [ox, oy, ow, oh] = L.opening;
    const clipOpen = (c) => { c.beginPath(); c.rect(ox, oy, ow, oh); c.clip(); };
    ctx.save();
    // garden life: petals / leaves / snow, rain, fireflies
    if (ox < w) {
      if (mood === 'storm') rain(ctx, w, h, t, u, { n: 70, angle: 0.3, clip: clipOpen, seed: 5, alpha: 0.9 });
      else seasonFall(ctx, w, h, t, u, season, { region: [ox, ox + ow, oy, oy + oh], clip: clipOpen, n: season === 'winter' ? 50 : 14, seed: 11, mood: mood === 'day' ? null : mood, size: season === 'winter' ? 2.2 : undefined });
      if (season === 'summer' && (mood === 'night' || mood === 'dusk')) fireflies(ctx, t, u, [ox, ox + ow, L.vy - m * 0.2, L.vy + m * 0.6], { n: 10, size: 10 });
      if (mood === 'storm') {
        const lt = lightning(t, 3, 6);
        if (lt.f > 0.01) { ctx.save(); clipOpen(ctx); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba('#c8d8ff', lt.f * 0.35); ctx.fillRect(ox, oy, ow, oh); ctx.restore(); }
      }
      // fūrin (summer wind chime) under the eave
      if (season === 'summer') furin(ctx, L.bx(ENG[0] + 0.65), oy + m * 0.02, m * 0.36, t, mood);
    }
    // indoor drifting petals/leaves blown in (spring/autumn), near the floor
    if (season === 'spring' || season === 'autumn') seasonFall(ctx, w, h, t * 0.6, u, season, { region: [0, w, L.yB - m * 0.2, h], n: 6, seed: 23, wind: -0.4, mood: mood === 'day' ? null : mood, alpha: 0.85 });
    // dust motes in the sunbeam
    if (mood === 'day' || mood === 'dusk') {
      const P = memo('lrdust', () => { const r = rng(9); return Array.from({ length: 22 }, () => ({ x: r(), y: r(), p: r() * TAU, s: 0.5 + r() })); });
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(mood === 'dusk' ? '#ffc080' : '#fff4d0', 0.6);
      ctx.beginPath();
      for (const d of P) {
        const x = lerp(ox - m * 1.2, ox + ow * 0.6, (d.x + t * 0.004 * d.s) % 1) + Math.sin(t * 0.3 + d.p) * m * 0.05;
        const y = lerp(oy + oh * 0.3, L.yB + m * 0.3, (d.y + t * 0.01 * d.s) % 1);
        const r = u * 1.3 * d.s * (0.6 + 0.4 * Math.sin(t * 2 + d.p));
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    // steam from the dobin spout and the cups
    const stC = mood === 'night' || mood === 'storm' ? '#d8dcf0' : '#ffffff';
    const steam = (sx, sy, sz, n, ph, a0) => {
      for (let i = 0; i < n; i++) {
        const k = ((t * 0.35 + i / n + ph) % 1);
        const x = sx + Math.sin(t * 1.3 + i * 2.1 + ph * 5) * sz * 0.6 * k - k * sz * 0.4;
        const y = sy - k * sz * 4.5;
        puffAt(ctx, x, y, sz * (0.8 + k * 2.2), stC, i % 4, a0 * Math.sin(k * Math.PI) * 0.8, 0.8);
      }
    };
    if (L.spout) steam(L.spout[0], L.spout[1], m * 0.05 * L.kotK, 5, 0, 0.75);
    if (L.cups) L.cups.forEach(([x, y, r], i) => steam(x, y - r * 0.2, r * 0.9, 3, 0.37 * (i + 1), 0.45));
    // the cat, breathing (body sprite scales around its base), ear twitch now and then
    const cs = catSprites(L, mood, dpr);
    const b = 0.5 + 0.5 * Math.sin(t * 1.5);
    const cx0 = L.cat.x - L.catS * 0.6, cy0 = L.catTop - L.catS * 0.6 + L.catS * 0.02;
    // breathing without resampling: three horizontal slices, the upper ones lifted by whole device pixels
    const lift = Math.round(b * L.catS * 0.03 * dpr);
    const sl = [[0, 1, lift], [0.5, 1, Math.round(lift * 0.5)], [0.72, 1, 0]]; // each slice runs to the bottom so no gaps open
    const X0 = Math.round(cx0 * dpr) / dpr, Y0 = Math.round(cy0 * dpr) / dpr;
    for (const [f0, f1, dy] of sl) {
      const sy = Math.round(cs.H * f0), sh = Math.round(cs.H * f1) - sy;
      ctx.drawImage(cs.body, 0, sy, cs.W, sh, X0, Y0 + (sy - dy) / dpr, cs.W / dpr, sh / dpr);
    }
    const tw = (t % 7.3) < 0.35;
    ctx.drawImage(tw ? cs.headT : cs.head, X0, Y0 - Math.round(lift * 0.25) / dpr, cs.W / dpr, cs.H / dpr);
    // lamp flicker
    const k = lit(mood);
    if (k > 0) {
      const f = 0.75 + 0.15 * noise1(t * 3.1, 2) + 0.1 * noise1(t * 7.3, 5);
      ctx.globalCompositeOperation = 'lighter';
      glowAt(ctx, L.andon.x, L.andon.y - L.andonS * 0.55, L.andonS * 0.42, LAMP[mood], 0.3 * k * f, 0.2);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    moodAnim(ctx, w, h, t, u, mood, { sky: null, embers: 26, glyphs: 12 });
  },

  drawFront(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const L = anchors(w, h);
    if (mood === 'storm') drawFlash(ctx, w, h, lightning(t, 3, 6).f * 0.45, '#c8d4ff');
    else if (mood === 'boss') moodFront(ctx, w, h, t, L.u, 'boss');
  },
};

function furin(ctx, x, y, len, t, mood) {
  const a = Math.sin(t * 1.7) * 0.18 + Math.sin(t * 3.1) * 0.06;
  const a2 = a * 1.6 + Math.sin(t * 2.3 + 1) * 0.12;
  const bx = x + Math.sin(a) * len * 0.35, by = y + Math.cos(a) * len * 0.35;
  ctx.save();
  ctx.strokeStyle = mood === 'day' ? '#3a2a1a' : '#1a120a'; ctx.lineWidth = Math.max(0.6, len * 0.006);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx, by); ctx.stroke();
  // glass bell with painted goldfish
  const r = len * 0.08;
  const g = ctx.createRadialGradient(bx - r * 0.3, by + r * 0.3, r * 0.1, bx, by + r * 0.6, r * 1.2);
  g.addColorStop(0, rgba('#ffffff', 0.85)); g.addColorStop(0.6, rgba('#bfe4f0', 0.6)); g.addColorStop(1, rgba('#7ab0c8', 0.7));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(bx, by + r, r, Math.PI, 0); ctx.lineTo(bx + r, by + r * 1.5); ctx.lineTo(bx - r, by + r * 1.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e83a2a'; ctx.beginPath(); ctx.ellipse(bx - r * 0.2, by + r * 0.95, r * 0.25, r * 0.13, 0.3, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(bx + r * 0.02, by + r * 1.0); ctx.lineTo(bx + r * 0.25, by + r * 0.8); ctx.lineTo(bx + r * 0.25, by + r * 1.2); ctx.fill();
  // clapper string + tanzaku
  const sx = bx, sy = by + r * 1.2;
  const ex = sx + Math.sin(a2) * len * 0.3, ey = sy + Math.cos(a2) * len * 0.3;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(-a2 * 0.8);
  ctx.fillStyle = mood === 'day' ? '#f4ecd8' : mix('#f4ecd8', '#3a4060', 0.5);
  ctx.fillRect(-len * 0.035, 0, len * 0.07, len * 0.3);
  ctx.fillStyle = rgba('#2a2a5a', 0.7);
  for (let i = 0; i < 3; i++) ctx.fillRect(-len * 0.008, len * (0.05 + i * 0.08), len * 0.016, len * 0.05);
  ctx.restore();
  ctx.restore();
}
