// Madame Tsuru — an elegant red-crowned crane, hostess and jazz singer of the Tokyo lounge.
// Long graceful neck, red crown, a sleek midnight kimono-gown with gold flying cranes,
// pearl necklace, wing "sleeves" whose primaries gesture like fingers, and a black plume bustle.
import {
  TAU, clamp, lerp, shade, mix, rgba, ellipse, circle, blob, curve, volume, vgrad,
  contactShadow, eye, brow,
} from '../kit.js';
import {
  INK, rigPose, armPts, armDir, segGrad, limb2, tube, styledEye, emote, impact, sparkle, band, ik,
  seigaiha, pattern, easeOut, bump,
} from './_kitB.js';

const WHITE = '#fbf8f3';
const WHITE_S = '#cfd3e0';
const BLACK = '#1a1a22';
const CROWN = '#e2242f';
const BEAK = '#d6cfa6';
const BEAK_D = '#7e8158';
const GOWN = '#17193a';
const GOWN_L = '#2d3270';
const GOLD = '#e9bf55';
const GOLD_D = '#9a6d1c';
const LEG = '#3b3942';
const PEARL = '#f6f1ec';

const HIP_Y = -178;
const SH_X = 34, SH_Y = -92;
const L1 = 50, L2 = 46;

// ------------------------------------------------------------------ poses
// nk: neck lean (rad, + towards the beak side), nc: S-curve, nl: neck length factor
const Rr = (x, y) => ik(1, SH_X, SH_Y, x, y, L1, L2, 0);
const Ll = (x, y) => ik(-1, -SH_X, SH_Y, x, y, L1, L2, 0);
const HIP_L = ik(-1, -SH_X, SH_Y, -38, -8, L1, L2, 1);
const GESTURE = Rr(54, -40);

const MOODS = {
  idle: (t) => ({
    rot: Math.sin(t * 0.8) * 0.02, ht: 0.08 + Math.sin(t * 0.9) * 0.05,
    la: HIP_L.a, le: HIP_L.e, lh: 'fist', ra: GESTURE.a + Math.sin(t * 1.2) * 0.06, re: GESTURE.e + Math.sin(t * 1.2 + 1) * 0.1, rh: 'open',
    nk: 0.12 + Math.sin(t * 0.9) * 0.04, nc: 1, nl: 1, lid: 0.42, mouth: 'smile', br: 0.15,
  }),
  think: (t) => {
    const r = Rr(30, -150);
    return { rot: -0.03, ht: -0.2 + Math.sin(t * 0.8) * 0.04, la: HIP_L.a, le: HIP_L.e, lh: 'fist', ra: r.a, re: r.e, rh: 'point',
      nk: 0.05, nc: 1.3, nl: 0.95, br: 0.4, bt: -0.2, lid: 0.3, mouth: 'flat', emote: 'think', eyeUp: 1 };
  },
  happy: (t) => ({
    y: -Math.abs(Math.sin(t * 3.2)) * 4, rot: Math.sin(t * 1.6) * 0.04, ht: -0.32 + Math.sin(t * 3.2) * 0.05,
    la: 1.55 + Math.sin(t * 1.6) * 0.15, le: 0.5, ra: 1.75 - Math.sin(t * 1.6) * 0.15, re: 0.4, lh: 'open', rh: 'open',
    nk: -0.05 + Math.sin(t * 1.6) * 0.06, nc: 0.6, nl: 1.08, br: 0.6, mouth: 'open', mo: 0.35 + Math.sin(t * 6) * 0.15, eyes: 'happy', sing: 1, blush: 1,
  }),
  sad: (t) => {
    const r = Rr(6, -60);
    return { y: 2, ht: 0.35 + Math.sin(t * 0.7) * 0.03, rot: 0.02,
      la: 0.08, le: 0.05, lh: 'open', ra: r.a, re: r.e, rh: 'fist',
      nk: 0.55, nc: -0.6, nl: 0.85, br: 0.4, bt: -0.42, lid: 0.5, mouth: 'frown', emote: 'sweat', eyeDown: 1 };
  },
  angry: (t) => {
    const r = ik(1, SH_X, SH_Y, 40, -8, L1, L2, 1);
    return { x: Math.sin(t * 34) * 1.2, rot: 0.03, ht: -0.08, la: HIP_L.a, le: HIP_L.e, ra: r.a, re: r.e, lh: 'fist', rh: 'fist',
      nk: 0.28, nc: 1.6, nl: 0.92, br: -0.7, bt: 0.5, lid: 0.2, mouth: 'open', mo: 0.35, emote: 'angry', crown: 1, ruffle: 1 };
  },
  taunt: (t) => ({
    rot: -0.04, ht: -0.25 + Math.sin(t * 2) * 0.03, la: HIP_L.a, le: HIP_L.e, lh: 'fist',
    ra: 2.0, re: 1.3 + Math.sin(t * 7) * 0.25, rh: 'point',
    nk: -0.12, nc: 0.8, nl: 1.05, br: 0.5, bt: 0.25, lid: 0.45, mouth: 'smirk', emote: 'smug', wink: 1,
  }),
  surprised: (t) => ({
    y: -6, ht: -0.06 + Math.sin(t * 9) * 0.03, la: 1.4, le: 0.9, ra: 1.4, re: 0.9, lh: 'open', rh: 'open',
    nk: -0.08, nc: 0.2, nl: 1.22, br: 1, bt: -0.1, lid: 0, mouth: 'o', eyes: 'wide', emote: 'shock', crown: 0.6, ruffle: 0.7,
  }),
  win: (t) => ({
    y: -Math.abs(Math.sin(t * 2.6)) * 6, ht: -0.4 + Math.sin(t * 2.6) * 0.05,
    la: 2.45 + Math.sin(t * 2.6) * 0.1, le: 0.2, ra: 2.45 - Math.sin(t * 2.6) * 0.1, re: 0.2, lh: 'open', rh: 'open',
    nk: -0.1, nc: 0.4, nl: 1.15, br: 0.8, mouth: 'open', mo: 0.5, eyes: 'happy', emote: 'sparkle', sing: 1, blush: 1,
  }),
  lose: (t) => {
    const r = Rr(34, -128);
    return { y: 6, ht: 0.5 + Math.sin(t * 1.1) * 0.04, rot: -0.05,
      la: 0.1, le: 0.1, lh: 'open', ra: r.a, re: r.e, rh: 'open',
      nk: 0.75, nc: -1, nl: 0.82, br: 0.35, bt: -0.5, lid: 0.55, mouth: 'wail', mo: 0.2, emote: 'tears', eyeDown: 1, ruffle: 0.4 };
  },
};
const BOW_L = ik(-1, -SH_X, SH_Y, -8, -26, L1, L2, 0), BOW_R = ik(1, SH_X, SH_Y, 8, -24, L1, L2, 0);
const BASE = {
  nk: 0.1, nc: 1, nl: 1, eyeUp: 0, eyeDown: 0, blush: 0, crown: 0, ruffle: 0, sing: 0, wink: 0,
  placeA: 1.75, placeE: 0.35, placeHand: 'point',
  bowArms: { la: BOW_L.a, le: BOW_L.e, ra: BOW_R.a, re: BOW_R.e }, bowHand: 'fist',
};

// ------------------------------------------------------------------ textures
function craneGlyph(g, x, y, s, rot, col) {
  // a flying crane silhouette: body, long neck, outstretched wings, trailing legs
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-10, 0); g.quadraticCurveTo(0, -3, 10, 0); g.quadraticCurveTo(0, 3, -10, 0); g.fill();
  g.lineWidth = 1.4; g.beginPath(); g.moveTo(9, -0.5); g.quadraticCurveTo(15, -3, 20, -2); g.stroke();
  g.beginPath(); g.moveTo(20, -2); g.lineTo(24, -1); g.lineWidth = 0.8; g.stroke();
  g.lineWidth = 0.9; g.beginPath(); g.moveTo(-9, 0); g.lineTo(-20, 2); g.moveTo(-9, 0.5); g.lineTo(-19, 4); g.stroke();
  for (const sy of [-1, 1]) {
    g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(-2, sy * 10, -10, sy * 18); g.lineTo(-4, sy * 17); g.lineTo(0, sy * 14); g.lineTo(4, sy * 9); g.quadraticCurveTo(5, sy * 4, 4, 0); g.closePath(); g.fill();
  }
  g.restore();
}
const gownPrint = (ctx) => pattern(ctx, 'tsuru-cranes', 90, 90, (g) => {
  for (const [x, y, sc, r] of [[24, 26, 1.05, -0.35], [68, 66, 0.9, 0.25]]) {
    for (const dx of [-90, 0, 90]) for (const dy of [-90, 0, 90]) craneGlyph(g, x + dx, y + dy, sc, r, 'rgba(233,191,85,0.85)');
  }
  g.fillStyle = 'rgba(233,191,85,0.45)';
  for (const [x, y] of [[60, 18], [18, 70], [80, 40], [40, 52]]) { g.beginPath(); g.arc(x, y, 1.4, 0, TAU); g.fill(); }
  // tiny cloud swirls
  g.strokeStyle = 'rgba(233,191,85,0.4)'; g.lineWidth = 1;
  for (const [x, y] of [[48, 14], [6, 48]]) { g.beginPath(); g.arc(x, y, 4, Math.PI, TAU); g.arc(x + 7, y, 3, Math.PI, TAU); g.stroke(); }
}, GOWN, 2);
const hemWaves = (ctx) => seigaiha(ctx, 'tsuru-hem', 8, GOWN, 'rgba(233,191,85,0.8)', 1, 3);

// ------------------------------------------------------------------ feathers
const FGRAD = new Map();
function featherPath(ctx, len, w) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(w * 0.7, len * 0.15, w * 0.6, len * 0.75, w * 0.1, len);
  ctx.quadraticCurveTo(0, len * 1.04, -w * 0.15, len * 0.98);
  ctx.bezierCurveTo(-w * 0.6, len * 0.7, -w * 0.6, len * 0.15, 0, 0);
  ctx.closePath();
}
/** One feather from (x, y) pointing along canvas angle ang; tip: fraction of length painted black. */
function feather(ctx, x, y, len, w, ang, tip, q, lw = 2) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang - Math.PI / 2);
  featherPath(ctx, len, w);
  const key = len + '|' + tip;
  let g = FGRAD.get(key);
  if (!g) {
    g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, WHITE); g.addColorStop(Math.max(0.01, 1 - tip - 0.12), WHITE);
    g.addColorStop(Math.max(0.02, 1 - tip), tip > 0.3 ? '#2a2a36' : '#c8cbd8'); g.addColorStop(1, BLACK);
    FGRAD.set(key, g);
  }
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  if (q > 0) {
    ctx.strokeStyle = 'rgba(120,120,150,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(w * 0.08, len * 0.5, 0, len * 0.94); ctx.stroke();
  }
  ctx.restore();
}

function drawBustle(ctx, s, p, hx, hy) {
  // black plumes (the crane's "tail") fanning out behind the hips like a bustle
  const q = s.quality;
  const n = q > 0 ? 5 : 3;
  for (const side of [-1, 1]) {
    for (let i = n - 1; i >= 0; i--) {
      const k = i / (n - 1);
      const sw = Math.sin(s.t * 1.3 + i * 0.7 + side) * 0.06 + p.ruffle * Math.sin(s.t * 20 + i) * 0.05;
      const ang = Math.PI / 2 - side * (0.28 + k * 0.42) + sw;
      const len = 104 - k * 20;
      ctx.save(); ctx.translate(hx + side * (24 + k * 6), hy + 2 - k * 12); ctx.rotate(ang - Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(18, len * 0.2, 20 + side * 8, len * 0.62, side * 18, len);
      ctx.quadraticCurveTo(side * 22, len * 1.04, side * 10, len * 0.98);
      ctx.bezierCurveTo(side * 4 - 10, len * 0.78, -16, len * 0.3, 0, 0);
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, 0, len, [[0, '#3a3c55'], [0.5, '#1d1e2c'], [1, '#05050a']]); ctx.fill();
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
      if (q > 1) { ctx.strokeStyle = 'rgba(130,140,200,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2, 6); ctx.bezierCurveTo(8, len * 0.3, 8, len * 0.7, side * 12, len - 4); ctx.stroke(); }
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------------ legs + gown
function drawLegs(ctx, s, p, hx, fL, fR) {
  for (const [f, side] of [[fL, -1], [fR, 1]]) {
    const top = { x: hx + side * 10, y: -110 + p.y };
    ctx.lineCap = 'round';
    tube(ctx, top.x, top.y, f.x, f.y - 8, 11, 8);
    ctx.fillStyle = segGrad(ctx, top.x, top.y, f.x, f.y, 6, LEG, 0.25, 0.3); ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    // scaled texture
    if (s.quality > 1) {
      ctx.strokeStyle = 'rgba(200,200,220,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 6; i++) { const u = i / 6, x = lerp(top.x, f.x, u), y = lerp(top.y, f.y - 8, u); ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y + 1.5); }
      ctx.stroke();
    }
    // gold anklet
    ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(f.x - 6, f.y - 17); ctx.lineTo(f.x + 6, f.y - 16); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4; ctx.stroke();
    // three slender toes + a little lacquered geta heel under the foot
    ctx.save(); ctx.translate(f.x, f.y); ctx.scale(side, 1);
    ctx.fillStyle = '#1b1b24'; ctx.fillRect(-12, -3, 30, 4);
    ctx.fillStyle = CROWN; ctx.fillRect(-12, -6, 30, 3); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.strokeRect(-12, -6, 30, 7);
    ctx.strokeStyle = INK; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(20, -7); ctx.moveTo(0, -8); ctx.lineTo(16, -11); ctx.moveTo(0, -8); ctx.lineTo(-9, -7); ctx.stroke();
    ctx.strokeStyle = LEG; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
}

function drawSkirt(ctx, s, p, hx, hy) {
  const q = s.quality;
  const sway = Math.sin(s.t * 1.1) * 3 + p.rot * 40;
  const hemY = -58 + p.y;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(hx - 40, hy - 4);
    ctx.bezierCurveTo(hx - 46, hy + 40, hx - 28, hemY - 46, hx - 30 + sway * 0.4, hemY - 22);
    ctx.lineTo(hx - 24 + sway * 0.4, hemY - 30);   // side slit (viewer's left)
    ctx.quadraticCurveTo(hx - 34 + sway, hemY - 6, hx - 62 + sway, hemY + 6);
    ctx.quadraticCurveTo(hx - 30 + sway, hemY + 16, hx + 4 + sway * 0.8, hemY + 12);
    ctx.quadraticCurveTo(hx + 36 + sway, hemY + 14, hx + 64 + sway, hemY + 4);
    ctx.quadraticCurveTo(hx + 50 + sway, hemY - 4, hx + 34 + sway * 0.4, hemY - 20);
    ctx.bezierCurveTo(hx + 28, hemY - 46, hx + 46, hy + 40, hx + 40, hy - 4);
    ctx.closePath();
  };
  shape();
  const g = ctx.createLinearGradient(hx - 50, 0, hx + 50, 0);
  g.addColorStop(0, GOWN_L); g.addColorStop(0.35, GOWN); g.addColorStop(1, '#0a0b1c');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); shape(); ctx.clip();
  if (q > 0) { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * 0.9; ctx.fillStyle = gownPrint(ctx); ctx.fillRect(hx - 70, hy - 10, 140, hemY - hy + 30); ctx.globalAlpha = a0; }
  // gold seigaiha band at the hem
  ctx.fillStyle = q > 0 ? hemWaves(ctx) : GOLD_D; ctx.fillRect(hx - 80, hemY - 12, 160, 30);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(hx - 70, hemY - 13); ctx.quadraticCurveTo(hx, hemY - 9, hx + 70, hemY - 13); ctx.stroke();
  // satin sheen + folds
  ctx.strokeStyle = 'rgba(160,170,255,0.25)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx - 26, hy + 10); ctx.bezierCurveTo(hx - 32, hy + 50, hx - 18, hemY - 40, hx - 24 + sway * 0.4, hemY - 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,10,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hx + 14, hy + 6); ctx.quadraticCurveTo(hx + 20, hy + 60, hx + 30 + sway * 0.5, hemY + 4); ctx.moveTo(hx + 28, hemY - 20); ctx.quadraticCurveTo(hx + 40, hemY - 6, hx + 46 + sway, hemY + 6); ctx.stroke();
  ctx.restore();
  band(ctx, shape, 'rgba(0,0,0,0.45)', 16, -8, 0);
  shape(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
}

// ------------------------------------------------------------------ torso
function drawTorso(ctx, s, p) {
  const q = s.quality, br = s.breath * 1.2;
  const shY = SH_Y - br;
  // white breast plumage above the neckline
  const chest = () => {
    ctx.beginPath();
    ctx.moveTo(-34, -40);
    ctx.bezierCurveTo(-40, -64, -40, shY + 10, -26, shY - 2);
    ctx.quadraticCurveTo(0, shY - 12, 26, shY - 2);
    ctx.bezierCurveTo(40, shY + 10, 40, -64, 34, -40);
    ctx.closePath();
  };
  chest(); ctx.fillStyle = volume(ctx, -8, shY + 20, 50, WHITE, 0.1, 0.18); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.save(); chest(); ctx.clip();
    ctx.strokeStyle = rgba(WHITE_S, 0.9); ctx.lineWidth = 1.3;
    for (let r = 0; r < 4; r++) for (let i = -3; i <= 3; i++) {
      const x = i * 11 + (r % 2) * 5, y = shY + 10 + r * 9;
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();
  }
  // bodice of the kimono-gown: crossed collar (left over right), gold-edged
  const bod = () => {
    ctx.beginPath();
    ctx.moveTo(-36, 2);
    ctx.bezierCurveTo(-40, -30, -40, -56, -30, shY + 14);
    ctx.lineTo(-22, shY + 10);
    ctx.lineTo(6, -40);           // under panel edge (viewer-left shoulder down to the right)
    ctx.lineTo(24, shY + 8);      // top panel from viewer-right shoulder
    ctx.lineTo(30, shY + 14);
    ctx.bezierCurveTo(40, -56, 40, -30, 36, 2);
    ctx.closePath();
  };
  bod();
  const g = ctx.createLinearGradient(-40, 0, 40, 0);
  g.addColorStop(0, GOWN_L); g.addColorStop(0.4, GOWN); g.addColorStop(1, '#0a0b1c');
  ctx.fillStyle = g; ctx.fill();
  if (q > 0) { ctx.save(); bod(); ctx.clip(); ctx.globalAlpha = 0.85; ctx.fillStyle = gownPrint(ctx); ctx.fillRect(-44, shY, 88, 110); ctx.restore(); }
  band(ctx, bod, 'rgba(0,0,0,0.5)', 12, -6, 0);
  bod(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  // collar bands: gold over white
  const collar = (a, b, wOut, col) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0] + nx * wOut, b[1] + ny * wOut); ctx.lineTo(a[0] + nx * wOut, a[1] + ny * wOut); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  };
  collar([-22, shY + 10], [8, -38], -7, GOLD);
  collar([24, shY + 8], [-4, -40], 8, '#ffffff');
  collar([31, shY + 12], [2, -40], 8, GOLD);
  if (q > 1) {
    for (let i = 0; i < 3; i++) sparkle(ctx, lerp(28, 2, 0.2 + i * 0.3), lerp(shY + 12, -40, 0.2 + i * 0.3), 3 + 2 * Math.sin(s.t * 3 + i * 2), '#fff6d0', 0.8);
  }
}

function drawObi(ctx, s, p) {
  const q = s.quality;
  const ob = () => {
    ctx.beginPath();
    ctx.moveTo(-38, -42); ctx.quadraticCurveTo(0, -46, 38, -42);
    ctx.quadraticCurveTo(41, -20, 38, 2);
    ctx.quadraticCurveTo(0, 5, -38, 2);
    ctx.quadraticCurveTo(-41, -20, -38, -42);
    ctx.closePath();
  };
  ob();
  const g = ctx.createLinearGradient(-40, -44, 40, 4);
  g.addColorStop(0, '#fff0b8'); g.addColorStop(0.3, GOLD); g.addColorStop(0.7, shade(GOLD, -0.15)); g.addColorStop(1, GOLD_D);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ob(); ctx.clip();
  // brocade: woven kikko-like diamonds
  if (q > 0) {
    ctx.strokeStyle = 'rgba(120,70,10,0.45)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -48; x < 48; x += 10) { ctx.moveTo(x, -46); ctx.lineTo(x + 28, 6); ctx.moveTo(x + 28, -46); ctx.lineTo(x, 6); }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(23,25,58,0.85)'; ctx.fillRect(-44, -36, 88, 3); ctx.fillRect(-44, -6, 88, 3);
  // moving glint of light across the gold
  const gx = ((s.t * 40) % 160) - 80;
  const sh = ctx.createLinearGradient(gx - 16, 0, gx + 16, 0);
  sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.5)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sh; ctx.fillRect(gx - 16, -46, 32, 52);
  ctx.restore();
  ob(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  // red obijime with a pearl obidome
  ctx.strokeStyle = INK; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-38, -20); ctx.quadraticCurveTo(0, -22, 38, -20); ctx.stroke();
  ctx.strokeStyle = CROWN; ctx.lineWidth = 4.2; ctx.stroke();
  circle(ctx, 2, -21, 7.5); ctx.fillStyle = volume(ctx, 2, -21, 7.5, PEARL, 0.5, 0.25); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, 0, -23.5, 2); ctx.fillStyle = '#ffffff'; ctx.fill();
}

// ------------------------------------------------------------------ neck + head
function neckGeom(p, s) {
  const len = 92 * p.nl;
  const bx = 0, by = SH_Y - 6 - s.breath * 1.2;
  const ex = bx + Math.sin(p.nk) * len, ey = by - Math.cos(p.nk) * len;
  const c1 = [bx - p.nc * 16, by - len * 0.38];
  const c2 = [ex + p.nc * 22 - Math.sin(p.nk) * 10, ey + len * 0.42];
  const at = (u) => {
    const v = 1 - u;
    return [v * v * v * bx + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * ex,
      v * v * v * by + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * ey];
  };
  return { at, ex, ey, len };
}

function drawNeck(ctx, s, p, N) {
  const q = s.quality;
  const n = 14, L = [], R = [], C = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = N.at(Math.max(0, u - 0.02)), b = N.at(Math.min(1, u + 0.02)), c = N.at(u);
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const w = lerp(34, 19, Math.pow(u, 0.7)) / 2;
    const rf = p.ruffle > 0.05 && i % 2 && i > 1 && i < n ? p.ruffle * 4 * (0.6 + 0.4 * Math.sin(s.t * 18 + i)) : 0;
    L.push([c[0] + dy / l * (w + rf), c[1] - dx / l * (w + rf)]); R.push([c[0] - dy / l * (w + rf * 0.5), c[1] + dx / l * (w + rf * 0.5)]); C.push(c);
  }
  // L is the left (nape) side for an upward neck
  const outline = () => {
    ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i <= n; i++) ctx.lineTo(L[i][0], L[i][1]);
    for (let i = n; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath();
  };
  outline();
  ctx.fillStyle = BLACK; ctx.fill();
  ctx.save(); outline(); ctx.clip();
  // white nape stripe (from behind the eye down the back of the neck)
  ctx.beginPath();
  for (let i = 3; i <= n; i++) { const t = (i - 3) / (n - 3); const P = [lerp(C[i][0], L[i][0], 0.15 - t * 0.1), lerp(C[i][1], L[i][1], 0.15 - t * 0.1)]; if (i === 3) ctx.moveTo(P[0], P[1]); else ctx.lineTo(P[0], P[1]); }
  for (let i = n; i >= 3; i--) ctx.lineTo(L[i][0] + (L[i][0] - C[i][0]) * 0.3, L[i][1] + (L[i][1] - C[i][1]) * 0.3);
  ctx.closePath(); ctx.fillStyle = WHITE; ctx.fill();
  // white lower neck blending into the breast
  ctx.beginPath(); ctx.moveTo(L[0][0] - 6, L[0][1] + 4);
  for (let i = 0; i <= 3; i++) ctx.lineTo(L[i][0] - 4, L[i][1]);
  ctx.quadraticCurveTo(C[4][0], C[4][1], R[3][0] + 4, R[3][1]);
  for (let i = 3; i >= 0; i--) ctx.lineTo(R[i][0] + 4, R[i][1]);
  ctx.closePath(); ctx.fillStyle = WHITE; ctx.fill();
  // satin sheen on the black
  if (q > 0) {
    ctx.strokeStyle = 'rgba(150,160,220,0.35)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 4; i < n; i++) { const P = [lerp(C[i][0], R[i][0], 0.45), lerp(C[i][1], R[i][1], 0.45)]; if (i === 4) ctx.moveTo(P[0], P[1]); else ctx.lineTo(P[0], P[1]); }
    ctx.stroke();
  }
  ctx.restore();
  outline(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // pearl necklace: two strands draped from the base of the neck over the breast plumage
  const nb = N.at(0.04);
  for (let k = 0; k < 2; k++) {
    const hw = 17 + k * 5, sag = 12 + k * 11;
    const m = 11 + k * 3;
    for (let j = 0; j <= m; j++) {
      const u = j / m;
      const x = nb[0] - hw + u * hw * 2, y = nb[1] - 4 + k * 2 + Math.sin(u * Math.PI) * sag;
      const r = 3.6 - k * 0.2;
      circle(ctx, x, y, r); ctx.fillStyle = PEARL; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = INK; ctx.stroke();
      if (q > 0) { circle(ctx, x - r * 0.35, y - r * 0.35, r * 0.38); ctx.fillStyle = '#ffffff'; ctx.fill(); }
    }
  }
  // pendant pearl drop
  const px = nb[0], py = nb[1] + 20;
  const sw = Math.sin(s.t * 2) * 2;
  ctx.beginPath(); ctx.moveTo(px + sw * 0.5, py - 4); ctx.lineTo(px + sw, py + 4); ctx.lineWidth = 1.2; ctx.strokeStyle = GOLD_D; ctx.stroke();
  ellipse(ctx, px + sw, py + 9, 4.5, 6); ctx.fillStyle = volume(ctx, px + sw, py + 9, 6, '#fde6ee', 0.5, 0.25); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
}

function beakShape(p) {
  return p;
}

function drawHead(ctx, s, p) {
  const q = s.quality, lx = s.look.x, ly = s.look.y;
  const fx = lx * 3, fy = ly * 2 + (p.bowK || 0) * 6;
  // open amount of the beak from the mouth shape + talking
  const base = { grin: 0.5, open: 0.55, o: 0.7, wail: 0.6, teeth: 0.35 }[p.mouth] || 0;
  const open = clamp(base + p.mo + s.talk * 0.7, 0, 1.2);
  // crown (red skin cap), bigger and brighter when angry
  const cr = 1 + p.crown * 0.35 + Math.sin(s.t * 12) * 0.05 * p.crown;
  // head
  const head = () => blob(ctx, [[-28, 6], [-28, -14], [-15, -30], [6, -33], [24, -24], [33, -6], [30, 10], [14, 22], [-6, 25], [-21, 19]], 0.6);
  head();
  ctx.fillStyle = volume(ctx, -6, -8, 36, WHITE, 0.1, 0.2); ctx.fill();
  ctx.save(); head(); ctx.clip();
  // black face mask: lores, cheeks and throat sweep down into the neck
  ctx.beginPath();
  ctx.moveTo(34, 2); ctx.bezierCurveTo(18, 2, 4, 10, -4, 15); ctx.bezierCurveTo(-12, 21, -22, 26, -26, 34);
  ctx.lineTo(40, 40); ctx.closePath();
  ctx.fillStyle = BLACK; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-31, -2); ctx.quadraticCurveTo(-26, -8, -20, -4); ctx.lineTo(-30, 10); ctx.closePath(); ctx.fillStyle = BLACK; ctx.fill();
  // red crown
  ctx.save(); ctx.translate(0, -28); ctx.scale(cr, cr);
  ellipse(ctx, 0, 0, 15, 8); ctx.fillStyle = volume(ctx, -2, -2, 18, CROWN, 0.35, 0.25); ctx.fill();
  if (q > 1) { ctx.fillStyle = 'rgba(120,0,10,0.45)'; for (let i = 0; i < 7; i++) { circle(ctx, -12 + i * 4, 2 + (i % 2) * 2, 1.2); ctx.fill(); } }
  ctx.restore();
  if (q > 0) band(ctx, head, 'rgba(60,60,100,0.35)', 10, -5, -3);
  ctx.restore();
  // red crown rim over the outline (sits proud of the head)
  ctx.save(); ctx.translate(0, -28); ctx.scale(cr, cr);
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 8, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  if (p.crown > 0.3) {
    // crown "flares": tiny feathers standing up
    ctx.strokeStyle = CROWN; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const a = -Math.PI * (0.2 + i * 0.15); ctx.beginPath(); ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * (24 + Math.sin(s.t * 20 + i) * 2), Math.sin(a) * 18); ctx.stroke(); }
  }
  ctx.restore();
  head(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // little gold hair ornament with a dangling pearl behind the crown
  ctx.save(); ctx.translate(-22, -24); ctx.rotate(-0.5);
  ctx.fillStyle = GOLD; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(0, -12, 10, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 3; i++) { circle(ctx, -5 + i * 5, -4, 1.6); ctx.fillStyle = PEARL; ctx.fill(); }
  const sw = Math.sin(s.t * 2.2) * 0.25 - p.ht * 0.8;
  ctx.save(); ctx.rotate(sw + 0.5);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 16); ctx.lineWidth = 1; ctx.strokeStyle = GOLD_D; ctx.stroke();
  circle(ctx, 0, 19, 3.3); ctx.fillStyle = PEARL; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  ctx.restore();
  // blush
  const bl = 0.25 + p.blush * 0.3;
  const gb = ctx.createRadialGradient(-14 + fx, 8 + fy, 1, -14 + fx, 8 + fy, 9);
  gb.addColorStop(0, `rgba(255,110,140,${bl})`); gb.addColorStop(1, 'rgba(255,110,140,0)');
  ctx.fillStyle = gb; ctx.fillRect(-26 + fx, -4 + fy, 24, 24);
  // eyes with smoky gold eyeshadow and long lashes
  const look = { x: lx * 0.8 + 0.25 + (p.lookX || 0) * 0.5, y: ly - p.eyeUp * 0.7 + p.eyeDown * 0.6 };
  const eyes = [[-12, -3, 8, -1], [9, -4, 7.4, 1]];
  for (const [x0, y0, r, side] of eyes) {
    const x = x0 + fx, y = y0 + fy;
    const sh = ctx.createRadialGradient(x, y - r * 0.6, 1, x, y - r * 0.6, r * 1.9);
    sh.addColorStop(0, 'rgba(214,150,60,0.75)'); sh.addColorStop(0.6, 'rgba(160,60,110,0.35)'); sh.addColorStop(1, 'rgba(160,60,110,0)');
    ctx.fillStyle = sh; ctx.fillRect(x - r * 2, y - r * 2.6, r * 4, r * 2.8);
    const style = p.wink > 0.5 && side > 0 ? 'happy' : p.eyes;
    styledEye(ctx, x, y, r, style, side, {
      r, iris: 0.7, irisColor: '#6b3a12', look, blink: s.blink, lidTop: p.lid,
      lidAngle: p.bt * 0.5 * -side, skin: side > 0 ? '#f3f0ea' : WHITE, squint: p.sqz, ink: INK, lash: true,
    }, eye, s.t);
    // extra-long diva lashes at the outer corner
    if (style !== 'happy') {
      const cl = clamp(Math.max(s.blink, p.lid));
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      const ox = x + side * r * 0.9, oy = y - r * 0.5 + cl * r;
      ctx.moveTo(ox, oy); ctx.quadraticCurveTo(ox + side * 6, oy - 3, ox + side * 9, oy - 8);
      ctx.moveTo(ox - side * 2, oy - 2); ctx.quadraticCurveTo(ox + side * 3, oy - 6, ox + side * 4, oy - 11);
      ctx.stroke();
    }
    // slender painted brows
    brow(ctx, x, y - r - 7, r * 1.9, p.br, p.bt, side, '#2a1d2a', 2.4);
  }
  // beak (3/4 view, pointing to the viewer's right and slightly down)
  const bx = 16 + fx * 0.8, by = 6 + fy * 0.6;
  const ang = 0.38 - open * 0.05;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
  const L = 64;
  // lower mandible (rotates open)
  ctx.save(); ctx.rotate(open * 0.38);
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(L * 0.5, 7, L * 0.92, 3); ctx.lineTo(L * 0.9, 1); ctx.quadraticCurveTo(L * 0.5, 2, 2, 0); ctx.closePath();
  ctx.fillStyle = vgrad(ctx, 0, 8, [[0, BEAK], [1, BEAK_D]]); ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  if (open > 0.08) {
    // mouth interior
    ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(L * 0.85, 0); ctx.lineTo(L * 0.85 * Math.cos(open * 0.38), L * 0.85 * Math.sin(open * 0.38)); ctx.closePath();
    ctx.fillStyle = '#7a2a3a'; ctx.fill();
  }
  // upper mandible
  ctx.beginPath();
  ctx.moveTo(-2, -8); ctx.quadraticCurveTo(L * 0.45, -8, L, 1); ctx.quadraticCurveTo(L * 0.5, 1.5, 0, 2); ctx.closePath();
  const bg = ctx.createLinearGradient(0, -8, 0, 3);
  bg.addColorStop(0, shade(BEAK, 0.3)); bg.addColorStop(0.6, BEAK); bg.addColorStop(1, BEAK_D);
  ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(6, -5); ctx.quadraticCurveTo(L * 0.4, -5, L * 0.8, -1); ctx.stroke();
  // nostril + the gape line expresses the mood (smile up / frown down)
  ellipse(ctx, 12, -3, 3, 1, 0.05); ctx.fillStyle = INK; ctx.fill();
  const curl = { smile: -1, grin: -1, smirk: -1.4, frown: 1, wail: 1, flat: 0, teeth: 0.6, open: -0.4, o: 0 }[p.mouth] ?? 0;
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(4, 1.5); ctx.quadraticCurveTo(-2, 2 + curl * 3, -6, 1 + curl * 6); ctx.stroke();
  ctx.restore();
  if (p.sing > 0.5) drawNotes(ctx, s, bx + 60, by + 10);
}

function drawNotes(ctx, s, x, y) {
  for (let i = 0; i < 3; i++) {
    const ph = (s.t * 0.5 + i / 3) % 1;
    const nx = x + 10 + ph * 40 + Math.sin(ph * 6 + i) * 8, ny = y - 10 - ph * 70;
    const a = bump(ph);
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(nx, ny); ctx.rotate(Math.sin(s.t * 3 + i) * 0.2);
    ctx.fillStyle = i % 2 ? GOLD : '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ellipse(ctx, 0, 0, 5.5, 4, -0.4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4.5, -1); ctx.lineTo(4.5, -20); ctx.quadraticCurveTo(10, -15, 12, -9); ctx.lineWidth = 2.2; ctx.stroke();
    if (i === 1) { ellipse(ctx, 14, 3, 5.5, 4, -0.4); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke(); ctx.beginPath(); ctx.moveTo(4.5, -20); ctx.lineTo(18.5, -16); ctx.lineTo(18.5, 2); ctx.lineWidth = 2.2; ctx.stroke(); }
    ctx.restore();
  }
}

// ------------------------------------------------------------------ wings
function drawWing(ctx, s, p, side, kind) {
  const q = s.quality;
  const P = armPts(side * SH_X, SH_Y - s.breath * 1.2, side, side < 0 ? p.la : p.ra, side < 0 ? p.le : p.re, L1, L2);
  // trailing secondaries hang from the forearm like a furisode sleeve
  const n = q > 0 ? 6 : 4;
  const swing = Math.sin(s.t * 1.4 + side) * 0.08 - p.rot * 0.8;
  for (let i = n - 1; i >= 0; i--) {
    const u = i / (n - 1);
    const x = lerp(P.ex, P.hx, u * 0.9), y = lerp(P.ey, P.hy, u * 0.9);
    const down = Math.PI / 2 + side * (0.12 + u * 0.18) + swing + Math.sin(s.t * 2 + i) * 0.03 + p.ruffle * Math.sin(s.t * 22 + i) * 0.06;
    feather(ctx, x, y, 58 + u * 16 + (i % 2) * 6, 19, down, 0.45, q, 2.2);
  }
  // wing arm: white feathered limb
  limb2(ctx, P.sx, P.sy, P.ex, P.ey, P.hx, P.hy, 22, 18, 12);
  ctx.fillStyle = segGrad(ctx, P.sx, P.sy, P.hx, P.hy, 14, WHITE, 0.05, 0.18); ctx.fill();
  ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  if (q > 0) {
    // covert scallops along the arm
    ctx.strokeStyle = rgba(WHITE_S, 0.95); ctx.lineWidth = 1.2;
    const a0 = Math.atan2(P.ey - P.sy, P.ex - P.sx), a1 = Math.atan2(P.hy - P.ey, P.hx - P.ex);
    for (let i = 1; i < 4; i++) {
      const x = lerp(P.sx, P.ex, i / 4), y = lerp(P.sy, P.ey, i / 4);
      ctx.beginPath(); ctx.arc(x, y, 7, a0 + 0.6, a0 + 2.5); ctx.stroke();
      const x2 = lerp(P.ex, P.hx, i / 4), y2 = lerp(P.ey, P.hy, i / 4);
      ctx.beginPath(); ctx.arc(x2, y2, 6, a1 + 0.6, a1 + 2.5); ctx.stroke();
    }
  }
  // gold bangle
  const wx = lerp(P.ex, P.hx, 0.82), wy = lerp(P.ey, P.hy, 0.82), wa = Math.atan2(P.hy - P.ey, P.hx - P.ex);
  ctx.save(); ctx.translate(wx, wy); ctx.rotate(wa);
  ellipse(ctx, 0, 0, 3.5, 9); ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  // primaries = expressive feather "fingers"
  const dir = armDir(side, P.f);
  let spread, lens;
  if (kind === 'open') { spread = [-0.55, -0.2, 0.15, 0.5]; lens = [30, 38, 40, 34]; }
  else if (kind === 'point') { spread = [-0.25, -0.12, 0, 0.6]; lens = [22, 24, 44, 20]; }
  else if (kind === 'fist') { spread = [-0.1, -0.03, 0.04, 0.1]; lens = [20, 24, 25, 21]; }
  else { spread = [-0.4, -0.15, 0.1, 0.35]; lens = [26, 30, 31, 27]; }
  const flick = Math.sin(s.t * 3 + side) * 0.04;
  const order = side > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
  for (const i of order) feather(ctx, P.hx, P.hy, lens[i], 11, dir + side * (spread[i] + flick * i), 0.18, q, 2);
  return P;
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const p = rigPose(s, MOODS, BASE);
  const q = s.quality;
  ctx.save();
  if (p.alpha !== undefined) ctx.globalAlpha *= clamp(p.alpha);
  const air = Math.min(0, p.y);
  contactShadow(ctx, p.x * 0.8, 0, 100 * (1 + air / 400), 15, 0.35 * (1 + air / 250));

  const bow = p.bowK || 0;
  const hx = p.x, hy = HIP_Y + p.y + p.sq * 20 + bow * 6;
  const footY = Math.min(0, p.y * 0.95);
  // elegant stance: one foot slightly crossed in front of the other
  const fL = { x: p.x * 0.85 - 8 + (p.kl || 0) * 6, y: footY }, fR = { x: p.x * 0.85 + 14, y: footY };
  drawBustle(ctx, s, p, hx, hy);
  drawLegs(ctx, s, p, hx, fL, fR);
  drawSkirt(ctx, s, p, hx, hy);

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.rot);
  ctx.scale(1 + p.sq * 0.3, 1 - p.sq + s.breath * 0.006 - bow * 0.12);
  // back wing (left) behind the body when hanging
  drawTorso(ctx, s, p);
  drawObi(ctx, s, p);
  // neck + head (bow: the neck folds forward and down)
  // defeat: the long neck droops and the head hangs low
  const dk = s.action === 'defeat' ? easeOut(clamp(s.actionT / 0.6)) : 0;
  const nk = lerp(lerp(p.nk, 0.6, bow), 1.0, dk), nc = lerp(lerp(p.nc, -0.8, bow), -1.3, dk), nl = lerp(lerp(p.nl, 0.6, bow), 0.7, dk);
  const N = neckGeom({ nk, nc, nl }, s);
  drawNeck(ctx, s, p, N);
  ctx.save();
  ctx.translate(N.ex + p.hx * 0.5, N.ey - 22 + p.hy * 0.3);
  ctx.rotate(p.ht + s.look.x * 0.06 + (p.hitK || 0) * -0.15 + bow * 0.55 + dk * 0.5);
  ctx.scale(1.32, 1.32);
  drawHead(ctx, s, p);
  ctx.scale(1 / 1.32, 1 / 1.32);
  emote(ctx, p.emote, 0, -6, 46, s.t, p.emoteA, q);
  ctx.restore();
  drawWing(ctx, s, p, -1, p.lh);
  drawWing(ctx, s, p, 1, p.rh);
  ctx.restore();

  if (p.placeK > 0.3) {
    // a flourish of golden sparkles where she "places" the number
    const k = clamp((p.placeK - 0.3) * 1.6);
    for (let i = 0; i < 4; i++) sparkle(ctx, hx + 110 + Math.cos(i * 1.7 + s.t) * 18, hy - 150 + Math.sin(i * 2.3) * 18, (6 + i * 2) * k * bump(clamp(p.placeU || 0)), i % 2 ? GOLD : '#ffffff');
  }
  if (p.hitK) impact(ctx, p.x + 50, -330, 36, p.hitK);
  ctx.restore();
}

export default {
  id: 'tsuru',
  name: { en: 'Madame Tsuru', sv: 'Madame Tsuru' },
  title: { en: 'Songbird of the Lounge', sv: 'Loungens sångfågel' },
  bio: {
    en: 'Madame Tsuru sings slow jazz in the finest lounge in Tokyo and solves Sudoku between sets, one elegant feather-stroke at a time. She believes every grid has a melody, and that a wrong note is just a chance to improvise.',
    sv: 'Madame Tsuru sjunger långsam jazz på Tokyos finaste lounge och löser sudoku mellan numren, ett elegant fjäderdrag i taget. Hon tror att varje rutnät har en melodi och att en falsk ton bara är ett tillfälle att improvisera.',
  },
  lines: {
    greet: {
      en: ['Good evening, darling. Shall we begin?', 'Welcome to my lounge. The grid is our stage tonight.', 'Nine notes in every row, my dear. Let\'s make music.', 'Dim the lights. It is puzzle time.', 'Ah, a new guest! Take a seat and a pencil.'],
      sv: ['God afton, älskling. Ska vi börja?', 'Välkommen till min lounge. Rutnätet är vår scen i kväll.', 'Nio toner i varje rad, kära du. Låt oss göra musik.', 'Dämpa ljuset. Nu är det pusseltid.', 'Ah, en ny gäst! Ta plats och en penna.'],
    },
    cheer: {
      en: ['Bravo, darling! Encore!', 'That row sings in perfect harmony.', 'Magnifique! The crowd adores you.', 'Smooth as a saxophone solo.', 'Oh, you have rhythm!'],
      sv: ['Bravo, älskling! Dacapo!', 'Den raden sjunger i perfekt harmoni.', 'Magnifikt! Publiken dyrkar dig.', 'Mjukt som ett saxofonsolo.', 'Åh, du har rytm!'],
    },
    worried: {
      en: ['Oh dear, a sour note.', 'Darling, that number is off-key.', 'Hmm, two of a kind in one chorus? No, no.', 'Let\'s take that phrase again, slowly.', 'My feathers are ruffled. Check that box.'],
      sv: ['Oj då, en falsk ton.', 'Älskling, den siffran är ostämd.', 'Hmm, två likadana i samma refräng? Nej, nej.', 'Vi tar den frasen igen, långsamt.', 'Mina fjädrar står på ända. Kolla den rutan.'],
    },
    hint: {
      en: ['Listen for the missing note in that row.', 'Every box needs its full chord, one to nine.', 'When a note fits only one place, play it there.', 'Follow one number across the whole stage.', 'Find the quiet cell with just one possibility.'],
      sv: ['Lyssna efter den saknade tonen i raden.', 'Varje ruta behöver hela ackordet, ett till nio.', 'När en ton bara passar på ett ställe, spela den där.', 'Följ en siffra över hela scenen.', 'Hitta den tysta rutan med bara en möjlighet.'],
    },
    taunt: {
      en: ['Is that a pause, darling, or a long rest?', 'The band is waiting for you, sweetie.', 'Tempo, darling, tempo!', 'I have sung three songs while you thought.', 'Even my feathers are getting bored.'],
      sv: ['Är det en paus, älskling, eller en lång vila?', 'Bandet väntar på dig, sötnos.', 'Tempo, älskling, tempo!', 'Jag har hunnit sjunga tre sånger medan du tänkte.', 'Till och med mina fjädrar börjar bli uttråkade.'],
    },
    lose: {
      en: ['A standing ovation for you, darling!', 'Bravissimo! You stole the show.', 'What a finale! I am almost jealous.', 'You played that grid like a grand piano.', 'Roses on the stage! All for you.'],
      sv: ['Stående ovationer för dig, älskling!', 'Bravissimo! Du stal hela showen.', 'Vilken final! Jag är nästan avundsjuk.', 'Du spelade rutnätet som en flygel.', 'Rosor på scenen! Allihop till dig.'],
    },
    win: {
      en: ['The curtain falls, darling, but there is always a second show.', 'Even divas miss a note. Again!', 'Take a breath, warm up, and try once more.', 'Not tonight, sweetie. Tomorrow, you shine.', 'Every legend had a rough rehearsal.'],
      sv: ['Ridån går ner, älskling, men det finns alltid en andra föreställning.', 'Även divor tar fel ton ibland. En gång till!', 'Ta ett andetag, värm upp och försök igen.', 'Inte i kväll, sötnos. I morgon glänser du.', 'Varje legend har haft en tung repetition.'],
    },
  },
  color: '#d6263a',
  boss: false,
  scene: 'lounge',
  height: 420,
  width: 300,
  head: { x: 14, y: -368, r: 58 },
  draw,
};
