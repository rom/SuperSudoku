// Ryujin — the Dragon King of the Sea, megaboss of level 40 (cosmic lounge).
// A majestic serpentine eastern dragon coiled upward out of swirling clouds: iridescent
// teal-and-gold scales, a golden belly, a flame-like dorsal crest, branching golden antlers,
// a flowing mane and long whiskers, glowing eyes, and the Tide Pearl held in one claw.
import {
  TAU, clamp, lerp, easeOut, easeIn, easeInOut, easeOutBack, bump, rng, mix, shade, rgba,
  contactShadow, glow,
} from '../kit.js';
import {
  L, blendPose, actT, win, keys, hitFx, ink, pathCrack, impactFlash, puff, twinkle, shockRing, flicker,
  tube, glowDigit, angerMark, drop, dizzy, eyeShape, bossEye, bolt, cloud, sparks, curl,
} from './_kitBoss.js';

const C = {
  scale: '#1f9a8e', scaleL: '#6ff0d0', scaleD: '#0a3a44', deep: '#08222c', ink: '#06141a',
  belly: '#f2c650', bellyL: '#fff0a8', bellyD: '#9a6a14', fin: '#ff6a3a', finL: '#ffc06a', finD: '#8a1e14',
  mane: '#fbf6ea', maneD: '#3fb0a8', maneT: '#ffcf6a', maneX: '#155a66', horn: '#f2d27a', hornD: '#8a6a24',
  eye: '#ffd84a', pearl: '#e8f4ff', pearlG: '#9fd8ff', aura: '#ffd86a', cosmic: '#b48cff',
  cloudT: '#fff6e6', cloudB: '#8c7ac8', bolt: '#bfe8ff', mouth: '#4a0a18', tongue: '#e0506a', tooth: '#fffbe8',
};

// rear: neck height; amp: coil swing; hTilt; jaw; brow/bTilt/lid/squint/eyeS; claw (pearl arm raise); open hand
const POSES = {
  idle: { rear: 0, amp: 1, sway: 1, hTilt: 0, hDX: 0, hDY: 0, jaw: 0.1, curve: 0.1, brow: 0, bTilt: 0.3,
    lid: 0.25, squint: 0, eyeS: 1, claw: 0, open: 0.4, aura: 1, whisk: 1, tears: 0, heat: 0, lookY: 0, glowP: 1, bounce: 0 },
  think: { rear: -10, hTilt: -0.12, hDX: -10, jaw: 0, brow: 0.4, bTilt: 0, lid: 0.45, claw: 0.6, lookY: -0.7, whisk: 0.6, glowP: 1.3 },
  happy: { rear: 20, amp: 1.1, hTilt: 0.08, jaw: 0.55, curve: 1, brow: 0.6, bTilt: -0.05, lid: 0, squint: 0.9,
    claw: 0.4, open: 1, aura: 1.3, bounce: 1, glowP: 1.3 },
  sad: { rear: -50, amp: 0.8, sway: 0.5, hTilt: -0.12, hDY: 30, jaw: 0.05, curve: -0.8, brow: 0.3, bTilt: -0.5,
    lid: 0.55, claw: -0.4, open: 0.1, aura: 0.6, whisk: 0.4, tears: 1, lookY: 0.6, glowP: 0.6 },
  angry: { rear: 10, amp: 1.2, sway: 1.6, jaw: 0.5, curve: -0.6, brow: -0.6, bTilt: 0.6, lid: 0.1, claw: 0.3,
    open: 1, aura: 1.5, whisk: 1.8, heat: 1, glowP: 1.4 },
  taunt: { rear: 6, hTilt: 0.14, hDX: 10, jaw: 0.25, curve: 0.7, brow: 0.5, bTilt: 0.4, lid: 0.45, squint: 0.3,
    claw: 0.8, aura: 1.2, glowP: 1.5 },
  surprised: { rear: 34, amp: 1.1, hDY: -14, jaw: 0.75, curve: 0, brow: 1, bTilt: -0.1, lid: 0, eyeS: 1.3,
    claw: 0.2, open: 1, aura: 1.4, whisk: 1.5 },
  win: { rear: 40, amp: 1.2, hTilt: -0.06, jaw: 0.9, curve: 1, brow: 0.8, lid: 0, squint: 1, claw: 1, open: 1,
    aura: 1.7, bounce: 1.3, glowP: 1.8, whisk: 1.4 },
  lose: { rear: -80, amp: 0.7, sway: 0.4, hTilt: 0.16, hDY: 40, jaw: 0.4, curve: -1, brow: 0.45, bTilt: -0.55,
    lid: 0.6, claw: -0.6, open: 0, aura: 0.35, whisk: 0.3, tears: 1.6, lookY: 0.8, glowP: 0.4 },
};

const N = 56;

function vg(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

// --------------------------------------------------------------------------- body

const wid0 = (u) => (u < 0.3 ? lerp(16, 104, Math.pow(u / 0.3, 0.7)) : lerp(104, 78, (u - 0.3) / 0.7)) / 2;

/** Spine of the coiled body: returns arrays of points, widths and depth (-1 back .. 1 front). */
function buildSpine(s, P, t, coilK, riseK) {
  const pts = [], wid = [], dep = [];
  const top = -440 - P.rear * 1.2;
  const ph = t * 0.55;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const turns = 2.35;
    const a = u * turns * Math.PI * 2 + ph * 0.5 + 0.6;
    const amp = (175 - u * 95) * P.amp * coilK + Math.sin(t * 1.3 + u * 5) * 6 * P.sway;
    let x = Math.sin(a) * amp + Math.sin(t * 0.9 + u * 3) * 10 * P.sway;
    const d = Math.cos(a);
    let y = lerp(-40, top, Math.pow(u, 0.92)) * riseK + d * 88 * (1 - u * 0.55);
    y = Math.min(y, -16 - wid0(u) * 0.3);
    // neck straightens towards the head
    const nk = clamp((u - 0.82) / 0.18);
    x = lerp(x, P.hDX * 0.6, nk * nk);
    pts.push([x, y]);
    const w = u < 0.3 ? lerp(16, 104, Math.pow(u / 0.3, 0.7)) : lerp(104, 78, (u - 0.3) / 0.7);
    wid.push(w * (0.92 + d * 0.08));
    dep.push(d * (1 - nk) + nk);
  }
  return { pts, wid, dep };
}

function edges(pts, wid) {
  const Lp = [], Rp = [], nrm = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = wid[i] / 2;
    Lp.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    Rp.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
    nrm.push([-dy, dx]);
  }
  return { Lp, Rp, nrm };
}

const NB = 6, SEGCOL = [];
for (let k = 0; k < NB; k++) {
  const d = k / (NB - 1); // 0 back .. 1 front
  SEGCOL.push({
    body: mix(C.deep, C.scale, 0.3 + d * 0.7),
    hi: mix(C.scaleD, C.scaleL, 0.25 + d * 0.75),
    belly: mix(C.bellyD, C.belly, 0.25 + d * 0.75),
  });
}

/**
 * Coiled body drawn in two depth groups (back half-turns, then front half-turns). Within a group
 * the half-turns do not overlap, so all segments of a group are batched into a few paths.
 */
function drawBody(ctx, s, P, q, t, sp, hpCrack, flashK) {
  const { pts, wid, dep } = sp;
  const { Lp, Rp, nrm } = edges(pts, wid);
  const n = pts.length - 1;
  const lp = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
  for (const front of [false, true]) {
    const body = [], belly = [], hi = [];
    for (let k = 0; k < NB; k++) { body.push(new Path2D()); belly.push(new Path2D()); hi.push(new Path2D()); }
    const edge = new Path2D(), plates = new Path2D(), scales = new Path2D(), fins = new Path2D(), shadeP = new Path2D(), cracks = new Path2D(), scorch = new Path2D();
    let any = false;
    for (let i = 0; i < n; i++) {
      const dm = (dep[i] + dep[i + 1]) / 2;
      if ((dm >= 0) !== front) continue;
      any = true;
      const d = clamp(dm * 0.5 + 0.5), b = Math.min(NB - 1, Math.round(d * (NB - 1)));
      const j = i + 1;
      const ex = (pts[j][0] - pts[i][0]) * 0.15, ey = (pts[j][1] - pts[i][1]) * 0.15;
      const bp = body[b];
      bp.moveTo(Lp[i][0] - ex, Lp[i][1] - ey); bp.lineTo(Lp[j][0] + ex, Lp[j][1] + ey);
      bp.lineTo(Rp[j][0] + ex, Rp[j][1] + ey); bp.lineTo(Rp[i][0] - ex, Rp[i][1] - ey); bp.closePath();
      const bi = lp(Rp[i], pts[i], 0.45), bj = lp(Rp[j], pts[j], 0.45);
      const be = belly[b];
      be.moveTo(Rp[i][0] - ex, Rp[i][1] - ey); be.lineTo(Rp[j][0] + ex, Rp[j][1] + ey); be.lineTo(bj[0] + ex, bj[1] + ey); be.lineTo(bi[0] - ex, bi[1] - ey); be.closePath();
      plates.moveTo(Rp[i][0], Rp[i][1]); plates.lineTo(bi[0], bi[1]);
      const h0 = lp(Lp[i], pts[i], 0.38), h1 = lp(Lp[j], pts[j], 0.38);
      hi[b].moveTo(h0[0], h0[1]); hi[b].lineTo(h1[0], h1[1]);
      const s0 = lp(bi, pts[i], 0.25), s1 = lp(bj, pts[j], 0.25);
      shadeP.moveTo(s0[0], s0[1]); shadeP.lineTo(s1[0], s1[1]);
      edge.moveTo(Lp[i][0], Lp[i][1]); edge.lineTo(Lp[j][0], Lp[j][1]);
      edge.moveTo(Rp[i][0], Rp[i][1]); edge.lineTo(Rp[j][0], Rp[j][1]);
      if (q > 0 && d > 0.3) {
        const ang = Math.atan2(pts[j][1] - pts[i][1], pts[j][0] - pts[i][0]);
        for (const f of [0.62, 0.2]) {
          const c = lp(Lp[i], Rp[i], f), c2 = lp(Lp[j], Rp[j], f);
          const cx = (c[0] + c2[0]) / 2, cy = (c[1] + c2[1]) / 2, r = Math.max(5, wid[i] * 0.09);
          scales.moveTo(cx + Math.cos(ang + 1.6) * r, cy + Math.sin(ang + 1.6) * r);
          scales.arc(cx, cy, r, ang + 1.6, ang + 1.6 + Math.PI);
        }
      }
      if (i % 2 === 0 && i > 3 && i < n - 3) {
        const nn = nrm[i], fl = 20 + Math.sin(t * 4 + i) * 5 + wid[i] * 0.14;
        const tx = (Lp[i][0] + Lp[j][0]) / 2 - nn[0] * fl + (pts[j][0] - pts[i][0]) * 0.9, ty = (Lp[i][1] + Lp[j][1]) / 2 - nn[1] * fl + (pts[j][1] - pts[i][1]) * 0.9;
        fins.moveTo(Lp[i][0], Lp[i][1]); fins.quadraticCurveTo((Lp[i][0] + tx) / 2 - nn[0] * 5, (Lp[i][1] + ty) / 2 - nn[1] * 5, tx, ty); fins.lineTo(Lp[j][0], Lp[j][1]); fins.closePath();
      }
      if (hpCrack > 0 && front && i % (hpCrack > 1 ? 3 : 4) === 2 && i > 2) pathCrack(cracks, 40 + i, lerp(pts[i][0], Lp[i][0], 0.3), lerp(pts[i][1], Lp[i][1], 0.3), i * 1.7, wid[i] * 0.75, 2);
      if (s.hp < 0.5 && front && i % 7 === 3 && i > 4 && i < n - 4) {
        // scorched, scale-stripped patches
        const r = wid[i] * (0.22 + (0.5 - s.hp) * 0.4), c = lp(Lp[i], pts[i], 0.55);
        scorch.moveTo(c[0] + r, c[1]); scorch.ellipse(c[0], c[1], r, r * 0.6, Math.atan2(pts[j][1] - pts[i][1], pts[j][0] - pts[i][0]), 0, TAU);
      }
    }
    if (!any) continue;
    ctx.fillStyle = front ? C.fin : C.finD; ctx.fill(fins);
    ctx.lineWidth = 2.2; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.stroke(fins);
    for (let k = 0; k < NB; k++) { ctx.fillStyle = SEGCOL[k].body; ctx.fill(body[k]); }
    for (let k = 0; k < NB; k++) { ctx.fillStyle = SEGCOL[k].belly; ctx.fill(belly[k]); }
    ctx.lineCap = 'round';
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(C.bellyD, 0.9); ctx.stroke(plates);
    ctx.lineWidth = 10; ctx.strokeStyle = rgba(C.deep, front ? 0.35 : 0.2); ctx.stroke(shadeP);
    if (q > 0) { ctx.lineWidth = 2.2; ctx.strokeStyle = rgba(C.scaleL, front ? 0.75 : 0.35); ctx.stroke(scales); }
    for (let k = 0; k < NB; k++) { ctx.lineWidth = 7; ctx.strokeStyle = rgba(SEGCOL[k].hi, 0.75); ctx.stroke(hi[k]); }
    if (s.hp < 0.5) { ctx.fillStyle = 'rgba(30,14,10,0.55)'; ctx.fill(scorch); ctx.lineWidth = 2; ctx.strokeStyle = rgba(C.fin, 0.6); ctx.stroke(scorch); }
    if (hpCrack > 0) { ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke(cracks); ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.stroke(cracks); if (hpCrack > 1) { ctx.lineWidth = 1.4; ctx.strokeStyle = rgba(C.aura, 0.7); ctx.stroke(cracks); } }
    ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke(edge);
  }
  if (flashK > 0) {
    ctx.save(); ctx.globalAlpha *= flashK * 0.6;
    ctx.beginPath(); for (let i = 0; i < pts.length; i++) i ? ctx.lineTo(pts[i][0], pts[i][1]) : ctx.moveTo(pts[i][0], pts[i][1]);
    ink(ctx, '#ffffff', 60); ctx.restore();
  }
}

// --------------------------------------------------------------------------- limbs

function drawClaw(ctx, x, y, ang, open, q, t, side) {
  // four golden talons around a scaly palm
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * (0.35 + open * 0.3) + (i === 0 ? -0.5 : 0);
    const l = i === 0 ? 26 : 36;
    const ex = Math.cos(a) * l, ey = Math.sin(a) * l;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(ex * 0.6 + Math.sin(a) * 6, ey * 0.6 - Math.cos(a) * 6, ex, ey);
    ink(ctx, C.ink, 15); ink(ctx, C.scale, 10);
    // talon
    const ca = a + 0.9 - open * 0.6;
    ctx.beginPath(); ctx.moveTo(ex - Math.sin(a) * 5, ey + Math.cos(a) * 5);
    ctx.quadraticCurveTo(ex + Math.cos(a) * 14, ey + Math.sin(a) * 14, ex + Math.cos(ca) * 18, ey + Math.sin(ca) * 18);
    ctx.lineTo(ex + Math.sin(a) * 5, ey - Math.cos(a) * 5); ctx.closePath();
    ctx.fillStyle = C.horn; ctx.fill(); ink(ctx, C.ink, 2);
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 20, 17, 0, 0, TAU);
  ctx.fillStyle = (() => { const g = ctx.createRadialGradient(-6, -6, 2, 0, 0, 22); g.addColorStop(0, C.scaleL); g.addColorStop(1, C.scaleD); return g; })();
  ctx.fill(); ink(ctx, C.ink, 3);
  ctx.restore();
}

function drawArm(ctx, base, side, raise, q, t, hp) {
  // short dragon foreleg with an elbow fin; returns the claw centre
  const a1 = Math.PI / 2 - side * (0.9 + raise * 0.8);
  const E = [base[0] + Math.cos(a1) * 84, base[1] + Math.sin(a1) * 84];
  const a2 = a1 - side * (1.3 + raise * 0.3);
  const W = [E[0] + Math.cos(a2) * 76, E[1] + Math.sin(a2) * 76];
  tube(ctx, base, E, 44, 34, C.scale, { light: 0.3, rim: rgba(C.scaleL, 0.8), lw: 3.5 });
  // elbow fin
  ctx.beginPath(); ctx.moveTo(E[0], E[1]); ctx.quadraticCurveTo(E[0] + side * 30, E[1] + 20, E[0] + side * 40 + Math.sin(t * 4) * 3, E[1] + 40); ctx.lineTo(E[0] + side * 6, E[1] + 14); ctx.closePath();
  ctx.fillStyle = C.fin; ctx.fill(); ink(ctx, C.ink, 2.2);
  tube(ctx, E, W, 34, 28, C.scale, { light: 0.3, rim: rgba(C.scaleL, 0.8), lw: 3.5 });
  if (q > 0) { ctx.beginPath(); for (let i = 1; i < 4; i++) { const x = lerp(E[0], W[0], i / 4), y = lerp(E[1], W[1], i / 4); ctx.moveTo(x - 8, y - 4); ctx.quadraticCurveTo(x, y + 4, x + 8, y - 4); } ink(ctx, rgba(C.scaleL, 0.6), 1.6); }
  return { W, ang: a2 };
}

function drawPearl(ctx, x, y, r, s, q, t, k) {
  // the Tide Pearl: iridescent, with a flame-like halo; dims and cracks with hp
  const pulse = 0.85 + 0.15 * Math.sin(t * 3);
  const fk = flicker(s, 13);
  if (q > 0) {
    // flame halo (hoshu-no-tama style)
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + i / 12 * Math.PI;
      const rr = r * (1.5 + 0.25 * Math.sin(t * 6 + i * 1.7)) * (i === 6 ? 1.5 : 1);
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr - (i === 6 ? r * 0.6 : 0));
    }
    ctx.closePath();
    ctx.fillStyle = rgba(C.aura, 0.45 * k * fk); ctx.fill();
    ctx.restore();
  }
  glow(ctx, x, y, r * 3.2, C.pearlG, 0.55 * k * pulse * fk);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, C.pearl); g.addColorStop(0.75, mix(C.pearlG, C.cosmic, 0.5 + 0.5 * Math.sin(t))); g.addColorStop(1, '#6a7ab8');
  ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 2.5);
  if (q > 0) {
    // swirl inside
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, t * 1.5, t * 1.5 + 2.4); ink(ctx, rgba('#ffffff', 0.6), 2);
    twinkle(ctx, x - r * 0.35, y - r * 0.4, r * 0.45, '#ffffff', 0.9);
  }
  if (s.hp < 0.4) { ctx.beginPath(); pathCrack(ctx, 61, x + r * 0.2, y - r * 0.9, 1.7, r * 1.3, 1); ink(ctx, rgba('#1a2a40', 0.8), 1.8); }
}

// --------------------------------------------------------------------------- head

function drawMane(ctx, s, P, q, t, wind, hp) {
  // flowing mane: flame tufts behind the head, streaming back and sideways
  const n = 15, R = rng(9);
  const g = ctx.createRadialGradient(0, -20, 40, 0, 0, 210);
  g.addColorStop(0, C.mane); g.addColorStop(0.45, C.maneD); g.addColorStop(0.85, C.maneX); g.addColorStop(1, C.maneT);
  const order = [0, 14, 1, 13, 2, 12, 3, 11, 4, 10, 5, 9, 6, 8, 7];
  for (const i of order) {
    if (hp < 0.3 && (i === 3 || i === 11)) continue; // tattered
    const u = i / (n - 1), a = lerp(2.7, TAU + 0.45, u);
    const edge = Math.abs(u - 0.5) * 2;
    const sw = Math.sin(t * 2 + i * 0.8) * 0.12 * P.whisk + wind * 0.1;
    const rOut = (150 + edge * 50 + (i % 2) * 24) * (0.9 + P.aura * 0.1);
    const ta = a + sw, droop = edge * edge * 30 - edge * 50;
    const tx = Math.cos(ta) * rOut, ty = Math.sin(ta) * rOut + droop;
    const w = 0.24;
    const b1 = [Math.cos(a - w) * 62, Math.sin(a - w) * 62], b2 = [Math.cos(a + w) * 62, Math.sin(a + w) * 62];
    const curl = (u < 0.5 ? 1 : -1) * 0.6;
    ctx.beginPath(); ctx.moveTo(b1[0], b1[1]);
    ctx.quadraticCurveTo(Math.cos(a - w + curl * 0.3) * rOut * 0.7, Math.sin(a - w + curl * 0.3) * rOut * 0.7 + droop * 0.5, tx, ty);
    // curled tip (flame flick)
    ctx.quadraticCurveTo(tx + Math.cos(ta + curl * 3) * 20, ty + Math.sin(ta + curl * 3) * 20, Math.cos(a + w * 0.5) * rOut * 0.75, Math.sin(a + w * 0.5) * rOut * 0.75 + droop * 0.6);
    ctx.quadraticCurveTo(Math.cos(a + w) * rOut * 0.45, Math.sin(a + w) * rOut * 0.45 + droop * 0.3, b2[0], b2[1]);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ink(ctx, C.ink, 3);
    if (q > 0) {
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 70, Math.sin(a) * 70); ctx.quadraticCurveTo(Math.cos(a - 0.1) * rOut * 0.6, Math.sin(a - 0.1) * rOut * 0.6 + droop * 0.4, tx * 0.9, ty * 0.9);
      ink(ctx, rgba('#ffffff', 0.7), 2);
    }
  }
}

function drawAntler(ctx, side, s, q, t, broken) {
  // branching golden antler
  const base = [side * 34, -66];
  const tip = [side * 92, -170];
  const mid = [side * 60, -120];
  const seg = (a, b, w0, w1) => {
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ink(ctx, C.ink, w0 + 5); ink(ctx, C.horn, w0);
    ctx.beginPath(); ctx.moveTo(a[0] - side * w0 * 0.2, a[1]); ctx.lineTo(b[0] - side * w1 * 0.2, b[1]); ink(ctx, rgba('#fff6d0', 0.7), Math.max(2, w1 * 0.3));
  };
  seg(base, mid, 16, 12);
  if (!broken) seg(mid, tip, 12, 7);
  else {
    const e = [lerp(mid[0], tip[0], 0.45), lerp(mid[1], tip[1], 0.45)];
    seg(mid, e, 12, 10);
    // jagged snapped end
    ctx.beginPath(); ctx.moveTo(e[0] - 9, e[1] + 4); ctx.lineTo(e[0] - 4, e[1] - 7); ctx.lineTo(e[0], e[1] + 1); ctx.lineTo(e[0] + 5, e[1] - 9); ctx.lineTo(e[0] + 9, e[1] + 3); ctx.closePath();
    ctx.fillStyle = '#fff2c8'; ctx.fill(); ink(ctx, C.ink, 2.2);
  }
  seg([lerp(base[0], mid[0], 0.5), lerp(base[1], mid[1], 0.5)], [side * 98, -104], 10, 6);
  seg([lerp(mid[0], tip[0], 0.3), lerp(mid[1], tip[1], 0.3)], [side * 40, -168], 9, 5);
  if (!broken) seg([lerp(mid[0], tip[0], 0.7), lerp(mid[1], tip[1], 0.7)], [side * 118, -160], 7, 4);
  for (const p of (broken ? [[side * 98, -104], [side * 40, -168]] : [tip, [side * 98, -104], [side * 40, -168], [side * 118, -160]])) {
    ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, TAU); ctx.fillStyle = C.horn; ctx.fill();
  }
}

function drawWhiskers(ctx, s, P, q, t, wind) {
  // two long barbels from the snout, rippling
  for (const side of [-1, 1]) {
    const pts = [];
    let x = side * 50, y = 50;
    for (let i = 0, nW = (s.hp < 0.3 && side < 0) ? 5 : 9; i < nW; i++) {
      pts.push([x, y]);
      const u = i / 8;
      x += side * (22 - u * 6) + Math.sin(t * 2.4 + i * 0.7 + side) * 6 * P.whisk + wind * 6;
      y += 10 + u * 12 - P.whisk * 3 + Math.cos(t * 2 + i * 0.6) * 4;
    }
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    ink(ctx, C.ink, 9); ink(ctx, C.maneT, 5);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < 5; i++) ctx.lineTo(pts[i][0], pts[i][1] - 1);
    ink(ctx, rgba('#ffffff', 0.6), 1.6);
  }
}

function drawHead(ctx, s, P, q, t, glowA, defK, hitK, wind) {
  const hit = s.action === 'hit' && s.actionT < 0.7;
  const defeated = s.action === 'defeat' && s.actionT > 0.35;
  const jaw = clamp(Math.max(P.jaw, s.talk * 0.6, hit ? 0.4 : 0));
  drawAntler(ctx, -1, s, q, t, s.hp < 0.45);
  drawAntler(ctx, 1, s, q, t, false);
  // side frills (cheek fins)
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 56, -30);
    for (let i = 0; i < 4; i++) {
      const a = -0.6 + i * 0.45 + Math.sin(t * 3 + i) * 0.05;
      ctx.lineTo(side * (76 + Math.cos(a) * 44), Math.sin(a) * 50 - 6);
      ctx.lineTo(side * (70 + Math.cos(a + 0.22) * 18), Math.sin(a + 0.22) * 26);
    }
    ctx.lineTo(side * 50, 40); ctx.closePath();
    ctx.fillStyle = vg(ctx, -50, 50, C.finL, C.fin); ctx.fill(); ink(ctx, C.ink, 2.6);
  }
  // lower jaw (opens downwards)
  const jy = 80 + jaw * 72;
  const jp = new Path2D();
  jp.moveTo(-44, jy - 30); jp.quadraticCurveTo(-48, jy + 2, -16, jy + 14); jp.quadraticCurveTo(0, jy + 18, 16, jy + 14); jp.quadraticCurveTo(48, jy + 2, 44, jy - 30); jp.quadraticCurveTo(0, jy - 8, -44, jy - 30); jp.closePath();
  if (jaw > 0.05) {
    ctx.beginPath(); ctx.moveTo(-46, 62); ctx.quadraticCurveTo(0, 74, 46, 62); ctx.lineTo(40, jy + 2); ctx.quadraticCurveTo(0, jy + 14, -40, jy + 2); ctx.closePath();
    ctx.fillStyle = C.mouth; ctx.fill();
    if (P.heat > 0.3 && q > 0) glow(ctx, 0, (jy + 66) / 2, 60, '#ff9a3a', 0.7 * P.heat);
    ctx.beginPath(); ctx.ellipse(0, jy - 4, 26, 9 + jaw * 6, 0, 0, TAU); ctx.fillStyle = C.tongue; ctx.fill();
    if (jaw > 0.5) { ctx.beginPath(); ctx.moveTo(0, jy - 2); ctx.quadraticCurveTo(8, jy + 18, -4 + Math.sin(t * 12) * 5, jy + 34); ink(ctx, C.tongue, 6); }
  }
  ctx.fillStyle = vg(ctx, 50, jy + 18, C.scale, C.scaleD); ctx.fill(jp);
  ctx.lineWidth = 3.5; ctx.strokeStyle = C.ink; ctx.stroke(jp);
  if (q > 0) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const y = jy - 10 + i * 8; ctx.moveTo(-18 + i * 4, y); ctx.quadraticCurveTo(0, y + 4, 18 - i * 4, y); } ink(ctx, rgba(C.bellyD, 0.8), 1.8); }
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 34, jy - 16); ctx.lineTo(side * 28, jy - 40); ctx.lineTo(side * 22, jy - 12); ctx.closePath();
    ctx.fillStyle = C.tooth; ctx.fill(); ink(ctx, C.ink, 2);
  }
  // chin beard
  const bs = Math.sin(t * 1.6) * 5 + wind * 8;
  ctx.beginPath(); ctx.moveTo(-16, jy + 14); ctx.quadraticCurveTo(-16 + bs * 0.4, jy + 44, bs, jy + 66); ctx.quadraticCurveTo(8 + bs * 0.5, jy + 40, 16, jy + 14); ctx.closePath();
  ctx.fillStyle = vg(ctx, jy, jy + 66, C.mane, C.maneD); ctx.fill(); ink(ctx, C.ink, 2.4);
  // skull + long snout with a flared nose pad
  const hp = new Path2D();
  hp.moveTo(0, -82);
  hp.bezierCurveTo(50, -82, 68, -56, 66, -26);
  hp.bezierCurveTo(64, -6, 44, 6, 42, 20);
  hp.bezierCurveTo(56, 26, 60, 50, 50, 64);
  hp.quadraticCurveTo(0, 78, -50, 64);
  hp.bezierCurveTo(-60, 50, -56, 26, -42, 20);
  hp.bezierCurveTo(-44, 6, -64, -6, -66, -26);
  hp.bezierCurveTo(-68, -56, -50, -82, 0, -82);
  hp.closePath();
  const g = ctx.createRadialGradient(-18, -44, 6, 0, -10, 96);
  g.addColorStop(0, C.scaleL); g.addColorStop(0.5, C.scale); g.addColorStop(1, C.scaleD);
  ctx.fillStyle = g; ctx.fill(hp);
  ctx.save(); ctx.clip(hp);
  if (q > 0) {
    ctx.beginPath();
    for (let r = 0; r < 3; r++) for (let c = -2; c <= 2; c++) { const x = c * 18 + (r % 2) * 9, y = -70 + r * 13; ctx.moveTo(x + 8, y); ctx.arc(x, y, 8, 0, Math.PI); }
    ink(ctx, rgba(C.scaleL, 0.5), 1.8);
  }
  // golden bridge plates down the snout
  ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(0, -14, 14, -8); ctx.lineTo(18, 40); ctx.quadraticCurveTo(0, 46, -18, 40); ctx.closePath();
  ctx.fillStyle = vg(ctx, -10, 44, C.bellyL, C.belly); ctx.fill();
  ctx.beginPath(); for (let i = 0; i < 4; i++) { const y = 2 + i * 11; ctx.moveTo(-15, y); ctx.quadraticCurveTo(0, y + 5, 15, y); } ink(ctx, rgba(C.bellyD, 0.8), 2);
  if (hitK > 0) { ctx.fillStyle = rgba('#ffffff', 0.4 * hitK); ctx.fillRect(-70, -90, 140, 170); }
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke(hp);
  if (s.hp < 0.6) {
    // battle scar across the cheek; glows gold when nearly beaten
    ctx.beginPath(); ctx.moveTo(-62, -12); ctx.lineTo(-48, 2); ctx.lineTo(-52, 6); ctx.lineTo(-34, 24);
    ink(ctx, rgba(C.ink, 0.85), 5);
    if (s.hp < 0.3) ink(ctx, rgba(C.aura, 0.8 + 0.2 * Math.sin(t * 6)), 2);
    for (let k = 0; k < 3; k++) { const u = 0.2 + k * 0.3, x = lerp(-62, -34, u), y = lerp(-12, 24, u); ctx.beginPath(); ctx.moveTo(x - 6, y + 5); ctx.lineTo(x + 6, y - 5); ink(ctx, rgba(C.ink, 0.7), 2); }
  }
  // big curled nostrils
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 30, 44, 14, 11, side * 0.3, 0, TAU);
    ctx.fillStyle = (() => { const gg = ctx.createRadialGradient(side * 26, 40, 1, side * 30, 44, 15); gg.addColorStop(0, C.scaleL); gg.addColorStop(1, C.scale); return gg; })();
    ctx.fill(); ink(ctx, C.ink, 2.6);
    ctx.beginPath(); ctx.arc(side * 32, 46, 6, side > 0 ? Math.PI : 0, side > 0 ? Math.PI * 2.6 : Math.PI * 1.6); ink(ctx, C.deep, 3.5);
  }
  if (P.heat > 0.3 && q > 0) for (let i = 0; i < 3; i++) {
    const life = (t * 1.1 + i / 3) % 1;
    for (const side of [-1, 1]) puff(ctx, side * (34 + life * 34), 46 - life * 44, 7 + life * 16, '#ffd8b0', 0.5 * P.heat * (1 - life));
  }
  // upper fangs
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 40, 64); ctx.lineTo(side * 36, 88 + jaw * 6); ctx.lineTo(side * 29, 67); ctx.closePath();
    ctx.fillStyle = C.tooth; ctx.fill(); ink(ctx, C.ink, 2);
  }
  if (jaw <= 0.05) {
    ctx.beginPath(); ctx.moveTo(-50, 62 - P.curve * 8); ctx.quadraticCurveTo(0, 76 + P.curve * 6, 50, 62 - P.curve * 8); ink(ctx, C.ink, 3);
  }
  // eyes under heavy golden brow ridges
  const eyeY = -34, eyeX = 32;
  const look = { x: s.look.x, y: clamp(s.look.y + P.lookY, -1, 1) };
  if (glowA > 0.05 && q > 0 && !defeated) for (const side of [-1, 1]) glow(ctx, side * eyeX, eyeY, 46, mix(C.eye, '#ff5a2a', P.heat * 0.6), 0.55 * glowA);
  for (const side of [-1, 1]) {
    const ex = side * eyeX;
    if (defeated) { eyeShape(ctx, ex, eyeY, 15, 'swirl', C.ink, t * side); continue; }
    if (hit) { eyeShape(ctx, ex, eyeY, 14, 'x', C.ink); continue; }
    if (P.squint > 0.8) { eyeShape(ctx, ex, eyeY + 4, 16, 'happy', C.ink); continue; }
    bossEye(ctx, ex, eyeY, {
      rx: 19, ry: 14 * P.eyeS, iris: mix(C.eye, '#ff6a2a', P.heat * 0.5), pupil: 0.5, slit: true, look,
      lid: Math.max(s.blink, P.lid), squint: P.squint, angle: side * (0.25 + P.bTilt * 0.35), skin: C.scaleD, ink: C.ink,
      sclera: mix('#fff6c0', '#ffe066', 0.5 * glowA),
    });
  }
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side * 34, -54 - P.brow * 9); ctx.rotate(side * (0.2 + P.bTilt * 0.5));
    ctx.beginPath(); ctx.moveTo(-side * 26, 8); ctx.quadraticCurveTo(0, -10, side * 32, -4); ctx.lineTo(side * 44, -14); ctx.lineTo(side * 28, 6); ctx.quadraticCurveTo(0, 2, -side * 26, 8); ctx.closePath();
    ctx.fillStyle = vg(ctx, -14, 8, C.bellyL, C.belly); ctx.fill(); ink(ctx, C.ink, 2.4);
    ctx.restore();
  }
  drawWhiskers(ctx, s, P, q, t, wind);
  if (P.tears > 0.05) for (const side of [-1, 1]) { const life = (t * 0.9 + (side > 0 ? 0.5 : 0)) % 1; drop(ctx, side * 40, eyeY + 16 + life * 50, 6 * Math.min(1, P.tears), 1 - life); }
}

// --------------------------------------------------------------------------- effects

function drawClouds(ctx, t, layer, q, k, a) {
  // stylised clouds wrapping the coils; layer 0 behind, 1 in front
  const list = layer === 0
    ? [[-200, -180, 200, 70, 1], [190, -330, 170, 60, 2], [-150, -470, 150, 50, 3]]
    : [[0, -18, 520, 90, 4], [-230, -60, 220, 70, 5], [230, -70, 240, 72, 6], [170, -210, 160, 54, 7]];
  for (const [x, y, w, h, seed] of list) {
    if (q === 0 && layer === 0 && seed > 1) continue;
    const dx = Math.sin(t * 0.3 + seed) * 14;
    cloud(ctx, x * k + dx, y, w * (0.6 + k * 0.4), h, seed, C.cloudT, C.cloudB, a * (layer ? 0.95 : 0.8), null);
    if (q > 0) {
      ctx.save(); ctx.globalAlpha *= a * 0.9;
      ctx.beginPath(); curl(ctx, x * k + dx - w * 0.18, y - h * 0.25, h * 0.22, 1); curl(ctx, x * k + dx + w * 0.22, y - h * 0.1, h * 0.18, -1);
      ink(ctx, rgba('#ffffff', 0.9), 4); ink(ctx, rgba(C.cloudB, 0.6), 1.5);
      ctx.restore();
    }
  }
}

function drawRoar(ctx, k, hx, hy, t, q) {
  if (k <= 0 || k >= 1) return;
  const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  // sound rings from the mouth
  for (let i = 0; i < 3; i++) {
    const kk = (k * 1.6 + i * 0.25) % 1;
    ctx.beginPath(); ctx.ellipse(hx + 40 + kk * 300, hy + 40, 30 + kk * 120, 40 + kk * 160, 0, -0.9, 0.9);
    ink(ctx, rgba('#ffffff', 0.6 * (1 - kk) * a), 6 * (1 - kk) + 1);
  }
  // lightning strikes
  for (let i = 0; i < (q > 0 ? 4 : 2); i++) {
    const on = Math.sin(t * 40 + i * 3) > -0.2 ? 1 : 0.3;
    const x1 = 300 + i * 120, y0 = -760 + i * 40;
    bolt(ctx, 1000 + i * 7 + Math.floor(t * 12), x1 - 60, y0, x1 + 20, -10, a * on, C.bolt, 7);
  }
  // glyphs of numbers scattered by the roar
  for (let i = 0; i < 5; i++) {
    const R = rng(1200 + i), kk = clamp(k * 1.3 - R() * 0.3);
    glowDigit(ctx, 1 + ((i * 2) % 9), hx + 80 + kk * (300 + R() * 200), hy - 120 + R() * 260 + Math.sin(kk * 6 + i) * 20, 34, C.aura, (1 - kk) * a);
  }
}

// --------------------------------------------------------------------------- main

function draw(ctx, s) {
  const t = s.t, q = s.quality;
  const P = blendPose(s, POSES);
  const hit = hitFx(s, 0.8);
  const tAtk = actT(s, 'attack'), tBow = actT(s, 'bow'), tCheer = actT(s, 'cheer'), tPlace = actT(s, 'place');
  const tEnter = actT(s, 'enter'), tDef = actT(s, 'defeat');
  const defK = tDef >= 0 ? easeInOut(win(tDef, 0, 0.75)) : 0;
  const fk = flicker(s, 21);
  const glowA = (0.6 + 0.4 * P.glowP) * fk * (1 - defK);
  const auraK = P.aura * fk * (1 - defK * 0.9) * (0.5 + 0.5 * s.hp);

  let coilK = 1, riseK = 1, lunge = 0, rearAdd = 0, hTiltAdd = 0, claw = P.claw, jump = 0, roarK = -1;
  if (P.bounce > 0) jump += Math.abs(Math.sin(t * 4)) * 10 * P.bounce;
  let wind = Math.sin(t * 0.7) * 0.5;
  if (tAtk >= 0) {
    const a = tAtk;
    rearAdd = keys(a, [[0, 0], [0.3, 70], [0.45, 90], [0.55, -20], [0.85, -10], [1, 0]]);
    lunge = keys(a, [[0, 0], [0.3, -30], [0.45, -40], [0.55, 60], [0.85, 50], [1, 0]]);
    hTiltAdd = keys(a, [[0, 0], [0.3, -0.25], [0.45, -0.3], [0.55, 0.15], [0.85, 0.1], [1, 0]]);
    const roar = bump(win(a, 0.25, 0.95));
    P.jaw = Math.max(P.jaw, roar * 1.1); P.brow = lerp(P.brow, -0.7, roar); P.bTilt = lerp(P.bTilt, 0.6, roar);
    P.lid = lerp(P.lid, 0, roar); P.squint = 0; P.heat = Math.max(P.heat, roar); P.whisk = lerp(P.whisk, 2, roar);
    roarK = a >= 0.5 ? win(a, 0.5, 1) : -1;
    claw = lerp(claw, 1, roar);
    wind += roar * 1.5;
  }
  if (tCheer >= 0) {
    const k = bump(tCheer);
    rearAdd += k * 60; jump += Math.sin(win(tCheer, 0.1, 0.9) * Math.PI) * 40; claw = lerp(claw, 1, k); hTiltAdd += Math.sin(tCheer * TAU * 2) * 0.1;
  }
  let bowK = 0;
  if (tBow >= 0) {
    bowK = tBow < 0.35 ? easeInOut(tBow / 0.35) : tBow > 0.7 ? 1 - easeInOut((tBow - 0.7) / 0.3) : 1;
    rearAdd -= bowK * 70; hTiltAdd += bowK * 0.05;
  }
  let nod = 0;
  if (tPlace >= 0) { nod = bump(win(tPlace, 0.2, 0.8)) * 12; claw = lerp(claw, 0.9, bump(tPlace)); }
  if (tEnter >= 0) {
    riseK = lerp(0.15, 1, easeOutBack(win(tEnter, 0, 0.75)));
    coilK = lerp(0.4, 1, easeOut(win(tEnter, 0, 0.8)));
  }
  if (defK > 0) {
    P.jaw = lerp(P.jaw, 0.35, defK); P.curve = lerp(P.curve, -0.7, defK); P.tears = 0; P.squint = 0; P.heat = 0;
    riseK = lerp(riseK, 0.4, defK); coilK = lerp(coilK, 1.35, defK); claw = lerp(claw, -0.8, defK); P.whisk *= 1 - defK * 0.7;
    rearAdd -= defK * 40;
  }
  P.rear += rearAdd;

  ctx.save();
  contactShadow(ctx, 0, 0, 280, 34, 0.38);
  ctx.translate(hit.dx, hit.dy - jump);
  ctx.rotate(hit.rot * 0.6);

  // ---- cosmic aura behind (flickers at low hp)
  if (q > 0 && auraK > 0.05) {
    glow(ctx, 0, -380 * riseK, 380, C.aura, 0.22 * auraK);
    glow(ctx, 30, -520 * riseK, 240, C.cosmic, 0.25 * auraK);
    // orbiting golden digits (his mastery of all numbers)
    for (let i = 0; i < 9; i++) {
      const a = t * 0.4 + i * TAU / 9, depth = Math.sin(a);
      if (depth > 0) continue;
      glowDigit(ctx, i + 1, Math.cos(a) * 300, -400 * riseK + depth * 40 - 60, 26, C.aura, 0.55 * auraK * (0.5 - depth * 0.5));
    }
  }
  drawClouds(ctx, t, 0, q, coilK, 1 - defK * 0.5);

  const sp = buildSpine(s, P, t, coilK, riseK);
  // apply lunge / rear to the neck end
  const nPts = sp.pts.length;
  for (let i = 0; i < nPts; i++) {
    const u = i / (nPts - 1), k = clamp((u - 0.6) / 0.4);
    sp.pts[i][0] += lunge * k * k + P.hDX * k * k * 0.5;
  }
  const neck = sp.pts[nPts - 1];
  const hx = neck[0] + P.hDX * 0.4 + lunge * 0.4, hy = neck[1] - 74 + P.hDY + nod + bowK * 30 + defK * 260 * 0 ;
  const headY = defK > 0 ? lerp(hy, -150, defK * 0.0) : hy;

  // mane behind the head (so the body overlaps it), then body
  const hTilt = P.hTilt + hTiltAdd + defK * 0.45 + Math.sin(t * 0.8) * 0.03;
  ctx.save(); ctx.translate(hx, headY); ctx.rotate(hTilt); ctx.scale(1.0, 1.0); drawMane(ctx, s, P, q, t, wind, s.hp); ctx.restore();

  // rear leg (small) on the back coil
  drawBody(ctx, s, P, q, t, sp, s.hp < 0.6 ? (s.hp < 0.3 ? 2 : 1) : 0, hit.flash);

  // forelegs from the upper body; right claw holds the pearl (dropped on defeat)
  const ai = Math.round(N * 0.7), base = sp.pts[ai];
  const AL = drawArm(ctx, [neck[0] * 0.5 + base[0] * 0.5 - 56, base[1] + 4], -1, 0.2 - claw * 0.2, q, t, s.hp);
  drawClaw(ctx, AL.W[0], AL.W[1], AL.ang, 0.8, q, t, -1);
  const pearlDropped = defK > 0.3;
  const AR = drawArm(ctx, [neck[0] * 0.5 + base[0] * 0.5 + 56, base[1] + 4], 1, 0.3 + claw * 0.7, q, t, s.hp);
  const px = AR.W[0] + Math.cos(AR.ang) * 30, py = AR.W[1] + Math.sin(AR.ang) * 30 - 14;
  if (!pearlDropped) drawPearl(ctx, px, py, 32, s, q, t, P.glowP * (tAtk >= 0 ? 1 + bump(tAtk) : 1));
  drawClaw(ctx, AR.W[0], AR.W[1], AR.ang, pearlDropped ? 0.8 : 0.35, q, t, 1);

  // head
  ctx.save(); ctx.translate(hx, headY); ctx.rotate(hTilt); ctx.scale(1.15, 1.15);
  drawHead(ctx, s, P, q, t, glowA, defK, hit.flash, wind);
  angerMark(ctx, 62, -70, 24, P.heat * (0.7 + 0.3 * Math.sin(t * 8)) * (tAtk >= 0 ? 0 : 1));
  if (defK > 0.55) dizzy(ctx, 0, -120, 90, t, win(defK, 0.55, 1));
  if (s.hp < 0.35 && defK === 0) drop(ctx, 72, -40 + ((t * 0.7) % 1) * 30, 6, 1 - ((t * 0.7) % 1));
  ctx.restore();

  drawClouds(ctx, t, 1, q, coilK, 1 - defK * 0.3);
  // front orbiting digits
  if (q > 0 && auraK > 0.05) for (let i = 0; i < 9; i++) {
    const a = t * 0.4 + i * TAU / 9, depth = Math.sin(a);
    if (depth <= 0) continue;
    glowDigit(ctx, i + 1, Math.cos(a) * 300, -400 * riseK + depth * 40 - 60, 30, C.aura, 0.75 * auraK);
  }
  // think: digits surface from the pearl
  const thinkK = s.mood === 'think' ? P.k : (s.prevMood === 'think' ? 1 - P.k : 0);
  if (thinkK > 0.05 && !pearlDropped) for (let i = 0; i < 3; i++) {
    const life = (t * 0.35 + i / 3) % 1;
    glowDigit(ctx, [2, 5, 8][i], px + Math.sin(t + i * 2) * 20, py - 40 - life * 120, 24, C.pearlG, thinkK * bump(life));
  }
  if (tPlace >= 0 && !pearlDropped) {
    const k = bump(win(tPlace, 0.25, 0.95));
    glow(ctx, px, py, 80 * k + 1, C.pearlG, 0.9 * k);
    glowDigit(ctx, 1 + (Math.floor(t * 0.37) % 9), px, py - 50 - 30 * k, 40, C.aura, k);
  }
  // attack charge: the pearl gathers lightning
  if (tAtk >= 0 && tAtk < 0.55) {
    const k = win(tAtk, 0.1, 0.45);
    glow(ctx, px, py, 140 * k + 10, C.bolt, 0.8 * k);
    for (let i = 0; i < 3; i++) bolt(ctx, 70 + i + Math.floor(t * 15), px, py, px + Math.cos(i * 2.1 + t * 7) * 110 * k, py + Math.sin(i * 2.1 + t * 7) * 110 * k, k, C.bolt, 3);
  }
  if (hit.flash > 0) {
    impactFlash(ctx, hx, headY + 20, 200, hit.flash, C.bolt, 12, 7);
    sparks(ctx, 90, hx, headY, 12, hit.t, 380, C.scaleL, 500, 5);
  }
  ctx.restore();

  // world-space effects
  if (roarK >= 0) {
    drawRoar(ctx, roarK, hx, headY, t, q);
    if (roarK < 0.3) glow(ctx, hx + 120, headY, 700, '#e8f6ff', 0.55 * (1 - roarK / 0.3));
    shockRing(ctx, 300, -4, 700, win(roarK, 0, 0.8), C.bolt, 12);
  }
  if (tEnter >= 0) {
    const k = win(tEnter, 0, 1);
    for (let i = 0; i < (q > 0 ? 8 : 4); i++) {
      const R = rng(400 + i), kk = win(k, R() * 0.2, 1);
      cloud(ctx, (R() - 0.5) * 300 * (1 + kk * 2), -60 - kk * 260 * R(), 160 + kk * 120, 60, 40 + i, C.cloudT, C.cloudB, 0.8 * (1 - kk));
    }
    if (tEnter < 0.5) bolt(ctx, 999, -40, -900, 10, -30, bump(win(tEnter, 0, 0.5)), C.bolt, 10);
  }
  if (pearlDropped) {
    // the pearl rolls away and dims
    const k = easeOut(win(tDef, 0.3, 1));
    const rx = lerp(px, 230, k), ry = lerp(py, -24, easeIn(win(tDef, 0.3, 0.6))) - bump(win(tDef, 0.6, 0.8)) * 30;
    drawPearl(ctx, rx, ry, 24, s, q, t, 0.4);
  }
}

export default {
  id: 'ryujin',
  name: L('Ryujin', 'Ryujin'),
  title: L('Dragon King of the Sea and Stars', 'Drakkungen över hav och stjärnor'),
  bio: L(
    'Ryujin rules the tides from a palace beneath the waves and keeps every number ever written in his shining Tide Pearl. Once in a thousand years he rises among the stars to test a mortal mind with the greatest Sudoku of all.',
    'Ryujin styr tidvattnet från ett palats under vågorna och förvarar varje siffra som någonsin skrivits i sin lysande tidvattenpärla. En gång vart tusende år stiger han upp bland stjärnorna för att pröva ett dödligt sinne med det största sudokut av dem alla.',
  ),
  lines: {
    greet: {
      en: ['So. The little puzzler has climbed to the stars.', 'Behold the Tide Pearl. Every number lives inside it.', 'I have waited a thousand years for a worthy grid.', 'Kneel… no, solve. Solving is better.', 'The cosmos holds its breath. Begin.'],
      sv: ['Så. Den lilla pusslaren har klättrat upp till stjärnorna.', 'Skåda tidvattenpärlan. Varje siffra bor där inne.', 'Jag har väntat i tusen år på ett värdigt rutnät.', 'Knäböj… nej, lös. Att lösa är bättre.', 'Kosmos håller andan. Börja.'],
    },
    cheer: {
      en: ['A worthy line. The stars approve.', 'Hm. The tide turns in your favour.', 'Even dragons must admire such order.', 'One more constellation completed.'],
      sv: ['En värdig rad. Stjärnorna godkänner.', 'Hm. Tidvattnet vänder till din fördel.', 'Till och med drakar måste beundra sådan ordning.', 'Ännu en stjärnbild fullbordad.'],
    },
    worried: {
      en: ['A false number! The heavens rumble.', 'The pearl clouds over. Look again, mortal.', 'Careful. Mistakes echo for a thousand years.', 'HRRRM. That digit does not belong among the stars.'],
      sv: ['En falsk siffra! Himlen mullrar.', 'Pärlan grumlas. Titta igen, dödliga.', 'Försiktigt. Misstag ekar i tusen år.', 'HRRRM. Den siffran hör inte hemma bland stjärnorna.'],
    },
    hint: {
      en: ['Look for the number that has only one home left.', 'Where rows and boxes cross, the truth hides in the overlap.', 'Count to nine, slowly, like the tides. One is missing.', 'Even a dragon begins with the easiest cell.'],
      sv: ['Leta efter siffran som bara har ett hem kvar.', 'Där rader och rutor korsas gömmer sig sanningen i överlappet.', 'Räkna till nio, långsamt, som tidvattnet. En saknas.', 'Till och med en drake börjar med den lättaste rutan.'],
    },
    taunt: {
      en: ['The stars move faster than your pencil.', 'ROAAAR! Did that scramble your candidates?', 'I have solved this grid in every universe. Twice.', 'Your time drains away like the tide.', 'Feel the storm of numbers!'],
      sv: ['Stjärnorna rör sig fortare än din penna.', 'ROAAAR! Rörde det till dina kandidater?', 'Jag har löst det här rutnätet i varje universum. Två gånger.', 'Din tid rinner bort som tidvattnet.', 'Känn sifferstormen!'],
    },
    lose: {
      en: ['Impossible… a mortal has mastered the grid.', 'The pearl is yours to guard now, champion.', 'I bow to you, Sudoku Master of the Heavens.', 'The tides… will remember… your name.', 'Well played. Truly. Now let an old dragon rest.'],
      sv: ['Omöjligt… en dödlig har bemästrat rutnätet.', 'Pärlan är din att vakta nu, mästare.', 'Jag bugar för dig, himlarnas sudokumästare.', 'Tidvattnet… kommer att minnas… ditt namn.', 'Bra spelat. Verkligen. Låt nu en gammal drake vila.'],
    },
    win: {
      en: ['The cosmos is not yet ready for you.', 'Back to the shore, little one. The sea has spoken.', 'Return in a thousand years. Or tomorrow. I am patient.', 'Every number bows to Ryujin!'],
      sv: ['Kosmos är inte redo för dig än.', 'Tillbaka till stranden, lilla du. Havet har talat.', 'Kom tillbaka om tusen år. Eller i morgon. Jag är tålmodig.', 'Varje siffra bugar för Ryujin!'],
    },
  },
  color: '#2fc4b0',
  boss: true,
  scene: 'lounge',
  height: 700,
  width: 640,
  head: { x: 0, y: -560, r: 110 },
  draw,
};
