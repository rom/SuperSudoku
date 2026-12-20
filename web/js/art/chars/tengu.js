// The Tengu Master — boss of level 30 (garden at dusk).
// A long-nosed, red-faced mountain goblin sage: great black-feathered wings, white yamabushi
// robes with a sash of six pom-poms (bonten), a little black tokin cap, flowing white hair and
// beard, a nine-feather fan (hauchiwa) that whips up gusts, and tall one-toothed geta.
import {
  TAU, clamp, lerp, easeOut, easeIn, easeInOut, easeOutBack, bump, rng, mix, shade, rgba,
  contactShadow, glow,
} from '../kit.js';
import {
  L, blendPose, actT, win, keys, hitFx, ink, impactFlash, puff, twinkle, shockRing, flicker,
  arm, tube, glowDigit, angerMark, drop, dizzy, eyeShape, bossEye, streaks, curl,
} from './_kitBoss.js';

const C = {
  skin: '#d23a2c', skinL: '#ff8a6a', skinD: '#6a1210', ink: '#160c10',
  robe: '#f4efe2', robeD: '#a9a293', robeL: '#ffffff', check: '#c9c2ae',
  hakama: '#d9852a', hakamaD: '#7a3e0e', hakamaL: '#ffc46a',
  feather: '#1d1a26', featherL: '#4c4a66', featherD: '#07060a', sheen: '#6a7cff',
  hair: '#f2f0ea', hairD: '#9aa0a8', cap: '#151218', capL: '#55505e',
  bonten: ['#e8402e', '#f2c230', '#2c6ad8', '#3aa04a', '#f4f4f4', '#9a3ad0'],
  geta: '#8a5a32', getaD: '#3a2010', getaL: '#c99a6a', cord: '#c8202a', gold: '#e8b84a', goldD: '#7a5410',
  eye: '#ffcf3a', rim: '#ffb070', leaf: '#e2522a', leafL: '#ffb040',
};

// sh/el arms (L free, R fan); fan: fan angle offset; wing: raise (rad), spread 0..1; nose: droop
const POSES = {
  idle: { lean: 0, crouch: 0, shL: 0.35, elL: 1.5, shR: 0.45, elR: 1.7, fan: 0.3, wing: 0.15, spread: 0.8,
    hDY: 0, hTilt: 0.05, brow: 0, bTilt: 0.25, lid: 0.3, squint: 0, eyeS: 1, curve: 0.1, open: 0, skew: 0.4,
    tears: 0, heat: 0, glow: 1, lookY: 0, bounce: 0, cover: 0, beard: 0 },
  think: { shL: 0.15, elL: 2.55, hTilt: -0.1, brow: 0.4, bTilt: -0.05, lid: 0.45, curve: -0.1, skew: 0.8,
    lookY: -0.7, beard: 1, fan: 0.5, shR: 0.6, elR: 1.4 },
  happy: { shR: 1.6, elR: 1.0, fan: -0.3, shL: 1.2, elL: 0.8, wing: 0.35, spread: 0.85, brow: 0.6, bTilt: -0.05,
    lid: 0, squint: 0.9, curve: 1, open: 0.7, skew: 0, bounce: 1, glow: 1.2 },
  sad: { crouch: 18, lean: 0.03, shL: 0.1, elL: 0.35, shR: 0.15, elR: 0.6, fan: 2.2, wing: -0.35, spread: 0.3,
    hDY: 18, hTilt: -0.1, brow: 0.3, bTilt: -0.5, lid: 0.55, curve: -0.8, skew: 0, tears: 1, glow: 0.6, lookY: 0.6 },
  angry: { crouch: 10, lean: -0.04, shR: 1.2, elR: 0.3, fan: 0.9, shL: 0.7, elL: 1.4, wing: 0.55, spread: 1,
    brow: -0.6, bTilt: 0.55, lid: 0.15, curve: -0.6, open: 0.55, skew: 0, heat: 1, glow: 1.5 },
  taunt: { lean: 0.04, shR: 0.3, elR: 2.6, fan: -0.2, cover: 1, shL: 0.6, elL: 1.6, hTilt: 0.12, brow: 0.5,
    bTilt: 0.35, lid: 0.45, squint: 0.35, curve: 0.7, skew: 1, wing: 0.25, spread: 0.7, glow: 1.15 },
  surprised: { crouch: -8, shL: 1.3, elL: 0.5, shR: 1.3, elR: 0.6, fan: 0.6, wing: 0.7, spread: 1, hDY: -10, brow: 1,
    bTilt: -0.1, lid: 0, eyeS: 1.35, curve: 0, open: 0.9, skew: 0, glow: 1.4 },
  win: { crouch: -6, shR: 2.7, elR: 0.3, fan: 0.2, shL: 2.4, elL: 0.5, wing: 0.8, spread: 1, brow: 0.8, lid: 0,
    squint: 1, curve: 1, open: 1, skew: 0, bounce: 1.3, glow: 1.6 },
  lose: { crouch: 34, lean: 0.06, shL: 0.05, elL: 0.1, shR: 0.1, elR: 0.25, fan: 2.4, wing: -0.6, spread: 0.15,
    hDY: 26, hTilt: 0.14, brow: 0.45, bTilt: -0.55, lid: 0.6, curve: -1, open: 0.45, skew: 0, tears: 1.6, glow: 0.35, lookY: 0.8 },
};

const HIP_Y = -262, UARM = 92, FARM = 84, HS = 1.15;

function vg(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function hg(ctx, x0, x1, a, b) { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

// --------------------------------------------------------------------------- wings

/** Append a feather (tapered leaf) from (x,y) in direction a, length l, width w. */
function featherPath(p, x, y, a, l, w) {
  const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
  const tx = x + ca * l, ty = y + sa * l;
  p.moveTo(x + nx * w * 0.3, y + ny * w * 0.3);
  p.quadraticCurveTo(x + ca * l * 0.55 + nx * w, y + sa * l * 0.55 + ny * w, tx, ty);
  p.quadraticCurveTo(x + ca * l * 0.55 - nx * w * 0.8, y + sa * l * 0.55 - ny * w * 0.8, x - nx * w * 0.3, y - ny * w * 0.3);
  p.closePath();
}

function drawWing(ctx, side, s, P, q, t, flap, hp, gust) {
  // bones: root at the upper back, elbow, wrist; feathers hang/fan from them
  const R = rng(side > 0 ? 11 : 12);
  const raise = P.wing + flap * 0.5, spread = clamp(P.spread + flap * 0.15);
  const root = [side * 46, -150];
  const a1 = -Math.PI / 2 + side * (0.62 - raise * 0.45);
  const l1 = 112 + spread * 24;
  const elb = [root[0] + Math.cos(a1) * l1, root[1] + Math.sin(a1) * l1];
  const a2 = a1 + side * (lerp(2.5, 0.5, spread) - raise * 0.3);
  const l2 = 92 + spread * 34;
  const wr = [elb[0] + Math.cos(a2) * l2, elb[1] + Math.sin(a2) * l2];
  const ruff = hp < 0.35 ? (0.35 - hp) * 1.6 : 0;
  const missing = (i) => hp < 0.6 && (i === 2 || (hp < 0.3 && i === 5));
  // primaries: fan out from the wrist
  const prim = new Path2D(), sec = new Path2D(), cov = new Path2D(), cov2 = new Path2D();
  const nP = 9;
  for (let i = 0; i < nP; i++) {
    if (missing(i)) continue;
    const u = i / (nP - 1);
    const a = a2 + side * (0.15 + u * (0.9 + spread * 0.6)) + Math.sin(t * 2.2 + i * 0.6) * 0.03 + (R() - 0.5) * ruff + gust * side * 0.1;
    const l = 176 - u * 56 + (i % 2) * 10;
    const bx = lerp(wr[0], elb[0], u * 0.35), by = lerp(wr[1], elb[1], u * 0.35);
    featherPath(prim, bx, by, a, l, 22);
  }
  // secondaries: hang down from the forearm
  const nS = 7;
  for (let i = 0; i < nS; i++) {
    const u = (i + 0.5) / nS;
    const bx = lerp(elb[0], wr[0], 0.15 + u * 0.55), by = lerp(elb[1], wr[1], 0.15 + u * 0.55);
    const a = Math.PI / 2 - side * (0.25 - u * 0.25) + side * (1 - spread) * 0.2 + Math.sin(t * 2 + i) * 0.03 + (R() - 0.5) * ruff;
    featherPath(sec, bx, by, a, 150 - u * 20, 24);
  }
  // inner secondaries from the arm bone
  for (let i = 0; i < 5; i++) {
    const u = (i + 0.5) / 5;
    const bx = lerp(root[0], elb[0], u), by = lerp(root[1], elb[1], u);
    featherPath(sec, bx, by, Math.PI / 2 - side * 0.15 + (R() - 0.5) * ruff, 120 - u * 10, 24);
  }
  // coverts (short rounded rows along the bones)
  for (let row = 0; row < 2; row++) {
    const p = row ? cov2 : cov;
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      const A = u < 0.5 ? root : elb, B = u < 0.5 ? elb : wr, uu = u < 0.5 ? u * 2 : (u - 0.5) * 2;
      const bx = lerp(A[0], B[0], uu), by = lerp(A[1], B[1], uu) + row * 14;
      featherPath(p, bx, by, Math.PI / 2 - side * 0.3 + (R() - 0.5) * ruff * 0.6, 62 - row * 20 + R() * 8, 20);
    }
  }
  const fillLayer = (p, light, lw) => {
    const g = ctx.createLinearGradient(root[0], root[1] - 120, wr[0], wr[1] + 200);
    g.addColorStop(0, shade(C.featherL, light)); g.addColorStop(0.5, C.feather); g.addColorStop(1, C.featherD);
    ctx.fillStyle = g; ctx.fill(p);
    ctx.lineWidth = lw; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(p);
  };
  fillLayer(prim, -0.1, 3);
  fillLayer(sec, 0, 3);
  // iridescent sheen band (dusk light)
  if (q > 0) {
    ctx.save(); ctx.clip(sec);
    const sg = ctx.createLinearGradient(root[0], root[1], wr[0], wr[1] + 120);
    sg.addColorStop(0, rgba(C.sheen, 0)); sg.addColorStop(0.5, rgba(C.sheen, 0.25)); sg.addColorStop(1, rgba(C.rim, 0.2));
    ctx.fillStyle = sg; ctx.fillRect(Math.min(root[0], wr[0]) - 100, root[1] - 200, Math.abs(wr[0] - root[0]) + 300, 500);
    ctx.restore();
  }
  fillLayer(cov2, 0.15, 2.5);
  fillLayer(cov, 0.3, 2.5);
  // bone ridge
  ctx.beginPath(); ctx.moveTo(root[0], root[1]); ctx.quadraticCurveTo(elb[0], elb[1] - 10, wr[0], wr[1]);
  ink(ctx, C.ink, 14); ink(ctx, C.featherL, 8);
  if (q > 0) { ctx.beginPath(); ctx.moveTo(root[0], root[1] - 2); ctx.quadraticCurveTo(elb[0], elb[1] - 14, wr[0], wr[1] - 3); ink(ctx, rgba(C.rim, 0.5), 2.5); }
  return { root, elb, wr };
}

// --------------------------------------------------------------------------- body parts

function drawGeta(ctx, x, y, side, q) {
  // one-toothed tall geta (ippon-ba): board + single central tooth + red thong
  ctx.beginPath(); ctx.rect(x - 9, y - 30, 18, 30);
  ctx.fillStyle = hg(ctx, x - 9, x + 9, C.getaL, C.getaD); ctx.fill(); ink(ctx, C.ink, 3);
  const bp = new Path2D(); bp.rect(x - 40, y - 46, 80, 16);
  ctx.fillStyle = vg(ctx, y - 46, y - 30, C.getaL, C.geta); ctx.fill(bp);
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.stroke(bp);
  if (q > 0) { ctx.beginPath(); ctx.moveTo(x - 36, y - 40); ctx.lineTo(x + 30, y - 40); ink(ctx, rgba(C.getaD, 0.5), 1.4); }
}

function drawLegs(ctx, s, hipY, spread, q, t, lift) {
  for (const side of [-1, 1]) {
    const ax = side * (54 + spread), ay = -56 - lift;
    const kx = side * (60 + spread * 0.6 + (hipY + 262) * 0.5), ky = (hipY + ay) / 2 + 40;
    // white kyahan leggings with criss-cross ties
    tube(ctx, [kx, ky], [ax, ay], 52, 40, C.robe, { light: 0.1, dark: -0.3, lw: 3.5 });
    if (q > 0) {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const u = 0.2 + i * 0.2, x = lerp(kx, ax, u), y = lerp(ky, ay, u); ctx.moveTo(x - 20, y - 6); ctx.lineTo(x + 20, y + 6); }
      ink(ctx, rgba(C.robeD, 0.9), 2);
    }
    // tabi foot on the geta
    ctx.beginPath(); ctx.ellipse(ax, ay + 2, 26, 12, 0, Math.PI, TAU); ctx.closePath();
    ctx.fillStyle = C.robe; ctx.fill(); ink(ctx, C.ink, 3);
    ctx.beginPath(); ctx.moveTo(ax - 18, ay - 2); ctx.quadraticCurveTo(ax, ay - 16, ax + 18, ay - 2); ink(ctx, C.ink, 6); ink(ctx, C.cord, 3);
    drawGeta(ctx, ax, -lift, side, q);
  }
}

function drawHakama(ctx, s, P, q, t, wind, crouch) {
  // wide, pleated hakama trousers in the hip frame (0 = waist)
  const flare = 1 + crouch / 200;
  const hb = 150 - crouch * 0.55;
  const fl = Math.sin(t * 2.4) * 4 + wind * 8;
  const hp = new Path2D();
  hp.moveTo(-92, 0);
  hp.bezierCurveTo(-118 * flare, hb * 0.4, -140 * flare + fl, hb * 0.8, -128 * flare + fl, hb);
  hp.lineTo(-18 + fl * 0.5, hb - 6); hp.lineTo(-8, hb * 0.55); hp.lineTo(8, hb * 0.55); hp.lineTo(18 + fl * 0.5, hb - 6);
  hp.lineTo(128 * flare + fl, hb);
  hp.bezierCurveTo(140 * flare + fl, hb * 0.8, 118 * flare, hb * 0.4, 92, 0);
  hp.closePath();
  const g = ctx.createLinearGradient(-130, 0, 130, 0);
  g.addColorStop(0, C.hakamaD); g.addColorStop(0.35, C.hakama); g.addColorStop(0.6, C.hakamaL); g.addColorStop(1, C.hakamaD);
  ctx.fillStyle = g; ctx.fill(hp);
  ctx.save(); ctx.clip(hp);
  ctx.beginPath();
  for (const x of [-96, -64, -36, 36, 64, 96]) { ctx.moveTo(x * 0.85, 6); ctx.lineTo(x * flare + fl * 0.6, hb); }
  ink(ctx, rgba(C.hakamaD, 0.7), 3);
  if (q > 0) { ctx.beginPath(); for (const x of [-80, -50, 50, 80]) { ctx.moveTo(x * 0.85 + 4, 8); ctx.lineTo(x * flare + fl * 0.6 + 4, hb); } ink(ctx, rgba(C.hakamaL, 0.5), 2); }
  ctx.fillStyle = vg(ctx, hb - 30, hb, rgba(C.hakamaD, 0), rgba(C.hakamaD, 0.5)); ctx.fillRect(-160, hb - 30, 320, 30);
  if (s.hp < 0.3) { ctx.fillStyle = '#1a0c06'; ctx.beginPath(); ctx.moveTo(90, hb); ctx.lineTo(100, hb - 30); ctx.lineTo(110, hb - 12); ctx.lineTo(122, hb - 34); ctx.lineTo(130, hb); ctx.fill(); }
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke(hp);
}

function drawRobe(ctx, s, P, q, t, br) {
  // white suzukake jacket with checked pattern, crossed collar, obi
  const rp = new Path2D();
  rp.moveTo(-86, -170 - br);
  rp.quadraticCurveTo(-112, -90, -100, 10);
  rp.lineTo(100, 10);
  rp.quadraticCurveTo(112, -90, 86, -170 - br);
  rp.quadraticCurveTo(0, -192 - br, -86, -170 - br);
  rp.closePath();
  ctx.fillStyle = hg(ctx, -110, 110, C.robeD, C.robeL); ctx.fill(rp);
  ctx.save(); ctx.clip(rp);
  if (q > 0) {
    // faint checker (ichimatsu) dye pattern
    ctx.fillStyle = rgba(C.check, 0.35);
    for (let y = -190; y < 10; y += 24) for (let x = -110 + ((y / 24) & 1) * 24; x < 110; x += 48) ctx.fillRect(x, y, 24, 24);
  }
  ctx.fillStyle = hg(ctx, 40, 110, rgba(C.rim, 0), rgba(C.rim, 0.35)); ctx.fillRect(40, -200, 70, 220);
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke(rp);
  // crossed collar (left over right)
  ctx.beginPath(); ctx.moveTo(-40, -184 - br); ctx.lineTo(18, -70); ctx.moveTo(40, -184 - br); ctx.lineTo(-6, -110);
  ink(ctx, C.ink, 16); ink(ctx, '#e9e2cf', 11);
  // obi
  ctx.beginPath(); ctx.rect(-104, -26, 208, 30); ctx.fillStyle = vg(ctx, -26, 4, '#4a4a6a', '#1e1e30'); ctx.fill(); ink(ctx, C.ink, 3.5);
  if (q > 0) { ctx.beginPath(); ctx.moveTo(-104, -11); ctx.lineTo(104, -11); ink(ctx, rgba(C.gold, 0.8), 2); }
}

function drawBonten(ctx, s, q, t, br, sway) {
  // the yamabushi sash: six fluffy pom-poms in two columns on the chest
  for (let i = 0; i < 6; i++) {
    const col = i % 2 ? 1 : -1, row = Math.floor(i / 2);
    const bx = col * 46 + Math.sin(t * 2.6 + i) * 2 * sway, by = -136 - br + row * 40 + Math.abs(Math.sin(t * 2.6 + i)) * 2 * sway;
    const c = C.bonten[i];
    const r = 17;
    ctx.beginPath();
    for (let k = 0; k < 22; k++) { const a = k / 22 * TAU + i, rr = r + (k % 2 ? 6 : 0) + Math.sin(t * 5 + k) * 0.8; k ? ctx.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr) : ctx.moveTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr); }
    ctx.closePath();
    const g = ctx.createRadialGradient(bx - 6, by - 6, 2, bx, by, r + 3);
    g.addColorStop(0, shade(c, 0.5)); g.addColorStop(0.6, c); g.addColorStop(1, shade(c, -0.35));
    ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 2.4);
    if (q > 0) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3; ctx.moveTo(bx + Math.cos(a) * 4, by + Math.sin(a) * 4); ctx.lineTo(bx + Math.cos(a) * 13, by + Math.sin(a) * 13); } ink(ctx, rgba(shade(c, -0.4), 0.5), 1.4); }
  }
}

function drawSleeveArm(ctx, A, side, q, t, wind, hand) {
  // wide white sleeve: a drape hanging below the forearm, then the arm itself, red hand
  const { S, E, W, F } = A;
  const sw = Math.sin(t * 2 + side) * 6 + wind * 10;
  const low = Math.max(E[1], W[1]);
  const dp = new Path2D();
  dp.moveTo(E[0] - side * 18, E[1] - 10);
  dp.lineTo(W[0] + side * 10, W[1] - 12);
  dp.quadraticCurveTo(W[0] + side * 34 + sw * 0.5, low + 40, W[0] + sw, low + 92);
  dp.quadraticCurveTo(lerp(E[0], W[0], 0.5) + sw * 0.6, low + 108, E[0] - side * 16 + sw * 0.4, low + 74);
  dp.quadraticCurveTo(E[0] - side * 32, E[1] + 30, E[0] - side * 18, E[1] - 10);
  dp.closePath();
  ctx.fillStyle = vg(ctx, low - 20, low + 108, C.robe, C.robeD); ctx.fill(dp);
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.stroke(dp);
  if (q > 0) { ctx.beginPath(); ctx.moveTo(lerp(E[0], W[0], 0.4), low + 10); ctx.quadraticCurveTo(lerp(E[0], W[0], 0.5) + sw * 0.5, low + 60, lerp(E[0], W[0], 0.45) + sw * 0.7, low + 98); ink(ctx, rgba(C.robeD, 0.8), 2.2); }
  tube(ctx, S, E, 66, 56, C.robe, { light: 0.15, dark: -0.25, lw: 3.5, rim: rgba(C.rim, 0.6) });
  tube(ctx, E, W, 56, 62, C.robe, { light: 0.15, dark: -0.25, lw: 3.5, rim: rgba(C.rim, 0.6) });
  // orange cuff band
  const ca = Math.atan2(F[1], F[0]);
  ctx.save(); ctx.translate(W[0], W[1]); ctx.rotate(ca + Math.PI / 2);
  ctx.beginPath(); ctx.rect(-32, -6, 64, 12); ctx.fillStyle = vg(ctx, -6, 6, C.hakamaL, C.hakamaD); ctx.fill(); ink(ctx, C.ink, 2.5);
  ctx.restore();
  if (hand) {
    const hx = W[0] + F[0] * 20, hy = W[1] + F[1] * 20;
    ctx.beginPath(); ctx.ellipse(hx, hy, 19, 17, ca, 0, TAU);
    const g = ctx.createRadialGradient(hx - 6, hy - 6, 2, hx, hy, 20); g.addColorStop(0, C.skinL); g.addColorStop(1, C.skinD);
    ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 3);
    ctx.beginPath(); ctx.ellipse(hx - F[1] * side * 15, hy + F[0] * side * 15, 7, 11, ca, 0, TAU);
    ctx.fillStyle = C.skin; ctx.fill(); ink(ctx, C.ink, 2);
    ctx.beginPath(); for (let i = -1; i <= 1; i++) { const kx = hx + F[0] * 10 - F[1] * i * 8, ky = hy + F[1] * 10 + F[0] * i * 8; ctx.moveTo(kx, ky); ctx.lineTo(kx + F[0] * 8, ky + F[1] * 8); } ink(ctx, rgba(C.skinD, 0.8), 1.6);
  }
}

function drawFan(ctx, x, y, a, q, t, hp, glowK) {
  // hauchiwa: nine black-and-white feathers fanned like a leaf on a lacquered handle
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  // handle (pointing down from the grip, +y local)
  ctx.beginPath(); ctx.rect(-6, -10, 12, 60); ctx.fillStyle = hg(ctx, -6, 6, '#e8463a', '#6a0e0e'); ctx.fill(); ink(ctx, C.ink, 2.5);
  for (const yy of [0, 30]) { ctx.beginPath(); ctx.rect(-8, yy, 16, 6); ctx.fillStyle = C.gold; ctx.fill(); ink(ctx, C.ink, 1.5); }
  // tassel
  const ts = Math.sin(t * 3) * 6;
  ctx.beginPath(); ctx.moveTo(0, 50); ctx.quadraticCurveTo(ts * 0.5, 66, ts, 86); ink(ctx, C.ink, 7); ink(ctx, C.gold, 4);
  ctx.beginPath(); ctx.moveTo(ts - 6, 80); ctx.lineTo(ts, 104); ctx.lineTo(ts + 6, 80); ctx.closePath(); ctx.fillStyle = '#c8202a'; ctx.fill(); ink(ctx, C.ink, 1.6);
  // feathers (up, -y local)
  const fp = new Path2D(), fw = new Path2D();
  for (let i = 0; i < 9; i++) {
    if (hp < 0.4 && i === 7) continue;
    const u = i / 8, fa = -Math.PI / 2 + (u - 0.5) * 1.5 + Math.sin(t * 3 + i) * 0.02;
    const l = 130 - Math.abs(u - 0.5) * 60;
    featherPath(i % 2 ? fw : fp, 0, -14, fa, l, 20);
  }
  ctx.fillStyle = vg(ctx, -150, 0, C.featherL, C.featherD); ctx.fill(fp);
  ctx.fillStyle = vg(ctx, -150, 0, '#ffffff', '#b8b4c4'); ctx.fill(fw);
  if (glowK > 0.02) { ctx.fillStyle = rgba('#bfe8ff', 0.4 * glowK); ctx.fill(fp); ctx.fill(fw); }
  ctx.lineWidth = 2.5; ctx.strokeStyle = C.ink; ctx.stroke(fp); ctx.stroke(fw);
  if (q > 0) {
    ctx.beginPath();
    for (let i = 0; i < 9; i++) { const u = i / 8, fa = -Math.PI / 2 + (u - 0.5) * 1.5, l = (130 - Math.abs(u - 0.5) * 60) * 0.92; ctx.moveTo(0, -14); ctx.lineTo(Math.cos(fa) * l, -14 + Math.sin(fa) * l); }
    ink(ctx, rgba('#888', 0.8), 1.4);
  }
  // gold boss
  ctx.beginPath(); ctx.arc(0, -12, 12, 0, TAU); ctx.fillStyle = (() => { const g = ctx.createRadialGradient(-4, -16, 1, 0, -12, 12); g.addColorStop(0, '#fff2b0'); g.addColorStop(1, C.goldD); return g; })();
  ctx.fill(); ink(ctx, C.ink, 2.4);
  ctx.restore();
}

// --------------------------------------------------------------------------- head

function drawHairBack(ctx, t, wind, P, q) {
  // long white mane flowing behind the head and down the back
  const n = 11;
  const g = ctx.createLinearGradient(0, -100, 0, 160);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, C.hairD);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), a = lerp(Math.PI * 0.95, Math.PI * 0.05, u) + Math.PI; // over the top
    const side = u < 0.5 ? -1 : 1, edge = Math.abs(u - 0.5) * 2;
    const sw = Math.sin(t * 1.7 + i) * 6 + wind * 16 * (0.3 + edge);
    const bx = Math.cos(a) * 60, by = Math.sin(a) * 60;
    const tx = side * (80 + edge * 60) + sw, ty = -40 + edge * 190 + P.heat * -30 * (1 - edge);
    ctx.beginPath();
    ctx.moveTo(bx - 20, by);
    ctx.quadraticCurveTo(bx + side * 40 + sw * 0.4, by - 30 + edge * 60, tx, ty);
    ctx.quadraticCurveTo(bx + side * 20 + sw * 0.3, by + edge * 60, bx + 20, by + 10);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 2.6);
  }
}

function drawFace(ctx, s, P, q, t, glowA, defK) {
  const hit = s.action === 'hit' && s.actionT < 0.7;
  const defeated = s.action === 'defeat' && s.actionT > 0.35;
  // ears
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 64, 2, 13, 22, side * 0.2, 0, TAU);
    ctx.fillStyle = C.skin; ctx.fill(); ink(ctx, C.ink, 3);
  }
  // face
  const fp = new Path2D();
  fp.moveTo(0, -68);
  fp.bezierCurveTo(46, -68, 64, -40, 64, -4);
  fp.bezierCurveTo(64, 34, 44, 64, 0, 70);
  fp.bezierCurveTo(-44, 64, -64, 34, -64, -4);
  fp.bezierCurveTo(-64, -40, -46, -68, 0, -68);
  fp.closePath();
  const g = ctx.createRadialGradient(-20, -26, 6, 0, 0, 80);
  g.addColorStop(0, C.skinL); g.addColorStop(0.55, mix(C.skin, '#8a0c0c', P.heat * 0.3)); g.addColorStop(1, C.skinD);
  ctx.fillStyle = g; ctx.fill(fp);
  ctx.save(); ctx.clip(fp);
  ctx.fillStyle = hg(ctx, 40, 66, rgba(C.rim, 0), rgba(C.rim, 0.6)); ctx.fillRect(40, -70, 30, 150);
  if (hit) { ctx.fillStyle = rgba('#ffffff', 0.35 * (1 - s.actionT)); ctx.fillRect(-70, -70, 140, 150); }
  // deep wrinkles (wise old sage)
  if (q > 0) {
    ctx.beginPath();
    ctx.moveTo(-34, -52); ctx.quadraticCurveTo(0, -60, 34, -52);
    ctx.moveTo(-26, -44); ctx.quadraticCurveTo(0, -50, 26, -44);
    for (const sd of [-1, 1]) { ctx.moveTo(sd * 46, -6); ctx.quadraticCurveTo(sd * 54, 0, sd * 50, 10); }
    ink(ctx, rgba(C.skinD, 0.55), 2);
  }
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke(fp);
  // eyes
  const eyeY = -20, eyeX = 28;
  const look = { x: s.look.x, y: clamp(s.look.y + P.lookY, -1, 1) };
  if (glowA > 0.05 && q > 0 && !defeated) for (const side of [-1, 1]) glow(ctx, side * eyeX, eyeY, 34, C.eye, 0.35 * glowA);
  for (const side of [-1, 1]) {
    const ex = side * eyeX;
    if (defeated) { eyeShape(ctx, ex, eyeY, 13, 'swirl', C.ink, t * side); continue; }
    if (hit) { eyeShape(ctx, ex, eyeY, 13, 'x', C.ink); continue; }
    if (P.squint > 0.8) { eyeShape(ctx, ex, eyeY + 3, 14, 'happy', C.ink); continue; }
    bossEye(ctx, ex, eyeY, {
      rx: 17, ry: 12 * P.eyeS, iris: mix(C.eye, '#ff6a20', P.heat * 0.5), pupil: 0.38, look,
      lid: Math.max(s.blink, P.lid), squint: P.squint, angle: side * P.bTilt * 0.4, skin: C.skin, ink: C.ink,
    });
  }
  // big white bushy brows that flare outwards
  for (const side of [-1, 1]) {
    const sw = Math.sin(t * 2.2 + side) * 2;
    ctx.save(); ctx.translate(side * 28, -32 - P.brow * 9); ctx.rotate(side * P.bTilt * 0.55);
    ctx.beginPath(); ctx.moveTo(-side * 22, 6);
    for (let i = 0; i <= 5; i++) { const u = i / 5; ctx.lineTo(lerp(-side * 22, side * 46, u) + (i === 5 ? sw : 0), -6 - Math.sin(u * Math.PI) * 8 - (i % 2 ? 0 : 8) + u * 8 - (i === 5 ? 10 : 0)); }
    ctx.quadraticCurveTo(side * 20, 8, -side * 22, 6); ctx.closePath();
    ctx.fillStyle = vg(ctx, -22, 8, '#ffffff', C.hairD); ctx.fill(); ink(ctx, C.ink, 2.2);
    ctx.restore();
  }
  // mustache + beard (beard drawn with mouth)
  const open = clamp(Math.max(P.open, s.talk * 0.75, hit ? 0.3 : 0));
  drawMouth(ctx, s, P, q, open, hit);
  drawBeard(ctx, t, P, q, open);
  // the long nose: pointing up and out (droops when defeated)
  drawNose(ctx, s, P, q, t, defK, hit);
  if (P.tears > 0.05) for (const side of [-1, 1]) {
    const life = (t * 0.9 + (side > 0 ? 0.5 : 0)) % 1;
    drop(ctx, side * 38, eyeY + 14 + life * 50, 5 * Math.min(1, P.tears), 1 - life);
  }
}

function drawNose(ctx, s, P, q, t, defK, hit) {
  const droop = defK * 1.2 + (hit ? 0.3 : 0) + (s.mood === 'sad' || s.mood === 'lose' ? 0.25 * P.k : 0);
  const ang = -0.32 + droop + Math.sin(t * 1.1) * 0.03;
  const len = 112;
  const bx = 0, by = 12;
  const tx = bx + Math.cos(ang) * len, ty = by + Math.sin(ang) * len;
  const cx = bx + Math.cos(ang - 0.08) * len * 0.5, cy = by + Math.sin(ang - 0.08) * len * 0.5;
  const nx = -Math.sin(ang), ny = Math.cos(ang), ca = Math.cos(ang), sa = Math.sin(ang);
  const np = new Path2D();
  np.moveTo(bx + nx * 17, by + ny * 17);
  np.quadraticCurveTo(cx + nx * 14, cy + ny * 14, tx + nx * 7, ty + ny * 7);
  np.arc(tx, ty, 7, Math.atan2(ny, nx), Math.atan2(ny, nx) - Math.PI, true);
  np.quadraticCurveTo(cx - nx * 13, cy - ny * 13, bx - nx * 16, by - ny * 16);
  np.quadraticCurveTo(bx - ca * 12, by - sa * 12, bx + nx * 17, by + ny * 17);
  np.closePath();
  const g = ctx.createLinearGradient(bx - nx * 16, by - ny * 16, bx + nx * 16, by + ny * 16);
  g.addColorStop(0, C.skinL); g.addColorStop(0.45, C.skin); g.addColorStop(1, C.skinD);
  ctx.fillStyle = g; ctx.fill(np);
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.stroke(np);
  // highlight + nostrils + a sticking plaster at low hp
  ctx.beginPath(); ctx.moveTo(bx - nx * 8, by - ny * 8); ctx.quadraticCurveTo(cx - nx * 7, cy - ny * 7, tx - nx * 3 - ca * 6, ty - ny * 3 - sa * 6); ink(ctx, rgba('#ffffff', 0.5), 3);
  ctx.beginPath(); ctx.ellipse(tx - ca * 8 + nx * 4, ty - sa * 8 + ny * 4, 3.5, 2, ang, 0, TAU); ctx.fillStyle = C.skinD; ctx.fill();
  if (s.hp < 0.5) {
    const px = lerp(bx, tx, 0.55), py = lerp(by, ty, 0.55);
    ctx.save(); ctx.translate(px, py); ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = '#f4e2bd'; ctx.fillRect(-16, -6, 32, 12); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.strokeRect(-16, -6, 32, 12);
    ctx.fillStyle = 'rgba(150,110,70,0.4)'; ctx.fillRect(-5, -4, 10, 8);
    ctx.restore();
  }
}

function drawMouth(ctx, s, P, q, open, hit) {
  const c = hit ? -0.4 : P.curve, sk = P.skew, w = 26, my = 38;
  const ly = my - c * 8 + sk * 4, ry = my - c * 8 - sk * 6;
  const mp = new Path2D();
  mp.moveTo(-w, ly); mp.quadraticCurveTo(0, my + c * 6 - open * 4, w, ry);
  mp.quadraticCurveTo(0, my + c * 10 + 3 + open * 34, -w, ly); mp.closePath();
  ctx.fillStyle = '#3a0a10'; ctx.fill(mp);
  if (open > 0.1) {
    ctx.save(); ctx.clip(mp);
    ctx.beginPath(); ctx.ellipse(0, my + c * 10 + open * 28, 14, 8, 0, 0, TAU); ctx.fillStyle = '#e0707a'; ctx.fill();
    ctx.fillStyle = '#fff8e8'; ctx.fillRect(-w, my - 12 + c * 2, w * 2, 8);
    ctx.restore();
  }
  ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke(mp);
}

function drawBeard(ctx, t, P, q, open) {
  const sw = Math.sin(t * 1.5) * 5;
  // mustache sweeping out
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, 26);
    ctx.quadraticCurveTo(side * 34, 18, side * 58 + sw * 0.4, 36 + P.curve * -6);
    ctx.quadraticCurveTo(side * 74 + sw, 52, side * 66 + sw, 66);
    ctx.quadraticCurveTo(side * 54, 42, side * 20, 36);
    ctx.quadraticCurveTo(side * 8, 34, 0, 26); ctx.closePath();
    ctx.fillStyle = vg(ctx, 20, 66, '#ffffff', C.hairD); ctx.fill(); ink(ctx, C.ink, 2.2);
  }
  // long beard below the mouth
  const y0 = 54 + open * 24;
  ctx.beginPath(); ctx.moveTo(-32, y0 - 10);
  ctx.quadraticCurveTo(-40, y0 + 40, -10 + sw, y0 + 80);
  ctx.lineTo(sw * 1.2, y0 + 96);
  ctx.lineTo(9 + sw, y0 + 78);
  ctx.quadraticCurveTo(40, y0 + 40, 32, y0 - 10);
  ctx.quadraticCurveTo(0, y0 + 4, -40, y0 - 10); ctx.closePath();
  ctx.fillStyle = vg(ctx, y0, y0 + 140, '#ffffff', C.hairD); ctx.fill(); ink(ctx, C.ink, 2.4);
  if (q > 0) {
    ctx.beginPath();
    for (const x of [-20, -7, 7, 20]) { ctx.moveTo(x, y0 + 4); ctx.quadraticCurveTo(x * 1.2 + sw * 0.4, y0 + 40, x * 0.3 + sw, y0 + 76); }
    ink(ctx, rgba(C.hairD, 0.9), 1.4);
  }
}

function drawTokin(ctx, t, q) {
  // small black pleated cap on the forehead, tied with a cord
  ctx.save(); ctx.translate(0, -70);
  ctx.beginPath(); ctx.moveTo(-26, 4); ctx.lineTo(-20, -18); ctx.lineTo(-8, -28); ctx.lineTo(8, -28); ctx.lineTo(20, -18); ctx.lineTo(26, 4); ctx.closePath();
  ctx.fillStyle = vg(ctx, -28, 4, C.capL, C.cap); ctx.fill(); ink(ctx, C.ink, 3);
  ctx.beginPath(); for (const x of [-12, 0, 12]) { ctx.moveTo(x * 0.7, -27); ctx.lineTo(x * 1.3, 3); } ink(ctx, rgba('#8a8396', 0.7), 1.6);
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-60, -50); ctx.quadraticCurveTo(0, -64, 60, -50); ink(ctx, C.ink, 5); ink(ctx, '#2a2632', 2.5);
}

// --------------------------------------------------------------------------- effects

function drawGust(ctx, k, t, q) {
  if (k <= 0 || k >= 1) return;
  const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  ctx.save(); ctx.globalAlpha *= a;
  const x0 = 180 + easeOut(k) * 420;
  // stylised wind curls
  for (let i = 0; i < 4; i++) {
    const y = -460 + i * 110 + Math.sin(t * 3 + i) * 10, r = 30 + i * 6;
    ctx.beginPath(); curl(ctx, x0 - i * 40, y, r, 1);
    ink(ctx, rgba('#ffffff', 0.85), 9 - i); ink(ctx, rgba('#bfe0ff', 0.9), 3);
  }
  streaks(ctx, 77, 120, -560, 120 + 700 * easeOut(k), -60, q > 0 ? 18 : 8, t * 2, 1, '#ffffff', 2);
  // maple leaves whirling in the gust (and loose digits)
  if (q > 0) for (let i = 0; i < 10; i++) {
    const R = rng(900 + i), kk = clamp(k * 1.2 - R() * 0.2);
    const x = 160 + kk * (520 + R() * 260), y = -100 - R() * 420 + Math.sin(kk * 9 + i) * 40;
    leaf(ctx, x, y, 12 + R() * 8, t * 6 + i, i % 3 ? C.leaf : C.leafL);
  }
  for (let i = 0; i < 3; i++) glowDigit(ctx, [3, 6, 9][i], x0 - 80 + i * 60, -380 + i * 90 + Math.sin(t * 4 + i) * 20, 30, '#fff2c0', 0.8);
  ctx.restore();
}

function leaf(ctx, x, y, r, rot, c) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.55;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + 0.27) * r * 0.45, Math.sin(a + 0.27) * r * 0.45);
  }
  ctx.lineTo(0, r * 0.4); ctx.closePath();
  ctx.fillStyle = c; ctx.fill(); ink(ctx, rgba(C.ink, 0.7), 1.2);
  ctx.restore();
}

function drawLooseFeathers(ctx, s, t, n, seed, k = -1) {
  for (let i = 0; i < n; i++) {
    const R = rng(seed + i), ph = R();
    const life = k >= 0 ? clamp(k * 1.1 - ph * 0.15) : (t * 0.22 + ph) % 1;
    const x = (R() - 0.5) * 520 + Math.sin(life * 8 + i) * 30, y = -560 + life * 560;
    const a = Math.sin(life * 6 + i) * 0.9 + 0.4;
    ctx.save(); ctx.globalAlpha *= bump(life);
    const p = new Path2D(); featherPath(p, x, y, a, 34, 8);
    ctx.fillStyle = C.feather; ctx.fill(p); ctx.lineWidth = 1.5; ctx.strokeStyle = C.featherL; ctx.stroke(p);
    ctx.restore();
  }
}

// --------------------------------------------------------------------------- main

function draw(ctx, s) {
  const t = s.t, q = s.quality;
  const P = blendPose(s, POSES);
  const hit = hitFx(s, 1);
  const tAtk = actT(s, 'attack'), tBow = actT(s, 'bow'), tCheer = actT(s, 'cheer'), tPlace = actT(s, 'place');
  const tEnter = actT(s, 'enter'), tDef = actT(s, 'defeat');
  const defK = tDef >= 0 ? easeInOut(win(tDef, 0, 0.7)) : 0;
  const glowA = (0.6 + 0.4 * P.glow) * flicker(s, 9) * (1 - defK);

  let crouch = P.crouch, lean = P.lean, jump = 0, dropY = 0, lift = 0;
  let shL = P.shL, elL = P.elL, shR = P.shR, elR = P.elR, fanA = P.fan, cover = P.cover;
  if (P.bounce > 0) jump += Math.abs(Math.sin(t * 5)) * 10 * P.bounce;
  const br = s.breath * 3;
  let flap = Math.sin(t * 1.4) * 0.12 + (P.heat > 0.5 ? Math.sin(t * 9) * 0.08 : 0);
  let wind = Math.sin(t * 0.8) * 0.4;
  let gustK = -1, atkGlow = 0, bowK = 0, nod = 0, gustLean = 0;
  if (tAtk >= 0) {
    const a = tAtk;
    shR = keys(a, [[0, shR], [0.3, 2.9], [0.45, 3.0], [0.55, 1.4], [0.85, 1.4], [1, P.shR]]);
    elR = keys(a, [[0, elR], [0.3, 0.9], [0.45, 1.1], [0.55, 0.0], [0.85, 0.0], [1, P.elR]]);
    fanA = keys(a, [[0, fanA], [0.3, -1.1], [0.45, -1.4], [0.55, 1.3], [0.85, 1.3], [1, P.fan]]);
    lean += keys(a, [[0, 0], [0.3, 0.1], [0.45, 0.12], [0.55, -0.1], [0.85, -0.08], [1, 0]]);
    flap += keys(a, [[0, 0], [0.3, 0.8], [0.45, 1.0], [0.55, -0.6], [0.7, 0.3], [1, 0]]);
    atkGlow = bump(win(a, 0.15, 0.6));
    gustK = a >= 0.5 ? win(a, 0.5, 1) : -1;
    gustLean = bump(win(a, 0.5, 1));
    const roar = bump(win(a, 0.25, 0.95));
    P.open = Math.max(P.open, roar); P.brow = lerp(P.brow, -0.6, roar); P.bTilt = lerp(P.bTilt, 0.6, roar);
    P.lid = lerp(P.lid, 0.1, roar); P.squint = 0; P.curve = lerp(P.curve, -0.3, roar); cover = 0;
    P.wing = lerp(P.wing, 0.6, roar); P.spread = lerp(P.spread, 1, roar);
  }
  if (hit.k > 0) { flap += Math.sin(hit.t * 25) * 0.3 * (1 - hit.t); }
  if (tCheer >= 0) {
    const k = bump(tCheer);
    jump += Math.sin(win(tCheer, 0.1, 0.9) * Math.PI) * 110;
    shL = lerp(shL, 2.6, k); elL = lerp(elL, 0.3, k); shR = lerp(shR, 2.7, k); elR = lerp(elR, 0.3, k); fanA = lerp(fanA, 0, k);
    flap += Math.sin(tCheer * TAU * 2) * 0.7 * k; P.spread = lerp(P.spread, 1, k);
  }
  if (tBow >= 0) {
    bowK = tBow < 0.35 ? easeInOut(tBow / 0.35) : tBow > 0.7 ? 1 - easeInOut((tBow - 0.7) / 0.3) : 1;
    shL = lerp(shL, 0.15, bowK); elL = lerp(elL, 0.5, bowK); shR = lerp(shR, 0.2, bowK); elR = lerp(elR, 0.8, bowK); crouch += bowK * 10;
    P.wing = lerp(P.wing, -0.2, bowK); cover = lerp(cover, 0, bowK);
  }
  if (tPlace >= 0) {
    const k = bump(tPlace);
    shR = lerp(shR, 1.3, k); elR = lerp(elR, 1.2, k); fanA = lerp(fanA, 0.8, k);
    nod = bump(win(tPlace, 0.2, 0.8)) * 10;
  }
  if (tEnter >= 0) {
    const k = win(tEnter, 0, 0.7);
    dropY = -820 * Math.pow(1 - easeOut(k), 1.4);
    flap += tEnter < 0.75 ? Math.sin(tEnter * 30) * 0.8 : 0;
    P.spread = lerp(1, P.spread, win(tEnter, 0.7, 1)); P.wing = lerp(0.7, P.wing, win(tEnter, 0.7, 1));
    lift = tEnter < 0.7 ? 20 : 0;
    if (tEnter > 0.7) crouch += bump(win(tEnter, 0.7, 1)) * 30;
  }
  if (defK > 0) {
    P.open = lerp(P.open, 0.4, defK); P.curve = lerp(P.curve, -0.7, defK); P.tears = 0; P.squint = 0; P.heat = 0; cover = 0;
    crouch = lerp(crouch, 120, defK); lean = lerp(lean, 0.16, defK);
    shL = lerp(shL, 0.6, defK); elL = lerp(elL, 0.1, defK); shR = lerp(shR, 0.55, defK); elR = lerp(elR, 0.1, defK);
    P.wing = lerp(P.wing, -0.9, defK); P.spread = lerp(P.spread, 0.05, defK); flap *= 1 - defK;
  }
  wind += gustLean * 2;

  ctx.save();
  const shadowK = clamp(1 + dropY / 820);
  contactShadow(ctx, 0, 0, 230 * (0.4 + 0.6 * shadowK), 30, 0.4 * shadowK);
  const fanDropped = defK > 0.25;
  if (fanDropped) {
    const k = easeOutBack(win(tDef, 0.25, 0.65));
    drawFan(ctx, 170, -18 - (1 - k) * 200, lerp(0, 1.5, k), q, t, s.hp, 0);
  }
  ctx.translate(hit.dx, hit.dy - jump + dropY);
  ctx.rotate(hit.rot);
  const hipY = HIP_Y + crouch;

  // wings (behind everything)
  ctx.save(); ctx.translate(0, hipY); ctx.rotate(lean);
  const W1 = drawWing(ctx, -1, s, P, q, t, flap, s.hp, gustLean);
  const W2 = drawWing(ctx, 1, s, P, q, t, flap, s.hp, gustLean);
  ctx.restore();

  // legs + geta
  drawLegs(ctx, s, hipY, defK * 70, q, t, lift);

  ctx.save(); ctx.translate(0, hipY); ctx.rotate(lean);
  const hx = Math.sin(t * 0.8) * 2 + s.look.x * 6, hy = -244 - br + P.hDY + nod + bowK * 60 + defK * 36;
  const hTilt = P.hTilt + bowK * 0.06 + defK * 0.3 + Math.sin(t * 0.7) * 0.02;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hTilt); ctx.scale(HS, HS); drawHairBack(ctx, t, wind, P, q); ctx.restore();
  ctx.save(); ctx.rotate(-lean * 0.5); drawHakama(ctx, s, P, q, t, wind, crouch); ctx.restore();
  drawRobe(ctx, s, P, q, t, br);
  // prayer beads (irataka) around the neck
  ctx.beginPath(); ctx.ellipse(0, -168 - br, 70, 34, 0, 0.15, Math.PI - 0.15);
  ctx.setLineDash([0.1, 16]); ink(ctx, C.ink, 15); ink(ctx, '#8a4a2a', 11); ctx.setLineDash([]);
  drawBonten(ctx, s, q, t, br, 1 + Math.abs(wind));
  const SL = [-92, -164 - br], SR = [92, -164 - br];
  const AL = arm(SL, -1, shL + Math.sin(t * 1.3) * 0.03, elL, UARM, FARM);
  const AR = arm(SR, 1, shR + Math.sin(t * 1.3 + 1) * 0.03, elR, UARM, FARM);
  drawSleeveArm(ctx, AL, -1, q, t, wind, true);
  // head
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(hTilt); ctx.scale(HS, HS);
  drawFace(ctx, s, P, q, t, glowA, defK);
  drawTokin(ctx, t, q);
  angerMark(ctx, 58, -60, 22, P.heat * (0.7 + 0.3 * Math.sin(t * 8)));
  if (s.hp < 0.35 && defK === 0) drop(ctx, 62, -30 + ((t * 0.7) % 1) * 30, 5, 1 - ((t * 0.7) % 1));
  if (defK > 0.55) dizzy(ctx, 0, -110, 80, t, win(defK, 0.55, 1));
  ctx.restore();
  // fan arm (fan covers the mouth when taunting)
  let fx = AR.W[0] + AR.F[0] * 16, fy = AR.W[1] + AR.F[1] * 16;
  let fa = fanA;
  if (cover > 0.01) {
    // slide the fan in front of the lower face
    const tx = hx + 10 * HS, ty = hy + 150 * HS;
    fx = lerp(fx, tx, cover); fy = lerp(fy, ty, cover); fa = lerp(fa, -0.12, cover);
  }
  drawSleeveArm(ctx, AR, 1, q, t, wind, false);
  if (!fanDropped) {
    if (tAtk >= 0.42 && tAtk < 0.62) {
      const k = win(tAtk, 0.42, 0.62);
      ctx.save(); ctx.globalAlpha *= bump(k);
      ctx.beginPath(); ctx.arc(SR[0], SR[1], 250, -2.2 + k * 0.6, -2.2 + k * 2.4);
      ink(ctx, rgba('#ffffff', 0.4), 40); ink(ctx, rgba('#ffffff', 0.8), 8);
      ctx.restore();
    }
    drawFan(ctx, fx, fy, fa, q, t, s.hp, atkGlow);
  }
  // hand on the fan handle
  const hxF = fx, hyF = fy;
  ctx.beginPath(); ctx.ellipse(hxF, hyF + 8, 17, 15, 0, 0, TAU);
  ctx.fillStyle = (() => { const g = ctx.createRadialGradient(hxF - 6, hyF, 2, hxF, hyF + 8, 20); g.addColorStop(0, C.skinL); g.addColorStop(1, C.skinD); return g; })();
  ctx.fill(); ink(ctx, C.ink, 3);
  if (tPlace >= 0) {
    const k = bump(win(tPlace, 0.25, 0.95));
    glow(ctx, fx, fy - 140, 60 * k + 1, '#fff2c0', 0.8 * k);
    glowDigit(ctx, 1 + (Math.floor(t * 0.37) % 9), fx, fy - 150 - 20 * k, 34, '#ffe9a0', k);
  }
  // think: digits float like feathers
  const thinkK = s.mood === 'think' ? P.k : (s.prevMood === 'think' ? 1 - P.k : 0);
  if (thinkK > 0.05) for (let i = 0; i < 3; i++) {
    const life = (t * 0.3 + i / 3) % 1;
    glowDigit(ctx, [1, 4, 7][i], hx - 110 + Math.sin(t * 1.3 + i * 2) * 20, hy - 60 - life * 150, 24, '#ffe9a0', thinkK * bump(life));
  }
  if (tAtk >= 0 && tAtk < 0.55) {
    const k = win(tAtk, 0.15, 0.45);
    glow(ctx, fx, fy - 80, 110 * k + 10, '#dff2ff', 0.8 * k);
    streaks(ctx, 5, fx - 120, fy - 200, fx + 120, fy + 40, 8, t, k * 0.8, '#ffffff', 1.5);
  }
  ctx.restore();

  if (hit.flash > 0) {
    impactFlash(ctx, 20, -470, 180, hit.flash, '#ffd8a0', 12, 7);
    drawLooseFeathers(ctx, s, t, 8, 600, hit.t);
  }
  ctx.restore();

  // world effects
  if (s.hp < 0.35 && q > 0 && defK === 0) drawLooseFeathers(ctx, s, t, 3, 700);
  if (gustK >= 0) drawGust(ctx, gustK, t, q);
  if (tEnter >= 0) {
    drawLooseFeathers(ctx, s, t, q > 0 ? 10 : 4, 800, tEnter);
    if (tEnter > 0.68) { const k = win(tEnter, 0.68, 1); shockRing(ctx, 0, -2, 560, k, '#ffe0b0', 12); for (let i = 0; i < 6; i++) puff(ctx, (i - 2.5) * 70 * (1 + k), -20 - k * 50, 36 + k * 50, '#8a7a70', 0.5 * (1 - k)); }
  }
  if (defK > 0) drawLooseFeathers(ctx, s, t, q > 0 ? 12 : 5, 900, win(tDef, 0, 1));
}

export default {
  id: 'tengu',
  name: L('Tengu Master', 'Tengumästaren'),
  title: L('Long-Nosed Sage of the Dusk Mountain', 'Skymningsbergets långnästa vise'),
  bio: L(
    'High in the cedar forests the Tengu Master trains mountain monks in swordplay, sutras and, above all, Sudoku. One wave of his nine-feather fan can blow the numbers clean off a grid, and his nose grows a little longer every time he is right.',
    'Högt uppe i cederskogarna tränar Tengumästaren bergsmunkar i svärdskonst, sutror och framför allt sudoku. Ett enda svep med hans niofjädrade solfjäder kan blåsa bort siffrorna från ett rutnät, och hans näsa blir lite längre varje gång han har rätt.',
  ),
  lines: {
    greet: {
      en: ['Hmph. Another pupil climbs my mountain.', 'Bow, young one. The lesson begins at dusk.', 'Nine feathers on my fan, nine numbers in a row. Coincidence? Never.', 'You smell of hurry. Sudoku punishes hurry.', 'Show me what the garden taught you.'],
      sv: ['Hmpf. Ännu en lärjunge klättrar upp på mitt berg.', 'Buga, unga vän. Lektionen börjar i skymningen.', 'Nio fjädrar på min solfjäder, nio siffror i en rad. En slump? Aldrig.', 'Du luktar brådska. Sudoku straffar brådska.', 'Visa mig vad trädgården har lärt dig.'],
    },
    cheer: {
      en: ['Hm. Acceptable form.', 'The row is complete. The student is not. Yet.', 'Good. Your mind moves like a leaf on still water.', 'Even an old crow must nod at that.'],
      sv: ['Hm. Godtagbar form.', 'Raden är fullständig. Eleven är det inte. Än.', 'Bra. Ditt sinne rör sig som ett löv på stilla vatten.', 'Till och med en gammal kråka måste nicka åt det där.'],
    },
    worried: {
      en: ['Wrong! A falling leaf thinks more clearly.', 'Breathe. Then look again, foolish pupil.', 'My nose twitches. It smells a mistake.', 'A tengu never guesses. Neither should you.'],
      sv: ['Fel! Ett fallande löv tänker klarare.', 'Andas. Titta sedan igen, dåraktiga lärjunge.', 'Min näsa rycker. Den luktar ett misstag.', 'En tengu gissar aldrig. Det ska inte du heller.'],
    },
    hint: {
      en: ['Look at the box where eight numbers whisper. The ninth is shouting.', 'Two cells, two numbers, one pair. Remove them from the rest.', 'When a number may only live in one row of a box, it rules that row.', 'Patience. The answer is already on the board, like the moon in a pond.'],
      sv: ['Titta på rutan där åtta siffror viskar. Den nionde ropar.', 'Två celler, två siffror, ett par. Stryk dem från de andra.', 'När en siffra bara kan bo i en rad i en ruta, styr den den raden.', 'Tålamod. Svaret finns redan på brädet, som månen i en damm.'],
    },
    taunt: {
      en: ['Ho ho ho! Feel the wind of wisdom!', 'Too slow! My feathers solve faster than your fingers.', 'Shall I fan away your numbers? Whoosh!', 'A thousand years of practice, little sparrow.', 'My nose grows with every correct answer. Look at it!'],
      sv: ['Ho ho ho! Känn visdomens vind!', 'För långsamt! Mina fjädrar löser fortare än dina fingrar.', 'Ska jag fläkta bort dina siffror? Svisch!', 'Tusen års träning, lilla sparv.', 'Min näsa växer för varje rätt svar. Titta på den!'],
    },
    lose: {
      en: ['The pupil… has surpassed the master.', 'My feathers are ruffled. And so is my pride.', 'A fine victory. I bow — carefully, mind the nose.', 'Go, and take the wind with you.', 'Hmph. I let you win. Mostly. Not really.'],
      sv: ['Lärjungen… har överträffat mästaren.', 'Mina fjädrar är rufsiga. Och det är min stolthet också.', 'En fin seger. Jag bugar — försiktigt, akta näsan.', 'Gå, och ta vinden med dig.', 'Hmpf. Jag lät dig vinna. Nästan. Inte alls egentligen.'],
    },
    win: {
      en: ['Ho ho! Back to the bottom of the mountain!', 'The lesson is over. You failed it.', 'Even the crows are laughing.', 'Return when your mind is as sharp as my nose.'],
      sv: ['Ho ho! Tillbaka till bergets fot med dig!', 'Lektionen är slut. Du blev underkänd.', 'Till och med kråkorna skrattar.', 'Kom tillbaka när ditt sinne är lika vasst som min näsa.'],
    },
  },
  color: '#c8302a',
  boss: true,
  scene: 'garden',
  height: 640,
  width: 640,
  head: { x: 0, y: -506, r: 92 },
  draw,
};
