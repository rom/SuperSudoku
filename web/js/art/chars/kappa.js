// The Grand Kappa — boss of level 20 (beach in a storm).
// An old, wise and cunning river imp: water-filled dish on his head (the water sloshes,
// spills when he is hit and runs low with his health), a great scute-patterned turtle shell,
// a yellow beak, long white eyebrows and beard, webbed hands and feet, a straw mino cape
// and a driftwood staff crowned with a prize cucumber.
import {
  TAU, clamp, lerp, easeOut, easeIn, easeInOut, easeOutBack, bump, rng, mix, shade, rgba,
  contactShadow, glow,
} from '../kit.js';
import {
  L, blendPose, actT, win, keys, hitFx, ink, pathCrack, impactFlash, puff, twinkle, shockRing, flicker,
  arm, ik, tube, glowDigit, angerMark, drop, dizzy, eyeShape, bossEye, sparks,
} from './_kitBoss.js';

const C = {
  skin: '#4f9b6e', skinL: '#9ad69a', skinD: '#1f5440', dry: '#9a9a5a', ink: '#0f1f1a',
  belly: '#f1e2a6', bellyD: '#b8a15a', shell: '#5d5a2c', shellL: '#a39a4a', shellD: '#2a2812', rimS: '#d8c676',
  beak: '#f2b83a', beakD: '#a8661a', hair: '#24352e', hairL: '#4f6a5c', white: '#f4f2ea', whiteD: '#a9b0b4',
  dish: '#efe6d0', dishD: '#9c8e72', water: '#4fb8e8', waterL: '#c8f2ff', waterD: '#1d6aa8',
  straw: '#c9a24e', strawL: '#f1d68a', strawD: '#6e5220', wood: '#8a6a44', woodD: '#3e2a16', woodL: '#c9a77a',
  cuc: '#3f8f2a', cucL: '#9fd86a', cucD: '#1c4a14', eye: '#e9c13a', rim: '#bfe6ff', rope: '#e2cf9a',
};

const POSES = {
  idle: { lean: 0, crouch: 0, shL: 0.5, elL: 1.4, shR: 0.6, elR: 0.75, staff: -1.62, hDY: 0, hTilt: 0.04,
    brow: 0, bTilt: -0.05, lid: 0.42, squint: 0.1, eyeS: 1, curve: 0.35, open: 0, skew: 0.5, tears: 0,
    heat: 0, glow: 1, lookY: 0, stroke: 1, bounce: 0, palm: 0 },
  think: { shL: 0.2, elL: 2.5, hTilt: -0.1, brow: 0.4, bTilt: -0.1, lid: 0.55, curve: 0, skew: 0.8, lookY: -0.7, stroke: 2 },
  happy: { shL: 1.3, elL: 0.9, shR: 0.4, elR: 1.0, brow: 0.6, lid: 0, squint: 0.9, curve: 1, open: 0.55, skew: 0,
    hTilt: 0.08, bounce: 1, palm: 1, glow: 1.2 },
  sad: { crouch: 16, lean: 0.03, shL: 0.1, elL: 0.3, shR: 0.25, elR: 0.9, staff: -1.4, hDY: 18, hTilt: -0.12,
    brow: 0.4, bTilt: -0.5, lid: 0.55, squint: 0, curve: -0.8, skew: 0, tears: 1, glow: 0.6, lookY: 0.6 },
  angry: { crouch: 14, lean: -0.05, shL: 0.9, elL: 1.6, shR: 0.75, elR: 0.9, staff: -1.45, brow: -0.6, bTilt: 0.55,
    lid: 0.2, squint: 0, curve: -0.6, open: 0.5, skew: 0, heat: 1, glow: 1.4 },
  taunt: { lean: 0.05, shL: 1.0, elL: 2.2, hTilt: 0.14, brow: 0.5, bTilt: 0.35, lid: 0.55, squint: 0.25,
    curve: 0.8, skew: 1, palm: 1, glow: 1.15 },
  surprised: { crouch: -6, shL: 1.4, elL: 0.5, shR: 0.7, elR: 1.0, staff: -1.3, hDY: -12, brow: 1, bTilt: -0.1,
    lid: 0, squint: 0, eyeS: 1.35, curve: 0, open: 0.9, skew: 0, glow: 1.4, palm: 1 },
  win: { crouch: -4, shL: 2.5, elL: 0.4, shR: 2.4, elR: 0.6, staff: -1.2, brow: 0.8, lid: 0, squint: 1, curve: 1,
    open: 1, skew: 0, bounce: 1.3, glow: 1.5, palm: 1 },
  lose: { crouch: 30, lean: 0.06, shL: 0.05, elL: 0.1, shR: 0.15, elR: 0.6, staff: -1.25, hDY: 24, hTilt: 0.14,
    brow: 0.5, bTilt: -0.55, lid: 0.6, squint: 0, curve: -1, open: 0.5, skew: 0, tears: 1.6, glow: 0.35, lookY: 0.8 },
};

const HIP_Y = -142, THIGH = 74, SHIN = 70, UARM = 84, FARM = 78, HS = 1.18;

function vg(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function hg(ctx, x0, x1, a, b) { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

// --------------------------------------------------------------------------- parts

function drawLeg(ctx, side, H, F0, skin, q) {
  const F = [F0[0], F0[1] - 26];
  const K = ik(H, F, THIGH, SHIN, side);
  tube(ctx, H, K, 60, 46, skin, { light: 0.25, rim: rgba(C.rim, 0.7), lw: 4 });
  tube(ctx, K, F, 46, 36, skin, { light: 0.25, rim: rgba(C.rim, 0.7), lw: 4 });
  // knee scales
  if (q > 0) { ctx.beginPath(); ctx.arc(K[0], K[1], 12, 0, TAU); ctx.fillStyle = rgba(C.skinD, 0.35); ctx.fill(); }
  // webbed foot: three long toes with webbing
  const x = F0[0] + side * 10, y = F0[1];
  const toes = [[-44, -2], [0, 4], [44, -2]];
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 30);
  for (let i = 0; i < 3; i++) {
    const [dx, dy] = toes[i];
    ctx.quadraticCurveTo(x + dx * 0.5, y - 6, x + dx, y + dy);
    if (i < 2) ctx.quadraticCurveTo(x + (dx + toes[i + 1][0]) * 0.5, y - 12, x + toes[i + 1][0] - 6, y + toes[i + 1][1] - 2);
  }
  ctx.quadraticCurveTo(x + 20, y - 10, x + 14, y - 30);
  ctx.closePath();
  ctx.fillStyle = vg(ctx, y - 30, y, shade(skin, 0.2), shade(skin, -0.2)); ctx.fill(); ink(ctx, C.ink, 3.5);
  // toe ridges + claws
  ctx.beginPath();
  for (const [dx, dy] of toes) { ctx.moveTo(x, y - 24); ctx.quadraticCurveTo(x + dx * 0.5, y - 10, x + dx * 0.9, y + dy - 1); }
  ink(ctx, rgba(C.skinD, 0.7), 2);
  for (const [dx, dy] of toes) { ctx.beginPath(); ctx.ellipse(x + dx, y + dy - 1, 6, 4, 0, 0, TAU); ctx.fillStyle = C.white; ctx.fill(); ink(ctx, C.ink, 1.6); }
}

function drawShell(ctx, s, q, br, t) {
  // big shell behind the body: visible as a dome around the shoulders and sides
  const sp = new Path2D();
  sp.ellipse(0, -196 - br * 0.5, 172, 196, 0, 0, TAU);
  const g = ctx.createRadialGradient(-50, -300, 20, 0, -200, 240);
  g.addColorStop(0, C.shellL); g.addColorStop(0.55, C.shell); g.addColorStop(1, C.shellD);
  ctx.fillStyle = g; ctx.fill(sp);
  ctx.save(); ctx.clip(sp);
  // scutes (hexagonal plates) with grooves
  const R = rng(5);
  ctx.beginPath();
  for (let row = 0; row < 5; row++) {
    for (let col = -3; col <= 3; col++) {
      const cx = col * 64 + (row % 2) * 32, cy = -380 + row * 64;
      ctx.moveTo(cx + 30, cy);
      for (let k = 1; k <= 6; k++) { const a = k * Math.PI / 3; ctx.lineTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); }
    }
  }
  ctx.fillStyle = rgba(C.shellL, 0.18); ctx.fill();
  ink(ctx, C.shellD, 5);
  if (q > 0) {
    // growth rings in the scutes
    ctx.beginPath();
    for (let row = 0; row < 5; row++) for (let col = -3; col <= 3; col++) {
      const cx = col * 64 + (row % 2) * 32, cy = -380 + row * 64;
      ctx.moveTo(cx + 18, cy);
      for (let k = 1; k <= 6; k++) { const a = k * Math.PI / 3; ctx.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18); }
    }
    ink(ctx, rgba(C.shellD, 0.45), 2);
    // barnacles + seaweed strand
    for (let i = 0; i < 5; i++) {
      const x = -150 + R() * 300, y = -320 + R() * 260;
      ctx.beginPath(); ctx.arc(x, y, 6 + R() * 4, 0, TAU); ctx.fillStyle = '#d9d3c0'; ctx.fill(); ink(ctx, C.ink, 1.5);
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fillStyle = '#4a4030'; ctx.fill();
    }
  }
  // light from the left, storm rim light right
  ctx.fillStyle = hg(ctx, 120, 175, rgba(C.rim, 0), rgba(C.rim, 0.5)); ctx.fillRect(120, -400, 60, 400);
  if (s.hp < 0.5) { ctx.beginPath(); pathCrack(ctx, 12, -120, -330, 0.9, 120, 2); ink(ctx, '#140f06', 4); ink(ctx, rgba(C.rimS, 0.5), 1.4); }
  ctx.restore();
  ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.stroke(sp);
  // rim band of the shell
  ctx.beginPath(); ctx.ellipse(0, -196 - br * 0.5, 160, 184, 0, Math.PI * 1.05, Math.PI * 1.95);
  ink(ctx, rgba(C.rimS, 0.6), 4);
  // missing chunk at low hp
  if (s.hp < 0.3) {
    ctx.beginPath(); ctx.moveTo(120, -330); ctx.lineTo(150, -310); ctx.lineTo(138, -292); ctx.lineTo(162, -270); ctx.lineTo(172, -300); ctx.closePath();
    ctx.fillStyle = '#1a140a'; ctx.fill();
  }
}

function drawBody(ctx, s, P, q, br, skin, t) {
  // pear-shaped torso with a plated plastron
  const bp = new Path2D();
  bp.moveTo(-96, -296 - br);
  bp.bezierCurveTo(-150, -250, -150, -40, -96, 4);
  bp.quadraticCurveTo(0, 30, 96, 4);
  bp.bezierCurveTo(150, -40, 150, -250, 96, -296 - br);
  bp.quadraticCurveTo(0, -326 - br, -96, -296 - br);
  bp.closePath();
  const g = ctx.createRadialGradient(-40, -220, 10, 0, -150, 200);
  g.addColorStop(0, shade(skin, 0.35)); g.addColorStop(0.6, skin); g.addColorStop(1, shade(skin, -0.45));
  ctx.fillStyle = g; ctx.fill(bp);
  ctx.save(); ctx.clip(bp);
  ctx.fillStyle = hg(ctx, 100, 150, rgba(C.rim, 0), rgba(C.rim, 0.5)); ctx.fillRect(100, -330, 60, 360);
  // skin spots
  if (q > 0) {
    const R = rng(21);
    for (let i = 0; i < 14; i++) {
      const x = (R() < 0.5 ? -1 : 1) * (90 + R() * 50), y = -280 + R() * 270;
      ctx.beginPath(); ctx.ellipse(x, y, 4 + R() * 6, 3 + R() * 4, R() * 3, 0, TAU); ctx.fillStyle = rgba(C.skinD, 0.35); ctx.fill();
    }
  }
  // plastron
  const pp = new Path2D();
  pp.moveTo(-74, -272 - br); pp.bezierCurveTo(-118, -200, -110, -40, -60, 0); pp.quadraticCurveTo(0, 18, 60, 0);
  pp.bezierCurveTo(110, -40, 118, -200, 74, -272 - br); pp.quadraticCurveTo(0, -290 - br, -74, -272 - br); pp.closePath();
  const pg = ctx.createRadialGradient(-30, -200, 10, 0, -140, 170);
  pg.addColorStop(0, '#fff6cf'); pg.addColorStop(0.6, C.belly); pg.addColorStop(1, C.bellyD);
  ctx.fillStyle = pg; ctx.fill(pp);
  ctx.save(); ctx.clip(pp);
  ctx.beginPath();
  for (let i = 1; i < 5; i++) { const y = -272 + i * 56 - br * (1 - i / 5); ctx.moveTo(-120, y + 6); ctx.quadraticCurveTo(0, y - 6, 120, y + 6); }
  ctx.moveTo(0, -290); ctx.lineTo(0, 20);
  ink(ctx, rgba(C.bellyD, 0.9), 3);
  if (q > 0) { ctx.beginPath(); for (let i = 1; i < 5; i++) { const y = -268 + i * 56; ctx.moveTo(-100, y + 4); ctx.quadraticCurveTo(0, y - 8, 100, y + 4); } ink(ctx, rgba('#ffffff', 0.45), 1.6); }
  ctx.restore();
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.stroke(pp);
  ctx.restore();
  ctx.lineWidth = 4.5; ctx.strokeStyle = C.ink; ctx.stroke(bp);
  // dried skin cracks at low hp (a kappa without water dries out)
  if (s.hp < 0.35 && q > 0) {
    ctx.beginPath(); pathCrack(ctx, 33, -118, -200, 0.6, 40, 1); pathCrack(ctx, 34, 120, -120, 2.4, 36, 1);
    ink(ctx, rgba('#3a3a18', 0.7), 2);
  }
}

function drawRopeAndGourd(ctx, s, q, t, sway) {
  // twisted rope belt with a sake gourd (hyotan) hanging at the hip
  ctx.beginPath(); ctx.moveTo(-128, -64); ctx.quadraticCurveTo(0, -40, 128, -64);
  ink(ctx, C.ink, 15); ink(ctx, C.rope, 10);
  if (q > 0) { ctx.beginPath(); for (let i = -11; i <= 11; i++) { const x = i * 11, y = -52 - (1 - (i / 11) ** 2) * 10 + 2; ctx.moveTo(x - 3, y - 5); ctx.lineTo(x + 3, y + 5); } ink(ctx, rgba('#8a7348', 0.9), 1.6); }
  const a = Math.sin(t * 1.9) * 0.18 * sway;
  ctx.save(); ctx.translate(-92, -52); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 14); ink(ctx, C.ink, 6); ink(ctx, C.rope, 3);
  const gp = new Path2D();
  gp.ellipse(0, 28, 13, 15, 0, 0, TAU); gp.ellipse(0, 60, 22, 24, 0, 0, TAU);
  ctx.fillStyle = (() => { const g = ctx.createRadialGradient(-8, 30, 2, 0, 48, 36); g.addColorStop(0, '#f8d070'); g.addColorStop(1, '#a8601a'); return g; })();
  ctx.fill(gp); ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke(gp);
  ctx.beginPath(); ctx.moveTo(-14, 40); ctx.quadraticCurveTo(0, 46, 14, 40); ink(ctx, '#d0302a', 4);
  ctx.beginPath(); ctx.rect(-4, 6, 8, 10); ctx.fillStyle = '#5a3a1a'; ctx.fill();
  ctx.restore();
}

function drawMino(ctx, s, q, t, br, wind) {
  // straw rain cape over the shoulders, layered, fluttering in the storm
  for (let layer = 0; layer < 2; layer++) {
    const y0 = -262 - br + layer * 24, len = 64 - layer * 14, w = 140 - layer * 14;
    const n = 22;
    ctx.beginPath();
    ctx.moveTo(-w, y0 + 10);
    ctx.quadraticCurveTo(0, y0 - 34, w, y0 + 10);
    for (let i = n; i >= 0; i--) {
      const u = i / n, x = lerp(-w - 8, w + 8, u);
      const fl = Math.sin(t * 6 + i * 1.7 + layer) * 4 * (0.4 + Math.abs(wind)) + wind * 10 * (0.6 + u * 0.4);
      ctx.lineTo(x + fl, y0 + len + Math.sin(u * Math.PI) * 26 + (i % 2) * 8);
    }
    ctx.closePath();
    ctx.fillStyle = vg(ctx, y0 - 20, y0 + len + 30, layer ? C.strawL : C.straw, C.strawD);
    ctx.fill(); ink(ctx, C.ink, 3);
    if (q > 0) {
      ctx.beginPath();
      for (let i = 0; i <= n * 2; i++) {
        const u = i / (n * 2), x = lerp(-w, w, u);
        const fl = Math.sin(t * 6 + i * 0.85 + layer) * 3 * (0.4 + Math.abs(wind)) + wind * 8 * (0.6 + u * 0.4);
        ctx.moveTo(x * 0.92, y0 + 6 - Math.sin(u * Math.PI) * 18); ctx.lineTo(x + fl, y0 + len + Math.sin(u * Math.PI) * 22);
      }
      ink(ctx, rgba(C.strawD, 0.55), 1.4);
    }
  }
  // tie cord
  ctx.beginPath(); ctx.moveTo(-30, -236 - br); ctx.quadraticCurveTo(0, -222 - br, 30, -236 - br); ink(ctx, C.ink, 7); ink(ctx, '#c8302a', 4);
}

function drawArm(ctx, A, side, skin, q) {
  tube(ctx, A.S, A.E, 42, 34, skin, { light: 0.25, rim: rgba(C.rim, 0.7), lw: 4 });
  tube(ctx, A.E, A.W, 34, 30, skin, { light: 0.25, rim: rgba(C.rim, 0.7), lw: 4 });
  if (q > 0) { ctx.beginPath(); ctx.arc(A.E[0], A.E[1], 8, 0, TAU); ctx.fillStyle = rgba(C.skinD, 0.4); ctx.fill(); }
}

/** Webbed three-fingered hand: open palm (palm=1) or curled grip (palm=0). */
function drawHand(ctx, A, side, skin, q, palm, t) {
  const { W, F } = A, ang = Math.atan2(F[1], F[0]);
  ctx.save(); ctx.translate(W[0] + F[0] * 8, W[1] + F[1] * 8); ctx.rotate(ang - Math.PI / 2);
  // local: +y points along the forearm (away from the elbow)
  const spread = 0.18 + palm * 0.42, len = 20 + palm * 18;
  const tips = [];
  for (let i = -1; i <= 1; i++) {
    const a = Math.PI / 2 + i * spread + Math.sin(t * 2 + i) * 0.04 * palm;
    const l = len * (i ? 0.92 : 1.08);
    tips.push([Math.cos(a) * l, 12 + Math.sin(a) * l, a]);
  }
  // webbing membrane between the fingers
  if (palm > 0.1) {
    ctx.beginPath(); ctx.moveTo(0, 8);
    ctx.lineTo(tips[0][0] * 0.85, tips[0][1] * 0.85);
    ctx.quadraticCurveTo((tips[0][0] + tips[1][0]) * 0.4, (tips[0][1] + tips[1][1]) * 0.36, tips[1][0] * 0.85, tips[1][1] * 0.85);
    ctx.quadraticCurveTo((tips[1][0] + tips[2][0]) * 0.4, (tips[1][1] + tips[2][1]) * 0.36, tips[2][0] * 0.85, tips[2][1] * 0.85);
    ctx.closePath();
    ctx.fillStyle = rgba(mix(skin, '#ffffff', 0.35), 0.85); ctx.fill(); ink(ctx, rgba(C.ink, 0.8), 1.8);
  }
  // fingers
  for (const [x, y] of tips) {
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(x, y);
    ink(ctx, C.ink, 15); ink(ctx, shade(skin, 0.1), 10);
  }
  for (const [x, y, a] of tips) {
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 4, 5.5, a - Math.PI / 2, 0, TAU);
    ctx.fillStyle = C.white; ctx.fill(); ink(ctx, C.ink, 1.6);
  }
  // palm
  ctx.beginPath(); ctx.ellipse(0, 8, 17, 15, 0, 0, TAU);
  ctx.fillStyle = vg(ctx, -8, 24, shade(skin, 0.3), shade(skin, -0.12)); ctx.fill(); ink(ctx, C.ink, 3);
  // thumb
  ctx.beginPath(); ctx.ellipse(-side * 16, 12 + palm * 4, 6.5, 11, side * (0.6 + palm * 0.4), 0, TAU);
  ctx.fillStyle = skin; ctx.fill(); ink(ctx, C.ink, 2.4);
  ctx.restore();
}

function drawStaff(ctx, s, x, y, A, lower, q, t, hp, glowK) {
  // gnarled driftwood staff; the grip is at (x, y), A points to the top end
  ctx.save(); ctx.translate(x, y); ctx.rotate(A);
  const top = 220;
  ctx.beginPath();
  ctx.moveTo(-lower, -7);
  ctx.bezierCurveTo(-lower * 0.5, -11, 0, -4, top * 0.4, -9);
  ctx.bezierCurveTo(top * 0.7, -13, top * 0.9, -6, top, -10);
  ctx.lineTo(top + 6, 0); ctx.lineTo(top, 10);
  ctx.bezierCurveTo(top * 0.9, 7, top * 0.7, 12, top * 0.4, 8);
  ctx.bezierCurveTo(0, 4, -lower * 0.5, 10, -lower, 7);
  ctx.closePath();
  ctx.fillStyle = vg(ctx, -12, 12, C.woodL, C.woodD); ctx.fill(); ink(ctx, C.ink, 3.5);
  if (q > 0) {
    ctx.beginPath();
    for (let i = -lower + 20; i < top; i += 46) { ctx.moveTo(i, -3); ctx.quadraticCurveTo(i + 14, -6, i + 30, -2); }
    ink(ctx, rgba(C.woodD, 0.6), 1.6);
    // knots
    for (const k of [-lower * 0.45, top * 0.55]) { ctx.beginPath(); ctx.ellipse(k, 2, 6, 4, 0, 0, TAU); ctx.fillStyle = C.woodD; ctx.fill(); }
  }
  // grip wrap
  ctx.beginPath(); ctx.rect(-22, -10, 44, 20); ctx.fillStyle = '#3a6aa8'; ctx.fill(); ink(ctx, C.ink, 2.5);
  if (q > 0) { ctx.beginPath(); for (let i = -20; i < 22; i += 8) { ctx.moveTo(i, -10); ctx.lineTo(i + 6, 10); } ink(ctx, rgba('#9fc8ff', 0.6), 1.6); }
  // cucumber lashed on top (bitten at low hp), with leaf + flower
  const sw = Math.sin(t * 2.3) * 0.06;
  ctx.translate(top - 6, 0); ctx.rotate(sw + 0.35);
  const bitten = hp < 0.3;
  const cl = 118;
  const cp = new Path2D();
  cp.moveTo(0, -14);
  cp.bezierCurveTo(30, -26, cl * 0.8, -22, cl, -8);
  if (bitten) { cp.lineTo(cl - 6, -2); cp.arc(cl - 12, 4, 8, -1, 1.6); cp.lineTo(cl - 6, 12); }
  cp.quadraticCurveTo(cl + (bitten ? -8 : 6), 4, cl - 6, 14);
  cp.bezierCurveTo(cl * 0.7, 26, 24, 22, 0, 14);
  cp.quadraticCurveTo(-8, 0, 0, -14);
  const g = ctx.createLinearGradient(0, -24, 0, 24);
  g.addColorStop(0, C.cucL); g.addColorStop(0.35, C.cuc); g.addColorStop(1, C.cucD);
  ctx.fillStyle = g; ctx.fill(cp);
  if (glowK > 0.02) { ctx.fillStyle = rgba(C.waterL, 0.5 * glowK); ctx.fill(cp); }
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.stroke(cp);
  if (q > 0) {
    ctx.save(); ctx.clip(cp);
    ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(6, -12 + i * 8); ctx.bezierCurveTo(40, -18 + i * 9, 80, -16 + i * 8, cl, -6 + i * 5); } ink(ctx, rgba(C.cucD, 0.45), 2);
    const R = rng(8);
    for (let i = 0; i < 18; i++) { const px = 8 + R() * (cl - 16), py = -14 + R() * 26; ctx.beginPath(); ctx.arc(px, py, 1.8, 0, TAU); ctx.fillStyle = rgba('#e9ffd0', 0.85); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(50, -12, 36, 4, -0.05, 0, TAU); ctx.fillStyle = rgba('#ffffff', 0.35); ctx.fill();
    ctx.restore();
    if (bitten) { ctx.beginPath(); ctx.arc(cl - 12, 4, 6, 0, TAU); ctx.fillStyle = '#e6f6c0'; ctx.fill(); }
  }
  // rope lashing
  ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(6 + i * 7, -16); ctx.lineTo(2 + i * 7, 16); } ink(ctx, C.ink, 6); ink(ctx, C.rope, 3.5);
  // leaf + yellow flower at the stem end
  ctx.save(); ctx.translate(-2, -8); ctx.rotate(-2.2 + Math.sin(t * 3.1) * 0.12);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(10, -18, 34, -20, 44, -2); ctx.bezierCurveTo(30, 8, 12, 8, 0, 0);
  ctx.fillStyle = vg(ctx, -20, 8, C.cucL, C.cuc); ctx.fill(); ink(ctx, C.ink, 2.2);
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.quadraticCurveTo(22, -8, 40, -2); ink(ctx, rgba(C.cucD, 0.7), 1.4);
  ctx.restore();
  ctx.save(); ctx.translate(-6, 10); ctx.rotate(t * 0.5);
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 8, Math.sin(a) * 8, 7, 4.5, a, 0, TAU); ctx.fillStyle = '#ffd83a'; ctx.fill(); ink(ctx, C.ink, 1.3); }
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fillStyle = '#e8862a'; ctx.fill();
  ctx.restore();
  ctx.restore();
}

// --------------------------------------------------------------------------- head

function drawHairBack(ctx, t, wind, q) {
  // shaggy "okappa" bob of dark green hair around the head (back layer)
  const n = 15;
  ctx.beginPath();
  ctx.moveTo(-96, -40);
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = Math.PI * (1.02 - u * 1.04);
    const r = 104 + (i % 2) * 10;
    const sway = Math.sin(t * 2 + i) * 3 + wind * 6 * (1 - Math.abs(u - 0.5));
    ctx.lineTo(Math.cos(a) * r + sway, -Math.sin(a) * r * 0.86 - 6 + (i % 2 ? 0 : 6));
  }
  for (let i = 0; i <= 10; i++) {
    const u = i / 10, x = lerp(100, -100, u);
    ctx.lineTo(x + Math.sin(t * 3 + i) * 2 + wind * 5, 40 + (i % 2 ? 16 : 0) + Math.sin(u * Math.PI) * -26);
  }
  ctx.closePath();
  ctx.fillStyle = vg(ctx, -100, 60, C.hairL, C.hair); ctx.fill(); ink(ctx, C.ink, 4);
}

function drawDish(ctx, s, P, q, t, slosh, spill) {
  // the sacred water dish (sara) on top of the head; water level follows hp
  const level = clamp(s.hp * 0.95 + 0.05 - (s.action === 'defeat' ? s.actionT : 0)), cx = 0, cy = -84;
  // hair ring around the dish
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 66, 22, 0, 0, TAU); ctx.fillStyle = C.hair; ctx.fill(); ink(ctx, C.ink, 3);
  if (q > 0) {
    ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; ctx.moveTo(cx + Math.cos(a) * 52, cy + 4 + Math.sin(a) * 16); ctx.lineTo(cx + Math.cos(a) * 66, cy + 4 + Math.sin(a) * 22); } ink(ctx, rgba(C.hairL, 0.8), 2);
  }
  // rim
  ctx.beginPath(); ctx.ellipse(cx, cy, 52, 17, 0, 0, TAU);
  ctx.fillStyle = vg(ctx, cy - 17, cy + 17, '#ffffff', C.dishD); ctx.fill(); ink(ctx, C.ink, 3.5);
  // inner bowl
  const ip = new Path2D(); ip.ellipse(cx, cy + 1, 43, 12.5, 0, 0, TAU);
  ctx.fillStyle = vg(ctx, cy - 12, cy + 14, C.dishD, '#d8ccb0'); ctx.fill(ip);
  ctx.save(); ctx.clip(ip);
  if (level < 0.35 && q > 0) { ctx.beginPath(); pathCrack(ctx, 91, cx - 20, cy, 0.2, 40, 1); ink(ctx, rgba('#5a4a30', 0.7), 1.4); }
  if (level > 0.02) {
    const wr = 43 * Math.sqrt(level), wy = cy + 1 + (1 - level) * 6;
    const g = ctx.createLinearGradient(0, wy - 12, 0, wy + 12);
    g.addColorStop(0, C.waterL); g.addColorStop(0.5, C.water); g.addColorStop(1, C.waterD);
    ctx.save(); ctx.translate(cx + slosh * 10 * level, wy); ctx.rotate(slosh * 0.08);
    ctx.beginPath(); ctx.ellipse(0, 0, wr, 12.5 * Math.sqrt(level), 0, 0, TAU); ctx.fillStyle = g; ctx.fill();
    // ripples + sparkles
    if (q > 0) {
      for (let i = 0; i < 2; i++) {
        const k = (t * 0.7 + i * 0.5) % 1;
        ctx.beginPath(); ctx.ellipse(-6, 0, wr * k * 0.8, 10 * k * Math.sqrt(level), 0, 0, TAU); ink(ctx, rgba('#ffffff', 0.55 * (1 - k)), 1.4);
      }
      twinkle(ctx, -wr * 0.4, -3, 5 + Math.sin(t * 4) * 2, '#ffffff', 0.9);
    }
    ctx.restore();
  }
  ctx.restore();
  // inner rim highlight
  ctx.beginPath(); ctx.ellipse(cx, cy, 47, 15, 0, Math.PI * 1.1, Math.PI * 1.7); ink(ctx, rgba('#ffffff', 0.8), 2);
  // water sloshing over the edge
  if (spill > 0.02 && level > 0.05) {
    const side = slosh >= 0 ? 1 : -1;
    for (let i = 0; i < 6; i++) {
      const R = rng(70 + i), k = (spill * 1.2 + R() * 0.3) % 1;
      const vx = side * (60 + R() * 120), vy = -120 - R() * 140;
      drop(ctx, cx + side * 40 + vx * k, cy - 6 + vy * k + 380 * k * k, 4 + R() * 4, (1 - k) * spill, C.water);
    }
  }
}

function drawFace(ctx, s, P, q, t, glowA, skin) {
  const hit = s.action === 'hit' && s.actionT < 0.7;
  const defeated = s.action === 'defeat' && s.actionT > 0.35;
  // face (round, slightly flattened)
  const fp = new Path2D();
  fp.ellipse(0, 0, 90, 82, 0, 0, TAU);
  const g = ctx.createRadialGradient(-26, -30, 8, 0, 0, 100);
  g.addColorStop(0, shade(skin, 0.4)); g.addColorStop(0.6, skin); g.addColorStop(1, shade(skin, -0.45));
  ctx.fillStyle = g; ctx.fill(fp);
  ctx.save(); ctx.clip(fp);
  ctx.fillStyle = hg(ctx, 60, 92, rgba(C.rim, 0), rgba(C.rim, 0.55)); ctx.fillRect(60, -90, 40, 180);
  // pale muzzle
  ctx.beginPath(); ctx.ellipse(0, 36, 56, 40, 0, 0, TAU); ctx.fillStyle = rgba(C.belly, 0.45); ctx.fill();
  if (hit) { ctx.fillStyle = rgba('#ffffff', 0.35 * (1 - s.actionT)); ctx.fillRect(-100, -90, 200, 180); }
  ctx.restore();
  ctx.lineWidth = 4.5; ctx.strokeStyle = C.ink; ctx.stroke(fp);
  // front fringe of the bob
  ctx.beginPath(); ctx.moveTo(-92, -26);
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, x = lerp(-92, 92, u);
    const y = -36 - Math.sin(u * Math.PI) * 24 + (i % 2 ? 16 : 0) + Math.sin(t * 2 + i) * 1.5;
    ctx.lineTo(x, y);
  }
  ctx.quadraticCurveTo(80, -86, 0, -92); ctx.quadraticCurveTo(-80, -86, -92, -26); ctx.closePath();
  ctx.fillStyle = vg(ctx, -92, -20, C.hairL, C.hair); ctx.fill(); ink(ctx, C.ink, 3);
  // wrinkles around the eyes (old age)
  if (q > 0) {
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 66, -8); ctx.quadraticCurveTo(side * 74, -2, side * 70, 8);
      ctx.moveTo(side * 64, 6); ctx.quadraticCurveTo(side * 72, 12, side * 66, 20);
      ctx.moveTo(side * 22, 24); ctx.quadraticCurveTo(side * 34, 30, side * 46, 24);
    }
    ink(ctx, rgba(C.skinD, 0.6), 2);
  }
  // eyes
  const eyeY = -4, eyeX = 36;
  const look = { x: s.look.x, y: clamp(s.look.y + P.lookY, -1, 1) };
  if (glowA > 0.05 && q > 0 && !defeated) for (const side of [-1, 1]) glow(ctx, side * eyeX, eyeY, 42, '#ffe680', 0.3 * glowA);
  for (const side of [-1, 1]) {
    const ex = side * eyeX;
    if (defeated) { eyeShape(ctx, ex, eyeY, 17, 'swirl', C.ink, t * side); continue; }
    if (hit) { eyeShape(ctx, ex, eyeY, 16, 'x', C.ink); continue; }
    if (P.squint > 0.8) { eyeShape(ctx, ex, eyeY + 4, 17, 'happy', C.ink); continue; }
    // dark eye socket ring
    ctx.beginPath(); ctx.ellipse(ex, eyeY, 26, 24 * P.eyeS, 0, 0, TAU); ctx.fillStyle = rgba(C.skinD, 0.45); ctx.fill();
    bossEye(ctx, ex, eyeY, {
      rx: 21, ry: 18 * P.eyeS, iris: mix(C.eye, '#ff8a2a', P.heat * 0.5), pupil: 0.45, slit: true,
      look, lid: Math.max(s.blink, P.lid), squint: P.squint, angle: side * P.bTilt * 0.3, skin: shade(skin, -0.05), ink: C.ink,
    });
  }
  // long white eyebrows drooping past the face
  for (const side of [-1, 1]) {
    const by = -30 - P.brow * 10, tilt = P.bTilt * side;
    const sw = Math.sin(t * 2.4 + side) * 4;
    ctx.save(); ctx.translate(side * 36, by); ctx.rotate(tilt * 0.5);
    ctx.beginPath();
    ctx.moveTo(-side * 24, 2);
    ctx.quadraticCurveTo(0, -14 - P.brow * 4, side * 34, -6);
    ctx.quadraticCurveTo(side * 62, 2 + sw, side * 78, 30 + sw * 2 - P.brow * 18);
    ctx.quadraticCurveTo(side * 54, 10, side * 30, 6);
    ctx.quadraticCurveTo(0, 2, -side * 24, 2);
    ctx.closePath();
    ctx.fillStyle = vg(ctx, -16, 30, '#ffffff', C.whiteD); ctx.fill(); ink(ctx, C.ink, 2.4);
    if (q > 0) { ctx.beginPath(); ctx.moveTo(-side * 10, -2); ctx.quadraticCurveTo(side * 40, -6, side * 64, 18 + sw); ink(ctx, rgba(C.whiteD, 0.9), 1.4); }
    ctx.restore();
  }
  drawBeak(ctx, s, P, q, t, hit);
  // tears / sweat / damage
  if (P.tears > 0.05) for (const side of [-1, 1]) {
    const life = (t * 0.9 + (side > 0 ? 0.5 : 0)) % 1;
    drop(ctx, side * 50, eyeY + 18 + life * 50, 6 * Math.min(1, P.tears), 1 - life);
  }
  if (s.hp < 0.6) {
    ctx.save(); ctx.translate(-62, -40); ctx.rotate(-0.6);
    ctx.fillStyle = '#f4e2bd'; ctx.fillRect(-14, -5, 28, 10); ctx.fillRect(-5, -14, 10, 28);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.strokeRect(-14, -5, 28, 10); ctx.strokeRect(-5, -14, 10, 28);
    ctx.restore();
  }
}

function drawBeak(ctx, s, P, q, t, hit) {
  const open = clamp(Math.max(P.open, s.talk * 0.8, hit ? 0.5 : 0));
  const c = hit ? -0.5 : P.curve, sk = P.skew;
  const my = 34, w = 40;
  // mouth line corners curve with mood
  const ly = my - c * 10 + sk * 4, ry = my - c * 10 - sk * 8;
  // lower beak (behind)
  const lo = new Path2D();
  lo.moveTo(-w, ly); lo.quadraticCurveTo(0, my + 12 + open * 40, w, ry); lo.quadraticCurveTo(0, my + open * 8, -w, ly); lo.closePath();
  if (open > 0.08) {
    const inside = new Path2D();
    inside.moveTo(-w + 4, ly); inside.quadraticCurveTo(0, my + 6 + open * 38, w - 4, ry); inside.quadraticCurveTo(0, my - 6, -w + 4, ly);
    ctx.fillStyle = '#5a1a20'; ctx.fill(inside);
    ctx.beginPath(); ctx.ellipse(0, my + open * 26, 18, 7 + open * 4, 0, 0, TAU); ctx.fillStyle = '#e0707a'; ctx.fill();
  }
  ctx.fillStyle = vg(ctx, my, my + 40, C.beak, C.beakD); ctx.fill(lo); ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke(lo);
  // upper beak, slightly hooked
  const up = new Path2D();
  up.moveTo(-w - 4, ly - 2);
  up.bezierCurveTo(-w * 0.6, my - 34, w * 0.6, my - 34, w + 4, ry - 2);
  up.quadraticCurveTo(w * 0.4, my + 2 - c * 4, 6, my + 10 - open * 2);
  up.lineTo(0, my + 16 - open * 2); up.lineTo(-6, my + 10 - open * 2);
  up.quadraticCurveTo(-w * 0.4, my + 2 - c * 4, -w - 4, ly - 2);
  up.closePath();
  const g = ctx.createRadialGradient(-12, my - 20, 2, 0, my - 6, 50);
  g.addColorStop(0, '#fff0a8'); g.addColorStop(0.45, C.beak); g.addColorStop(1, C.beakD);
  ctx.fillStyle = g; ctx.fill(up); ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.stroke(up);
  // nostrils + chip at low hp
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 9, my - 18, 3.5, 2.2, side * 0.3, 0, TAU); ctx.fillStyle = C.beakD; ctx.fill(); }
  if (s.hp < 0.3) { ctx.beginPath(); ctx.moveTo(w - 8, my - 14); ctx.lineTo(w - 2, my - 6); ctx.lineTo(w + 4, ry - 2); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke(); }
}

function drawBeard(ctx, t, wind, q, open) {
  // long white wispy beard: three swaying locks under the beak
  const y0 = 58 + open * 30;
  const locks = [[-16, 96, -0.25, 0.8], [16, 92, 0.25, 0.9], [0, 140, 0, 1]];
  for (const [x, len, a, ph] of locks) {
    const sw = Math.sin(t * 1.8 + ph * 3) * 6 + wind * 10;
    ctx.beginPath();
    ctx.moveTo(x - 14, y0);
    ctx.quadraticCurveTo(x - 16 + a * 40 + sw * 0.3, y0 + len * 0.5, x + a * 60 + sw, y0 + len);
    ctx.quadraticCurveTo(x + a * 40 + sw * 0.4 + 8, y0 + len * 0.5, x + 14, y0);
    ctx.closePath();
    ctx.fillStyle = vg(ctx, y0, y0 + len, '#ffffff', C.whiteD); ctx.fill(); ink(ctx, C.ink, 2.2);
    if (q > 0) {
      ctx.beginPath(); ctx.moveTo(x - 4, y0 + 6); ctx.quadraticCurveTo(x - 6 + a * 40 + sw * 0.3, y0 + len * 0.5, x + a * 56 + sw * 0.95, y0 + len * 0.9);
      ctx.moveTo(x + 5, y0 + 6); ctx.quadraticCurveTo(x + 4 + a * 40 + sw * 0.3, y0 + len * 0.45, x + a * 50 + sw * 0.85, y0 + len * 0.75);
      ink(ctx, rgba(C.whiteD, 0.9), 1.3);
    }
  }
}

// --------------------------------------------------------------------------- effects

/** Great curling wave (attack). k: 0..1 growth/travel. */
function drawWave(ctx, x, y, k, t, q) {
  if (k <= 0 || k >= 1) return;
  const sz = 150 + easeOut(k) * 260, a = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
  const X = x + easeOut(k) * 260;
  ctx.save(); ctx.globalAlpha *= a;
  ctx.translate(X, y);
  // body of the wave
  const wp = new Path2D();
  wp.moveTo(-sz * 1.2, 0);
  wp.bezierCurveTo(-sz * 0.9, -sz * 0.2, -sz * 0.6, -sz * 1.0, sz * 0.1, -sz * 1.05);
  wp.bezierCurveTo(sz * 0.6, -sz * 1.05, sz * 0.75, -sz * 0.6, sz * 0.45, -sz * 0.5);
  wp.bezierCurveTo(sz * 0.25, -sz * 0.45, sz * 0.2, -sz * 0.7, sz * 0.36, -sz * 0.72);
  wp.bezierCurveTo(sz * 0.1, -sz * 0.85, -sz * 0.25, -sz * 0.6, -sz * 0.1, -sz * 0.2);
  wp.quadraticCurveTo(sz * 0.2, -sz * 0.05, sz * 0.9, 0);
  wp.closePath();
  const g = ctx.createLinearGradient(0, -sz, 0, 0);
  g.addColorStop(0, '#2a7cc8'); g.addColorStop(0.5, '#1a4f94'); g.addColorStop(1, '#0d2f5e');
  ctx.fillStyle = g; ctx.fill(wp);
  ctx.save(); ctx.clip(wp);
  // seigaiha-like inner stripes
  ctx.beginPath();
  for (let i = 1; i < 6; i++) ctx.ellipse(sz * 0.1, -sz * 0.3, sz * 0.15 * i, sz * 0.12 * i, 0, Math.PI, TAU);
  ink(ctx, rgba('#9fd8ff', 0.35), 3);
  ctx.restore();
  ctx.lineWidth = 5; ctx.strokeStyle = '#08203f'; ctx.stroke(wp);
  // foam claws along the crest
  const n = q > 0 ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), ang = lerp(-2.6, 0.3, u);
    const cx = sz * 0.1 + Math.cos(ang) * sz * 0.48, cy = -sz * 0.62 + Math.sin(ang) * sz * 0.42;
    const r = sz * (0.08 + 0.04 * Math.sin(i * 2.3));
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    for (let f = 0; f < 3; f++) { const fa = ang + Math.PI / 2 + (f - 1) * 0.5; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(fa) * r * 1.9, cy + Math.sin(fa) * r * 1.9 + Math.sin(t * 9 + i + f) * 2); }
    ctx.fillStyle = '#ffffff'; ctx.fill(); ink(ctx, '#ffffff', 5); ink(ctx, rgba('#08203f', 0.5), 1.5);
  }
  // spray
  if (q > 0) for (let i = 0; i < 14; i++) {
    const R = rng(300 + i), d = k * (0.6 + R() * 0.8);
    drop(ctx, sz * (R() - 0.2) + d * 140, -sz * (0.9 + R() * 0.3) - d * 80 + d * d * 160, 4 + R() * 6, 1 - k, '#bfefff');
  }
  ctx.restore();
}

// --------------------------------------------------------------------------- main

function draw(ctx, s) {
  const t = s.t, q = s.quality;
  const P = blendPose(s, POSES);
  const hit = hitFx(s, 1);
  const tAtk = actT(s, 'attack'), tBow = actT(s, 'bow'), tCheer = actT(s, 'cheer'), tPlace = actT(s, 'place');
  const tEnter = actT(s, 'enter'), tDef = actT(s, 'defeat');
  const defK = tDef >= 0 ? easeInOut(win(tDef, 0, 0.7)) : 0;
  const glowA = (0.6 + 0.4 * P.glow) * flicker(s, 5) * (1 - defK);
  const skin = mix(C.skin, C.dry, clamp((0.55 - s.hp) * 1.6) * 0.85);

  let crouch = P.crouch, lean = P.lean, jump = 0, rise = 0;
  let shL = P.shL, elL = P.elL, shR = P.shR, elR = P.elR, staffA = P.staff, palm = P.palm;
  if (P.bounce > 0) jump += Math.abs(Math.sin(t * 5)) * 10 * P.bounce;
  const br = s.breath * 3;
  // storm wind
  let wind = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3) * 0.25;
  let slosh = Math.sin(t * 1.7) * 0.4 + lean * 4 + Math.sin(t * 0.9) * 0.2;
  let spill = 0, waveK = -1, atkGlow = 0, bowK = 0, nod = 0, hTiltX = 0;
  if (tAtk >= 0) {
    const a = tAtk;
    shR = keys(a, [[0, shR], [0.3, 2.7], [0.45, 2.8], [0.55, 1.5], [0.85, 1.5], [1, P.shR]]);
    elR = keys(a, [[0, elR], [0.3, 0.4], [0.45, 0.3], [0.55, 0.1], [0.85, 0.1], [1, P.elR]]);
    staffA = keys(a, [[0, staffA], [0.3, -2.2], [0.45, -2.4], [0.55, -0.2], [0.85, -0.25], [1, P.staff]]);
    shL = keys(a, [[0, shL], [0.3, 1.6], [0.55, 1.2], [1, P.shL]]); elL = keys(a, [[0, elL], [0.3, 0.6], [1, P.elL]]);
    lean += keys(a, [[0, 0], [0.3, 0.1], [0.45, 0.12], [0.55, -0.1], [0.85, -0.08], [1, 0]]);
    crouch += keys(a, [[0, 0], [0.3, -8], [0.55, 22], [0.85, 18], [1, 0]]);
    atkGlow = bump(win(a, 0.15, 0.6));
    waveK = a >= 0.5 ? win(a, 0.5, 1) : -1;
    const roar = bump(win(a, 0.25, 0.95));
    P.open = Math.max(P.open, roar); P.brow = lerp(P.brow, -0.6, roar); P.bTilt = lerp(P.bTilt, 0.55, roar);
    P.lid = lerp(P.lid, 0.1, roar); P.squint = 0; P.curve = lerp(P.curve, -0.2, roar);
    spill = bump(win(a, 0.45, 0.8)) * 0.6;
    slosh += bump(win(a, 0.4, 0.7)) * 2;
  }
  if (hit.k > 0) { spill = Math.max(spill, win(hit.t, 0, 0.9)); slosh += Math.sin(hit.t * 20) * 2 * (1 - hit.t); }
  if (tCheer >= 0) {
    const k = bump(tCheer);
    jump += Math.sin(win(tCheer, 0.15, 0.85) * Math.PI) * 80;
    shL = lerp(shL, 2.6, k); elL = lerp(elL, 0.3, k); shR = lerp(shR, 2.3, k); elR = lerp(elR, 0.6, k); staffA = lerp(staffA, -1.25, k); palm = Math.max(palm, k);
    slosh += Math.sin(tCheer * 18) * 1.4 * k; spill = Math.max(spill, k * 0.3);
  }
  if (tBow >= 0) {
    bowK = tBow < 0.35 ? easeInOut(tBow / 0.35) : tBow > 0.7 ? 1 - easeInOut((tBow - 0.7) / 0.3) : 1;
    shL = lerp(shL, 0.15, bowK); elL = lerp(elL, 0.5, bowK); crouch += bowK * 12;
    // the classic kappa blunder: bowing spills the water from the dish
    spill = Math.max(spill, bump(win(tBow, 0.25, 0.9)));
    slosh += bowK * 1.6;
  }
  if (tPlace >= 0) {
    const k = bump(tPlace);
    shL = lerp(shL, 1.1, k); elL = lerp(elL, 1.6, k); palm = Math.max(palm, k);
    nod = bump(win(tPlace, 0.2, 0.8)) * 10;
  }
  if (tEnter >= 0) {
    rise = (1 - easeOutBack(win(tEnter, 0, 0.6))) * 560;
    shL = lerp(2.4, shL, win(tEnter, 0.5, 1)); elL = lerp(0.4, elL, win(tEnter, 0.5, 1));
    staffA = lerp(-1.3, staffA, win(tEnter, 0.5, 1));
    spill = Math.max(spill, bump(win(tEnter, 0.3, 0.9)) * 0.8);
  }
  if (defK > 0) {
    P.open = lerp(P.open, 0.4, defK); P.curve = lerp(P.curve, -0.7, defK); P.tears = 0; P.squint = 0; P.heat = 0;
    crouch = lerp(crouch, 92, defK); lean = lerp(lean, 0.18, defK);
    shL = lerp(shL, 0.6, defK); elL = lerp(elL, 0.1, defK); shR = lerp(shR, 0.55, defK); elR = lerp(elR, 0.1, defK);
    spill = Math.max(spill, bump(win(tDef, 0, 0.6)));
  }

  ctx.save();
  if (tEnter >= 0) { ctx.beginPath(); ctx.rect(-600, -1400, 1200, 1400); ctx.clip(); }
  contactShadow(ctx, 0, 0, 200, 26, 0.4);
  // dropped staff (defeat)
  const staffDropped = defK > 0.25;
  if (staffDropped) {
    const k = easeOutBack(win(tDef, 0.25, 0.65));
    drawStaff(ctx, s, 150, -14 - (1 - k) * 120, lerp(-1.6, -0.05, k), 180, q, t, s.hp, 0);
  }
  ctx.translate(hit.dx, hit.dy - jump + rise);
  ctx.rotate(hit.rot);
  const hipY = HIP_Y + crouch;
  const spread = defK * 50;

  ctx.save();
  ctx.translate(0, hipY); ctx.rotate(lean);
  // head pos
  const hx = Math.sin(t * 0.8) * 2 + s.look.x * 6, hy = -410 - br + P.hDY + nod + bowK * 60 + defK * 40 + 142;
  const hTilt = P.hTilt + bowK * 0.08 + defK * 0.35 + Math.sin(t * 0.7) * 0.025;
  drawShell(ctx, s, q, br, t);
  ctx.restore();

  // legs (in front of the shell, behind the body)
  for (const side of [-1, 1]) drawLeg(ctx, side, [side * 56, hipY + 4], [side * (78 + spread), 0], skin, q);

  ctx.save();
  ctx.translate(0, hipY); ctx.rotate(lean);
  const SL = [-104, -246 - br], SR = [104, -246 - br];
  const AL = arm(SL, -1, shL + Math.sin(t * 1.3) * 0.04, elL, UARM, FARM);
  const AR = arm(SR, 1, shR + Math.sin(t * 1.3 + 1) * 0.03, elR, UARM, FARM);
  drawBody(ctx, s, P, q, br, skin, t);
  drawRopeAndGourd(ctx, s, q, t, 1 + Math.abs(wind));
  // head behind the cape? no: cape over shoulders, head over cape
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hTilt); ctx.scale(HS, HS);
  drawHairBack(ctx, t, wind, q);
  ctx.restore();
  drawArm(ctx, AL, -1, skin, q);
  drawMino(ctx, s, q, t, br, wind);
  // head
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hTilt); ctx.scale(HS, HS);
  drawFace(ctx, s, P, q, t, glowA, skin);
  drawBeard(ctx, t, wind, q, clamp(Math.max(P.open, s.talk * 0.8)) * 0.5);
  // dish rendered tilted a little towards the viewer when bowing
  ctx.save(); ctx.translate(0, bowK * 14); drawDish(ctx, s, P, q, t, slosh + hTilt * 3, spill); ctx.restore();
  angerMark(ctx, 70, -54, 24, P.heat * (0.7 + 0.3 * Math.sin(t * 8)));
  if (s.hp < 0.35 && defK === 0) drop(ctx, 82, -40 + ((t * 0.7) % 1) * 40, 6, 1 - ((t * 0.7) % 1));
  if (defK > 0.55) dizzy(ctx, 0, -120, 90, t, win(defK, 0.55, 1));
  ctx.restore();
  // staff arm + staff
  drawArm(ctx, AR, 1, skin, q);
  const gx = AR.W[0] + AR.F[0] * 12, gy = AR.W[1] + AR.F[1] * 12;
  if (!staffDropped) {
    // lower end reaches the floor when the staff stands upright
    const down = Math.sin(staffA + lean + Math.PI);
    const fistY = hipY + gy;
    const lower = down > 0.3 ? clamp((-fistY) / down - 4, 60, 320) : 110;
    if (tAtk >= 0.42 && tAtk < 0.62) {
      const k = win(tAtk, 0.42, 0.62);
      ctx.save(); ctx.globalAlpha *= bump(k);
      ctx.beginPath(); ctx.arc(gx, gy, 300, -2.4 + k * 0.6, -2.4 + k * 2.4);
      ink(ctx, rgba('#bfefff', 0.5), 36); ink(ctx, rgba('#ffffff', 0.8), 8);
      ctx.restore();
    }
    drawStaff(ctx, s, gx, gy, staffA, lower, q, t, s.hp, atkGlow);
  }
  drawHand(ctx, AR, 1, skin, q, 0, t);
  drawHand(ctx, AL, -1, skin, q, palm, t);
  if (tPlace >= 0) {
    const k = bump(win(tPlace, 0.25, 0.95));
    const fx = AL.W[0], fy = AL.W[1] - 60;
    glow(ctx, fx, fy, 60 * k + 1, C.water, 0.8 * k);
    glowDigit(ctx, 1 + (Math.floor(t * 0.37) % 9), fx, fy - 20 * k, 34, '#7fd8ff', k);
  }
  // think: drifting water-bubble digits
  const thinkK = s.mood === 'think' ? P.k : (s.prevMood === 'think' ? 1 - P.k : 0);
  if (thinkK > 0.05) for (let i = 0; i < 3; i++) {
    const life = (t * 0.35 + i / 3) % 1, x = hx + 90 + Math.sin(t + i * 2) * 14, y = hy - 110 - life * 120;
    ctx.beginPath(); ctx.arc(x, y, 18, 0, TAU); ctx.fillStyle = rgba(C.waterL, 0.25 * thinkK * bump(life)); ctx.fill(); ink(ctx, rgba('#ffffff', 0.7 * thinkK * bump(life)), 2);
    glowDigit(ctx, [2, 5, 8][i], x, y, 20, '#7fd8ff', thinkK * bump(life));
  }
  if (tAtk >= 0 && tAtk < 0.55) {
    const k = win(tAtk, 0.15, 0.45);
    const tx = gx + Math.cos(staffA) * 300, ty = gy + Math.sin(staffA) * 300;
    glow(ctx, tx, ty, 100 * k + 10, C.water, 0.85 * k);
    for (let i = 0; i < 6; i++) { const a = t * 5 + i * 1.05; drop(ctx, tx + Math.cos(a) * 70 * (1 - k), ty + Math.sin(a) * 70 * (1 - k), 5 * k, k, C.waterL); }
  }
  ctx.restore();

  if (hit.flash > 0) {
    impactFlash(ctx, 20, -400, 180, hit.flash, '#9fe0ff', 12, 7);
  }
  ctx.restore();

  // world-space effects
  if (waveK >= 0) {
    drawWave(ctx, 250, -2, waveK, t, q);
    shockRing(ctx, 140, -2, 600, win(waveK, 0, 0.8), '#bfefff', 12);
  }
  if (tEnter >= 0) {
    const k = win(tEnter, 0, 1);
    shockRing(ctx, 0, -2, 560, win(k, 0.1, 0.9), '#bfefff', 12);
    for (let i = 0; i < (q > 0 ? 14 : 6); i++) {
      const R = rng(500 + i), kk = win(k, 0.05 + R() * 0.1, 0.9);
      const a = -Math.PI * (0.15 + R() * 0.7), v = 260 + R() * 260;
      drop(ctx, Math.cos(a) * v * kk, -10 + Math.sin(a) * v * kk + 500 * kk * kk, 5 + R() * 6, 1 - kk, C.water);
    }
    // water column bursting up
    const col = bump(win(k, 0, 0.7));
    if (col > 0.02) {
      ctx.save(); ctx.globalAlpha *= col * 0.8;
      ctx.beginPath(); ctx.moveTo(-160, 0); ctx.quadraticCurveTo(-120, -300 * col, -40, -520 * col); ctx.lineTo(40, -520 * col); ctx.quadraticCurveTo(120, -300 * col, 160, 0); ctx.closePath();
      ctx.fillStyle = vg(ctx, -520, 0, rgba(C.waterL, 0.2), rgba(C.water, 0.7)); ctx.fill();
      ctx.restore();
    }
  }
  if (defK > 0) {
    // puddle spreading from the empty dish
    const k = win(tDef, 0.2, 1);
    ctx.beginPath(); ctx.ellipse(20, -2, 60 + k * 150, 10 + k * 18, 0, 0, TAU); ctx.fillStyle = rgba(C.water, 0.35 * k); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, -5, 40 + k * 100, 5 + k * 9, 0, Math.PI * 1.1, Math.PI * 1.6); ink(ctx, rgba('#ffffff', 0.5 * k), 2);
  }
}

export default {
  id: 'kappa',
  name: L('Grand Kappa', 'Store Kappan'),
  title: L('Old Trickster of the Stormy Shore', 'Stormstrandens gamle skojare'),
  bio: L(
    'The Grand Kappa has lived under the pier for five hundred summers, trading riddles for cucumbers and counting raindrops in nines. He is wise, sly and very polite, which is unfortunate, because every bow spills the water from the dish on his head.',
    'Store Kappan har bott under bryggan i femhundra somrar, bytt gåtor mot gurkor och räknat regndroppar nio i taget. Han är vis, listig och mycket artig, vilket är olyckligt, för varje bugning spiller ut vattnet ur skålen på hans huvud.',
  ),
  lines: {
    greet: {
      en: ['Kek-kek-kek… a visitor on my stormy beach!', 'Welcome, little puzzler. Mind the waves… and the numbers.', 'Five hundred years of Sudoku, and still my dish is full!', 'Shall we play? Loser brings the cucumbers.', 'The tide comes in nine waves. So do my traps.'],
      sv: ['Kek-kek-kek… en besökare på min stormiga strand!', 'Välkommen, lilla pusslare. Akta vågorna… och siffrorna.', 'Femhundra år av sudoku, och min skål är fortfarande full!', 'Ska vi spela? Förloraren bjuder på gurkor.', 'Tidvattnet kommer i nio vågor. Det gör mina fällor också.'],
    },
    cheer: {
      en: ['Hmm! A tidy row. Like pebbles on the shore.', 'Clever… you swim better than I thought.', 'That box is as full as my dish. Well, almost.', 'Kek! Not bad for a dry-land creature.'],
      sv: ['Hm! En prydlig rad. Som stenar på stranden.', 'Listigt… du simmar bättre än jag trodde.', 'Den rutan är lika full som min skål. Nästan i alla fall.', 'Kek! Inte illa för en landkrabba.'],
    },
    worried: {
      en: ['Splash! Wrong number, little one.', 'Kek-kek! The current pulled you the wrong way.', 'That digit sank like a stone.', 'Oh dear, a mistake. Shall I fetch you a towel?'],
      sv: ['Plask! Fel siffra, lilla du.', 'Kek-kek! Strömmen drog dig åt fel håll.', 'Den siffran sjönk som en sten.', 'Oj då, ett misstag. Ska jag hämta en handduk?'],
    },
    hint: {
      en: ['An old kappa secret: find the cell with only one way out.', 'Look where a number cannot hide. Then it must be there.', 'Pencil marks are like footprints in the sand. Follow them.', 'Every row is a river: each fish swims there only once.'],
      sv: ['En gammal kappahemlighet: leta efter rutan med bara en utväg.', 'Titta där en siffra inte kan gömma sig. Då måste den vara där.', 'Anteckningar är som fotspår i sanden. Följ dem.', 'Varje rad är en flod: varje fisk simmar där bara en gång.'],
    },
    taunt: {
      en: ['Kek-kek-kek! The tide is turning my way!', 'My staff knows the answers. Want a bite of cucumber?', 'Slow as a jellyfish… delightful!', 'I have solved this puzzle three times while you blinked.', 'Feel that storm? That is my brain working.'],
      sv: ['Kek-kek-kek! Tidvattnet vänder till min fördel!', 'Min stav kan svaren. Vill du ha en bit gurka?', 'Långsam som en manet… förtjusande!', 'Jag har löst det här pusslet tre gånger medan du blinkade.', 'Känner du stormen? Det är min hjärna som jobbar.'],
    },
    lose: {
      en: ['My dish… it is empty… I need a little lie-down.', 'Washed up on my own beach. How embarrassing.', 'Well played! Take my cucumber. No, really. Take it.', 'Kek… I bowed too deeply, didn\u2019t I?', 'The sea remembers your victory, little one.'],
      sv: ['Min skål… den är tom… jag behöver vila lite.', 'Uppspolad på min egen strand. Så pinsamt.', 'Bra spelat! Ta min gurka. Nej, verkligen. Ta den.', 'Kek… jag bugade för djupt, eller hur?', 'Havet minns din seger, lilla du.'],
    },
    win: {
      en: ['Kek-kek-KEK! Back to the shallows with you!', 'The storm and I thank you for the cucumbers.', 'Wisdom beats speed. Every single tide.', 'Come back when the moon is full. And bring snacks.'],
      sv: ['Kek-kek-KEK! Tillbaka till grundvattnet med dig!', 'Stormen och jag tackar för gurkorna.', 'Visdom slår snabbhet. Varje tidvatten.', 'Kom tillbaka vid fullmåne. Och ta med snacks.'],
    },
  },
  color: '#2fa58a',
  boss: true,
  scene: 'beach',
  height: 560,
  width: 520,
  head: { x: 0, y: -400, r: 100 },
  draw,
};
