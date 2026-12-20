// Kai — sunny teenage surfer and lifeguard, host of the beach.
// Tanned, messy sun-bleached hair, a straw hat, an open wave-print aloha shirt over a
// lifeguard tank, board shorts, beach sandals, a whistle, a cup of shaved ice and his board.
import {
  TAU, clamp, lerp, shade, rgba, ellipse, circle, blob, curve, volume, vgrad,
  contactShadow, eye, brow, mouth,
} from '../kit.js';
import {
  INK, rigPose, armPts, armDir, seg, segGrad, limb2, tube, hand, styledEye, emote, impact, sparkle, band, ik, knee,
  seigaiha, drop, easeOut, bump,
} from './_kitB.js';

const SKIN = '#dc9d6c';
const SKIN_D = '#a8643c';
const HAIR = '#6a3d20';
const HAIR_TIP = '#e0ac62';
const SHIRT = '#f3ecdc';
const SHIRT_L = '#ffffff';
const INDIGO = '#24508f';
const TANK = '#ffc928';
const SHORTS = '#e23b34';
const SHORTS_D = '#9e1f1d';
const STRAW = '#e9c77a';
const STRAW_D = '#b88f3e';
const BAND = '#24508f';
const BOARD = '#9fe3d4';

const HIP_Y = -152;
const SH_X = 46, SH_Y = -106;
const L1 = 54, L2 = 50;
const HEAD_LIFT = 74; // neck + head radius

// ------------------------------------------------------------------ poses
const Rr = (x, y) => ik(1, SH_X, SH_Y, x, y, L1, L2, 0);
const Ll = (x, y) => ik(-1, -SH_X, SH_Y, x, y, L1, L2, 0);
const ICE = Ll(-40, -42);
const HIP_R = ik(1, SH_X, SH_Y, 46, -6, L1, L2, 1);

const MOODS = {
  idle: (t) => ({
    y: -Math.max(0, Math.sin(t * 2.6)) * 3, rot: Math.sin(t * 1.3) * 0.025, ht: Math.sin(t * 1.1) * 0.05,
    la: ICE.a, le: ICE.e, ra: HIP_R.a, re: HIP_R.e, lh: 'hold', rh: 'fist', mouth: 'smile', br: 0.2,
  }),
  think: (t) => {
    const r = Rr(10, -150);
    return { rot: -0.03, ht: -0.12 + Math.sin(t * 0.9) * 0.03, la: ICE.a, le: ICE.e, lh: 'hold', ra: r.a, re: r.e, rh: 'spoon',
      br: 0.35, bt: -0.25, lid: 0.25, mouth: 'flat', emote: 'think', eyeUp: 1 };
  },
  happy: (t) => ({
    y: -Math.abs(Math.sin(t * 6)) * 10, rot: Math.sin(t * 6) * 0.03, ht: Math.sin(t * 6) * 0.06,
    la: ICE.a, le: ICE.e, lh: 'hold', ra: 1.9, re: 0.9 + Math.sin(t * 12) * 0.1, rh: 'shaka',
    br: 0.7, mouth: 'grin', eyes: 'happy', emote: 'sparkle',
  }),
  sad: (t) => ({
    y: 4, hy: 8, ht: 0.16 + Math.sin(t * 0.7) * 0.03, rot: -0.02,
    la: 0.3, le: 0.9, lh: 'hold', ra: 0.06, re: 0.02, rh: 'open',
    br: 0.35, bt: -0.45, lid: 0.45, mouth: 'frown', emote: 'sweat', eyeDown: 1, hatDown: 1, melt: 1,
  }),
  angry: (t) => {
    const r = Rr(60, 2);
    return { x: Math.sin(t * 36) * 1.6, rot: 0.04, hy: 4, ht: -0.05, la: ICE.a, le: ICE.e, lh: 'hold', ra: r.a, re: r.e, rh: 'fist',
      br: -0.7, bt: 0.5, lid: 0.22, mouth: 'teeth', emote: 'angry', flush: 1, st: 6, puff: 1 };
  },
  taunt: (t) => ({
    rot: -0.05 + Math.sin(t * 2.2) * 0.02, ht: 0.14, la: ICE.a, le: ICE.e, lh: 'hold',
    ra: 2.0, re: 0.7 + Math.sin(t * 8) * 0.25, rh: 'shaka', br: 0.55, bt: 0.2, lid: 0.25, mouth: 'smirk', emote: 'smug', wink: 1, tongue: 1,
  }),
  surprised: (t) => ({
    y: -8, hy: -6, ht: -0.04 + Math.sin(t * 9) * 0.02, la: 1.1, le: 0.7, lh: 'hold', ra: 1.3, re: 0.6, rh: 'open',
    br: 1, bt: -0.1, lid: 0, mouth: 'o', eyes: 'wide', emote: 'shock', hatUp: 1, hairUp: 1,
  }),
  win: (t) => ({
    y: -Math.abs(Math.sin(t * 4.6)) * 22, ht: Math.sin(t * 4.6) * 0.08,
    la: 1.2, le: 1.1, lh: 'hold', ra: 2.75 + Math.sin(t * 9.2) * 0.25, re: 0.15, rh: 'hold',
    br: 0.8, mouth: 'grin', mo: 0.4, eyes: 'happy', emote: 'sparkle', hatHand: 1, kl: 0.4,
  }),
  lose: (t) => ({
    y: 16, hy: 14, ht: 0.22 + Math.sin(t * 1.3) * 0.04, rot: 0.03, kl: 0.4, kr: 0.4, kin: 1,
    la: 0.05, le: -0.05, lh: 'open', ra: 0.05, re: -0.05, rh: 'open', br: 0.3, bt: -0.5, lid: 0.55, mouth: 'wail', mo: 0.3,
    emote: 'tears', eyeDown: 1, hatDown: 1.2, dropped: 1,
  }),
};
const BASE = {
  eyeUp: 0, eyeDown: 0, flush: 0, hatUp: 0, hatDown: 0, hatHand: 0, hairUp: 0, wink: 0, tongue: 0, puff: 0, melt: 0, dropped: 0,
  placeA: 1.62, placeE: 0.18, placeHand: 'point',
  bowArms: { la: 0.08, le: 0.05, ra: 0.06, re: 0.02 }, bowHand: 'open',
};

// ------------------------------------------------------------------ patterns
const shirtPrint = (ctx) => seigaiha(ctx, 'kai-shirt2', 17, SHIRT, 'rgba(44,96,170,0.8)', 1.6, 3);

// ------------------------------------------------------------------ board + props
function drawBoard(ctx, s, p) {
  const q = s.quality;
  ctx.save();
  ctx.translate(120 + p.x, -4);
  ctx.rotate(-0.1 + Math.sin(s.t * 0.6) * 0.008);
  const L = 360, W = 38;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(W * 1.1, -14, W * 1.1, -L * 0.6, 0, -L);
    ctx.bezierCurveTo(-W * 1.1, -L * 0.6, -W * 1.1, -14, 0, 0);
    ctx.closePath();
  };
  outline();
  const g = ctx.createLinearGradient(-W, 0, W, 0);
  g.addColorStop(0, shade(BOARD, -0.3)); g.addColorStop(0.3, shade(BOARD, 0.3)); g.addColorStop(0.6, BOARD); g.addColorStop(1, shade(BOARD, -0.35));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); outline(); ctx.clip();
  // indigo racing band with a curling wave crest (in the spirit of old woodblock prints)
  ctx.fillStyle = INDIGO; ctx.fillRect(-W * 1.2, -L * 0.72, W * 2.4, 46);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-W * 1.2, -L * 0.72 - 6, W * 2.4, 4); ctx.fillRect(-W * 1.2, -L * 0.72 + 48, W * 2.4, 4);
  // wave crest emblem
  ctx.save(); ctx.translate(0, -L * 0.36);
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fillStyle = '#f39a1e'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, 10); ctx.bezierCurveTo(-18, -16, 8, -22, 16, -6); ctx.bezierCurveTo(8, -12, -2, -8, 2, 2);
  ctx.bezierCurveTo(6, 10, 18, 6, 22, 0); ctx.bezierCurveTo(22, 16, 8, 22, 0, 22); ctx.lineTo(-20, 18); ctx.closePath();
  ctx.fillStyle = INDIGO; ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) { circle(ctx, -6 + i * 6, -14 + Math.abs(i - 1.5) * 2, 2.6); ctx.fill(); }
  ctx.restore();
  // stringer + wax specks + rail highlight
  ctx.strokeStyle = 'rgba(90,60,30,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -L * 0.72 - 6); ctx.moveTo(0, -L * 0.72 + 52); ctx.lineTo(0, -L * 0.36 - 26); ctx.stroke();
  if (q > 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    for (let i = 0; i < 24; i++) { const yy = -20 - ((i * 47) % 150), xx = ((i * 29) % 44) - 22; ctx.fillRect(xx, yy, 2.2, 2.2); }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(-W * 0.6, -30); ctx.quadraticCurveTo(-W * 0.98, -L * 0.5, -W * 0.3, -L * 0.9); ctx.stroke();
  ctx.restore();
  outline(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  // sand drift at its foot
  ellipse(ctx, 0, 0, 30, 6); ctx.fillStyle = 'rgba(240,215,160,0.9)'; ctx.fill();
  ctx.restore();
}

function drawIce(ctx, s, p, P) {
  const q = s.quality;
  if (p.dropped > 0.5) return;
  ctx.save();
  ctx.translate(P.hx + 2, P.hy - 6 + (p.hitK || 0) * -10);
  ctx.rotate((p.hitK || 0) * -0.5 + Math.sin(s.t * 2) * 0.03);
  // paper cup with blue wave stripes
  const cup = () => { ctx.beginPath(); ctx.moveTo(-19, -18); ctx.lineTo(19, -18); ctx.lineTo(13, 18); ctx.lineTo(-13, 18); ctx.closePath(); };
  cup(); ctx.fillStyle = vgrad(ctx, -18, 18, [[0, '#ffffff'], [1, '#dfe8ef']]); ctx.fill();
  ctx.save(); cup(); ctx.clip();
  ctx.strokeStyle = INDIGO; ctx.lineWidth = 3;
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    for (let x = -20; x <= 20; x += 2) { const y = -4 + k * 11 + Math.sin(x * 0.45) * 2.5; if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-14, -16, 4, 32);
  ctx.restore();
  cup(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  // shaved ice mound with strawberry + melon syrup
  const melt = p.melt;
  const mound = () => {
    ctx.beginPath();
    ctx.moveTo(-22, -16);
    ctx.bezierCurveTo(-24, -40 + melt * 14, -6, -56 + melt * 22, 4, -54 + melt * 22);
    ctx.bezierCurveTo(16, -52 + melt * 20, 26, -38 + melt * 12, 22, -16);
    ctx.closePath();
  };
  mound(); ctx.fillStyle = '#f7fbff'; ctx.fill();
  ctx.save(); mound(); ctx.clip();
  ctx.fillStyle = 'rgba(232,48,72,0.85)';
  blob(ctx, [[-24, -30], [-10, -58], [6, -50], [2, -34], [-6, -22], [-22, -18]], 0.5); ctx.fill();
  ctx.fillStyle = 'rgba(90,200,90,0.85)';
  blob(ctx, [[4, -50], [24, -40], [24, -18], [10, -22], [6, -34]], 0.5); ctx.fill();
  if (q > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 6 + (i * 7) % 18; circle(ctx, Math.cos(a) * r, -34 + Math.sin(a) * r * 0.6 + melt * 10, 1.4); ctx.fill(); }
  }
  ctx.restore();
  mound(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  // spoon-straw
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, -40 + melt * 14); ctx.lineTo(24, -70 + melt * 14); ctx.stroke();
  ctx.strokeStyle = '#ff6fa5'; ctx.lineWidth = 3; ctx.stroke();
  // melting drips
  if (melt > 0.1) {
    const ph = (s.t * 0.9) % 1;
    drop(ctx, 14, 20 + ph * 30, 3 * (1 - ph * 0.3), '#ff8da0', '#b0304a');
  }
  ctx.restore();
  // fingers around the cup
  ctx.save(); ctx.translate(P.hx + 2, P.hy - 6);
  ctx.fillStyle = SKIN; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ellipse(ctx, 15 - i * 0.8, -4 + i * 6.5, 5.5, 3.8, -0.2); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

function drawDroppedIce(ctx, s, p) {
  if (p.dropped < 0.5) return;
  ctx.save(); ctx.translate(-58, -4);
  ellipse(ctx, 0, 2, 36, 7); ctx.fillStyle = 'rgba(232,48,72,0.55)'; ctx.fill();
  ellipse(ctx, 12, 2, 18, 5); ctx.fillStyle = 'rgba(90,200,90,0.55)'; ctx.fill();
  ctx.rotate(-1.4);
  ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(14, -14); ctx.lineTo(10, 14); ctx.lineTo(-10, 14); ctx.closePath();
  ctx.fillStyle = '#f4f8fb'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ legs
function drawLeg(ctx, hx, hy, fx, fy, side, p) {
  const kn = knee(hx, hy, fx, fy, 78, 76, side, (side < 0 ? p.kl : p.kr) * 18);
  if (p.kin) { const mx = (hx + fx) / 2; kn.x = mx + (kn.x - mx) * (1 - 1.15 * p.kin); }
  limb2(ctx, hx, hy, kn.x, kn.y, fx, fy - 8, 32, 22, 16);
  ctx.fillStyle = segGrad(ctx, hx, hy, fx, fy, 14, SKIN); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = rgba(SKIN_D, 0.8); ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(kn.x, kn.y + 3, 6, 0.4, Math.PI - 0.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(lerp(kn.x, fx, 0.25) + side * 7, lerp(kn.y, fy, 0.25)); ctx.quadraticCurveTo(lerp(kn.x, fx, 0.45) + side * 10, lerp(kn.y, fy, 0.45), lerp(kn.x, fx, 0.7) + side * 6, lerp(kn.y, fy, 0.7)); ctx.stroke();
  // ankle sand specks
  ctx.fillStyle = 'rgba(240,210,150,0.9)';
  for (let i = 0; i < 4; i++) { circle(ctx, fx + side * (i * 3 - 4), fy - 14 - (i % 2) * 4, 1.2); ctx.fill(); }
  return kn;
}

function drawFoot(ctx, fx, fy, side) {
  ctx.save(); ctx.translate(fx, fy); ctx.scale(side, 1);
  // gyosan-style rubber beach sandal
  roundSole(ctx);
  ctx.beginPath();
  ctx.moveTo(-10, -16); ctx.quadraticCurveTo(-16, -6, -13, -3);
  ctx.lineTo(22, -3); ctx.quadraticCurveTo(28, -8, 14, -15); ctx.closePath();
  ctx.fillStyle = SKIN; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = 1.4; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const tx = 10 + i * 4; ctx.moveTo(tx, -3); ctx.lineTo(tx - 1, -7); }
  ctx.stroke();
  // straps
  ctx.lineCap = 'round';
  for (const [a, b] of [[[-6, -12], [10, -10]], [[4, -7], [20, -6]]]) {
    ctx.strokeStyle = INK; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = '#2bb3c8'; ctx.lineWidth = 4.2; ctx.stroke();
  }
  ctx.restore();
}
function roundSole(ctx) {
  ellipse(ctx, 6, -1, 23, 6.5); ctx.fillStyle = '#2bb3c8'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, 6, 1.5, 21, 3.5); ctx.fillStyle = '#1a6e86'; ctx.fill();
}

function drawShorts(ctx, hx, hy, kL, kR, p, s) {
  const hem = (side, kn) => {
    const jx = hx + side * 22, jy = hy;
    const dx = kn.x - jx, dy = kn.y - jy, l = Math.hypot(dx, dy) || 1;
    const cx = jx + dx * 0.88, cy = jy + dy * 0.88, nx = -dy / l, ny = dx / l;
    const o = 25, i = 21;
    return side < 0
      ? { ox: cx + nx * o, oy: cy + ny * o, ix: cx - nx * i, iy: cy - ny * i, cx, cy }
      : { ox: cx - nx * o, oy: cy - ny * o, ix: cx + nx * i, iy: cy + ny * i, cx, cy };
  };
  const L = hem(-1, kL), R = hem(1, kR);
  const crY = hy + 32;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(hx - 45, hy - 14);
    ctx.quadraticCurveTo(hx - 52, hy + 20, L.ox, L.oy);
    ctx.quadraticCurveTo(L.cx, L.cy + 6, L.ix, L.iy);
    ctx.quadraticCurveTo(hx - 4, crY, hx, crY - 4);
    ctx.quadraticCurveTo(hx + 4, crY, R.ix, R.iy);
    ctx.quadraticCurveTo(R.cx, R.cy + 6, R.ox, R.oy);
    ctx.quadraticCurveTo(hx + 52, hy + 20, hx + 45, hy - 14);
    ctx.closePath();
  };
  shape();
  const g = ctx.createLinearGradient(hx - 52, 0, hx + 52, 0);
  g.addColorStop(0, shade(SHORTS, 0.2)); g.addColorStop(0.5, SHORTS); g.addColorStop(1, SHORTS_D);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); shape(); ctx.clip();
  // side panels: white wave stripe running down each leg
  for (const [side, H] of [[-1, L], [1, R]]) {
    const top = [hx + side * 44, hy - 10], bot = [lerp(H.ox, H.cx, 0.25), lerp(H.oy, H.cy, 0.25)];
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(bot[0], bot[1]); ctx.stroke();
    ctx.strokeStyle = INDIGO; ctx.lineWidth = 2.5; ctx.stroke();
  }
  if (s.quality > 0) {
    // little plovers (chidori) print
    ctx.fillStyle = 'rgba(255,245,220,0.75)';
    for (const [x, y] of [[-24, 16], [14, 10], [-10, 40], [26, 38], [-30, 56], [30, 62]]) {
      ctx.save(); ctx.translate(hx + x, hy + y);
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-2, -6, 0, -1); ctx.quadraticCurveTo(3, -6, 7, -1); ctx.quadraticCurveTo(2, 4, -6, 0); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(90,40,0,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx - 10, crY - 14); ctx.quadraticCurveTo(hx - 3, crY - 8, hx - 1, crY - 2);
    ctx.moveTo(hx + 12, crY - 12); ctx.quadraticCurveTo(hx + 4, crY - 8, hx + 1, crY - 2); ctx.stroke();
  }
  // hem cuffs
  for (const H of [L, R]) {
    ctx.strokeStyle = SHORTS_D; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(H.ox, H.oy - 3); ctx.quadraticCurveTo(H.cx, H.cy + 3, H.ix, H.iy - 3); ctx.stroke();
  }
  ctx.restore();
  band(ctx, shape, 'rgba(90,30,0,0.35)', 12, -6, -3);
  shape(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // waistband + drawstring
  ctx.beginPath();
  ctx.moveTo(hx - 45, hy - 16); ctx.quadraticCurveTo(hx, hy - 20, hx + 45, hy - 16);
  ctx.lineTo(hx + 46, hy - 4); ctx.quadraticCurveTo(hx, hy + 1, hx - 46, hy - 4); ctx.closePath();
  ctx.fillStyle = SHORTS_D; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  const sw = Math.sin(s.t * 2.6) * 3 + p.rot * 30;
  ctx.beginPath(); ctx.moveTo(hx - 3, hy - 6); ctx.quadraticCurveTo(hx - 7 + sw, hy + 6, hx - 9 + sw, hy + 18);
  ctx.moveTo(hx + 3, hy - 6); ctx.quadraticCurveTo(hx + 6 + sw, hy + 5, hx + 5 + sw, hy + 15); ctx.stroke();
}

// ------------------------------------------------------------------ torso
function drawTorso(ctx, s, p) {
  const q = s.quality, br = s.breath * 1.3;
  const chest = () => {
    ctx.beginPath();
    ctx.moveTo(-40, 4);
    ctx.bezierCurveTo(-44, -40, -52, -72, -46, SH_Y + 2 - br);
    ctx.quadraticCurveTo(0, SH_Y - 12 - br, 46, SH_Y + 2 - br);
    ctx.bezierCurveTo(52, -72, 44, -40, 40, 4);
    ctx.closePath();
  };
  // red lifeguard tank top
  chest();
  ctx.fillStyle = vgrad(ctx, SH_Y, 0, [[0, shade(TANK, 0.12)], [1, shade(TANK, -0.15)]]); ctx.fill();
  ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.save(); chest(); ctx.clip();
  // scoop neck shows skin
  ctx.beginPath(); ctx.moveTo(-20, SH_Y - 4 - br); ctx.quadraticCurveTo(0, SH_Y + 26 - br, 20, SH_Y - 4 - br); ctx.closePath();
  ctx.fillStyle = SKIN; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  // life-ring emblem on the chest
  circle(ctx, -2, -52, 13); ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.lineWidth = 7; ctx.strokeStyle = '#e23b34';
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; ctx.beginPath(); ctx.arc(-2, -52, 13, a, a + 0.45); ctx.stroke(); }
  ctx.lineWidth = 1.5; ctx.strokeStyle = INK; circle(ctx, -2, -52, 16.5); ctx.stroke(); circle(ctx, -2, -52, 9.5); ctx.stroke();
  // fabric creases
  ctx.strokeStyle = 'rgba(120,70,0,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-30, -14); ctx.quadraticCurveTo(-18, -20, -6, -14); ctx.moveTo(28, -24); ctx.quadraticCurveTo(18, -28, 8, -22); ctx.stroke();
  ctx.restore();
  band(ctx, chest, 'rgba(110,60,0,0.3)', 16, -8, 0);
  // red trim on the tank's armholes
  ctx.strokeStyle = '#e23b34'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-21, SH_Y - 3 - br); ctx.quadraticCurveTo(0, SH_Y + 24 - br, 21, SH_Y - 3 - br); ctx.stroke();

  // whistle on an orange lanyard
  const nk = (u) => [lerp(-19, 19, u), SH_Y - 2 - br + Math.sin(u * Math.PI) * 34];
  ctx.strokeStyle = INK; ctx.lineWidth = 4;
  curve(ctx, [nk(0), nk(0.25), nk(0.5), nk(0.75), nk(1)]); ctx.stroke();
  ctx.strokeStyle = '#ff9a2a'; ctx.lineWidth = 2.4; ctx.stroke();
  {
    const [x, y] = nk(0.5);
    const sw = Math.sin(s.t * 2.3) * 0.2 - p.rot * 1.5 + (p.hitK || 0) * 0.8;
    ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
    ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(9, 2); ctx.lineTo(9, 9); ctx.quadraticCurveTo(14, 12, 9, 17); ctx.lineTo(-5, 17); ctx.arc(-5, 9.5, 7.5, Math.PI / 2, -Math.PI / 2); ctx.closePath();
    ctx.fillStyle = hgradSilver(ctx); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    circle(ctx, -5, 9.5, 2.5); ctx.fillStyle = '#5a6470'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(-2, 4, 8, 2);
    ctx.restore();
  }

  // open aloha shirt with seigaiha wave print
  const flap = Math.sin(s.t * 2.4) * 3 + (p.y < -2 ? -p.y * 0.15 : 0);
  for (const side of [-1, 1]) {
    const panel = () => {
      ctx.beginPath();
      ctx.moveTo(side * 20, SH_Y - 6 - br);
      ctx.lineTo(side * 49, SH_Y - br);
      ctx.bezierCurveTo(side * 55, -72, side * 50, -30, side * 48 + flap * side * 0.3, 12);
      ctx.quadraticCurveTo(side * 36, 16 + flap * 0.5, side * 24 + flap, 12);
      ctx.bezierCurveTo(side * 26, -20, side * 30, -60, side * 22, SH_Y + 28 - br);
      ctx.closePath();
    };
    panel();
    const g = ctx.createLinearGradient(side * 20, 0, side * 54, 0);
    g.addColorStop(0, SHIRT_L); g.addColorStop(0.6, SHIRT); g.addColorStop(1, shade(SHIRT, -0.25));
    ctx.fillStyle = g; ctx.fill();
    if (q > 0) { panel(); const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * 0.9; ctx.fillStyle = shirtPrint(ctx); ctx.fill(); ctx.globalAlpha = a0; }
    band(ctx, panel, 'rgba(0,20,60,0.3)', 10, side > 0 ? -5 : 5, -2);
    panel(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
    // camp collar
    ctx.beginPath();
    ctx.moveTo(side * 17, SH_Y - 9 - br); ctx.lineTo(side * 38, SH_Y - 7 - br); ctx.lineTo(side * 27, SH_Y + 26 - br); ctx.closePath();
    ctx.fillStyle = INDIGO; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    // coconut buttons
    if (side < 0) for (let i = 0; i < 3; i++) { circle(ctx, -27, -52 + i * 22, 3); ctx.fillStyle = '#8a5a2b'; ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke(); }
  }
}
function hgradSilver(ctx) {
  const g = ctx.createLinearGradient(-12, 0, 14, 18);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#b9c3cc'); g.addColorStop(1, '#6d7884');
  return g;
}

// ------------------------------------------------------------------ arms
function drawArm(ctx, side, a, e, kind, s, p) {
  const P = armPts(side * SH_X, SH_Y - s.breath * 1.3, side, a, e, L1, L2);
  limb2(ctx, P.sx, P.sy, P.ex, P.ey, P.hx, P.hy, 26, 20, 15);
  ctx.fillStyle = segGrad(ctx, P.sx, P.sy, P.hx, P.hy, 12, SKIN); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  // forearm muscle line + tan watch line
  ctx.strokeStyle = rgba(SKIN_D, 0.7); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(lerp(P.ex, P.hx, 0.2), lerp(P.ey, P.hy, 0.2)); ctx.quadraticCurveTo(lerp(P.ex, P.hx, 0.5) + side * 3, lerp(P.ey, P.hy, 0.5), lerp(P.ex, P.hx, 0.75), lerp(P.ey, P.hy, 0.75)); ctx.stroke();
  if (side > 0) {
    // waterproof sports watch
    const wx = lerp(P.ex, P.hx, 0.86), wy = lerp(P.ey, P.hy, 0.86), ang = Math.atan2(P.hy - P.ey, P.hx - P.ex);
    ctx.save(); ctx.translate(wx, wy); ctx.rotate(ang);
    ctx.fillStyle = '#1d2a3a'; ctx.fillRect(-4, -9, 8, 18); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.strokeRect(-4, -9, 8, 18);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-2.5, -4, 5, 8);
    ctx.restore();
  }
  if (kind === 'spoon') {
    hand(ctx, P.hx, P.hy, 13, armDir(side, P.f), 'fist', SKIN, INK);
    ctx.save(); ctx.translate(P.hx, P.hy); ctx.rotate(armDir(side, P.f) - Math.PI / 2 - 2.4);
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 30); ctx.stroke(); ctx.strokeStyle = '#ff6fa5'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  } else if (kind === 'hold' && p.hatHand > 0.5 && side > 0) {
    hand(ctx, P.hx, P.hy, 13, armDir(side, P.f), 'fist', SKIN, INK);
  } else {
    hand(ctx, P.hx, P.hy, 13, armDir(side, P.f), kind, SKIN, INK);
  }
  // short sleeve
  const mx = lerp(P.sx, P.ex, 0.6), my = lerp(P.sy, P.ey, 0.6);
  const sg = segGrad(ctx, P.sx, P.sy, mx, my, 19, SHIRT, 0.1, 0.22);
  const flare = 2 + Math.sin(s.t * 2.4 + side) * 1.5;
  seg(ctx, P.sx, P.sy - 2, mx, my, 35, 33 + flare, sg, INK, 3.2);
  if (s.quality > 0) { tube(ctx, P.sx, P.sy - 2, mx, my, 35, 33 + flare); const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * 0.9; ctx.fillStyle = shirtPrint(ctx); ctx.fill(); ctx.globalAlpha = a0; ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke(); }
  return P;
}

// ------------------------------------------------------------------ head
function drawHair(ctx, s, p, front) {
  const q = s.quality;
  const up = p.hairUp;
  const sw = (k) => Math.sin(s.t * 2 + k) * 2;
  if (!front) {
    blob(ctx, [[-52, -30], [-62, -4], [-62 + sw(0), 26], [-54 + sw(1), 40], [-40, 30], [40, 30], [54 + sw(1), 40], [62 + sw(0), 26], [62, -4], [52, -30], [30, -62 - up * 8], [-30, -62 - up * 8]], 0.6);
    ctx.fillStyle = vgrad(ctx, -60, 30, [[0, HAIR], [1, shade(HAIR, -0.3)]]); ctx.fill();
    ctx.lineWidth = 3.3; ctx.strokeStyle = INK; ctx.stroke();
    return;
  }
  // messy spiky fringe with sun-bleached tips
  const spikes = [
    [-52, -18, -64, 6, 0], [-44, -36, -50, -6, 1], [-30, -44, -32, -10, 2], [-14, -48, -18, -12, 3],
    [2, -48, 6, -14, 4], [18, -46, 24, -14, 5], [32, -42, 42, -12, 6], [46, -32, 58, -6, 7], [54, -16, 64, 8, 8],
  ];
  for (const [x0, y0, tx, ty, k] of spikes) {
    const wob = sw(k) + (p.hitK || 0) * 6;
    ctx.beginPath();
    ctx.moveTo(x0 - 12, y0 - 8 - up * 6);
    ctx.quadraticCurveTo(x0 - 6, (y0 + ty) / 2, tx + wob, ty - up * 14);
    ctx.quadraticCurveTo(x0 + 6, (y0 + ty) / 2 - 4, x0 + 14, y0 - 10 - up * 6);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, y0 - 10, ty, [[0, HAIR], [0.6, shade(HAIR, 0.15)], [1, HAIR_TIP]]); ctx.fill();
    ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  }
  // top mass (mostly under the hat)
  blob(ctx, [[-58, -16], [-56, -48 - up * 6], [-30, -70 - up * 10], [6, -76 - up * 12], [40, -66 - up * 10], [60, -40], [56, -18], [30, -44], [0, -48], [-30, -44]], 0.6);
  ctx.fillStyle = vgrad(ctx, -76, -16, [[0, shade(HAIR, 0.2)], [1, HAIR]]); ctx.fill();
  ctx.lineWidth = 3.3; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.strokeStyle = rgba(HAIR_TIP, 0.8); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-36, -58); ctx.quadraticCurveTo(-10, -70, 20, -64); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-30, -52); ctx.quadraticCurveTo(-8, -62, 14, -58); ctx.stroke();
  }
  // cowlick
  ctx.beginPath(); ctx.moveTo(4, -72 - up * 12); ctx.quadraticCurveTo(18 + sw(3) * 2, -100 - up * 20, 30 + sw(2) * 3, -88 - up * 18);
  ctx.quadraticCurveTo(20, -88, 14, -70); ctx.closePath();
  ctx.fillStyle = HAIR_TIP; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
}

function drawHat(ctx, s, p, x, y, rot, scale = 1) {
  const q = s.quality;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  // short brim, snapped down at the front and flipped up at the back (trilby style)
  const brimBack = () => { ctx.beginPath(); ctx.moveTo(-70, -2); ctx.bezierCurveTo(-74, -20, -40, -26, 0, -24); ctx.bezierCurveTo(40, -26, 74, -20, 70, -2); ctx.closePath(); };
  const brimFront = () => { ctx.beginPath(); ctx.moveTo(-70, -2); ctx.bezierCurveTo(-60, 14, -30, 22, 0, 22); ctx.bezierCurveTo(30, 22, 60, 14, 70, -2); ctx.bezierCurveTo(40, 4, -40, 4, -70, -2); ctx.closePath(); };
  brimBack(); ctx.fillStyle = shade(STRAW, -0.2); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  // crown with a centre pinch
  const crown = () => {
    ctx.beginPath();
    ctx.moveTo(-44, 0);
    ctx.bezierCurveTo(-46, -24, -42, -46, -30, -52);
    ctx.quadraticCurveTo(-14, -46, 0, -54);
    ctx.quadraticCurveTo(14, -46, 30, -52);
    ctx.bezierCurveTo(42, -46, 46, -24, 44, 0);
    ctx.quadraticCurveTo(0, 10, -44, 0);
    ctx.closePath();
  };
  crown();
  ctx.fillStyle = volume(ctx, -10, -30, 56, STRAW, 0.28, 0.32); ctx.fill();
  if (q > 0) {
    ctx.save(); crown(); ctx.clip();
    ctx.strokeStyle = rgba(STRAW_D, 0.6); ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) { const yy = -52 + i * 7; ctx.beginPath(); ctx.moveTo(-50, yy + 4); ctx.quadraticCurveTo(0, yy - 4, 50, yy + 4); ctx.stroke(); }
    if (q > 1) {
      ctx.strokeStyle = rgba(STRAW_D, 0.35);
      ctx.beginPath(); for (let i = -6; i <= 6; i++) { ctx.moveTo(i * 8, -56); ctx.lineTo(i * 9, 4); } ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(120,80,20,0.45)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -52); ctx.quadraticCurveTo(-3, -38, 0, -26); ctx.stroke();
    ctx.restore();
  }
  crown(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
  // indigo band with a white stripe and a little shell pin
  ctx.beginPath(); ctx.moveTo(-45, -14); ctx.quadraticCurveTo(0, -4, 45, -14); ctx.lineTo(44, -2); ctx.quadraticCurveTo(0, 8, -44, -2); ctx.closePath();
  ctx.fillStyle = BAND; ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-44, -8); ctx.quadraticCurveTo(0, 2, 44, -8); ctx.stroke();
  ctx.save(); ctx.translate(28, -8); ctx.rotate(0.3);
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(-7, -2); ctx.quadraticCurveTo(0, -10, 7, -2); ctx.closePath();
  ctx.fillStyle = '#ffd9c4'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = 'rgba(160,90,60,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(-3, -4); ctx.moveTo(0, 5); ctx.lineTo(0, -6); ctx.moveTo(0, 5); ctx.lineTo(3, -4); ctx.stroke();
  ctx.restore();
  // front brim
  brimFront();
  const g = ctx.createLinearGradient(0, -4, 0, 22);
  g.addColorStop(0, shade(STRAW, 0.2)); g.addColorStop(1, STRAW_D);
  ctx.fillStyle = g; ctx.fill();
  if (q > 0) {
    ctx.save(); brimFront(); ctx.clip();
    ctx.strokeStyle = rgba(STRAW_D, 0.75); ctx.lineWidth = 1.1;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-70, -2 + i * 2); ctx.bezierCurveTo(-60, 14 - i * 4, 60, 14 - i * 4, 70, -2 + i * 2); ctx.stroke(); }
    ctx.restore();
  }
  brimFront(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

function drawHead(ctx, s, p) {
  const q = s.quality, lx = s.look.x, ly = s.look.y;
  const fx = lx * 5, fy = ly * 3 + (p.bowK || 0) * 10;
  drawHair(ctx, s, p, false);
  // ears
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 51 + fx * 0.3, 6, 9, 13); ctx.fillStyle = SKIN; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(side * 51, 6, 5, side > 0 ? -1.2 : 1.9, side > 0 ? 1.2 : 4.4); ctx.lineWidth = 1.5; ctx.stroke();
  }
  const face = () => {
    ctx.beginPath();
    ctx.moveTo(-50, -16);
    ctx.bezierCurveTo(-52, 18, -34, 50, 0, 54);
    ctx.bezierCurveTo(34, 50, 52, 18, 50, -16);
    ctx.bezierCurveTo(48, -58, -48, -58, -50, -16);
    ctx.closePath();
  };
  face();
  ctx.fillStyle = volume(ctx, -6, -6, 62, SKIN, 0.22, 0.25); ctx.fill();
  ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.stroke();
  band(ctx, face, rgba(SKIN_D, 0.5), 12, -7, -4);
  if (q > 1) band(ctx, face, 'rgba(255,230,200,0.6)', 5, 3, 3);
  if (p.flush > 0.01) {
    ctx.save(); face(); ctx.clip();
    ctx.fillStyle = vgrad(ctx, -60, 10, [[0, rgba('#e8202a', 0.45 * p.flush)], [1, rgba('#e8202a', 0)]]);
    ctx.fillRect(-60, -60, 120, 70); ctx.restore();
  }
  // puffed cheeks when angry
  const puff = p.puff * 4;
  for (const side of [-1, 1]) {
    ellipse(ctx, side * (30 + puff) + fx, 22 + fy, 11 + puff, 7 + puff * 0.5); ctx.fillStyle = 'rgba(255,100,80,0.35)'; ctx.fill();
  }
  // sunscreen stripe across the nose
  ellipse(ctx, fx * 1.2, 9 + fy, 17, 4.5, -0.05); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  // sun freckles
  if (q > 0) {
    ctx.fillStyle = rgba(SKIN_D, 0.8);
    for (const [x, y] of [[-30, 14], [-24, 18], [-36, 19], [27, 15], [33, 19], [23, 19]]) { circle(ctx, x + fx, y + fy, 1.5); ctx.fill(); }
  }
  // eyes
  const eyeY = -4 + fy, eyeX = 21;
  const look = { x: lx + (p.lookX || 0) * 0.6, y: ly - p.eyeUp * 0.7 + p.eyeDown * 0.5 };
  for (const side of [-1, 1]) {
    const style = p.wink > 0.5 && side > 0 ? 'happy' : p.eyes;
    styledEye(ctx, side * eyeX + fx, eyeY, 12.5, style, side, {
      r: 12.5, iris: 0.64, irisColor: '#7a4318', look, blink: s.blink, lidTop: p.lid,
      lidAngle: p.bt * 0.5 * -side, skin: SKIN, squint: p.sqz, ink: INK,
    }, eye, s.t);
    brow(ctx, side * eyeX + fx, eyeY - 22, 24, p.br, p.bt, side, HAIR, 6.5);
  }
  // nose
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx * 1.2 - 2, 6 + fy); ctx.quadraticCurveTo(fx * 1.2 + 6, 15 + fy, fx * 1.2 - 2, 18 + fy); ctx.stroke();
  // mouth
  mouth(ctx, fx * 1.1, 32 + fy, 28, p.mouth, clamp(p.mo + s.talk), { ink: INK, inside: '#6a1a24' });
  if (p.tongue > 0.5) {
    ctx.save(); ctx.translate(fx * 1.1 + 8, 36 + fy);
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.quadraticCurveTo(-7, 10, 0, 11); ctx.quadraticCurveTo(7, 10, 6, -2); ctx.closePath();
    ctx.fillStyle = '#f07a8a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 6); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }
  drawHair(ctx, s, p, true);
  // straw hat on the head (unless he is waving it)
  if (p.hatHand < 0.5) {
    const hu = p.hatUp * (30 + Math.abs(Math.sin(s.t * 8)) * 6);
    const hd = clamp(p.hatDown, 0, 1.4);
    drawHat(ctx, s, p, 4, -52 - hu + hd * 24, -0.14 + Math.sin(s.t * 1.7) * 0.02 + p.hatUp * 0.25 - (p.hitK || 0) * 0.3, 0.95);
  }
}

// ------------------------------------------------------------------ draw
function draw(ctx, s) {
  const p = rigPose(s, MOODS, BASE);
  const q = s.quality;
  ctx.save();
  if (p.alpha !== undefined) ctx.globalAlpha *= clamp(p.alpha);
  const air = Math.min(0, p.y);
  contactShadow(ctx, p.x * 0.8, 0, 120 * (1 + air / 400), 18, 0.35 * (1 + air / 250));
  drawBoard(ctx, s, p);
  drawDroppedIce(ctx, s, p);

  const bow = p.bowK || 0;
  const hx = p.x, hy = HIP_Y + p.y + p.sq * 30 + bow * 6;
  const footY = Math.min(0, p.y * 0.95);
  const fL = { x: p.x * 0.85 - 32 - p.st, y: footY - p.kl * 22 * (p.y < -5 ? 1 : 0) };
  const fR = { x: p.x * 0.85 + 32 + p.st, y: footY - p.kr * 22 * (p.y < -5 ? 1 : 0) };
  const kL = drawLeg(ctx, hx - 22, hy, fL.x, fL.y, -1, p);
  const kR = drawLeg(ctx, hx + 22, hy, fR.x, fR.y, 1, p);
  drawFoot(ctx, fL.x, fL.y, -1);
  drawFoot(ctx, fR.x, fR.y, 1);
  drawShorts(ctx, hx, hy, kL, kR, p, s);

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.rot);
  ctx.scale(1 + p.sq * 0.4, 1 - p.sq + s.breath * 0.006 - bow * 0.16);
  drawTorso(ctx, s, p);
  ctx.beginPath(); ctx.moveTo(-13, SH_Y + 2); ctx.lineTo(-13, SH_Y - 20); ctx.lineTo(13, SH_Y - 20); ctx.lineTo(13, SH_Y + 2); ctx.closePath();
  ctx.fillStyle = shade(SKIN, -0.14); ctx.fill();
  const PL = armPts(-SH_X, SH_Y - s.breath * 1.3, -1, p.la, p.le, L1, L2);
  // head
  ctx.save();
  ctx.translate(p.hx + s.look.x * 2, SH_Y - 16 + p.hy - s.breath * 1.5);
  ctx.rotate(p.ht + s.look.x * 0.05 + (p.hitK || 0) * -0.12);
  ctx.translate(0, -58);
  ctx.scale(1, 1 - bow * 0.06);
  drawHead(ctx, s, p);
  emote(ctx, p.emote, 0, 0, 60, s.t, p.emoteA, q);
  ctx.restore();
  drawArm(ctx, -1, p.la, p.le, p.lh, s, p);
  drawIce(ctx, s, p, PL);
  const PR = drawArm(ctx, 1, p.ra, p.re, p.rh, s, p);
  if (p.hatHand > 0.5) drawHat(ctx, s, p, PR.hx + 4, PR.hy - 20, 0.4 + Math.sin(s.t * 9.2) * 0.3, 0.8);
  ctx.restore();

  if (p.hitK) impact(ctx, p.x + 60, -310, 40, p.hitK);
  ctx.restore();
}

export default {
  id: 'kai',
  name: { en: 'Kai', sv: 'Kai' },
  title: { en: 'Lifeguard of the Beach', sv: 'Strandens livräddare' },
  bio: {
    en: 'Kai watches over the beach by day and surfs the evening waves, always with a cup of shaved ice in hand. He solves Sudoku between rescue drills and swears that the trick is to read the grid like the sea: calm, patient, one wave at a time.',
    sv: 'Kai vakar över stranden om dagarna och surfar på kvällsvågorna, alltid med en bägare hyvlad is i handen. Han löser sudoku mellan livräddningsövningarna och svär på att knepet är att läsa rutnätet som havet: lugnt, tålmodigt, en våg i taget.',
  },
  lines: {
    greet: {
      en: ['Hey! Perfect day for some Sudoku!', 'Grab some shade, the grid is waiting!', 'Lifeguard on duty. No numbers drown on my watch!', 'Surf\'s up and so are the puzzles!', 'Ready? Paddle out and catch that first number!'],
      sv: ['Tjena! Perfekt dag för lite sudoku!', 'Hitta lite skugga, rutnätet väntar!', 'Livräddaren är i tjänst. Inga siffror drunknar när jag vakar!', 'Vågorna är höga och pusslen likaså!', 'Redo? Paddla ut och fånga den första siffran!'],
    },
    cheer: {
      en: ['Whoa, totally rad!', 'That row rode the wave all the way in!', 'Shaka! Nice one!', 'Smooth as a glassy morning swell!', 'Yes! Shaved ice is on me!'],
      sv: ['Wow, helt grymt!', 'Den raden red vågen hela vägen in!', 'Shaka! Snyggt!', 'Smidigt som en spegelblank morgonvåg!', 'Ja! Jag bjuder på hyvlad is!'],
    },
    worried: {
      en: ['Whoa, riptide! That number does not fit.', 'Careful, that one is a wipeout!', 'Uh-oh, double trouble in that box.', 'Easy, easy. Float, breathe, check again.', 'My whistle says: wrong number!'],
      sv: ['Oj, ström i vattnet! Den siffran passar inte.', 'Försiktigt, det där blir en vurpa!', 'Hoppsan, dubbeltrubbel i den rutan.', 'Lugnt, lugnt. Flyt, andas, kolla igen.', 'Min visselpipa säger: fel siffra!'],
    },
    hint: {
      en: ['Look for the calm spot, the cell with only one choice.', 'Scan the row like the horizon. What is missing?', 'Follow that number across the boxes, dude.', 'One wave at a time, one cell at a time.', 'Check the column first, then paddle in.'],
      sv: ['Leta efter lugnvattnet, rutan med bara ett val.', 'Spana längs raden som mot horisonten. Vad saknas?', 'Följ den siffran genom rutorna, kompis.', 'En våg i taget, en ruta i taget.', 'Kolla kolumnen först, paddla sedan in.'],
    },
    taunt: {
      en: ['Too slow, the tide is coming in!', 'Hang loose, I have got all day!', 'Even the crabs are faster, dude!', 'Wipeout incoming, hehe!', 'Need a lifeguard? I am right here!'],
      sv: ['För långsamt, tidvattnet kommer in!', 'Ta det lugnt, jag har hela dagen!', 'Till och med krabborna är snabbare, kompis!', 'Här kommer en vurpa, hehe!', 'Behöver du en livräddare? Jag står här!'],
    },
    lose: {
      en: ['Gnarly! You totally crushed it!', 'Respect! That was a perfect ride.', 'Shaka, champion! Shaved ice for you!', 'Whoa, you surfed that grid like a pro!', 'Legendary! The whole beach saw that!'],
      sv: ['Grymt! Du krossade det totalt!', 'Respekt! Det var en perfekt åktur.', 'Shaka, mästare! Hyvlad is till dig!', 'Wow, du surfade rutnätet som ett proffs!', 'Legendariskt! Hela stranden såg det!'],
    },
    win: {
      en: ['Wipeout! Paddle back and try again!', 'Every surfer falls. Get back on the board!', 'The sea is patient. You can be too!', 'Shake off the sand and give it another go!', 'Next wave is yours, I know it!'],
      sv: ['Vurpa! Paddla tillbaka och försök igen!', 'Alla surfare ramlar. Upp på brädan igen!', 'Havet är tålmodigt. Det kan du också vara!', 'Skaka av dig sanden och gör ett nytt försök!', 'Nästa våg är din, det vet jag!'],
    },
  },
  color: '#e23b34',
  boss: false,
  scene: 'beach',
  height: 420,
  width: 300,
  head: { x: 0, y: -334, r: 66 },
  draw,
};
