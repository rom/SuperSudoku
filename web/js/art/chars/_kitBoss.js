// Shared helpers for the SuperSudoku boss characters (oni, kappa, tengu, ryujin).
// Pure drawing / maths helpers on top of art/kit.js; nothing here keeps state.
import { TAU, clamp, lerp, smooth, rng, rgba, shade, mix } from '../kit.js';

/** Localised string helper. */
export const L = (en, sv) => ({ en, sv });

/**
 * Pose blending: POSES = { idle: {...}, think: {...}, ... }; numeric fields are blended from the
 * previous mood to the current one over `ramp` seconds, other fields switch half way.
 */
export function blendPose(s, poses, ramp = 0.35) {
  const base = poses.idle;
  const a = poses[s.prevMood] || base, b = poses[s.mood] || base;
  const k = smooth(s.moodT / ramp);
  const out = {};
  for (const key in base) {
    const va = key in a ? a[key] : base[key], vb = key in b ? b[key] : base[key];
    out[key] = typeof vb === 'number' ? lerp(va, vb, k) : (k > 0.5 ? vb : va);
  }
  out.k = k;
  return out;
}

/** Progress of action `name` (0..1) or -1 when another / no action is running. */
export const actT = (s, name) => (s.action === name ? clamp(s.actionT) : -1);
/** Maps t in [a,b] to 0..1 (clamped). */
export const win = (t, a, b) => clamp((t - a) / (b - a));
/** Piecewise keyframes: keys [[t, v], ...] sorted; smooth interpolation. */
export function keys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, v0] = ks[i - 1], [t1, v1] = ks[i];
      return lerp(v0, v1, smooth((t - t0) / (t1 - t0 || 1)));
    }
  }
  return ks[ks.length - 1][1];
}

/** Hit reaction: shake offset + flash strength. */
export function hitFx(s, amp = 1) {
  const t = actT(s, 'hit');
  if (t < 0) return { k: 0, dx: 0, dy: 0, rot: 0, flash: 0, t: -1 };
  const k = Math.sin(t * Math.PI) * (1 - t * 0.4);
  return {
    k, t,
    dx: (Math.sin(t * 46) * 12 * (1 - t) - k * 20) * amp,
    dy: -Math.abs(Math.sin(t * 30)) * 5 * (1 - t) * amp,
    rot: -k * 0.07 * amp,
    flash: clamp(1 - t * 3.2),
  };
}

/** Stroke the current path. */
export function ink(ctx, color, lw) {
  ctx.lineWidth = lw; ctx.strokeStyle = color; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
}

/** Rounded polygon path. */
export function roundPoly(ctx, pts, r = 6) {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    ctx.arcTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, r);
  }
  ctx.closePath();
}

/** Append a jagged, branching crack (deterministic by seed) to the current path. */
export function pathCrack(ctx, seed, x, y, ang, len, gens = 2) {
  const R = rng(seed);
  const walk = (x0, y0, a, l, g) => {
    const steps = 4;
    ctx.moveTo(x0, y0);
    let px = x0, py = y0;
    for (let i = 0; i < steps; i++) {
      a += (R() - 0.5) * 0.9;
      px += Math.cos(a) * l / steps; py += Math.sin(a) * l / steps;
      ctx.lineTo(px, py);
      if (g > 0 && R() < 0.45) { walk(px, py, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), l * 0.5, g - 1); ctx.moveTo(px, py); }
    }
  };
  walk(x, y, ang, len, gens);
}

/** Radial impact flash with rays (k 0..1 strength). */
export function impactFlash(ctx, x, y, r, k, color = '#ffffff', rays = 10, seed = 3) {
  if (k <= 0.01) return;
  const R = rng(seed);
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba('#ffffff', 0.95 * k));
  g.addColorStop(0.25, rgba(color, 0.7 * k));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < rays * 2; i++) {
    const a = (i / (rays * 2)) * TAU + seed;
    const rr = i % 2 ? r * 0.28 : r * (0.7 + R() * 0.3);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Soft round puff (smoke, dust, spray). */
export function puff(ctx, x, y, r, color, a = 0.5) {
  if (r <= 0 || a <= 0.005) return;
  const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, rgba(shade(color, 0.25), a));
  g.addColorStop(0.6, rgba(color, a * 0.75));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

/** Four-point twinkle star. */
export function twinkle(ctx, x, y, r, color = '#ffffff', a = 1) {
  if (a <= 0.01 || r <= 0) return;
  ctx.fillStyle = rgba(color, a);
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

/** Floor shockwave ring (ellipse at y). */
export function shockRing(ctx, x, y, r, k, color = '#ffffff', lw = 8) {
  if (k <= 0 || k >= 1) return;
  ctx.save();
  ctx.globalAlpha *= (1 - k) * 0.9;
  ctx.beginPath(); ctx.ellipse(x, y, r * k, r * k * 0.22, 0, 0, TAU);
  ctx.lineWidth = lw * (1 - k) + 1; ctx.strokeStyle = color; ctx.stroke();
  ctx.restore();
}

/** Flicker multiplier for failing glows at low hp (1 when healthy). */
export function flicker(s, seed = 0) {
  if (s.hp > 0.4) return 1;
  const amt = (0.4 - s.hp) / 0.4;
  const n = Math.sin(s.t * 23 + seed) * Math.sin(s.t * 7.3 + seed * 2) + Math.sin(s.t * 51 + seed);
  return clamp(1 - amt * 0.6 * (n > 0.6 ? 1 : n > -0.4 ? 0.3 : 0.8), 0.2, 1);
}

/** Ribbon along a spine with width profile; builds a closed path, returns the edges. */
export function ribbon(ctx, pts, widths, tip = true) {
  const n = pts.length, Lp = [], Rp = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = widths[i] / 2;
    Lp.push([p[0] - dy * w, p[1] + dx * w]);
    Rp.push([p[0] + dy * w, p[1] - dx * w]);
  }
  ctx.beginPath();
  ctx.moveTo(Lp[0][0], Lp[0][1]);
  for (let i = 1; i < n; i++) {
    const p = Lp[i - 1], q = Lp[i];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.lineTo(Lp[n - 1][0], Lp[n - 1][1]);
  if (tip) {
    const e = pts[n - 1], d = pts[n - 2];
    ctx.quadraticCurveTo(e[0] + (e[0] - d[0]) * 0.6, e[1] + (e[1] - d[1]) * 0.6, Rp[n - 1][0], Rp[n - 1][1]);
  } else ctx.lineTo(Rp[n - 1][0], Rp[n - 1][1]);
  for (let i = n - 2; i >= 0; i--) {
    const p = Rp[i + 1], q = Rp[i];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.lineTo(Rp[0][0], Rp[0][1]);
  ctx.closePath();
  return { L: Lp, R: Rp };
}

/** Points offset to one side of a spine: [x, y, angle] per spine point; f = fraction of half width. */
export function sidePoints(pts, widths, side, f) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = widths[i] / 2 * f * side;
    out.push([p[0] - dy * w, p[1] + dx * w, Math.atan2(dy, dx)]);
  }
  return out;
}

/** Spine generator: from (x,y) at angle a, n segments of length seg, bend(i,u) -> delta angle. */
export function spine(x, y, a, n, seg, bend) {
  const pts = [[x, y]];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1 || 1);
    a += bend(i, u);
    x += Math.cos(a) * seg; y += Math.sin(a) * seg;
    pts.push([x, y]);
  }
  return pts;
}

/** Linear gradient between two points. */
export function lgrad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

// ------------------------------------------------------------------ rig helpers

/** Arm from shoulder S: th = swing from hanging (+ = outward), el = elbow flex (+ = inward/up). */
export function arm(S, side, th, el, l1, l2) {
  const U = [side * Math.sin(th), Math.cos(th)];
  const E = [S[0] + U[0] * l1, S[1] + U[1] * l1];
  const tf = th - el;
  const F = [side * Math.sin(tf), Math.cos(tf)];
  const W = [E[0] + F[0] * l2, E[1] + F[1] * l2];
  return { S, E, W, U, F, ang: Math.atan2(F[1], F[0]) };
}

/** Two-bone IK: hip H, foot F, lengths; bend +1 bends the knee to +x. Returns knee point. */
export function ik(H, F, l1, l2, bend) {
  const dx = F[0] - H[0], dy = F[1] - H[1];
  let d = Math.hypot(dx, dy);
  const dd = clamp(d, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const a = Math.acos(clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1));
  const base = Math.atan2(dy, dx);
  const ang = base - a * bend;
  return [H[0] + Math.cos(ang) * l1, H[1] + Math.sin(ang) * l1];
}

/** Tube between a and b (filled, shaded across its axis, outlined). light is a hex colour. */
export function tube(ctx, a, b, w0, w1, base, o = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l;
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, w = Math.max(w0, w1) / 2;
  const bend = o.bend || 0;
  const g = ctx.createLinearGradient(mx + nx * w, my + ny * w, mx - nx * w, my - ny * w);
  g.addColorStop(0, shade(base, o.dark ?? -0.38));
  g.addColorStop(0.35, base);
  g.addColorStop(0.72, shade(base, o.light ?? 0.22));
  g.addColorStop(1, o.rim ? o.rim : shade(base, -0.1));
  // build tapered path
  const cx = mx + nx * bend, cy = my + ny * bend, wm = (w0 + w1) / 4;
  const an = Math.atan2(ny, nx);
  ctx.beginPath();
  ctx.moveTo(a[0] + nx * w0 / 2, a[1] + ny * w0 / 2);
  ctx.quadraticCurveTo(cx + nx * wm * (o.bulge || 1.15), cy + ny * wm * (o.bulge || 1.15), b[0] + nx * w1 / 2, b[1] + ny * w1 / 2);
  ctx.arc(b[0], b[1], w1 / 2, an, an - Math.PI, true);
  ctx.quadraticCurveTo(cx - nx * wm * (o.bulge || 1.15), cy - ny * wm * (o.bulge || 1.15), a[0] - nx * w0 / 2, a[1] - ny * w0 / 2);
  ctx.arc(a[0], a[1], w0 / 2, an - Math.PI, an - Math.PI * 2, true);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  if (o.ink !== null) ink(ctx, o.ink || '#1a0f14', o.lw || 4);
}

// ------------------------------------------------------------------ glyphs & effects

// Brush-style digits as polylines in a 0..1 box (x right, y down). Used for painted numerals
// (prayer beads, sparkles, attack glyphs) since art modules must not use fillText.
const DIG = {
  1: [[[0.3, 0.22], [0.55, 0.05], [0.55, 0.95]], [[0.3, 0.95], [0.8, 0.95]]],
  2: [[[0.18, 0.25], [0.35, 0.06], [0.68, 0.06], [0.82, 0.26], [0.75, 0.48], [0.18, 0.95], [0.85, 0.95]]],
  3: [[[0.18, 0.12], [0.5, 0.04], [0.8, 0.2], [0.72, 0.42], [0.45, 0.5], [0.8, 0.6], [0.82, 0.82], [0.5, 0.97], [0.15, 0.88]]],
  4: [[[0.65, 0.95], [0.65, 0.05], [0.12, 0.66], [0.88, 0.66]]],
  5: [[[0.8, 0.05], [0.25, 0.05], [0.2, 0.45], [0.55, 0.4], [0.82, 0.58], [0.78, 0.85], [0.48, 0.97], [0.16, 0.88]]],
  6: [[[0.75, 0.08], [0.45, 0.06], [0.2, 0.35], [0.18, 0.72], [0.4, 0.96], [0.72, 0.9], [0.82, 0.65], [0.6, 0.48], [0.3, 0.52], [0.2, 0.66]]],
  7: [[[0.15, 0.06], [0.85, 0.06], [0.45, 0.95]], [[0.32, 0.5], [0.72, 0.5]]],
  8: [[[0.5, 0.48], [0.22, 0.3], [0.3, 0.07], [0.5, 0.03], [0.72, 0.1], [0.75, 0.3], [0.5, 0.48], [0.2, 0.66], [0.25, 0.92], [0.5, 0.98], [0.78, 0.9], [0.8, 0.65], [0.5, 0.48]]],
  9: [[[0.8, 0.35], [0.62, 0.5], [0.3, 0.48], [0.18, 0.25], [0.38, 0.04], [0.68, 0.06], [0.8, 0.3], [0.75, 0.7], [0.5, 0.96], [0.22, 0.92]]],
};
/** Append digit n (1-9) as strokes to the current path, centred at (x,y), height h. */
export function pathDigit(ctx, n, x, y, h, slant = 0.12) {
  const d = DIG[n] || DIG[1], w = h * 0.62;
  for (const stroke of d) {
    stroke.forEach(([u, v], i) => {
      const px = x + (u - 0.5) * w - (v - 0.5) * h * slant, py = y + (v - 0.5) * h;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
  }
}
/** Glowing painted digit. */
export function glowDigit(ctx, n, x, y, h, color, a = 1) {
  if (a <= 0.01) return;
  ctx.beginPath(); pathDigit(ctx, n, x, y, h);
  ink(ctx, rgba(color, 0.35 * a), h * 0.24);
  ink(ctx, rgba(mix(color, '#ffffff', 0.35), 0.9 * a), h * 0.11);
  ink(ctx, rgba('#ffffff', a), h * 0.04);
}

/** Jagged lightning bolt path from (x0,y0) to (x1,y1) with optional branches. */
export function pathBolt(ctx, seed, x0, y0, x1, y1, jag = 0.18, branches = 2) {
  const R = rng(seed);
  const seg = (ax, ay, bx, by, n, br) => {
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    ctx.moveTo(ax, ay);
    let px = ax, py = ay;
    for (let i = 1; i <= n; i++) {
      const u = i / n, off = i === n ? 0 : (R() - 0.5) * 2 * jag * l;
      const qx = ax + dx * u + nx * off, qy = ay + dy * u + ny * off;
      ctx.lineTo(qx, qy);
      if (br > 0 && i < n - 1 && R() < 0.35) {
        const ba = Math.atan2(dy, dx) + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.5), bl = l * (0.2 + R() * 0.25);
        seg(qx, qy, qx + Math.cos(ba) * bl, qy + Math.sin(ba) * bl, 4, br - 1);
        ctx.moveTo(qx, qy);
      }
      px = qx; py = qy;
    }
    return [px, py];
  };
  seg(x0, y0, x1, y1, 9, branches);
}
/** Lightning stroke (glow + core). */
export function bolt(ctx, seed, x0, y0, x1, y1, a = 1, color = '#9fe8ff', w = 8) {
  if (a <= 0.01) return;
  ctx.beginPath(); pathBolt(ctx, seed, x0, y0, x1, y1);
  ink(ctx, rgba(color, 0.25 * a), w * 3);
  ink(ctx, rgba(color, 0.8 * a), w);
  ink(ctx, rgba('#ffffff', a), w * 0.35);
}

/** Cartoon anger mark (popping vein cross). */
export function angerMark(ctx, x, y, r, k, color = '#ff2a3a') {
  if (k <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(0.6 + k * 0.4, 0.6 + k * 0.4);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const cx = Math.cos(a) * r * 0.55, cy = Math.sin(a) * r * 0.55;
    ctx.moveTo(cx + Math.cos(a + 2.2) * r * 0.5, cy + Math.sin(a + 2.2) * r * 0.5);
    ctx.quadraticCurveTo(cx, cy, cx + Math.cos(a - 2.2) * r * 0.5, cy + Math.sin(a - 2.2) * r * 0.5);
  }
  ink(ctx, rgba('#ffffff', k), r * 0.42);
  ink(ctx, rgba(color, k), r * 0.24);
  ctx.restore();
}

/** Sweat / tear drop pointing up at (x,y). */
export function drop(ctx, x, y, r, a = 1, color = '#9fd8ff') {
  if (a <= 0.01) return;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.8);
  ctx.quadraticCurveTo(x + r * 1.1, y - r * 0.2, x, y + r);
  ctx.quadraticCurveTo(x - r * 1.1, y - r * 0.2, x, y - r * 1.8);
  ctx.fillStyle = rgba(color, 0.9 * a); ctx.fill();
  ink(ctx, rgba('#1a3550', 0.7 * a), Math.max(1, r * 0.22));
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.1, r * 0.28, 0, TAU); ctx.fillStyle = rgba('#ffffff', 0.9 * a); ctx.fill();
}

/** Dizzy stars circling around (x,y) (defeat). */
export function dizzy(ctx, x, y, rx, t, a = 1, n = 5, color = '#ffe066') {
  for (let i = 0; i < n; i++) {
    const ang = t * 2.6 + i * TAU / n;
    const px = x + Math.cos(ang) * rx, py = y + Math.sin(ang) * rx * 0.28;
    const sz = 9 + 4 * Math.sin(ang);
    ctx.save(); ctx.translate(px, py); ctx.rotate(t * 3 + i);
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? sz * 0.45 : sz, aa = k * Math.PI / 5 - Math.PI / 2;
      k ? ctx.lineTo(Math.cos(aa) * r, Math.sin(aa) * r) : ctx.moveTo(Math.cos(aa) * r, Math.sin(aa) * r);
    }
    ctx.closePath();
    ctx.fillStyle = rgba(color, a * (0.6 + 0.4 * Math.sin(ang))); ctx.fill();
    ink(ctx, rgba('#5a3a00', a * 0.8), 1.6);
    ctx.restore();
  }
}

/** Speed / gust lines (horizontal-ish streaks) in a band. */
export function streaks(ctx, seed, x0, y0, x1, y1, n, t, k, color = '#ffffff', speed = 1) {
  if (k <= 0.01) return;
  const R = rng(seed);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const y = lerp(y0, y1, R()), len = 40 + R() * 120, ph = R();
    const u = (t * speed * (0.8 + R()) + ph) % 1;
    const x = lerp(x0, x1, u);
    ctx.strokeStyle = rgba(color, k * 0.7 * Math.sin(u * Math.PI));
    ctx.lineWidth = 2 + R() * 4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - len * 0.5 * Math.sign(x1 - x0), y - 6, x - len * Math.sign(x1 - x0), y + 4); ctx.stroke();
  }
  ctx.restore();
}

/** Lumpy cloud (several overlapping puffs), lit from above. */
export function cloud(ctx, x, y, w, h, seed, top = '#ffffff', bot = '#9aa6c8', a = 1, ln = null) {
  if (a <= 0.01) return;
  const R = rng(seed), n = 5;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), r = h * (0.45 + R() * 0.35) * (1 - Math.abs(u - 0.5) * 0.8);
    const cx = x + (u - 0.5) * w * 0.82, cy = y - r * 0.35 + (R() - 0.5) * h * 0.15;
    ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, TAU);
  }
  ctx.moveTo(x + w / 2, y); ctx.ellipse(x, y, w / 2, h * 0.32, 0, 0, TAU);
  const g = ctx.createLinearGradient(0, y - h, 0, y + h * 0.35);
  g.addColorStop(0, top); g.addColorStop(0.6, mix(top, bot, 0.5)); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fill();
  if (ln) { ctx.lineWidth = 2.5; ctx.strokeStyle = ln; ctx.stroke(); }
  ctx.restore();
}

/** Classic Japanese scroll-cloud curl (kumo) as a stroked swirl. */
export function curl(ctx, x, y, r, dir = 1) {
  ctx.moveTo(x - r * 2 * dir, y + r);
  ctx.quadraticCurveTo(x - r * dir, y + r, x - r * 0.2 * dir, y + r * 0.2);
  ctx.arc(x, y, r * 0.8, Math.PI * 0.75, Math.PI * 0.75 + TAU * 0.8 * dir, dir < 0);
}

/** Glowing almond eye (bosses). o: {rx, ry, iris, pupil 0..1, look, lid 0..1, squint, angle, skin, glow, ink, slit} */
export function bossEye(ctx, x, y, o) {
  const rx = o.rx, ry = o.ry, inkc = o.ink || '#1a0f14';
  const lid = clamp(o.lid || 0), sq = clamp(o.squint || 0);
  const tilt = o.angle || 0;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(tilt);
  const p = new Path2D();
  p.moveTo(-rx, 0);
  p.bezierCurveTo(-rx * 0.6, -ry * 1.35, rx * 0.6, -ry * 1.35, rx, 0);
  p.bezierCurveTo(rx * 0.6, ry * 1.25, -rx * 0.6, ry * 1.25, -rx, 0);
  ctx.fillStyle = o.sclera || '#fff8e0'; ctx.fill(p);
  ctx.save(); ctx.clip(p);
  const ix = (o.look ? o.look.x : 0) * rx * 0.38, iy = (o.look ? o.look.y : 0) * ry * 0.35;
  const ir = Math.min(rx, ry) * (o.irisR || 0.95);
  const g = ctx.createRadialGradient(ix, iy - ir * 0.3, ir * 0.05, ix, iy, ir);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, shade(o.iris, 0.45)); g.addColorStop(0.75, o.iris); g.addColorStop(1, shade(o.iris, -0.5));
  ctx.beginPath(); ctx.arc(ix, iy, ir, 0, TAU); ctx.fillStyle = g; ctx.fill();
  const pr = ir * (o.pupil ?? 0.4);
  ctx.beginPath();
  if (o.slit) ctx.ellipse(ix, iy, pr * 0.32, ir * 0.82, 0, 0, TAU); else ctx.arc(ix, iy, pr, 0, TAU);
  ctx.fillStyle = '#0b0508'; ctx.fill();
  ctx.beginPath(); ctx.arc(ix - ir * 0.35, iy - ir * 0.4, ir * 0.22, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
  ctx.beginPath(); ctx.arc(ix + ir * 0.32, iy + ir * 0.28, ir * 0.1, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  // lid shadow
  const sg = ctx.createLinearGradient(0, -ry * 1.1, 0, 0);
  sg.addColorStop(0, 'rgba(30,10,20,0.45)'); sg.addColorStop(1, 'rgba(30,10,20,0)');
  ctx.fillStyle = sg; ctx.fillRect(-rx, -ry * 1.2, rx * 2, ry * 1.2);
  const skin = o.skin || '#c33';
  if (lid > 0.01) {
    const ly = -ry * 1.1 + lid * ry * 2.2;
    ctx.fillStyle = skin; ctx.fillRect(-rx - 2, -ry * 2, rx * 2 + 4, ly + ry * 2);
    ctx.beginPath(); ctx.moveTo(-rx, ly); ctx.quadraticCurveTo(0, ly + ry * 0.25, rx, ly); ink(ctx, inkc, Math.max(1.5, ry * 0.18));
  }
  if (sq > 0.01) {
    const ly = ry * 1.1 - sq * ry * 1.4;
    ctx.fillStyle = skin; ctx.fillRect(-rx - 2, ly, rx * 2 + 4, ry * 2);
    ctx.beginPath(); ctx.moveTo(-rx, ly + 2); ctx.quadraticCurveTo(0, ly - ry * 0.3, rx, ly + 2); ink(ctx, inkc, Math.max(1.2, ry * 0.12));
  }
  ctx.restore();
  ctx.lineWidth = Math.max(2, ry * 0.2); ctx.strokeStyle = inkc; ctx.lineJoin = 'round'; ctx.stroke(p);
  ctx.restore();
}

/** Closed, happy eye (^ arc) or sad (v) or swirl (defeat). kind: 'happy' | 'shut' | 'x' | 'swirl' */
export function eyeShape(ctx, x, y, r, kind, color = '#1a0f14', t = 0) {
  ctx.beginPath();
  if (kind === 'happy') { ctx.moveTo(x - r, y + r * 0.3); ctx.quadraticCurveTo(x, y - r * 0.9, x + r, y + r * 0.3); }
  else if (kind === 'shut') { ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x, y + r * 0.6, x + r, y); }
  else if (kind === 'x') { ctx.moveTo(x - r * 0.7, y - r * 0.7); ctx.lineTo(x + r * 0.7, y + r * 0.7); ctx.moveTo(x + r * 0.7, y - r * 0.7); ctx.lineTo(x - r * 0.7, y + r * 0.7); }
  else {
    for (let i = 0; i <= 24; i++) {
      const a = t * 6 + i * 0.5, rr = r * i / 24;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
  }
  ink(ctx, color, Math.max(2.5, r * 0.28));
}

/** Debris / spark particles flying from (x,y) with gravity; k 0..1. */
export function sparks(ctx, seed, x, y, n, k, spd, color = '#ffd36a', g = 520, size = 3) {
  if (k <= 0 || k >= 1) return;
  const R = rng(seed);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.05 + R() * 0.9), v = spd * (0.5 + R() * 0.8);
    const tt = k * (0.6 + R() * 0.4);
    const px = x + Math.cos(a) * v * tt, py = y + Math.sin(a) * v * tt + g * tt * tt;
    const vx = Math.cos(a) * v, vy = Math.sin(a) * v + 2 * g * tt;
    const l = Math.hypot(vx, vy) || 1;
    ctx.strokeStyle = rgba(color, 1 - k);
    ctx.lineWidth = size * (1 - k * 0.5);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - vx / l * 14, py - vy / l * 14); ctx.stroke();
  }
  ctx.restore();
}
