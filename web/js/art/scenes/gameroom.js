// Japanese game room: tatami and dark wood, shoji and a carved ranma transom, an
// open window onto the season, a go board and a shogi board on low tables,
// hanafuda cards on a cushion, daruma dolls, hanging paper lanterns, and a
// Showa-retro game corner: an arcade cabinet, a claw machine with plush prizes,
// neon signs and a waving maneki-neko.
import {
  TAU, rng, clamp, lerp, noise1, mix, shade, rgba, ellipse, circle, roundRect, blob, curve, limb, vgrad, hgrad,
  geom, memo, dprOf, cached, moodOf, seasonOf, graded, sglow, glowSprite, skyJP, mountains, mist, blossomTree, pine,
  foliage, bamboo, shoji, paperLantern, moodFinish, parts, petals, leaves, snow, rain, flash, flashOverlay,
  bossFx, cosmicFx, motes, fireflies, MOOD,
} from './_kitA.js';

// ---------------------------------------------------------------- layout

const layout = memo((w, h) => {
  const g = geom(w, h);
  const { U, portrait } = g;
  const yC = h * 0.065;                         // ceiling beam bottom
  const yK = h * (portrait ? 0.15 : 0.17);       // lintel (kamoi)
  const yW = h * (portrait ? 0.52 : 0.6);        // wall / floor junction
  const vy = h * (portrait ? 0.28 : 0.32), vx = w / 2;
  const D = h - vy;
  const win = { x: Math.max(U * 0.035, w * 0.02), y: yK + U * 0.03, w: Math.max(U * 0.36, w * 0.21) };
  win.h = yW - U * 0.1 - win.y;
  const toko = { x: win.x + win.w + U * 0.07, w: U * 0.3 };
  const fl = yW + U * 0.05;                       // where machines stand
  const arcade = { x: w - Math.max(U * 0.11, w * 0.065), y: fl, s: U * 0.4 };
  const claw = { x: w - Math.max(U * 0.36, w * 0.22), y: fl, s: U * 0.37 };
  arcade.scr = { x: arcade.x - arcade.s * 0.15, y: arcade.y - arcade.s * 0.78, w: arcade.s * 0.3, h: arcade.s * 0.22 };
  claw.glass = { x: claw.x - claw.s * 0.27, y: claw.y - claw.s * 0.9, w: claw.s * 0.54, h: claw.s * 0.42 };
  const neon = { x: claw.x + claw.s * 0.02, y: Math.min(yK + U * 0.06, claw.y - claw.s * 1.02 - U * 0.045), s: U * 0.05 };
  const lanterns = [
    { x: Math.max(U * 0.24, w * 0.14), y: yK + U * 0.06, r: U * 0.045, col: '#d8342a', ph: 0 },
    { x: Math.max(U * 0.1, w * 0.06), y: yK + U * 0.1, r: U * 0.035, col: '#f2ead8', ph: 1.3 },
    { x: w - Math.max(U * 0.56, w * 0.34), y: yK + U * 0.05, r: U * 0.04, col: '#d8342a', ph: 2.1 },
  ];
  const go = { x: Math.max(U * 0.2, w * 0.13), y: h * 0.8, s: U * 0.2 };
  const shogi = { x: w - Math.max(U * 0.2, w * 0.12), y: h * 0.82, s: U * 0.18 };
  const cards = { x: Math.max(U * 0.42, w * 0.3), y: h * 0.955, s: U * 0.16 };
  const neko = { x: arcade.x + arcade.s * 0.02, y: arcade.y - arcade.s * 1.0, s: U * 0.085 };
  toko.on = toko.x + toko.w < claw.x - claw.s * 0.45;
  return { ...g, yC, yK, yW, vy, vx, D, win, toko, arcade, claw, neon, lanterns, go, shogi, cards, neko };
});

// ---------------------------------------------------------------- props

export function daruma(c, x, y, s, col = '#c8241c', o = {}) {
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, x, y, s * 0.45, s * 0.08); c.fill();
  const g = c.createRadialGradient(x - s * 0.15, y - s * 0.6, s * 0.05, x, y - s * 0.45, s * 0.55);
  g.addColorStop(0, shade(col, 0.4)); g.addColorStop(0.6, col); g.addColorStop(1, shade(col, -0.5));
  c.fillStyle = g;
  c.beginPath(); c.ellipse(x, y - s * 0.42, s * 0.42, s * 0.45, 0, 0, TAU); c.fill();
  // face
  c.fillStyle = vgrad(c, y - s * 0.78, y - s * 0.35, [[0, '#fffaf0'], [1, '#f0e2c8']]);
  ellipse(c, x, y - s * 0.57, s * 0.25, s * 0.23); c.fill();
  // eyes: left painted in, right blank (a wish pending)
  for (const sd of [-1, 1]) {
    c.fillStyle = '#ffffff'; circle(c, x + sd * s * 0.1, y - s * 0.6, s * 0.075); c.fill();
    c.strokeStyle = '#1a1010'; c.lineWidth = s * 0.014; c.stroke();
    if (sd < 0 || o.both) { c.fillStyle = '#1a1010'; circle(c, x + sd * s * 0.1, y - s * 0.6, s * 0.045); c.fill(); c.fillStyle = '#ffffff'; circle(c, x + sd * s * 0.115, y - s * 0.615, s * 0.012); c.fill(); }
  }
  // bold crane-wing brows
  c.fillStyle = '#1a1010';
  for (const sd of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + sd * s * 0.03, y - s * 0.69);
    c.quadraticCurveTo(x + sd * s * 0.12, y - s * 0.78, x + sd * s * 0.22, y - s * 0.7);
    c.quadraticCurveTo(x + sd * s * 0.12, y - s * 0.73, x + sd * s * 0.03, y - s * 0.69);
    c.fill();
  }
  // nose, curled moustache and a beard fringe along the chin
  c.strokeStyle = '#1a1010'; c.lineCap = 'round'; c.lineWidth = s * 0.016;
  c.beginPath(); c.arc(x, y - s * 0.52, s * 0.02, 0.2, Math.PI - 0.2); c.stroke();
  c.lineWidth = s * 0.02;
  c.beginPath();
  for (const sd of [-1, 1]) { c.moveTo(x + sd * s * 0.02, y - s * 0.48); c.quadraticCurveTo(x + sd * s * 0.12, y - s * 0.5, x + sd * s * 0.15, y - s * 0.45); c.arc(x + sd * s * 0.13, y - s * 0.45, s * 0.02, 0, sd > 0 ? Math.PI : -Math.PI, sd < 0); }
  c.stroke();
  c.lineWidth = s * 0.01;
  c.beginPath();
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.2 + i * 0.075); c.moveTo(x + Math.cos(a) * s * 0.16, y - s * 0.55 + Math.sin(a) * s * 0.14); c.lineTo(x + Math.cos(a) * s * 0.21, y - s * 0.55 + Math.sin(a) * s * 0.19); }
  c.stroke();
  // gold folding fan on the belly (painted motif, not text)
  const fx = x, fy = y - s * 0.1;
  c.fillStyle = '#e8c040';
  c.beginPath(); c.moveTo(fx, fy); c.arc(fx, fy, s * 0.17, Math.PI * 1.2, Math.PI * 1.8); c.closePath(); c.fill();
  c.fillStyle = shade(col, -0.1);
  c.beginPath(); c.moveTo(fx, fy); c.arc(fx, fy, s * 0.07, Math.PI * 1.2, Math.PI * 1.8); c.closePath(); c.fill();
  c.strokeStyle = shade('#e8c040', -0.35); c.lineWidth = Math.max(0.5, s * 0.008);
  c.beginPath(); for (let i = 0; i <= 6; i++) { const a = Math.PI * (1.2 + i * 0.1); c.moveTo(fx + Math.cos(a) * s * 0.07, fy + Math.sin(a) * s * 0.07); c.lineTo(fx + Math.cos(a) * s * 0.17, fy + Math.sin(a) * s * 0.17); } c.stroke();
  c.strokeStyle = rgba('#e8c040', 0.7); c.lineWidth = s * 0.014;
  c.beginPath(); c.arc(x - s * 0.3, y - s * 0.38, s * 0.06, 0, TAU); c.moveTo(x + s * 0.36, y - s * 0.38); c.arc(x + s * 0.3, y - s * 0.38, s * 0.06, 0, TAU); c.stroke();
  // highlight
  c.fillStyle = 'rgba(255,255,255,0.35)'; ellipse(c, x - s * 0.22, y - s * 0.7, s * 0.06, s * 0.12, 0.5); c.fill();
  c.restore();
}

function cushion(c, x, y, s, col) {
  c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, x, y + s * 0.06, s * 0.62, s * 0.14); c.fill();
  c.beginPath();
  c.moveTo(x - s * 0.5, y); c.quadraticCurveTo(x, y + s * 0.07, x + s * 0.5, y);
  c.quadraticCurveTo(x + s * 0.44, y - s * 0.12, x + s * 0.36, y - s * 0.24);
  c.quadraticCurveTo(x, y - s * 0.2, x - s * 0.36, y - s * 0.24);
  c.quadraticCurveTo(x - s * 0.44, y - s * 0.12, x - s * 0.5, y); c.closePath();
  c.fillStyle = vgrad(c, y - s * 0.24, y + s * 0.05, [[0, shade(col, 0.2)], [1, shade(col, -0.35)]]); c.fill();
  c.strokeStyle = rgba(shade(col, 0.4), 0.5); c.lineWidth = Math.max(0.6, s * 0.01);
  c.beginPath(); c.moveTo(x - s * 0.3, y - s * 0.12); c.lineTo(x + s * 0.3, y - s * 0.12); c.stroke();
  c.fillStyle = '#e8c040';
  for (const p of [[-0.5, 0], [0.5, 0], [-0.36, -0.24], [0.36, -0.24]]) { circle(c, x + p[0] * s, y + p[1] * s, s * 0.018); c.fill(); }
  c.fillStyle = shade(col, -0.3); circle(c, x, y - s * 0.11, s * 0.02); c.fill();
}

/** Low block board (goban / shogi-ban) in slight top-down perspective. */
function boardBlock(c, x, y, s, kind, R) {
  const tw = s, td = s * 0.42, th = s * 0.2;
  const wood = '#d8a85a';
  // shadow and legs
  c.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(c, x, y + s * 0.02, tw * 0.62, s * 0.08); c.fill();
  c.fillStyle = '#8a5a2a';
  for (const sd of [-0.38, 0.38]) { ellipse(c, x + sd * tw, y - s * 0.03, s * 0.05, s * 0.05); c.fill(); }
  // front face
  const fy = y - s * 0.06;
  c.fillStyle = vgrad(c, fy - th, fy, [[0, shade(wood, -0.05)], [1, shade(wood, -0.35)]]);
  c.fillRect(x - tw / 2, fy - th, tw, th);
  c.strokeStyle = 'rgba(120,70,20,0.35)'; c.lineWidth = Math.max(0.5, s * 0.004);
  c.beginPath(); for (let i = 1; i < 6; i++) { c.moveTo(x - tw / 2, fy - th * i / 6); c.bezierCurveTo(x - tw * 0.2, fy - th * i / 6 - s * 0.01, x + tw * 0.2, fy - th * i / 6 + s * 0.01, x + tw / 2, fy - th * i / 6); } c.stroke();
  // top face (trapezoid)
  const ty = fy - th;
  const k = 0.88;
  c.beginPath(); c.moveTo(x - tw / 2, ty); c.lineTo(x + tw / 2, ty); c.lineTo(x + tw / 2 * k, ty - td); c.lineTo(x - tw / 2 * k, ty - td); c.closePath();
  c.fillStyle = vgrad(c, ty - td, ty, [[0, shade(wood, 0.15)], [1, shade(wood, 0.3)]]); c.fill();
  // grid
  const n = kind === 'go' ? 13 : 9;
  const m = 0.08;
  const P = (u, v) => { const yy = lerp(ty, ty - td, v); const kk = lerp(1, k, v); return [x + (u - 0.5) * tw * kk, yy]; };
  c.strokeStyle = 'rgba(40,20,10,0.75)'; c.lineWidth = Math.max(0.5, s * 0.004);
  c.beginPath();
  for (let i = 0; i < (kind === 'go' ? n : n + 1); i++) {
    const u = m + (1 - 2 * m) * i / (kind === 'go' ? n - 1 : n);
    let [a0, b0] = P(u, m), [a1, b1] = P(u, 1 - m);
    c.moveTo(a0, b0); c.lineTo(a1, b1);
    [a0, b0] = P(m, u); [a1, b1] = P(1 - m, u);
    c.moveTo(a0, b0); c.lineTo(a1, b1);
  }
  c.stroke();
  if (kind === 'go') {
    // star points + stones
    c.fillStyle = 'rgba(40,20,10,0.8)';
    for (const a of [3, 6, 9]) for (const b of [3, 6, 9]) { const [px, py] = P(m + (1 - 2 * m) * a / 12, m + (1 - 2 * m) * b / 12); circle(c, px, py, s * 0.006); c.fill(); }
    for (let i = 0; i < 26; i++) {
      const a = Math.floor(R() * 13), b = Math.floor(R() * 13);
      const [px, py] = P(m + (1 - 2 * m) * a / 12, m + (1 - 2 * m) * b / 12);
      const black = i % 2 === 0, r = s * 0.026 * lerp(1, k, b / 12);
      c.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(c, px + r * 0.15, py + r * 0.25, r, r * 0.55); c.fill();
      const g = c.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.05, px, py - r * 0.1, r);
      if (black) { g.addColorStop(0, '#6a6a72'); g.addColorStop(1, '#101014'); } else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c8c4b8'); }
      c.fillStyle = g; ellipse(c, px, py - r * 0.1, r, r * 0.6); c.fill();
    }
    // stone bowls (go-ke)
    for (const sd of [-1, 1]) {
      const bx = x + sd * tw * 0.72, by = y - s * 0.02;
      c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, bx, by + s * 0.01, s * 0.12, s * 0.035); c.fill();
      c.fillStyle = vgrad(c, by - s * 0.12, by, [[0, '#c8904a'], [1, '#6a4018']]);
      c.beginPath(); c.ellipse(bx, by - s * 0.06, s * 0.11, s * 0.07, 0, Math.PI, 0); c.lineTo(bx + s * 0.11, by - s * 0.04); c.quadraticCurveTo(bx, by + s * 0.02, bx - s * 0.11, by - s * 0.04); c.closePath(); c.fill();
      c.fillStyle = vgrad(c, by - s * 0.15, by - s * 0.08, [[0, '#e0a860'], [1, '#9a6028']]);
      ellipse(c, bx, by - s * 0.1, s * 0.1, s * 0.04); c.fill();
      c.fillStyle = sd < 0 ? '#16161a' : '#f4f2ec';
      for (let i = 0; i < 3; i++) { ellipse(c, bx + (i - 1) * s * 0.03, by - s * 0.11 - (i % 2) * s * 0.008, s * 0.022, s * 0.012); c.fill(); }
    }
  } else {
    // shogi pieces: wooden pentagons with a brushed mark (not text)
    for (let i = 0; i < 20; i++) {
      const a = Math.floor(R() * 9), b = i < 10 ? Math.floor(R() * 3) : 6 + Math.floor(R() * 3);
      const [px, py] = P(m + (1 - 2 * m) * (a + 0.5) / 9, m + (1 - 2 * m) * (b + 0.5) / 9);
      const ps = s * 0.032 * lerp(1, k, b / 9), up = b >= 6 ? 1 : -1;
      c.save(); c.translate(px, py); c.scale(1, 0.7 * up);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.moveTo(0, -ps * 0.9 + 2); c.lineTo(ps * 0.55, -ps * 0.5 + 2); c.lineTo(ps * 0.7, ps * 0.8 + 2); c.lineTo(-ps * 0.7, ps * 0.8 + 2); c.lineTo(-ps * 0.55, -ps * 0.5 + 2); c.fill();
      c.fillStyle = '#f2d08a';
      c.beginPath(); c.moveTo(0, -ps * 0.9); c.lineTo(ps * 0.55, -ps * 0.5); c.lineTo(ps * 0.7, ps * 0.8); c.lineTo(-ps * 0.7, ps * 0.8); c.lineTo(-ps * 0.55, -ps * 0.5); c.closePath(); c.fill();
      c.strokeStyle = '#8a5a2a'; c.lineWidth = Math.max(0.4, ps * 0.08); c.stroke();
      c.strokeStyle = i % 5 === 0 ? '#b0201a' : '#2a1a10'; c.lineWidth = Math.max(0.5, ps * 0.14);
      c.beginPath(); c.moveTo(-ps * 0.25, -ps * 0.2); c.lineTo(ps * 0.25, -ps * 0.2); c.moveTo(0, -ps * 0.45); c.lineTo(-ps * 0.1, ps * 0.45); c.moveTo(-ps * 0.25, ps * 0.2); c.lineTo(ps * 0.3, ps * 0.3); c.stroke();
      c.restore();
    }
    // komadai (piece stand)
    const bx = x + tw * 0.68, by = y - s * 0.01;
    c.fillStyle = '#8a5a2a'; c.fillRect(bx - s * 0.08, by - s * 0.12, s * 0.16, s * 0.12);
    c.fillStyle = '#c89050'; c.fillRect(bx - s * 0.1, by - s * 0.15, s * 0.2, s * 0.04);
  }
}

function hanafuda(c, x, y, cw, kind, rot) {
  const ch = cw * 1.6;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, 0.62);
  c.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(c, -cw / 2 + 2, -ch / 2 + 3, cw, ch, cw * 0.08); c.fill();
  if (kind < 0) {
    // back: black with red border
    c.fillStyle = '#c8241c'; roundRect(c, -cw / 2, -ch / 2, cw, ch, cw * 0.08); c.fill();
    c.fillStyle = '#1a1414'; roundRect(c, -cw / 2 + cw * 0.08, -ch / 2 + cw * 0.08, cw * 0.84, ch - cw * 0.16, cw * 0.05); c.fill();
    c.restore(); return;
  }
  c.fillStyle = '#1a1414'; roundRect(c, -cw / 2, -ch / 2, cw, ch, cw * 0.08); c.fill();
  c.save(); roundRect(c, -cw / 2 + cw * 0.06, -ch / 2 + cw * 0.06, cw * 0.88, ch - cw * 0.12, cw * 0.04); c.clip();
  const X0 = -cw / 2, Y0 = -ch / 2;
  switch (kind % 6) {
    case 0: // moon over pampas
      c.fillStyle = '#d8342a'; c.fillRect(X0, Y0, cw, ch);
      c.fillStyle = '#fff8e8'; circle(c, 0, Y0 + ch * 0.35, cw * 0.34); c.fill();
      c.fillStyle = '#2a2a2a'; c.beginPath(); c.moveTo(X0, Y0 + ch * 0.62); c.quadraticCurveTo(0, Y0 + ch * 0.48, -X0, Y0 + ch * 0.62); c.lineTo(-X0, -Y0); c.lineTo(X0, -Y0); c.fill();
      break;
    case 1: // cherry curtain
      c.fillStyle = '#f2ead8'; c.fillRect(X0, Y0, cw, ch);
      for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#f08aaa' : '#d8342a'; circle(c, X0 + cw * (0.15 + (i % 3) * 0.35), Y0 + ch * (0.12 + Math.floor(i / 3) * 0.14), cw * 0.12); c.fill(); }
      c.fillStyle = '#d8342a'; c.fillRect(X0 + cw * 0.08, Y0 + ch * 0.55, cw * 0.84, ch * 0.3);
      break;
    case 2: // crane and sun
      c.fillStyle = '#f2ead8'; c.fillRect(X0, Y0, cw, ch);
      c.fillStyle = '#d8342a'; circle(c, 0, Y0 + ch * 0.28, cw * 0.3); c.fill();
      c.fillStyle = '#ffffff'; ellipse(c, 0, Y0 + ch * 0.62, cw * 0.25, cw * 0.15); c.fill();
      c.strokeStyle = '#1a1414'; c.lineWidth = cw * 0.04; c.beginPath(); c.moveTo(0, Y0 + ch * 0.55); c.quadraticCurveTo(cw * 0.15, Y0 + ch * 0.4, cw * 0.05, Y0 + ch * 0.38); c.stroke();
      c.fillStyle = '#d8342a'; circle(c, cw * 0.06, Y0 + ch * 0.375, cw * 0.035); c.fill();
      c.fillStyle = '#3a8a4a'; c.fillRect(X0, Y0 + ch * 0.8, cw, ch * 0.2);
      break;
    case 3: // pine with red poem ribbon
      c.fillStyle = '#f2ead8'; c.fillRect(X0, Y0, cw, ch);
      c.fillStyle = '#2a6a3a'; for (let i = 0; i < 4; i++) { ellipse(c, X0 + cw * (0.3 + (i % 2) * 0.4), Y0 + ch * (0.25 + i * 0.15), cw * 0.3, cw * 0.12); c.fill(); }
      c.fillStyle = '#c8241c'; c.save(); c.rotate(-0.3); c.fillRect(-cw * 0.1, Y0 + ch * 0.2, cw * 0.2, ch * 0.5); c.restore();
      break;
    case 4: // maple and deer
      c.fillStyle = '#f2ead8'; c.fillRect(X0, Y0, cw, ch);
      for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#e8602a' : '#c8241c'; circle(c, X0 + cw * (0.1 + (i * 0.37) % 0.9), Y0 + ch * (0.1 + (i % 3) * 0.08), cw * 0.13); c.fill(); }
      c.fillStyle = '#a8642a'; ellipse(c, 0, Y0 + ch * 0.68, cw * 0.28, cw * 0.15); c.fill(); circle(c, cw * 0.25, Y0 + ch * 0.55, cw * 0.09); c.fill();
      break;
    default: // iris with plank bridge
      c.fillStyle = '#f2ead8'; c.fillRect(X0, Y0, cw, ch);
      c.fillStyle = '#3a8a4a'; for (let i = 0; i < 5; i++) { c.fillRect(X0 + cw * (0.15 + i * 0.17), Y0 + ch * 0.3, cw * 0.04, ch * 0.5); }
      c.fillStyle = '#5a3ac8'; for (let i = 0; i < 3; i++) { circle(c, X0 + cw * (0.2 + i * 0.3), Y0 + ch * 0.27, cw * 0.1); c.fill(); }
      c.fillStyle = '#6a4a2a'; c.fillRect(X0, Y0 + ch * 0.82, cw, ch * 0.07);
  }
  c.restore();
  c.restore();
}

function plush(c, x, y, s, kind) {
  const cols = ['#f8f4ec', '#f0a040', '#9a6a40', '#70c070', '#ffb0c8', '#c8241c', '#8ac8f0'];
  const col = cols[kind % cols.length];
  const g = c.createRadialGradient(x - s * 0.3, y - s * 0.4, s * 0.1, x, y, s);
  g.addColorStop(0, shade(col, 0.3)); g.addColorStop(1, shade(col, -0.35));
  c.fillStyle = g;
  // ears
  if (kind % 7 !== 5) {
    if (kind % 7 === 4) { ellipse(c, x - s * 0.35, y - s * 1.1, s * 0.18, s * 0.45, -0.2); c.fill(); ellipse(c, x + s * 0.35, y - s * 1.1, s * 0.18, s * 0.45, 0.2); c.fill(); }
    else if (kind % 7 !== 3) { for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(x + sd * s * 0.75, y - s * 0.4); c.lineTo(x + sd * s * 0.6, y - s * 1.05); c.lineTo(x + sd * s * 0.15, y - s * 0.75); c.fill(); } }
  }
  ellipse(c, x, y - s * 0.3, s, s * 0.85); c.fill();
  if (kind % 7 === 2) { c.fillStyle = '#3a2418'; ellipse(c, x - s * 0.35, y - s * 0.35, s * 0.3, s * 0.2, 0.3); c.fill(); ellipse(c, x + s * 0.35, y - s * 0.35, s * 0.3, s * 0.2, -0.3); c.fill(); }
  if (kind % 7 === 5) { c.fillStyle = '#fff6e8'; ellipse(c, x, y - s * 0.45, s * 0.5, s * 0.42); c.fill(); }
  // face
  c.fillStyle = '#1a1414';
  circle(c, x - s * 0.3, y - s * 0.38, s * 0.1); c.fill(); circle(c, x + s * 0.3, y - s * 0.38, s * 0.1); c.fill();
  c.fillStyle = '#ffffff'; circle(c, x - s * 0.33, y - s * 0.42, s * 0.035); c.fill(); circle(c, x + s * 0.27, y - s * 0.42, s * 0.035); c.fill();
  c.fillStyle = rgba('#ff6a8a', 0.6); ellipse(c, x - s * 0.55, y - s * 0.2, s * 0.14, s * 0.08); c.fill(); ellipse(c, x + s * 0.55, y - s * 0.2, s * 0.14, s * 0.08); c.fill();
  c.strokeStyle = '#1a1414'; c.lineWidth = Math.max(0.6, s * 0.06);
  c.beginPath(); c.moveTo(x - s * 0.1, y - s * 0.2); c.quadraticCurveTo(x, y - s * 0.1, x + s * 0.1, y - s * 0.2); c.stroke();
}

function arcadeCabinet(c, A, U) {
  const { x, y, s } = A;
  const W = s * 0.42;
  c.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(c, x, y + s * 0.01, W * 0.75, s * 0.03); c.fill();
  // side panel (visible on the left: we look from the room centre)
  c.beginPath();
  c.moveTo(x - W / 2, y); c.lineTo(x - W / 2 - s * 0.08, y); c.lineTo(x - W / 2 - s * 0.08, y - s * 0.55);
  c.lineTo(x - W / 2 - s * 0.14, y - s * 0.62); c.lineTo(x - W / 2 - s * 0.1, y - s * 1.0); c.lineTo(x - W / 2, y - s * 1.0); c.closePath();
  c.fillStyle = hgrad(c, x - W / 2 - s * 0.14, x - W / 2, [[0, '#2a2050'], [1, '#3a2a6a']]); c.fill();
  // side art: speed stripes and a star
  c.save(); c.clip();
  const stripes = ['#ff3a6a', '#ffb02a', '#2ad0ff'];
  for (let i = 0; i < 3; i++) { c.fillStyle = stripes[i]; c.beginPath(); c.moveTo(x - W / 2 - s * 0.2, y - s * (0.25 + i * 0.05)); c.lineTo(x - W / 2, y - s * (0.4 + i * 0.05)); c.lineTo(x - W / 2, y - s * (0.42 + i * 0.05)); c.lineTo(x - W / 2 - s * 0.2, y - s * (0.27 + i * 0.05)); c.fill(); }
  c.restore();
  // front body
  c.fillStyle = hgrad(c, x - W / 2, x + W / 2, [[0, '#1a1430'], [0.5, '#2a2048'], [1, '#14102a']]);
  c.fillRect(x - W / 2, y - s * 1.0, W, s * 1.0);
  // marquee (lit box at the top)
  const mq = { x: x - W / 2 + s * 0.01, y: y - s * 0.99, w: W - s * 0.02, h: s * 0.1 };
  c.fillStyle = vgrad(c, mq.y, mq.y + mq.h, [[0, '#ffe07a'], [0.5, '#ff8a3a'], [1, '#e8402a']]);
  c.fillRect(mq.x, mq.y, mq.w, mq.h);
  // marquee art: rising sun rays + a little ninja-star shape
  c.save(); c.beginPath(); c.rect(mq.x, mq.y, mq.w, mq.h); c.clip();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 12; i++) { const a = Math.PI + (i / 11) * Math.PI; c.beginPath(); c.moveTo(x, mq.y + mq.h); c.lineTo(x + Math.cos(a - 0.06) * W, mq.y + mq.h + Math.sin(a - 0.06) * W); c.lineTo(x + Math.cos(a + 0.06) * W, mq.y + mq.h + Math.sin(a + 0.06) * W); c.fill(); }
  c.fillStyle = '#c8241c'; circle(c, x, mq.y + mq.h * 0.95, mq.h * 0.55); c.fill();
  c.fillStyle = '#1a1430';
  c.save(); c.translate(x, mq.y + mq.h * 0.45); for (let k = 0; k < 4; k++) { c.rotate(TAU / 4); c.beginPath(); c.moveTo(0, -mq.h * 0.32); c.lineTo(mq.h * 0.08, 0); c.lineTo(-mq.h * 0.08, 0); c.fill(); } c.restore();
  c.restore();
  // bezel + screen recess
  const S = A.scr;
  c.fillStyle = '#0a0810'; roundRect(c, S.x - s * 0.03, S.y - s * 0.03, S.w + s * 0.06, S.h + s * 0.06, s * 0.01); c.fill();
  c.fillStyle = '#05040a'; c.fillRect(S.x, S.y, S.w, S.h);
  // control panel (angled)
  const cy = y - s * 0.5;
  c.beginPath(); c.moveTo(x - W / 2 - s * 0.02, cy); c.lineTo(x + W / 2 + s * 0.02, cy); c.lineTo(x + W / 2, cy - s * 0.07); c.lineTo(x - W / 2, cy - s * 0.07); c.closePath();
  c.fillStyle = vgrad(c, cy - s * 0.07, cy, [[0, '#4a3a8a'], [1, '#2a2050']]); c.fill();
  c.fillStyle = '#1a1430'; c.fillRect(x - W / 2 - s * 0.02, cy, W + s * 0.04, s * 0.02);
  // joystick
  c.strokeStyle = '#1a1a1a'; c.lineWidth = s * 0.012;
  c.beginPath(); c.moveTo(x - W * 0.25, cy - s * 0.035); c.lineTo(x - W * 0.27, cy - s * 0.085); c.stroke();
  const jg = c.createRadialGradient(x - W * 0.28, cy - s * 0.095, 0, x - W * 0.27, cy - s * 0.085, s * 0.025);
  jg.addColorStop(0, '#ff9a9a'); jg.addColorStop(1, '#b0101a');
  c.fillStyle = jg; circle(c, x - W * 0.27, cy - s * 0.088, s * 0.022); c.fill();
  // buttons
  const bc = ['#ff3a3a', '#ffd02a', '#2ad0ff'];
  for (let i = 0; i < 3; i++) { c.fillStyle = shade(bc[i], -0.3); ellipse(c, x + W * (0.02 + i * 0.13), cy - s * 0.03, s * 0.018, s * 0.009); c.fill(); c.fillStyle = bc[i]; ellipse(c, x + W * (0.02 + i * 0.13), cy - s * 0.034, s * 0.016, s * 0.008); c.fill(); }
  // coin door
  c.fillStyle = '#0e0a18'; c.fillRect(x - W * 0.2, y - s * 0.32, W * 0.4, s * 0.16);
  for (const sd of [-1, 1]) { c.fillStyle = '#c86a1a'; c.fillRect(x + sd * W * 0.09 - s * 0.012, y - s * 0.29, s * 0.024, s * 0.04); c.fillStyle = '#1a1010'; c.fillRect(x + sd * W * 0.09 - s * 0.002, y - s * 0.285, s * 0.004, s * 0.03); }
  // kick plate
  c.fillStyle = '#0a0810'; c.fillRect(x - W / 2, y - s * 0.05, W, s * 0.05);
  // T-molding edge highlight
  c.strokeStyle = 'rgba(160,140,255,0.5)'; c.lineWidth = Math.max(0.6, s * 0.004);
  c.strokeRect(x - W / 2, y - s * 1.0, W, s * 1.0);
}

function clawMachine(c, K, U) {
  const { x, y, s } = K;
  const W = s * 0.62;
  const G = K.glass;
  c.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(c, x, y + s * 0.01, W * 0.7, s * 0.03); c.fill();
  // lower cabinet
  c.fillStyle = hgrad(c, x - W / 2, x + W / 2, [[0, '#e8608a'], [0.45, '#ff9ab8'], [1, '#c8406a']]);
  c.fillRect(x - W / 2, y - s * 0.46, W, s * 0.46);
  c.fillStyle = '#f8f0f4'; c.fillRect(x - W / 2, y - s * 0.46, W, s * 0.03);
  // prize chute + coin box
  c.fillStyle = '#2a1a24'; roundRect(c, x - W * 0.38, y - s * 0.32, W * 0.3, s * 0.18, s * 0.02); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(x - W * 0.36, y - s * 0.31, W * 0.26, s * 0.02);
  c.fillStyle = '#d8d0d8'; roundRect(c, x + W * 0.12, y - s * 0.34, W * 0.24, s * 0.12, s * 0.01); c.fill();
  c.fillStyle = '#c86a1a'; c.fillRect(x + W * 0.21, y - s * 0.31, W * 0.06, s * 0.03);
  // joystick + button on a ledge
  c.fillStyle = '#f8f0f4'; c.fillRect(x - W / 2 - s * 0.02, y - s * 0.49, W + s * 0.04, s * 0.04);
  c.strokeStyle = '#2a2a2a'; c.lineWidth = s * 0.012; c.beginPath(); c.moveTo(x - W * 0.2, y - s * 0.49); c.lineTo(x - W * 0.2, y - s * 0.53); c.stroke();
  c.fillStyle = '#ff3a3a'; circle(c, x - W * 0.2, y - s * 0.54, s * 0.018); c.fill();
  c.fillStyle = '#2ad0ff'; ellipse(c, x + W * 0.15, y - s * 0.495, s * 0.025, s * 0.01); c.fill();
  // glass box: back wall, prizes, glass
  c.fillStyle = vgrad(c, G.y, G.y + G.h, [[0, '#3a2a4a'], [1, '#6a4a6a']]);
  c.fillRect(G.x, G.y, G.w, G.h);
  c.fillStyle = 'rgba(255,200,230,0.15)';
  for (let i = 0; i < 6; i++) c.fillRect(G.x + (i * G.w) / 6, G.y, G.w / 12, G.h);
  // prize chute opening corner
  c.fillStyle = '#1a1018'; c.fillRect(G.x + G.w * 0.02, G.y + G.h * 0.6, G.w * 0.25, G.h * 0.4);
  const R = rng(17);
  c.save(); c.beginPath(); c.rect(G.x, G.y, G.w, G.h); c.clip();
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5; i++) {
      const px = G.x + G.w * (0.38 + i * 0.14 + (R() - 0.5) * 0.04 - row * 0.03), py = G.y + G.h * (1.0 - row * 0.13) - s * 0.01;
      if (px > G.x + G.w * 0.97) continue;
      plush(c, px, py, s * (0.045 + R() * 0.015), Math.floor(R() * 7));
    }
  }
  c.restore();
  // glass reflections
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(G.x, G.y, G.w, G.h);
  c.fillStyle = 'rgba(255,255,255,0.2)';
  c.beginPath(); c.moveTo(G.x + G.w * 0.1, G.y); c.lineTo(G.x + G.w * 0.22, G.y); c.lineTo(G.x + G.w * 0.02, G.y + G.h); c.lineTo(G.x - G.w * 0.1, G.y + G.h); c.fill();
  c.beginPath(); c.moveTo(G.x + G.w * 0.7, G.y); c.lineTo(G.x + G.w * 0.75, G.y); c.lineTo(G.x + G.w * 0.6, G.y + G.h); c.lineTo(G.x + G.w * 0.55, G.y + G.h); c.fill();
  // frame posts
  c.fillStyle = '#f8f0f4';
  c.fillRect(G.x - s * 0.02, G.y - s * 0.02, s * 0.02, G.h + s * 0.04);
  c.fillRect(G.x + G.w, G.y - s * 0.02, s * 0.02, G.h + s * 0.04);
  // header
  c.fillStyle = hgrad(c, x - W / 2, x + W / 2, [[0, '#e8608a'], [0.5, '#ffb0c8'], [1, '#c8406a']]);
  roundRect(c, x - W / 2 - s * 0.01, G.y - s * 0.12, W + s * 0.02, s * 0.11, s * 0.03); c.fill();
  c.fillStyle = '#fff6fa'; roundRect(c, x - W * 0.35, G.y - s * 0.1, W * 0.7, s * 0.07, s * 0.03); c.fill();
  // header art: a heart and a paw print
  c.fillStyle = '#ff3a6a';
  c.beginPath(); const hx = x - W * 0.15, hy = G.y - s * 0.075, hs = s * 0.02;
  c.moveTo(hx, hy + hs); c.bezierCurveTo(hx - hs * 2, hy - hs * 0.2, hx - hs * 0.6, hy - hs * 1.6, hx, hy - hs * 0.5); c.bezierCurveTo(hx + hs * 0.6, hy - hs * 1.6, hx + hs * 2, hy - hs * 0.2, hx, hy + hs); c.fill();
  c.fillStyle = '#e8608a';
  circle(c, x + W * 0.15, G.y - s * 0.06, s * 0.015); c.fill();
  for (let k = 0; k < 3; k++) { circle(c, x + W * 0.15 + (k - 1) * s * 0.014, G.y - s * 0.085, s * 0.007); c.fill(); }
  // gantry rail inside the top of the glass
  c.fillStyle = '#c8c0c8'; c.fillRect(G.x, G.y + s * 0.01, G.w, s * 0.012);
}

function manekiStatic(c, N) {
  const { x, y, s } = N;
  c.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(c, x, y, s * 0.42, s * 0.07); c.fill();
  // cushion
  c.fillStyle = vgrad(c, y - s * 0.1, y, [[0, '#d8342a'], [1, '#8a1a14']]);
  roundRect(c, x - s * 0.4, y - s * 0.1, s * 0.8, s * 0.1, s * 0.04); c.fill();
  c.fillStyle = '#e8c040'; for (const sd of [-1, 1]) { circle(c, x + sd * s * 0.4, y - s * 0.05, s * 0.025); c.fill(); }
  // body
  const g = c.createRadialGradient(x - s * 0.12, y - s * 0.55, s * 0.05, x, y - s * 0.4, s * 0.5);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d8d4cc');
  c.fillStyle = g;
  ellipse(c, x, y - s * 0.32, s * 0.3, s * 0.26); c.fill();
  // head
  ellipse(c, x, y - s * 0.72, s * 0.28, s * 0.24); c.fill();
  for (const sd of [-1, 1]) {
    c.fillStyle = '#f4f0ea';
    c.beginPath(); c.moveTo(x + sd * s * 0.26, y - s * 0.78); c.lineTo(x + sd * s * 0.24, y - s * 1.0); c.lineTo(x + sd * s * 0.08, y - s * 0.92); c.fill();
    c.fillStyle = '#ff9ab0';
    c.beginPath(); c.moveTo(x + sd * s * 0.22, y - s * 0.82); c.lineTo(x + sd * s * 0.22, y - s * 0.95); c.lineTo(x + sd * s * 0.12, y - s * 0.9); c.fill();
  }
  // calico spots
  c.fillStyle = '#f0a040'; ellipse(c, x - s * 0.16, y - s * 0.84, s * 0.08, s * 0.06, 0.4); c.fill();
  c.fillStyle = '#2a2420'; ellipse(c, x + s * 0.18, y - s * 0.3, s * 0.08, s * 0.1, -0.3); c.fill();
  // face: happy closed eyes, nose, whiskers
  c.strokeStyle = '#2a2020'; c.lineWidth = Math.max(0.8, s * 0.025); c.lineCap = 'round';
  c.beginPath();
  c.arc(x - s * 0.1, y - s * 0.72, s * 0.05, Math.PI * 1.1, Math.PI * 1.9);
  c.moveTo(x + s * 0.15, y - s * 0.735); c.arc(x + s * 0.1, y - s * 0.72, s * 0.05, Math.PI * 1.1, Math.PI * 1.9);
  c.moveTo(x - s * 0.04, y - s * 0.63); c.quadraticCurveTo(x, y - s * 0.6, x + s * 0.04, y - s * 0.63);
  c.stroke();
  c.lineWidth = Math.max(0.5, s * 0.01);
  c.beginPath();
  for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) { c.moveTo(x + sd * s * 0.12, y - s * (0.65 - k * 0.03)); c.lineTo(x + sd * s * 0.3, y - s * (0.68 - k * 0.06)); }
  c.stroke();
  c.fillStyle = '#ff7a8a'; circle(c, x, y - s * 0.66, s * 0.02); c.fill();
  c.fillStyle = rgba('#ff8aa0', 0.5); ellipse(c, x - s * 0.17, y - s * 0.64, s * 0.05, s * 0.025); c.fill(); ellipse(c, x + s * 0.17, y - s * 0.64, s * 0.05, s * 0.025); c.fill();
  // red collar + gold bell
  c.fillStyle = '#d8241c'; ellipse(c, x, y - s * 0.5, s * 0.22, s * 0.05); c.fill();
  const bg = c.createRadialGradient(x - s * 0.02, y - s * 0.47, 0, x, y - s * 0.45, s * 0.06);
  bg.addColorStop(0, '#fff6b0'); bg.addColorStop(1, '#b8861a');
  c.fillStyle = bg; circle(c, x, y - s * 0.45, s * 0.05); c.fill();
  // koban held in the right paw (left of image)
  c.fillStyle = vgrad(c, y - s * 0.45, y - s * 0.15, [[0, '#fff0a0'], [1, '#c8961a']]);
  ellipse(c, x - s * 0.12, y - s * 0.3, s * 0.1, s * 0.16, 0.2); c.fill();
  c.strokeStyle = '#a07010'; c.lineWidth = Math.max(0.5, s * 0.01); c.stroke();
  c.fillStyle = '#ffffff'; ellipse(c, x - s * 0.04, y - s * 0.24, s * 0.07, s * 0.05); c.fill();
}

function manekiPaw(ctx, N, t, dim) {
  const { x, y, s } = N;
  // beckoning: the paw bends down and up from the wrist
  const a = 0.12 + Math.sin(t * 3.2) * 0.12;
  const bend = Math.max(0, Math.sin(t * 3.2)) * 0.9;
  ctx.save();
  ctx.translate(x + s * 0.2, y - s * 0.42);
  ctx.rotate(a);
  ctx.fillStyle = shade('#f4f2ec', dim);
  limb(ctx, 0, 0, 0, -s * 0.24, s * 0.16, s * 0.14, s * 0.02); ctx.fill();
  ctx.translate(0, -s * 0.24); ctx.rotate(-bend);
  ctx.fillStyle = shade('#ffffff', dim); ellipse(ctx, 0, -s * 0.06, s * 0.085, s * 0.09); ctx.fill();
  ctx.strokeStyle = shade('#c8c4bc', dim); ctx.lineWidth = Math.max(0.5, s * 0.012);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.03, -s * 0.14); ctx.lineTo(-s * 0.03, -s * 0.1); ctx.moveTo(s * 0.03, -s * 0.14); ctx.lineTo(s * 0.03, -s * 0.1); ctx.stroke();
  ctx.fillStyle = shade('#ff9ab0', dim); circle(ctx, 0, -s * 0.04, s * 0.03); ctx.fill();
  ctx.restore();
}

// neon shapes as paths (static dim tubes in drawBack, glow in drawAnim)
function neonShapes(L) {
  const { x, y, s } = L.neon;
  return [
    { col: '#ff4aa0', f: (c) => { const hx = x, hy = y + s * 0.15, hs = s * 0.38; c.moveTo(hx, hy + hs); c.bezierCurveTo(hx - hs * 2, hy - hs * 0.2, hx - hs * 0.7, hy - hs * 1.6, hx, hy - hs * 0.55); c.bezierCurveTo(hx + hs * 0.7, hy - hs * 1.6, hx + hs * 2, hy - hs * 0.2, hx, hy + hs); } },
    { col: '#ffd03a', f: (c) => { const cx = x + s * 1.35, cy = y; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? s * 0.2 : s * 0.48; i ? c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } } },
    { col: '#3ae0ff', f: (c) => { const gx = x - s * 1.7, gy = y - s * 0.45, gs = s * 0.9; c.rect(gx, gy, gs, gs); for (let k = 1; k < 3; k++) { c.moveTo(gx + gs * k / 3, gy); c.lineTo(gx + gs * k / 3, gy + gs); c.moveTo(gx, gy + gs * k / 3); c.lineTo(gx + gs, gy + gs * k / 3); } } },
  ];
}

function neonBox(L) {
  const { x, y, s } = L.neon, m = L.U * 0.03;
  return { x: x - s * 2.2 - m, y: y - s * 1.1 - m, w: s * 4.5 + m * 2, h: s * 2.1 + m * 2 };
}
function neonSprite(L, i, dpr) {
  const B = neonBox(L);
  return cached(`neon|${L.w}|${L.h}|${i}|${dpr}`, B.w, B.h, dpr, (c) => {
    const n = neonShapes(L)[i];
    c.translate(-B.x, -B.y);
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); n.f(c);
    c.strokeStyle = rgba(n.col, 0.22); c.lineWidth = L.U * 0.03; c.stroke();
    c.strokeStyle = rgba(n.col, 0.5); c.lineWidth = L.U * 0.012; c.stroke();
    c.strokeStyle = rgba(mix(n.col, '#ffffff', 0.7), 0.95); c.lineWidth = L.U * 0.004; c.stroke();
  });
}
function lanternSprite(Ln, i, lit, dim, mood, dpr) {
  const SW = Ln.r * 2.3, SH = Ln.r * 3.2;
  return cached(`glant|${i}|${Math.round(Ln.r * 10)}|${lit}|${mood}|${dpr}`, SW, SH, dpr, (c) => {
    paperLantern(c, SW / 2, SH / 2, Ln.r, lit ? Ln.col : shade(Ln.col, dim), lit, { mark: Ln.col !== '#f2ead8', tall: 1.3, noGlow: true });
  });
}

// ---------------------------------------------------------------- room painting

function windowView(c, L, R, S, M) {
  const { U } = L;
  const Wn = L.win;
  c.save();
  c.beginPath(); c.rect(Wn.x, Wn.y, Wn.w, Wn.h); c.clip();
  const hz = Wn.y + Wn.h * 0.62;
  mountains(c, Wn.x, Wn.x + Wn.w, hz, U * 0.08, R, { cols: ['#9ab0c8', '#7a96b0'] });
  const gr = S.snow ? '#eef3f9' : S.grass;
  c.fillStyle = vgrad(c, hz, Wn.y + Wn.h, [[0, mix(gr, '#9ab0c0', 0.3)], [1, shade(gr, -0.15)]]);
  c.fillRect(Wn.x, hz, Wn.w, Wn.y + Wn.h - hz);
  // garden outside: a seasonal tree and a stone lantern silhouette
  const kind = S.id === 'autumn' ? 'maple' : 'sakura';
  blossomTree(c, Wn.x + Wn.w * 0.68, Wn.y + Wn.h * 0.95, Wn.h * 1.1, R, S, kind, { limbs: 4, width: 2.2, q: 1 });
  for (let i = 0; i < 6; i++) bamboo(c, Wn.x + Wn.w * (0.03 + i * 0.05), Wn.y + Wn.h, Wn.h * (0.9 + R() * 0.3), U * 0.008, R, { col: S.snow ? '#8aa070' : '#6aa048', leafCol: S.leaf, nLeaves: 7 });
  // veranda railing outside (engawa)
  c.fillStyle = vgrad(c, Wn.y + Wn.h * 0.86, Wn.y + Wn.h, [[0, '#9a7048'], [1, '#5a3a20']]);
  c.fillRect(Wn.x, Wn.y + Wn.h * 0.88, Wn.w, Wn.h * 0.12);
  c.restore();
}

function paintRoom(c, L, R, M, S, q) {
  const { w, h, U, yC, yK, yW, vx, vy, D } = L;
  const Wn = L.win;
  // wall plaster (warm sand) with soft texture
  c.fillStyle = vgrad(c, yK, yW, [[0, '#d8c4a0'], [1, '#c4ad86']]);
  c.fillRect(0, yK, w, yW - yK);
  for (let i = 0; i < 400; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,250,230,0.12)' : 'rgba(120,90,50,0.08)'; ellipse(c, R() * w, lerp(yK, yW, R()), U * 0.01, U * 0.004); c.fill(); }
  // shoji bays across the back wall
  const bay = U * 0.34;
  const nB = Math.ceil(w / bay) + 1;
  const x0 = vx - Math.ceil(nB / 2) * bay;
  for (let i = 0; i < nB; i++) {
    const bx = x0 + i * bay;
    if (bx + bay < Wn.x + Wn.w + U * 0.02 || bx > L.claw.x - L.claw.s * 0.45) continue;
    if (L.toko.on && bx < L.toko.x + L.toko.w && bx + bay > L.toko.x) continue;
    shoji(c, bx + U * 0.02, yK + U * 0.01, bay - U * 0.04, yW - yK - U * 0.02, { cols: 3, rows: 7, frame: '#5a3a22', koshi: true });
  }
  // tokonoma alcove with hanging scroll and ikebana
  const T = L.toko;
  if (T.on) {
  c.fillStyle = vgrad(c, yK, yW, [[0, '#b89a70'], [1, '#a08458']]);
  c.fillRect(T.x, yK, T.w, yW - yK);
  c.fillStyle = 'rgba(60,40,20,0.25)'; c.fillRect(T.x, yK, T.w, U * 0.03);
  const sx = T.x + T.w * 0.35, sw = T.w * 0.3, sy = yK + U * 0.03, sh = (yW - yK) * 0.68;
  c.fillStyle = '#4a5a6a'; c.fillRect(sx - sw * 0.08, sy, sw * 1.16, sh);
  c.fillStyle = '#f2ead8'; c.fillRect(sx, sy + sh * 0.1, sw, sh * 0.78);
  // ink painting on the scroll: misty mountain + carp
  c.fillStyle = 'rgba(40,40,50,0.55)';
  c.beginPath(); c.moveTo(sx, sy + sh * 0.5); c.lineTo(sx + sw * 0.35, sy + sh * 0.25); c.lineTo(sx + sw * 0.6, sy + sh * 0.4); c.lineTo(sx + sw, sy + sh * 0.3); c.lineTo(sx + sw, sy + sh * 0.55); c.lineTo(sx, sy + sh * 0.6); c.fill();
  c.fillStyle = 'rgba(200,60,40,0.8)'; circle(c, sx + sw * 0.75, sy + sh * 0.2, sw * 0.08); c.fill();
  c.strokeStyle = 'rgba(30,30,40,0.7)'; c.lineWidth = Math.max(0.6, U * 0.002);
  c.beginPath(); c.moveTo(sx + sw * 0.2, sy + sh * 0.72); c.quadraticCurveTo(sx + sw * 0.5, sy + sh * 0.65, sx + sw * 0.7, sy + sh * 0.75); c.stroke();
  c.fillStyle = '#2a1a10'; c.fillRect(sx - sw * 0.12, sy + sh - U * 0.008, sw * 1.24, U * 0.01);
  // raised toko floor + vase with seasonal flowers
  c.fillStyle = vgrad(c, yW - U * 0.04, yW, [[0, '#3a2414'], [1, '#1e120a']]);
  c.fillRect(T.x, yW - U * 0.04, T.w, U * 0.04);
  const vxp = T.x + T.w * 0.5, vyp = yW - U * 0.04;
  c.fillStyle = vgrad(c, vyp - U * 0.08, vyp, [[0, '#3a5a7a'], [1, '#1a2a3a']]);
  c.beginPath(); c.moveTo(vxp - U * 0.02, vyp); c.quadraticCurveTo(vxp - U * 0.04, vyp - U * 0.05, vxp - U * 0.01, vyp - U * 0.08); c.lineTo(vxp + U * 0.01, vyp - U * 0.08); c.quadraticCurveTo(vxp + U * 0.04, vyp - U * 0.05, vxp + U * 0.02, vyp); c.fill();
  const fc = S.id === 'spring' ? ['#ffc4d6', '#f48fb1'] : S.id === 'summer' ? ['#6a3ac8', '#8a5ae8'] : S.id === 'autumn' ? ['#d8341c', '#f0a028'] : ['#c8241c', '#ffffff'];
  c.strokeStyle = '#4a3a20'; c.lineWidth = Math.max(0.6, U * 0.002);
  for (let i = 0; i < 4; i++) {
    const ex = vxp + (i - 1.5) * U * 0.03, ey = vyp - U * (0.13 + R() * 0.06);
    c.beginPath(); c.moveTo(vxp, vyp - U * 0.08); c.quadraticCurveTo(vxp + (ex - vxp) * 0.3, ey + U * 0.04, ex, ey); c.stroke();
    foliage(c, ex, ey, U * 0.018, U * 0.014, R, fc, 6, { size: 0.4 });
  }
  }
  // posts (hashira) and lintel
  const post = (px) => { c.fillStyle = hgrad(c, px - U * 0.012, px + U * 0.012, [[0, '#3a2414'], [0.4, '#6a4428'], [1, '#2a180c']]); c.fillRect(px - U * 0.012, yK, U * 0.024, yW - yK); };
  post(Wn.x - U * 0.015); post(Wn.x + Wn.w + U * 0.015); if (T.on) { post(T.x); post(T.x + T.w); }
  post(L.claw.x - L.claw.s * 0.45); post(w - U * 0.01);
  // window: outside view is painted elsewhere; frame, open shoji, sudare blind, sill + daruma
  c.clearRect(Wn.x, Wn.y, Wn.w, Wn.h);
  windowView(c, L, R, S, M);
  c.fillStyle = '#3a2414';
  c.fillRect(Wn.x - U * 0.012, Wn.y - U * 0.012, Wn.w + U * 0.024, U * 0.014);
  c.fillRect(Wn.x - U * 0.012, Wn.y + Wn.h, Wn.w + U * 0.024, U * 0.018);
  // shoji slid open to the right side of the window
  shoji(c, Wn.x + Wn.w * 0.72, Wn.y, Wn.w * 0.3, Wn.h, { cols: 2, rows: 6, frame: '#5a3a22' });
  // sudare blind rolled up
  c.fillStyle = vgrad(c, Wn.y, Wn.y + U * 0.04, [[0, '#c8a868'], [1, '#8a6a38']]);
  roundRect(c, Wn.x, Wn.y, Wn.w * 0.72, U * 0.035, U * 0.015); c.fill();
  c.strokeStyle = 'rgba(80,50,20,0.5)'; c.lineWidth = Math.max(0.5, U * 0.0012);
  c.beginPath(); for (let i = 1; i < 6; i++) { c.moveTo(Wn.x, Wn.y + i * U * 0.006); c.lineTo(Wn.x + Wn.w * 0.72, Wn.y + i * U * 0.006); } c.stroke();
  c.strokeStyle = '#c8241c'; c.lineWidth = Math.max(1, U * 0.003);
  c.beginPath(); c.moveTo(Wn.x + Wn.w * 0.15, Wn.y); c.lineTo(Wn.x + Wn.w * 0.15, Wn.y + U * 0.05); c.moveTo(Wn.x + Wn.w * 0.57, Wn.y); c.lineTo(Wn.x + Wn.w * 0.57, Wn.y + U * 0.05); c.stroke();
  daruma(c, Wn.x + Wn.w * 0.14, Wn.y + Wn.h, U * 0.08, '#c8241c');
  daruma(c, Wn.x + Wn.w * 0.28, Wn.y + Wn.h, U * 0.06, '#e8c040');
  daruma(c, Wn.x + Wn.w * 0.39, Wn.y + Wn.h, U * 0.045, '#f4f0ea');
  // ranma (carved transom) + ceiling
  c.fillStyle = vgrad(c, 0, yC, [[0, '#24160c'], [1, '#3a2414']]);
  c.fillRect(0, 0, w, yC);
  c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = Math.max(1, U * 0.003);
  for (let x = (w / 2) % (U * 0.12); x < w; x += U * 0.12) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, yC); c.stroke(); }
  c.fillStyle = '#e8d8b8'; c.fillRect(0, yC, w, yK - yC);
  // ranma: asanoha (hemp-leaf) kumiko lattice over backlit paper, in framed panels
  const rh = yK - yC;
  c.fillStyle = '#3a2414';
  c.fillRect(0, yC, w, U * 0.012); c.fillRect(0, yK - U * 0.012, w, U * 0.012);
  const cell = rh * 0.42;
  c.save();
  c.beginPath(); c.rect(0, yC + U * 0.012, w, rh - U * 0.024); c.clip();
  c.strokeStyle = '#4a2e18'; c.lineWidth = Math.max(0.8, U * 0.0022);
  c.beginPath();
  const yy0 = yC + U * 0.012;
  for (let gy = -1; gy < rh / cell + 1; gy++) {
    for (let gx = -1; gx < w / cell + 1; gx++) {
      const x0 = gx * cell, y0 = yy0 + gy * cell, cx = x0 + cell / 2, cy = y0 + cell / 2;
      c.moveTo(x0, y0); c.lineTo(x0 + cell, y0 + cell); c.moveTo(x0 + cell, y0); c.lineTo(x0, y0 + cell);
      c.moveTo(cx, y0); c.lineTo(cx, y0 + cell); c.moveTo(x0, cy); c.lineTo(x0 + cell, cy);
      c.moveTo(x0, y0); c.lineTo(cx, cy - cell * 0.18); c.lineTo(x0 + cell, y0);
      c.moveTo(x0, y0 + cell); c.lineTo(cx, cy + cell * 0.18); c.lineTo(x0 + cell, y0 + cell);
    }
  }
  c.stroke();
  c.restore();
  c.fillStyle = '#3a2414';
  for (let x = (w / 2) % (U * 0.34) - U * 0.01; x < w; x += U * 0.34) c.fillRect(x, yC, U * 0.02, rh);
  // nageshi beam (lintel)
  c.fillStyle = vgrad(c, yK - U * 0.004, yK + U * 0.022, [[0, '#7a5232'], [1, '#3a2414']]);
  c.fillRect(0, yK - U * 0.004, w, U * 0.026);
  // wall baseboard
  c.fillStyle = '#2a180c'; c.fillRect(0, yW - U * 0.012, w, U * 0.014);
  // tatami floor in perspective
  floor(c, L, R);
  // retro corner sits on a wooden platform
  const px0 = L.claw.x - L.claw.s * 0.5;
  c.fillStyle = vgrad(c, yW, L.arcade.y + U * 0.03, [[0, '#6a4428'], [1, '#3a2414']]);
  c.beginPath(); c.moveTo(px0, yW); c.lineTo(w, yW); c.lineTo(w, L.arcade.y + U * 0.03); c.lineTo(px0 - U * 0.05, L.arcade.y + U * 0.03); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = Math.max(0.5, U * 0.0015);
  for (let i = 1; i < 4; i++) { const yy = lerp(yW, L.arcade.y + U * 0.03, i / 4); c.beginPath(); c.moveTo(px0 - U * 0.05 * i / 4, yy); c.lineTo(w, yy); c.stroke(); }
  // neon tubes (unlit glass)
  for (const n of neonShapes(L)) {
    c.beginPath(); n.f(c);
    c.strokeStyle = rgba(mix(n.col, '#ffffff', 0.4), 0.55); c.lineWidth = Math.max(1, U * 0.005); c.lineJoin = 'round'; c.stroke();
  }
  clawMachine(c, L.claw, U);
  arcadeCabinet(c, L.arcade, U);
  manekiStatic(c, L.neko);
  // floor props
  cushion(c, L.go.x, L.go.y + U * 0.11, U * 0.14, '#2a3a6a');
  boardBlock(c, L.go.x, L.go.y, L.go.s, 'go', R);
  cushion(c, L.shogi.x - U * 0.02, L.shogi.y + U * 0.1, U * 0.13, '#8a2a2a');
  boardBlock(c, L.shogi.x, L.shogi.y, L.shogi.s, 'shogi', R);
  daruma(c, Math.max(U * 0.05, w * 0.03), h * 0.97, U * 0.13, '#c8241c');
  // hanafuda on a cushion at the front
  const Cd = L.cards;
  cushion(c, Cd.x, Cd.y + U * 0.02, U * 0.2, '#6a2a5a');
  for (let i = 0; i < 9; i++) hanafuda(c, Cd.x + (R() - 0.5) * U * 0.16, Cd.y - U * 0.015 + (R() - 0.5) * U * 0.02, U * 0.028, i === 4 ? -1 : i, (R() - 0.5) * 1.2);
  hanafuda(c, w - Cd.x, Cd.y + U * 0.01, U * 0.03, 2, 0.4);
  hanafuda(c, w - Cd.x + U * 0.04, Cd.y, U * 0.03, -1, -0.2);
}

function floor(c, L, R) {
  const { w, h, U, yW, vx, vy, D } = L;
  const zf = D / (yW - vy);
  const Y = (z) => vy + D / z, X = (Xw, z) => vx + (Xw * D) / z;
  const m = 0.36; // mat short side in world units
  c.fillStyle = vgrad(c, yW, h, [[0, '#a89a5a'], [1, '#c8b878']]);
  c.fillRect(0, yW, w, h - yW);
  // weave: fine horizontal lines
  c.strokeStyle = 'rgba(90,80,30,0.18)'; c.lineWidth = Math.max(0.5, U * 0.001);
  c.beginPath();
  for (let z = zf; z > 0.75; z -= 0.012 * z * z) { const y = Y(z); c.moveTo(0, y); c.lineTo(w, y); }
  c.stroke();
  // rows of mats with heri borders
  let row = 0;
  for (let z = zf; z > 0.7; z -= m, row++) {
    const z2 = z - m;
    const y1 = Y(z), y2 = Y(Math.max(0.6, z2));
    // light variation per mat
    const len = row % 2 ? 2 * m : m;
    const off = row % 2 ? 0 : m * 0.5;
    const span = (w / 2) * z / D + 2;
    for (let Xw = -Math.ceil(span / len) * len - off; Xw < span; Xw += len) {
      const a = X(Xw, z), b = X(Xw + len, z), a2 = X(Xw, Math.max(0.6, z2)), b2 = X(Xw + len, Math.max(0.6, z2));
      c.fillStyle = rgba(R() < 0.5 ? '#fff8d0' : '#5a4a10', 0.06 + R() * 0.05);
      c.beginPath(); c.moveTo(a, y1); c.lineTo(b, y1); c.lineTo(b2, y2); c.lineTo(a2, y2); c.closePath(); c.fill();
      // mat end seam
      c.strokeStyle = 'rgba(60,50,20,0.45)'; c.lineWidth = Math.max(0.5, U * 0.0012 / z);
      c.beginPath(); c.moveTo(a, y1); c.lineTo(a2, y2); c.stroke();
    }
    // heri (brocade border) along the row edge
    const hw = Math.max(1, U * 0.012 / z);
    c.fillStyle = '#1e2a22'; c.fillRect(0, y1 - hw / 2, w, hw);
    c.fillStyle = 'rgba(200,170,90,0.35)';
    for (let x = 0; x < w; x += hw * 3) c.fillRect(x, y1 - hw * 0.15, hw * 0.8, hw * 0.3);
  }
}

// ---------------------------------------------------------------- lights

function indoorMood(M) {
  // a warmer, less blue night indoors (lamps light the room)
  if (M.id === 'night') return { ...M, mul: [[0, '#5a5088'], [0.6, '#6a5a86'], [1, '#5a4a72']] };
  if (M.id === 'storm') return { ...M, mul: [[0, '#6a6e84'], [1, '#7a7a8a']] };
  if (M.id === 'cosmic') return { ...M, mul: [[0, '#3e3488'], [0.6, '#5a4aa0'], [1, '#4a3a7c']] };
  return M;
}

function staticLights(ctx, L, M) {
  const { U, w, h } = L;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (M.id === 'day' || M.id === 'dusk') {
    // daylight beam from the window across the tatami
    const Wn = L.win, col = M.id === 'dusk' ? '#ffa050' : '#fff2c8';
    ctx.fillStyle = rgba(col, M.id === 'dusk' ? 0.16 : 0.12);
    ctx.beginPath(); ctx.moveTo(Wn.x + Wn.w * 0.1, Wn.y + Wn.h); ctx.lineTo(Wn.x + Wn.w, Wn.y + Wn.h); ctx.lineTo(Wn.x + Wn.w * 1.9, h); ctx.lineTo(Wn.x + Wn.w * 0.4, h); ctx.closePath(); ctx.fill();
    sglow(ctx, Wn.x + Wn.w / 2, Wn.y + Wn.h / 2, Wn.w, col, 0.25, 1, 1);
  }
  if (M.lamp >= 0.5) {
    for (const Ln of L.lanterns) {
      sglow(ctx, Ln.x, Ln.y, Ln.r * 7, '#ffb050', 0.22 * M.lamp, 1, 1);
      sglow(ctx, Ln.x + (Ln.x - L.vx) * 0.15, L.yW + (h - L.yW) * 0.35, Ln.r * 6, '#ffb050', 0.14 * M.lamp, 0.35, 1);
    }
  }
  // arcade marquee + screen + claw machine glow
  const k = 0.35 + M.lamp * 0.65;
  const A = L.arcade, K = L.claw;
  sglow(ctx, A.x, A.y - A.s * 0.94, A.s * 0.4, '#ffb040', 0.35 * k, 0.6);
  sglow(ctx, A.scr.x + A.scr.w / 2, A.scr.y + A.scr.h / 2, A.s * 0.35, '#5ac8ff', 0.3 * k);
  sglow(ctx, K.glass.x + K.glass.w / 2, K.glass.y + K.glass.h / 2, K.s * 0.5, '#ff8ac8', 0.25 * k);
  sglow(ctx, K.x, K.y + U * 0.02, K.s * 0.5, '#ff6aa0', 0.2 * k, 0.25);
  ctx.restore();
  void w;
}

// ---------------------------------------------------------------- module

export default {
  id: 'gameroom',
  name: { en: 'Japanese Game Room', sv: 'Japanskt spelrum' },
  palette: { bg: '#24182a', accent: '#ff4aa0', ink: '#fffaf0', panel: '#f6efe0' },
  musicStyle: 'gameroom',

  drawBack(ctx, w, h, o = {}) {
    const M0 = moodOf(o), M = indoorMood(M0), S = seasonOf(o), L = layout(w, h), seed = o.seed || 1;
    const q = o.quality == null ? 2 : o.quality;
    const U = L.U, Wn = L.win;
    const R = rng(seed * 313 + 5);
    // sky seen through the window
    skyJP(ctx, Wn.x, Wn.y, Wn.w, Wn.h * 0.7, M.id, seed, { U: U * 0.6, sun: { x: Wn.x + Wn.w * 0.3, y: Wn.y + Wn.h * 0.2 }, clouds: 0.6 });
    graded(ctx, w, h, M, (c) => paintRoom(c, L, R, M, S, q), M.id === 'dusk' ? 0.85 : 1);
    staticLights(ctx, L, M);
    moodFinish(ctx, w, h, M, seed, { vig: M.id === 'day' ? 0.3 : 0.5, bleedTop: 0.55 });
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const M0 = moodOf(o), M = indoorMood(M0), S = seasonOf(o), L = layout(w, h), U = L.U, seed = o.seed || 1;
    const q = o.quality == null ? 2 : o.quality;
    const dim = { day: 0, dusk: -0.12, night: -0.35, storm: -0.3, boss: -0.3, cosmic: -0.35 }[M.id];
    const Wn = L.win;
    // weather outside the window
    ctx.save();
    ctx.beginPath(); ctx.rect(Wn.x, Wn.y, Wn.w, Wn.h); ctx.clip();
    const reg = { x0: Wn.x, w: Wn.w, y0: Wn.y, h: Wn.h, scale: 0.8 };
    if (M.id === 'storm') {
      rain(ctx, Wn.x, Wn.y, Wn.w, Wn.h, t, { n: q === 0 ? 50 : 100, U: U * 0.6, seed, wind: 0.35 });
      const f = flash(t, seed);
      if (f > 0.01) { ctx.fillStyle = `rgba(220,230,255,${f * 0.6})`; ctx.fillRect(Wn.x, Wn.y, Wn.w, Wn.h); }
    } else if (S.id === 'spring') petals(ctx, w, h, t, U, seed, 10, reg);
    else if (S.id === 'autumn') leaves(ctx, w, h, t, U, seed, 8, reg);
    else if (S.id === 'winter') snow(ctx, w, h, t, U, seed, 50, reg);
    else if (M.id === 'night' || M.id === 'dusk') fireflies(ctx, Wn.x, Wn.y + Wn.h * 0.4, Wn.w, Wn.h * 0.5, t, U * 0.7, seed, 8);
    ctx.restore();
    // arcade screen: retro pixel game
    const Sc = L.arcade.scr;
    ctx.save();
    ctx.beginPath(); ctx.rect(Sc.x, Sc.y, Sc.w, Sc.h); ctx.clip();
    ctx.fillStyle = '#060418'; ctx.fillRect(Sc.x, Sc.y, Sc.w, Sc.h);
    const px = Sc.w / 48;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 18; i++) { const sy = (i * 7.3 + t * 9 * (1 + (i % 3))) % 34; ctx.globalAlpha = 0.4 + (i % 3) * 0.2; ctx.fillRect(Sc.x + ((i * 17) % 48) * px, Sc.y + sy * px, px * 0.6, px * 0.6); }
    ctx.globalAlpha = 1;
    // a tiny falling-number puzzle: 9x9 cells, blocks drop and fill rows, a cursor blinks
    const cs = Sc.h / 11, gx0 = Sc.x + (Sc.w - cs * 9) / 2, gy0 = Sc.y + cs;
    ctx.strokeStyle = 'rgba(90,120,255,0.55)'; ctx.lineWidth = Math.max(0.5, cs * 0.06);
    ctx.strokeRect(gx0, gy0, cs * 9, cs * 9);
    ctx.beginPath(); for (let k = 3; k < 9; k += 3) { ctx.moveTo(gx0 + k * cs, gy0); ctx.lineTo(gx0 + k * cs, gy0 + 9 * cs); ctx.moveTo(gx0, gy0 + k * cs); ctx.lineTo(gx0 + 9 * cs, gy0 + k * cs); } ctx.stroke();
    const cyc = Math.floor(t / 0.35) % 60;
    const pal = ['#ff4a8a', '#ffd03a', '#3ae0ff', '#7aff7a', '#ff8a3a', '#c07aff'];
    for (let i = 0; i < cyc; i++) {
      const cx2 = (i * 5 + 2) % 9, cy2 = 8 - Math.floor(i / 9) % 9;
      ctx.fillStyle = pal[(i * 7) % 6];
      ctx.fillRect(gx0 + cx2 * cs + cs * 0.12, gy0 + cy2 * cs + cs * 0.12, cs * 0.76, cs * 0.76);
    }
    const fx = (cyc * 5 + 2) % 9, fy = Math.min(8 - Math.floor(cyc / 9) % 9, ((t % 0.35) / 0.35) * 9);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(gx0 + fx * cs + cs * 0.12, gy0 + fy * cs + cs * 0.12, cs * 0.76, cs * 0.76);
    if (Math.floor(t * 3) % 2) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(0.6, cs * 0.12); ctx.strokeRect(gx0 + 4 * cs, gy0 + 4 * cs, cs, cs); }
    ctx.fillStyle = '#ffd03a';
    for (let k = 0; k < 6; k++) if (((Math.floor(t * 2) >> k) & 1)) ctx.fillRect(Sc.x + Sc.w * 0.1 + k * cs * 0.8, Sc.y + cs * 0.25, cs * 0.6, cs * 0.5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = Sc.y; y < Sc.y + Sc.h; y += Math.max(2, px * 0.8)) ctx.fillRect(Sc.x, y, Sc.w, Math.max(1, px * 0.3));
    ctx.fillStyle = vgrad(ctx, Sc.y, Sc.y + Sc.h, [[0, 'rgba(255,255,255,0.12)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.2)']]);
    ctx.fillRect(Sc.x, Sc.y, Sc.w, Sc.h);
    ctx.restore();
    // claw: moves along the gantry, drops, rises
    const G = L.claw.glass, K = L.claw;
    const per = 7, ph = (t % per) / per;
    const cxp = G.x + G.w * (0.55 + 0.33 * Math.sin(t * 0.9));
    const drop = ph < 0.6 ? 0 : ph < 0.75 ? (ph - 0.6) / 0.15 : ph < 0.85 ? 1 : 1 - (ph - 0.85) / 0.15;
    const cyp = G.y + K.s * 0.03 + drop * G.h * 0.45;
    const open = ph > 0.6 && ph < 0.75 ? 1 : 0.3;
    ctx.save();
    ctx.beginPath(); ctx.rect(G.x, G.y, G.w, G.h); ctx.clip();
    ctx.fillStyle = shade('#d0c8d0', dim); ctx.fillRect(cxp - K.s * 0.03, G.y + K.s * 0.008, K.s * 0.06, K.s * 0.02);
    ctx.strokeStyle = shade('#a8a0a8', dim); ctx.lineWidth = Math.max(0.8, K.s * 0.005);
    ctx.beginPath(); ctx.moveTo(cxp, G.y + K.s * 0.02); ctx.lineTo(cxp, cyp); ctx.stroke();
    ctx.fillStyle = shade('#e8e0e8', dim); roundRect(ctx, cxp - K.s * 0.02, cyp, K.s * 0.04, K.s * 0.025, K.s * 0.008); ctx.fill();
    ctx.strokeStyle = shade('#c8c0c8', dim); ctx.lineWidth = Math.max(1, K.s * 0.008); ctx.lineCap = 'round';
    ctx.beginPath();
    for (const sd of [-1, 0, 1]) { const a = Math.PI / 2 + sd * (0.3 + open * 0.5); ctx.moveTo(cxp + sd * K.s * 0.01, cyp + K.s * 0.025); ctx.quadraticCurveTo(cxp + Math.cos(a) * K.s * 0.05 + sd * K.s * 0.02, cyp + K.s * 0.05, cxp + Math.cos(a) * K.s * 0.035, cyp + K.s * 0.08); }
    ctx.stroke();
    ctx.restore();
    // chasing bulbs around the claw machine header and posts
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const nb = 14, step = Math.floor(t * 7);
    const bspr = glowSprite('#ffe08a');
    for (let i = 0; i < nb; i++) {
      const u = i / (nb - 1);
      let bx, by;
      if (u < 0.3) { bx = G.x - K.s * 0.01; by = G.y + G.h - (u / 0.3) * G.h; }
      else if (u < 0.7) { bx = lerp(G.x, G.x + G.w, (u - 0.3) / 0.4); by = G.y - K.s * 0.125; }
      else { bx = G.x + G.w + K.s * 0.01; by = G.y + ((u - 0.7) / 0.3) * G.h; }
      const on = (i + step) % 3 === 0 ? 1 : 0.25;
      ctx.globalAlpha = on;
      const r = K.s * 0.03;
      ctx.drawImage(bspr, bx - r, by - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    // neon glow with flicker (each tube pre-rendered once per size)
    const dpr = dprOf(ctx);
    const nb2 = neonBox(L);
    for (let i = 0; i < 3; i++) {
      let f = 0.85 + 0.15 * Math.sin(t * 40 + i);
      if (i === 1 && (t % 5.3) < 0.25) f *= (Math.floor(t * 30) % 2) ? 0.15 : 1;
      const k2 = (0.45 + M.lamp * 0.55) * f;
      const spr = neonSprite(L, i, dpr);
      ctx.globalAlpha = Math.min(1, k2);
      ctx.drawImage(spr.cv, nb2.x, nb2.y, spr.cw, spr.ch);
    }
    ctx.globalAlpha = 1;
    // screen flicker glow onto the floor
    sglow(ctx, L.arcade.x, L.arcade.y, L.arcade.s * 0.4, '#5ac8ff', (0.12 + 0.04 * Math.sin(t * 13)) * (0.4 + M.lamp), 0.3);
    ctx.restore();
    // maneki-neko waving paw
    manekiPaw(ctx, L.neko, t, dim);
    // hanging paper lanterns swaying (lantern bodies pre-rendered)
    const lit = M.id === 'day' ? 0 : M.id === 'dusk' ? 0.6 : 1;
    for (let i = 0; i < L.lanterns.length; i++) {
      const Ln = L.lanterns[i];
      const a = Math.sin(t * 0.9 + Ln.ph) * 0.05 * (M.id === 'storm' ? 2 : 1);
      if (lit) {
        const f = noise1(t * 5 + Ln.ph, 2);
        const gx = Ln.x - Math.sin(a) * (Ln.y - L.yK), gy = L.yK + Math.cos(a) * (Ln.y - L.yK);
        ctx.globalCompositeOperation = 'lighter';
        sglow(ctx, gx, gy, Ln.r * 4.2, '#ffb050', (0.34 + 0.06 * f) * lit);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.save();
      ctx.translate(Ln.x, L.yK);
      ctx.rotate(a);
      const ly = Ln.y - L.yK;
      ctx.strokeStyle = shade('#2a1a10', dim); ctx.lineWidth = Math.max(1, U * 0.002);
      ctx.beginPath(); ctx.moveTo(0, -U * 0.01); ctx.lineTo(0, ly - Ln.r * 1.35); ctx.stroke();
      const spr = lanternSprite(Ln, i, lit, dim, M.id, dpr);
      ctx.drawImage(spr.cv, -spr.cw / 2, ly - spr.ch / 2, spr.cw, spr.ch);
      ctx.strokeStyle = shade('#d8a83a', dim); ctx.lineWidth = Math.max(1, U * 0.003);
      ctx.beginPath(); ctx.moveTo(0, ly + Ln.r * 1.4); ctx.lineTo(Math.sin(t * 1.3 + Ln.ph) * U * 0.004, ly + Ln.r * 2.1); ctx.stroke();
      ctx.restore();
    }
    if (M.id === 'day' || M.id === 'dusk') motes(ctx, Wn.x + Wn.w * 0.3, Wn.y + Wn.h * 0.5, Wn.w * 1.3, h - Wn.y - Wn.h * 0.5, t, 26, seed, U, M.id === 'dusk' ? '#ffc890' : '#fff6d8', 0.45);
  },

  drawFront(ctx, w, h, t, o = {}) {
    const M = moodOf(o), U = Math.min(w, h), seed = o.seed || 1;
    const q = o.quality == null ? 2 : o.quality;
    if (M.id === 'storm') flashOverlay(ctx, w, h, flash(t, seed), 0.12);
    if (M.id === 'boss') bossFx(ctx, w, h, t, U, seed, q, { n: 34, smokeA: 0.3 });
    if (M.id === 'cosmic') cosmicFx(ctx, w, h, t, U, seed, q === 0 ? 7 : 12);
  },
};
