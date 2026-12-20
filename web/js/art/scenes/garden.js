// Japanese garden: koi pond with a red arched bridge, stone lanterns, raked gravel
// (karesansui) with moss rocks, a cloud-pruned pine, a cherry tree, bamboo fence,
// a tea house and a distant pagoda under mountains; shishi-odoshi bamboo fountain.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, blob, curve, limb, vgrad, hgrad,
  geom, memo, dprOf, cached, moodOf, seasonOf, graded, gradeCtx, sglow, glowSprite, skyJP, mountains, mist,
  pine, blossomTree, bamboo, mossRock, foliage, jpRoof, shoji, stoneLantern, moodFinish, parts, weatherFront,
  cloudSprites, flash, boltPoints, drawBolt, splashes, birds, fireflies, motes, snowCap, branches, petalSprite,
} from './_kitA.js';

// ---------------------------------------------------------------- layout

const layout = memo((w, h) => {
  const g = geom(w, h);
  const { U, portrait } = g;
  const hzn = h * (portrait ? 0.4 : 0.5);
  const fy = h * 0.88;
  const pathTop = h * 0.855;
  // pond on the left, organic outline
  const pond = { x: Math.max(U * 0.26, w * 0.16), y: lerp(hzn, pathTop, 0.56), rx: Math.max(U * 0.32, w * 0.18), ry: (pathTop - hzn) * 0.3 };
  const R = rng(4242);
  pond.pts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU, k = 0.88 + R() * 0.2;
    pond.pts.push([pond.x + Math.cos(a) * pond.rx * k, pond.y + Math.sin(a) * pond.ry * k]);
  }
  const bridge = { x0: pond.x - pond.rx * 0.62, x1: pond.x + pond.rx * 0.42, y: pond.y - pond.ry * 0.12 };
  bridge.rise = (bridge.x1 - bridge.x0) * 0.2;
  const shishi = { x: Math.max(U * 0.13, w * 0.07), y: pathTop - U * 0.005, s: U * 0.27 };
  const pineT = { x: w - Math.max(U * 0.15, w * 0.085), y: h * 0.75, s: U * 0.62 };
  const sakura = { x: Math.max(U * 0.05, w * 0.03), y: hzn + U * 0.06, s: U * 0.95 };
  const tea = { x: w - Math.max(U * 0.4, w * 0.22), y: hzn + U * 0.055, w: U * 0.34 };
  const pagoda = { x: Math.max(U * 0.4, w * 0.27), y: hzn + U * 0.01, s: U * 0.36 };
  const lantern1 = { x: pond.x - pond.rx * 0.05, y: pond.y - pond.ry * 0.95, s: U * 0.13 };
  const lantern2 = { x: w - Math.max(U * 0.07, w * 0.04), y: h * 0.83, s: U * 0.22 };
  const gravel = { x0: w * 0.48, x1: w, y0: hzn + U * 0.09, y1: pathTop };
  const rocks = [
    { x: w - Math.max(U * 0.34, w * 0.2), y: lerp(gravel.y0, gravel.y1, 0.62), r: U * 0.07 },
    { x: w - Math.max(U * 0.5, w * 0.3), y: lerp(gravel.y0, gravel.y1, 0.3), r: U * 0.045 },
    { x: w * 0.6, y: lerp(gravel.y0, gravel.y1, 0.75), r: U * 0.05 },
  ];
  return { ...g, hzn, fy, pathTop, pond, bridge, shishi, pineT, sakura, tea, pagoda, lantern1, lantern2, gravel, rocks };
});

const pondPath = (c, P, k = 1) => {
  if (k === 1) { blob(c, P.pts, 0.5); return; }
  blob(c, P.pts.map(([x, y]) => [P.x + (x - P.x) * k, P.y + (y - P.y) * k]), 0.5);
};

// ---------------------------------------------------------------- structures

function pagoda(c, P, R, S) {
  const { x, y, s } = P;
  const tiers = 5;
  const body = '#c8462a', wall = '#efe6d2', tile = '#3c3a44';
  let yy = y;
  // stone base
  c.fillStyle = '#a8a294'; c.fillRect(x - s * 0.16, y - s * 0.03, s * 0.32, s * 0.03);
  for (let i = 0; i < tiers; i++) {
    const k = 1 - i * 0.12;
    const bw = s * 0.2 * k, bh = s * 0.1 * k;
    // body
    c.fillStyle = hgrad(c, x - bw / 2, x + bw / 2, [[0, shade(wall, -0.1)], [0.5, wall], [1, shade(wall, -0.25)]]);
    c.fillRect(x - bw / 2, yy - bh - s * 0.02, bw, bh);
    c.fillStyle = body;
    c.fillRect(x - bw / 2, yy - bh - s * 0.02, bw * 0.1, bh); c.fillRect(x + bw * 0.4, yy - bh - s * 0.02, bw * 0.1, bh);
    c.fillRect(x - bw * 0.15, yy - bh * 0.8 - s * 0.02, bw * 0.3, bh * 0.8);
    c.fillStyle = shade(body, -0.4); c.fillRect(x - bw * 0.1, yy - bh * 0.7 - s * 0.02, bw * 0.2, bh * 0.7);
    // brackets
    c.fillStyle = shade(body, -0.2); c.fillRect(x - bw * 0.6, yy - bh - s * 0.035, bw * 1.2, s * 0.015);
    yy -= bh + s * 0.02;
    jpRoof(c, x, yy + s * 0.005, s * 0.2 * k, s * 0.07 * k, { tile, ridgeHW: 0.1, flare: 0.2, snow: S.snow });
    yy -= s * 0.07 * k;
  }
  // sōrin spire with nine rings
  c.fillStyle = '#6a5a3a'; c.fillRect(x - s * 0.006, yy - s * 0.22, s * 0.012, s * 0.22);
  c.fillStyle = '#b8902c';
  for (let i = 0; i < 9; i++) { ellipse(c, x, yy - s * 0.03 - i * s * 0.018, s * 0.022 * (1 - i * 0.05), s * 0.005); c.fill(); }
  circle(c, x, yy - s * 0.23, s * 0.012); c.fill();
}

function teaHouse(c, T, R, S, U) {
  const { x, y, w } = T;
  const hh = w * 0.38;
  // stone plinth & shadow
  c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, x, y + U * 0.004, w * 0.62, U * 0.018); c.fill();
  c.fillStyle = '#9a968c'; c.fillRect(x - w * 0.5, y - hh * 0.1, w, hh * 0.1);
  // engawa (veranda)
  c.fillStyle = vgrad(c, y - hh * 0.16, y - hh * 0.1, [[0, '#a8805a'], [1, '#6a4a30']]);
  c.fillRect(x - w * 0.54, y - hh * 0.17, w * 1.08, hh * 0.07);
  c.strokeStyle = 'rgba(60,40,20,0.4)'; c.lineWidth = Math.max(0.5, U * 0.001);
  for (let i = 1; i < 14; i++) { c.beginPath(); c.moveTo(x - w * 0.54 + (i * w * 1.08) / 14, y - hh * 0.17); c.lineTo(x - w * 0.54 + (i * w * 1.08) / 14, y - hh * 0.1); c.stroke(); }
  // walls: posts, earthen wall, shoji
  const top = y - hh * 0.95, bot = y - hh * 0.17;
  c.fillStyle = vgrad(c, top, bot, [[0, '#d8be8e'], [1, '#c2a272']]);
  c.fillRect(x - w * 0.46, top, w * 0.92, bot - top);
  const nP = 4;
  for (let i = 0; i < nP; i++) {
    const px = x - w * 0.42 + (i * w * 0.84) / (nP - 1) - w * 0.01;
    if (i < nP - 1) {
      const sx = px + w * 0.02, sw = w * 0.84 / (nP - 1) - w * 0.02;
      if (i === 1) {
        // round window (marumado)
        const cx = sx + sw / 2, cy = top + (bot - top) * 0.45, r = Math.min(sw, bot - top) * 0.32;
        c.save(); circle(c, cx, cy, r); c.clip();
        shoji(c, cx - r, cy - r, r * 2, r * 2, { cols: 3, rows: 4, frame: '#5a3a24' });
        c.restore();
        c.strokeStyle = '#4a3020'; c.lineWidth = r * 0.12; circle(c, cx, cy, r); c.stroke();
      } else shoji(c, sx, top + (bot - top) * 0.08, sw, (bot - top) * 0.92, { cols: 2, rows: 5, frame: '#6a4a30', koshi: true });
    }
    c.fillStyle = hgrad(c, px, px + w * 0.02, [[0, '#4a3220'], [0.5, '#7a5a3a'], [1, '#3a2418']]);
    c.fillRect(px, top - hh * 0.04, w * 0.02, bot - top + hh * 0.06);
  }
  c.fillStyle = '#5a3a24'; c.fillRect(x - w * 0.48, top - hh * 0.04, w * 0.96, hh * 0.05);
  // thatched hip roof
  jpRoof(c, x, top - hh * 0.02, w * 0.6, hh * 0.62, { tile: '#7a6a50', ridgeHW: 0.4, flare: 0.08, snow: S.snow });
  // thatch texture
  c.save();
  c.strokeStyle = 'rgba(60,46,26,0.35)'; c.lineWidth = Math.max(0.5, U * 0.0012);
  c.beginPath();
  for (let i = 0; i < 70; i++) { const px = x + (R() - 0.5) * w * 1.0, py = top - hh * (0.1 + R() * 0.45); c.moveTo(px, py); c.lineTo(px + (px - x) * 0.04, py + hh * 0.06); }
  c.stroke();
  c.restore();
  // stepping stones
  c.fillStyle = '#8a867e';
  for (let i = 0; i < 3; i++) { ellipse(c, x - w * 0.1 + i * w * 0.12, y + U * 0.012 + i * U * 0.012, U * 0.02, U * 0.007); c.fill(); }
  return { win: [x - w * 0.42, top, w * 0.84, bot - top] };
}

function bambooFence(c, x0, x1, y, hh, R, U, S) {
  const post = U * 0.009;
  const col = S.id === 'autumn' ? '#c8b070' : '#b8a868';
  // dense vertical kenninji fence
  const n = Math.ceil((x1 - x0) / (U * 0.012));
  for (let i = 0; i < n; i++) {
    const px = x0 + i * (x1 - x0) / n;
    const hv = hh * (0.92 + R() * 0.1);
    c.fillStyle = hgrad(c, px, px + U * 0.012, [[0, shade(col, -0.35)], [0.4, shade(col, 0.15)], [1, shade(col, -0.3)]]);
    c.fillRect(px, y - hv, U * 0.0115, hv);
  }
  // horizontal split-bamboo battens with black cord ties
  for (const k of [0.25, 0.7]) {
    const yy = y - hh * k;
    c.fillStyle = vgrad(c, yy - U * 0.006, yy + U * 0.006, [[0, shade(col, 0.2)], [1, shade(col, -0.45)]]);
    c.fillRect(x0, yy - U * 0.006, x1 - x0, U * 0.012);
    c.fillStyle = '#1a1410';
    for (let px = x0 + U * 0.04; px < x1; px += U * 0.08) { c.fillRect(px, yy - U * 0.008, U * 0.006, U * 0.016); }
  }
  // posts
  for (let px = x0 + U * 0.02; px < x1; px += U * 0.22) {
    c.fillStyle = hgrad(c, px - post, px + post, [[0, '#4a3826'], [0.5, '#8a6a48'], [1, '#3a2a1a']]);
    c.fillRect(px - post, y - hh * 1.08, post * 2, hh * 1.08);
  }
  // top cap
  c.fillStyle = vgrad(c, y - hh * 1.04, y - hh * 0.96, [[0, '#7a5e3a'], [1, '#3a2a1a']]);
  c.fillRect(x0, y - hh * 1.03, x1 - x0, hh * 0.07);
  if (S.snow) { c.fillStyle = '#f4f8ff'; for (let px = x0; px < x1; px += U * 0.03) { ellipse(c, px, y - hh * 1.04, U * 0.022, U * 0.006); c.fill(); } }
}

function bridgeShape(c, B, U, mirror = false) {
  const { x0, x1, y, rise } = B;
  const cx = (x0 + x1) / 2;
  const deckY = (u) => y - Math.sin(u * Math.PI) * rise; // u 0..1
  const sgn = mirror ? -1 : 1;
  const Y = (v) => (mirror ? 2 * y - v : v);
  const red = '#d23c24', redD = '#8a1e12';
  // arch underside / beam
  c.beginPath();
  c.moveTo(x0, Y(y + U * 0.01));
  for (let i = 0; i <= 20; i++) { const u = i / 20; c.lineTo(lerp(x0, x1, u), Y(deckY(u))); }
  c.lineTo(x1, Y(y + U * 0.01));
  for (let i = 20; i >= 0; i--) { const u = i / 20; c.lineTo(lerp(x0, x1, u), Y(deckY(u) + U * 0.022 + Math.sin(u * Math.PI) * rise * 0.05)); }
  c.closePath();
  c.fillStyle = vgrad(c, Y(y - rise), Y(y + U * 0.03), [[0, '#6a4a32'], [1, '#3a2618']]);
  c.fill();
  // red fascia board
  c.beginPath();
  for (let i = 0; i <= 20; i++) { const u = i / 20; const px = lerp(x0, x1, u), py = Y(deckY(u)); i ? c.lineTo(px, py) : c.moveTo(px, py); }
  for (let i = 20; i >= 0; i--) { const u = i / 20; c.lineTo(lerp(x0, x1, u), Y(deckY(u) + U * 0.012 * sgn * sgn)); }
  c.closePath(); c.fillStyle = red; c.fill();
  // piers
  c.fillStyle = shade(redD, -0.2);
  for (const u of [0.18, 0.38, 0.62, 0.82]) {
    const px = lerp(x0, x1, u), top = deckY(u) + U * 0.012;
    c.fillRect(px - U * 0.004, Math.min(Y(top), Y(y + U * 0.05)), U * 0.008, Math.abs(Y(y + U * 0.05) - Y(top)));
  }
  // railing: posts + two rails
  const railH = U * 0.032;
  c.strokeStyle = red; c.lineWidth = Math.max(1, U * 0.0045); c.lineCap = 'round';
  for (const k of [1, 0.55]) {
    c.beginPath();
    for (let i = 0; i <= 20; i++) { const u = i / 20; const px = lerp(x0, x1, u), py = Y(deckY(u) - railH * k); i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.stroke();
  }
  c.lineWidth = Math.max(1, U * 0.004);
  c.strokeStyle = redD;
  c.beginPath();
  for (let i = 0; i <= 10; i++) { const u = i / 10; const px = lerp(x0, x1, u); c.moveTo(px, Y(deckY(u))); c.lineTo(px, Y(deckY(u) - railH)); }
  c.stroke();
  // giboshi (onion caps) on the end posts, brass
  if (!mirror) {
    for (const u of [0, 1, 0.5]) {
      const px = lerp(x0, x1, u), py = deckY(u) - railH;
      c.fillStyle = shade(red, -0.1); c.fillRect(px - U * 0.005, py, U * 0.01, railH);
      const g = c.createRadialGradient(px - U * 0.003, py - U * 0.008, 0, px, py - U * 0.006, U * 0.01);
      g.addColorStop(0, '#fff0b0'); g.addColorStop(1, '#a87a1a');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(px, py - U * 0.02); c.quadraticCurveTo(px + U * 0.01, py - U * 0.01, px + U * 0.007, py); c.lineTo(px - U * 0.007, py); c.quadraticCurveTo(px - U * 0.01, py - U * 0.01, px, py - U * 0.02); c.fill();
    }
    // light on the rail
    c.strokeStyle = 'rgba(255,200,170,0.5)'; c.lineWidth = Math.max(0.5, U * 0.0015);
    c.beginPath();
    for (let i = 0; i <= 20; i++) { const u = i / 20; const px = lerp(x0, x1, u), py = deckY(u) - railH - U * 0.0015; i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.stroke();
  }
  void cx;
}

function iris(c, x, y, s, R, S) {
  c.strokeStyle = shade(S.leaf, -0.1); c.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (R() - 0.5) * 0.7, l = s * (0.6 + R() * 0.5);
    c.fillStyle = shade(S.leaf, (R() - 0.5) * 0.3);
    limb(c, x + (R() - 0.5) * s * 0.2, y, x + Math.cos(a) * l, y + Math.sin(a) * l, s * 0.06, s * 0.01, (R() - 0.5) * s * 0.1); c.fill();
  }
  if (S.id === 'summer' || S.id === 'spring') {
    for (let i = 0; i < 3; i++) {
      const fx = x + (R() - 0.5) * s * 0.5, fy = y - s * (0.6 + R() * 0.35), r = s * 0.09;
      c.fillStyle = S.id === 'summer' ? '#6a3ac8' : '#f2e8ff';
      for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k - 1) * 1.3; ellipse(c, fx + Math.cos(a) * r, fy + Math.sin(a) * r * 0.8 + r * 0.6, r * 0.9, r * 0.45, a); c.fill(); }
      c.fillStyle = '#f2c83a'; circle(c, fx, fy + r * 0.3, r * 0.22); c.fill();
    }
  }
}

function lilyPads(c, P, R, S, U) {
  if (S.snow) return;
  for (let i = 0; i < 9; i++) {
    const a = R() * TAU, d = 0.45 + R() * 0.45;
    const x = P.x + Math.cos(a) * P.rx * d, y = P.y + Math.sin(a) * P.ry * d;
    if (Math.abs(x - (P.x - P.rx * 0.1)) < P.rx * 0.5 && y < P.y) continue;
    const r = U * (0.014 + R() * 0.012);
    c.fillStyle = S.id === 'autumn' ? '#8a8a3a' : '#3f8a3a';
    c.beginPath(); c.ellipse(x, y, r, r * 0.38, 0, 0.3, TAU - 0.1); c.lineTo(x, y); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = Math.max(0.5, U * 0.001); c.stroke();
    if (S.id === 'summer' && R() < 0.5) {
      // lotus flower
      const fx = x + r * 0.2, fy = y - r * 0.15;
      for (let k = 0; k < 5; k++) { const ang = -Math.PI / 2 + (k - 2) * 0.45; c.fillStyle = k % 2 ? '#ffc8dc' : '#f890b8'; ellipse(c, fx + Math.cos(ang) * r * 0.25, fy + Math.sin(ang) * r * 0.3, r * 0.16, r * 0.34, ang + Math.PI / 2); c.fill(); }
    }
  }
}

function karesansui(c, L, R, S, U) {
  const G = L.gravel;
  const base = S.snow ? '#eef2f8' : '#ddd6c6';
  // gravel bed with soft left fade
  c.save();
  c.beginPath();
  c.moveTo(G.x0 + U * 0.1, G.y0); c.lineTo(G.x1, G.y0); c.lineTo(G.x1, G.y1); c.lineTo(G.x0 - U * 0.1, G.y1); c.closePath();
  c.fillStyle = vgrad(c, G.y0, G.y1, [[0, shade(base, -0.06)], [1, shade(base, 0.04)]]);
  c.fill();
  c.clip();
  // speckle
  for (let i = 0; i < 600; i++) {
    c.fillStyle = R() < 0.5 ? 'rgba(120,110,95,0.25)' : 'rgba(255,255,255,0.35)';
    c.fillRect(lerp(G.x0 - U * 0.1, G.x1, R()), lerp(G.y0, G.y1, R()), U * 0.0016, U * 0.0016);
  }
  // raked lines (perspective spacing) with rings around rocks (evenodd clip)
  c.save();
  c.beginPath(); c.rect(G.x0 - U * 0.2, G.y0, G.x1 - G.x0 + U * 0.3, G.y1 - G.y0);
  for (const r of L.rocks) c.ellipse(r.x, r.y, r.r * 2.4, r.r * 0.85, 0, 0, TAU);
  c.clip('evenodd');
  for (let i = 0; i < 26; i++) {
    const u = Math.pow(i / 26, 1.35);
    const yy = lerp(G.y0 + U * 0.006, G.y1, u);
    c.beginPath();
    for (let x = G.x0 - U * 0.2; x <= G.x1 + 4; x += U * 0.02) c.lineTo(x, yy + Math.sin(x / (U * 0.09) + i * 0.4) * U * 0.004 * (0.5 + u));
    c.strokeStyle = 'rgba(110,98,80,0.35)'; c.lineWidth = Math.max(0.6, U * 0.0022 * (0.5 + u)); c.stroke();
    c.translate(0, -U * 0.0022);
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = Math.max(0.5, U * 0.0014 * (0.5 + u)); c.stroke();
    c.translate(0, U * 0.0022);
  }
  c.restore();
  for (const r of L.rocks) {
    for (let k = 1; k <= 4; k++) {
      const rx = r.r * (0.95 + k * 0.36), ry = r.r * (0.3 + k * 0.13);
      c.strokeStyle = 'rgba(110,98,80,0.38)'; c.lineWidth = Math.max(0.6, U * 0.0022);
      ellipse(c, r.x, r.y + U * 0.002, rx, ry); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = Math.max(0.5, U * 0.0014);
      ellipse(c, r.x, r.y, rx, ry); c.stroke();
    }
  }
  c.restore();
  // stone kerb along the far edge
  c.fillStyle = '#6e6a62';
  for (let x = G.x0 + U * 0.1; x < G.x1; x += U * 0.026) { roundRect(c, x, G.y0 - U * 0.006, U * 0.024, U * 0.009, U * 0.003); c.fill(); }
  // rocks
  for (const r of L.rocks) {
    mossRock(c, r.x, r.y + r.r * 0.15, r.r * 1.15, r.r * 1.05, R, S, { stone: '#7e7c76' });
    mossRock(c, r.x + r.r * 0.9, r.y + r.r * 0.3, r.r * 0.55, r.r * 0.45, R, S, { stone: '#8e8a80' });
  }
}

function stonePath(c, L, R, S, U) {
  const { w, h, pathTop } = L;
  const ground = S.snow ? '#e6ecf4' : shade(S.moss, -0.15);
  c.fillStyle = vgrad(c, pathTop, h, [[0, ground], [1, shade(ground, -0.25)]]);
  c.fillRect(0, pathTop, w, h - pathTop);
  // nobedan: cut granite slabs mixed with river stones
  const y0 = pathTop + U * 0.012, y1 = Math.min(h - U * 0.01, pathTop + (h - pathTop) * 0.78);
  let x = -U * 0.02;
  while (x < w) {
    const sw = U * (0.06 + R() * 0.09);
    if (R() < 0.6) {
      const g = c.createLinearGradient(0, y0, 0, y1);
      const sc = S.snow ? '#c8ccd2' : mix('#a8a49a', '#8a8478', R());
      g.addColorStop(0, shade(sc, 0.15)); g.addColorStop(1, shade(sc, -0.25));
      c.fillStyle = g;
      roundRect(c, x, y0 + (R() - 0.5) * U * 0.004, sw, y1 - y0, U * 0.006); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x + U * 0.004, y0 + U * 0.003, sw - U * 0.008, U * 0.003);
      for (let k = 0; k < 6; k++) { c.fillStyle = 'rgba(60,55,50,0.25)'; c.fillRect(x + R() * sw, y0 + R() * (y1 - y0), U * 0.002, U * 0.002); }
    } else {
      // cobble cluster
      for (let k = 0; k < 7; k++) {
        const px = x + R() * sw, py = lerp(y0, y1, R()), r = U * (0.008 + R() * 0.008);
        c.fillStyle = vgrad(c, py - r, py + r, [[0, '#b8b2a4'], [1, '#6a665e']]);
        ellipse(c, px, py, r * 1.2, r * 0.8); c.fill();
      }
    }
    x += sw + U * 0.006;
  }
  if (S.snow) {
    c.fillStyle = 'rgba(244,248,255,0.85)';
    for (let i = 0; i < 40; i++) { ellipse(c, R() * w, y0 + R() * (y1 - y0), U * (0.01 + R() * 0.03), U * 0.004); c.fill(); }
  }
  // moss edge
  const mc = S.snow ? ['#f4f8ff', '#dfe8f2'] : [S.moss, shade(S.moss, 0.15), shade(S.moss, -0.2)];
  for (let x2 = 0; x2 < w; x2 += U * 0.03) foliage(c, x2, pathTop + U * 0.004, U * 0.03, U * 0.008, R, mc, 5, { size: 0.5 });
}

function shishiStatic(c, Sh, R, S, U) {
  const { x, y, s } = Sh;
  // basin rocks
  mossRock(c, x + s * 0.12, y, s * 0.28, s * 0.14, R, S, { stone: '#7a7870' });
  // supports (two short bamboo posts with crossbar pin)
  for (const dx of [-0.02, 0.06]) bamboo(c, x + s * dx, y - s * 0.05, s * 0.3, s * 0.035, R, { col: '#b8a060', leaves: false });
  // kakei: feed pipe from the left, angled, on a crossed support
  bamboo(c, x - s * 0.42, y - s * 0.02, s * 0.6, s * 0.032, R, { col: '#9a8a50', leaves: false, lean: 0.05 });
  c.save();
  c.translate(x - s * 0.4, y - s * 0.56); c.rotate(0.12);
  c.fillStyle = vgrad(c, -s * 0.03, s * 0.03, [[0, '#d8c070'], [1, '#7a6a30']]);
  c.fillRect(0, -s * 0.024, s * 0.44, s * 0.05);
  c.fillStyle = '#4a4020'; ellipse(c, s * 0.44, 0, s * 0.012, s * 0.024); c.fill();
  c.restore();
}

// ---------------------------------------------------------------- land painting

function paintLand(c, L, R, M, S, q) {
  const { w, h, U, hzn } = L;
  // distant mountains with Fuji
  mountains(c, 0, w, hzn - U * 0.005, U * 0.13, R, { fuji: { x: w * 0.82, w: U * 0.42 }, cols: ['#a6b8d0', '#8aa2bc', '#6f8ca4'] });
  // far tree line
  const tl = S.snow ? ['#c8d4de', '#aebccb'] : [shade(S.leaf, -0.2), shade(S.leaf, -0.35), mix(S.leaf, '#8aa0b0', 0.4)];
  for (let x = -U * 0.05; x < w + U * 0.05; x += U * 0.045) foliage(c, x, hzn - U * 0.01, U * 0.05, U * 0.03, R, tl, 6, { size: 0.45 });
  pagoda(c, L.pagoda, R, S);
  mist(c, 0, hzn - U * 0.01, w, U * 0.03, '#ffffff', 0.35);
  // ground plane: moss lawn
  const lawn = S.snow ? '#eef3f9' : S.grass;
  c.fillStyle = vgrad(c, hzn, h, [[0, mix(lawn, '#9ab0c0', 0.25)], [0.3, lawn], [1, shade(lawn, -0.25)]]);
  c.fillRect(0, hzn - U * 0.004, w, h - hzn);
  // moss texture dabs
  for (let i = 0; i < 260 * (q ? 1 : 0.4); i++) {
    const y = lerp(hzn, h, Math.pow(R(), 0.8));
    const k = (y - hzn) / (h - hzn);
    c.fillStyle = rgba(R() < 0.5 ? shade(lawn, 0.12) : shade(lawn, -0.15), 0.5);
    ellipse(c, R() * w, y, U * (0.006 + k * 0.02), U * (0.002 + k * 0.006)); c.fill();
  }
  // soft shade near the fence and under the big trees
  c.fillStyle = vgrad(c, hzn + U * 0.07, hzn + U * 0.16, [[0, 'rgba(20,40,20,0.28)'], [1, 'rgba(20,40,20,0)']]);
  c.fillRect(0, hzn + U * 0.07, w, U * 0.09);
  c.fillStyle = 'rgba(20,40,30,0.22)';
  ellipse(c, L.sakura.x + U * 0.15, L.sakura.y + U * 0.02, U * 0.35, U * 0.04); c.fill();
  ellipse(c, L.pineT.x - U * 0.12, L.pineT.y + U * 0.01, U * 0.3, U * 0.035); c.fill();
  // background maples behind the fence
  const mR = rng(91);
  const S2 = { ...S, maple: S.maple.map((m) => mix(m, '#7a90a0', 0.28)) };
  for (const fx of [0.14, 0.3, 0.7, 0.9]) blossomTree(c, w * fx + (mR() - 0.5) * U * 0.1, hzn + U * 0.05, U * (0.17 + mR() * 0.06), R, S2, 'maple', { q: q > 1 ? 1 : 0 });
  mist(c, 0, hzn + U * 0.02, w, U * 0.05, '#e8f0f0', 0.3);
  // bamboo grove at the far left
  for (let i = 0; i < 9; i++) bamboo(c, U * 0.005 + i * U * 0.032 + R() * U * 0.01, hzn + U * 0.06, U * (0.4 + R() * 0.25), U * (0.009 + R() * 0.004), R, { col: S.snow ? '#8aa070' : '#6aa048', leafCol: S.snow ? '#7a9060' : S.leaf, lean: (R() - 0.5) * 0.06, nLeaves: 12 });
  teaHouse(c, L.tea, R, S, U);
}

function paintNear(c, L, R, M, S, q) {
  const { w, h, U, hzn } = L;
  bambooFence(c, -U * 0.02, w + U * 0.02, hzn + U * 0.075, U * 0.06, R, U, S);
  // cherry tree on the far pond bank
  blossomTree(c, L.sakura.x, L.sakura.y, L.sakura.s, R, S, 'sakura', { limbs: 5, width: 2.4, lean: 0.4, q });
  // pond: rock edging, water, reflections
  const P = L.pond;
  c.save();
  pondPath(c, P, 1.08);
  c.fillStyle = '#6a665c'; c.fill();
  c.restore();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + R() * 0.1;
    const rx = P.x + Math.cos(a) * P.rx * 1.02, ry = P.y + Math.sin(a) * P.ry * 1.04;
    const r = U * (0.012 + R() * 0.014);
    c.fillStyle = vgrad(c, ry - r, ry + r, [[0, '#a8a498'], [1, '#55524a']]);
    ellipse(c, rx, ry, r * 1.4, r * 0.75); c.fill();
    if (S.snow) { c.fillStyle = '#f4f8ff'; ellipse(c, rx, ry - r * 0.4, r * 1.1, r * 0.3); c.fill(); }
  }
  c.save();
  pondPath(c, P);
  c.clip();
  const wtop = S.snow ? '#9ab8cc' : '#5f9ab0';
  c.fillStyle = vgrad(c, P.y - P.ry, P.y + P.ry, [[0, shade(wtop, 0.2)], [0.5, wtop], [1, shade(wtop, -0.45)]]);
  c.fillRect(P.x - P.rx * 1.3, P.y - P.ry * 1.3, P.rx * 2.6, P.ry * 2.6);
  // sky reflection streaks
  for (let i = 0; i < 10; i++) { c.fillStyle = 'rgba(255,255,255,0.12)'; ellipse(c, P.x + (R() - 0.5) * P.rx * 1.6, P.y + (R() - 0.5) * P.ry * 1.4, P.rx * (0.2 + R() * 0.3), U * 0.003); c.fill(); }
  // bridge reflection
  c.globalAlpha = 0.22;
  bridgeShape(c, L.bridge, U, true);
  c.globalAlpha = 1;
  // dark depth gradient near the far bank (shade of the bank)
  c.fillStyle = vgrad(c, P.y - P.ry, P.y - P.ry * 0.4, [[0, 'rgba(20,40,40,0.45)'], [1, 'rgba(20,40,40,0)']]);
  c.fillRect(P.x - P.rx * 1.3, P.y - P.ry * 1.2, P.rx * 2.6, P.ry * 0.9);
  lilyPads(c, P, R, S, U);
  if (S.snow) {
    // ice sheets at the edge
    c.fillStyle = 'rgba(235,245,255,0.55)';
    for (let i = 0; i < 8; i++) { const a = R() * TAU; ellipse(c, P.x + Math.cos(a) * P.rx * 0.9, P.y + Math.sin(a) * P.ry * 0.85, P.rx * 0.3, P.ry * 0.18, a * 0.2); c.fill(); }
  }
  c.restore();
  // lantern on the far bank, irises at the edges
  stoneLantern(c, L.lantern1.x, L.lantern1.y, L.lantern1.s, R, S);
  iris(c, P.x + P.rx * 0.75, P.y + P.ry * 0.6, U * 0.07, R, S);
  iris(c, P.x - P.rx * 0.55, P.y + P.ry * 0.9, U * 0.06, R, S);
  iris(c, P.x + P.rx * 0.95, P.y - P.ry * 0.1, U * 0.05, R, S);
  bridgeShape(c, L.bridge, U);
  // gravel garden on the right
  karesansui(c, L, R, S, U);
  // tsukubai (stone wash basin) by the gravel
  const tb = { x: L.lantern2.x - U * 0.14, y: L.pathTop - U * 0.01 };
  c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, tb.x, tb.y, U * 0.05, U * 0.01); c.fill();
  c.fillStyle = vgrad(c, tb.y - U * 0.05, tb.y, [[0, '#a29e94'], [1, '#5e5a52']]);
  roundRect(c, tb.x - U * 0.04, tb.y - U * 0.05, U * 0.08, U * 0.05, U * 0.015); c.fill();
  c.fillStyle = S.snow ? '#e8f0f8' : '#4a7a8a'; ellipse(c, tb.x, tb.y - U * 0.048, U * 0.03, U * 0.007); c.fill();
  c.fillStyle = '#c8a050'; c.fillRect(tb.x - U * 0.03, tb.y - U * 0.058, U * 0.035, U * 0.004);
  // pine and the big lantern
  pine(c, L.pineT.x, L.pineT.y, L.pineT.s, R, S, { lean: -0.3, pads: 7, q, flip: true });
  stoneLantern(c, L.lantern2.x, L.lantern2.y, L.lantern2.s, R, S);
  // front stone path, shishi-odoshi
  stonePath(c, L, R, S, U);
  shishiStatic(c, L.shishi, R, S, U);
  // low shrubs (azalea balls, karikomi) at the path ends
  const az = S.id === 'spring' ? ['#e8508a', '#f070a0', '#c83a70'] : S.snow ? ['#f4f8ff', '#dfe8f2'] : S.id === 'autumn' ? ['#a8582a', '#c87a3a', '#6a5a2a'] : [shade(S.leaf, -0.1), S.leaf, S.leafL];
  foliage(c, w - U * 0.03, L.pathTop - U * 0.01, U * 0.08, U * 0.05, R, [shade(S.leaf, -0.3), shade(S.leaf, -0.1)], 30, { size: 0.35 });
  foliage(c, w - U * 0.03, L.pathTop - U * 0.02, U * 0.07, U * 0.04, R, az, 26, { size: 0.3, light: 0.3 });
  foliage(c, L.shishi.x + U * 0.22, L.pathTop - U * 0.008, U * 0.06, U * 0.035, R, az, 22, { size: 0.3, light: 0.3 });
}

// ---------------------------------------------------------------- lights (after grading)

function lights(ctx, L, M, S, R) {
  const { U } = L;
  const k = M.lamp;
  if (k < 0.3) return;
  const col = M.id === 'boss' ? '#ff5a2a' : M.id === 'cosmic' ? '#ffd8a0' : '#ffc060';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const Ln of [L.lantern1, L.lantern2]) {
    const fx = Ln.x, fy = Ln.y - Ln.s * 0.68;
    sglow(ctx, fx, fy, Ln.s * 1.6, col, 0.55 * k);
    sglow(ctx, fx, fy, Ln.s * 0.25, '#fff2c0', 0.9 * k);
    ctx.fillStyle = rgba('#fff0c0', 0.85 * k); ctx.fillRect(fx - Ln.s * 0.065, Ln.y - Ln.s * 0.745, Ln.s * 0.13, Ln.s * 0.12);
  }
  // reflection of the pond lantern
  const P = L.pond, l1 = L.lantern1;
  ctx.save(); pondPath(ctx, P); ctx.clip();
  sglow(ctx, l1.x, l1.y + l1.s * 0.5, l1.s * 0.8, col, 0.45 * k, 1.6);
  ctx.restore();
  ctx.restore();
  void S; void R;
}

function teaLights(ctx, L, M) {
  const k = M.lamp;
  if (k < 0.3) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // tea house shoji glow
  const T = L.tea, hh = T.w * 0.38;
  sglow(ctx, T.x, T.y - hh * 0.5, T.w * 0.7, '#ffb050', 0.3 * k, 0.5, 1);
  ctx.fillStyle = rgba('#ffc870', 0.45 * k);
  const top = T.y - hh * 0.95, bot = T.y - hh * 0.17;
  for (let i = 0; i < 3; i++) {
    const px = T.x - T.w * 0.42 + (i * T.w * 0.84) / 3 - T.w * 0.01;
    const sx = px + T.w * 0.02, sw = T.w * 0.84 / 3 - T.w * 0.02;
    if (i === 1) { const r = Math.min(sw, bot - top) * 0.32; circle(ctx, sx + sw / 2, top + (bot - top) * 0.45, r); ctx.fill(); }
    else ctx.fillRect(sx, top + (bot - top) * 0.08, sw, (bot - top) * 0.92 * 0.84);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- foreground canopy (cached)

function frontBranch(w, h, M, S, seed, dpr) {
  const U = Math.min(w, h);
  const cw = U * 0.62, ch = U * 0.36;
  return cached(`gfront|${w}|${h}|${M.id}|${S.id}|${seed}|${dpr}`, cw, ch, dpr, (x) => {
    const R = rng(seed * 17 + 5);
    // sakura (or seasonal) branch entering from the top-left corner
    const bark = '#3a2626';
    const tips = branches(x, -U * 0.02, U * 0.03, 0.35, U * 0.2, U * 0.032, 3, R, bark, { spread: 0.5, light: 'rgba(255,255,255,0.08)' });
    if (S.bare) {
      x.fillStyle = '#f6faff';
      for (const tp of tips) { ellipse(x, tp.x, tp.y - U * 0.003, U * 0.016, U * 0.005, tp.a); x.fill(); }
      x.fillStyle = '#e04a6a';
      for (let i = 0; i < 12; i++) { const tp = tips[i % tips.length]; circle(x, tp.x + (R() - 0.5) * U * 0.03, tp.y + (R() - 0.5) * U * 0.02, U * 0.004); x.fill(); }
    } else {
      const cols = S.id === 'autumn' ? S.maple : S.sakura;
      for (const tp of tips) foliage(x, tp.x, tp.y + U * 0.01, U * 0.05, U * 0.035, R, cols.map((c) => shade(c, -0.25)), 10, { size: 0.35 });
      for (const tp of tips) {
        foliage(x, tp.x, tp.y, U * 0.045, U * 0.032, R, cols, 18, { size: 0.28, light: 0.3 });
        if (S.id === 'spring') {
          // individual five-petal blossoms
          for (let k = 0; k < 5; k++) {
            const bx = tp.x + (R() - 0.5) * U * 0.07, by = tp.y + (R() - 0.5) * U * 0.05, r = U * 0.007;
            x.fillStyle = k % 2 ? '#fff4f8' : '#ffc8da';
            for (let p = 0; p < 5; p++) { const a = (p / 5) * TAU + k; ellipse(x, bx + Math.cos(a) * r, by + Math.sin(a) * r, r * 0.75, r * 0.55, a); x.fill(); }
            x.fillStyle = '#d84a70'; circle(x, bx, by, r * 0.35); x.fill();
          }
        }
        if (S.id === 'autumn') for (let k = 0; k < 4; k++) { x.fillStyle = cols[k % cols.length]; const a = R() * TAU; const pX = tp.x + Math.cos(a) * U * 0.04, pY = tp.y + Math.sin(a) * U * 0.03; x.save(); x.translate(pX, pY); x.rotate(R() * TAU); x.beginPath(); for (let p = 0; p < 10; p++) { const rr = p % 2 ? U * 0.004 : U * 0.011; const aa = (p / 10) * TAU; x.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } x.fill(); x.restore(); }
      }
    }
    gradeCtx(x, M, 0.92);
  });
}

// ---------------------------------------------------------------- module

export default {
  id: 'garden',
  name: { en: 'Japanese Garden', sv: 'Japansk trädgård' },
  palette: { bg: '#1f3326', accent: '#e94b3c', ink: '#fffaf0', panel: '#f6efe0' },
  musicStyle: 'garden',

  drawBack(ctx, w, h, o = {}) {
    const M = moodOf(o), S = seasonOf(o), L = layout(w, h), seed = o.seed || 1;
    const q = o.quality == null ? 2 : o.quality;
    const U = L.U;
    const R = rng(seed * 733 + 2);
    const sun = M.id === 'dusk' ? { x: w * 0.7, y: L.hzn - U * 0.12 } : { x: w * 0.76, y: h * 0.12 };
    skyJP(ctx, 0, 0, w, L.hzn + U * 0.02, M.id, seed, { U, sun });
    graded(ctx, w, h, M, (c) => paintLand(c, L, R, M, S, q), M.id === 'dusk' ? 0.9 : 1);
    teaLights(ctx, L, M);
    graded(ctx, w, h, M, (c) => paintNear(c, L, R, M, S, q), M.id === 'dusk' ? 0.9 : 1);
    lights(ctx, L, M, S, R);
    if (M.id === 'day') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; sglow(ctx, w * 0.8, 0, U * 1.1, '#fff0c0', 0.22, 1, 1); ctx.restore(); }
    moodFinish(ctx, w, h, M, seed, { vig: M.id === 'day' ? 0.22 : 0.45 });
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const M = moodOf(o), S = seasonOf(o), L = layout(w, h), U = L.U, seed = o.seed || 1;
    const q = o.quality == null ? 2 : o.quality;
    const wind = M.id === 'storm' ? 2.5 : 1;
    if (M.id === 'storm') {
      const f = flash(t, seed);
      if (f > 0.05) drawBolt(ctx, boltPoints(t, w * 0.78, 0, L.hzn * 0.9, seed), f, U);
    }
    if (M.id === 'day' || M.id === 'dusk') birds(ctx, w, h, t, U, seed, 4, { y0: 0.06, hh: 0.15, col: M.id === 'dusk' ? 'rgba(50,20,40,0.7)' : 'rgba(40,40,50,0.6)' });
    // pond: koi, ripples, glints
    const P = L.pond;
    ctx.save();
    pondPath(ctx, P); ctx.clip();
    const dim = { day: 0, dusk: -0.15, night: -0.55, storm: -0.35, boss: -0.4, cosmic: -0.45 }[M.id];
    {
      const nK = q === 0 ? 4 : 7;
      const KC = [['#fff8f0', '#e8401c'], ['#f2a030', '#f2a030'], ['#ffffff', '#1a1a1a'], ['#e8401c', '#fff2e8'], ['#fff6e0', '#f2c040'], ['#ffffff', '#e8401c'], ['#3a3a44', '#f0a040']];
      for (let i = 0; i < nK; i++) {
        const sp = 0.12 + (i % 3) * 0.04, ph = i * 1.9;
        const a = t * sp * (i % 2 ? 1 : -1) + ph;
        const rx = P.rx * (0.35 + (i % 4) * 0.12), ry = P.ry * (0.3 + (i % 3) * 0.15);
        const x = P.x + Math.cos(a) * rx + noise1(t * 0.3 + i, 2) * P.rx * 0.08;
        const y = P.y + Math.sin(a) * ry + P.ry * 0.12;
        const dx = -Math.sin(a) * rx * (i % 2 ? 1 : -1), dy = Math.cos(a) * ry * (i % 2 ? 1 : -1);
        const ang = Math.atan2(dy, dx);
        const s = U * (0.022 + (i % 3) * 0.005);
        const wig = Math.sin(t * 6 + i) * 0.35;
        ctx.save();
        ctx.translate(x, y); ctx.scale(1, 0.55); ctx.rotate(ang);
        ctx.globalAlpha = (S.snow ? 0.55 : 0.92) * (M.dark > 0.4 ? 0.7 : 1);
        // shadow
        ctx.fillStyle = 'rgba(0,20,30,0.25)'; ellipse(ctx, -s * 0.1, s * 0.35, s * 1.0, s * 0.3); ctx.fill();
        const [c1, c2] = KC[i % KC.length];
        // tail
        ctx.fillStyle = shade(c1, dim);
        ctx.beginPath(); ctx.moveTo(-s * 0.8, 0);
        ctx.quadraticCurveTo(-s * 1.2, -s * 0.1 + wig * s * 0.3, -s * 1.45, -s * 0.35 + wig * s * 0.5);
        ctx.quadraticCurveTo(-s * 1.25, wig * s * 0.4, -s * 1.45, s * 0.35 + wig * s * 0.5);
        ctx.quadraticCurveTo(-s * 1.2, s * 0.1 + wig * s * 0.3, -s * 0.8, 0); ctx.fill();
        // pectoral fins
        ctx.fillStyle = rgba(shade(c1, dim), 0.8);
        ellipse(ctx, s * 0.25, -s * 0.3, s * 0.22, s * 0.1, -0.8 + wig * 0.3); ctx.fill();
        ellipse(ctx, s * 0.25, s * 0.3, s * 0.22, s * 0.1, 0.8 - wig * 0.3); ctx.fill();
        // body
        ctx.beginPath();
        ctx.moveTo(s * 0.9, 0);
        ctx.bezierCurveTo(s * 0.8, -s * 0.3, s * 0.1, -s * 0.32, -s * 0.85, -s * 0.05 + wig * s * 0.15);
        ctx.lineTo(-s * 0.85, s * 0.05 + wig * s * 0.15);
        ctx.bezierCurveTo(s * 0.1, s * 0.32, s * 0.8, s * 0.3, s * 0.9, 0);
        ctx.fillStyle = shade(c1, dim); ctx.fill();
        ctx.save(); ctx.clip();
        ctx.fillStyle = shade(c2, dim);
        ellipse(ctx, s * 0.35, -s * 0.05, s * 0.28, s * 0.2, 0.3); ctx.fill();
        ellipse(ctx, -s * 0.25, s * 0.08, s * 0.25, s * 0.16, -0.2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ellipse(ctx, s * 0.2, -s * 0.12, s * 0.5, s * 0.06); ctx.fill();
        ctx.restore();
        ctx.restore();
      }
    }
    // ripples (rain uses more)
    const nr = M.id === 'storm' ? 14 : 6;
    const RP = parts('gripple', nr, 3, seed);
    ctx.lineWidth = Math.max(0.6, U * 0.0015);
    for (let i = 0; i < nr; i++) {
      const per = M.id === 'storm' ? 1.2 : 4 + RP[i * 3] * 3;
      const ph = ((t + RP[i * 3 + 1] * per) % per) / per;
      const kk = Math.floor((t + RP[i * 3 + 1] * per) / per);
      const R2 = rng(kk * 13 + i * 7 + seed);
      const x = P.x + (R2() - 0.5) * P.rx * 1.4, y = P.y + (R2() - 0.5) * P.ry * 1.2;
      const r = U * 0.05 * ph;
      ctx.strokeStyle = `rgba(230,245,255,${(1 - ph) * 0.45})`;
      ellipse(ctx, x, y, r, r * 0.32); ctx.stroke();
      if (ph < 0.6) { ellipse(ctx, x, y, r * 0.55, r * 0.18); ctx.stroke(); }
    }
    // glints
    if (M.id === 'day' || M.id === 'dusk') {
      ctx.globalCompositeOperation = 'lighter';
      const GP = parts('gglint', 14, 3, seed);
      ctx.fillStyle = M.id === 'dusk' ? '#ffb070' : '#ffffff';
      for (let i = 0; i < 14; i++) {
        const a = Math.max(0, Math.sin(t * (1.5 + GP[i * 3 + 2] * 2) + i * 2.7));
        ctx.globalAlpha = a * 0.6;
        const gx = P.x + (GP[i * 3] - 0.5) * P.rx * 1.5 + Math.sin(t * 0.5 + i) * U * 0.01, gy = P.y + (GP[i * 3 + 1] - 0.5) * P.ry * 1.3;
        ctx.fillRect(gx - U * 0.012 * a, gy, U * 0.024 * a, Math.max(1, U * 0.0018));
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    // shishi-odoshi: water stream and the tipping bamboo
    const Sh = L.shishi, s = Sh.s;
    const per = 6.5, ph = (t % per) / per;
    let ang;
    if (ph < 0.82) ang = -0.42 + 0.14 * Math.pow(ph / 0.82, 2);
    else if (ph < 0.86) ang = lerp(-0.28, 0.5, (ph - 0.82) / 0.04);
    else { const u = (ph - 0.86) / 0.14; ang = lerp(0.5, -0.42, Math.min(1, u * 2.2)) + Math.sin(u * 18) * 0.08 * Math.exp(-u * 6); }
    const px = Sh.x + s * 0.02, py = Sh.y - s * 0.3;
    const dimS = dim * 0.8;
    // water from the kakei
    const sx = Sh.x - s * 0.4 + Math.cos(0.12) * s * 0.44, sy = Sh.y - s * 0.56 + Math.sin(0.12) * s * 0.44;
    ctx.strokeStyle = 'rgba(200,230,255,0.75)'; ctx.lineWidth = Math.max(1, U * 0.0025);
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + s * 0.04, sy + s * 0.02, sx + s * 0.05, sy + s * 0.12 + Math.sin(t * 20) * s * 0.004); ctx.stroke();
    ctx.save();
    ctx.translate(px, py); ctx.rotate(ang);
    const bl = s * 0.62;
    ctx.fillStyle = vgrad(ctx, -s * 0.04, s * 0.04, [[0, shade('#d8c878', dimS)], [0.4, shade('#b8a050', dimS)], [1, shade('#6a5a24', dimS)]]);
    roundRect(ctx, -bl * 0.62, -s * 0.035, bl, s * 0.07, s * 0.02); ctx.fill();
    // cut open end (diagonal) at the spout
    ctx.fillStyle = shade('#3a3010', dimS);
    ctx.beginPath(); ctx.moveTo(-bl * 0.62, -s * 0.035); ctx.lineTo(-bl * 0.56, s * 0.035); ctx.lineTo(-bl * 0.62, s * 0.035); ctx.fill();
    ctx.strokeStyle = shade('#5a4a18', dimS); ctx.lineWidth = Math.max(0.6, s * 0.006);
    ctx.beginPath(); ctx.moveTo(-bl * 0.2, -s * 0.035); ctx.lineTo(-bl * 0.2, s * 0.035); ctx.moveTo(bl * 0.18, -s * 0.035); ctx.lineTo(bl * 0.18, s * 0.035); ctx.stroke();
    ctx.restore();
    // pivot pin
    ctx.fillStyle = shade('#3a2a1a', dimS); circle(ctx, px, py, s * 0.012); ctx.fill();
    // spill when tipping
    if (ph > 0.83 && ph < 0.95) {
      const u = (ph - 0.83) / 0.12;
      const ex = px - Math.cos(ang) * bl * 0.62, ey = py - Math.sin(ang) * bl * 0.62;
      ctx.fillStyle = `rgba(210,235,255,${0.8 * (1 - u)})`;
      for (let k = 0; k < 7; k++) { circle(ctx, ex - s * 0.03 * k * u, ey + s * 0.25 * u * u * (1 + k * 0.2) + k * s * 0.01, Math.max(0.8, s * 0.008)); ctx.fill(); }
    }
    // lantern flicker
    if (M.lamp >= 0.3) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const fl = 0.75 + 0.25 * noise1(t * 6, 3);
      const col = M.id === 'boss' ? '#ff5a2a' : '#ffb050';
      for (const Ln of [L.lantern1, L.lantern2]) sglow(ctx, Ln.x, Ln.y - Ln.s * 0.68, Ln.s * 0.9, col, 0.25 * fl * M.lamp);
      ctx.restore();
    }
    if (S.id === 'summer' && M.id === 'day') motes(ctx, 0, L.hzn, w, h * 0.4, t, 30, seed, U, '#fff8d0', 0.35);
        if (M.id === 'storm') splashes(ctx, 0, w, L.pathTop + U * 0.01, h, t, U, seed, q === 0 ? 8 : 18);
  },

  drawFront(ctx, w, h, t, o = {}) {
    const M = moodOf(o), S = seasonOf(o), U = Math.min(w, h), seed = o.seed || 1;
    const C = frontBranch(w, h, M, S, seed, dprOf(ctx));
    const wind = M.id === 'storm' ? 3 : 1;
    const sway = Math.sin(t * 0.8) * 0.018 * wind + noise1(t * 0.5, 3) * 0.01 * wind;
    ctx.save();
    ctx.translate(-U * 0.01, -U * 0.01); ctx.rotate(sway);
    ctx.drawImage(C.cv, 0, 0, C.cw, C.ch);
    ctx.restore();
    weatherFront(ctx, w, h, t, o, { petals: 26, leaves: 14 });
  },
};
