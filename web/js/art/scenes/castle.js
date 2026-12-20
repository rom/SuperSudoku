// Japanese castle: a white multi-tier tenshu with curved tiled roofs and golden
// shachihoko on a massive curved stone base (ishigaki), a corner turret and
// plastered walls, a moat with rippled reflections, mountains behind, pines,
// sakura/maple along the bank and fluttering nobori banners.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, blob, curve, limb, vgrad, hgrad,
  geom, memo, dprOf, cached, layer, moodOf, seasonOf, graded, gradeCtx, sglow, skyJP, mountains, mist,
  pine, blossomTree, foliage, mossRock, jpRoof, moodFinish, parts, weatherFront, flash, boltPoints, drawBolt,
  splashes, birds, branches,
} from './_kitA.js';

// ---------------------------------------------------------------- layout

const layout = memo((w, h) => {
  const g = geom(w, h);
  const { U, portrait } = g;
  const hzn = h * (portrait ? 0.42 : 0.55);
  const water = hzn + U * 0.09;            // moat water line (foot of the stone base)
  const bank = h * 0.8;                    // near bank edge
  const wallH = U * 0.17;
  const top = water - wallH;               // top of the main stone base
  const tH = Math.max(U * 0.3, top - h * 0.075 - U * 0.035); // tenshu height
  const keep = { x: w - Math.max(U * 0.34, w * 0.21), base: water, top, wallH, tH, tW: tH * 0.74 };
  const turret = { x: Math.max(U * 0.3, w * 0.19), base: water, top: water - U * 0.11, tH: Math.min(U * 0.22, tH * 0.5) };
  const banners = [
    { x: Math.max(U * 0.15, w * 0.095), ph: 0.3, col: '#25336a' },
    { x: Math.max(U * 0.15, w * 0.095) + U * 0.075, ph: 1.7, col: '#b52a22' },
    { x: w - Math.max(U * 0.045, w * 0.03), ph: 2.9, col: '#25336a' },
  ];
  return { ...g, hzn, water, bank, keep, turret, banners };
});

// ---------------------------------------------------------------- stonework

function ishigaki(c, cx, yB, yT, wB, wT, R, U, S) {
  const qx = (wB - wT) * 0.06, qy = lerp(yB, yT, 0.5);
  const path = () => {
    c.beginPath();
    c.moveTo(cx - wB / 2, yB);
    c.quadraticCurveTo(cx - wT / 2 - qx, qy, cx - wT / 2, yT);
    c.lineTo(cx + wT / 2, yT);
    c.quadraticCurveTo(cx + wT / 2 + qx, qy, cx + wB / 2, yB);
    c.closePath();
  };
  // half-width of the wall at height y (sampled from the bezier)
  const samp = [];
  for (let i = 0; i <= 30; i++) { const u = i / 30, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u; samp.push([a * (wB / 2) + b * (wT / 2 + qx) + d * (wT / 2), a * yB + b * qy + d * yT]); }
  const halfAt = (y) => { for (let i = 0; i < 30; i++) { const [x0, y0] = samp[i], [x1, y1] = samp[i + 1]; if (y <= y0 && y >= y1) return lerp(x0, x1, (y0 - y) / Math.max(0.001, y0 - y1)); } return wT / 2; };
  path();
  c.fillStyle = vgrad(c, yT, yB, [[0, '#57534c'], [1, '#3e3b36']]);
  c.fill();
  c.save(); path(); c.clip();
  // stones in courses
  let y = yB;
  let row = 0;
  while (y > yT - U * 0.02) {
    const sh = U * (0.014 + R() * 0.008) * (0.75 + 0.25 * (y - yT) / (yB - yT));
    let x = cx - wB / 2 - U * 0.02 - R() * U * 0.02;
    while (x < cx + wB / 2 + U * 0.02) {
      const sw = sh * (1.3 + R() * 1.6);
      const col = mix('#a8a296', R() < 0.5 ? '#8a8478' : '#b8b0a0', R());
      const g = c.createLinearGradient(0, y - sh, 0, y);
      g.addColorStop(0, shade(col, 0.18)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.32));
      c.fillStyle = g;
      roundRect(c, x + U * 0.001, y - sh + U * 0.001, sw - U * 0.002, sh - U * 0.002, sh * 0.3); c.fill();
      if (R() < 0.15) { c.fillStyle = rgba('#5a7a4a', 0.35); ellipse(c, x + sw * 0.5, y - sh * 0.15, sw * 0.3, sh * 0.15); c.fill(); }
      x += sw;
    }
    y -= sh;
    row++;
  }
  c.fillStyle = vgrad(c, yT, yT + (yB - yT) * 0.25, [[0, 'rgba(10,10,20,0.45)'], [1, 'rgba(10,10,20,0)']]);
  c.fillRect(cx - wB / 2, yT, wB, (yB - yT) * 0.25);
  // side shading for volume and weathering streaks
  c.fillStyle = hgrad(c, cx - wB / 2, cx + wB / 2, [[0, 'rgba(255,250,235,0.12)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(10,10,20,0.3)']]);
  c.fillRect(cx - wB / 2, yT, wB, yB - yT);
  c.strokeStyle = 'rgba(40,40,40,0.12)'; c.lineWidth = Math.max(1, U * 0.004);
  c.beginPath();
  for (let i = 0; i < 10; i++) { const sx = cx + (R() - 0.5) * wB * 0.9; c.moveTo(sx, yT); c.lineTo(sx + (R() - 0.5) * U * 0.01, yT + (yB - yT) * (0.3 + R() * 0.6)); }
  c.stroke();
  c.restore();
  // corner stones (sangi-zumi): alternating long blocks
  for (const sd of [-1, 1]) {
    let yy = yB;
    let k = 0;
    while (yy > yT + U * 0.005) {
      const u = (yB - yy) / (yB - yT);
      const bh = U * 0.02 * (1 - u * 0.25), bw = U * (k % 2 ? 0.05 : 0.028);
      const e0 = cx + sd * halfAt(yy), e1 = cx + sd * halfAt(yy - bh);
      c.fillStyle = vgrad(c, yy - bh, yy, [[0, sd < 0 ? '#d4cec0' : '#a8a296'], [1, sd < 0 ? '#8a8478' : '#5e5a52']]);
      c.beginPath();
      c.moveTo(e0, yy - U * 0.001); c.lineTo(e1, yy - bh + U * 0.001); c.lineTo(e1 - sd * bw, yy - bh + U * 0.001); c.lineTo(e0 - sd * bw, yy - U * 0.001); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(40,36,30,0.5)'; c.lineWidth = Math.max(0.5, U * 0.0012); c.stroke();
      yy -= bh; k++;
    }
  }
  if (S.snow) { c.fillStyle = '#f4f8ff'; c.fillRect(cx - wT / 2 - U * 0.004, yT - U * 0.006, wT + U * 0.008, U * 0.008); }
}

/** White plastered wall with tiled coping and gun ports. */
function dobei(c, x0, x1, yB, hh, U, S) {
  c.fillStyle = vgrad(c, yB - hh, yB, [[0, '#f4f0e6'], [0.8, '#ddd6c6'], [1, '#6a6458']]);
  c.fillRect(x0, yB - hh, x1 - x0, hh);
  c.fillStyle = '#4a4a52'; c.fillRect(x0, yB - hh * 0.25, x1 - x0, hh * 0.25);
  // sama: triangles and squares
  c.fillStyle = '#26242a';
  let k = 0;
  for (let x = x0 + U * 0.02; x < x1 - U * 0.01; x += U * 0.035) {
    const yy = yB - hh * 0.55;
    if (k++ % 2) c.fillRect(x - U * 0.004, yy - U * 0.004, U * 0.008, U * 0.008);
    else { c.beginPath(); c.moveTo(x, yy - U * 0.006); c.lineTo(x + U * 0.006, yy + U * 0.004); c.lineTo(x - U * 0.006, yy + U * 0.004); c.fill(); }
  }
  // tiled coping
  c.fillStyle = vgrad(c, yB - hh - U * 0.016, yB - hh + U * 0.004, [[0, '#5a6270'], [1, '#262a32']]);
  c.beginPath(); c.moveTo(x0 - U * 0.006, yB - hh + U * 0.004); c.lineTo(x0, yB - hh - U * 0.014); c.lineTo(x1, yB - hh - U * 0.014); c.lineTo(x1 + U * 0.006, yB - hh + U * 0.004); c.fill();
  c.strokeStyle = 'rgba(160,170,190,0.35)'; c.lineWidth = Math.max(0.5, U * 0.0012);
  c.beginPath(); for (let x = x0; x < x1; x += U * 0.008) { c.moveTo(x, yB - hh - U * 0.013); c.lineTo(x + U * 0.002, yB - hh + U * 0.003); } c.stroke();
  if (S.snow) { c.fillStyle = '#f6faff'; c.fillRect(x0 - U * 0.004, yB - hh - U * 0.02, x1 - x0 + U * 0.008, U * 0.008); }
}

/** Windows of a tier: barred renji-mado. Collects lit rects into L.wins. */
function windows(c, x, y, w, hh, n, U, wins, R) {
  const ww = Math.min(w / n * 0.5, hh * 0.9), gap = (w - n * ww) / (n + 1);
  for (let i = 0; i < n; i++) {
    const wx = x + gap + i * (ww + gap), wy = y;
    c.fillStyle = '#2a2420'; c.fillRect(wx - U * 0.002, wy - U * 0.002, ww + U * 0.004, hh + U * 0.004);
    c.fillStyle = '#16141a'; c.fillRect(wx, wy, ww, hh);
    c.fillStyle = '#5a4a3a';
    const nb = Math.max(2, Math.round(ww / (U * 0.006)));
    for (let k = 1; k < nb; k++) c.fillRect(wx + (k * ww) / nb - U * 0.0012, wy, U * 0.0024, hh);
    wins.push([wx, wy, ww, hh, R()]);
  }
}

function tenshu(c, K, R, U, S, wins) {
  const { x, top, tH, tW } = K;
  const tiers = [
    { w: 1, bh: 0.2, rh: 0.1, gable: 'chidori', nw: 5 },
    { w: 0.84, bh: 0.17, rh: 0.09, gable: 'kara', nw: 4 },
    { w: 0.68, bh: 0.15, rh: 0.085, gable: 'chidori', nw: 3 },
    { w: 0.52, bh: 0.15, rh: 0.12, gable: null, nw: 3 },
  ];
  let y = top;
  const tile = '#3e4658';
  for (let i = 0; i < tiers.length; i++) {
    const T = tiers[i];
    const bw = tW * T.w, bh = tH * T.bh, rh = tH * T.rh;
    const by = y - bh;
    // body: white plaster, slightly darker sides
    c.fillStyle = hgrad(c, x - bw / 2, x + bw / 2, [[0, '#e6e0d2'], [0.35, '#faf7ef'], [0.8, '#e8e2d4'], [1, '#c8c0b0']]);
    c.fillRect(x - bw / 2, by, bw, bh);
    // grey stone-ish lower band on the first tier
    if (i === 0) { c.fillStyle = vgrad(c, y - bh * 0.25, y, [[0, '#585a62'], [1, '#3a3c44']]); c.fillRect(x - bw / 2, y - bh * 0.22, bw, bh * 0.22); }
    // structural posts hint
    c.fillStyle = 'rgba(120,110,95,0.18)';
    for (let k = 1; k < 6; k++) c.fillRect(x - bw / 2 + (k * bw) / 6, by, U * 0.002, bh);
    windows(c, x - bw / 2, by + bh * 0.28, bw, bh * (i === 0 ? 0.36 : 0.42), T.nw, U, wins, R);
    // roof of this tier
    const last = i === tiers.length - 1;
    jpRoof(c, x, by + rh * 0.1, bw * 0.62, rh, { tile, ridgeHW: last ? 0.42 : 0.55, flare: 0.12, fascia: '#f4f0e6', snow: S.snow, gable: T.gable, shachi: last });
    y = by - rh * (last ? 1 : 0.78);
  }
}

function turret(c, T, R, U, S, wins) {
  const { x, base, top, tH } = T;
  ishigaki(c, x, base, top, U * 0.3, U * 0.24, R, U, S);
  const bw = tH * 0.95;
  let y = top;
  // two tiers
  for (let i = 0; i < 2; i++) {
    const k = i ? 0.72 : 1;
    const bh = tH * 0.32 * k, w2 = bw * k;
    c.fillStyle = hgrad(c, x - w2 / 2, x + w2 / 2, [[0, '#e6e0d2'], [0.4, '#faf7ef'], [1, '#c8c0b0']]);
    c.fillRect(x - w2 / 2, y - bh, w2, bh);
    windows(c, x - w2 / 2, y - bh * 0.7, w2, bh * 0.38, i ? 2 : 3, U, wins, R);
    jpRoof(c, x, y - bh + tH * 0.02, w2 * 0.64, tH * 0.2, { tile: '#3e4658', ridgeHW: i ? 0.45 : 0.55, fascia: '#f4f0e6', snow: S.snow, gable: i ? null : 'chidori', shachi: i === 1 });
    y = y - bh - tH * 0.1;
  }
}

// ---------------------------------------------------------------- painting

function paintFar(c, L, R, M, S, q) {
  const { w, h, U, hzn, water } = L;
  mountains(c, 0, w, hzn, U * 0.16, R, { cols: ['#9ab0c8', '#7c96b2', '#5e7a94'], fuji: { x: w * 0.36, w: U * 0.5 } });
  mist(c, 0, hzn, w, U * 0.04, '#ffffff', 0.4);
  // far bank with trees and town roofs
  c.fillStyle = vgrad(c, hzn - U * 0.02, water, [[0, mix(S.grass, '#8aa0b0', 0.35)], [1, shade(S.grass, -0.2)]]);
  c.fillRect(0, hzn - U * 0.01, w, water - hzn + U * 0.01);
  const tl = S.snow ? ['#d8e2ec', '#b8c6d4'] : [shade(S.leaf, -0.25), shade(S.pine, -0.1), mix(S.leaf, '#8aa0b0', 0.35)];
  for (let x = -U * 0.05; x < w + U * 0.05; x += U * 0.04) foliage(c, x, hzn + U * 0.005, U * 0.045, U * 0.028, R, tl, 6, { size: 0.45 });
  // a row of tiny town roofs at the horizon
  for (let x = U * 0.02; x < w; x += U * (0.06 + R() * 0.05)) {
    if (Math.abs(x - L.keep.x) < L.keep.tW * 0.7) continue;
    jpRoof(c, x, hzn + U * 0.03, U * 0.025, U * 0.014, { tile: '#4a5262', ridgeHW: 0.6, snow: S.snow });
    c.fillStyle = '#e8e0d0'; c.fillRect(x - U * 0.02, hzn + U * 0.034, U * 0.04, U * 0.012);
  }
  // pines on the castle grounds
  const K = L.keep;
  for (const dx of [-1.15, 1.2, -1.6]) pine(c, K.x + dx * K.tW, water - U * 0.06, U * 0.15, R, S, { q: 1, pads: 4, lean: dx > 0 ? 0.3 : -0.3 });
  for (const dx of [-0.75, 0.8]) pine(c, L.turret.x + dx * U * 0.14, water - U * 0.05, U * 0.12, R, S, { q: 1, pads: 4 });
}

function paintCastle(c, L, R, M, S, q, wins) {
  const { w, U, water } = L;
  const K = L.keep;
  // connecting walls along the moat (behind the board)
  ishigaki(c, (L.turret.x + K.x) / 2, water, water - U * 0.07, K.x - L.turret.x + U * 0.1, K.x - L.turret.x + U * 0.06, R, U, S);
  dobei(c, L.turret.x, K.x, water - U * 0.07, U * 0.035, U, S);
  dobei(c, K.x, w + U * 0.02, water - U * 0.05, U * 0.035, U, S);
  ishigaki(c, K.x + (w - K.x) / 2 + U * 0.1, water, water - U * 0.05, (w - K.x) + U * 0.3, (w - K.x) + U * 0.25, R, U, S);
  turret(c, L.turret, R, U, S, wins);
  ishigaki(c, K.x, water, K.top, K.tW * 2.05, K.tW * 1.22, R, U, S);
  tenshu(c, K, R, U, S, wins);
}

function reflect(c, L, w, h, U, M) {
  // mirror everything painted so far about the water line, with ripple strips
  const { water, bank } = L;
  const T = layer(w, h, c);
  T.x.setTransform(1, 0, 0, 1, 0, 0);
  T.x.drawImage(c.canvas, 0, 0);
  const dpr = T.dpr;
  const strips = 90, sh = (bank - water) / strips;
  c.save();
  c.beginPath(); c.rect(0, water, w, bank - water); c.clip();
  // water base
  const wc = M.id === 'boss' ? '#5a3a40' : '#3f6a7e';
  c.fillStyle = vgrad(c, water, bank, [[0, shade(wc, 0.1)], [1, shade(wc, -0.3)]]);
  c.fillRect(0, water, w, bank - water);
  for (let i = 0; i < strips; i++) {
    const y = water + i * sh;
    const srcY = water - (y - water) - sh; // mirrored source row
    if (srcY < 0) break;
    const off = (Math.sin(i * 0.9) * 0.6 + Math.sin(i * 2.3) * 0.4) * U * 0.0025 * (1 + i / strips * 2);
    c.globalAlpha = 0.6 * (1 - i / strips * 0.5);
    c.setTransform(dpr, 0, 0, -dpr, off * dpr, 2 * water * dpr);
    c.drawImage(T.c, 0, Math.max(0, srcY * dpr), w * dpr, sh * 1.15 * dpr, 0, srcY, w, sh * 1.15);
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.globalAlpha = 1;
  // tint and ripple highlights
  c.fillStyle = vgrad(c, water, bank, [[0, rgba(wc, 0.25)], [1, rgba(shade(wc, -0.3), 0.55)]]);
  c.fillRect(0, water, w, bank - water);
  const R = rng(5);
  c.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 70; i++) { const y = lerp(water, bank, Math.pow(R(), 0.8)); ellipse(c, R() * w, y, U * (0.02 + R() * 0.06) * (1 + (y - water) / (bank - water)), U * 0.0016); c.fill(); }
  // lily pads / reeds near the walls
  c.restore();
  T.free();
}

function paintBank(c, L, R, M, S, q) {
  const { w, h, U, bank } = L;
  // stone kerb at the water edge
  c.fillStyle = '#5a564e'; c.fillRect(0, bank - U * 0.008, w, U * 0.016);
  for (let x = 0; x < w; x += U * 0.04) { c.fillStyle = vgrad(c, bank - U * 0.012, bank + U * 0.01, [[0, '#a8a296'], [1, '#5e5a52']]); roundRect(c, x + U * 0.002, bank - U * 0.012, U * 0.036, U * 0.02, U * 0.004); c.fill(); }
  // grass bank
  const gr = S.snow ? '#eef3f9' : S.grass;
  c.fillStyle = vgrad(c, bank + U * 0.008, h, [[0, shade(gr, 0.05)], [1, shade(gr, -0.3)]]);
  c.fillRect(0, bank + U * 0.008, w, h - bank);
  for (let i = 0; i < 200; i++) { const y = lerp(bank + U * 0.01, h, R()); c.fillStyle = rgba(R() < 0.5 ? shade(gr, 0.15) : shade(gr, -0.2), 0.5); ellipse(c, R() * w, y, U * 0.012, U * 0.003); c.fill(); }
  // gravel path where characters stand
  const p0 = h * 0.85, p1 = h * 0.925;
  c.fillStyle = vgrad(c, p0, p1, [[0, S.snow ? '#e0e6ee' : '#cfc6b2'], [1, S.snow ? '#c8d0da' : '#a89e88']]);
  c.beginPath(); c.moveTo(0, p0 + U * 0.004); c.quadraticCurveTo(w / 2, p0 - U * 0.006, w, p0 + U * 0.004); c.lineTo(w, p1); c.quadraticCurveTo(w / 2, p1 + U * 0.006, 0, p1); c.closePath(); c.fill();
  for (let i = 0; i < 500; i++) { c.fillStyle = R() < 0.5 ? 'rgba(90,80,60,0.3)' : 'rgba(255,255,255,0.4)'; c.fillRect(R() * w, lerp(p0, p1, R()), U * 0.002, U * 0.002); }
  // stone lanterns-like posts (low wooden fence) along the moat
  c.fillStyle = '#4a3a2a';
  for (let x = U * 0.04; x < w; x += U * 0.12) {
    c.fillStyle = hgrad(c, x - U * 0.005, x + U * 0.005, [[0, '#3a2a1a'], [0.5, '#7a5a3a'], [1, '#2a1a10']]);
    c.fillRect(x - U * 0.005, bank - U * 0.045, U * 0.01, U * 0.05);
  }
  c.strokeStyle = '#5a4630'; c.lineWidth = Math.max(1, U * 0.004);
  c.beginPath(); c.moveTo(0, bank - U * 0.035); c.lineTo(w, bank - U * 0.035); c.moveTo(0, bank - U * 0.018); c.lineTo(w, bank - U * 0.018); c.stroke();
  // trees along the moat
  const kind = S.id === 'autumn' ? 'maple' : 'sakura';
  blossomTree(c, Math.max(U * 0.03, w * 0.02), h * 0.86, U * 0.62, R, S, kind, { limbs: 4, width: 1.5, lean: -0.1, q });
  // rocks and grass tufts
  mossRock(c, Math.max(U * 0.2, w * 0.13), h * 0.955, U * 0.05, U * 0.03, R, S);
  mossRock(c, w - Math.max(U * 0.2, w * 0.12), h * 0.965, U * 0.06, U * 0.035, R, S);
}

// ---------------------------------------------------------------- lights

function lights(ctx, L, M, wins) {
  const k = M.lamp;
  if (k < 0.3) return;
  const U = L.U;
  const col = M.id === 'boss' ? '#ff6a30' : '#ffc068';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, ww, hh, r] of wins) {
    if (r < (M.id === 'night' ? 0.25 : 0.45)) continue;
    ctx.fillStyle = rgba(col, 0.75 * k);
    ctx.fillRect(x, y, ww, hh);
    sglow(ctx, x + ww / 2, y + hh / 2, ww * 2.4, col, 0.35 * k);
    // reflection of the lit window in the moat
    const ry = L.water + (L.water - y) * 1.0;
    if (ry < L.bank) sglow(ctx, x + ww / 2, ry, ww * 1.6, col, 0.22 * k, 2.2);
  }
  // paper lanterns at the gate path (warm pools)
  sglow(ctx, L.turret.x, L.turret.top, U * 0.25, col, 0.12 * k, 0.6, 1);
  ctx.restore();
}

// ---------------------------------------------------------------- front canopy (cached)

function frontBranch(w, h, M, S, seed, dpr) {
  const U = Math.min(w, h);
  const cw = U * 0.36, ch = U * 0.22;
  return cached(`cfront|${w}|${h}|${M.id}|${S.id}|${seed}|${dpr}`, cw, ch, dpr, (x) => {
    const R = rng(seed * 29 + 3);
    // pine twig entering from the top-right corner
    const bark = '#3a2a20';
    x.save(); x.translate(cw, 0); x.scale(-1, 1);
    const tips = branches(x, -U * 0.02, U * 0.01, 0.35, U * 0.11, U * 0.022, 2, R, bark, { spread: 0.5 });
    for (const tp of tips) {
      // needle fans
      const n = 22;
      for (let k = 0; k < n; k++) {
        const a = tp.a - 1.4 + (k / n) * 2.8 + (R() - 0.5) * 0.2, l = U * (0.03 + R() * 0.015);
        x.strokeStyle = shade(S.pine, (R() - 0.3) * 0.4); x.lineWidth = Math.max(0.6, U * 0.0018);
        x.beginPath(); x.moveTo(tp.x, tp.y); x.quadraticCurveTo(tp.x + Math.cos(a) * l * 0.5, tp.y + Math.sin(a) * l * 0.5 - U * 0.004, tp.x + Math.cos(a) * l, tp.y + Math.sin(a) * l); x.stroke();
      }
      if (S.snow) { x.fillStyle = '#f6faff'; ellipse(x, tp.x, tp.y - U * 0.008, U * 0.022, U * 0.008); x.fill(); }
      else if (R() < 0.4) { x.fillStyle = '#7a5a3a'; ellipse(x, tp.x + U * 0.006, tp.y + U * 0.01, U * 0.006, U * 0.009); x.fill(); }
    }
    x.restore();
    gradeCtx(x, M, 0.92);
  });
}

// ---------------------------------------------------------------- banners (animated)

function banner(ctx, B, L, t, M, wind) {
  const { U, h } = L;
  const x = B.x, yG = h * 0.9, poleTop = yG - U * 0.5;
  const dim = { day: 0, dusk: -0.12, night: -0.55, storm: -0.4, boss: -0.35, cosmic: -0.45 }[M.id];
  // pole
  ctx.fillStyle = shade('#6a4a2a', dim);
  ctx.fillRect(x - U * 0.004, poleTop, U * 0.008, yG - poleTop);
  ctx.fillStyle = shade('#3a2a1a', dim); ctx.fillRect(x - U * 0.006, yG - U * 0.02, U * 0.012, U * 0.02);
  // top bar
  const bw = U * 0.065, bh = U * 0.34, y0 = poleTop + U * 0.02;
  ctx.fillStyle = shade('#5a3a20', dim); ctx.fillRect(x, y0 - U * 0.004, bw + U * 0.006, U * 0.006);
  const N = 12;
  const off = (v) => (Math.sin(t * 3.1 * wind + B.ph - v * 3.2) * 0.6 + Math.sin(t * 5.3 * wind + B.ph * 2 - v * 6) * 0.25) * U * 0.012 * (0.3 + v) * wind;
  const base = shade(B.col, dim);
  for (let i = 0; i < N; i++) {
    const v0 = i / N, v1 = (i + 1) / N;
    const o0 = off(v0), o1 = off(v1);
    const yA = y0 + v0 * bh, yB2 = y0 + v1 * bh;
    const sl = (o1 - o0) / (U * 0.01);
    ctx.fillStyle = shade(base, clamp(-sl * 0.25, -0.3, 0.25));
    ctx.beginPath();
    ctx.moveTo(x + U * 0.004, yA); ctx.lineTo(x + bw + o0, yA + o0 * 0.2); ctx.lineTo(x + bw + o1, yB2 + o1 * 0.2); ctx.lineTo(x + U * 0.004, yB2);
    ctx.closePath(); ctx.fill();
  }
  // white border stripe along the pole side and loops (chichi)
  ctx.fillStyle = shade('#f4efe2', dim);
  ctx.fillRect(x + U * 0.004, y0, U * 0.008, bh);
  for (let i = 0; i < 6; i++) { ctx.fillRect(x - U * 0.003, y0 + i * bh / 6 + U * 0.01, U * 0.016, U * 0.006); }
  // mon (crest): circle with three tomoe commas
  const my = y0 + bh * 0.2, mo = off(0.2), mx = x + bw * 0.56 + mo * 0.6, r = bw * 0.32;
  ctx.fillStyle = shade('#f4efe2', dim);
  circle(ctx, mx, my, r); ctx.fill();
  ctx.fillStyle = base;
  for (let k = 0; k < 3; k++) {
    const a = t * 0 + k * (TAU / 3) - Math.PI / 2;
    const cx = mx + Math.cos(a) * r * 0.38, cy = my + Math.sin(a) * r * 0.38;
    circle(ctx, cx, cy, r * 0.26); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a + 1.6) * r * 0.26, cy + Math.sin(a + 1.6) * r * 0.26);
    ctx.quadraticCurveTo(mx + Math.cos(a + 1.4) * r * 0.85, my + Math.sin(a + 1.4) * r * 0.85, mx + Math.cos(a + 2.4) * r * 0.62, my + Math.sin(a + 2.4) * r * 0.62);
    ctx.quadraticCurveTo(mx + Math.cos(a + 1.2) * r * 0.5, my + Math.sin(a + 1.2) * r * 0.5, cx - Math.cos(a + 1.6) * r * 0.26, cy - Math.sin(a + 1.6) * r * 0.26);
    ctx.fill();
  }
  // seigaiha (wave) pattern in the lower third, following the cloth
  ctx.strokeStyle = shade('#f4efe2', dim); ctx.lineWidth = Math.max(0.6, bw * 0.035);
  ctx.beginPath();
  for (let row = 0; row < 4; row++) {
    const yy = y0 + bh * (0.68 + row * 0.08), o = off((yy - y0) / bh);
    for (let k = 0; k < 3; k++) {
      const cx = x + U * 0.012 + (k + (row % 2) * 0.5) * bw * 0.33 + o * ((k + 0.5) / 3);
      if (cx > x + bw + o) continue;
      for (const rr of [0.15, 0.1, 0.05]) { ctx.moveTo(cx + bw * rr, yy); ctx.arc(cx, yy, bw * rr, 0, Math.PI, true); }
    }
  }
  ctx.stroke();
  // gold band under the mon
  const gy = y0 + bh * 0.42, go = off(0.42);
  ctx.fillStyle = shade('#d8a83a', dim);
  ctx.beginPath(); ctx.moveTo(x + U * 0.012, gy); ctx.lineTo(x + bw + go, gy + go * 0.2); ctx.lineTo(x + bw + go, gy + go * 0.2 + bh * 0.025); ctx.lineTo(x + U * 0.012, gy + bh * 0.025); ctx.fill();
}

// ---------------------------------------------------------------- module

const _wins = new Map();

export default {
  id: 'castle',
  name: { en: 'Japanese Castle', sv: 'Japanskt slott' },
  palette: { bg: '#1c2230', accent: '#d8a83a', ink: '#fffaf0', panel: '#f6efe0' },
  musicStyle: 'castle',

  drawBack(ctx, w, h, o = {}) {
    const M = moodOf(o), S = seasonOf(o), L = layout(w, h), seed = o.seed || 1;
    const q = o.quality == null ? 2 : o.quality;
    const U = L.U;
    const R = rng(seed * 577 + 9);
    const sun = M.id === 'dusk' ? { x: w * 0.2, y: L.hzn - U * 0.1 } : M.id === 'day' ? { x: w * 0.2, y: h * 0.1 } : { x: w * 0.22, y: h * 0.13 };
    skyJP(ctx, 0, 0, w, L.hzn + U * 0.03, M.id, seed, { U, sun });
    const wins = [];
    graded(ctx, w, h, M, (c) => {
      paintFar(c, L, R, M, S, q);
      paintCastle(c, L, R, M, S, q, wins);
      reflect(c, L, w, h, U, M);
      paintBank(c, L, R, M, S, q);
    }, M.id === 'dusk' ? 0.9 : 1);
    _wins.set(`${w}|${h}`, wins);
    lights(ctx, L, M, wins);
    if (M.id === 'boss') {
      // burning glow behind the keep
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      sglow(ctx, L.keep.x, L.hzn, U * 0.8, '#ff3a10', 0.3, 0.7, 1);
      ctx.restore();
    }
    moodFinish(ctx, w, h, M, seed, { vig: M.id === 'day' ? 0.22 : 0.45 });
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const M = moodOf(o), S = seasonOf(o), L = layout(w, h), U = L.U, seed = o.seed || 1;
    const q = o.quality == null ? 2 : o.quality;
    const wind = M.id === 'storm' ? 2.2 : M.id === 'boss' ? 1.4 : 1;
    if (M.id === 'storm') {
      const f = flash(t, seed);
      if (f > 0.05) drawBolt(ctx, boltPoints(t, w * 0.3, 0, L.hzn * 0.95, seed), f, U);
    }
    if (M.id === 'day' || M.id === 'dusk') {
      birds(ctx, w, h, t, U, seed, 6, { y0: 0.05, hh: 0.2, col: M.id === 'dusk' ? 'rgba(40,16,30,0.75)' : 'rgba(30,30,40,0.6)' });
      // white egrets gliding slowly over the moat
      birds(ctx, w, h, t * 0.6 + 40, U * 1.6, seed + 7, 2, { y0: 0.3, hh: 0.08, col: 'rgba(250,250,245,0.9)' });
    }
    // moat shimmer
    ctx.save();
    ctx.beginPath(); ctx.rect(0, L.water, w, L.bank - L.water); ctx.clip();
    const P = parts('cshim', 30, 3, seed);
    ctx.globalCompositeOperation = 'lighter';
    const sc = M.id === 'night' || M.id === 'cosmic' ? '#8aa0d8' : M.id === 'boss' ? '#ff5a30' : M.id === 'dusk' ? '#ffb070' : '#ffffff';
    ctx.fillStyle = sc;
    for (let i = 0; i < 30; i++) {
      const y = lerp(L.water, L.bank, P[i * 3 + 1]);
      const x = ((P[i * 3] * w + t * U * 0.01 * (P[i * 3 + 2] - 0.5)) % w + w) % w;
      const a = Math.max(0, Math.sin(t * (0.8 + P[i * 3 + 2]) + i * 2.3));
      ctx.globalAlpha = a * 0.35;
      ctx.fillRect(x, y, U * (0.02 + P[i * 3 + 2] * 0.04) * (1 + (y - L.water) / (L.bank - L.water)), Math.max(1, U * 0.0016));
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (M.id === 'storm') splashes(ctx, 0, w, L.water + U * 0.01, L.bank, t, U, seed, q === 0 ? 10 : 24);
    // flickering lit windows
    if (M.lamp >= 0.3) {
      const wins = _wins.get(`${w}|${h}`) || [];
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const col = M.id === 'boss' ? '#ff6a30' : '#ffc068';
      for (let i = 0; i < wins.length; i++) {
        const [x, y, ww, hh, r] = wins[i];
        if (r < (M.id === 'night' ? 0.25 : 0.45)) continue;
        const f = 0.5 + 0.5 * noise1(t * 2.2 + i * 3.1, 7);
        ctx.fillStyle = rgba(col, 0.18 * f * M.lamp);
        ctx.fillRect(x, y, ww, hh);
      }
      ctx.restore();
    }
    for (const B of L.banners) banner(ctx, B, L, t, M, wind);
  },

  drawFront(ctx, w, h, t, o = {}) {
    const M = moodOf(o), S = seasonOf(o), U = Math.min(w, h), seed = o.seed || 1;
    const C = frontBranch(w, h, M, S, seed, dprOf(ctx));
    const wind = M.id === 'storm' ? 3 : 1;
    const sway = Math.sin(t * 0.7 + 1) * 0.014 * wind + noise1(t * 0.5, 5) * 0.008 * wind;
    ctx.save();
    ctx.translate(w + U * 0.01, -U * 0.01); ctx.rotate(-sway);
    ctx.drawImage(C.cv, -C.cw, 0, C.cw, C.ch);
    ctx.restore();
    weatherFront(ctx, w, h, t, o, { petals: 22, leaves: 14 });
  },
};
