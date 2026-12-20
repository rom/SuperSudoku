// Tokyo sky lounge: an upscale high-rise jazz bar. A floor-to-ceiling window
// wall looks out over a glittering city – a red-and-white lattice tower, a
// slender white broadcast spire, Mt Fuji far away, parks in seasonal colour,
// a river and an elevated expressway with traffic. Inside: a slatted walnut
// ceiling, glowing washi pendant lanterns, a living moss wall behind a small
// jazz stage with a grand piano and a double bass, a backlit onyx back bar
// full of bottles, a hinoki bar counter with leather stools, an ikebana
// arrangement, a leather club chair and a glossy floor reflecting the view.
// Static parts are drawn once by drawBack (cached by the Stage); drawAnim adds
// traffic, blinking aviation lights, an aircraft, fireworks, falling petals /
// leaves / snow beyond the glass, rain running down the window, lightning,
// candle flicker, glinting bottles and dust in the stage spotlight.
import {
  unit, memo, makeCanvas, glowAt, gradedLayer, mc, vignette, lightPool,
  bossUnderglow, stars, nebula, planet, moon, softCloud, streaks, lightning, drawBolt, rain,
  twinkles, moodAnim, moodFront, SEASON, seasonFall, fireworks, brush,
} from './_kitB.js';
import { rng, clamp, lerp, mix, shade, rgba, TAU, noise1, contactShadow } from '../kit.js';

const ZB = 8;       // distance to the window wall (m)
const HE = 1.3;     // eye height (m)
const HC = 3.4;     // ceiling height (m)
const SILL = 0.42;  // window sill height
const WTOP = 3.22;  // window head height
const ZN = 0.5;     // near plane used for floor/ceiling/walls

function layout(w, h) {
  const u = unit(w, h), port = h > w * 1.1;
  const cx = w / 2, S = 0.8 * Math.min(w, h), m = u * 200;
  const yB = h * (port ? 0.42 : 0.72);
  const vy = yB - HE * m;
  const P = (X, Y, Z) => { const k = ZB / Z; return [cx + X * m * k, vy + (HE - Y) * m * k]; };
  const bx = (X) => cx + X * m, by = (Y) => yB - Y * m;
  const side = Math.max(0, (w - S) / 2);
  const bL = cx - S / 2, bR = cx + S / 2;
  const RW = Math.max(1.2, Math.max(w * 0.39, S / 2 + side * 0.6) / m);
  const L = { u, port, cx, S, m, yB, vy, P, bx, by, side, w, h, RW, bL, bR };
  L.win = { x0: bx(-RW), x1: bx(RW), y0: by(WTOP), y1: by(SILL) };
  const nM = Math.max(2, Math.round((2 * RW) / 1.3));
  L.mull = Array.from({ length: nM + 1 }, (_, i) => -RW + (i * 2 * RW) / nM);
  L.Zv = clamp(ZB / (cx / (RW * m)), 2.5, ZB - 0.2); // side walls visible from ZB to Zv
  L.stW = clamp(RW * 0.55, 1.4, 2.6); L.stD = 1.6; L.stH = 0.26;
  L.barD = clamp(RW * 0.3, 0.55, 1.05); L.Xf = RW - L.barD; L.Zb0 = ZB - 0.7;
  if (port) {
    L.piano = { x: w * 0.24, y: h * 0.95, s: u * 165 };
    L.chair = { x: w * 0.84, y: h * 0.985, s: u * 150 };
    L.table = { x: w * 0.62, y: h * 0.965, s: u * 140 };
  } else {
    const Zp = ZB - 0.85, kp = ZB / Zp;
    const xp = Math.min(bL - u * 40, Math.max(u * 150, bL * 0.52));
    const pp = P((xp - cx) / (m * kp), L.stH, Zp);
    L.piano = { x: pp[0], y: pp[1], s: m * kp * 0.8 };
    const Zc = ZB - 2.5, kc = ZB / Zc;
    const xc = Math.min(bL - u * 120, Math.max(u * 95, side * 0.3));
    const pc = P((xc - cx) / (m * kc), 0, Zc);
    L.chair = { x: pc[0], y: pc[1], s: m * kc * 0.92 };
    const xt = Math.min(bL - u * 10, xc + m * kc * 0.62);
    const kt = ZB / (Zc + 0.25);
    const pt = P((xt - cx) / (m * kt), 0, Zc + 0.25);
    L.table = { x: pt[0], y: pt[1], s: m * kt * 0.92 };
  }
  { const Z = ZB - 0.35, k = ZB / Z, p = P(-RW + 0.42, L.stH, Z); L.bass = { x: p[0], y: p[1], s: m * k * 0.9 }; }
  { const Z = ZB - L.stD + 0.35, k = ZB / Z, p = P(-RW + L.stW - 0.35, L.stH, Z); L.mic = { x: p[0], y: p[1], s: m * k }; }
  { const Z = L.Zb0 - 0.3, k = ZB / Z, p = P(L.Xf + L.barD * 0.45, 1.06, Z); L.ike = { x: p[0], y: p[1], s: m * k * 0.9 }; }
  L.stools = [];
  for (let i = 0; i < (port ? 0 : 6); i++) {
    const Z = L.Zb0 - 0.55 - i * 0.85; if (Z < 2.2) break;
    const k = ZB / Z, p = P(L.Xf - 0.36, 0, Z);
    if (p[0] - m * k * 0.3 > w) break;
    L.stools.push({ x: p[0], y: p[1], s: m * k, Z });
  }
  L.cglass = [];
  for (const [dz, kind] of [[-1.05, 'candle'], [-1.6, 'whisky'], [-2.45, 'coupe'], [-3.2, 'candle']]) {
    const Z = L.Zb0 + dz; if (Z < 2.2) continue;
    const k = ZB / Z, p = P(L.Xf + 0.16, 1.06, Z);
    if (p[0] > w + m * k * 0.2) continue;
    L.cglass.push({ x: p[0], y: p[1], s: m * k, kind });
  }
  // washi pendant lanterns: 3D positions solved from screen targets
  const lan = (xt, yt, Z, R) => {
    const k = ZB / Z, X = (xt - cx) / (m * k), Y = HE + (vy - yt) / (m * k);
    const [x, y] = P(X, Y, Z), [, yc] = P(X, HC, Z);
    return { X, Y, Z, x, y, r: R * m * k, top: yc };
  };
  L.lanterns = port
    ? [lan(w * 0.13, h * 0.085, 3.4, 0.11), lan(w * 0.87, h * 0.11, 3.2, 0.12), lan(w * 0.62, h * 0.04, 4.6, 0.08)]
    : [lan(Math.max(u * 70, bL * 0.42), h * 0.15, 5.8, 0.23), lan(bL * 0.88, h * 0.075, 7.2, 0.19),
      lan(bR + (w - bR) * 0.62, h * 0.14, 5.6, 0.24), lan(bR + (w - bR) * 0.12, h * 0.07, 7.3, 0.18)];
  L.tcandle = { x: L.table.x, y: L.table.y - L.table.s * 0.44, s: L.table.s };
  return L;
}

// ------------------------------------------------------------------ palettes

const SKY = {
  day: [[0, '#3a76c2'], [0.55, '#7fb2e2'], [1, '#d4e6f0']],
  dusk: [[0, '#24265a'], [0.35, '#64397a'], [0.72, '#e2705a'], [1, '#ffc27a']],
  night: [[0, '#030716'], [0.6, '#0b1534'], [1, '#232e58']],
  storm: [[0, '#141a22'], [0.6, '#2a3440'], [1, '#48545e']],
  boss: [[0, '#0a0208'], [0.5, '#380614'], [1, '#a01c24']],
  cosmic: [[0, '#04021a'], [0.6, '#170a42'], [1, '#3c2270']],
};
const CITY = {
  day: { haze: '#cddeea', bld: '#52667c', side: '#3c4c5e', roof: '#8a98a6', win: ['#cfe2f2', '#9ab8d4'], p: 0.16, wa: 0.45, glow: null },
  dusk: { haze: '#e8987a', bld: '#33284a', side: '#241c36', roof: '#5a4060', win: ['#ffd27a', '#ffe7b0', '#ffc070'], p: 0.2, wa: 0.85, glow: '#ff9a5a', rim: '#ffb07a' },
  night: { haze: '#28325c', bld: '#0a1024', side: '#060a18', roof: '#161e36', win: ['#ffd890', '#ffe8c0', '#cfe2ff', '#ffc070'], p: 0.42, wa: 0.9, glow: '#ff9a50' },
  storm: { haze: '#4c5862', bld: '#20282f', side: '#161c22', roof: '#36404a', win: ['#ffdfa0', '#d8e4ff'], p: 0.3, wa: 0.75, glow: '#c8b090' },
  boss: { haze: '#701420', bld: '#16060e', side: '#0c0308', roof: '#2a0a12', win: ['#ff6a3a', '#ffb050', '#ff3a2a'], p: 0.26, wa: 0.85, glow: '#ff3a20' },
  cosmic: { haze: '#48307e', bld: '#140a2e', side: '#0c061e', roof: '#26164a', win: ['#ffd36a', '#c8b0ff', '#ffe9a8'], p: 0.36, wa: 0.9, glow: '#b070ff' },
};
const NEON = ['#ff3a7a', '#3ae0ff', '#ff9a2a', '#b46aff', '#3aff9a', '#ff5a3a'];
const ROOM_GRADE = {
  day: null,
  dusk: [[0, '#f4c4a8'], [0.6, '#e8a890'], [1, '#c88a80']],
  night: [[0, '#56609a'], [0.6, '#464e88'], [1, '#363c6a']],
  storm: [[0, '#6c7484'], [1, '#4c5464']],
  boss: [[0, '#9a3050'], [0.5, '#7a2040'], [1, '#521230']],
  cosmic: [[0, '#7a5ac0'], [0.6, '#5a4098'], [1, '#3a2a70']],
};
const lit = (mood) => (mood === 'night' ? 1 : mood === 'storm' ? 0.85 : mood === 'boss' ? 0.65 : mood === 'dusk' ? 0.6 : mood === 'cosmic' ? 0.8 : 0.22);
const LAMP = { night: '#ffb860', storm: '#ffb860', dusk: '#ffc070', boss: '#ff5a3a', cosmic: '#ffd080', day: '#ffd8a0' };

// ------------------------------------------------------------------ helpers

function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
function quad(ctx, pts, fill) { poly(ctx, pts); ctx.fillStyle = fill; ctx.fill(); }
/** Polygon with edges bulged outwards (leather / cushion look). */
function puff(ctx, pts, b = 0.08) {
  let cx = 0, cy = 0; pts.forEach(([x, y]) => { cx += x; cy += y; }); cx /= pts.length; cy /= pts.length;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], q = pts[(i + 1) % pts.length];
    const mx = (a[0] + q[0]) / 2, my = (a[1] + q[1]) / 2;
    ctx.quadraticCurveTo(mx + (mx - cx) * b, my + (my - cy) * b, q[0], q[1]);
  }
  ctx.closePath();
}
/** Small orthographic 3/4 projector for props. yaw in radians; z = toward the viewer. */
function proj(ox, oy, s, yaw, tilt = 0.3) {
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const f = (x, y, z) => { const X = x * c - z * sn, D = x * sn + z * c; return [ox + s * X, oy + s * (-y * 0.95 + D * tilt)]; };
  f.depth = (x, z) => x * sn + z * c;
  f.vis = (nx, nz) => nx * sn + nz * c > 0.001;
  return f;
}
/** Box with puffy faces. b = [x0,x1,y0,y1,z0,z1]. */
function box(ctx, pj, b, col, opt = {}) {
  const [x0, x1, y0, y1, z0, z1] = b, bu = opt.bulge == null ? 0.06 : opt.bulge;
  const faces = [];
  if (pj.vis(0, 1)) faces.push([[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0]);
  if (pj.vis(0, -1)) faces.push([[[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], -0.1]);
  if (pj.vis(1, 0)) faces.push([[[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], -0.22]);
  if (pj.vis(-1, 0)) faces.push([[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], -0.22]);
  for (const [f, sh] of faces) {
    const pts = f.map((p) => pj(...p));
    puff(ctx, pts, bu);
    const ys = pts.map((p) => p[1]);
    const g = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys) + 0.01);
    g.addColorStop(0, shade(col, sh + 0.08)); g.addColorStop(1, shade(col, sh - 0.12));
    ctx.fillStyle = g; ctx.fill();
  }
  const tp = opt.top == null ? 0.16 : opt.top;
  const top = [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map((p) => pj(...p));
  puff(ctx, top, bu);
  const g = ctx.createLinearGradient(top[0][0], top[0][1], top[2][0] + 0.01, top[2][1]);
  g.addColorStop(0, shade(col, tp + 0.06)); g.addColorStop(1, shade(col, tp - 0.08));
  ctx.fillStyle = g; ctx.fill();
  return top;
}

// ------------------------------------------------------------------ city model

function cityModel(L, seed) {
  const r = rng(seed * 101 + 7);
  const { u, w, h, port } = L, { x0, x1, y0, y1 } = L.win, hy = L.vy;
  const D = y1 - hy, Ht = hy - Math.max(y0, 0);
  const M = { D, Ht, layers: [], av: [] };
  const tx = port ? w * 0.76 : L.bR + (x1 - L.bR) * 0.42;
  const sxx = port ? w * 0.2 : L.bL - (L.bL - x0) * 0.42;
  M.tower = { x: tx, base: hy + D * 0.33, top: port ? h * 0.05 : Math.max(y0, 0) + Ht * 0.13 };
  M.spire = { x: sxx, base: hy + D * 0.05, top: port ? h * 0.025 : Math.max(y0, 0) + Ht * 0.06 };
  M.fuji = { x: port ? w * 0.45 : L.bR + (x1 - L.bR) * 0.8, y: hy + D * 0.015, s: port ? u * 75 : Math.max(u * 70, (x1 - L.bR) * 0.28) };
  M.sun = { x: port ? w * 0.55 : L.bR + (x1 - L.bR) * 0.2, y: hy - Ht * 0.06, r: u * 30 };
  M.moon = { x: port ? w * 0.42 : L.bR + (x1 - L.bR) * 0.18, y: port ? h * 0.12 : Math.max(y0, 0) + Ht * 0.42, r: u * 20 };
  const clusters = port ? [w * 0.3, w * 0.62] : [L.bL - (L.bL - x0) * 0.75, L.cx - L.S * 0.2, L.bR + (x1 - L.bR) * 0.75];
  const NL = 7, TH = M.tower.base - M.tower.top;
  M.parkL = [[3, tx - TH * 0.28, tx + TH * 0.4], [4, sxx - u * 50, sxx + u * 70], [5, L.cx - L.S * 0.3, L.cx + L.S * 0.05]];
  for (let i = 0; i < NL; i++) {
    const f = i / (NL - 1), yl = hy + D * (0.025 + 0.975 * Math.pow(f, 1.5));
    const sc = 0.22 + f * 1.35, list = [];
    const park = M.parkL.find(([li]) => li === i);
    let x = x0 - r() * u * 20 * sc;
    while (x < x1) {
      const bw = u * (9 + r() * 24) * sc * (port ? 0.75 : 1);
      if (park && x + bw > park[1] && x < park[2]) { x = park[2] + r() * u * 4; continue; }
      let bh = D * (0.05 + 0.22 * f) * (0.35 + r() * r() * 1.7);
      const cl = clusters.reduce((a, c) => Math.max(a, Math.exp(-(((x - c) / (w * 0.05)) ** 2))), 0);
      if (f > 0.1 && f < 0.8 && r() < 0.03 + cl * 0.3) bh = (yl - hy) + Ht * (0.04 + r() * (0.14 + cl * 0.16));
      if (Math.abs(x + bw / 2 - tx) < TH * 0.18 && i <= 3) bh = Math.min(bh, (yl - M.tower.base) + D * 0.06);
      const top = yl - bh;
      const b = { x, w: bw, top, yl, f, kind: Math.floor(r() * 6), v: r(), neon: f > 0.5 && r() < 0.2 ? NEON[Math.floor(r() * NEON.length)] : null, seed: Math.floor(r() * 1e6) };
      b.ant = top < hy - Ht * 0.04 && r() < 0.7;
      if (b.ant) { b.ax = x + bw * (0.3 + r() * 0.4); b.ay = top - Math.min(Ht * 0.06, bw * 0.9) * (0.4 + r() * 0.6); M.av.push({ x: b.ax, y: b.ay, ph: r() * 6, f }); }
      else if (top < hy + D * 0.1 && r() < 0.35) M.av.push({ x: x + bw * 0.5, y: top - u * 0.8, ph: r() * 6, f });
      list.push(b);
      x += bw + u * r() * 3 * sc;
    }
    M.layers.push({ f, yl, list });
  }
  M.river = { y: lerp(M.layers[4].yl, M.layers[5].yl, 0.35), th: D * 0.05, ph: r() * 6 };
  const yh = hy + D * 0.6, amp = D * 0.08, ph = r() * 6;
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const x = lerp(x0 - u * 20, x1 + u * 20, i / 48);
    pts.push([x, yh + Math.sin((i / 48) * TAU * 0.9 + ph) * amp + (i / 48 - 0.5) * D * 0.1]);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  M.road = { pts, cum, len: cum[cum.length - 1], th: Math.max(u * 3, D * 0.03) };
  M.tower.tip = [tx, M.tower.top]; M.spire.tip = [sxx, M.spire.top];
  return M;
}
function roadAt(R, s) {
  s = ((s % R.len) + R.len) % R.len;
  let lo = 0, hi = R.cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (R.cum[mid] <= s) lo = mid; else hi = mid; }
  const t = (s - R.cum[lo]) / ((R.cum[hi] - R.cum[lo]) || 1);
  return [lerp(R.pts[lo][0], R.pts[hi][0], t), lerp(R.pts[lo][1], R.pts[hi][1], t)];
}

// ------------------------------------------------------------------ city drawing

function building(ctx, L, b, C, mood, season, M) {
  const { u, cx } = L, hy = L.vy;
  const r = rng(b.seed);
  const fade = (1 - b.f) * 0.72;
  const base = shade(mix(C.bld, C.haze, fade), (b.v - 0.5) * 0.16);
  const bot = L.win.y1 + 2;
  const x = b.x, w = b.w, top = b.top;
  const g = ctx.createLinearGradient(0, top, 0, Math.min(bot, b.yl + M.D * 0.2));
  if (mood === 'day') { g.addColorStop(0, shade(base, 0.18)); g.addColorStop(1, shade(base, -0.1)); }
  else { g.addColorStop(0, shade(base, mood === 'dusk' ? 0.08 : 0)); g.addColorStop(1, shade(base, -0.2)); }
  ctx.fillStyle = g;
  ctx.beginPath();
  if (b.kind === 0 && w > u * 6) { // stepped crown
    const st = Math.min(w * 0.2, (b.yl - top) * 0.08);
    ctx.moveTo(x, bot); ctx.lineTo(x, top + st * 2); ctx.lineTo(x + w * 0.12, top + st * 2); ctx.lineTo(x + w * 0.12, top + st);
    ctx.lineTo(x + w * 0.25, top + st); ctx.lineTo(x + w * 0.25, top); ctx.lineTo(x + w * 0.75, top); ctx.lineTo(x + w * 0.75, top + st);
    ctx.lineTo(x + w * 0.88, top + st); ctx.lineTo(x + w * 0.88, top + st * 2); ctx.lineTo(x + w, top + st * 2); ctx.lineTo(x + w, bot);
  } else if (b.kind === 1 && top < hy) { // slanted crown
    ctx.moveTo(x, bot); ctx.lineTo(x, top + w * 0.35); ctx.lineTo(x + w, top); ctx.lineTo(x + w, bot);
  } else if (b.kind === 2 && top < hy && w > u * 8) { // rounded tower
    ctx.moveTo(x, bot); ctx.lineTo(x, top + w * 0.3); ctx.quadraticCurveTo(x + w / 2, top - w * 0.15, x + w, top + w * 0.3); ctx.lineTo(x + w, bot);
  } else ctx.rect(x, top, w, bot - top);
  ctx.fill();
  ctx.save(); ctx.clip();
  const sw = w * (0.1 + 0.16 * b.f), right = x + w / 2 < cx;
  const rimSide = mood === 'dusk' && !right;
  ctx.fillStyle = rgba(rimSide ? C.rim : C.side, rimSide ? 0.35 : 0.55);
  ctx.fillRect(right ? x + w - sw : x, top - w, sw, bot - top + w);
  const cw = Math.max(1.6, u * (2 + 3.6 * b.f)), ch = cw * 1.3;
  const fx0 = right ? x + cw * 0.4 : x + sw + cw * 0.4, fx1 = right ? x + w - sw - cw * 0.2 : x + w - cw * 0.2;
  const yEnd = Math.min(bot, b.yl + M.D * 0.12);
  if (mood === 'day') {
    if (b.kind % 2 === 0) {
      ctx.strokeStyle = rgba('#ffffff', 0.08 + 0.1 * b.f); ctx.lineWidth = Math.max(0.5, u * 0.5);
      ctx.beginPath(); for (let xx = fx0; xx < fx1; xx += cw) { ctx.moveTo(xx, top); ctx.lineTo(xx, yEnd); } ctx.stroke();
      const gg = ctx.createLinearGradient(x, top, x + w, top + w * 1.4);
      gg.addColorStop(0, rgba('#ffffff', 0)); gg.addColorStop(0.45, rgba('#e8f4ff', 0.22)); gg.addColorStop(0.6, rgba('#ffffff', 0));
      ctx.fillStyle = gg; ctx.fillRect(x, top, w, yEnd - top);
    } else {
      ctx.fillStyle = rgba(shade(base, -0.3), 0.5);
      ctx.beginPath();
      for (let yy = top + ch; yy < yEnd; yy += ch) for (let xx = fx0; xx < fx1 - cw * 0.5; xx += cw) if (r() < 0.75) ctx.rect(xx, yy, cw * 0.55, ch * 0.5);
      ctx.fill();
    }
  } else {
    const p = C.p * (0.55 + b.v * 0.9), nc = C.win.length;
    for (let ci = 0; ci < nc; ci++) {
      ctx.fillStyle = rgba(C.win[ci], C.wa * (0.55 + 0.45 * b.f));
      ctx.beginPath();
      const rr = rng(b.seed + ci * 7);
      for (let yy = top + ch * 0.8; yy < yEnd; yy += ch) {
        const rowOn = rr() < 0.85;
        for (let xx = fx0; xx < fx1 - cw * 0.5; xx += cw) if (rowOn && rr() < p / nc) ctx.rect(xx, yy, cw * 0.6, ch * 0.5);
      }
      ctx.fill();
    }
    if (b.f > 0.4 && b.v > 0.6) { ctx.fillStyle = rgba(C.win[0], 0.5); ctx.fillRect(x, top + ch * 0.2, w, Math.max(1, ch * 0.25)); }
  }
  ctx.restore();
  if (mood === 'dusk') { ctx.fillStyle = rgba(C.rim, 0.5); ctx.fillRect(right ? x : x + w - Math.max(0.8, u * 0.8), top, Math.max(0.8, u * 0.8), Math.min(bot, b.yl) - top); }
  // roof seen from above
  if (top > hy + 1) {
    const rh = Math.min(w * 0.45, (top - hy) * 0.16);
    const dx = (cx - (x + w / 2)) * 0.02;
    let rc = mix(C.roof, C.haze, fade);
    if (season === 'winter') rc = mix(rc, mood === 'day' ? '#f4f8ff' : mc('#e8eef8', mood), mood === 'day' ? 0.85 : 0.5);
    ctx.fillStyle = rc;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + dx, top - rh); ctx.lineTo(x + w + dx, top - rh); ctx.lineTo(x + w, top); ctx.closePath(); ctx.fill();
    if (b.f > 0.55 && w > u * 14) {
      ctx.fillStyle = shade(rc, -0.25);
      ctx.fillRect(x + w * (0.15 + b.v * 0.3), top - rh * 0.8 - u * 2 * b.f, w * 0.22, rh * 0.5 + u * 2 * b.f);
      if (b.kind === 3) { ctx.strokeStyle = rgba(shade(rc, 0.4), 0.8); ctx.lineWidth = Math.max(0.6, u * 0.6); ctx.beginPath(); ctx.ellipse(x + w * 0.68 + dx * 0.5, top - rh * 0.5, w * 0.16, rh * 0.32, 0, 0, TAU); ctx.stroke(); }
    }
  }
  if (b.ant) { ctx.strokeStyle = shade(base, -0.2); ctx.lineWidth = Math.max(0.6, u * 0.7); ctx.beginPath(); ctx.moveTo(b.ax, top + 1); ctx.lineTo(b.ax, b.ay); ctx.stroke(); }
  if (b.neon && mood !== 'day') {
    const nx = right ? x + w * 0.12 : x + w * 0.76, nw = Math.max(1.5, w * 0.11), ny = Math.max(top + w * 0.2, b.yl - M.D * 0.05 - w * 0.9), nh = w * 0.75;
    glowAt(ctx, nx + nw / 2, ny + nh / 2, nh * 0.9, b.neon, 0.35);
    ctx.fillStyle = shade(b.neon, 0.4); ctx.fillRect(nx, ny, nw, nh);
    ctx.fillStyle = rgba('#ffffff', 0.6); for (let k = 1; k < 4; k++) ctx.fillRect(nx + nw * 0.2, ny + (nh * k) / 4 - nw * 0.25, nw * 0.6, nw * 0.4);
  }
}

function parkBlob(ctx, L, x0, x1, yl, f, mood, season, rand) {
  const { u } = L;
  const S = SEASON[season];
  const sc = 0.25 + f * 1.3, fade = (1 - f) * 0.6;
  const C = CITY[mood];
  const tint = (c) => mix(mood === 'day' ? c : mc(c, mood), C.haze, fade);
  ctx.fillStyle = tint(season === 'winter' ? '#d8e0e8' : S.grass);
  ctx.fillRect(x0, yl - u * 6 * sc, x1 - x0, L.win.y1 - yl + u * 8);
  ctx.fillStyle = tint('#6a90b0');
  ctx.beginPath(); ctx.ellipse(lerp(x0, x1, 0.4 + rand() * 0.2), yl + u * 2 * sc, (x1 - x0) * 0.16, u * 3 * sc, 0, 0, TAU); ctx.fill();
  const cols = season === 'spring' ? [S.bloom, S.bloom2, '#ffe0ea', S.leaf, S.bloom]
    : season === 'summer' ? [S.leaf, S.leaf2, '#2f6a2a', '#4a8a36']
      : season === 'autumn' ? [S.leaf, S.leaf2, '#f0c040', '#b0301a', '#8a8a30']
        : ['#6a5a4a', '#5a4a3e', '#eef2f8', '#dfe6ee'];
  for (let row = 0; row < 3; row++) {
    const yy = yl - u * (7 - row * 2.6) * sc;
    for (let x = x0 + rand() * u * 4; x < x1; x += u * (3 + rand() * 4) * sc) {
      const rr = u * (2.6 + rand() * 2.8) * sc;
      const c = tint(cols[Math.floor(rand() * cols.length)]);
      ctx.fillStyle = shade(c, -0.2); ctx.beginPath(); ctx.arc(x, yy + rr * 0.3, rr, 0, TAU); ctx.fill();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x - rr * 0.15, yy, rr * 0.85, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(c, 0.2); ctx.beginPath(); ctx.arc(x - rr * 0.3, yy - rr * 0.25, rr * 0.4, 0, TAU); ctx.fill();
      if (season === 'winter') { ctx.fillStyle = rgba('#ffffff', 0.7); ctx.beginPath(); ctx.arc(x - rr * 0.1, yy - rr * 0.4, rr * 0.5, Math.PI, TAU); ctx.fill(); }
    }
  }
  if (mood !== 'day') for (let x = x0 + u * 6; x < x1; x += u * (10 + rand() * 12) * sc) glowAt(ctx, x, yl - u * 2 * sc, u * 3 * sc, '#ffd890', 0.55, 0.7);
}

function tokyoTower(ctx, L, T, mood, C) {
  const H = T.base - T.top, x = T.x;
  const night = mood !== 'day';
  const hw = (t) => H * (t < 0.8 ? 0.005 + 0.125 * Math.pow(1 - t / 0.8, 2.3) : 0.005 * (1 - (t - 0.8) / 0.2) + 0.0015);
  const yAt = (t) => T.base - t * H;
  const N = 40;
  const ORANGE = { day: '#e0461e', dusk: '#ff7a3a', night: '#ff9a3a', storm: '#c8602a', boss: '#ff2a1a', cosmic: '#ffc04a' }[mood];
  const WHITE = { day: '#f2efe8', dusk: '#ffd0a8', night: '#ffe0a0', storm: '#b8b4a8', boss: '#ff8a6a', cosmic: '#fff0c0' }[mood];
  if (night) glowAt(ctx, x, yAt(0.45), H * 0.55, ORANGE, mood === 'storm' ? 0.2 : 0.35);
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const t = i / N; ctx.lineTo(x - hw(t), yAt(t)); }
  for (let i = N; i >= 0; i--) { const t = i / N; ctx.lineTo(x + hw(t), yAt(t)); }
  ctx.closePath(); ctx.clip();
  const bands = [0, 0.13, 0.2, 0.3, 0.36, 0.45, 0.5, 0.58, 0.63, 0.7, 0.76, 0.82, 0.88, 1.0];
  for (let i = 0; i < bands.length - 1; i++) {
    ctx.fillStyle = i % 2 ? WHITE : ORANGE;
    ctx.fillRect(x - H * 0.2, yAt(bands[i + 1]), H * 0.4, yAt(bands[i]) - yAt(bands[i + 1]) + 1);
  }
  const sg = ctx.createLinearGradient(x - H * 0.14, 0, x + H * 0.14, 0);
  sg.addColorStop(0, rgba('#000000', night ? 0.05 : 0)); sg.addColorStop(0.5, rgba('#000000', 0.08)); sg.addColorStop(1, rgba('#000000', night ? 0.25 : 0.35));
  ctx.fillStyle = sg; ctx.fillRect(x - H * 0.2, T.top, H * 0.4, H);
  ctx.strokeStyle = night ? rgba('#2a0a00', 0.55) : rgba('#3a1408', 0.5);
  ctx.lineWidth = Math.max(0.5, H * 0.0028);
  ctx.beginPath();
  for (let i = 0; i < 30; i++) {
    const t0 = (i / 30) * 0.8, t1 = ((i + 1) / 30) * 0.8;
    ctx.moveTo(x - hw(t0), yAt(t0)); ctx.lineTo(x + hw(t1), yAt(t1));
    ctx.moveTo(x + hw(t0), yAt(t0)); ctx.lineTo(x - hw(t1), yAt(t1));
    ctx.moveTo(x - hw(t1), yAt(t1)); ctx.lineTo(x + hw(t1), yAt(t1));
  }
  ctx.moveTo(x, yAt(0)); ctx.lineTo(x, yAt(0.8));
  ctx.stroke();
  ctx.restore();
  // arch between the legs
  ctx.fillStyle = mix(C.bld, C.haze, 0.3);
  ctx.beginPath(); ctx.moveTo(x - hw(0) * 0.62, T.base + 1); ctx.quadraticCurveTo(x, yAt(0.14), x + hw(0) * 0.62, T.base + 1); ctx.fill();
  const deck = (t, wd, hh) => {
    const y = yAt(t), ww = hw(t) * wd;
    ctx.fillStyle = shade(ORANGE, -0.25); ctx.fillRect(x - ww, y - H * hh, ww * 2, H * hh);
    ctx.fillStyle = night ? rgba('#fff2c8', 0.95) : rgba('#9ab4cc', 0.9);
    ctx.fillRect(x - ww * 0.92, y - H * hh * 0.72, ww * 1.84, H * hh * 0.38);
    ctx.fillStyle = WHITE; ctx.fillRect(x - ww * 1.04, y - H * hh - H * 0.004, ww * 2.08, H * 0.006);
  };
  deck(0.43, 1.9, 0.03); deck(0.74, 2.4, 0.018);
  if (night) { glowAt(ctx, x, yAt(0.42), H * 0.08, '#fff0c0', 0.5); glowAt(ctx, x, yAt(0.73), H * 0.05, '#fff0c0', 0.45); }
}

function spire(ctx, L, T, mood, C) {
  const H = T.base - T.top, x = T.x;
  const hw = (t) => H * (t < 0.55 ? 0.034 - 0.024 * (t / 0.55) : t < 0.78 ? 0.0085 - 0.002 * ((t - 0.55) / 0.23) : 0.0055 * (1 - (t - 0.78) / 0.22) + 0.0012);
  const yAt = (t) => T.base - t * H;
  const body = mood === 'day' ? mix('#e6ecf2', C.haze, 0.45) : mood === 'dusk' ? '#4a3a5a' : mix(C.bld, C.haze, 0.35);
  const N = 32;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const t = i / N; ctx.lineTo(x - hw(t), yAt(t)); }
  for (let i = N; i >= 0; i--) { const t = i / N; ctx.lineTo(x + hw(t), yAt(t)); }
  ctx.closePath();
  const g = ctx.createLinearGradient(x - H * 0.03, 0, x + H * 0.03, 0);
  g.addColorStop(0, shade(body, 0.12)); g.addColorStop(1, shade(body, -0.2));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba(mood === 'day' ? '#8a98a8' : '#000000', 0.35); ctx.lineWidth = Math.max(0.4, H * 0.0016);
  ctx.beginPath();
  for (let i = 0; i < 24; i++) { const t0 = (i / 24) * 0.55, t1 = ((i + 1) / 24) * 0.55; ctx.moveTo(x - hw(t0), yAt(t0)); ctx.lineTo(x + hw(t1), yAt(t1)); ctx.moveTo(x + hw(t0), yAt(t0)); ctx.lineTo(x - hw(t1), yAt(t1)); }
  ctx.stroke(); ctx.restore();
  for (const [t, ww, hh] of [[0.55, 0.02, 0.018], [0.71, 0.013, 0.01]]) {
    const y = yAt(t);
    ctx.fillStyle = shade(body, -0.1); ctx.beginPath(); ctx.ellipse(x, y, H * ww, H * hh, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = mood === 'day' ? rgba('#a8c0d8', 0.9) : rgba('#e8f0ff', 0.9);
    ctx.fillRect(x - H * ww * 0.9, y - H * hh * 0.35, H * ww * 1.8, H * hh * 0.5);
  }
  if (mood !== 'day') {
    const lc = mood === 'cosmic' ? '#c88aff' : mood === 'boss' ? '#ff4a6a' : mood === 'dusk' ? '#a8c8ff' : '#7ac8ff';
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(lc, mood === 'dusk' ? 0.35 : 0.6); ctx.lineWidth = Math.max(0.8, H * 0.003);
    ctx.beginPath();
    for (let i = 0; i <= N; i++) { const t = (i / N) * 0.78; ctx.lineTo(x - hw(t) * 0.7, yAt(t)); }
    ctx.moveTo(x + hw(0) * 0.7, yAt(0));
    for (let i = 0; i <= N; i++) { const t = (i / N) * 0.78; ctx.lineTo(x + hw(t) * 0.7, yAt(t)); }
    ctx.stroke();
    ctx.restore();
    glowAt(ctx, x, yAt(0.4), H * 0.22, lc, 0.18);
  }
}

function fuji(ctx, F, mood, season, C) {
  if (mood === 'cosmic' || mood === 'boss') return;
  const { x, y, s } = F;
  const col = mood === 'day' ? mix('#7088a8', C.haze, 0.45) : mood === 'dusk' ? '#6a4a78' : mood === 'night' ? '#141c3a' : '#3c4650';
  ctx.beginPath();
  ctx.moveTo(x - s * 1.6, y + 2);
  ctx.quadraticCurveTo(x - s * 0.7, y - s * 0.18, x - s * 0.16, y - s * 0.52);
  ctx.lineTo(x + s * 0.14, y - s * 0.53);
  ctx.quadraticCurveTo(x + s * 0.7, y - s * 0.18, x + s * 1.6, y + 2);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  const cap = season === 'summer' ? 0.16 : season === 'winter' ? 0.4 : 0.28;
  const sc = mood === 'day' ? '#f4f8ff' : mood === 'dusk' ? '#ffc0b0' : mood === 'night' ? '#4a5478' : '#8a94a0';
  ctx.save(); ctx.clip();
  ctx.fillStyle = sc;
  ctx.beginPath(); ctx.moveTo(x - s * 1.6, y - s * 0.53 - 2);
  ctx.lineTo(x + s * 1.6, y - s * 0.53 - 2);
  const yb = y - s * 0.53 + s * cap;
  for (let i = 0; i <= 12; i++) { const k = i / 12; ctx.lineTo(x + s * 1.6 - k * s * 3.2, yb + (i % 2 ? s * 0.07 : -s * 0.02) * (1 - Math.abs(k - 0.5))); }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function river(ctx, L, M, mood, season, r) {
  const { u } = L, { x0, x1 } = L.win, R = M.river;
  const col = { day: '#8ab4d4', dusk: '#e89a7a', night: '#1a2448', storm: '#4a5660', boss: '#6a1420', cosmic: '#3a2470' }[mood];
  const yAt = (x) => R.y + Math.sin((x - x0) / (x1 - x0) * TAU * 1.2 + R.ph) * R.th * 0.8;
  ctx.beginPath();
  for (let x = x0 - 10; x <= x1 + 10; x += u * 8) ctx.lineTo(x, yAt(x) - R.th * 0.3);
  for (let x = x1 + 10; x >= x0 - 10; x -= u * 8) ctx.lineTo(x, yAt(x) + R.th * 0.4);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba('#ffffff', mood === 'day' ? 0.25 : 0.12); ctx.lineWidth = Math.max(0.5, u * 0.6);
  ctx.beginPath();
  for (let i = 0; i < 30; i++) { const x = lerp(x0, x1, r()), y = yAt(x) + (r() - 0.4) * R.th * 0.5; ctx.moveTo(x, y); ctx.lineTo(x + u * (4 + r() * 10), y); }
  ctx.stroke();
  ctx.restore();
  if (season === 'spring' || season === 'autumn') {
    const cc = season === 'spring' ? ['#ffc8d8', '#ffa8c0'] : ['#e86a2a', '#f0b040'];
    for (let x = x0; x < x1; x += u * 3.2) {
      const c = cc[Math.floor(r() * 2)];
      ctx.fillStyle = mood === 'day' ? c : mc(c, mood);
      ctx.beginPath(); ctx.arc(x, yAt(x) - R.th * 0.38, u * (1.6 + r()), 0, TAU); ctx.fill();
    }
  }
}

function expressway(ctx, L, M, mood, C) {
  const { u } = L, R = M.road, th = R.th;
  const deck = mood === 'day' ? '#8a929a' : mood === 'dusk' ? '#4a3a52' : shade(C.bld, 0.12);
  ctx.fillStyle = shade(deck, -0.3);
  for (let i = 2; i < R.pts.length; i += 4) { const [x, y] = R.pts[i]; ctx.fillRect(x - th * 0.25, y, th * 0.5, L.win.y1 - y + 2); }
  ctx.beginPath(); R.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = R.pts.length - 1; i >= 0; i--) ctx.lineTo(R.pts[i][0], R.pts[i][1] + th);
  ctx.closePath(); ctx.fillStyle = shade(deck, -0.15); ctx.fill();
  ctx.beginPath(); R.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - th * 0.45) : ctx.moveTo(x, y - th * 0.45)));
  for (let i = R.pts.length - 1; i >= 0; i--) ctx.lineTo(R.pts[i][0], R.pts[i][1]);
  ctx.closePath(); ctx.fillStyle = deck; ctx.fill();
  ctx.strokeStyle = rgba(shade(deck, 0.35), 0.9); ctx.lineWidth = Math.max(0.6, u * 0.7);
  ctx.beginPath(); R.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - th * 0.45) : ctx.moveTo(x, y - th * 0.45))); ctx.stroke();
  if (mood !== 'day') for (let s = 0; s < R.len; s += u * 22) { const [x, y] = roadAt(R, s); glowAt(ctx, x, y - th * 0.6, u * 4, '#ffb860', 0.5, 0.7); }
}

/** Faint constellation dragon (Ryūjin) coiling through the cosmic sky. */
function dragonPath(L, M) {
  const { x0, x1 } = L.win, top = Math.max(0, L.win.y0), Ht = M.Ht;
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const s = i / 60;
    pts.push([lerp(x0 + (x1 - x0) * 0.04, x1 - (x1 - x0) * 0.04, s), top + Ht * (0.36 + 0.2 * Math.sin(s * TAU * 1.6 + 0.6) + 0.05 * Math.sin(s * TAU * 5))]);
  }
  return pts;
}
function dragonStars(ctx, L, M, u) {
  const pts = dragonPath(L, M);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [lw, a] of [[u * 9, 0.05], [u * 3, 0.12], [u * 1.1, 0.35]]) {
    ctx.strokeStyle = rgba('#ffd36a', a); ctx.lineWidth = lw;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  }
  const [hx, hy] = pts[0];
  ctx.strokeStyle = rgba('#ffe9a8', 0.4); ctx.lineWidth = u * 1.2;
  ctx.beginPath();
  ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx - u * 30, hy - u * 30, hx - u * 10, hy - u * 60);
  ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx - u * 40, hy + u * 10, hx - u * 70, hy - u * 6);
  ctx.moveTo(hx + u * 4, hy - u * 4); ctx.lineTo(hx + u * 18, hy - u * 34);
  for (let i = 4; i < pts.length - 2; i += 4) {
    const [a, b] = pts[i], [c, d] = pts[i + 1];
    const nx = -(d - b), ny = c - a, l = Math.hypot(nx, ny) || 1;
    ctx.moveTo(a, b); ctx.lineTo(a + (nx / l) * u * 10, b + (ny / l) * u * 10);
  }
  ctx.stroke();
  for (let i = 0; i < pts.length; i += 5) glowAt(ctx, pts[i][0], pts[i][1], u * (i === 0 ? 14 : 7), '#ffe9a8', 0.8, 0.85);
  ctx.restore();
}

function city(ctx, L, M, mood, season, seed) {
  const { u, w, h } = L, { x0, x1, y0, y1 } = L.win, hy = L.vy;
  const C = CITY[mood];
  const r = rng(seed * 13 + 5);
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  const sy0 = Math.max(y0, -h);
  const g = ctx.createLinearGradient(0, sy0, 0, hy);
  SKY[mood].forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g; ctx.fillRect(x0, sy0, x1 - x0, hy - sy0 + 1);
  ctx.fillStyle = C.haze; ctx.fillRect(x0, hy, x1 - x0, y1 - hy + 2);
  const Ht = M.Ht, st = Math.max(0, sy0), skyH = hy - st;
  if (mood === 'night' || mood === 'cosmic' || mood === 'boss') stars(ctx, r, x0, st, x1 - x0, skyH * 0.85, Math.round((x1 - x0) * skyH / (u * u * 2600)), u, '#ffffff');
  if (mood === 'cosmic') {
    nebula(ctx, r, x0, st, x1 - x0, skyH, u, { n: 12, alpha: 0.4 });
    planet(ctx, L.port ? w * 0.3 : L.bL - (L.bL - x0) * 0.45, st + skyH * 0.32, u * 30, '#6a4aff', '#ffd6a0', -0.3);
    planet(ctx, L.port ? w * 0.78 : L.bR + (x1 - L.bR) * 0.7, st + skyH * 0.18, u * 14, '#ff7a4a', '#ffe0b0', 0.4);
    dragonStars(ctx, L, M, u);
  }
  if (mood === 'day') {
    for (let i = 0; i < 5; i++) softCloud(ctx, r, lerp(x0, x1, (i + r() * 0.6) / 5), st + skyH * (0.25 + r() * 0.35), u * (26 + r() * 20), '#ffffff', '#b8cce0', { n: 6, alpha: 0.75, lit: 0.9 });
  } else if (mood === 'dusk') {
    glowAt(ctx, M.sun.x, M.sun.y, M.sun.r * 9, '#ff9a4a', 0.55);
    glowAt(ctx, M.sun.x, M.sun.y, M.sun.r * 3, '#ffd080', 0.8);
    ctx.fillStyle = '#fff0c0'; ctx.beginPath(); ctx.arc(M.sun.x, M.sun.y, M.sun.r, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(x0, 0);
    streaks(ctx, r, x1 - x0, st + skyH * 0.3, hy - skyH * 0.08, 10, '#ffb0a0', 0.45, u);
    streaks(ctx, r, x1 - x0, st + skyH * 0.05, st + skyH * 0.4, 6, '#c870a0', 0.35, u);
    ctx.restore();
  } else if (mood === 'night') {
    moon(ctx, M.moon.x, M.moon.y, M.moon.r, '#f6f0dc', '#b8ccff', 0.5);
    for (let i = 0; i < 3; i++) softCloud(ctx, r, lerp(x0, x1, (i + 0.3 + r() * 0.4) / 3), st + skyH * (0.4 + r() * 0.3), u * (30 + r() * 20), '#3a4670', '#141a34', { n: 5, alpha: 0.35, lit: 0.6 });
  } else if (mood === 'storm') {
    for (let i = 0; i < 9; i++) softCloud(ctx, r, lerp(x0, x1, (i + r()) / 9), st + skyH * (0.1 + r() * 0.6), u * (40 + r() * 30), '#5a6470', '#1c2228', { n: 6, alpha: 0.9, lit: 0.5 });
  } else if (mood === 'boss') {
    for (let i = 0; i < 7; i++) softCloud(ctx, r, lerp(x0, x1, (i + r()) / 7), st + skyH * (0.15 + r() * 0.5), u * (40 + r() * 30), '#8a2030', '#1a0408', { n: 6, alpha: 0.85, lit: 0.5 });
  }
  if (C.glow) {
    const gg = ctx.createLinearGradient(0, hy - Ht * 0.35, 0, hy + M.D * 0.2);
    gg.addColorStop(0, rgba(C.glow, 0)); gg.addColorStop(0.7, rgba(C.glow, mood === 'dusk' ? 0.35 : 0.22)); gg.addColorStop(1, rgba(C.glow, 0.05));
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gg; ctx.fillRect(x0, hy - Ht * 0.35, x1 - x0, Ht * 0.35 + M.D * 0.2); ctx.restore();
  }
  fuji(ctx, M.fuji, mood, season, C);
  for (let i = 0; i < M.layers.length; i++) {
    const Ly = M.layers[i];
    for (const b of Ly.list) building(ctx, L, b, C, mood, season, M);
    for (const [li, a, b] of M.parkL) if (li === i) parkBlob(ctx, L, a, b, Ly.yl, Ly.f, mood, season, rng(seed * 7 + li));
    if (i === 0) spire(ctx, L, M.spire, mood, C);
    if (i === 2) tokyoTower(ctx, L, M.tower, mood, C);
    if (i === 4) river(ctx, L, M, mood, season, r);
    if (i < M.layers.length - 1) {
      const hz = ctx.createLinearGradient(0, hy - Ht * 0.1, 0, y1);
      hz.addColorStop(0, rgba(C.haze, mood === 'day' ? 0.16 : 0.1)); hz.addColorStop(1, rgba(C.haze, 0));
      ctx.fillStyle = hz; ctx.fillRect(x0, hy - Ht * 0.1, x1 - x0, y1 - hy + Ht * 0.1);
    }
  }
  expressway(ctx, L, M, mood, C);
  if (mood !== 'day') {
    const gg = ctx.createLinearGradient(0, hy, 0, y1);
    gg.addColorStop(0, rgba(C.glow || '#ffb060', 0.04)); gg.addColorStop(1, rgba(C.glow || '#ffb060', mood === 'dusk' ? 0.08 : 0.16));
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gg; ctx.fillRect(x0, hy, x1 - x0, y1 - hy); ctx.restore();
  }
  for (const a of M.av) { ctx.fillStyle = rgba('#ff3a2a', mood === 'day' ? 0.5 : 0.7); ctx.fillRect(a.x - u * 0.6, a.y - u * 0.6, u * 1.2, u * 1.2); }
  ctx.restore();
}

// ------------------------------------------------------------------ interior shell

function ceiling(ctx, L, r) {
  const { P, RW } = L;
  const cq = [P(-RW, HC, ZB), P(RW, HC, ZB), P(RW, HC, ZN), P(-RW, HC, ZN)];
  quad(ctx, cq, '#1c120c');
  ctx.save(); poly(ctx, cq); ctx.clip();
  const ga = P(0, HC, ZB)[1], gb = P(0, HC, 1.5)[1];
  for (let X = -RW; X < RW; X += 0.15) {
    const c = shade('#5a3a22', (r() - 0.5) * 0.16);
    const g = ctx.createLinearGradient(0, ga, 0, gb);
    g.addColorStop(0, shade(c, 0.12)); g.addColorStop(1, shade(c, -0.35));
    quad(ctx, [P(X, HC, ZB), P(X + 0.095, HC, ZB), P(X + 0.095, HC, ZN), P(X, HC, ZN)], g);
  }
  for (const Z of [6.8, 5.4, 4.0, 2.6]) {
    quad(ctx, [P(-RW, HC, Z), P(RW, HC, Z), P(RW, HC - 0.1, Z), P(-RW, HC - 0.1, Z)], '#24160e');
    quad(ctx, [P(-RW, HC - 0.1, Z), P(RW, HC - 0.1, Z), P(RW, HC - 0.1, Z - 0.12), P(-RW, HC - 0.1, Z - 0.12)], '#3a2618');
  }
  ctx.restore();
  const [ax, ay] = P(-RW, HC, ZB), [bx2, by2] = P(RW, WTOP, ZB);
  const g = ctx.createLinearGradient(0, ay, 0, by2);
  g.addColorStop(0, '#2a1a10'); g.addColorStop(1, '#4a3020');
  ctx.fillStyle = g; ctx.fillRect(ax, ay, bx2 - ax, by2 - ay);
}

function leftWall(ctx, L, r, season) {
  const { P, RW, m, u } = L;
  quad(ctx, [P(-RW, 0, ZB), P(-RW, HC, ZB), P(-RW, HC, ZN), P(-RW, 0, ZN)], '#2a1c14');
  ctx.strokeStyle = rgba('#000000', 0.35); ctx.lineWidth = Math.max(1, u);
  ctx.beginPath();
  for (let Z = ZB; Z > L.Zv - 0.5; Z -= 0.14) { const [x, ya] = P(-RW, HC, Z), [, yb] = P(-RW, 0, Z); ctx.moveTo(x, ya); ctx.lineTo(x, yb); }
  ctx.stroke();
  // moss wall panel in a wooden frame
  const Z0 = ZB - 0.12, Z1 = Math.max(L.Zv - 0.5, ZB - 4), Y0 = 0.5, Y1 = 3.0;
  quad(ctx, [P(-RW, Y0 - 0.06, Z0 + 0.06), P(-RW, Y1 + 0.06, Z0 + 0.06), P(-RW, Y1 + 0.06, Z1), P(-RW, Y0 - 0.06, Z1)], '#4a3020');
  const pn = [P(-RW, Y0, Z0), P(-RW, Y1, Z0), P(-RW, Y1, Z1), P(-RW, Y0, Z1)];
  quad(ctx, pn, '#1e3418');
  ctx.save(); poly(ctx, pn); ctx.clip();
  const greens = ['#2f5a24', '#3f7030', '#4f8236', '#5f9440', '#2a4a20', '#6a9a3a', '#7aa848'];
  const xa = P(-RW, 0, Z0)[0], xb = Math.max(0, P(-RW, 0, Z1)[0]);
  const area = Math.abs(xa - xb) * (pn[0][1] - pn[1][1]);
  const rr0 = 0.045 * m * (ZB / Z0);
  const n = clamp(Math.round(area / (rr0 * rr0 * 1.6)), 200, 4500);
  for (let i = 0; i < n; i++) {
    const Z = lerp(Z1, Z0, Math.pow(r(), 0.7)), Y = lerp(Y0, Y1, r());
    const [x, y] = P(-RW, Y, Z), k = ZB / Z;
    if (x < -20) continue;
    const rad = 0.035 * m * k * (0.6 + r() * 0.9);
    let c = greens[Math.floor(r() * greens.length)];
    if (season === 'autumn' && r() < 0.12) c = '#8a6a2a';
    if (r() < 0.04) c = '#9ac050';
    ctx.fillStyle = shade(c, -0.25); ctx.beginPath(); ctx.ellipse(x, y + rad * 0.2, rad * 0.55, rad, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x - rad * 0.1, y, rad * 0.45, rad * 0.85, 0, 0, TAU); ctx.fill();
    if (r() < 0.25) { ctx.fillStyle = shade(c, 0.3); ctx.beginPath(); ctx.ellipse(x - rad * 0.2, y - rad * 0.3, rad * 0.2, rad * 0.35, 0, 0, TAU); ctx.fill(); }
  }
  const g = ctx.createLinearGradient(0, pn[1][1], 0, pn[0][1]);
  g.addColorStop(0, rgba('#fff0c0', 0.12)); g.addColorStop(0.5, rgba('#000000', 0)); g.addColorStop(1, rgba('#000000', 0.35));
  ctx.fillStyle = g; ctx.fillRect(-10, Math.min(pn[1][1], pn[2][1]) - 10, xa + 20, Math.max(pn[0][1], pn[3][1]) - Math.min(pn[1][1], pn[2][1]) + 20);
  ctx.restore();
}

function backBar(ctx, L, r) {
  const { P, RW, m, u } = L;
  quad(ctx, [P(RW, 0, ZB), P(RW, HC, ZB), P(RW, HC, ZN), P(RW, 0, ZN)], '#2a1a12');
  const Z0 = ZB - 0.05, Z1 = Math.max(L.Zv - 0.6, 2.5), Y0 = 1.2, Y1 = 3.0;
  const pn = [P(RW, Y0, Z0), P(RW, Y1, Z0), P(RW, Y1, Z1), P(RW, Y0, Z1)];
  const g = ctx.createLinearGradient(pn[0][0], 0, Math.max(pn[0][0] + 1, Math.min(L.w, pn[2][0])), 0);
  g.addColorStop(0, '#e8a050'); g.addColorStop(0.5, '#ffcf80'); g.addColorStop(1, '#d88a3a');
  quad(ctx, pn, g);
  ctx.save(); poly(ctx, pn); ctx.clip();
  ctx.lineWidth = Math.max(0.8, u * 1.2);
  for (let i = 0; i < 26; i++) {
    let Z = lerp(Z1, Z0, r()), Y = lerp(Y0, Y1, r());
    ctx.strokeStyle = rgba(r() < 0.5 ? '#fff4d8' : '#a85a1a', 0.18 + r() * 0.2);
    ctx.beginPath(); ctx.moveTo(...P(RW, Y, Z));
    for (let j = 0; j < 8; j++) { Z = Math.max(1, Z + (r() - 0.3) * 0.18); Y += (r() - 0.5) * 0.12; ctx.lineTo(...P(RW, Y, Z)); }
    ctx.stroke();
  }
  ctx.restore();
  const BC = ['#b8702a', '#d8922e', '#3a6a3a', '#d8e4e8', '#2a5a9a', '#5a2a1a', '#8a2a3a', '#c8a040', '#e8e0c8'];
  for (const Ys of [1.42, 1.9, 2.38, 2.84]) {
    const sh = [P(RW, Ys, Z0), P(RW - 0.26, Ys, Z0), P(RW - 0.26, Ys, Z1), P(RW, Ys, Z1)];
    quad(ctx, sh, rgba('#fff8e8', 0.35));
    ctx.strokeStyle = rgba('#ffffff', 0.55); ctx.lineWidth = Math.max(0.8, u);
    ctx.beginPath(); ctx.moveTo(...sh[1]); ctx.lineTo(...sh[2]); ctx.stroke();
    if (Ys > 2.8) continue;
    for (let Z = Z0 - 0.08; Z > Z1; Z -= 0.13 + r() * 0.08) {
      const [x, y] = P(RW - 0.13, Ys, Z), s = m * ZB / Z;
      if (x - s * 0.1 > L.w) break;
      bottle(ctx, x, y, s, BC[Math.floor(r() * BC.length)], Math.floor(r() * 5), r);
    }
  }
}

function bottle(ctx, x, y, s, col, kind, r) {
  const H = [0.3, 0.26, 0.34, 0.22, 0.3][kind] * (0.9 + r() * 0.2), W = [0.075, 0.095, 0.07, 0.1, 0.085][kind];
  const bw = W * s, bh = H * s, neck = [0.35, 0.22, 0.42, 0.2, 0.3][kind] * bh;
  const square = kind === 1 || kind === 3;
  ctx.beginPath();
  ctx.moveTo(x - bw / 2, y);
  if (square) { ctx.lineTo(x - bw / 2, y - bh + neck); ctx.lineTo(x - bw * 0.18, y - bh + neck * 0.6); }
  else { ctx.lineTo(x - bw / 2, y - bh + neck * 1.1); ctx.quadraticCurveTo(x - bw / 2, y - bh + neck * 0.6, x - bw * 0.16, y - bh + neck * 0.45); }
  ctx.lineTo(x - bw * 0.16, y - bh); ctx.lineTo(x + bw * 0.16, y - bh); ctx.lineTo(x + bw * 0.16, y - bh + neck * 0.45);
  if (square) { ctx.lineTo(x + bw * 0.18, y - bh + neck * 0.6); ctx.lineTo(x + bw / 2, y - bh + neck); }
  else ctx.quadraticCurveTo(x + bw / 2, y - bh + neck * 0.6, x + bw / 2, y - bh + neck * 1.1);
  ctx.lineTo(x + bw / 2, y); ctx.closePath();
  ctx.fillStyle = rgba(col, 0.82); ctx.fill();
  ctx.strokeStyle = rgba(shade(col, -0.5), 0.6); ctx.lineWidth = Math.max(0.5, s * 0.003); ctx.stroke();
  if (kind === 1) { ctx.strokeStyle = rgba('#ffffff', 0.25); ctx.beginPath(); for (let i = 1; i < 5; i++) { ctx.moveTo(x - bw / 2 + (bw * i) / 5, y - bh + neck); ctx.lineTo(x - bw / 2 + (bw * i) / 5, y); } ctx.stroke(); }
  const lr = r();
  ctx.fillStyle = lr < 0.5 ? '#f0e6d0' : lr < 0.75 ? '#1a1a1a' : '#c8a040';
  ctx.fillRect(x - bw * 0.42, y - bh * 0.52, bw * 0.84, bh * 0.26);
  ctx.fillStyle = rgba('#b02a1a', 0.8); ctx.fillRect(x - bw * 0.12, y - bh * 0.48, bw * 0.24, bh * 0.08);
  ctx.fillStyle = kind === 4 ? '#c8a040' : '#2a1a10'; ctx.fillRect(x - bw * 0.18, y - bh - bw * 0.15, bw * 0.36, bw * 0.3);
  ctx.strokeStyle = rgba('#ffffff', 0.55); ctx.lineWidth = Math.max(0.6, bw * 0.08);
  ctx.beginPath(); ctx.moveTo(x - bw * 0.3, y - bh * 0.1); ctx.lineTo(x - bw * 0.3, y - bh + neck * 1.2); ctx.stroke();
}

function windowWall(ctx, L, r, mood) {
  const { P, RW, m, u } = L, { x0, x1, y0, y1 } = L.win;
  const [ax, ay] = P(-RW, SILL, ZB), [bxx, byy] = P(RW, 0, ZB);
  const g = ctx.createLinearGradient(0, ay, 0, byy);
  g.addColorStop(0, '#3a2416'); g.addColorStop(1, '#22140c');
  ctx.fillStyle = g; ctx.fillRect(ax, ay, bxx - ax, byy - ay);
  ctx.fillStyle = rgba('#000000', 0.4); ctx.fillRect(ax, lerp(ay, byy, 0.45), bxx - ax, Math.max(1, u * 1.5));
  quad(ctx, [P(-RW, SILL, ZB), P(RW, SILL, ZB), P(RW, SILL, ZB - 0.22), P(-RW, SILL, ZB - 0.22)], '#6a4a30');
  quad(ctx, [P(-RW, SILL, ZB - 0.22), P(RW, SILL, ZB - 0.22), P(RW, SILL - 0.04, ZB - 0.22), P(-RW, SILL - 0.04, ZB - 0.22)], '#2a1a10');
  // glass sheen
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 5; i++) {
    const xx = lerp(x0, x1, (i + r()) / 5), wd = (x1 - x0) * (0.03 + r() * 0.05);
    const gg = ctx.createLinearGradient(xx, 0, xx + wd, 0);
    gg.addColorStop(0, rgba('#ffffff', 0)); gg.addColorStop(0.5, rgba('#dfeaff', mood === 'day' ? 0.07 : 0.04)); gg.addColorStop(1, rgba('#ffffff', 0));
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.moveTo(xx, y0); ctx.lineTo(xx + wd, y0); ctx.lineTo(xx + wd - (y1 - y0) * 0.35, y1); ctx.lineTo(xx - (y1 - y0) * 0.35, y1); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  for (const X of L.mull) {
    const xa = L.bx(X), wd = Math.max(2, 0.06 * m);
    const gg = ctx.createLinearGradient(xa - wd / 2, 0, xa + wd / 2, 0);
    gg.addColorStop(0, '#1a1410'); gg.addColorStop(0.4, '#5a4632'); gg.addColorStop(1, '#14100c');
    ctx.fillStyle = gg; ctx.fillRect(xa - wd / 2, y0 - 1, wd, y1 - y0 + 2);
  }
  ctx.fillStyle = '#16100a'; ctx.fillRect(x0, y0 - Math.max(2, 0.04 * m), x1 - x0, Math.max(2, 0.05 * m));
}

function floor(ctx, L, r) {
  const { P, RW, u } = L;
  const fl = [P(-RW, 0, ZB), P(RW, 0, ZB), P(RW, 0, ZN), P(-RW, 0, ZN)];
  quad(ctx, fl, '#2a1a10');
  ctx.save(); poly(ctx, fl); ctx.clip();
  for (let X = -RW; X < RW; X += 0.19) {
    quad(ctx, [P(X, 0, ZB), P(X + 0.185, 0, ZB), P(X + 0.185, 0, ZN), P(X, 0, ZN)], shade('#4a3020', (r() - 0.5) * 0.22));
    ctx.strokeStyle = rgba('#000000', 0.35); ctx.lineWidth = Math.max(0.6, u * 0.8);
    ctx.beginPath();
    for (let Z = ZB - r() * 1.2; Z > 1.2; Z -= 1.2 + r() * 1.4) { ctx.moveTo(...P(X, 0, Z)); ctx.lineTo(...P(X + 0.185, 0, Z)); }
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#000000', 0.45); ctx.lineWidth = Math.max(0.7, u * 0.9);
  ctx.beginPath(); for (let X = -RW; X < RW; X += 0.19) { ctx.moveTo(...P(X, 0, ZB)); ctx.lineTo(...P(X, 0, ZN)); } ctx.stroke();
  const ya = P(0, 0, ZB)[1];
  const g = ctx.createLinearGradient(0, ya, 0, L.h);
  g.addColorStop(0, rgba('#ffe8c8', 0.1)); g.addColorStop(0.4, rgba('#000000', 0)); g.addColorStop(1, rgba('#000000', 0.3));
  ctx.fillStyle = g; ctx.fillRect(0, ya, L.w, L.h - ya);
  ctx.restore();
}

/** Blurred mirror image of the window view on the glossy floor (strips of fading alpha). */
function floorReflection(ctx, L, src, rect, mood) {
  const { P, RW, yB, m, h } = L, { x0, x1, y0, y1 } = rect;
  const fl = [P(-RW, 0, ZB), P(RW, 0, ZB), P(RW, 0, ZN), P(-RW, 0, ZN)];
  ctx.save(); poly(ctx, fl); ctx.clip();
  const A = mood === 'day' ? 0.22 : mood === 'dusk' ? 0.3 : 0.34;
  const N = 14, ry0 = yB + SILL * m, ry1 = Math.min(h, yB + 2.0 * m);
  const sw = src.width, sh = src.height;
  for (let i = 0; i < N; i++) {
    const a = ry0 + ((ry1 - ry0) * i) / N, b = ry0 + ((ry1 - ry0) * (i + 1)) / N;
    const s0 = 2 * yB - b, s1 = 2 * yB - a;
    const v0 = clamp((s0 - y0) / (y1 - y0)), v1 = clamp((s1 - y0) / (y1 - y0));
    if (v1 - v0 < 1e-4) continue;
    const ds0 = y0 + v0 * (y1 - y0), ds1 = y0 + v1 * (y1 - y0);
    ctx.globalAlpha = A * Math.pow(1 - i / N, 1.6);
    ctx.save();
    ctx.translate(0, 2 * yB); ctx.scale(1, -1);
    ctx.drawImage(src, 0, v0 * sh, sw, Math.max(0.5, (v1 - v0) * sh), x0, ds0, x1 - x0, ds1 - ds0);
    ctx.restore();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ props

function stage(ctx, L) {
  const { P, RW, u, m } = L, X1 = -RW + L.stW, Zf = ZB - L.stD, H = L.stH;
  const tq = [P(-RW, H, ZB), P(X1, H, ZB), P(X1, H, Zf), P(-RW, H, Zf)];
  quad(ctx, tq, '#2e1e14');
  ctx.save(); poly(ctx, tq); ctx.clip();
  ctx.strokeStyle = rgba('#000000', 0.35); ctx.lineWidth = Math.max(0.6, u * 0.7);
  ctx.beginPath(); for (let Z = ZB; Z > Zf; Z -= 0.12) { ctx.moveTo(...P(-RW, H, Z)); ctx.lineTo(...P(X1, H, Z)); } ctx.stroke();
  const [rx, ry] = P(-RW + L.stW * 0.45, H, ZB - L.stD * 0.5), k = ZB / (ZB - L.stD * 0.5);
  ctx.fillStyle = '#5a1a1a'; ctx.beginPath(); ctx.ellipse(rx, ry, m * k * 0.9, m * k * 0.11, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#d8a040', 0.6); ctx.lineWidth = Math.max(0.8, u); ctx.beginPath(); ctx.ellipse(rx, ry, m * k * 0.8, m * k * 0.095, 0, 0, TAU); ctx.stroke();
  ctx.restore();
  quad(ctx, [P(X1, 0, ZB), P(X1, H, ZB), P(X1, H, Zf), P(X1, 0, Zf)], '#1e140e');
  const ff = [P(-RW, 0, Zf), P(X1, 0, Zf), P(X1, H, Zf), P(-RW, H, Zf)];
  quad(ctx, ff, '#24180f');
  ctx.save(); poly(ctx, ff); ctx.clip();
  ctx.strokeStyle = rgba('#000000', 0.4); ctx.lineWidth = Math.max(0.6, u * 0.8);
  ctx.beginPath(); for (let X = -RW; X < X1; X += 0.08) { ctx.moveTo(...P(X, 0, Zf)); ctx.lineTo(...P(X, H, Zf)); } ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#c8a050'; ctx.lineWidth = Math.max(1, u * 1.6);
  ctx.beginPath(); ctx.moveTo(...P(-RW, H, Zf)); ctx.lineTo(...P(X1, H, Zf)); ctx.lineTo(...P(X1, H, ZB)); ctx.stroke();
}

/** Grand piano, keyboard to the left, lid raised toward the viewer. (x, y) = floor centre, s = px per metre. */
function piano(ctx, x, y, s) {
  const YAW = -0.42;
  const pj = proj(x, y, s, YAW, 0.32);
  const LEN = 1.85, WID = 1.45, Y0 = 0.62, Y1 = 0.98;
  const ox = -LEN * 0.45, oz = -WID * 0.5;
  const ol = [];
  const add = (px, pz) => ol.push([ox + px, oz + pz]);
  add(0, 0); add(LEN * 0.92, 0);
  for (let i = 1; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI * 0.9; add(LEN * 0.92 + Math.cos(a) * 0.16, 0.16 + Math.sin(a) * 0.16); }
  for (let i = 1; i <= 10; i++) { const t = i / 10; add(lerp(LEN * 0.98, 0.5, t), lerp(0.34, WID, Math.pow(t, 1.5))); }
  add(0, WID);
  const P3 = (p, yy) => pj(p[0], yy, p[1]);
  ctx.save();
  contactShadow(ctx, x + s * 0.1, y + s * 0.05, s * 1.0, s * 0.22, 0.45);
  const leg = (lx, lz) => {
    const [ax, ay] = pj(ox + lx, Y0, oz + lz), [bx, by] = pj(ox + lx, 0.04, oz + lz);
    const lw = s * 0.07;
    ctx.fillStyle = '#0c0c10'; ctx.beginPath(); ctx.moveTo(ax - lw / 2, ay); ctx.lineTo(ax + lw / 2, ay); ctx.lineTo(bx + lw * 0.3, by); ctx.lineTo(bx - lw * 0.3, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.18); ctx.fillRect(ax - lw * 0.3, ay, lw * 0.15, by - ay);
    ctx.fillStyle = '#c8a050'; ctx.beginPath(); ctx.ellipse(bx, by, lw * 0.45, lw * 0.2, 0, 0, TAU); ctx.fill();
  };
  leg(0.18, 0.12); leg(LEN * 0.82, 0.2);
  // lid, hinged along the far straight side
  const al = 0.72;
  const lidPts = ol.map(([px, pz]) => { const dz = pz - oz; return pj(px, Y1 + dz * Math.sin(al), oz + dz * Math.cos(al)); });
  poly(ctx, lidPts);
  const far = lidPts[lidPts.length - 4];
  const lg = ctx.createLinearGradient(lidPts[0][0], lidPts[0][1], far[0] + 0.01, far[1]);
  lg.addColorStop(0, '#22222a'); lg.addColorStop(0.5, '#0e0e14'); lg.addColorStop(1, '#2a2a34');
  ctx.fillStyle = lg; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#c89a50', 0.16); ctx.lineWidth = s * 0.012;
  ctx.beginPath();
  for (let i = 1; i < 14; i++) {
    const t = i / 14, dz = t * WID * 0.8;
    ctx.moveTo(...pj(ox + LEN * 0.1, Y1 + dz * Math.sin(al), oz + dz * Math.cos(al)));
    ctx.lineTo(...pj(ox + LEN * (0.85 - t * 0.4), Y1 + dz * Math.sin(al), oz + dz * Math.cos(al)));
  }
  ctx.stroke();
  const sg = ctx.createLinearGradient(lidPts[0][0], 0, lidPts[1][0] + 0.01, 0);
  sg.addColorStop(0.2, rgba('#ffffff', 0)); sg.addColorStop(0.35, rgba('#ffffff', 0.14)); sg.addColorStop(0.5, rgba('#ffffff', 0));
  ctx.fillStyle = sg; ctx.fillRect(x - s * 2, y - s * 3, s * 4, s * 3);
  ctx.restore();
  ctx.strokeStyle = rgba('#5a5a68', 0.8); ctx.lineWidth = Math.max(0.8, s * 0.008); poly(ctx, lidPts); ctx.stroke();
  // prop stick
  ctx.strokeStyle = '#0a0a0e'; ctx.lineWidth = s * 0.02;
  ctx.beginPath(); ctx.moveTo(...pj(ox + LEN * 0.55, Y1, oz + WID * 0.86)); ctx.lineTo(...pj(ox + LEN * 0.55, Y1 + WID * 0.72 * Math.sin(al), oz + WID * 0.72 * Math.cos(al))); ctx.stroke();
  // case silhouette, interior, near walls
  const bot = ol.map((p) => P3(p, Y0)), top = ol.map((p) => P3(p, Y1));
  poly(ctx, bot.concat(top.slice().reverse())); ctx.fillStyle = '#08080c'; ctx.fill();
  poly(ctx, top); ctx.fillStyle = '#121218'; ctx.fill();
  const inner = ol.map(([px, pz]) => [lerp(px, ox + LEN * 0.45, 0.07), lerp(pz, oz + WID * 0.5, 0.08)]).map((p) => P3(p, Y1 - 0.06));
  poly(ctx, inner);
  const gg = ctx.createLinearGradient(inner[0][0], inner[0][1], inner[8][0] + 0.01, inner[8][1]);
  gg.addColorStop(0, '#d8a84a'); gg.addColorStop(0.5, '#b8862e'); gg.addColorStop(1, '#8a5e1a');
  ctx.fillStyle = gg; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba('#fff0c8', 0.55); ctx.lineWidth = Math.max(0.4, s * 0.0025);
  ctx.beginPath();
  for (let i = 0; i < 26; i++) { const zz = oz + 0.12 + (i / 26) * (WID - 0.3); ctx.moveTo(...pj(ox + 0.32, Y1 - 0.05, zz)); ctx.lineTo(...pj(ox + LEN * (0.95 - (i / 26) * 0.5), Y1 - 0.05, zz)); }
  ctx.stroke();
  ctx.fillStyle = rgba('#3a2410', 0.7);
  for (let i = 0; i < 5; i++) { const [hx, hy] = pj(ox + 0.7 + i * 0.18, Y1 - 0.05, oz + WID * 0.55); ctx.beginPath(); ctx.ellipse(hx, hy, s * 0.04, s * 0.015, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#1a1410';
  { const [dx, dy] = pj(ox + 0.28, Y1 - 0.04, oz + 0.1), [ex, ey] = pj(ox + 0.28, Y1 - 0.04, oz + WID - 0.1);
    ctx.beginPath(); ctx.moveTo(dx, dy - s * 0.015); ctx.lineTo(ex, ey - s * 0.015); ctx.lineTo(ex, ey + s * 0.02); ctx.lineTo(dx, dy + s * 0.02); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  for (let i = 0; i < ol.length; i++) {
    const a = ol[i], b = ol[(i + 1) % ol.length];
    const nx = b[1] - a[1], nz = -(b[0] - a[0]);
    if (!pj.vis(nx, nz)) continue;
    const facing = (nx * Math.sin(YAW) + nz * Math.cos(YAW)) / (Math.hypot(nx, nz) || 1);
    ctx.fillStyle = mix('#050508', '#2a2a36', clamp(facing * 0.8));
    poly(ctx, [P3(a, Y0), P3(b, Y0), P3(b, Y1), P3(a, Y1)]); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.strokeStyle = rgba('#8a8aa0', 0.7); ctx.lineWidth = Math.max(0.8, s * 0.006);
  ctx.beginPath(); top.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.3); ctx.lineWidth = Math.max(0.8, s * 0.01);
  ctx.beginPath(); for (let i = 11; i < ol.length - 1; i++) { const p = P3(ol[i], lerp(Y0, Y1, 0.55)); i === 11 ? ctx.moveTo(...p) : ctx.lineTo(...p); } ctx.stroke();
  // keyboard
  const kz0 = oz + 0.08, kz1 = oz + WID - 0.08, kx0 = ox - 0.14, kx1 = ox + 0.02, ky = 0.73;
  box(ctx, pj, [kx0 - 0.02, kx1, ky - 0.1, ky - 0.02, kz0 - 0.05, kz1 + 0.05], '#121216', { bulge: 0, top: 0.1 });
  quad(ctx, [pj(kx0, ky, kz0), pj(kx1, ky, kz0), pj(kx1, ky, kz1), pj(kx0, ky, kz1)], '#f4f0e6');
  ctx.strokeStyle = rgba('#8a8478', 0.8); ctx.lineWidth = Math.max(0.3, s * 0.0015);
  ctx.beginPath();
  const NK = 36;
  for (let i = 1; i < NK; i++) { const zz = lerp(kz0, kz1, i / NK); ctx.moveTo(...pj(kx0, ky, zz)); ctx.lineTo(...pj(kx1, ky, zz)); }
  ctx.stroke();
  ctx.fillStyle = '#101014';
  for (let i = 0; i < NK; i++) {
    const n = i % 7; if (n === 2 || n === 6) continue;
    const zz = lerp(kz0, kz1, (i + 0.72) / NK), dz = ((kz1 - kz0) / NK) * 0.55;
    poly(ctx, [pj(kx1, ky + 0.012, zz), pj(kx0 + 0.07, ky + 0.012, zz), pj(kx0 + 0.07, ky + 0.012, zz + dz), pj(kx1, ky + 0.012, zz + dz)]); ctx.fill();
  }
  box(ctx, pj, [kx0 - 0.03, kx1 + 0.02, ky - 0.12, ky + 0.035, kz1, kz1 + 0.06], '#141418', { bulge: 0, top: 0.2 });
  // music desk + sheet
  quad(ctx, [pj(ox + 0.1, Y1, oz + 0.25), pj(ox + 0.1, Y1, oz + WID - 0.25), pj(ox + 0.18, Y1 + 0.3, oz + WID - 0.25), pj(ox + 0.18, Y1 + 0.3, oz + 0.25)], '#16161c');
  quad(ctx, [pj(ox + 0.11, Y1 + 0.05, oz + 0.45), pj(ox + 0.11, Y1 + 0.05, oz + 0.95), pj(ox + 0.17, Y1 + 0.28, oz + 0.95), pj(ox + 0.17, Y1 + 0.28, oz + 0.45)], '#efe6d0');
  ctx.strokeStyle = rgba('#3a3020', 0.5); ctx.lineWidth = Math.max(0.3, s * 0.0015);
  ctx.beginPath(); for (let i = 1; i < 6; i++) { const t = i / 6; ctx.moveTo(...pj(ox + lerp(0.11, 0.17, t), Y1 + lerp(0.05, 0.28, t), oz + 0.48)); ctx.lineTo(...pj(ox + lerp(0.11, 0.17, t), Y1 + lerp(0.05, 0.28, t), oz + 0.92)); } ctx.stroke();
  leg(0.12, WID - 0.14);
  // pedal lyre
  const [lx, ly] = pj(ox + 0.1, Y0, oz + WID * 0.55), [px2, py2] = pj(ox + 0.1, 0.05, oz + WID * 0.55);
  ctx.strokeStyle = '#0c0c10'; ctx.lineWidth = s * 0.03;
  ctx.beginPath(); ctx.moveTo(lx - s * 0.04, ly); ctx.quadraticCurveTo(px2 - s * 0.08, (ly + py2) / 2, px2 - s * 0.02, py2); ctx.moveTo(lx + s * 0.04, ly); ctx.quadraticCurveTo(px2 + s * 0.08, (ly + py2) / 2, px2 + s * 0.02, py2); ctx.stroke();
  ctx.fillStyle = '#d8b050'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(px2 + i * s * 0.035, py2 - s * 0.01, s * 0.014, s * 0.007, 0, 0, TAU); ctx.fill(); }
  // bench
  for (const [bx2, bz] of [[-0.72, 0.4], [-0.43, 0.4]]) { const [a1, b1] = pj(ox + bx2, 0.42, oz + bz), [, b2] = pj(ox + bx2, 0, oz + bz); ctx.fillStyle = '#0c0c10'; ctx.fillRect(a1 - s * 0.012, b1, s * 0.024, b2 - b1); }
  box(ctx, pj, [ox - 0.75, ox - 0.4, 0.42, 0.5, oz + 0.35, oz + 1.05], '#141418', { bulge: 0.02, top: 0.2 });
  for (const [bx2, bz] of [[-0.72, 1.0], [-0.43, 1.0]]) { const [a1, b1] = pj(ox + bx2, 0.42, oz + bz), [, b2] = pj(ox + bx2, 0, oz + bz); ctx.fillStyle = '#0c0c10'; ctx.fillRect(a1 - s * 0.012, b1, s * 0.024, b2 - b1); }
  ctx.restore();
}

/** Upright double bass leaning slightly. (x,y) = floor, s px/m. */
function bass(ctx, x, y, s) {
  ctx.save();
  contactShadow(ctx, x, y, s * 0.35, s * 0.06, 0.4);
  ctx.translate(x, y); ctx.rotate(-0.12); ctx.scale(s, s);
  ctx.strokeStyle = '#8a8a8a'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -0.12); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -0.12);
  ctx.bezierCurveTo(0.36, -0.12, 0.38, -0.5, 0.25, -0.62);
  ctx.bezierCurveTo(0.2, -0.68, 0.2, -0.74, 0.24, -0.8);
  ctx.bezierCurveTo(0.32, -0.94, 0.24, -1.16, 0.06, -1.18);
  ctx.lineTo(-0.06, -1.18);
  ctx.bezierCurveTo(-0.24, -1.16, -0.32, -0.94, -0.24, -0.8);
  ctx.bezierCurveTo(-0.2, -0.74, -0.2, -0.68, -0.25, -0.62);
  ctx.bezierCurveTo(-0.38, -0.5, -0.36, -0.12, 0, -0.12);
  const g = ctx.createRadialGradient(-0.08, -0.55, 0.05, 0, -0.6, 0.6);
  g.addColorStop(0, '#e0882e'); g.addColorStop(0.6, '#9a4a18'); g.addColorStop(1, '#4a1e08');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#2a1006'; ctx.lineWidth = 0.012; ctx.stroke();
  ctx.strokeStyle = '#1a0804'; ctx.lineWidth = 0.014;
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 0.1, -0.8); ctx.bezierCurveTo(sx * 0.16, -0.7, sx * 0.06, -0.62, sx * 0.12, -0.5); ctx.stroke(); }
  ctx.fillStyle = '#d8b880'; ctx.fillRect(-0.08, -0.66, 0.16, 0.025);
  ctx.fillStyle = '#121010';
  ctx.beginPath(); ctx.moveTo(-0.05, -0.2); ctx.lineTo(0.05, -0.2); ctx.lineTo(0.035, -0.45); ctx.lineTo(-0.035, -0.45); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-0.035, -0.72); ctx.lineTo(0.035, -0.72); ctx.lineTo(0.025, -1.6); ctx.lineTo(-0.025, -1.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a2a0e'; ctx.fillRect(-0.03, -1.82, 0.06, 0.24);
  ctx.beginPath(); ctx.arc(0, -1.86, 0.05, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#2a1006'; ctx.lineWidth = 0.01; ctx.beginPath(); ctx.arc(0, -1.86, 0.025, 0, TAU * 0.8); ctx.stroke();
  ctx.strokeStyle = '#e8e0c8'; ctx.lineWidth = 0.004;
  ctx.beginPath(); for (let i = 0; i < 4; i++) { const dx = -0.022 + i * 0.015; ctx.moveTo(dx, -0.45); ctx.lineTo(dx * 0.7, -1.6); } ctx.stroke();
  ctx.fillStyle = '#c8a060'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(i < 2 ? -0.05 : 0.05, -1.66 - (i % 2) * 0.08, 0.014, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = rgba('#ffd8a0', 0.45); ctx.lineWidth = 0.018;
  ctx.beginPath(); ctx.moveTo(-0.27, -0.3); ctx.quadraticCurveTo(-0.32, -0.5, -0.24, -0.6); ctx.moveTo(-0.22, -0.85); ctx.quadraticCurveTo(-0.24, -1.0, -0.12, -1.1); ctx.stroke();
  ctx.restore();
}

function micStand(ctx, x, y, s) {
  ctx.save();
  contactShadow(ctx, x, y, s * 0.2, s * 0.04, 0.35);
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#111111'; ctx.beginPath(); ctx.ellipse(0, -0.01, 0.15, 0.035, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = 0.022; ctx.beginPath(); ctx.moveTo(0, -0.02); ctx.lineTo(0, -1.38); ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.lineWidth = 0.006; ctx.beginPath(); ctx.moveTo(-0.006, -0.05); ctx.lineTo(-0.006, -1.36); ctx.stroke();
  ctx.fillStyle = '#3a3a40'; ctx.fillRect(-0.025, -1.46, 0.05, 0.1);
  const g = ctx.createLinearGradient(-0.06, 0, 0.06, 0);
  g.addColorStop(0, '#6a6a72'); g.addColorStop(0.35, '#f0f0f4'); g.addColorStop(1, '#4a4a52');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -1.53, 0.055, 0.085, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#202024', 0.6); ctx.lineWidth = 0.005;
  ctx.beginPath(); for (let i = -3; i <= 3; i++) { ctx.moveTo(-0.05, -1.53 + i * 0.018); ctx.lineTo(0.05, -1.53 + i * 0.018); } ctx.stroke();
  ctx.restore();
}

/** Leather club chair, 3/4 view. */
function chair(ctx, x, y, s, yaw) {
  const pj = proj(x, y, s, yaw, 0.3);
  const LE = '#8a4222';
  contactShadow(ctx, x, y + s * 0.02, s * 0.55, s * 0.14, 0.5);
  ctx.fillStyle = '#2a1a10';
  for (const [fx, fz] of [[-0.36, 0.36], [0.36, 0.36], [0.36, -0.36], [-0.36, -0.36]]) { const [a, b] = pj(fx, 0.1, fz), [, c] = pj(fx, 0, fz); ctx.fillRect(a - s * 0.02, b, s * 0.04, c - b); }
  const parts = [
    { b: [-0.42, 0.42, 0.08, 0.84, -0.42, -0.2], back: true },
    { b: [-0.42, -0.26, 0.08, 0.6, -0.4, 0.4] },
    { b: [0.26, 0.42, 0.08, 0.6, -0.4, 0.4] },
    { b: [-0.26, 0.26, 0.08, 0.3, -0.2, 0.4] },
    { b: [-0.27, 0.27, 0.3, 0.44, -0.22, 0.42], seat: true },
  ];
  parts.forEach((p) => { const [x0, x1, , , z0, z1] = p.b; p.depth = pj.depth((x0 + x1) / 2, (z0 + z1) / 2) + (p.seat ? 0.05 : 0); });
  parts.sort((a, b) => a.depth - b.depth);
  for (const p of parts) {
    box(ctx, pj, p.b, LE, { bulge: 0.12, top: 0.22 });
    if (p.back) {
      ctx.fillStyle = rgba('#2a0e04', 0.6);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const [bx, by] = pj(-0.3 + i * 0.2, 0.5 + j * 0.16, -0.2); ctx.beginPath(); ctx.arc(bx, by, s * 0.012, 0, TAU); ctx.fill(); }
    }
  }
  ctx.fillStyle = '#d8b060';
  const side = pj.vis(1, 0) ? 0.42 : -0.42;
  for (let i = 0; i <= 10; i++) { const [nx, ny] = pj(side, 0.53, lerp(-0.38, 0.38, i / 10)); ctx.beginPath(); ctx.arc(nx, ny, s * 0.007, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = rgba('#ffd8b0', 0.4); ctx.lineWidth = s * 0.012; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(...pj(-side, 0.6, -0.3)); ctx.lineTo(...pj(-side, 0.6, 0.3)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(...pj(-0.2, 0.44, 0.38)); ctx.lineTo(...pj(0.2, 0.44, 0.38)); ctx.stroke();
}

function glassWhisky(ctx, x, y, s) {
  const w = s * 0.06, hh = s * 0.075;
  ctx.fillStyle = rgba('#c87a2a', 0.85); ctx.fillRect(x - w / 2, y - hh * 0.55, w, hh * 0.55);
  ctx.fillStyle = rgba('#e8f4ff', 0.75); ctx.beginPath(); ctx.arc(x, y - hh * 0.55, w * 0.32, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#e8f0ff', 0.8); ctx.lineWidth = Math.max(0.6, s * 0.004);
  ctx.strokeRect(x - w / 2, y - hh, w, hh);
  ctx.fillStyle = rgba('#ffffff', 0.5); ctx.fillRect(x - w * 0.42, y - hh * 0.95, w * 0.12, hh * 0.85);
}
function glassCoupe(ctx, x, y, s) {
  const w = s * 0.11;
  ctx.strokeStyle = rgba('#e8f0ff', 0.85); ctx.lineWidth = Math.max(0.6, s * 0.004);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 0.09); ctx.moveTo(x - w * 0.3, y); ctx.lineTo(x + w * 0.3, y); ctx.stroke();
  ctx.fillStyle = rgba('#e0304a', 0.85);
  ctx.beginPath(); ctx.moveTo(x - w / 2, y - s * 0.14); ctx.quadraticCurveTo(x, y - s * 0.07, x + w / 2, y - s * 0.14); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.14, w / 2, w * 0.12, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#a01020'; ctx.beginPath(); ctx.arc(x + w * 0.2, y - s * 0.15, s * 0.012, 0, TAU); ctx.fill();
}
function candleGlass(ctx, x, y, s) {
  ctx.fillStyle = rgba('#d8902a', 0.75);
  ctx.beginPath(); ctx.moveTo(x - s * 0.03, y); ctx.lineTo(x - s * 0.035, y - s * 0.075); ctx.lineTo(x + s * 0.035, y - s * 0.075); ctx.lineTo(x + s * 0.03, y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba('#ffe0a0', 0.6); ctx.lineWidth = Math.max(0.5, s * 0.003); ctx.stroke();
}

function loungeTable(ctx, x, y, s) {
  contactShadow(ctx, x, y + s * 0.01, s * 0.38, s * 0.09, 0.5);
  ctx.fillStyle = '#121216'; ctx.fillRect(x - s * 0.04, y - s * 0.44, s * 0.08, s * 0.42);
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.02, s * 0.2, s * 0.05, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#0e0e12'; ctx.beginPath(); ctx.ellipse(x, y - s * 0.42, s * 0.34, s * 0.09, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a1a22'; ctx.beginPath(); ctx.ellipse(x, y - s * 0.44, s * 0.34, s * 0.09, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c8a050'; ctx.lineWidth = Math.max(1, s * 0.008); ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.25); ctx.lineWidth = s * 0.01; ctx.beginPath(); ctx.ellipse(x - s * 0.05, y - s * 0.45, s * 0.22, s * 0.045, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
  candleGlass(ctx, x - s * 0.08, y - s * 0.44, s);
  glassWhisky(ctx, x + s * 0.12, y - s * 0.43, s);
}

function barCounter(ctx, L, r) {
  const { P, RW, u, m } = L, Xf = L.Xf, Z0 = L.Zb0, H = 1.05;
  const ff = [P(Xf, 0, Z0), P(Xf, H - 0.06, Z0), P(Xf, H - 0.06, ZN), P(Xf, 0, ZN)];
  const g = ctx.createLinearGradient(ff[0][0], 0, Math.max(ff[0][0] + 1, L.w), 0);
  g.addColorStop(0, '#3a2416'); g.addColorStop(1, '#22140c');
  quad(ctx, ff, g);
  ctx.save(); poly(ctx, ff); ctx.clip();
  for (let Z = Z0; Z > 1.2; Z -= 0.055) {
    const [xa, ya] = P(Xf, H, Z), [, yb] = P(Xf, 0, Z);
    if (xa > L.w) break;
    const wd = Math.max(1, 0.02 * m * ZB / Z);
    ctx.fillStyle = rgba('#000000', 0.35); ctx.fillRect(xa, ya, Math.max(0.6, wd * 0.3), yb - ya);
    ctx.fillStyle = rgba('#c8905a', 0.12); ctx.fillRect(xa + wd * 0.5, ya, wd * 0.4, yb - ya);
  }
  quad(ctx, [P(Xf, 0, Z0), P(Xf, 0.1, Z0), P(Xf, 0.1, ZN), P(Xf, 0, ZN)], rgba('#000000', 0.5));
  ctx.restore();
  // brass foot rail
  const rail = (Z) => P(Xf - 0.14, 0.2, Z);
  ctx.lineCap = 'round';
  for (const [lw, c] of [[0.035, '#7a5a1e'], [0.024, '#c8a050'], [0.008, '#fff0c0']]) {
    ctx.strokeStyle = c;
    for (let Z = Z0 - 0.1; Z > 1.4; Z -= 0.5) {
      const a = rail(Z), b = rail(Math.max(1.4, Z - 0.5));
      ctx.lineWidth = Math.max(0.8, lw * m * ZB / Z);
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      if (a[0] > L.w) break;
    }
  }
  for (let Z = Z0 - 0.2; Z > 1.6; Z -= 1.1) { const a = rail(Z), b = P(Xf, 0.24, Z); ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = Math.max(1, 0.02 * m * ZB / Z); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
  // hinoki slab top
  const top = [P(Xf - 0.08, H, Z0), P(RW, H, Z0), P(RW, H, ZN), P(Xf - 0.08, H, ZN)];
  const tg = ctx.createLinearGradient(0, top[0][1], 0, Math.max(top[0][1] + 1, Math.min(L.h, top[3][1])));
  tg.addColorStop(0, '#d8ac72'); tg.addColorStop(1, '#a8743e');
  quad(ctx, top, tg);
  ctx.save(); poly(ctx, top); ctx.clip();
  ctx.strokeStyle = rgba('#7a4a1e', 0.25); ctx.lineWidth = Math.max(0.6, u * 0.8);
  ctx.beginPath(); for (let i = 0; i < 9; i++) { const X = lerp(Xf - 0.06, RW, (i + r() * 0.5) / 9); ctx.moveTo(...P(X, H, Z0)); ctx.lineTo(...P(X + (r() - 0.5) * 0.05, H, ZN)); } ctx.stroke();
  ctx.restore();
  quad(ctx, [P(Xf - 0.08, H, Z0), P(Xf - 0.08, H, ZN), P(Xf - 0.08, H - 0.07, ZN), P(Xf - 0.08, H - 0.07, Z0)], '#8a5a2a');
  ctx.strokeStyle = rgba('#fff0d0', 0.5); ctx.lineWidth = Math.max(0.8, u);
  ctx.beginPath(); ctx.moveTo(...P(Xf - 0.08, H, Z0)); ctx.lineTo(...P(Xf - 0.08, H, ZN)); ctx.stroke();
}

function stool(ctx, x, y, s) {
  contactShadow(ctx, x, y, s * 0.2, s * 0.05, 0.45);
  ctx.fillStyle = '#9a7a3a'; ctx.beginPath(); ctx.ellipse(x, y - s * 0.01, s * 0.18, s * 0.04, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e0c070'; ctx.beginPath(); ctx.ellipse(x, y - s * 0.02, s * 0.17, s * 0.035, 0, Math.PI, TAU); ctx.fill();
  const g = ctx.createLinearGradient(x - s * 0.02, 0, x + s * 0.02, 0);
  g.addColorStop(0, '#8a6a2a'); g.addColorStop(0.4, '#f0d890'); g.addColorStop(1, '#6a4a1a');
  ctx.fillStyle = g; ctx.fillRect(x - s * 0.02, y - s * 0.7, s * 0.04, s * 0.69);
  ctx.strokeStyle = '#c8a050'; ctx.lineWidth = Math.max(1, s * 0.015);
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.3, s * 0.15, s * 0.035, 0, 0, TAU); ctx.stroke();
  const sy = y - s * 0.74;
  ctx.fillStyle = '#4a1410'; ctx.beginPath(); ctx.ellipse(x, sy + s * 0.04, s * 0.2, s * 0.05, 0, 0, TAU); ctx.fill();
  ctx.fillRect(x - s * 0.2, sy, s * 0.4, s * 0.04);
  const sg = ctx.createRadialGradient(x - s * 0.06, sy - s * 0.02, s * 0.02, x, sy, s * 0.22);
  sg.addColorStop(0, '#a03a2a'); sg.addColorStop(1, '#5a1a14');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(x, sy, s * 0.2, s * 0.05, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#ffd0b0', 0.35); ctx.lineWidth = Math.max(0.6, s * 0.006); ctx.beginPath(); ctx.ellipse(x, sy, s * 0.17, s * 0.04, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
}

/** Ikebana in a dark raku vessel with seasonal material. (x, y) = vessel foot, s = px per metre. */
function ikebana(ctx, x, y, s, season, r) {
  ctx.save();
  const vw = s * 0.16, vh = s * 0.2;
  contactShadow(ctx, x, y, vw * 0.7, vw * 0.12, 0.4);
  ctx.beginPath(); ctx.moveTo(x - vw * 0.35, y); ctx.quadraticCurveTo(x - vw * 0.62, y - vh * 0.55, x - vw * 0.3, y - vh); ctx.lineTo(x + vw * 0.3, y - vh); ctx.quadraticCurveTo(x + vw * 0.62, y - vh * 0.55, x + vw * 0.35, y); ctx.closePath();
  const g = ctx.createLinearGradient(x - vw * 0.6, 0, x + vw * 0.6, 0);
  g.addColorStop(0, '#3a3a3e'); g.addColorStop(0.35, '#6a6460'); g.addColorStop(1, '#16161a');
  ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = rgba('#c8b090', 0.4); ctx.beginPath(); ctx.moveTo(x - vw * 0.3, y - vh); ctx.lineTo(x + vw * 0.3, y - vh); ctx.lineTo(x + vw * 0.36, y - vh * 0.78); ctx.quadraticCurveTo(x, y - vh * 0.62, x - vw * 0.4, y - vh * 0.75); ctx.closePath(); ctx.fill();
  const ox = x, oy = y - vh;
  const S = SEASON[season];
  if (season === 'summer') {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.12 + (r() - 0.5) * 0.08, Ln = s * (0.45 + r() * 0.4);
      brush(ctx, [[ox + (i - 3) * s * 0.01, oy], [ox + Math.cos(a) * Ln * 0.5, oy + Math.sin(a) * Ln * 0.5], [ox + Math.cos(a) * Ln, oy + Math.sin(a) * Ln]], s * 0.022, i % 2 ? '#3a7a30' : '#4f9a3a', { tail: 0.05 });
    }
    for (const [dx, dy] of [[-0.06, -0.62], [0.08, -0.5], [-0.01, -0.78]]) {
      const fx = ox + dx * s, fy = oy + dy * s;
      ctx.strokeStyle = '#3a6a2a'; ctx.lineWidth = s * 0.008; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(fx, fy); ctx.stroke();
      for (let p = 0; p < 3; p++) { const a = p * 2.1 + 0.3; ctx.fillStyle = p % 2 ? '#6a3ab0' : '#8a5ad0'; ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * s * 0.025, fy + Math.sin(a) * s * 0.02, s * 0.03, s * 0.014, a, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#f0d040'; ctx.beginPath(); ctx.arc(fx, fy, s * 0.008, 0, TAU); ctx.fill();
    }
  } else {
    const lines = [[-0.25, 0.95, -0.35], [0.35, 0.62, 0.25], [-0.75, 0.42, 0.4]];
    for (const [ang, len, bend] of lines) {
      const a = -Math.PI / 2 + ang, Ln = s * len;
      const pts = [[ox, oy], [ox + Math.cos(a + bend * 0.5) * Ln * 0.4, oy + Math.sin(a + bend * 0.5) * Ln * 0.4], [ox + Math.cos(a) * Ln * 0.75, oy + Math.sin(a) * Ln * 0.75], [ox + Math.cos(a - bend * 0.4) * Ln, oy + Math.sin(a - bend * 0.4) * Ln]];
      brush(ctx, pts, s * 0.018, season === 'winter' ? '#3a2a1e' : '#4a2e1e', { tail: 0.15 });
      for (let i = 0; i < 14; i++) {
        const t = 0.25 + r() * 0.75, seg = Math.min(2, Math.floor(t * 3)), tt = t * 3 - seg;
        const px = lerp(pts[seg][0], pts[seg + 1][0], tt) + (r() - 0.5) * s * 0.06, py = lerp(pts[seg][1], pts[seg + 1][1], tt) + (r() - 0.5) * s * 0.05;
        if (season === 'spring') {
          for (let k = 0; k < 3; k++) { ctx.fillStyle = k ? S.bloom : S.bloom2; ctx.beginPath(); ctx.arc(px + (r() - 0.5) * s * 0.03, py + (r() - 0.5) * s * 0.03, s * (0.012 + r() * 0.01), 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#c83a5a'; ctx.beginPath(); ctx.arc(px, py, s * 0.004, 0, TAU); ctx.fill();
        } else if (season === 'autumn') {
          ctx.fillStyle = r() < 0.5 ? S.leaf : S.leaf2;
          ctx.save(); ctx.translate(px, py); ctx.rotate(r() * TAU);
          ctx.beginPath(); for (let q = 0; q < 10; q++) { const aa = (q / 10) * TAU, rr = s * (q % 2 ? 0.012 : 0.028); ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } ctx.closePath(); ctx.fill();
          ctx.restore();
        } else if (i % 4 === 0) {
          ctx.fillStyle = '#c81e2a'; ctx.beginPath(); ctx.arc(px, py, s * 0.024, 0, TAU); ctx.fill();
          ctx.fillStyle = '#f0d040'; ctx.beginPath(); ctx.arc(px, py, s * 0.007, 0, TAU); ctx.fill();
        } else {
          ctx.strokeStyle = '#2f5a34'; ctx.lineWidth = s * 0.004;
          ctx.beginPath(); for (let q = 0; q < 7; q++) { const aa = -Math.PI / 2 + (q - 3) * 0.3; ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(aa) * s * 0.04, py + Math.sin(aa) * s * 0.04); } ctx.stroke();
        }
      }
    }
    if (season === 'autumn') {
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + 0.4 + i * 0.12, Ln = s * (0.6 + i * 0.1); brush(ctx, [[ox, oy], [ox + Math.cos(a) * Ln * 0.6, oy + Math.sin(a) * Ln * 0.6], [ox + Math.cos(a + 0.3) * Ln, oy + Math.sin(a + 0.3) * Ln]], s * 0.012, '#d8c08a', { tail: 0.3 }); }
    }
    if (season === 'winter') { ctx.fillStyle = rgba('#ffffff', 0.8); for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(ox + (r() - 0.5) * s * 0.4, oy - r() * s * 0.6, s * 0.01, 0, TAU); ctx.fill(); } }
  }
  ctx.restore();
}

/** Washi (paper) pendant lantern, Akari style. */
function lantern(ctx, Lt, litA) {
  const { x, y, r } = Lt;
  ctx.strokeStyle = '#1a1410'; ctx.lineWidth = Math.max(0.8, r * 0.03);
  ctx.beginPath(); ctx.moveTo(x, Math.min(Lt.top, y - r * 1.3)); ctx.lineTo(x, y - r * 1.2); ctx.stroke();
  ctx.fillStyle = '#2a2018'; ctx.fillRect(x - r * 0.18, y - r * 1.26, r * 0.36, r * 0.12);
  const rx = r, ry = r * 1.15;
  const on = clamp(litA * 1.2);
  const g = ctx.createRadialGradient(x - rx * 0.2, y - ry * 0.1, rx * 0.1, x, y, rx * 1.05);
  g.addColorStop(0, mix('#f4ead8', '#fff6dc', on)); g.addColorStop(0.65, mix('#e8dcc4', '#ffd890', on)); g.addColorStop(1, mix('#b8a888', '#e89a48', on));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.clip();
  ctx.strokeStyle = rgba(on > 0.4 ? '#a8602a' : '#8a7a60', 0.45); ctx.lineWidth = Math.max(0.6, r * 0.022);
  for (let i = -7; i <= 7; i++) {
    const yy = y + (i / 7.5) * ry, ww = rx * Math.sqrt(Math.max(0, 1 - (i / 7.5) ** 2));
    ctx.beginPath(); ctx.ellipse(x, yy, Math.max(0.1, ww), Math.max(0.1, ww * 0.14), 0.04, 0, Math.PI); ctx.stroke();
  }
  ctx.strokeStyle = rgba('#8a7050', 0.25); ctx.beginPath(); ctx.moveTo(x + rx * 0.35, y - ry); ctx.quadraticCurveTo(x + rx * 0.5, y, x + rx * 0.35, y + ry); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#2a2018'; ctx.fillRect(x - r * 0.25, y + ry - r * 0.04, r * 0.5, r * 0.08);
}

// ------------------------------------------------------------------ lights (emissive, after grading)

function lights(ctx, L, mood) {
  const { P, RW, m, u, w } = L;
  const A = lit(mood), col = LAMP[mood];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const Lt of L.lanterns) {
    glowAt(ctx, Lt.x, Lt.y, Lt.r * 4.5, col, 0.28 * A + 0.04);
    glowAt(ctx, Lt.x, Lt.y, Lt.r * 1.6, '#fff0c8', 0.35 * A);
    if (!L.port) {
      lightPool(ctx, Lt.x, L.vy + HE * m * (ZB / Lt.Z), Lt.r * 3.4, Lt.r * 0.8, col, 0.16 * A);
      if (A > 0.3) { const [rx, ry] = P(Lt.X, Lt.Y, 2 * ZB - Lt.Z); glowAt(ctx, rx, ry, Lt.r * 1.6 * Lt.Z / (2 * ZB - Lt.Z), col, 0.22 * A, 0.6); }
    }
  }
  for (const Z of [6.1, 4.7, 3.3]) for (const X of [-RW * 0.62, RW * 0.62]) {
    const [dx, dy] = P(X, HC - 0.01, Z), k = ZB / Z;
    if (dx < -50 || dx > w + 50 || dy < -50) continue;
    glowAt(ctx, dx, dy, 0.25 * m * k, '#fff0d0', 0.5 * A + 0.1, 0.8);
  }
  const [bx0, by0] = P(RW, 2.1, ZB - 0.3);
  glowAt(ctx, Math.min(w, bx0 + u * 60), by0, u * 260, '#ffb860', 0.28 * (0.5 + A * 0.5));
  for (const g of L.cglass) if (g.kind === 'candle') glowAt(ctx, g.x, g.y - g.s * 0.06, g.s * 0.22, '#ffb050', 0.3 * A + 0.08);
  glowAt(ctx, L.tcandle.x - L.tcandle.s * 0.08, L.tcandle.y - L.tcandle.s * 0.06, L.tcandle.s * 0.3, '#ffb050', 0.3 * A + 0.08);
  glowAt(ctx, L.ike.x, L.ike.y - L.ike.s * 0.45, L.ike.s * 0.5, '#fff0d0', 0.12 * A + 0.04);
  ctx.restore();
}
function shellLights(ctx, L, mood) {
  const { P, RW, u } = L;
  const A = lit(mood), col = LAMP[mood];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const { x0, x1, y0, y1 } = L.win;
  const cg = ctx.createLinearGradient(0, y0 - u * 2, 0, y0 + u * 30);
  cg.addColorStop(0, rgba(col, 0.5 * A + 0.08)); cg.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = cg; ctx.fillRect(x0, y0 - u * 2, x1 - x0, u * 32);
  const sg = ctx.createLinearGradient(0, y1, 0, y1 - u * 40);
  sg.addColorStop(0, rgba(col, 0.3 * A)); sg.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = sg; ctx.fillRect(x0, y1 - u * 40, x1 - x0, u * 40);
  ctx.strokeStyle = rgba('#ffc070', 0.55 * (0.4 + A * 0.6)); ctx.lineWidth = Math.max(1, u * 1.4);
  ctx.beginPath(); ctx.moveTo(...P(L.Xf - 0.07, 0.98, L.Zb0)); ctx.lineTo(...P(L.Xf - 0.07, 0.98, 1.2)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(...P(L.Xf - 0.02, 0.02, L.Zb0)); ctx.lineTo(...P(L.Xf - 0.02, 0.02, 1.2));
  ctx.lineWidth = Math.max(2, u * 10); ctx.strokeStyle = rgba('#ffb060', 0.12 * (0.4 + A * 0.6)); ctx.stroke();
  // stage spotlight cone + pool, stage edge LED
  if (L.port) { ctx.restore(); return; }
  const sp = spot(L);
  const cone = ctx.createLinearGradient(sp.sx, sp.sy, sp.px, sp.py + 0.01);
  cone.addColorStop(0, rgba('#fff0d0', 0.16 * A + 0.03)); cone.addColorStop(1, rgba('#ffd8a0', 0.05 * A + 0.01));
  ctx.fillStyle = cone;
  ctx.beginPath(); ctx.moveTo(sp.sx - u * 6, sp.sy); ctx.lineTo(sp.sx + u * 6, sp.sy); ctx.lineTo(sp.px + sp.rr, sp.py); ctx.lineTo(sp.px - sp.rr, sp.py); ctx.closePath(); ctx.fill();
  lightPool(ctx, sp.px, sp.py, sp.rr, sp.rr * 0.16, '#ffe0b0', 0.3 * A + 0.05);
  ctx.strokeStyle = rgba('#ffb060', 0.5 * A); ctx.lineWidth = Math.max(1, u * 1.2);
  ctx.beginPath(); ctx.moveTo(...P(-RW, L.stH - 0.03, ZB - L.stD)); ctx.lineTo(...P(-RW + L.stW, L.stH - 0.03, ZB - L.stD)); ctx.stroke();
  ctx.restore();
}
function spot(L) {
  const Xs = -L.RW + L.stW * 0.45, Zs = ZB - L.stD * 0.5;
  const [sx, sy] = L.P(Xs + 0.3, HC, Zs + 0.6), [px, py] = L.P(Xs, L.stH, Zs);
  return { sx, sy, px, py, rr: 0.9 * L.m * ZB / Zs };
}

// ------------------------------------------------------------------ assembly

let LAST = null;
function build(w, h, seed) {
  const L = layout(w, h);
  L.seed = seed;
  L.M = cityModel(L, seed);
  // things standing in front of the window, as non-overlapping convex hulls,
  // so the animated view / weather can be clipped with one even-odd path
  const { P, RW } = L;
  const left = pianoPts(L.piano.x, L.piano.y, L.piano.s);
  { const c = proj(L.chair.x, L.chair.y, L.chair.s, L.port ? -0.55 : 0.6, 0.3);
    for (const X of [-0.44, 0.44]) for (const Y of [0, 0.86]) for (const Z of [-0.44, 0.44]) left.push(c(X, Y, Z)); }
  { const t = L.table; left.push([t.x - t.s * 0.36, t.y - t.s * 0.56], [t.x + t.s * 0.36, t.y - t.s * 0.56], [t.x - t.s * 0.36, t.y], [t.x + t.s * 0.36, t.y]); }
  if (!L.port) {
    const b = L.bass, q = L.mic;
    left.push([b.x - b.s * 0.4, b.y], [b.x + b.s * 0.4, b.y], [b.x - b.s * 0.38, b.y - b.s * 1.96], [b.x - b.s * 0.12, b.y - b.s * 1.96]);
    left.push([q.x - q.s * 0.07, q.y - q.s * 1.64], [q.x + q.s * 0.07, q.y - q.s * 1.64], [q.x - q.s * 0.16, q.y], [q.x + q.s * 0.16, q.y]);
  }
  const right = [];
  { const a2 = P(L.Xf - 0.1, 1.07, L.Zb0), b2 = P(RW, 1.07, L.Zb0); right.push(a2, b2, [L.w + 10, b2[1]], [L.w + 10, L.h + 10], [a2[0], L.h + 10]); }
  for (const st of L.stools) right.push([st.x - st.s * 0.22, st.y - st.s * 0.8], [st.x + st.s * 0.22, st.y - st.s * 0.8], [st.x - st.s * 0.22, st.y]);
  const ik = L.ike;
  L.occ = [hull(left), hull(right), [[ik.x - ik.s * 0.55, ik.y - ik.s * 1.05], [ik.x + ik.s * 0.55, ik.y - ik.s * 1.05], [ik.x + ik.s * 0.55, ik.y - ik.s * 0.02], [ik.x - ik.s * 0.55, ik.y - ik.s * 0.02]]];
  L.occE = L.lanterns.map((Lt) => [Lt.x, Lt.y, Lt.r * 1.03, Lt.r * 1.2]);
  return L;
}
function anchors(w, h, seed) {
  if (LAST && LAST.w === w && LAST.h === h && LAST.seed === seed) return LAST;
  LAST = build(w, h, seed);
  return LAST;
}
/** Clip to the window glass minus everything standing in front of it. */
function clipWindow(ctx, L) {
  const { x0, x1, y0, y1 } = L.win, top = Math.max(0, y0);
  ctx.beginPath(); ctx.rect(x0, top, x1 - x0, y1 - top);
  for (const pts of L.occ) { pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
  for (const [x, y, rx, ry] of L.occE) { ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); }
  ctx.clip('evenodd');
}
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
/** Key silhouette points of the piano (same geometry as piano()). */
function pianoPts(x, y, s) {
  const pj = proj(x, y, s, -0.42, 0.32);
  const LEN = 1.85, WID = 1.45, Y1 = 0.98, al = 0.72, ox = -LEN * 0.45, oz = -WID * 0.5;
  const out = [];
  for (const [px, pz] of [[0, 0], [LEN, 0], [LEN, 0.4], [0.5, WID], [0, WID]]) {
    out.push(pj(ox + px, 0, oz + pz), pj(ox + px, Y1, oz + pz), pj(ox + px, Y1 + pz * Math.sin(al), oz + pz * Math.cos(al)));
  }
  out.push(pj(ox - 0.78, 0, oz + 0.3), pj(ox - 0.78, 0.5, oz + 1.1), pj(ox - 0.78, 0, oz + 1.1), pj(ox - 0.16, 0.75, oz + WID));
  return out;
}

export default {
  id: 'lounge',
  name: { en: 'Tokyo Sky Lounge', sv: 'Skybar i Tokyo' },
  palette: { bg: '#141a2c', accent: '#e94b3c', ink: '#fff6e6', panel: '#f6efe0' },
  musicStyle: 'lounge',

  drawBack(ctx, w, h, o = {}) {
    const mood = o.mood || 'day', season = SEASON[o.season] ? o.season : 'spring', seed = o.seed || 1;
    const L = anchors(w, h, seed), M = L.M;
    ctx.save();
    ctx.fillStyle = '#120c08'; ctx.fillRect(0, 0, w, h);
    city(ctx, L, M, mood, season, seed);
    // low-res copy of the view for the blurred floor reflection
    const d = ctx.getTransform().a || 1;
    const { x0, x1, y0, y1 } = L.win;
    const sx0 = Math.max(0, Math.floor(x0 * d)), sy0 = Math.max(0, Math.floor(y0 * d));
    const sw = Math.max(1, Math.min(ctx.canvas.width, Math.ceil(x1 * d)) - sx0), sh = Math.max(1, Math.min(ctx.canvas.height, Math.ceil(y1 * d)) - sy0);
    const small = makeCanvas(Math.max(1, Math.round(sw / 6)), Math.max(1, Math.round(sh / 6)));
    small.getContext('2d').drawImage(ctx.canvas, sx0, sy0, sw, sh, 0, 0, small.width, small.height);
    const r = rng(seed * 17 + 3);
    gradedLayer(ctx, w, h, ROOM_GRADE[mood], (c) => {
      ceiling(c, L, r);
      leftWall(c, L, r, season);
      backBar(c, L, r);
      windowWall(c, L, r, mood);
      floor(c, L, r);
    });
    gradedLayer(ctx, w, h, ROOM_GRADE[mood], (c) => { if (!L.port) stage(c, L); });
    floorReflection(ctx, L, small, { x0: sx0 / d, x1: (sx0 + sw) / d, y0: sy0 / d, y1: (sy0 + sh) / d }, mood);
    shellLights(ctx, L, mood);
    gradedLayer(ctx, w, h, ROOM_GRADE[mood], (c) => {
      const rr = rng(seed * 23 + 9);
      if (!L.port) bass(c, L.bass.x, L.bass.y, L.bass.s);
      piano(c, L.piano.x, L.piano.y, L.piano.s);
      if (!L.port) micStand(c, L.mic.x, L.mic.y, L.mic.s);
      barCounter(c, L, rr);
      ikebana(c, L.ike.x, L.ike.y, L.ike.s, season, rr);
      for (const g of L.cglass) {
        if (g.kind === 'whisky') glassWhisky(c, g.x, g.y, g.s);
        else if (g.kind === 'coupe') glassCoupe(c, g.x, g.y, g.s);
        else candleGlass(c, g.x, g.y, g.s);
      }
      for (let i = L.stools.length - 1; i >= 0; i--) stool(c, L.stools[i].x, L.stools[i].y, L.stools[i].s);
      chair(c, L.chair.x, L.chair.y, L.chair.s, L.port ? -0.55 : 0.6);
      loungeTable(c, L.table.x, L.table.y, L.table.s);
      for (const Lt of L.lanterns) lantern(c, Lt, lit(mood));
    });
    lights(ctx, L, mood);
    if (mood === 'boss') bossUnderglow(ctx, w, h, 1.2);
    vignette(ctx, w, h, mood === 'day' ? 0.3 : 0.45, '#000000', 0.5);
    ctx.restore();
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day', season = SEASON[o.season] ? o.season : 'spring', seed = o.seed || 1;
    const L = anchors(w, h, seed), M = L.M, { u } = L;
    const { x0, x1, y1 } = L.win, hy = L.vy, top = Math.max(0, L.win.y0);
    const night = mood !== 'day';
    ctx.save();
    // ---- beyond the glass
    ctx.save();
    clipWindow(ctx, L);
    ctx.globalCompositeOperation = 'lighter';
    const R = M.road;
    const nCar = Math.min(60, Math.round(R.len / (u * 18)));
    for (let lane = 0; lane < 2; lane++) {
      ctx.fillStyle = lane ? rgba('#ff4a3a', night ? 0.9 : 0.6) : rgba('#fff4d8', night ? 0.95 : 0.7);
      ctx.beginPath();
      const rr = Math.max(0.7, u * 0.9), off = R.th * (lane ? 0.28 : 0.12);
      for (let i = 0; i < nCar; i++) {
        const sp = (lane ? -1 : 1) * u * (34 + (i % 5) * 4);
        const [cx, cy] = roadAt(R, (i / nCar) * R.len + t * sp + ((i * 37) % 11) * u * 3);
        ctx.moveTo(cx + rr, cy - off); ctx.arc(cx, cy - off, rr, 0, TAU);
      }
      ctx.fill();
    }
    for (const a of M.av) {
      const k = Math.max(0, Math.sin(t * 2.2 + a.ph)) ** 6;
      if (k > 0.05) glowAt(ctx, a.x, a.y, u * (5 + 6 * a.f), '#ff3a2a', 0.85 * k, 0.8);
    }
    { const k = Math.max(0, Math.sin(t * 1.6)) ** 6; if (k > 0.05) glowAt(ctx, M.tower.tip[0], M.tower.tip[1], u * 9, '#ff3a2a', 0.9 * k, 0.8); }
    { const k = Math.max(0, Math.sin(t * 1.6 + 2)) ** 6; if (k > 0.05) glowAt(ctx, M.spire.tip[0], M.spire.tip[1], u * 7, '#ff3a2a', 0.9 * k, 0.8); }
    if (mood !== 'storm') {
      const per = 46, k = (t % per) / per;
      const ax = lerp(x1 + u * 40, x0 - u * 40, k), ay = top + (hy - top) * (0.22 + k * 0.08);
      glowAt(ctx, ax, ay, u * 4, '#ffffff', night ? 0.7 : 0.4, 0.8);
      if ((t * 1.3) % 1 < 0.12) glowAt(ctx, ax + u * 5, ay, u * 6, '#ff4a3a', 0.9, 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (night && mood !== 'storm') twinkles(ctx, t, u, [x0, x1, hy - M.Ht * 0.05, y1], { n: 14, size: 3, color: '#fff0c8', alpha: 0.6, seed: 31 });
    if (season === 'summer' && (mood === 'night' || mood === 'dusk' || mood === 'cosmic')) {
      if (L.port) fireworks(ctx, t, u, [x0, x1, top, hy], { seed: 5, size: 40, slots: 3 });
      else {
        fireworks(ctx, t, u, [Math.max(x0, L.bR - u * 20), x1, top, hy - M.Ht * 0.1], { seed: 5, size: 55, slots: 2 });
        fireworks(ctx, t + 1.3, u, [x0, Math.min(x1, L.bL + u * 20), top, hy - M.Ht * 0.1], { seed: 9, size: 50, slots: 2 });
      }
    }
    if (mood === 'storm') {
      rain(ctx, w, h, t, u, { n: 110, angle: 0.3, seed: 7, alpha: 0.8, color: '#b8c8da' });
      const lt = lightning(t, 4, 6.5);
      if (lt.bolt) {
        const bx = lt.side < 0.5 ? lerp(x0, L.port ? x1 : L.bL, lt.x) : lerp(L.port ? x0 : L.bR, x1, lt.x);
        drawBolt(ctx, bx, top, hy + M.D * 0.2, lt.k, u * 0.8, 1);
      }
      glassDrops(ctx, L, t);
    } else if (season !== 'summer') {
      seasonFall(ctx, w, h, t, u, season, { region: [x0, x1, top, y1], n: season === 'winter' ? 60 : 22, seed: 19, wind: season === 'spring' ? 1.2 : 0.6, mood: mood === 'day' ? null : mood, size: season === 'winter' ? 2.2 : season === 'spring' ? 9 : 14 });
    }
    if (mood === 'cosmic') {
      const pts = memo(`lgdr|${w}|${h}|${seed}`, () => dragonPath(L, M));
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < pts.length; i += 3) { const k = Math.max(0, Math.sin(t * 2 - i * 0.35)) ** 4; if (k > 0.05) glowAt(ctx, pts[i][0], pts[i][1], u * 10, '#ffe9a8', 0.7 * k, 0.85); }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    // ---- in the room
    const A = lit(mood);
    ctx.globalCompositeOperation = 'lighter';
    const flick = (k) => 0.75 + 0.25 * (noise1(t * 6 + k * 13) * 0.6 + Math.sin(t * 17 + k) * 0.4);
    let ci = 0;
    for (const g of L.cglass) if (g.kind === 'candle') {
      const f = flick(++ci);
      glowAt(ctx, g.x, g.y - g.s * 0.075, g.s * 0.05 * f, '#fff0c0', 0.9, 0.7);
      glowAt(ctx, g.x, g.y - g.s * 0.06, g.s * 0.14 * f, '#ffa040', (0.25 + 0.3 * A) * f);
    }
    { const f = flick(9), c = L.tcandle, cx = c.x - c.s * 0.08; glowAt(ctx, cx, c.y - c.s * 0.08, c.s * 0.05 * f, '#fff0c0', 0.9, 0.7); glowAt(ctx, cx, c.y - c.s * 0.07, c.s * 0.16 * f, '#ffa040', (0.25 + 0.3 * A) * f); }
    if (!L.port) {
      const sp = spot(L);
      const P2 = memo('lgdust', () => { const r = rng(4); return Array.from({ length: 18 }, () => ({ a: r(), b: r(), p: r() * TAU, s: 0.4 + r() })); });
      ctx.fillStyle = rgba('#fff0d0', 0.3 + 0.35 * A);
      ctx.beginPath();
      for (const d of P2) {
        const v = (d.b + t * 0.012 * d.s) % 1;
        const yy = lerp(sp.sy, sp.py, v), half = lerp(u * 6, sp.rr, v);
        const xx = lerp(sp.sx, sp.px, v) + (d.a - 0.5) * 2 * half * 0.8 + Math.sin(t * 0.4 + d.p) * u * 6;
        const r2 = Math.max(0.6, u * 1.1 * d.s);
        ctx.moveTo(xx + r2, yy); ctx.arc(xx, yy, r2, 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    { const [bx0, by0] = L.P(L.RW - 0.13, 2.4, ZB - 0.2), [bx1, by1] = L.P(L.RW - 0.13, 1.42, Math.max(L.Zv, 3)); if (bx0 < w) twinkles(ctx, t, u, [bx0, Math.min(w, bx1), by0, by1], { n: 8, size: 5, color: '#fff4d8', alpha: 0.8, seed: 41 }); }
    if (mood === 'boss' || mood === 'cosmic') moodAnim(ctx, w, h, t, u, mood, { glyphs: 12, embers: 30 });
    ctx.restore();
  },

  drawFront(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    if (mood === 'storm') {
      const f = lightning(t, 4, 6.5).f;
      if (f > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba('#c8d4ff', f * 0.2); ctx.fillRect(0, 0, w, h); ctx.restore(); }
    } else if (mood === 'boss') moodFront(ctx, w, h, t, unit(w, h), mood);
  },
};

/** Rain drops sliding down the window glass with stick-slip motion and trails. */
function glassDrops(ctx, L, t) {
  const { u } = L, { x0, x1, y1 } = L.win, top = Math.max(0, L.win.y0);
  const P = memo('lgdrops', () => { const r = rng(77); return Array.from({ length: 46 }, () => ({ x: r(), p: r(), s: 0.4 + r() * 0.9, z: 0.6 + r() * 0.8, j: r() * 10 })); });
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#d8e4f0', 0.22); ctx.lineWidth = Math.max(0.6, u * 1.1);
  ctx.beginPath();
  const pos = [];
  for (const d of P) {
    const tt = t * 0.12 * d.s + d.p;
    const cyc = Math.floor(tt), fr = tt - cyc;
    const prog = ((cyc * 0.37 + d.j) % 1 + Math.pow(fr, 3) * 0.35) % 1;
    const wob = Math.sin(prog * 9 + d.j);
    const x = lerp(x0, x1, d.x) + wob * u * 3, y = lerp(top, y1, prog);
    const tl = u * 30 * d.z * Math.min(1, prog * 4);
    ctx.moveTo(x, y); ctx.lineTo(x - wob * u * 2, y - tl);
    pos.push([x, y, d.z]);
  }
  ctx.stroke();
  ctx.fillStyle = rgba('#0a1018', 0.35);
  ctx.beginPath(); for (const [x, y, z] of pos) { const r = u * 2.4 * z; ctx.moveTo(x + r, y + r * 0.2); ctx.ellipse(x, y + r * 0.2, r, r * 1.15, 0, 0, TAU); } ctx.fill();
  ctx.fillStyle = rgba('#e8f0ff', 0.55);
  ctx.beginPath(); for (const [x, y, z] of pos) { const r = u * 2.4 * z; ctx.moveTo(x - r * 0.25 + r * 0.4, y - r * 0.3); ctx.ellipse(x - r * 0.25, y - r * 0.3, r * 0.4, r * 0.45, 0, 0, TAU); } ctx.fill();
}
