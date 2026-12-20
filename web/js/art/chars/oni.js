// Akaoni — boss of level 10 (castle at night).
// A huge red ogre: ivory horns, a wild indigo mane, tiger-skin loincloth, a spiked iron
// kanabo club, glowing yellow eyes, tusks, gold armbands and prayer beads painted with
// digits (he is terribly vain about his number skills).
import {
  TAU, clamp, lerp, easeOut, easeIn, easeInOut, easeOutBack, bump, rng, mix, shade, rgba,
  contactShadow, glow,
} from '../kit.js';
import {
  L, blendPose, actT, win, keys, hitFx, ink, pathCrack, impactFlash, puff, twinkle, shockRing, flicker,
  arm, ik, tube, pathDigit, glowDigit, angerMark, drop, dizzy, eyeShape, bossEye, sparks,
} from './_kitBoss.js';

const C = {
  skin: '#d4332b', skinL: '#ff7d5c', skinD: '#6e1010', ink: '#1e0a0d',
  hair: '#251a38', hairL: '#57457d', hairD: '#0e0817',
  horn: '#f3e6c4', hornD: '#a08a5e', hornTip: '#5e4a2a',
  tiger: '#f3a12b', tigerL: '#ffd26a', tigerD: '#a8530c', stripe: '#1d120b',
  iron: '#3c414e', ironL: '#a1aabd', ironD: '#14161b',
  gold: '#efc04f', goldD: '#8a5a10', eye: '#ffd630', rim: '#a9cdff', warm: '#ffb057',
  bead: '#4a2414', rope: '#e9dcb4', cord: '#b0222a',
};

// lean: body tilt; crouch: hips down; sh/el: arm swing/flex (L = free arm, R = club arm);
// club: absolute club angle; hDY/hTilt: head; brow/bTilt: eyebrows; lid/squint/eyeS; curve/open/mw/skew/grit: mouth
const POSES = {
  idle: { lean: 0, crouch: 0, shL: 0.85, elL: 1.75, shR: 0.42, elR: 2.25, club: -1.2, hDY: 0, hTilt: 0,
    brow: 0, bTilt: 0.15, lid: 0.12, squint: 0, eyeS: 1, curve: 0.15, open: 0, mw: 1, skew: 0.3, grit: 0,
    heat: 0, tears: 0, hairUp: 0, glow: 1, lookY: 0, finger: 0, bounce: 0, flex: 0 },
  think: { shL: 0.18, elL: 2.75, hTilt: -0.12, brow: 0.5, bTilt: -0.1, lid: 0.3, curve: -0.15, skew: 0.9,
    mw: 0.75, lookY: -0.8, finger: 1, glow: 0.9 },
  happy: { shL: 1.55, elL: 2.45, shR: 0.55, elR: 2.2, club: -1.35, brow: 0.7, bTilt: -0.1, lid: 0, squint: 0.5,
    curve: 1, open: 0.6, skew: 0, hTilt: 0.06, bounce: 1, flex: 1, glow: 1.2 },
  sad: { crouch: 22, lean: 0.03, shL: 0.12, elL: 0.25, shR: 0.2, elR: 0.6, club: 0.72, hDY: 20, hTilt: -0.1,
    brow: 0.35, bTilt: -0.45, lid: 0.45, curve: -0.8, mw: 0.8, skew: 0, tears: 1, glow: 0.55, lookY: 0.6 },
  angry: { crouch: 18, lean: -0.04, mw: 1.15, shL: 0.75, elL: 0.9, shR: 0.7, elR: 1.7, club: -0.55, brow: -0.6, bTilt: 0.55,
    lid: 0.22, curve: -0.5, open: 0.55, grit: 1, skew: 0, heat: 1, glow: 1.5, hairUp: 0.4 },
  taunt: { lean: 0.05, shL: 0.35, elL: 2.55, shR: 0.42, elR: 2.25, club: -1.25, hTilt: 0.12, brow: 0.5, bTilt: 0.35,
    lid: 0.4, curve: 0.6, skew: 1, mw: 0.9, finger: 1, glow: 1.15 },
  surprised: { crouch: -8, lean: 0.06, shL: 1.25, elL: 0.6, shR: 1.0, elR: 1.2, club: -0.4, hDY: -10, brow: 1,
    bTilt: -0.1, lid: 0, eyeS: 1.4, curve: 0, open: 0.9, mw: 0.55, skew: 0, hairUp: 1, glow: 1.5 },
  win: { crouch: -6, shL: 2.6, elL: 0.4, shR: 2.75, elR: 0.15, club: -1.75, hTilt: -0.08, brow: 0.8, bTilt: -0.1,
    lid: 0, squint: 0.85, curve: 1, open: 1, skew: 0, bounce: 1.4, glow: 1.6, hairUp: 0.3 },
  lose: { crouch: 40, lean: 0.06, shL: 0.05, elL: 0.1, shR: 0.1, elR: 0.2, club: 0.62, hDY: 26, hTilt: 0.12,
    brow: 0.45, bTilt: -0.55, lid: 0.55, curve: -1, open: 0.5, mw: 0.9, skew: 0, tears: 1.6, glow: 0.35, lookY: 0.8 },
};

const HS = 1.22;
const HIP_Y = -222, THIGH = 106, SHIN = 100, UARM = 96, FARM = 88;

// --------------------------------------------------------------------------- parts

function drawLeg(ctx, side, H, F0, q) {
  const F = [F0[0], F0[1] - 44];
  const K = ik(H, F, THIGH, SHIN, side);
  tube(ctx, H, K, 90, 70, C.skin, { light: 0.25, rim: rgba(C.rim, 0.9), lw: 4.5, bend: side * 6 });
  tube(ctx, K, F, 70, 54, C.skin, { light: 0.25, rim: rgba(C.rim, 0.9), lw: 4.5, bend: -side * 4 });
  // knee crease
  ctx.beginPath(); ctx.arc(K[0], K[1] - 4, 16, 0.3, Math.PI - 0.3); ink(ctx, rgba(C.skinD, 0.6), 2.5);
  // big bare foot with clawed toes
  drawFoot(ctx, F0, side, q);
  // gold anklet with spikes
  const ax = F[0], ay = F[1] - 6;
  ctx.beginPath(); ctx.ellipse(ax, ay, 32, 10, 0, 0, TAU);
  ctx.fillStyle = vg(ctx, ay - 10, ay + 10, C.gold, C.goldD); ctx.fill(); ink(ctx, C.ink, 3);
  if (q > 0) for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(ax + i * 12 - 5, ay - 4); ctx.lineTo(ax + i * 12, ay - 17); ctx.lineTo(ax + i * 12 + 5, ay - 4);
    ctx.fillStyle = C.ironL; ctx.fill(); ink(ctx, C.ink, 1.8);
  }
}

function drawFoot(ctx, F, side, q) {
  const x = F[0] + side * 6, y = F[1];
  const fp = new Path2D();
  fp.moveTo(x - 42, y - 4);
  fp.bezierCurveTo(x - 46, y - 34, x - 26, y - 50, x, y - 50);
  fp.bezierCurveTo(x + 26, y - 50, x + 46, y - 34, x + 42, y - 4);
  fp.quadraticCurveTo(x, y + 5, x - 42, y - 4);
  fp.closePath();
  const g = ctx.createRadialGradient(x - 10, y - 30, 2, x, y - 18, 44);
  g.addColorStop(0, C.skinL); g.addColorStop(1, C.skinD);
  ctx.fillStyle = g; ctx.fill(fp);
  ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke(fp);
  // toes with ivory claws
  for (let i = 0; i < 4; i++) {
    const tx = x + (i - 1.5) * 20 + side * 2, ty = y - 9, r = i === (side > 0 ? 0 : 3) ? 12 : 10;
    ctx.beginPath(); ctx.arc(tx, ty, r, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath();
    ctx.fillStyle = shade(C.skin, 0.12); ctx.fill(); ink(ctx, C.ink, 2.4);
    if (q > 0) {
      ctx.beginPath(); ctx.moveTo(tx - 5, ty - 3); ctx.quadraticCurveTo(tx, ty - 12, tx + 5, ty - 3); ctx.quadraticCurveTo(tx, ty + 6, tx - 5, ty - 3);
      ctx.fillStyle = C.horn; ctx.fill(); ink(ctx, C.ink, 1.5);
    }
  }
}

function vg(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

function drawTorso(ctx, s, P, q, br) {
  // relative to the hip centre; y up negative
  const sw = 122 + P.flex * 8, cy = -215 - br;
  const pts = [
    [-sw, cy + 6], [-sw * 0.55, cy - 12], [0, cy - 8], [sw * 0.55, cy - 12], [sw, cy + 6],
    [sw * 1.02, cy + 70], [130, -92], [118, -30], [92, 4], [0, 14], [-92, 4], [-118, -30], [-130, -92], [-sw * 1.02, cy + 70],
  ];
  const tp = new Path2D();
  tp.moveTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i % pts.length], b = pts[(i + 1) % pts.length];
    tp.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  tp.closePath();
  const g = ctx.createRadialGradient(-40, -170, 20, 0, -110, 220);
  g.addColorStop(0, C.skinL); g.addColorStop(0.5, C.skin); g.addColorStop(1, C.skinD);
  ctx.fillStyle = g; ctx.fill(tp);
  ctx.save(); ctx.clip(tp);
  // moonlight rim (right) and warm torch bounce (left)
  ctx.fillStyle = lgradH(ctx, 80, 140, rgba(C.rim, 0), rgba(C.rim, 0.55)); ctx.fillRect(80, cy - 30, 60, 260);
  ctx.fillStyle = lgradH(ctx, -140, -90, rgba(C.warm, 0.35), rgba(C.warm, 0)); ctx.fillRect(-140, cy - 30, 60, 260);
  // belly
  const bg = ctx.createRadialGradient(-20, -90, 10, 0, -70, 110);
  bg.addColorStop(0, rgba('#ffffff', 0.22)); bg.addColorStop(0.6, rgba('#ffffff', 0)); bg.addColorStop(1, rgba(C.skinD, 0.35));
  ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, -70, 112, 92, 0, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(tp);
  // pecs, belly line, navel, abs
  ctx.beginPath();
  ctx.moveTo(-96, cy + 30); ctx.quadraticCurveTo(-50, cy + 76, -6, cy + 52);
  ctx.moveTo(96, cy + 30); ctx.quadraticCurveTo(50, cy + 76, 6, cy + 52);
  ctx.moveTo(0, cy + 14); ctx.lineTo(0, cy + 60);
  ctx.moveTo(-104, -150); ctx.quadraticCurveTo(0, -176, 104, -150);
  ink(ctx, rgba(C.skinD, 0.85), 3.5);
  if (q > 0) {
    ctx.beginPath();
    for (const sx of [-1, 1]) {
      ctx.moveTo(sx * 88, cy + 52); ctx.quadraticCurveTo(sx * 60, cy + 70, sx * 20, cy + 64);
      ctx.moveTo(sx * 116, cy + 80); ctx.quadraticCurveTo(sx * 104, -136, sx * 112, -112);
    }
    ink(ctx, rgba(C.skinD, 0.45), 2.4);
    // nipples
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 54, cy + 50, 4, 0, TAU); ctx.fillStyle = rgba(C.skinD, 0.7); ctx.fill(); }
    // pec highlights
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 52 - 10, cy + 28, 26, 10, -0.2 * sx, 0, TAU); ctx.fillStyle = rgba('#ffd2c0', 0.25); ctx.fill(); }
  }
  ctx.beginPath(); ctx.ellipse(0, -62, 6, 9, 0, 0, TAU); ctx.fillStyle = C.skinD; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -66, 9, 0.2, Math.PI - 0.2); ink(ctx, rgba(C.ink, 0.6), 2);
  // battle damage on the body: bruises, scorch, a sticking plaster
  if (s.hp < 0.6) {
    ctx.save(); ctx.translate(58, -112); ctx.rotate(0.5);
    ctx.fillStyle = '#f4e2bd'; ctx.fillRect(-26, -8, 52, 16); ctx.fillRect(-8, -26, 16, 52);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.strokeRect(-26, -8, 52, 16); ctx.strokeRect(-8, -26, 16, 52);
    ctx.restore();
  }
  if (s.hp < 0.4) {
    for (const [x, y, r] of [[-60, -96, 30], [30, cy + 40, 22], [-20, -30, 20]]) {
      const sg = ctx.createRadialGradient(x, y, 2, x, y, r);
      sg.addColorStop(0, 'rgba(25,10,10,0.65)'); sg.addColorStop(1, 'rgba(25,10,10,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    ctx.beginPath(); pathCrack(ctx, 41, -66, -100, 0.4, 30, 1); ink(ctx, rgba('#2a0a08', 0.6), 2);
  }
}
function lgradH(ctx, x0, x1, a, b) { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

function drawLoincloth(ctx, s, q, t, sway) {
  // tiger skin wrap from the hips to mid thigh, ragged hem, rope belt
  ctx.beginPath();
  ctx.moveTo(-128, -26);
  ctx.quadraticCurveTo(0, -6, 128, -26);
  ctx.lineTo(136, 30);
  const R = rng(9), n = 12;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = lerp(136, -136, u);
    const y = 46 + (i % 2 ? -12 : 10) + R() * 10 + Math.sin(t * 2.2 + u * 6) * 3 * sway + (Math.abs(u - 0.5) < 0.2 ? 26 : 0);
    ctx.lineTo(x + (R() - 0.5) * 6, y);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -30, 0, 70);
  g.addColorStop(0, C.tigerL); g.addColorStop(0.5, C.tiger); g.addColorStop(1, C.tigerD);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // stripes
  ctx.fillStyle = C.stripe;
  const S = rng(17);
  for (let i = 0; i < 10; i++) {
    const x = -130 + i * 29 + S() * 8, y = -24 + S() * 20, l = 34 + S() * 36, w = 7 + S() * 5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w * 1.5, y + l * 0.5, x + S() * 10 - 5, y + l);
    ctx.quadraticCurveTo(x - w * 0.4, y + l * 0.5, x, y); ctx.fill();
  }
  if (q > 0) {
    // fur texture ticks
    ctx.beginPath();
    for (let i = 0; i < 40; i++) { const x = -130 + S() * 260, y = -20 + S() * 70; ctx.moveTo(x, y); ctx.lineTo(x + 2, y + 6); }
    ink(ctx, rgba('#7a3a06', 0.35), 1.4);
  }
  // torn patch at low hp
  if (s.hp < 0.3) {
    ctx.beginPath(); ctx.moveTo(60, 60); ctx.lineTo(70, 18); ctx.lineTo(84, 34); ctx.lineTo(98, 12); ctx.lineTo(110, 60); ctx.closePath();
    ctx.fillStyle = C.skin; ctx.fill(); ink(ctx, C.ink, 2);
  }
  ctx.restore();
  ink(ctx, C.ink, 4);
  // thick shimenawa-style rope belt
  ctx.save();
  ctx.beginPath(); ctx.moveTo(-132, -30); ctx.quadraticCurveTo(0, -8, 132, -30);
  ink(ctx, C.ink, 22); ink(ctx, C.rope, 16);
  if (q > 0) {
    ctx.beginPath();
    for (let i = -12; i <= 12; i++) { const x = i * 11, y = -19 - (1 - (i / 12) ** 2) * 9 - 2; ctx.moveTo(x - 4, y - 7); ctx.lineTo(x + 4, y + 7); }
    ink(ctx, rgba('#8a7348', 0.9), 2);
  }
  // knot + swinging cord tassels
  const kx = -40, ky = -12;
  ctx.beginPath(); ctx.ellipse(kx, ky, 16, 13, 0.3, 0, TAU); ctx.fillStyle = C.rope; ctx.fill(); ink(ctx, C.ink, 3);
  for (const d of [-1, 1]) {
    const sw = Math.sin(t * 2.1 + d) * 6 * sway;
    ctx.beginPath(); ctx.moveTo(kx + d * 6, ky + 8); ctx.quadraticCurveTo(kx + d * 14 + sw * 0.5, ky + 40, kx + d * 10 + sw, ky + 66);
    ink(ctx, C.ink, 9); ink(ctx, C.rope, 5);
  }
  ctx.restore();
}

function drawBeads(ctx, s, q, br) {
  // prayer-bead necklace (juzu) of big beads, the large ones painted with gold digits
  const n = 11;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), a = Math.PI * (0.12 + u * 0.76);
    const x = Math.cos(a) * 96, y = -232 - br + Math.sin(a) * 62;
    const big = i % 2 === 0, r = big ? 15 : 9;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r);
    g.addColorStop(0, big ? '#8a4a2a' : '#d8b26a'); g.addColorStop(1, big ? C.bead : C.goldD);
    ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 2.5);
    if (big && q > 0) { ctx.beginPath(); pathDigit(ctx, (i / 2) * 2 + 1 > 9 ? 9 : (i / 2) * 2 + 1, x, y + 1, r * 1.1); ink(ctx, C.gold, 2.4); }
  }
}

function drawArm(ctx, A, side, P, q, hp) {
  const { S, E, W } = A;
  tube(ctx, S, E, 78, 64, C.skin, { light: 0.28, rim: rgba(C.rim, side > 0 ? 0.9 : 0.4), lw: 4.5, bulge: 1.25 + P.flex * 0.25 });
  // biceps bulge when flexing
  if (P.flex > 0.05 && q > 0) {
    const mx = lerp(S[0], E[0], 0.55), my = lerp(S[1], E[1], 0.55);
    ctx.beginPath(); ctx.ellipse(mx, my - 14 * P.flex, 34 * P.flex + 8, 22 * P.flex + 6, Math.atan2(E[1] - S[1], E[0] - S[0]), 0, TAU);
    ctx.fillStyle = vg(ctx, my - 40, my + 10, C.skinL, C.skin); ctx.fill(); ink(ctx, C.ink, 3.5);
    ctx.beginPath(); ctx.ellipse(mx - 8, my - 22 * P.flex, 12, 5, -0.4, 0, TAU); ctx.fillStyle = rgba('#ffffff', 0.35); ctx.fill();
  }
  // gold armband near the elbow
  const bx = lerp(S[0], E[0], 0.78), by = lerp(S[1], E[1], 0.78), ang = Math.atan2(E[1] - S[1], E[0] - S[0]);
  ctx.save(); ctx.translate(bx, by); ctx.rotate(ang + Math.PI / 2);
  ctx.beginPath(); ctx.rect(-36, -9, 72, 18); ctx.fillStyle = vg(ctx, -9, 9, C.gold, C.goldD); ctx.fill(); ink(ctx, C.ink, 3);
  if (q > 0) for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 14, 0, 3.5, 0, TAU); ctx.fillStyle = '#fff2c2'; ctx.fill(); }
  ctx.restore();
  tube(ctx, E, W, 64, 52, C.skin, { light: 0.25, rim: rgba(C.rim, side > 0 ? 0.9 : 0.4), lw: 4.5 });
  // iron wrist cuff with spikes
  const cx = lerp(E[0], W[0], 0.82), cy = lerp(E[1], W[1], 0.82), ca = Math.atan2(W[1] - E[1], W[0] - E[0]);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ca + Math.PI / 2);
  ctx.beginPath(); ctx.rect(-31, -11, 62, 22); ctx.fillStyle = vg(ctx, -11, 11, C.ironL, C.ironD); ctx.fill(); ink(ctx, C.ink, 3);
  if (q > 0) for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(d * 31, -8); ctx.lineTo(d * 46, 0); ctx.lineTo(d * 31, 8); ctx.fillStyle = C.ironL; ctx.fill(); ink(ctx, C.ink, 2);
  }
  ctx.restore();
}

function drawFist(ctx, A, side, q, finger, t) {
  const { W, F } = A;
  const x = W[0] + F[0] * 18, y = W[1] + F[1] * 18;
  ctx.beginPath(); ctx.ellipse(x, y, 34, 30, Math.atan2(F[1], F[0]), 0, TAU);
  ctx.fillStyle = (() => { const g = ctx.createRadialGradient(x - 10, y - 12, 2, x, y, 36); g.addColorStop(0, C.skinL); g.addColorStop(1, C.skinD); return g; })();
  ctx.fill(); ink(ctx, C.ink, 4);
  // knuckles
  const nx = -F[1], ny = F[0];
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const kx = x + F[0] * 14 + nx * i * 15, ky = y + F[1] * 14 + ny * i * 15;
    ctx.moveTo(kx - F[0] * 12, ky - F[1] * 12); ctx.lineTo(kx + F[0] * 6, ky + F[1] * 6);
  }
  ink(ctx, rgba(C.ink, 0.6), 2.5);
  // thumb
  ctx.beginPath(); ctx.ellipse(x - nx * side * 26, y - ny * side * 26, 13, 10, Math.atan2(F[1], F[0]), 0, TAU);
  ctx.fillStyle = C.skin; ctx.fill(); ink(ctx, C.ink, 3);
  if (finger > 0.05) {
    // raised index finger (wagging) with a claw
    const wag = Math.sin(t * 9) * 0.35 * finger;
    const a = -Math.PI / 2 + wag, l = 44 * finger;
    const bx = x + nx * side * 6, by = y - 18;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a) * l, by + Math.sin(a) * l);
    ink(ctx, C.ink, 22); ink(ctx, C.skin, 15);
    const tx = bx + Math.cos(a) * l, ty = by + Math.sin(a) * l;
    ctx.beginPath(); ctx.arc(tx, ty, 6, 0, TAU); ctx.fillStyle = C.horn; ctx.fill(); ink(ctx, C.ink, 2);
  }
}

function drawClub(ctx, s, x, y, A, q, hpCrack, glowK, len = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(A); ctx.scale(len, 1);
  // pommel ring + handle wrapped in red cord
  ctx.beginPath(); ctx.arc(-46, 0, 11, 0, TAU); ink(ctx, C.ink, 9); ink(ctx, C.gold, 5);
  ctx.beginPath(); ctx.rect(-36, -10, 92, 20); ctx.fillStyle = vg(ctx, -10, 10, '#d8333b', '#5e0c12'); ctx.fill(); ink(ctx, C.ink, 3);
  if (q > 0) { ctx.beginPath(); for (let i = -30; i < 52; i += 10) { ctx.moveTo(i, -10); ctx.lineTo(i + 8, 10); } ink(ctx, rgba('#ffb0a0', 0.5), 2); }
  // tapered octagonal iron body
  const x0 = 56, x1 = 292, w0 = 28, w1 = 58;
  ctx.beginPath();
  ctx.moveTo(x0, -w0 / 2); ctx.lineTo(x1 - 8, -w1 / 2); ctx.quadraticCurveTo(x1 + 8, -w1 / 2, x1 + 8, 0);
  ctx.quadraticCurveTo(x1 + 8, w1 / 2, x1 - 8, w1 / 2); ctx.lineTo(x0, w0 / 2); ctx.closePath();
  const g = ctx.createLinearGradient(0, -w1 / 2, 0, w1 / 2);
  g.addColorStop(0, C.ironD); g.addColorStop(0.22, C.ironL); g.addColorStop(0.4, C.iron); g.addColorStop(0.75, C.ironD); g.addColorStop(1, '#0a0b0e');
  ctx.fillStyle = g; ctx.fill();
  if (glowK > 0.02) { ctx.fillStyle = rgba('#ff6a2a', 0.45 * glowK); ctx.fill(); }
  ink(ctx, C.ink, 4.5);
  // facet lines
  ctx.beginPath(); ctx.moveTo(x0, -w0 * 0.2); ctx.lineTo(x1, -w1 * 0.2); ctx.moveTo(x0, w0 * 0.22); ctx.lineTo(x1, w1 * 0.22);
  ink(ctx, rgba('#000000', 0.35), 2);
  // gold bands
  for (const bx of [x0 + 4, x1 - 22]) {
    const w = lerp(w0, w1, (bx - x0) / (x1 - x0)) + 6;
    ctx.beginPath(); ctx.rect(bx - 7, -w / 2, 14, w); ctx.fillStyle = vg(ctx, -w / 2, w / 2, C.gold, C.goldD); ctx.fill(); ink(ctx, C.ink, 2.5);
  }
  // studs (rows of iron spikes)
  const R = rng(31);
  for (let i = 0; i < 7; i++) {
    const sx = x0 + 34 + i * 30, w = lerp(w0, w1, (sx - x0) / (x1 - x0));
    for (const d of [-1, 0, 1]) {
      if (hpCrack > 1 && R() < 0.3) continue;
      const sy = d * w * 0.36 + (i % 2 ? 6 : -6) * (d === 0 ? 1 : 0);
      if (d !== 0) {
        // edge spikes poke out of the silhouette
        ctx.beginPath(); ctx.moveTo(sx - 6, d * w / 2 - d * 2); ctx.lineTo(sx, d * (w / 2 + 12)); ctx.lineTo(sx + 6, d * w / 2 - d * 2); ctx.closePath();
        ctx.fillStyle = d < 0 ? C.ironL : C.iron; ctx.fill(); ink(ctx, C.ink, 2);
      }
      if (q > 0) {
        ctx.beginPath(); ctx.arc(sx, sy * 0.6, 5, 0, TAU);
        ctx.fillStyle = C.ironL; ctx.fill(); ink(ctx, C.ink, 1.5);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 2.5, sy * 0.6 - 2.5, 2, 2);
      }
    }
  }
  // painted gold "9" (his favourite number) near the tip
  if (q > 0) { ctx.save(); ctx.translate(x1 - 52, 0); ctx.rotate(Math.PI / 2); ctx.beginPath(); pathDigit(ctx, 9, 0, 0, 26); ink(ctx, rgba(C.gold, 0.85), 3); ctx.restore(); }
  // cracks at low hp
  if (hpCrack > 0) {
    ctx.beginPath(); pathCrack(ctx, 77, x1 - 60, -w1 / 2 + 2, 1.4, w1 * 0.9, 1);
    if (hpCrack > 1) pathCrack(ctx, 78, x0 + 90, w0 / 2, -1.5, w0 * 1.1, 1);
    ink(ctx, '#0a0505', 3); ink(ctx, rgba('#ff8a3a', 0.8), 1.2);
  }
  ctx.restore();
}

function drawHairBack(ctx, s, P, q, t, wind) {
  // wild mane: flame-like clumps fanning out around the head, swaying, standing up when surprised
  const n = 12;
  const g = ctx.createRadialGradient(-30, -50, 10, 0, 0, 190);
  g.addColorStop(0, C.hairL); g.addColorStop(0.5, C.hair); g.addColorStop(1, C.hairD);
  const order = [0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6];
  for (const i of order) {
    const u = i / (n - 1), a = lerp(2.5, TAU + 0.64, u);
    const side = Math.abs(u - 0.5) * 2;
    const sway = Math.sin(t * 1.6 + i * 0.9) * 0.06 + wind * 0.07 * side * Math.sign(u - 0.5) * -1;
    const up = P.hairUp * (1 - side * 0.4);
    const rOut = (150 + side * 46 + (i % 2) * 22) * (1 + up * 0.18);
    const droop = side * side * 70 * (1 - up * 0.8);
    const ta = a + sway - up * 0.12 * Math.sign(u - 0.5) * side;
    const tx = Math.cos(ta) * rOut, ty = Math.sin(ta) * rOut + droop;
    const w = 0.34;
    const b1x = Math.cos(a - w) * 66, b1y = Math.sin(a - w) * 66, b2x = Math.cos(a + w) * 66, b2y = Math.sin(a + w) * 66;
    const curlA = ta + 0.35 * (u < 0.5 ? -1 : 1);
    const mr = rOut * 0.62;
    ctx.beginPath();
    ctx.moveTo(b1x, b1y);
    ctx.quadraticCurveTo(Math.cos(a - w * 0.9) * mr + Math.cos(curlA) * 10, Math.sin(a - w * 0.9) * mr + droop * 0.4, tx, ty);
    ctx.quadraticCurveTo(Math.cos(a + w * 0.7) * mr, Math.sin(a + w * 0.7) * mr + droop * 0.5, b2x, b2y);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 4);
    if (q > 0) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 80, Math.sin(a) * 80);
      ctx.quadraticCurveTo(Math.cos(a - 0.1) * mr, Math.sin(a - 0.1) * mr + droop * 0.4, lerp(Math.cos(a) * 80, tx, 0.85), lerp(Math.sin(a) * 80, ty, 0.85));
      ink(ctx, rgba(u > 0.6 ? C.rim : C.hairL, u > 0.6 ? 0.45 : 0.7), 2.2);
    }
  }
  ctx.beginPath(); ctx.arc(0, 0, 88, 0, TAU); ctx.fillStyle = C.hair; ctx.fill();
}

function drawHorn(ctx, side, s, P, q, broken) {
  const bx = side * 34, by = -54;
  const tipX = side * 64, tipY = -140 - P.hairUp * 4;
  const cx = side * 82, cy = -92;
  const len = broken ? 0.62 : 1;
  // build horn as tapered curve
  const N = 9, L = [], Rr = [];
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * len, iu = 1 - u;
    const x = iu * iu * bx + 2 * u * iu * cx + u * u * tipX, y = iu * iu * by + 2 * u * iu * cy + u * u * tipY;
    const dx = 2 * iu * (cx - bx) + 2 * u * (tipX - cx), dy = 2 * iu * (cy - by) + 2 * u * (tipY - cy);
    const l = Math.hypot(dx, dy), w = 17 * (1 - u * 0.95);
    L.push([x - dy / l * w, y + dx / l * w]); Rr.push([x + dy / l * w, y - dx / l * w]);
  }
  ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
  for (const p of L) ctx.lineTo(p[0], p[1]);
  if (broken) { const a = L[N], b = Rr[N]; ctx.lineTo(lerp(a[0], b[0], 0.3), lerp(a[1], b[1], 0.3) - 7); ctx.lineTo(lerp(a[0], b[0], 0.55), lerp(a[1], b[1], 0.55) + 4); ctx.lineTo(lerp(a[0], b[0], 0.8), lerp(a[1], b[1], 0.8) - 6); }
  for (let i = N; i >= 0; i--) ctx.lineTo(Rr[i][0], Rr[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(bx - side * 18, 0, bx + side * 18, 0);
  g.addColorStop(0, C.hornD); g.addColorStop(0.45, C.horn); g.addColorStop(1, shade(C.hornD, -0.1));
  ctx.fillStyle = g; ctx.fill();
  // darker tip
  ctx.save(); ctx.clip();
  ctx.fillStyle = vg(ctx, tipY, tipY + 50, rgba(C.hornTip, 0.9), rgba(C.hornTip, 0)); ctx.fillRect(side * 30, tipY - 10, side * 60, 70);
  ctx.restore();
  ink(ctx, C.ink, 3.5);
  // ring grooves
  if (q > 0) {
    ctx.beginPath();
    for (let i = 1; i < N * len - 1; i += 1.5) { const k = Math.floor(i); ctx.moveTo(L[k][0], L[k][1]); ctx.quadraticCurveTo((L[k][0] + Rr[k][0]) / 2, (L[k][1] + Rr[k][1]) / 2 + 4, Rr[k][0], Rr[k][1]); }
    ink(ctx, rgba(C.hornTip, 0.55), 1.8);
    ctx.beginPath(); ctx.moveTo(L[1][0] * 0.7 + Rr[1][0] * 0.3, L[1][1]); for (let i = 2; i < N * len; i++) ctx.lineTo(L[i][0] * 0.65 + Rr[i][0] * 0.35, L[i][1] * 0.65 + Rr[i][1] * 0.35);
    ink(ctx, rgba('#ffffff', 0.6), 2.5);
  }
  if (broken) {
    const k = N; const mx = (L[k][0] + Rr[k][0]) / 2, my = (L[k][1] + Rr[k][1]) / 2;
    ctx.beginPath(); ctx.ellipse(mx, my, 8, 4, 0, 0, TAU); ctx.fillStyle = '#fffbea'; ctx.fill();
  }
}

function drawFringe(ctx, t) {
  ctx.beginPath(); ctx.moveTo(-70, -50);
  const FR = [[-50, -40, -0.5], [-28, -50, -0.2], [-6, -46, 0.1], [16, -52, 0.25], [38, -44, 0.4], [58, -40, 0.6]];
  let px = -70;
  for (const [x, y, a] of FR) {
    const sw = Math.sin(t * 2.2 + x * 0.05) * 2;
    ctx.quadraticCurveTo((px + x) / 2, -70, x + sw + a * 6, y + 8);
    ctx.quadraticCurveTo(x + 6, -60, x + 12, -66);
    px = x + 12;
  }
  ctx.quadraticCurveTo(72, -60, 72, -50); ctx.quadraticCurveTo(40, -98, 0, -96); ctx.quadraticCurveTo(-40, -98, -70, -50); ctx.closePath();
  ctx.fillStyle = vg(ctx, -90, -40, C.hairL, C.hair); ctx.fill(); ink(ctx, C.ink, 3);
}

function drawHead(ctx, s, P, q, t, glowA) {
  const hit = s.action === 'hit' && s.actionT < 0.7;
  const defeated = s.action === 'defeat' && s.actionT > 0.35;
  // ears + gold hoops
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 64, -22); ctx.quadraticCurveTo(side * 112, -48, side * 108, -60); ctx.quadraticCurveTo(side * 96, -10, side * 66, 18); ctx.closePath();
    ctx.fillStyle = vg(ctx, -60, 18, C.skinL, C.skin); ctx.fill(); ink(ctx, C.ink, 3.5);
    ctx.beginPath(); ctx.moveTo(side * 72, -14); ctx.quadraticCurveTo(side * 94, -34, side * 98, -46); ink(ctx, rgba(C.skinD, 0.8), 2.5);
    ctx.beginPath(); ctx.arc(side * 82, 26 + Math.sin(t * 2 + side) * 2, 13, 0, TAU); ink(ctx, C.ink, 7); ink(ctx, C.gold, 4);
  }
  // face shape
  const fp = new Path2D();
  fp.moveTo(0, -66);
  fp.bezierCurveTo(52, -66, 76, -40, 76, -6);
  fp.bezierCurveTo(78, 34, 70, 62, 38, 76);
  fp.quadraticCurveTo(0, 90, -38, 76);
  fp.bezierCurveTo(-70, 62, -78, 34, -76, -6);
  fp.bezierCurveTo(-76, -40, -52, -66, 0, -66);
  fp.closePath();
  const g = ctx.createRadialGradient(-22, -26, 6, 0, 0, 90);
  g.addColorStop(0, C.skinL); g.addColorStop(0.55, C.skin); g.addColorStop(1, C.skinD);
  ctx.fillStyle = g; ctx.fill(fp);
  ctx.save(); ctx.clip(fp);
  ctx.fillStyle = lgradH(ctx, 50, 76, rgba(C.rim, 0), rgba(C.rim, 0.55)); ctx.fillRect(50, -70, 30, 150);
  // cheeks + jaw shadow
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 44, 24, 18, 11, 0, 0, TAU); ctx.fillStyle = rgba('#ff9a8a', 0.35); ctx.fill(); }
  ctx.fillStyle = vg(ctx, 40, 80, rgba(C.skinD, 0), rgba(C.skinD, 0.5)); ctx.fillRect(-80, 40, 160, 40);
  if (hit) { ctx.fillStyle = rgba('#ffffff', 0.35 * (1 - s.actionT)); ctx.fillRect(-80, -70, 160, 160); }
  ctx.restore();
  ctx.lineWidth = 4.5; ctx.strokeStyle = C.ink; ctx.stroke(fp);
  drawFringe(ctx, t);
  drawHorn(ctx, -1, s, P, q, s.hp < 0.5);
  drawHorn(ctx, 1, s, P, q, false);
  if (s.hp < 0.2 && q > 0) { ctx.beginPath(); pathCrack(ctx, 55, 52, -100, 1.9, 40, 1); ink(ctx, rgba(C.ink, 0.8), 2); }
  // forehead wrinkles
  if (q > 0) {
    ctx.beginPath();
    for (let i = 0; i < 2; i++) { const y = -48 + i * 8 - P.brow * 4; ctx.moveTo(-20, y); ctx.quadraticCurveTo(0, y - 4 - P.brow * 2, 20, y); }
    ink(ctx, rgba(C.skinD, 0.5), 2);
  }
  // eyes
  const eyeY = -14, eyeX = 30;
  const look = { x: s.look.x, y: clamp(s.look.y + P.lookY, -1, 1) };
  if (glowA > 0.05 && q > 0 && !defeated) for (const side of [-1, 1]) glow(ctx, side * eyeX, eyeY, 44, mix(C.eye, '#ff4020', P.heat * 0.6), 0.45 * glowA);
  for (const side of [-1, 1]) {
    const ex = side * eyeX;
    if (defeated) { eyeShape(ctx, ex, eyeY, 15, 'swirl', C.ink, t * side); continue; }
    if (hit) { eyeShape(ctx, ex, eyeY + 2, 15, 'x', C.ink); continue; }
    if (P.squint > 0.8) { eyeShape(ctx, ex, eyeY + 4, 16, 'happy', C.ink); continue; }
    bossEye(ctx, ex, eyeY, {
      rx: 19 * (0.9 + P.eyeS * 0.1), ry: 14 * P.eyeS, iris: mix(C.eye, '#ff5a20', P.heat * 0.5), pupil: 0.32 + (P.eyeS - 1) * 0.1,
      look, lid: Math.max(s.blink, P.lid), squint: P.squint, angle: side * P.bTilt * 0.35, skin: C.skin, ink: C.ink,
      sclera: mix('#fff4c8', '#ffe066', 0.4 * glowA),
    });
  }
  // bushy eyebrows
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 32, -38 - P.brow * 9);
    ctx.rotate(side * P.bTilt * 0.6);
    ctx.beginPath();
    ctx.moveTo(-side * 28, 8);
    for (let i = 0; i <= 6; i++) {
      const u = i / 6, x = lerp(-side * 28, side * 30, u);
      ctx.lineTo(x, -6 - Math.sin(u * Math.PI) * 6 - (i % 2 ? 0 : 7));
    }
    ctx.lineTo(side * 30, 4); ctx.quadraticCurveTo(0, 2, -side * 28, 8); ctx.closePath();
    ctx.fillStyle = C.hair; ctx.fill(); ink(ctx, C.ink, 2.5);
    ctx.restore();
  }
  // nose
  ctx.beginPath(); ctx.moveTo(-8, -6); ctx.quadraticCurveTo(-24, 14, -18, 20); ctx.quadraticCurveTo(0, 30, 18, 20); ctx.quadraticCurveTo(24, 14, 8, -6);
  ctx.fillStyle = vg(ctx, -6, 26, C.skinL, C.skin); ctx.fill(); ink(ctx, C.ink, 3);
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 9, 19, 5, 3.5, side * 0.4, 0, TAU); ctx.fillStyle = C.skinD; ctx.fill(); }
  ctx.beginPath(); ctx.ellipse(-6, 6, 4, 6, -0.3, 0, TAU); ctx.fillStyle = rgba('#ffffff', 0.4); ctx.fill();
  // mouth with tusks
  drawMouth(ctx, s, P, q, hit);
  // damage on the face
  if (s.hp < 0.75) {
    ctx.save(); ctx.translate(-48, 32); ctx.rotate(-0.5);
    ctx.fillStyle = '#f4e2bd';
    ctx.fillRect(-16, -5, 32, 10); ctx.fillRect(-5, -16, 10, 32);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.strokeRect(-16, -5, 32, 10); ctx.strokeRect(-5, -16, 10, 32);
    ctx.restore();
  }
  if (s.hp < 0.45) {
    const bg = ctx.createRadialGradient(46, -12, 2, 46, -12, 26);
    bg.addColorStop(0, 'rgba(80,20,90,0.5)'); bg.addColorStop(1, 'rgba(80,20,90,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(46, -12, 26, 0, TAU); ctx.fill();
  }
  // tears
  if (P.tears > 0.05) {
    for (const side of [-1, 1]) {
      const life = (t * 0.9 + (side > 0 ? 0.5 : 0)) % 1;
      drop(ctx, side * 38, eyeY + 18 + life * 50, 6 * Math.min(1, P.tears), 1 - life);
      if (P.tears > 1.2) { ctx.beginPath(); ctx.moveTo(side * 36, eyeY + 12); ctx.quadraticCurveTo(side * 44, 30, side * 40, 64); ink(ctx, rgba('#9fd8ff', 0.7), 5); }
    }
  }
  // sweat at low hp
  if (s.hp < 0.35 && !defeated) drop(ctx, 64, -40 + ((t * 0.7) % 1) * 30, 6, 1 - ((t * 0.7) % 1));
}

function drawMouth(ctx, s, P, q, hit) {
  const open = clamp(Math.max(P.open, s.talk * 0.75, hit ? 0.3 : 0));
  const w = 44 * P.mw, my = 42, c = hit ? -0.4 : P.curve, sk = P.skew;
  const ly = my - c * 10 + sk * 5, ry = my - c * 10 - sk * 9;
  const topC = my + c * 8 - open * 6;
  const botC = my + c * 12 + 3 + open * 46;
  const qy = (u, a, m, b) => (1 - u) * (1 - u) * a + 2 * u * (1 - u) * m + u * u * b;
  const mp = new Path2D();
  mp.moveTo(-w, ly); mp.quadraticCurveTo(0, topC, w, ry); mp.quadraticCurveTo(0, botC, -w, ly); mp.closePath();
  ctx.fillStyle = '#3a0a10'; ctx.fill(mp);
  ctx.save(); ctx.clip(mp);
  if (open > 0.1) {
    ctx.beginPath(); ctx.ellipse(0, botC - 4, w * 0.6, 14 + open * 8, 0, 0, TAU); ctx.fillStyle = '#e0606a'; ctx.fill();
    // upper teeth
    ctx.fillStyle = '#fff8e8'; ctx.beginPath();
    for (let i = -3; i <= 3; i++) { const x = i * w * 0.26, y = qy((x / w + 1) / 2, ly, topC, ry) / 1; ctx.rect(x - w * 0.12, y - 6, w * 0.24, 12); }
    ctx.fill();
  }
  if (P.grit > 0.3) {
    // clenched teeth grid
    ctx.fillStyle = '#fff8e8'; ctx.fillRect(-w, my - 30, w * 2, 80);
    ctx.beginPath(); for (let i = -3; i <= 3; i++) { ctx.moveTo(i * w * 0.26, my - 30); ctx.lineTo(i * w * 0.26, my + 60); }
    ctx.moveTo(-w, (topC + botC) / 2 * 0.5 + my * 0.5); ctx.lineTo(w, (topC + botC) / 2 * 0.5 + my * 0.5);
    ink(ctx, rgba(C.ink, 0.6), 2);
  }
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(mp);
  // lower tusks poking up from the jaw
  for (const side of [-1, 1]) {
    const u = (side * 0.55 + 1) / 2, x = side * w * 0.55, y = qy(u, ly, botC, ry);
    const h = 30 + open * 4, tw = 10;
    ctx.beginPath(); ctx.moveTo(x - tw, y + 2); ctx.quadraticCurveTo(x - tw * 0.6 + side * 2, y - h * 0.6, x + side * 4, y - h);
    ctx.quadraticCurveTo(x + tw * 0.8, y - h * 0.4, x + tw, y + 2); ctx.closePath();
    ctx.fillStyle = vg(ctx, y - h, y, '#ffffff', C.horn); ctx.fill(); ink(ctx, C.ink, 2.8);
  }
}

// --------------------------------------------------------------------------- effects

function drawSteam(ctx, t, k, q) {
  if (k <= 0.05 || q === 0) return;
  for (let i = 0; i < 4; i++) {
    const life = (t * 0.8 + i / 4) % 1, side = i % 2 ? 1 : -1;
    puff(ctx, side * (96 + life * 40), -30 - life * 110, 16 + life * 30, '#fff0ea', 0.8 * k * (1 - life));
  }
}

function drawThinkDigits(ctx, t, k) {
  if (k <= 0.05) return;
  for (let i = 0; i < 3; i++) {
    const a = t * 1.2 + i * TAU / 3;
    glowDigit(ctx, [3, 6, 9][i], Math.cos(a) * 70, -150 + Math.sin(a) * 18, 26, C.gold, k * (0.6 + 0.4 * Math.sin(a)));
  }
}

// --------------------------------------------------------------------------- main

function draw(ctx, s) {
  const t = s.t, q = s.quality;
  const P = blendPose(s, POSES);
  const hit = hitFx(s, 1.2);
  const tAtk = actT(s, 'attack'), tBow = actT(s, 'bow'), tCheer = actT(s, 'cheer'), tPlace = actT(s, 'place');
  const tEnter = actT(s, 'enter'), tDef = actT(s, 'defeat');
  const defK = tDef >= 0 ? easeInOut(win(tDef, 0, 0.7)) : 0;
  const glowA = (0.6 + 0.4 * P.glow) * flicker(s, 3) * (1 - defK);

  // ---- body-level offsets
  let crouch = P.crouch + Math.sin(t * 1.7) * 2 * P.bounce, lean = P.lean, jump = 0, dropY = 0, squash = 0;
  if (P.bounce > 0) jump += Math.abs(Math.sin(t * 5)) * 10 * P.bounce;
  let shL = P.shL, elL = P.elL, shR = P.shR, elR = P.elR, clubA = P.club, finger = P.finger;
  const breathe = s.breath * 3.5;
  let atkGlow = 0, slamK = -1, impactX = 240;
  if (tAtk >= 0) {
    const a = tAtk;
    shR = keys(a, [[0, shR], [0.3, 2.85], [0.42, 2.95], [0.52, 0.3], [0.85, 0.3], [1, P.shR]]);
    elR = keys(a, [[0, elR], [0.3, 1.1], [0.42, 1.2], [0.52, 0.95], [0.85, 0.95], [1, P.elR]]);
    clubA = keys(a, [[0, clubA], [0.3, -2.5], [0.42, -2.7], [0.52, 1.6], [0.85, 1.6], [1, P.club]]);
    shL = keys(a, [[0, shL], [0.3, 2.6], [0.42, 2.7], [0.52, 0.35], [0.85, 0.35], [1, P.shL]]);
    elL = keys(a, [[0, elL], [0.3, 0.6], [0.52, 1.35], [0.85, 1.35], [1, P.elL]]);
    const roar = bump(win(a, 0.25, 0.95));
    P.open = Math.max(P.open, roar); P.brow = lerp(P.brow, -0.7, roar); P.bTilt = lerp(P.bTilt, 0.6, roar);
    P.heat = Math.max(P.heat, roar); P.curve = lerp(P.curve, -0.3, roar); P.mw = lerp(P.mw, 1.2, roar); P.squint = 0; P.skew = 0;
    lean += keys(a, [[0, 0], [0.3, 0.1], [0.42, 0.12], [0.52, -0.12], [0.85, -0.1], [1, 0]]);
    crouch += keys(a, [[0, 0], [0.3, -14], [0.42, -18], [0.52, 46], [0.85, 40], [1, 0]]);
    atkGlow = bump(win(a, 0.1, 0.6));
    slamK = a >= 0.5 ? win(a, 0.5, 1) : -1;
  }
  if (tCheer >= 0) {
    const k = bump(tCheer);
    jump += Math.sin(win(tCheer, 0.15, 0.85) * Math.PI) * 90;
    crouch += (tCheer < 0.15 ? bump(tCheer / 0.3) * 30 : 0) + (tCheer > 0.85 ? bump((tCheer - 0.85) / 0.3) * 30 : 0);
    shL = lerp(shL, 2.7, k); elL = lerp(elL, 0.3, k); shR = lerp(shR, 2.8, k); elR = lerp(elR, 0.2, k); clubA = lerp(clubA, -1.65, k);
  }
  let bowK = 0;
  if (tBow >= 0) {
    bowK = bump(win(tBow, 0, 1)) * (tBow < 0.5 ? 1 : 1);
    bowK = tBow < 0.35 ? easeInOut(tBow / 0.35) : tBow > 0.7 ? 1 - easeInOut((tBow - 0.7) / 0.3) : 1;
    shL = lerp(shL, 0.1, bowK); elL = lerp(elL, 0.4, bowK); shR = lerp(shR, 0.15, bowK); elR = lerp(elR, 0.3, bowK); clubA = lerp(clubA, 0.75, bowK);
    crouch += bowK * 16;
  }
  let nod = 0;
  if (tPlace >= 0) {
    const k = bump(tPlace);
    shL = lerp(shL, 1.2, k); elL = lerp(elL, 1.9, k); finger = Math.max(finger, k);
    nod = bump(win(tPlace, 0.2, 0.8)) * 10;
  }
  if (tEnter >= 0) {
    const fall = win(tEnter, 0, 0.45);
    dropY = -900 * (1 - easeIn(fall));
    const land = win(tEnter, 0.45, 1);
    if (tEnter >= 0.45) { squash = bump(win(land, 0, 0.5)) * 50; crouch += squash; }
    if (tEnter < 0.45) { shL = 2.2; elL = 0.4; shR = 2.4; elR = 0.4; clubA = -1.9; }
    else { const k = easeOut(win(land, 0, 0.7)); shL = lerp(1.6, shL, k); elL = lerp(0.5, elL, k); shR = lerp(1.8, shR, k); elR = lerp(0.6, elR, k); clubA = lerp(-0.4, clubA, k); }
  }
  if (defK > 0) {
    P.open = lerp(P.open, 0.45, defK); P.curve = lerp(P.curve, -0.7, defK); P.heat = 0; P.tears = 0; P.squint = 0;
    crouch = lerp(crouch, 120, defK);
    lean = lerp(lean, 0.22, defK);
    shL = lerp(shL, 0.7, defK); elL = lerp(elL, 0.1, defK); shR = lerp(shR, 0.6, defK); elR = lerp(elR, 0.1, defK);
  }

  ctx.save();
  // contact shadow (stays on the floor)
  const shadowK = tEnter >= 0 ? clamp(1 - Math.abs(dropY) / 900) : 1;
  contactShadow(ctx, 0, 0, 230 * (0.4 + shadowK * 0.6), 30, 0.42 * shadowK);
  // dropped club on the floor (defeat)
  const clubDropped = defK > 0.25;
  if (clubDropped) {
    const k = easeOutBack(win(tDef, 0.25, 0.65));
    drawClub(ctx, s, 150, -26 - (1 - k) * 160, lerp(-1.2, 0.08, k), q, s.hp < 0.5 ? 2 : 1, 0);
  }

  ctx.translate(hit.dx, hit.dy + dropY - jump);
  ctx.rotate(hit.rot);

  const footY = 0, hipY = HIP_Y + crouch;
  const spread = defK * 60 + squash * 0.6;
  // ---- legs
  for (const side of [-1, 1]) drawLeg(ctx, side, [side * 58, hipY + 10], [side * (98 + spread), footY + (tEnter >= 0 && tEnter < 0.45 ? -20 : 0)], q);

  // ---- upper body
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(lean);
  if (bowK > 0) ctx.scale(1, 1 - bowK * 0.1);
  const br = breathe;
  const wind = Math.sin(t * 0.9) * 0.5 + (tAtk >= 0 ? bump(win(tAtk, 0.45, 0.8)) * 2 : 0) + (tEnter >= 0 && tEnter < 0.5 ? -2 : 0);
  // head position
  const hx = Math.sin(t * 0.8) * 2 + (s.look.x * 6), hy = -282 - br + P.hDY + nod + bowK * 70 + defK * 40;
  const hTilt = P.hTilt + bowK * 0.05 + defK * 0.35 + Math.sin(t * 0.7) * 0.02;
  // hair mane behind everything above the hips
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hTilt); ctx.scale(HS, HS); drawHairBack(ctx, s, P, q, t, wind); ctx.restore();

  // arms behind? (no: arms in front, but compute first)
  const SL = [-126, -206 - br], SR = [126, -206 - br];
  const AL = arm(SL, -1, shL + Math.sin(t * 1.3) * 0.03, elL, UARM, FARM);
  const AR = arm(SR, 1, shR + Math.sin(t * 1.3 + 1) * 0.03, elR, UARM, FARM);

  drawTorso(ctx, s, P, q, br);
  // deltoids
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 122, -200 - br, 48, 42, side * 0.3, 0, TAU);
    ctx.fillStyle = (() => { const g = ctx.createRadialGradient(side * 112, -220 - br, 4, side * 122, -200 - br, 52); g.addColorStop(0, C.skinL); g.addColorStop(1, C.skinD); return g; })();
    ctx.fill(); ink(ctx, C.ink, 4.5);
    if (q > 0) { ctx.beginPath(); ctx.ellipse(side * 112, -222 - br, 16, 7, -0.3, 0, TAU); ctx.fillStyle = rgba('#ffffff', 0.25); ctx.fill(); }
  }
  ctx.save(); ctx.translate(0, -hipY); ctx.restore();
  ctx.save(); ctx.translate(0, 0);
  // loincloth is in the hip frame, but counter the lean a little so it hangs
  ctx.rotate(-lean * 0.6);
  drawLoincloth(ctx, s, q, t, 1 + Math.abs(wind) * 0.4);
  ctx.restore();
  drawBeads(ctx, s, q, br);

  // neck
  ctx.beginPath(); ctx.moveTo(-46, -226 - br); ctx.quadraticCurveTo(hx - 40, hy + 40, hx - 30, hy + 60); ctx.lineTo(hx + 30, hy + 60); ctx.quadraticCurveTo(hx + 40, hy + 40, 46, -226 - br); ctx.closePath();
  ctx.fillStyle = C.skinD; ctx.fill();

  // free (left) arm
  drawArm(ctx, AL, -1, { flex: P.flex }, q, s.hp);
  // head
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hTilt); ctx.scale(HS, HS);
  ctx.translate(0, bowK * 10);
  drawHead(ctx, s, P, q, t, glowA);
  if (s.hp < 0.3) {
    // bandage around the head
    ctx.beginPath(); ctx.moveTo(-72, -46); ctx.quadraticCurveTo(0, -60, 72, -46);
    ink(ctx, C.ink, 18); ink(ctx, '#f3ead6', 13);
    ctx.beginPath(); ctx.moveTo(66, -48); ctx.quadraticCurveTo(90, -60 + Math.sin(t * 3) * 4, 104, -40); ctx.moveTo(66, -46); ctx.quadraticCurveTo(92, -40, 98, -22 + Math.sin(t * 3 + 1) * 4);
    ink(ctx, C.ink, 12); ink(ctx, '#f3ead6', 7);
  }
  angerMark(ctx, 64, -60, 28, P.heat * (0.7 + 0.3 * Math.sin(t * 8)));
  drawSteam(ctx, t, P.heat, q);
  ctx.restore();

  // club arm + club
  drawArm(ctx, AR, 1, { flex: P.flex * 0.4 }, q, s.hp);
  const gx = AR.W[0] + AR.F[0] * 18, gy = AR.W[1] + AR.F[1] * 18;
  // foreshorten the club when it points down so the tip never sinks below the floor
  const sinA = Math.sin(clubA + lean), fistY = hipY + gy - jump + dropY;
  const clubLen = sinA > 0.05 ? clamp((-fistY - 6) / (sinA * 300), 0.35, 1) : 1;
  if (!clubDropped) {
    // swoosh arc while slamming
    if (tAtk >= 0.4 && tAtk < 0.62) {
      const k = win(tAtk, 0.4, 0.62);
      ctx.save(); ctx.globalAlpha *= bump(k);
      ctx.beginPath(); ctx.arc(60, -260, 300, -1.9 + k * 1.4, -1.9 + k * 3.4);
      ink(ctx, rgba('#ffd9a0', 0.5), 40); ink(ctx, rgba('#ffffff', 0.8), 10);
      ctx.restore();
    }
    drawClub(ctx, s, gx, gy, clubA, q, s.hp < 0.5 ? (s.hp < 0.25 ? 2 : 1) : 0, atkGlow, clubLen);
  }
  {
    // world position of the club tip (for the impact effects)
    const lx = gx + Math.cos(clubA) * 290 * clubLen, ly = gy + Math.sin(clubA) * 290 * clubLen;
    impactX = lx * Math.cos(lean) - ly * Math.sin(lean);
  }
  drawFist(ctx, AR, 1, q, 0, t);
  drawFist(ctx, AL, -1, q, finger, t);
  if (tPlace >= 0) {
    const k = bump(win(tPlace, 0.25, 0.95));
    const fx = AL.W[0] + AL.F[0] * 18, fy = AL.W[1] - 70;
    glow(ctx, fx, fy, 60 * k + 1, C.gold, 0.8 * k);
    glowDigit(ctx, 1 + (Math.floor(t * 0.37) % 9), fx, fy - 20 * k, 34, C.gold, k);
  }
  drawThinkDigits(ctx, t, s.mood === 'think' ? P.k : (s.prevMood === 'think' ? 1 - P.k : 0));
  // attack: wind-up glow around the club tip
  if (tAtk >= 0 && tAtk < 0.52) {
    const k = win(tAtk, 0.15, 0.45);
    const tx = gx + Math.cos(clubA) * 270, ty = gy + Math.sin(clubA) * 270;
    glow(ctx, tx, ty, 90 * k + 10, '#ff8a2a', 0.8 * k);
    for (let i = 0; i < 5; i++) { const a = t * 5 + i * 1.26; twinkle(ctx, tx + Math.cos(a) * 60 * (1 - k), ty + Math.sin(a) * 60 * (1 - k), 9 * k, '#fff2c0', k); }
  }
  if (defK > 0.55) dizzy(ctx, hx, hy - 110, 80, t, win(defK, 0.55, 1));
  ctx.restore(); // upper body

  // hit flash + sparks
  if (hit.flash > 0) {
    impactFlash(ctx, 30, -360, 200, hit.flash, '#ffb347', 12, 7);
    sparks(ctx, 90, 30, -360, 10, hit.t, 360, '#ffe08a', 500, 4);
  }
  ctx.restore();

  // ---- world-space effects (not shaken)
  if (slamK >= 0) {
    const ix = impactX, iy = -4;
    impactFlash(ctx, ix, iy - 30, 300, 1 - win(slamK, 0, 0.3), '#ff8a2a', 14, 4);
    shockRing(ctx, ix * 0.5, iy, 700, win(slamK, 0, 0.8), '#ffcf8a', 16);
    shockRing(ctx, ix * 0.5, iy, 460, win(slamK, 0.08, 0.9), '#ffffff', 7);
    sparks(ctx, 33, ix, iy - 10, q > 0 ? 22 : 8, win(slamK, 0, 0.8), 620, '#ffd36a', 700, 5);
    // ground cracks
    ctx.save(); ctx.translate(ix, iy); ctx.scale(1, 0.25);
    ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; pathCrack(ctx, 60 + i, 0, 0, a, 80 + win(slamK, 0, 0.3) * 200, 1); }
    ctx.restore();
    ctx.save(); ctx.globalAlpha *= 1 - win(slamK, 0.6, 1); ink(ctx, '#140a06', 6); ink(ctx, '#ff9a3a', 2.4); ctx.restore();
    // digits knocked loose by the impact
    if (q > 0) for (let i = 0; i < 6; i++) {
      const R = rng(140 + i), kk = win(slamK, 0, 0.9);
      const vx = (R() - 0.3) * 520, vy = -420 - R() * 300;
      glowDigit(ctx, 1 + i + (i > 2 ? 2 : 0), ix + vx * kk, iy - 40 + vy * kk + 600 * kk * kk, 30, C.gold, 1 - kk);
    }
    for (let i = 0; i < (q > 0 ? 6 : 3); i++) puff(ctx, ix + (i - 2.5) * 70 * (1 + slamK), iy - 20 - slamK * 50, 40 + slamK * 60, '#6a5a58', 0.5 * (1 - slamK));
  }
  if (tEnter >= 0.45) {
    const k = win(tEnter, 0.45, 1);
    shockRing(ctx, 0, -2, 620, k, '#ffd8a8', 14);
    for (let i = 0; i < (q > 0 ? 8 : 4); i++) puff(ctx, (i - 3.5) * 60 * (1 + k), -20 - k * 60, 40 + k * 50, '#6e625e', 0.55 * (1 - k));
  }
  if (defK > 0) for (let i = 0; i < (q > 0 ? 6 : 3); i++) { const k = win(tDef, 0.3 + i * 0.03, 0.9); puff(ctx, (i - 2.5) * 70, -20 - k * 80, 40 + k * 50, '#7a6e6a', 0.5 * bump(k)); }
}

export default {
  id: 'oni',
  name: L('Akaoni', 'Akaoni'),
  title: L('Red Ogre of the Moonlit Castle', 'Den röda trollet i månskensborgen'),
  bio: L(
    'Akaoni has guarded the castle gate for three hundred years and claims he solved his first Sudoku with his club. He polishes his horns every night, counts his prayer beads twice, and is quite sure no one in Japan is better with numbers.',
    'Akaoni har vaktat borgporten i trehundra år och påstår att han löste sin första sudoku med klubban. Han putsar hornen varje kväll, räknar radbandets pärlor två gånger och är helt säker på att ingen i Japan är bättre på siffror.',
  ),
  lines: {
    greet: {
      en: ['GRAAH! Welcome to my castle, tiny number-pusher!', 'Behold! The most dazzling mathematician in all of Japan!', 'My club has nine spikes per row. Coincidence? NO.', 'You dare challenge Akaoni at Sudoku? Splendid!', 'I solve puzzles before breakfast. And breakfast is huge.'],
      sv: ['GRAAH! Välkommen till min borg, lilla sifferflyttare!', 'Skåda! Japans mest bländande matematiker!', 'Min klubba har nio piggar per rad. En slump? NEJ.', 'Vågar du utmana Akaoni i sudoku? Utmärkt!', 'Jag löser pussel före frukost. Och frukosten är enorm.'],
    },
    cheer: {
      en: ['Hmph. Lucky row.', 'Not bad… for someone without horns.', 'I would have done that faster. Probably.', 'A full box?! Who taught you that? Me, obviously.'],
      sv: ['Hmpf. Turrad.', 'Inte illa… för någon utan horn.', 'Det hade jag gjort snabbare. Antagligen.', 'En hel ruta?! Vem lärde dig det? Jag, förstås.'],
    },
    worried: {
      en: ['HA! A mistake! I saw it! Everyone saw it!', 'Wrong number! Even my club can count better.', 'Ohoho, the great puzzler stumbles!', 'That digit does not belong there. Trust me, I am a genius.'],
      sv: ['HA! Ett fel! Jag såg det! Alla såg det!', 'Fel siffra! Till och med min klubba räknar bättre.', 'Ohoho, den store pusslaren snubblar!', 'Den siffran hör inte hemma där. Lita på mig, jag är ett geni.'],
    },
    hint: {
      en: ['Fine! Look at the row with the most numbers. Even ogres know that.', 'A hint? From ME? …Check the box in the corner. Quietly.', 'Each digit once per row, column and box. Write it on your horns.', 'Only one number fits there. I could tell you which… but I won\u2019t.'],
      sv: ['Okej då! Titta på raden med flest siffror. Det vet till och med troll.', 'Ett tips? Från MIG? …Kolla rutan i hörnet. Tyst.', 'Varje siffra en gång per rad, kolumn och ruta. Skriv det på hornen.', 'Bara en siffra passar där. Jag kunde säga vilken… men det gör jag inte.'],
    },
    taunt: {
      en: ['Faster, faster! My club is getting bored!', 'I have filled three boxes while you blinked!', 'Ninety-nine! A hundred! Oh, I was counting my victories.', 'Is that a pencil or a toothpick? GRAAH-HA-HA!', 'Behold my glorious numbers! Admire them!'],
      sv: ['Fortare, fortare! Min klubba börjar bli uttråkad!', 'Jag har fyllt tre rutor medan du blinkade!', 'Nittionio! Hundra! Åh, jag räknade bara mina segrar.', 'Är det där en penna eller en tandpetare? GRAAH-HA-HA!', 'Skåda mina härliga siffror! Beundra dem!'],
    },
    lose: {
      en: ['Impossible! My beautiful horns… my perfect math…', 'You… you counted better than me? I need to lie down.', 'Fine. FINE. You may pass. But I was holding back!', 'Ow, my pride! It hurts more than my horn!', 'Next time I bring a bigger club. And an eraser.'],
      sv: ['Omöjligt! Mina vackra horn… min perfekta matte…', 'Du… du räknade bättre än jag? Jag måste lägga mig ner.', 'Okej. OKEJ. Du får passera. Men jag höll igen!', 'Aj, min stolthet! Den gör ondare än hornet!', 'Nästa gång tar jag med en större klubba. Och ett suddgummi.'],
    },
    win: {
      en: ['GRAAH-HA-HA! Nobody out-numbers Akaoni!', 'Victory! Someone polish my horns!', 'Too slow! Come back when you can count to nine!', 'The castle stays mine! Go practise, little one!'],
      sv: ['GRAAH-HA-HA! Ingen slår Akaoni med siffror!', 'Seger! Någon putsa mina horn!', 'För långsamt! Kom tillbaka när du kan räkna till nio!', 'Borgen förblir min! Gå och öva, lilla du!'],
    },
  },
  color: '#d4332b',
  boss: true,
  scene: 'castle',
  height: 680,
  width: 560,
  head: { x: 0, y: -510, r: 96 },
  draw,
};
