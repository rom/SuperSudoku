// Grandma Fumiko — retired Sudoku champion, host of the living room.
// A tiny, sweet, sharp-witted grandmother in a plum kimono with a patterned obi,
// silver hair in a bun with a kanzashi hairpin, round glasses and a steaming cup of tea.
import {
  TAU, clamp, lerp, shade, mix, rgba, ellipse, circle, blob, curve, volume, vgrad,
  contactShadow, eye, brow, mouth,
} from '../kit.js';
import {
  INK, rigPose, armPts, armDir, limb2, segGrad, hand, styledEye, emote, impact, sparkle, band, ik, env,
  asanoha, blossomTile, flower, kimonoSleeve, paintSleeve, steam, inkStroke, drop, easeOut, bump,
} from './_kitB.js';

const SKIN = '#f4d5bb';
const SKIN_D = '#cf9c82';
const HAIR = '#eceaf3';
const HAIR_S = '#b2abc7';
const HAIR_D = '#7f779c';
const PLUM = '#6c2a5d';
const PLUM_D = '#3e1437';
const PLUM_L = '#9b4d87';
const OBI = '#e6c472';
const OBI_D = '#a5782a';
const OBIAGE = '#f4a6b8';
const OBIJIME = '#cf3346';
const JADE = '#3dae8b';
const HANERI = '#fbf6ec';
const JUBAN = '#e48aa1';
const FRAME = '#9a6a2e';
const CUP = '#4f8a6c';
const TEA = '#a6c25a';

const HIP_Y = -110;            // obi bottom (upper-body pivot), world units
const SH_X = 44, SH_Y = -112;  // shoulders relative to the pivot
const L1 = 44, L2 = 40;
const HEAD_Y = SH_Y - 12 - 60; // head centre relative to the pivot

// ------------------------------------------------------------------ poses
const R = (x, y, out = 0) => ik(1, SH_X, SH_Y, x, y, L1, L2, out);
const Lh = (x, y, out = 0) => ik(-1, -SH_X, SH_Y, x, y, L1, L2, out);
const CUP_IDLE = Lh(-8, -56), SUPPORT = R(12, -46);
const BOW_L = Lh(-4, -8), BOW_R = R(6, -10);

const MOODS = {
  idle: (t) => ({
    rot: Math.sin(t * 0.9) * 0.02, ht: 0.06 + Math.sin(t * 0.7) * 0.04,
    la: CUP_IDLE.a, le: CUP_IDLE.e, ra: SUPPORT.a, re: SUPPORT.e + Math.sin(t * 0.9) * 0.03, lh: 'hold', rh: 'open',
    lid: 0.38, mouth: 'smile', br: 0.1, sip: 0, cupY: 0,
  }),
  think: (t) => {
    const c = Lh(-26, -36), r = R(8, HEAD_Y + 54);
    return { rot: -0.03, ht: -0.14 + Math.sin(t * 0.8) * 0.03, la: c.a, le: c.e, ra: r.a, re: r.e, lh: 'hold', rh: 'point',
      br: 0.35, bt: -0.2, lid: 0.32, mouth: 'flat', emote: 'think', eyeUp: 1, glint: 1 };
  },
  happy: (t) => {
    const c = Lh(-30, -40), r = R(14, HEAD_Y + 46);
    return { y: -Math.abs(Math.sin(t * 7)) * 5, rot: Math.sin(t * 7) * 0.02, ht: 0.1 + Math.sin(t * 7) * 0.05,
      la: c.a, le: c.e, ra: r.a, re: r.e, lh: 'hold', rh: 'open', br: 0.6, mouth: 'grin', eyes: 'happy', emote: 'sparkle', blush: 1 };
  },
  sad: (t) => {
    const c = Lh(-34, -26), r = R(38, HEAD_Y + 26, 1);
    return { y: 3, hy: 6, ht: 0.24 + Math.sin(t * 0.7) * 0.03, rot: 0.03,
      la: c.a, le: c.e, ra: r.a, re: r.e, lh: 'hold', rh: 'open',
      br: 0.4, bt: -0.42, lid: 0.45, mouth: 'frown', emote: 'sweat', eyeDown: 1 };
  },
  angry: (t) => {
    const c = Lh(-46, -30);
    return { x: Math.sin(t * 38) * 1.2, rot: -0.05, hy: 3, ht: -0.05,
      la: c.a, le: c.e, lh: 'hold', ra: 2.45 + Math.sin(t * 16) * 0.12, re: 0.55 + Math.sin(t * 16) * 0.12, rh: 'fist',
      br: -0.7, bt: 0.5, lid: 0.22, mouth: 'open', mo: 0.25, emote: 'angry', flush: 1, slosh: 1 };
  },
  taunt: (t) => {
    const c = Lh(-12, -42);
    const wag = Math.sin(t * 9) * 0.22;
    return { rot: 0.04 + Math.sin(t * 2) * 0.015, ht: -0.1, la: c.a, le: c.e, lh: 'hold',
      ra: 1.05, re: 1.7 + wag, rh: 'point', br: 0.55, bt: 0.25, lid: 0.3, mouth: 'smirk', emote: 'smug', glint: 1, wag };
  },
  surprised: (t) => ({
    y: -8, hy: -5, ht: -0.04 + Math.sin(t * 9) * 0.02, la: 1.25, le: 0.9, ra: 1.25, re: 1.05, lh: 'hold', rh: 'open',
    br: 1, bt: -0.1, lid: 0, mouth: 'o', eyes: 'wide', emote: 'shock', glassUp: 1, cupY: -18 - Math.abs(Math.sin(t * 6)) * 6, slosh: 1,
  }),
  win: (t) => ({
    y: -Math.abs(Math.sin(t * 4.2)) * 12, ht: Math.sin(t * 4.2) * 0.07,
    la: 2.55 + Math.sin(t * 8.4) * 0.08, le: 0.25, ra: 2.6 - Math.sin(t * 8.4) * 0.12, re: 0.2, lh: 'hold', rh: 'fist',
    br: 0.8, mouth: 'grin', mo: 0.35, eyes: 'happy', emote: 'sparkle', blush: 1, slosh: 0.5,
  }),
  lose: (t) => {
    const c = Lh(-40, -16), r = R(10, HEAD_Y + 4);
    return { y: 6, hy: 10, ht: 0.18 + Math.sin(t * 1.3) * 0.03, rot: 0.04,
      la: c.a, le: c.e, ra: r.a, re: r.e, lh: 'hold', rh: 'open', br: 0.35, bt: -0.5, lid: 0.5, mouth: 'wail', mo: 0.25,
      emote: 'tears', eyeDown: 1, glassDown: 1, cupTilt: 0.5 };
  },
};
const BASE = {
  eyeUp: 0, eyeDown: 0, flush: 0, blush: 0, glint: 0, glassUp: 0, glassDown: 0, cupY: 0, cupTilt: 0, slosh: 0, wag: 0,
  placeA: 1.55, placeE: 0.55, placeHand: 'hold',
  bowArms: { la: BOW_L.a, le: BOW_L.e, ra: BOW_R.a, re: BOW_R.e }, bowHand: 'open',
};

// ------------------------------------------------------------------ fabric helpers
const kimonoPrint = (ctx) => blossomTile(ctx, 'fumiko-ume', 58, 'rgba(255,214,232,0.9)', '#f4c44c', false, 3, 11);
const kimonoPrint2 = (ctx) => blossomTile(ctx, 'fumiko-ume2', 46, 'rgba(255,255,255,0.75)', '#f0b8cf', false, 2, 29);
const obiPrint = (ctx) => asanoha(ctx, 'fumiko-obi', 15, 'rgba(130,80,10,0.55)', 1);

function plumGrad(ctx, x0, x1) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, PLUM_L); g.addColorStop(0.35, PLUM); g.addColorStop(1, PLUM_D);
  return g;
}

// ------------------------------------------------------------------ lower body
function drawLower(ctx, s, p, hx, hy, fL, fR) {
  const q = s.quality;
  const sway = Math.sin(s.t * 1.1) * 2 + p.rot * 30;
  const hemY = Math.max(fL.y, fR.y) - 15;
  const hemL = Math.min(fL.x, fR.x) - 34, hemR = Math.max(fL.x, fR.x) + 34;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(hx - 58, hy - 4);
    ctx.bezierCurveTo(hx - 68, hy + 26, hemL - 4 + sway * 0.4, hemY - 50, hemL + sway * 0.3, hemY - 4);
    ctx.quadraticCurveTo(hemL + 6, hemY + 4, hemL + 20, hemY + 3);
    ctx.quadraticCurveTo((hemL + hemR) / 2, hemY + 8, hemR - 14, hemY + 2);
    ctx.quadraticCurveTo(hemR - 2, hemY + 2, hemR + sway * 0.3, hemY - 4);
    ctx.bezierCurveTo(hemR + 4 + sway * 0.4, hemY - 50, hx + 68, hy + 26, hx + 58, hy - 4);
    ctx.closePath();
  };
  shape();
  ctx.fillStyle = plumGrad(ctx, hx - 60, hx + 60); ctx.fill();
  ctx.save(); shape(); ctx.clip();
  if (q > 0) { ctx.fillStyle = kimonoPrint(ctx); ctx.fillRect(hx - 80, hy - 10, 160, hemY - hy + 20); }
  // hem bokashi (dyed gradient towards the hem) + susomoyo plum branch
  ctx.fillStyle = vgrad(ctx, hemY - 60, hemY + 6, [[0, rgba(PLUM_D, 0)], [1, rgba(PLUM_D, 0.75)]]);
  ctx.fillRect(hx - 80, hemY - 60, 160, 70);
  if (q > 1) {
    ctx.strokeStyle = '#3a2020'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    curve(ctx, [[hemR + 4, hemY - 46], [hemR - 22, hemY - 38], [hemR - 40, hemY - 22], [hemR - 62, hemY - 18]]); ctx.stroke();
    ctx.lineWidth = 1.6;
    curve(ctx, [[hemR - 30, hemY - 30], [hemR - 36, hemY - 46], [hemR - 30, hemY - 56]]); ctx.stroke();
    for (const [x, y, r] of [[hemR - 30, hemY - 56, 6], [hemR - 46, hemY - 22, 7], [hemR - 64, hemY - 20, 5], [hemR - 12, hemY - 43, 6], [hemR - 38, hemY - 42, 4]]) {
      flower(ctx, x, y, r, x * 0.1, '#fff0f6', '#e8a33c', false, 'rgba(90,20,60,0.6)');
    }
  }
  // overlap edge (okumi): the left panel crosses to the wearer's right (viewer's left)
  const ex0 = hx - 12, ex1 = hemL + 34 + sway * 0.3;
  ctx.strokeStyle = rgba(PLUM_D, 0.9); ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(ex0, hy); ctx.quadraticCurveTo(ex0 - 6, (hy + hemY) / 2, ex1, hemY + 2); ctx.stroke();
  // lining flash at the hem (yaeki) along the edge
  ctx.fillStyle = JUBAN;
  ctx.beginPath(); ctx.moveTo(ex1 - 2, hemY + 4); ctx.quadraticCurveTo(ex1 + 1, hemY - 4, ex1 + 4, hemY - 9); ctx.lineTo(ex1 + 6, hemY - 6); ctx.quadraticCurveTo(ex1 + 4, hemY, ex1 + 4, hemY + 5); ctx.closePath(); ctx.fill();
  // vertical folds
  ctx.strokeStyle = 'rgba(20,0,20,0.28)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx + 22, hy + 6); ctx.quadraticCurveTo(hx + 26, (hy + hemY) / 2, hx + 18 + sway * 0.2, hemY);
  ctx.moveTo(hx - 34, hy + 10); ctx.quadraticCurveTo(hx - 38, (hy + hemY) / 2, hemL + 14, hemY - 2);
  ctx.moveTo(hx + 44, hy + 20); ctx.quadraticCurveTo(hx + 46, hemY - 40, hemR - 8, hemY - 4);
  ctx.stroke();
  ctx.restore();
  band(ctx, shape, 'rgba(25,0,25,0.4)', 18, -8, 0);
  band(ctx, shape, 'rgba(255,220,250,0.25)', 6, 3, 0);
  shape(); ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
}

function drawFoot(ctx, fx, fy, side) {
  ctx.save(); ctx.translate(fx, fy); ctx.scale(side, 1);
  // zori sole
  ellipse(ctx, 4, -2, 21, 6.5); ctx.fillStyle = '#f2e2c4'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#b48a5a'; ctx.fillRect(-15, 1, 38, 3);
  // tabi sock (split toe)
  ctx.beginPath();
  ctx.moveTo(-12, -20); ctx.quadraticCurveTo(-16, -8, -10, -5);
  ctx.lineTo(18, -5); ctx.quadraticCurveTo(26, -7, 22, -13); ctx.quadraticCurveTo(14, -18, 4, -20); ctx.closePath();
  ctx.fillStyle = '#fdfbf6'; ctx.fill(); ctx.lineWidth = 2.3; ctx.stroke();
  ctx.strokeStyle = 'rgba(60,40,60,0.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(14, -5); ctx.lineTo(12, -11); ctx.stroke();
  // hanao thong (red velvet)
  ctx.strokeStyle = OBIJIME; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, -9); ctx.quadraticCurveTo(4, -15, 13, -10); ctx.moveTo(13, -10); ctx.quadraticCurveTo(18, -12, 20, -8); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ upper body
function drawTorso(ctx, s, p) {
  const q = s.quality, br = s.breath * 1.2;
  const shY = SH_Y - br;
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-58, -40);
    ctx.bezierCurveTo(-64, -72, -58, shY + 16, -40, shY + 2);
    ctx.quadraticCurveTo(-26, shY - 8, -12, shY - 6);
    ctx.lineTo(12, shY - 6);
    ctx.quadraticCurveTo(26, shY - 8, 40, shY + 2);
    ctx.bezierCurveTo(58, shY + 16, 64, -72, 58, -40);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = plumGrad(ctx, -56, 56); ctx.fill();
  if (q > 0) { ctx.fillStyle = kimonoPrint(ctx); ctx.fill(); }
  band(ctx, body, 'rgba(25,0,25,0.4)', 16, -7, 0);
  body(); ctx.lineWidth = 3.3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();

  // neck V with the layered collars: kimono collar (eri), white haneri, pink juban edge
  const nkL = [-17, shY - 5], nkR = [17, shY - 5];
  const meet = [-4, -60];
  ctx.beginPath(); ctx.moveTo(nkL[0], nkL[1]); ctx.lineTo(nkR[0], nkR[1]); ctx.lineTo(meet[0] + 2, -84); ctx.closePath();
  ctx.fillStyle = shade(SKIN, -0.08); ctx.fill();
  const collar = (a, b, wOut, col, lw = 2.2) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0] + nx * wOut, b[1] + ny * wOut); ctx.lineTo(a[0] + nx * wOut, a[1] + ny * wOut); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke();
  };
  // under panel: viewer-left neck down to the right (eri outside, haneri inside)
  collar([nkL[0] - 9, nkL[1] + 1], [8, -58], -12, shade(PLUM, -0.25));
  collar([nkL[0], nkL[1]], [12, -62], -9, HANERI);
  // top panel: viewer-right neck down to the left (the "y" of a correctly worn kimono)
  collar([nkR[0] + 1, nkR[1]], [meet[0] - 1, meet[1] - 2], 3.5, JUBAN, 1.4);
  collar([nkR[0], nkR[1]], [meet[0], meet[1]], 10, HANERI);
  collar([nkR[0] + 10, nkR[1] + 1], [meet[0] + 9, meet[1] + 2], 12, shade(PLUM, -0.25));
  if (q > 0) {
    ctx.strokeStyle = 'rgba(150,130,110,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(nkR[0] + 4, nkR[1] + 4); ctx.lineTo(meet[0] + 4, meet[1] - 1); ctx.moveTo(nkL[0] - 4, nkL[1] + 4); ctx.lineTo(9, -64); ctx.stroke();
  }
  // collar-bone wrinkles of the fabric
  if (q > 0) {
    ctx.strokeStyle = 'rgba(20,0,20,0.32)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, shY + 22); ctx.quadraticCurveTo(-30, -78, -36, -62);
    ctx.moveTo(40, shY + 24); ctx.quadraticCurveTo(28, -80, 32, -62);
    ctx.moveTo(-22, -64); ctx.quadraticCurveTo(-28, -60, -34, -58);
    ctx.stroke();
  }
}

function drawObi(ctx, s, p) {
  const q = s.quality;
  // obiage: the soft scarf peeking above the obi
  const ag = () => {
    ctx.beginPath();
    ctx.moveTo(-56, -56); ctx.quadraticCurveTo(-30, -65, -10, -61); ctx.quadraticCurveTo(10, -67, 30, -62); ctx.quadraticCurveTo(48, -65, 56, -56);
    ctx.lineTo(56, -50); ctx.lineTo(-56, -50); ctx.closePath();
  };
  ag(); ctx.fillStyle = vgrad(ctx, -66, -50, [[0, shade(OBIAGE, 0.3)], [1, shade(OBIAGE, -0.15)]]); ctx.fill();
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) { ctx.strokeStyle = 'rgba(150,40,70,0.45)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-36, -58); ctx.quadraticCurveTo(-22, -55, -12, -58); ctx.moveTo(14, -60); ctx.quadraticCurveTo(26, -56, 38, -59); ctx.stroke(); }
  // obi body
  const ob = () => {
    ctx.beginPath();
    ctx.moveTo(-61, -54); ctx.quadraticCurveTo(0, -58, 61, -54);
    ctx.quadraticCurveTo(65, -28, 61, 0);
    ctx.quadraticCurveTo(0, 4, -61, 0);
    ctx.quadraticCurveTo(-65, -28, -61, -54);
    ctx.closePath();
  };
  ob();
  const g = ctx.createLinearGradient(-56, 0, 56, 0);
  g.addColorStop(0, shade(OBI, 0.25)); g.addColorStop(0.4, OBI); g.addColorStop(0.75, shade(OBI, -0.1)); g.addColorStop(1, OBI_D);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ob(); ctx.clip();
  if (q > 0) { ctx.fillStyle = obiPrint(ctx); ctx.fillRect(-60, -60, 120, 66); }
  // woven border stripes
  ctx.fillStyle = rgba('#7a2a3a', 0.85); ctx.fillRect(-60, -50, 120, 3); ctx.fillRect(-60, -6, 120, 3);
  ctx.fillStyle = rgba('#2f6f6a', 0.8); ctx.fillRect(-60, -46, 120, 2); ctx.fillRect(-60, -10, 120, 2);
  // gold-leaf glints
  if (q > 1) {
    for (let i = 0; i < 6; i++) {
      const x = -44 + i * 17, y = -34 + (i % 2) * 14;
      const k = 0.5 + 0.5 * Math.sin(s.t * 2.2 + i * 1.7);
      sparkle(ctx, x, y, 2.5 + 2.5 * k, '#fff7d6', 0.35 + 0.5 * k);
    }
  }
  ctx.restore();
  band(ctx, ob, 'rgba(90,50,0,0.45)', 12, -6, -2);
  ob(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
  // obijime cord with a twisted pattern + jade obidome (plum carving)
  const cy = -27;
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 7.5;
  ctx.beginPath(); ctx.moveTo(-61, cy + 1); ctx.quadraticCurveTo(0, cy - 2, 61, cy + 1); ctx.stroke();
  ctx.strokeStyle = OBIJIME; ctx.lineWidth = 5;
  ctx.stroke();
  if (q > 0) {
    ctx.strokeStyle = 'rgba(255,230,200,0.75)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = -58; x < 58; x += 5) { ctx.moveTo(x, cy - 2.5); ctx.lineTo(x + 3, cy + 2.5); }
    ctx.stroke();
  }
  ellipse(ctx, 4, cy, 12, 10); ctx.fillStyle = volume(ctx, 4, cy, 12, JADE, 0.4, 0.35); ctx.fill();
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  flower(ctx, 4, cy, 6.5, 0.3, rgba('#e9fff4', 0.8), '#f6d77a', false, 'rgba(20,80,60,0.7)');
  ellipse(ctx, 0, cy - 5, 3, 1.6, -0.4); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
}

// ------------------------------------------------------------------ arms + props
function armOf(side, a, e, s) {
  return armPts(side * SH_X, SH_Y - s.breath * 1.2, side, a, e, L1, L2);
}

function drawArm(ctx, s, p, side, P, kind) {
  const q = s.quality;
  // forearm skin (mostly hidden by the sleeve)
  limb2(ctx, P.sx, P.sy, P.ex, P.ey, P.hx, P.hy, 18, 14, 11);
  ctx.fillStyle = segGrad(ctx, P.ex, P.ey, P.hx, P.hy, 9, SKIN); ctx.fill();
  ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  const swing = Math.sin(s.t * 1.3 + side) * 4 - p.rot * 40 + (p.y < -2 ? -p.y * 0.3 : 0) * side;
  const SL = kimonoSleeve(ctx, P, side, { w: 36, hang: 30 + (p.y < 0 ? p.y * 0.25 : 0), swing });
  paintSleeve(ctx, SL, plumGrad(ctx, P.sx - 40, P.sx + 40), kimonoPrint2(ctx), JUBAN, INK, 3, q);
  // hand
  hand(ctx, P.hx, P.hy, 10.5, armDir(side, P.f), kind, SKIN, INK);
  if (q > 1 && kind !== 'fist') {
    // knuckle wrinkles
    ctx.strokeStyle = rgba(SKIN_D, 0.8); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(P.hx, P.hy, 5, 0.3, 1.2); ctx.stroke();
  }
  return P;
}

function drawCup(ctx, s, p, P) {
  const q = s.quality;
  const hx = P.hx, hy = P.hy + p.cupY;
  const tilt = (p.cupTilt || 0) + (p.slosh ? Math.sin(s.t * 11) * 0.06 * p.slosh : 0) - (p.hitK || 0) * 0.35;
  ctx.save();
  ctx.translate(hx + 6, hy - 4);
  ctx.rotate(tilt);
  // yunomi: tall handle-less cup with a cream glaze dripping over green
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-15, -30); ctx.lineTo(15, -30);
    ctx.bezierCurveTo(16, -12, 14, 2, 11, 6);
    ctx.lineTo(-11, 6);
    ctx.bezierCurveTo(-14, 2, -16, -12, -15, -30);
    ctx.closePath();
  };
  body();
  const g = ctx.createLinearGradient(-16, 0, 16, 0);
  g.addColorStop(0, shade(CUP, 0.25)); g.addColorStop(0.35, shade(CUP, 0.1)); g.addColorStop(1, shade(CUP, -0.4));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); body(); ctx.clip();
  // glaze drips
  ctx.fillStyle = '#efe4c8';
  ctx.beginPath(); ctx.moveTo(-17, -31);
  const drips = [[-12, -18], [-7, -24], [-2, -12], [4, -22], [9, -16], [14, -24]];
  for (const [x, y] of drips) { ctx.quadraticCurveTo(x - 2, y - 6, x, y); ctx.quadraticCurveTo(x + 2, y - 6, x + 3, -24); }
  ctx.lineTo(17, -31); ctx.closePath(); ctx.fill();
  // foot ring (unglazed clay)
  ctx.fillStyle = '#b07a52'; ctx.fillRect(-16, 2, 32, 6);
  // highlight
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(-10, -26, 3, 26);
  ctx.restore();
  body(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  // rim + tea surface
  ellipse(ctx, 0, -30, 15, 4.5); ctx.fillStyle = '#f4ead2'; ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
  ellipse(ctx, 0 + tilt * 6, -29.5, 12, 3); ctx.fillStyle = TEA; ctx.fill();
  ellipse(ctx, -3 + tilt * 6, -30, 4, 1); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
  // a lucky tea stalk standing upright (chabashira)
  if (q > 1 && !p.slosh) { ctx.strokeStyle = '#6f8b2a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(4, -30); ctx.lineTo(5, -36); ctx.stroke(); }
  ctx.restore();
  // fingers wrapped around the cup (on top of it)
  ctx.save(); ctx.translate(hx + 6, hy - 4); ctx.rotate(tilt);
  ctx.fillStyle = SKIN; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ellipse(ctx, 12 + i * 0.5, -16 + i * 6, 4.8, 3.4, 0.2); ctx.fill(); ctx.stroke(); }
  ctx.restore();
  // steam (only when the cup is reasonably upright)
  const k = clamp(1 - Math.abs(tilt) * 2.5) * (p.slosh ? 0.5 : 1);
  steam(ctx, hx + 6 + tilt * 20, hy - 40, s.t, k, 0.75, q);
  // spilled drops
  if (p.slosh > 0.3 || (p.hitK || 0) > 0.2) {
    for (let i = 0; i < 3; i++) {
      const ph = (s.t * 1.8 + i / 3) % 1;
      const x = hx + 6 + (i - 1) * 9 + ph * 10 * (i - 1), y = hy - 36 - Math.sin(ph * Math.PI) * 18 + ph * 20;
      drop(ctx, x, y, 3.2 * (1 - ph * 0.4), '#bdd67a', '#5b7a2a');
    }
  }
}

function drawBrush(ctx, s, p, P) {
  if (!p.placeK || p.placeK < 0.25) return;
  const ang = armDir(1, P.f);
  ctx.save(); ctx.translate(P.hx, P.hy); ctx.rotate(ang - Math.PI / 2 + 0.5);
  ctx.globalAlpha *= clamp((p.placeK - 0.25) * 4);
  // bamboo handle
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 26); ctx.stroke();
  ctx.strokeStyle = '#c99a52'; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.strokeStyle = '#8a5a22'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(2, -8); ctx.moveTo(-2, 10); ctx.lineTo(2, 10); ctx.stroke();
  // tip (dipped in ink)
  ctx.beginPath(); ctx.moveTo(-4, 25); ctx.quadraticCurveTo(-5, 34, 0, 42); ctx.quadraticCurveTo(5, 34, 4, 25); ctx.closePath();
  ctx.fillStyle = '#1b1220'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ head
function drawKanzashi(ctx, s, p) {
  const q = s.quality;
  // lacquered stick through the bun
  ctx.save();
  ctx.translate(0, -88); ctx.rotate(-0.42);
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(44, 0); ctx.stroke();
  ctx.strokeStyle = '#b3202e'; ctx.lineWidth = 4.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,200,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-40, -1); ctx.lineTo(38, -1); ctx.stroke();
  // gold end cap
  circle(ctx, -47, 0, 4.5); ctx.fillStyle = '#f2c14e'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  // tsumami flower cluster on the right of the bun + dangling bira-bira chains
  const fx = 30, fy = -100;
  const swing = Math.sin(s.t * 2.1) * 0.18 - p.ht * 0.9 - (p.hitK || 0) * 0.6 + (p.y < -2 ? 0.1 : 0);
  ctx.save(); ctx.translate(fx, fy + 6); ctx.rotate(swing);
  ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 1.2;
  const n = q > 0 ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 5, len = 22 + (i % 2) * 8 + i * 2;
    const wob = Math.sin(s.t * 3.1 + i) * 1.5;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + wob, len * 0.5, x + wob * 1.5, len); ctx.stroke();
    // tiny gold leaves along the chain
    for (let j = 1; j <= 2; j++) {
      const yy = len * j / 2;
      ctx.save(); ctx.translate(x + wob * j * 0.7, yy); ctx.rotate(Math.sin(s.t * 4 + i + j) * 0.5);
      ellipse(ctx, 0, 2.5, 2.4, 3.4); ctx.fillStyle = j === 2 ? '#ffd86b' : '#f6b8c8'; ctx.fill();
      ctx.lineWidth = 0.8; ctx.strokeStyle = '#7a5418'; ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
  const petals = [[0, 0, 9, '#f6a6bf'], [-10, 4, 7, '#ffffff'], [9, 6, 7, '#ffd0de'], [-3, -9, 6, '#f6a6bf']];
  for (const [x, y, r, c] of petals) flower(ctx, fx + x, fy + y, r, x * 0.2 + 0.3, c, '#f2c14e', true, INK);
}

function drawHead(ctx, s, p) {
  const q = s.quality, lx = s.look.x, ly = s.look.y;
  const fx = lx * 4, fy = ly * 3 + (p.bowK || 0) * 10;
  const sw = (k) => Math.sin(s.t * 1.5 + k) * 1.5;

  // bun (behind the head top) + kanzashi stick behind
  ctx.save();
  const bun = () => { ellipse(ctx, 0, -78, 33, 27); };
  bun(); ctx.fillStyle = volume(ctx, -4, -84, 36, HAIR, 0.15, 0.4); ctx.fill(); ctx.lineWidth = 3.3; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.strokeStyle = rgba(HAIR_D, 0.65); ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-2 + i * 2, -78, 24 - i * 6, Math.PI * (0.9 + i * 0.1), Math.PI * (2.2 + i * 0.1)); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-4, -82, 22, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
  }
  ctx.restore();
  drawKanzashi(ctx, s, p);

  // back hair mass (sides pulled back, puffy at the temples)
  const back = () => blob(ctx, [[-50, -48], [-64, -22], [-64, 6], [-54, 20], [54, 20], [64, 6], [64, -22], [50, -48], [0, -66]], 0.6);
  back(); ctx.fillStyle = vgrad(ctx, -66, 22, [[0, HAIR], [1, HAIR_S]]); ctx.fill(); ctx.lineWidth = 3.3; ctx.strokeStyle = INK; ctx.stroke();

  // ears with pearl earrings
  for (const side of [-1, 1]) {
    const ex = side * 53 + fx * 0.25;
    ellipse(ctx, ex, 4, 9, 15); ctx.fillStyle = SKIN; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(ex, 2, 5, side > 0 ? -1.3 : 1.9, side > 0 ? 1.1 : 4.4); ctx.lineWidth = 1.4; ctx.stroke();
    circle(ctx, ex, 20, 4); ctx.fillStyle = volume(ctx, ex, 20, 4, '#f6f0f4', 0.5, 0.3); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
  }

  // face: soft and round with gentle jowls
  const face = () => {
    ctx.beginPath();
    ctx.moveTo(-50, -20);
    ctx.bezierCurveTo(-54, 14, -44, 44, -14, 52);
    ctx.quadraticCurveTo(0, 56, 14, 52);
    ctx.bezierCurveTo(44, 44, 54, 14, 50, -20);
    ctx.bezierCurveTo(48, -60, -48, -60, -50, -20);
    ctx.closePath();
  };
  face(); ctx.fillStyle = volume(ctx, -6, -8, 64, SKIN, 0.2, 0.22); ctx.fill();
  ctx.lineWidth = 3.3; ctx.strokeStyle = INK; ctx.stroke();
  band(ctx, face, rgba(SKIN_D, 0.5), 12, -7, -4);
  if (q > 1) band(ctx, face, 'rgba(255,245,230,0.6)', 5, 3, 3);
  if (p.flush > 0.01) {
    ctx.save(); face(); ctx.clip();
    ctx.fillStyle = vgrad(ctx, -60, 20, [[0, rgba('#e0303a', 0.45 * p.flush)], [1, rgba('#e0303a', 0)]]);
    ctx.fillRect(-60, -60, 120, 80); ctx.restore();
  }
  // cheeks
  const bl = 0.32 + p.blush * 0.25;
  for (const side of [-1, 1]) {
    const g = ctx.createRadialGradient(side * 30 + fx, 22 + fy, 1, side * 30 + fx, 22 + fy, 15);
    g.addColorStop(0, `rgba(240,110,120,${bl})`); g.addColorStop(1, 'rgba(240,110,120,0)');
    ctx.fillStyle = g; ctx.fillRect(side * 30 + fx - 16, 6 + fy, 32, 32);
  }
  // wrinkles: forehead, nasolabial folds, chin
  ctx.strokeStyle = rgba(SKIN_D, 0.95); ctx.lineCap = 'round';
  if (q > 0) {
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-18 + fx, -36 + fy - p.br * 3); ctx.quadraticCurveTo(0 + fx, -40 + fy - p.br * 4, 18 + fx, -36 + fy - p.br * 3);
    ctx.moveTo(-11 + fx, -30 + fy - p.br * 2); ctx.quadraticCurveTo(0 + fx, -33 + fy - p.br * 3, 11 + fx, -30 + fy - p.br * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13 + fx, 18 + fy); ctx.quadraticCurveTo(-19 + fx, 28 + fy, -16 + fx, 36 + fy);
    ctx.moveTo(13 + fx, 18 + fy); ctx.quadraticCurveTo(19 + fx, 28 + fy, 16 + fx, 36 + fy);
    ctx.moveTo(-5 + fx, 46 + fy); ctx.quadraticCurveTo(0 + fx, 48 + fy, 5 + fx, 46 + fy);
    ctx.stroke();
  }
  // eyes (small, kind) behind round glasses
  const eyeY = 0 + fy, eyeX = 21;
  const look = { x: lx + (p.lookX || 0) * 0.6, y: ly - p.eyeUp * 0.7 + p.eyeDown * 0.6 };
  for (const side of [-1, 1]) {
    const x = side * eyeX + fx;
    styledEye(ctx, x, eyeY, 8.5, p.eyes, side, {
      r: 8.5, iris: 0.7, irisColor: '#5a3a2a', look, blink: s.blink, lidTop: p.lid,
      lidAngle: p.bt * 0.5 * -side, skin: SKIN, squint: p.sqz, ink: INK, lash: true,
    }, eye, s.t);
    // crow's feet and under-eye lines
    if (q > 0) {
      ctx.strokeStyle = rgba(SKIN_D, 0.95); ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) { ctx.moveTo(x + side * 12, eyeY + i * 4); ctx.lineTo(x + side * 18, eyeY + i * 6 - 1); }
      ctx.moveTo(x - 7, eyeY + 12); ctx.quadraticCurveTo(x, eyeY + 15, x + 7, eyeY + 12);
      ctx.stroke();
    }
    brow(ctx, x, eyeY - 19, 18, p.br, p.bt, side, '#d8d3e2', 4.5);
    brow(ctx, x, eyeY - 19, 18, p.br, p.bt, side, rgba(HAIR_D, 0.0), 0.1);
    ctx.save(); ctx.globalAlpha = 0.9; ctx.strokeStyle = HAIR_D; ctx.lineWidth = 1.1;
    ctx.translate(x, eyeY - 19 - p.br * 4.5); ctx.rotate(p.bt * -side);
    ctx.beginPath(); ctx.moveTo(-9, 1); ctx.quadraticCurveTo(0, -6 - p.br * 2, 9, 1); ctx.stroke();
    ctx.restore();
  }
  // nose: little button
  ellipse(ctx, fx * 1.2, 14 + fy, 6.5, 5.5); ctx.fillStyle = volume(ctx, fx * 1.2, 14 + fy, 7, shade(SKIN, -0.03), 0.25, 0.2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(fx * 1.2, 15 + fy, 6, 0.3, Math.PI - 0.3); ctx.stroke();
  ellipse(ctx, fx * 1.2 - 2, 12 + fy, 2, 1.5); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  // mouth
  mouth(ctx, fx * 1.1, 32 + fy, 22, p.mouth, clamp(p.mo + s.talk), { ink: INK, inside: '#6a2430', tongue: '#e57a86' });
  // a hand covering the laugh is drawn by the arm later

  // front hair: soft waves swept back from a side part
  const up = p.glassUp * 3;
  // two soft waves swept back from a centre part, puffy at the temples
  const wave = (side) => {
    const S = side;
    ctx.beginPath();
    ctx.moveTo(S * -2, -62 - up);
    ctx.bezierCurveTo(S * 26, -70 - up, S * 58, -56, S * 64, -26);
    ctx.bezierCurveTo(S * 68, -8, S * 64, 8, S * 57, 14);
    ctx.bezierCurveTo(S * 54, 2, S * 52, -8, S * 50 + sw(side) , -14);
    ctx.bezierCurveTo(S * 46, -22, S * 42, -26, S * 36, -30);
    ctx.bezierCurveTo(S * 30, -40, S * 18, -40, S * 12, -36 + sw(side + 1) * 0.5);
    ctx.bezierCurveTo(S * 6, -44, S * 2, -50, S * -2, -62 - up);
    ctx.closePath();
  };
  for (const side of [-1, 1]) {
    wave(side);
    ctx.fillStyle = vgrad(ctx, -72, 14, [[0, '#ffffff'], [0.45, HAIR], [1, HAIR_S]]); ctx.fill();
    ctx.lineWidth = 3.3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    if (q > 0) {
      ctx.save(); wave(side); ctx.clip();
      ctx.lineCap = 'round';
      // flowing strands from the part towards the back
      ctx.strokeStyle = rgba(HAIR_D, 0.55); ctx.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) {
        const k = i / 4;
        ctx.beginPath();
        ctx.moveTo(side * (4 + k * 10), -56 + k * 16);
        ctx.bezierCurveTo(side * (24 + k * 6), -64 + k * 20, side * (50 - k * 4), -50 + k * 22, side * (60 - k * 6), -22 + k * 26);
        ctx.stroke();
      }
      // shadow under the wave crest and a bright sheen on top
      ctx.strokeStyle = rgba(HAIR_S, 0.9); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(side * 14, -38); ctx.bezierCurveTo(side * 30, -42, side * 44, -30, side * 54, -10); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(side * 12, -58); ctx.bezierCurveTo(side * 30, -62, side * 46, -52, side * 54, -38); ctx.stroke();
      ctx.restore();
    }
  }
  // part line
  ctx.strokeStyle = rgba(HAIR_D, 0.9); ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -62 - up); ctx.quadraticCurveTo(0, -54, 0, -46); ctx.stroke();
  // stray hairs (secondary motion)
  if (q > 1) {
    ctx.strokeStyle = rgba(HAIR_S, 0.9); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-50, -14); ctx.quadraticCurveTo(-58 + sw(0) * 2, -2, -54 + sw(1) * 2, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(44, -40); ctx.quadraticCurveTo(54 + sw(3) * 2, -48, 58 + sw(2) * 2, -40); ctx.stroke();
  }

  drawGlasses(ctx, s, p, fx, fy, eyeX, eyeY);
}

function drawGlasses(ctx, s, p, fx, fy, eyeX, eyeY) {
  const q = s.quality;
  const gy = eyeY + lerp(0, -24, p.glassUp) + lerp(0, 9, p.glassDown) + (p.hitK || 0) * 5;
  const rot = p.glassDown * 0.08 + (p.hitK || 0) * 0.2;
  ctx.save();
  ctx.translate(fx, gy); ctx.rotate(rot);
  const r = 15.5;
  for (const side of [-1, 1]) {
    const x = side * eyeX;
    circle(ctx, x, 0, r);
    ctx.fillStyle = p.glint > 0.5 ? 'rgba(235,245,255,0.92)' : 'rgba(220,235,255,0.16)'; ctx.fill();
    // lens glare
    ctx.save(); circle(ctx, x, 0, r); ctx.clip();
    const sh = ((s.t * 0.3 + side * 0.2) % 1.4) - 0.2;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.moveTo(x - r + sh * 40, -r); ctx.lineTo(x - r + 8 + sh * 40, -r); ctx.lineTo(x - r - 6 + sh * 40, r); ctx.lineTo(x - r - 14 + sh * 40, r); ctx.fill();
    if (p.glint > 0.5) {
      ctx.fillStyle = 'rgba(160,190,230,0.55)';
      ctx.beginPath(); ctx.moveTo(x - r, r * 0.3); ctx.lineTo(x + r, -r * 0.4); ctx.lineTo(x + r, r); ctx.lineTo(x - r, r); ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 3.6; ctx.strokeStyle = INK; circle(ctx, x, 0, r); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = FRAME; ctx.stroke();
    if (q > 0) { ctx.strokeStyle = 'rgba(255,220,150,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, 0, r, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke(); }
    if (p.glint > 0.5) sparkle(ctx, x + side * 6 - 3, -6, 6 + 3 * Math.sin(s.t * 7), '#ffffff');
  }
  // bridge + temples + bead chain hanging behind the ears
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-eyeX + r, -2); ctx.quadraticCurveTo(0, -8, eyeX - r, -2); ctx.stroke();
  ctx.strokeStyle = FRAME; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-eyeX - r, -3); ctx.lineTo(-52, -5); ctx.moveTo(eyeX + r, -3); ctx.lineTo(52, -5); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const p = rigPose(s, MOODS, BASE);
  const q = s.quality;
  ctx.save();
  if (p.alpha !== undefined) ctx.globalAlpha *= clamp(p.alpha);
  const air = Math.min(0, p.y);
  contactShadow(ctx, p.x * 0.8, 0, 95 * (1 + air / 400), 15, 0.35 * (1 + air / 200));

  const bow = p.bowK || 0;
  // defeat: she sinks down into seiza (kneeling) with the kimono pooling around her
  const sink = s.action === 'defeat' ? 46 * easeOut(clamp(s.actionT / 0.6)) : 0;
  const hx = p.x, hy = HIP_Y + p.y + p.sq * 20 + bow * 8 + sink;
  const footY = Math.min(0, p.y * 0.95);
  const spread = 17 + sink * 0.7;
  const fL = { x: p.x * 0.85 - spread, y: footY }, fR = { x: p.x * 0.85 + spread, y: footY };
  if (sink < 20) { drawFoot(ctx, fL.x, fL.y, -1); drawFoot(ctx, fR.x, fR.y, 1); }
  drawLower(ctx, s, p, hx, hy, fL, fR);

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.rot);
  ctx.scale(1 + p.sq * 0.3, 1 - p.sq + s.breath * 0.006 - bow * 0.2);
  drawTorso(ctx, s, p);
  drawObi(ctx, s, p);
  // neck
  ctx.beginPath(); ctx.moveTo(-10, SH_Y - 4); ctx.lineTo(-10, SH_Y - 20); ctx.lineTo(10, SH_Y - 20); ctx.lineTo(10, SH_Y - 4); ctx.closePath();
  ctx.fillStyle = shade(SKIN, -0.12); ctx.fill();
  // head
  ctx.save();
  ctx.translate(p.hx + s.look.x * 2, HEAD_Y + 6 + p.hy - s.breath * 1.5);
  ctx.rotate(p.ht + s.look.x * 0.04 + (p.hitK || 0) * -0.1);
  ctx.scale(1, (1 - bow * 0.1) / (1 - bow * 0.2));
  ctx.translate(0, -6 + bow * 10);
  drawHead(ctx, s, p);
  emote(ctx, p.emote, 0, 0, 60, s.t, p.emoteA, q);
  ctx.restore();
  // arms: cup arm first, then the right arm
  const PL = armOf(-1, p.la, p.le, s);
  const PR = armOf(1, p.ra, p.re, s);
  drawArm(ctx, s, p, -1, PL, p.lh === 'hold' ? 'hold' : p.lh);
  if (!bow || bow < 0.5) drawCup(ctx, s, p, PL);
  drawArm(ctx, s, p, 1, PR, p.rh);
  drawBrush(ctx, s, p, PR);
  if (bow >= 0.5) drawCup(ctx, s, p, PL);
  ctx.restore();

  // the ink stroke she paints in the air when a digit is placed
  if (p.placeK > 0) {
    const ox = hx + 128, oy = hy - 190;
    inkStroke(ctx, [[ox - 34, oy + 6], [ox - 4, oy - 16], [ox + 22, oy - 6], [ox + 14, oy + 34], [ox - 6, oy + 70]], clamp(p.placeU * 1.25), clamp(p.placeK * 1.4) * 0.9, 16);
  }
  if (p.hitK) impact(ctx, p.x + 50, -300, 36, p.hitK);
  ctx.restore();
}

export default {
  id: 'obaachan',
  name: { en: 'Grandma Fumiko', sv: 'Mormor Fumiko' },
  title: { en: 'Retired Sudoku Champion', sv: 'Pensionerad sudokumästare' },
  bio: {
    en: 'Fumiko won the national Sudoku championship three times running and still solves the morning paper before her tea gets cold. Small, sweet and sharp as a needle, she welcomes every guest to her living room with a smile and a gentle hint.',
    sv: 'Fumiko vann det nationella sudokumästerskapet tre år i rad och löser fortfarande morgontidningens sudoku innan teet hinner kallna. Liten, söt och vass som en nål tar hon emot varje gäst i sitt vardagsrum med ett leende och en vänlig ledtråd.',
  },
  lines: {
    greet: {
      en: ['Come in, come in! The tea is still warm.', 'Ah, a new puzzle! Sit down, dear.', 'Nine rows, nine columns, nine boxes. Easy as rice!', 'Let\'s see what your head is made of, hmm?', 'I solved this one in 1987. Your turn, sweetie.'],
      sv: ['Kom in, kom in! Teet är fortfarande varmt.', 'Åh, ett nytt pussel! Slå dig ner, kära du.', 'Nio rader, nio kolumner, nio rutor. Lätt som en plätt!', 'Nu ska vi se vad du går för, hm?', 'Det här löste jag 1987. Din tur, gullet.'],
    },
    cheer: {
      en: ['Oh my! Beautifully done!', 'That row is as neat as my sock drawer.', 'Splendid! Have a rice cracker.', 'You remind me of me at your age!', 'Hohoho! Another box tidied up!'],
      sv: ['Oj då! Vackert gjort!', 'Den raden är lika prydlig som min strumplåda.', 'Strålande! Ta ett riskex.', 'Du påminner om mig när jag var ung!', 'Hohoho! Ännu en ruta i ordning!'],
    },
    worried: {
      en: ['Ara ara… that number is a guest in the wrong house.', 'Hmm, my glasses say that is not right.', 'Oh dear, two of the same in one row!', 'Slowly, dear. Tea first, then think.', 'Tsk, tsk. Check that box again.'],
      sv: ['Oj, oj… den siffran har hamnat i fel hus.', 'Hmm, mina glasögon säger att det inte stämmer.', 'Kära nån, två likadana i samma rad!', 'Lugnt och fint. Först te, sedan tänka.', 'Tss, tss. Kolla den rutan en gång till.'],
    },
    hint: {
      en: ['Look for the cell with only one way out.', 'Count what is missing in that box, dear.', 'When a number can only live in one place, it lives there.', 'Pencil marks are a grandmother\'s best friend.', 'Start where the most numbers already are.'],
      sv: ['Leta efter rutan som bara har en väg ut.', 'Räkna vad som saknas i den rutan, kära du.', 'Kan en siffra bara bo på ett ställe, så bor den där.', 'Blyertsanteckningar är en mormors bästa vän.', 'Börja där flest siffror redan står.'],
    },
    taunt: {
      en: ['My knitting club solves faster than this!', 'Hohoho, still thinking? I have time. Lots of it.', 'I could do this blindfolded. Well, almost.', 'Shall I put the kettle on again?', 'The champion is watching, dear.'],
      sv: ['Min stickklubb löser snabbare än så här!', 'Hohoho, tänker du fortfarande? Jag har tid. Massor.', 'Jag kunde göra det här med förbundna ögon. Nästan.', 'Ska jag sätta på vattnet igen?', 'Mästarinnan tittar, kära du.'],
    },
    lose: {
      en: ['Splendid! You have the makings of a champion.', 'Hohoho, you beat the old lady! Well earned.', 'That was a joy to watch. More tea?', 'My, my! Even my 1987 self would be impressed.', 'Wonderful! I shall tell the neighbours about you.'],
      sv: ['Strålande! Du har det som krävs för att bli mästare.', 'Hohoho, du slog gumman! Väl förtjänt.', 'Det var en fröjd att se. Mer te?', 'Jösses! Till och med jag år 1987 hade blivit imponerad.', 'Underbart! Det här ska jag berätta för grannarna.'],
    },
    win: {
      en: ['Never mind, dear. Even champions spill their tea.', 'Again! Practice makes perfect.', 'Rest your eyes a moment, then try once more.', 'Oh, so close! Have a mochi and try again.', 'Every mistake is a lesson, sweetie.'],
      sv: ['Det gör inget, kära du. Även mästare spiller sitt te.', 'En gång till! Övning ger färdighet.', 'Vila ögonen en stund och försök sedan igen.', 'Åh, så nära! Ta en mochi och försök igen.', 'Varje misstag är en läxa, gullet.'],
    },
  },
  color: '#8e3f7d',
  boss: false,
  scene: 'livingroom',
  height: 415,
  width: 260,
  head: { x: 0, y: -290, r: 68 },
  draw,
};
