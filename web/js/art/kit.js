// Shared drawing helpers for the procedural art (characters, scenes, films).
// Pure functions on a CanvasRenderingContext2D; nothing here keeps state.

export const TAU = Math.PI * 2;

/** Deterministic PRNG (mulberry32). rng() -> [0,1). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t) => Math.pow(clamp(t), 3);
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; t = clamp(t); return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const easeOutElastic = (t) => { t = clamp(t); if (t === 0 || t === 1) return t; return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1; };
/** 0..1..0 bump over t in [0,1]. */
export const bump = (t) => Math.sin(clamp(t) * Math.PI);
/** Smooth 1D value noise in [-1,1]. */
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const h = (n) => { const s = Math.sin((n + seed * 101.7) * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

// ---------------------------------------------------------------- colour

/** Parse #rgb/#rrggbb -> [r,g,b]. */
export function hex2rgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgb2hex(r, g, b) {
  const c = (v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
/** Mix two hex colours, t=0 -> a, t=1 -> b. */
export function mix(a, b, t) {
  const A = hex2rgb(a), B = hex2rgb(b);
  return rgb2hex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}
/** Lighten (amt > 0) or darken (amt < 0) a hex colour, amt in -1..1. */
export function shade(hex, amt) { return amt >= 0 ? mix(hex, '#ffffff', amt) : mix(hex, '#000000', -amt); }
/** hex + alpha -> rgba() string. */
export function rgba(hex, a) { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; }

// ---------------------------------------------------------------- shapes

export function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, TAU);
}
export function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.abs(r), 0, TAU); }
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
/** Smooth closed path through points [[x,y],...] (Catmull-Rom -> Bézier). */
export function blob(ctx, pts, tension = 0.5) {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const t = tension / 3;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t,
      p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
  }
  ctx.closePath();
}
/** Smooth open path through points. */
export function curve(ctx, pts, tension = 0.5) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const t = tension / 3;
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t,
      p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
  }
}
/** Tapered stroke (limb, hair strand): from a to b with widths w0 -> w1, bent by bend (px, perpendicular). */
export function limb(ctx, ax, ay, bx, by, w0, w1, bend = 0) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const mx = (ax + bx) / 2 + nx * bend, my = (ay + by) / 2 + ny * bend;
  const wm = (w0 + w1) / 2, an = Math.atan2(ny, nx);
  ctx.beginPath();
  ctx.moveTo(ax + nx * w0 / 2, ay + ny * w0 / 2);
  ctx.quadraticCurveTo(mx + nx * wm / 2, my + ny * wm / 2, bx + nx * w1 / 2, by + ny * w1 / 2);
  // end caps bulge outward (anticlockwise), so the outline never crosses itself
  ctx.arc(bx, by, w1 / 2, an, an - Math.PI, true);
  ctx.quadraticCurveTo(mx - nx * wm / 2, my - ny * wm / 2, ax - nx * w0 / 2, ay - ny * w0 / 2);
  ctx.arc(ax, ay, w0 / 2, an - Math.PI, an - Math.PI * 2, true);
  ctx.closePath();
}

// ---------------------------------------------------------------- shading

/** Radial "volume" gradient for a round form lit from the upper left. */
export function volume(ctx, x, y, r, base, light = 0.35, dark = 0.35) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.05);
  g.addColorStop(0, shade(base, light));
  g.addColorStop(0.55, base);
  g.addColorStop(1, shade(base, -dark));
  return g;
}
/** Vertical linear gradient helper. */
export function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
export function hgrad(ctx, x0, x1, stops) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
/** Soft contact shadow on the floor at (x, y). */
export function contactShadow(ctx, x, y, rx, ry, alpha = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`);
  g.addColorStop(0.6, `rgba(0,0,0,${alpha * 0.45})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
  ctx.restore();
}
/** Radial glow (additive feel without composite ops). */
export function glow(ctx, x, y, r, color, alpha = 0.6) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.4, rgba(color, alpha * 0.4));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
/** Fill the current path, then stroke with an outline. */
export function fillStroke(ctx, fill, stroke = '#1b1020', lw = 3) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
}

// ---------------------------------------------------------------- faces

/**
 * Cartoon eye with sclera, iris, pupil, highlight and eyelids.
 * o: { r, iris, pupil, look:{x,y}, blink 0..1, lidTop 0..1 (extra droop), lidAngle (rad, + = angry inner-down),
 *      ink, sclera, lash:bool, squint 0..1 (lower lid up) }
 */
export function eye(ctx, x, y, o) {
  const r = o.r, ink = o.ink || '#1b1020';
  const look = o.look || { x: 0, y: 0 };
  const closed = clamp(Math.max(o.blink || 0, o.lidTop || 0));
  ctx.save();
  ellipse(ctx, x, y, r, r * 1.12);
  ctx.fillStyle = o.sclera || '#fbfbff';
  ctx.fill();
  ctx.save();
  ctx.clip();
  // iris + pupil
  const ix = x + look.x * r * 0.42, iy = y + look.y * r * 0.38;
  const ir = r * (o.iris || 0.62);
  const ig = ctx.createRadialGradient(ix, iy - ir * 0.3, ir * 0.1, ix, iy, ir);
  ig.addColorStop(0, shade(o.irisColor || '#4a7bd0', 0.35));
  ig.addColorStop(0.7, o.irisColor || '#4a7bd0');
  ig.addColorStop(1, shade(o.irisColor || '#4a7bd0', -0.45));
  circle(ctx, ix, iy, ir); ctx.fillStyle = ig; ctx.fill();
  circle(ctx, ix, iy, ir * (o.pupil || 0.5)); ctx.fillStyle = '#0b0710'; ctx.fill();
  circle(ctx, ix - ir * 0.35, iy - ir * 0.38, ir * 0.28); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
  circle(ctx, ix + ir * 0.3, iy + ir * 0.3, ir * 0.12); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  // inner shadow from the upper lid
  const sg = ctx.createLinearGradient(0, y - r * 1.12, 0, y);
  sg.addColorStop(0, 'rgba(40,20,60,0.35)'); sg.addColorStop(1, 'rgba(40,20,60,0)');
  ctx.fillStyle = sg; ctx.fillRect(x - r, y - r * 1.2, r * 2, r * 1.2);
  // eyelids
  const skin = o.skin || '#f2c6a0';
  const ang = o.lidAngle || 0;
  if (closed > 0.01) {
    const ly = y - r * 1.15 + closed * r * 2.3;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.translate(-x, -y);
    ctx.fillStyle = skin;
    ctx.fillRect(x - r * 1.5, y - r * 2.5, r * 3, ly - (y - r * 2.5));
    ctx.restore();
  } else if (ang) {
    ctx.save(); ctx.translate(x, y - r * 0.9); ctx.rotate(ang);
    ctx.fillStyle = skin; ctx.fillRect(-r * 1.6, -r * 1.5, r * 3.2, r * 1.2);
    ctx.restore();
  }
  if (o.squint) {
    ctx.fillStyle = skin;
    ctx.fillRect(x - r * 1.2, y + r * 1.12 - o.squint * r * 0.9, r * 2.4, r * 2);
  }
  ctx.restore();
  // outline
  ellipse(ctx, x, y, r, r * 1.12);
  ctx.lineWidth = Math.max(1, r * 0.12); ctx.strokeStyle = ink; ctx.stroke();
  if (closed > 0.85) {
    ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.1); ctx.quadraticCurveTo(x, y + r * 0.45, x + r, y + r * 0.1);
    ctx.lineWidth = Math.max(1.5, r * 0.18); ctx.stroke();
  }
  if (o.lash) {
    ctx.lineWidth = Math.max(1, r * 0.14); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI * (0.62 + i * 0.12);
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 1.12 + closed * r);
      ctx.lineTo(x + Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 1.45 + closed * r); ctx.stroke();
    }
  }
  ctx.restore();
}

/** Eyebrow as a tapered arc. raise: -1 (frown) .. 1 (raised); tilt: rad (+ = inner end down / angry). side -1 left, +1 right. */
export function brow(ctx, x, y, w, raise, tilt, side, color = '#2a1a12', thick = 6) {
  ctx.save();
  ctx.translate(x, y - raise * w * 0.25);
  ctx.rotate(tilt * -side);
  ctx.beginPath();
  ctx.moveTo(-w / 2, thick * 0.2);
  ctx.quadraticCurveTo(0, -thick * 1.4 - raise * 2, w / 2, thick * 0.2);
  ctx.quadraticCurveTo(0, -thick * 0.2 - raise * 2, -w / 2, thick * 0.2);
  ctx.closePath();
  ctx.lineWidth = thick * 0.6; ctx.strokeStyle = color; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}

/**
 * Mouth by mood. shape: 'smile','grin','open','o','frown','flat','smirk','teeth','wail'; open 0..1 (talk).
 */
export function mouth(ctx, x, y, w, shape, open = 0, o = {}) {
  const ink = o.ink || '#1b1020', lip = o.lip || '#b4424a', inside = o.inside || '#5a1424', tongue = o.tongue || '#e0707a';
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.5, w * 0.08);
  const hw = w / 2;
  const openMouth = (top, bot, curveUp) => {
    ctx.beginPath();
    ctx.moveTo(x - hw, y + curveUp);
    ctx.quadraticCurveTo(x, y - top + curveUp * 0.2, x + hw, y + curveUp);
    ctx.quadraticCurveTo(x, y + bot, x - hw, y + curveUp);
    ctx.closePath();
    ctx.fillStyle = inside; ctx.fill();
    ctx.save(); ctx.clip();
    ellipse(ctx, x, y + bot * 0.85, hw * 0.6, bot * 0.45); ctx.fillStyle = tongue; ctx.fill();
    if (o.teeth !== false) { ctx.fillStyle = '#fffaf0'; ctx.fillRect(x - hw, y - top + curveUp * 0.2 - 2, w, Math.max(2, (top + bot) * 0.22)); }
    ctx.restore();
    ctx.stroke();
  };
  switch (shape) {
    case 'grin': openMouth(w * 0.05, w * (0.45 + open * 0.2), -w * 0.12); break;
    case 'open': openMouth(w * (0.12 + open * 0.1), w * (0.3 + open * 0.35), 0); break;
    case 'o': ellipse(ctx, x, y + w * 0.05, w * 0.22, w * (0.25 + open * 0.15)); ctx.fillStyle = inside; ctx.fill(); ctx.stroke(); break;
    case 'wail': openMouth(-w * 0.12, w * (0.42 + open * 0.2), w * 0.12); break;
    case 'teeth': {
      roundRect(ctx, x - hw, y - w * 0.12, w, w * 0.26, w * 0.1); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); for (let i = 1; i < 5; i++) { const xx = x - hw + (w * i) / 5; ctx.moveTo(xx, y - w * 0.12); ctx.lineTo(xx, y + w * 0.14); }
      ctx.moveTo(x - hw, y + 0.01 * w); ctx.lineTo(x + hw, y + 0.01 * w); ctx.lineWidth = Math.max(1, w * 0.03); ctx.stroke();
      break;
    }
    case 'frown':
      if (open > 0.15) openMouth(-w * 0.06, w * (0.1 + open * 0.25), w * 0.12);
      else { ctx.beginPath(); ctx.moveTo(x - hw, y + w * 0.12); ctx.quadraticCurveTo(x, y - w * 0.14, x + hw, y + w * 0.12); ctx.stroke(); }
      break;
    case 'flat':
      if (open > 0.15) openMouth(w * 0.05, w * (0.1 + open * 0.25), 0);
      else { ctx.beginPath(); ctx.moveTo(x - hw, y); ctx.lineTo(x + hw, y); ctx.stroke(); }
      break;
    case 'smirk':
      ctx.beginPath(); ctx.moveTo(x - hw, y + w * 0.04); ctx.quadraticCurveTo(x + hw * 0.2, y + w * 0.12, x + hw, y - w * 0.14); ctx.stroke();
      break;
    default: // smile
      if (open > 0.15) openMouth(w * 0.02, w * (0.16 + open * 0.3), -w * 0.08);
      else { ctx.beginPath(); ctx.moveTo(x - hw, y - w * 0.08); ctx.quadraticCurveTo(x, y + w * 0.28, x + hw, y - w * 0.08); ctx.stroke(); }
  }
  if (o.lipline) { ctx.strokeStyle = lip; }
  ctx.restore();
}

/** Default facial expression parameters per mood (art modules may override). */
export const MOOD_FACE = {
  idle: { mouth: 'smile', brow: 0, tilt: 0, lid: 0.12 },
  think: { mouth: 'flat', brow: 0.4, tilt: -0.15, lid: 0.3 },
  happy: { mouth: 'grin', brow: 0.6, tilt: -0.05, lid: 0, squint: 0.35 },
  sad: { mouth: 'frown', brow: 0.3, tilt: -0.35, lid: 0.35 },
  angry: { mouth: 'teeth', brow: -0.6, tilt: 0.4, lid: 0.25 },
  taunt: { mouth: 'smirk', brow: 0.5, tilt: 0.2, lid: 0.35 },
  surprised: { mouth: 'o', brow: 1, tilt: -0.1, lid: 0 },
  win: { mouth: 'grin', brow: 0.8, tilt: -0.1, lid: 0, squint: 0.5 },
  lose: { mouth: 'wail', brow: 0.4, tilt: -0.45, lid: 0.45 },
};
