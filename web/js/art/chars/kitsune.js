// Yuki the Fox - keeper of the garden (scene: garden).
// Original design: a graceful white fox with an orange crown, ears and three
// orange tails tipped in white; red shrine-fox markings over the eyes; white
// haori with a faint asanoha weave, crimson hakama with a white front bow,
// red haori cord with tassels, tabi and zori. She carries a folding paper fan
// painted with a red sun and a sakura sprig, and a calligraphy brush.
import {
  rig, makePoses, makeFaces, rootXform, upperXform, headXform, floorShadow, hand, face, flush,
  dizzy, impact, burst, sparkles, shape, inside, INK, shade, rgba, ellipse, circle, clamp, lerp, TAU, limb,
  bump, smooth, easeOut, asanoha, furPath, tuft, furStrokes, ribbon, ribbonPath, kimonoSleeve, zori, sensu, fude,
  inkTrail, enso, suzu, blossom, knotTails, sparkle,
} from './_kitA.js';
import { blob, volume } from '../kit.js';

const WHITE = '#fbf5ec';
const WHITE_D = '#d9cdbf';
const ORANGE = '#ee7a2a';
const ORANGE_D = '#b8501a';
const TIP = '#3a2018';
const CREAM = '#fff4e0';
const RED = '#c8202e';
const RED_D = '#8c1420';
const HAORI = '#fbfbf8';
const GOLD = '#d9a83a';
const IRIS = '#e09a2c';

// ------------------------------------------------------------------ poses & faces

const EAR = { idle: 0, think: 0.15, happy: -0.1, sad: 0.8, angry: 0.65, taunt: 0.1, surprised: -0.3, win: -0.15, lose: 1.0 };
// fan: open amount and absolute angle (radians, 0 = pointing right, -PI/2 = up)
const FAN = {
  idle: [0.78, -2.15], think: [0.35, -1.7], happy: [1, -2.0], sad: [0.12, 1.9], angry: [0, -2.4],
  taunt: [1, -0.32], surprised: [0.95, -2.2], win: [1, -1.75], lose: [0.05, 1.6],
};
const faceOver = {
  idle: { lid: 0.16, blush: 0.35 },
  think: { lid: 0.34, mouth: 'side' },
  happy: { blush: 0.7 },
  taunt: { eyes: 'n', lid: 0.42, mouth: 'smile', blush: 0.5 },
  surprised: { pupil: 0.7 },
  angry: { pupil: 0.8, vein: 0.8 },
};
for (const m of Object.keys(EAR)) faceOver[m] = { ...(faceOver[m] || {}), ear: EAR[m], fanO: FAN[m][0], fanA: FAN[m][1] };

const DIMS = { shX: 40, shY: -236, hipX: 17, hipY: -146, headY: -314, L1: 56, L2: 52, thigh: 74, shin: 68, footX: 19 };
const CFG = {
  dims: DIMS,
  poses: makePoses({
    idle: { lh: [-6, 62], lt: 'grip', rh: [8, 98], rt: 'grip', tilt: -0.06 },
    think: { lh: [-10, 84], lt: 'grip', rh: [-36, -24], rt: 'chin', tilt: -0.14 },
    happy: { lh: [58, 6], lt: 'grip', rh: [52, 20], rt: 'grip' },
    sad: { lh: [-26, 98], lt: 'grip', rh: [-26, 98], rt: 'grip', tilt: 0.16, hdy: 10 },
    angry: { lh: [-4, 70], lt: 'grip', rh: [34, -46], rt: 'grip', lean: 0.03 },
    taunt: { lh: [-32, -40], lt: 'grip', rh: [8, 96], rt: 'grip', lean: -0.05, tilt: 0.12 },
    surprised: { lh: [26, -46], lt: 'grip', rh: [26, -46], rt: 'open' },
    win: { lh: [48, -100], lt: 'grip', rh: [52, -24], rt: 'grip', tilt: -0.05 },
    lose: { lh: [-14, -76], lt: 'grip', rh: [-14, -76], rt: 'open', crouch: 0.25 },
  }),
  faces: makeFaces(faceOver),
};

const FACE = {
  eyeX: 22, eyeY: -2, eyeR: 12.5, eyeRy: 15.5, browY: -27, browW: 15, browThick: 3.6, browColor: ORANGE_D,
  mouthY: 37, mouthW: 15, skin: WHITE, lidColor: '#f3e6d6', irisColor: IRIS, iris: 0.72, lash: true,
  cheekX: 36, cheekY: 18, cheekR: 12, blushColor: '#ff7d8e', sweatX: 50, sweatY: -30, veinX: 34, veinY: -40,
  mouthOpts: { inside: '#6a1a2a', tongue: '#ef7f8e' },
};

// head outline (local, centre 0,0), smooth blob
const HEAD = [[0, -54], [30, -50], [48, -34], [55, -10], [56, 12], [44, 32], [22, 46], [0, 52], [-22, 46], [-44, 32], [-56, 12], [-55, -10], [-48, -34], [-30, -50]];

// ------------------------------------------------------------------ tails

const TAILS = [
  { base: 1.05, ph: 0, len: 1.0 },
  { base: -1.15, ph: 1.9, len: 0.95 },
  { base: 1.75, ph: 3.7, len: 0.85 },
];

function drawTails(ctx, R) {
  const { t, s, q } = R;
  const m = s.mood, act = s.action;
  const happy = (m === 'happy' || m === 'win' || act === 'cheer') ? 1 : 0;
  const sad = (m === 'sad' || m === 'lose' || act === 'defeat') ? 1 : 0;
  const angry = m === 'angry' ? 1 : 0, sur = m === 'surprised' ? 1 : 0;
  const k = smooth(s.moodT / 0.5);
  const speed = 1.3 + happy * 4 + angry * 2.5;
  const puff = 1 + sur * 0.28 * k + angry * 0.18 * k;
  const ox = 6, oy = R.hipY + 18;
  const order = [2, 1, 0];
  for (const ti of order) {
    const T = TAILS[ti];
    const N = 8, sp = [], ws = [];
    // tail direction: base angle from vertical (+ = to the viewer's right)
    let dir = T.base + Math.sin(t * speed * 0.6 + T.ph) * (0.12 + happy * 0.2);
    const sg = Math.sign(T.base);
    dir = lerp(dir, sg * (1.85 + Math.abs(T.base) * 0.12), sad * k);
    if (sur) dir = lerp(dir, T.base * 0.55, k);
    const L = 190 * T.len * (1 - sad * 0.12);
    let x = ox, y = oy, a = -Math.PI / 2 + dir;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      sp.push([x, y]);
      ws.push((20 + Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.9) * 50 - u * 8) * puff);
      // tips curl back up (S-curve) and ripple
      const curl = -sg * (0.13 - sad * 0.2) + Math.sin(t * speed + T.ph - u * 3) * (0.07 + happy * 0.08);
      a += curl;
      x += Math.cos(a) * L / N; y += Math.sin(a) * L / N;
      // a drooping tail lies on the floor instead of sinking through it
      if (y > R.rootY - 22) { y = R.rootY - 22; a = lerp(a, sg > 0 ? 0 : Math.PI, 0.5); }
    }
    ws[N] = 6;
    const rb = ribbon(sp, ws);
    const path = () => ribbonPath(ctx, rb, 0.4, q > 0 ? 15 : 0, 11 + ti);
    const tip = sp[N];
    const g = ctx.createLinearGradient(sp[0][0], sp[0][1], tip[0], tip[1]);
    g.addColorStop(0, shade(ORANGE, -0.18)); g.addColorStop(0.35, ORANGE); g.addColorStop(0.66, shade(ORANGE, 0.18));
    g.addColorStop(0.76, '#ffe9d4'); g.addColorStop(1, '#ffffff');
    shape(ctx, path, g, { lw: 3.2 });
    if (q > 0) {
      inside(ctx, path, () => {
        // soft shading on the lower edge and long fur strokes
        const seeds = [];
        for (let i = 1; i < N; i++) {
          const p = sp[i], nx = rb.right[i][0] - p[0], ny = rb.right[i][1] - p[1];
          const dx = sp[i + 1][0] - p[0], dy = sp[i + 1][1] - p[1], aa = Math.atan2(dy, dx);
          seeds.push([p[0] + nx * 0.5, p[1] + ny * 0.5, aa + 0.25], [p[0] - nx * 0.4, p[1] - ny * 0.4, aa - 0.2]);
          if (q > 1) seeds.push([p[0] + nx * 0.85, p[1] + ny * 0.85, aa + 0.5]);
        }
        furStrokes(ctx, seeds, 22, rgba(ORANGE_D, 0.45), 1.6);
        ctx.beginPath(); ctx.moveTo(rb.right[0][0], rb.right[0][1]);
        for (let i = 1; i <= N; i++) ctx.lineTo(rb.right[i][0], rb.right[i][1]);
        ctx.lineWidth = 14; ctx.strokeStyle = rgba(ORANGE_D, 0.28); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(rb.left[1][0], rb.left[1][1]);
        for (let i = 2; i < N; i++) ctx.lineTo(rb.left[i][0], rb.left[i][1]);
        ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,240,215,0.45)'; ctx.stroke();
      });
    }
  }
}

// ------------------------------------------------------------------ lower body

function drawHakama(ctx, R) {
  const { q, t } = R;
  const wy = R.hipY - 28;
  const sway = Math.sin(t * 1.3) * 3;
  const hem = [];
  for (const [F, K, sd] of [[R.lFoot, R.lK, -1], [R.rFoot, R.rK, 1]]) {
    hem.push({ sd, K, out: [F[0] + sd * 34 + sway, F[1] - 10], inn: [F[0] - sd * 18 + sway * 0.6, F[1] - 12] });
  }
  const [L, Rr] = hem;
  const crotchY = Math.min(R.lK[1], R.rK[1]) + 36;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-40, wy);
    ctx.quadraticCurveTo(L.K[0] - 34, L.K[1] - 10, L.out[0], L.out[1]);
    ctx.quadraticCurveTo((L.out[0] + L.inn[0]) / 2, L.out[1] + 8, L.inn[0], L.inn[1]);
    ctx.quadraticCurveTo(-4, crotchY + 20, 0, crotchY);
    ctx.quadraticCurveTo(4, crotchY + 20, Rr.inn[0], Rr.inn[1]);
    ctx.quadraticCurveTo((Rr.out[0] + Rr.inn[0]) / 2, Rr.out[1] + 8, Rr.out[0], Rr.out[1]);
    ctx.quadraticCurveTo(Rr.K[0] + 34, Rr.K[1] - 10, 40, wy);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(-60, 0, 60, 0);
  g.addColorStop(0, shade(RED, 0.16)); g.addColorStop(0.45, RED); g.addColorStop(1, shade(RED, -0.35));
  shape(ctx, path, g, { lw: 3.4, q, rim: rgba('#ff9a8a', 0.5), rimW: 3 });
  if (q > 0) {
    inside(ctx, path, () => {
      // pleats: dark folds + light ridges fanning from the waist
      for (const h of hem) {
        for (let i = 0; i < 4; i++) {
          const u = (i + 0.5) / 4;
          const hx = lerp(h.inn[0], h.out[0], u), hy = lerp(h.inn[1], h.out[1], u) + 4;
          const wx = h.sd * (6 + u * 30);
          ctx.beginPath(); ctx.moveTo(wx, wy + 8); ctx.quadraticCurveTo(lerp(wx, hx, 0.5) + h.sd * 3, (wy + hy) / 2, hx, hy);
          ctx.lineWidth = 2.6; ctx.strokeStyle = rgba(RED_D, 0.7); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(wx + 3, wy + 10); ctx.quadraticCurveTo(lerp(wx, hx, 0.5) + h.sd * 3 + 4, (wy + hy) / 2, hx + 4, hy);
          ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,170,160,0.35)'; ctx.stroke();
        }
      }
      // shadow under the waist and inside the split
      const sg = ctx.createLinearGradient(0, wy, 0, wy + 30);
      sg.addColorStop(0, 'rgba(60,0,10,0.35)'); sg.addColorStop(1, 'rgba(60,0,10,0)');
      ctx.fillStyle = sg; ctx.fillRect(-80, wy, 160, 30);
    });
  }
  zori(ctx, R.lFoot[0], R.lFoot[1], -1, { strap: RED });
  zori(ctx, R.rFoot[0], R.rFoot[1], 1, { strap: RED });
}

// ------------------------------------------------------------------ torso

function drawTorso(ctx, R) {
  const { shY, q, t } = R;
  const wy = R.hipY - 28;
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-14, shY - 14); ctx.lineTo(14, shY - 14);
    ctx.quadraticCurveTo(40, shY - 8, 50, shY + 10);
    ctx.quadraticCurveTo(44, shY + 46, 38, wy + 6);
    ctx.lineTo(-38, wy + 6);
    ctx.quadraticCurveTo(-44, shY + 46, -50, shY + 10);
    ctx.quadraticCurveTo(-40, shY - 8, -14, shY - 14);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(-50, 0, 50, 0);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, HAORI); g.addColorStop(1, shade(HAORI, -0.2));
  shape(ctx, torso, g, { lw: 3.2 });
  inside(ctx, torso, () => {
    if (q > 1) { ctx.fillStyle = asanoha(ctx, 'rgba(150,160,200,0.35)', null, 14, 0.8); ctx.fillRect(-60, shY - 20, 120, 120); }
    // fold shading under the chest and along the sides
    ctx.strokeStyle = rgba('#8a8098', 0.35); ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-34, shY + 30); ctx.quadraticCurveTo(-28, shY + 50, -30, wy);
    ctx.moveTo(32, shY + 26); ctx.quadraticCurveTo(26, shY + 50, 30, wy);
    ctx.moveTo(-14, wy - 4); ctx.quadraticCurveTo(-6, wy - 16, 6, wy - 6);
    ctx.stroke();
    const sg = ctx.createLinearGradient(30, 0, 52, 0);
    sg.addColorStop(0, 'rgba(90,80,120,0)'); sg.addColorStop(1, 'rgba(90,80,120,0.25)');
    ctx.fillStyle = sg; ctx.fillRect(30, shY - 20, 30, 120);
  });
  // V neck: fluffy chest ruff shows in the opening
  const ruff = [[-12, shY - 14], [12, shY - 14], [6, shY + 6], [0, shY + 24], [-6, shY + 6]];
  furPath(ctx, ruff, 4, 4); ctx.fillStyle = WHITE; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = rgba(INK, 0.7); ctx.stroke();
  // red under-collar + white collars ("y" shape: wearer's left over right)
  ctx.lineCap = 'round';
  const under = () => { ctx.beginPath(); ctx.moveTo(-16, shY - 14); ctx.lineTo(1, shY + 28); };
  const top = () => { ctx.beginPath(); ctx.moveTo(16, shY - 14); ctx.quadraticCurveTo(4, shY + 30, -26, wy + 4); };
  for (const [b, off] of [[under, 0], [top, 0]]) {
    b(); ctx.lineWidth = 15; ctx.strokeStyle = INK; ctx.stroke();
    b(); ctx.lineWidth = 11; ctx.strokeStyle = RED; ctx.stroke();
    ctx.save(); ctx.translate(off + 4, -2); b(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.restore();
  }
  // hakama waistband (koshi-ita style band) with the white himo bow at the front
  const band = () => { ctx.beginPath(); ctx.moveTo(-41, wy - 2); ctx.quadraticCurveTo(0, wy + 4, 41, wy - 2); ctx.lineTo(42, wy + 12); ctx.quadraticCurveTo(0, wy + 18, -42, wy + 12); ctx.closePath(); };
  shape(ctx, band, RED, { lw: 3 });
  ctx.beginPath(); ctx.moveTo(-41, wy + 4); ctx.quadraticCurveTo(0, wy + 10, 41, wy + 4); ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  knotTails(ctx, -2, wy + 8, Math.PI / 2 + 0.1, 34, 9, t * 0.6, '#ffffff', INK, 0.6);
  // haori cord (red braided himo with tassels) across the chest
  const cy = shY + 46, sw = Math.sin(t * 1.9) * 3;
  ctx.beginPath(); ctx.moveTo(-34, cy - 6); ctx.quadraticCurveTo(-14, cy + 6, 0, cy); ctx.quadraticCurveTo(14, cy + 6, 34, cy - 6);
  ctx.lineWidth = 5.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3.4; ctx.strokeStyle = RED; ctx.stroke();
  if (q > 0) { ctx.setLineDash([2, 3]); ctx.lineWidth = 1.2; ctx.strokeStyle = '#ff9a8a'; ctx.stroke(); ctx.setLineDash([]); }
  for (const sd of [-1, 1]) {
    const x0 = sd * 5, y0 = cy + 1, x1 = x0 + sd * 3 + sw * (sd > 0 ? 1 : 0.7), y1 = y0 + 20;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0, y0 + 10, x1, y1); ctx.lineWidth = 3; ctx.strokeStyle = RED_D; ctx.stroke();
    // tassel
    ctx.beginPath(); ctx.moveTo(x1 - 4, y1); ctx.lineTo(x1 + 4, y1); ctx.lineTo(x1 + 6 + sw * 0.3, y1 + 16); ctx.lineTo(x1 - 6 + sw * 0.3, y1 + 16); ctx.closePath();
    ctx.fillStyle = RED; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
    if (q > 0) { ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(x1 + i * 2, y1 + 3); ctx.lineTo(x1 + i * 2.6 + sw * 0.3, y1 + 15); } ctx.lineWidth = 0.9; ctx.strokeStyle = RED_D; ctx.stroke(); }
    circle(ctx, x1, y1, 3.4); ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  }
  circle(ctx, 0, cy, 4.5); ctx.fillStyle = RED_D; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  // family crest (a tiny sakura mon) on the chest
  if (q > 0) { blossom(ctx, -30, shY + 18, 5.5, 0.3, '#f6c5cf', GOLD, rgba(INK, 0.6)); }
}

// ------------------------------------------------------------------ head

function drawEars(ctx, R) {
  const { f, t, q, s } = R;
  const e = f.ear || 0;
  const twitchR = Math.max(0, Math.sin(t * 0.83) - 0.93) * 9;
  const twitchL = Math.max(0, Math.sin(t * 0.61 + 2) - 0.95) * 9;
  for (const sd of [-1, 1]) {
    const flat = clamp(e, -0.4, 1.2);
    const tw = sd > 0 ? twitchR : twitchL;
    ctx.save();
    ctx.translate(sd * 30, -40 + Math.max(0, flat) * 10);
    ctx.rotate(sd * (0.32 + flat * 0.9 + tw * 0.08) + (s.mood === 'think' ? 0.1 : 0));
    const h = 66 * (1 - Math.max(0, flat) * 0.18) * (1 - Math.min(0, flat) * 0.25);
    const ear = () => { ctx.beginPath(); ctx.moveTo(-24, 10); ctx.quadraticCurveTo(-20, -h * 0.55, sd * 3, -h); ctx.quadraticCurveTo(20, -h * 0.55, 24, 10); ctx.closePath(); };
    const g = ctx.createLinearGradient(0, -h, 0, 10);
    g.addColorStop(0, TIP); g.addColorStop(0.22, shade(ORANGE, -0.25)); g.addColorStop(0.32, ORANGE); g.addColorStop(1, shade(ORANGE, -0.1));
    shape(ctx, ear, g, { lw: 3.4, q, rim: rgba('#ffd2a8', 0.6), rimW: 3 });
    const inner = () => { ctx.beginPath(); ctx.moveTo(-15, 6); ctx.quadraticCurveTo(-11, -h * 0.45, sd * 2, -h * 0.74); ctx.quadraticCurveTo(11, -h * 0.45, 15, 6); ctx.closePath(); };
    const ig = ctx.createLinearGradient(0, -h * 0.74, 0, 6); ig.addColorStop(0, '#5a2a24'); ig.addColorStop(0.35, '#f2a6a6'); ig.addColorStop(1, '#f8d2c8');
    inner(); ctx.fillStyle = ig; ctx.fill();
    // inner ear fluff (kept inside the ear)
    inside(ctx, ear, () => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) { const x = -10 + i * 5; ctx.moveTo(x, 8); ctx.quadraticCurveTo(x + (i - 2) * 1.5, -h * 0.16, x + (i - 2) * 2.5, -h * (0.26 + (i % 2) * 0.07)); }
      ctx.lineWidth = 2.4; ctx.strokeStyle = CREAM; ctx.stroke();
      if (q > 1) { ctx.lineWidth = 1; ctx.strokeStyle = '#ffffff'; ctx.stroke(); }
    });
    ctx.restore();
  }
}

function drawHead(ctx, R) {
  const { q, f, t, s } = R;
  const sh = R.look.x * 6;
  const bowShift = R.bow * 10;
  drawEars(ctx, R);
  // cheek fur tufts (behind the head outline)
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const ang = (sd > 0 ? 0 : Math.PI) + sd * (-0.1 + i * 0.36);
      tuft(ctx, sd * 46, 14 + i * 10, ang, 24 - i * 4, 20, i === 1 ? shade(WHITE, -0.06) : WHITE, INK, 2.6);
    }
  }
  const head = () => blob(ctx, HEAD, 0.42);
  shape(ctx, head, volume(ctx, -10, -14, 80, WHITE, 0.15, 0.2), { q, rim: rgba('#fff0d0', 0.8), rimW: 4, lw: 3.6 });
  inside(ctx, head, () => {
    ctx.save(); ctx.translate(0, bowShift);
    // orange crown that sweeps down between the eyes toward the nose
    const cg = ctx.createLinearGradient(0, -56, 0, 0);
    cg.addColorStop(0, shade(ORANGE, -0.1)); cg.addColorStop(0.6, ORANGE); cg.addColorStop(1, shade(ORANGE, 0.15));
    ctx.beginPath();
    ctx.moveTo(-60, -60); ctx.lineTo(60, -60); ctx.lineTo(60, -20);
    ctx.quadraticCurveTo(40, -24, 30, -20); ctx.quadraticCurveTo(14, -18, 8 + sh * 0.6, 4);
    ctx.quadraticCurveTo(sh * 0.6, 14, -8 + sh * 0.6, 4); ctx.quadraticCurveTo(-14, -18, -30, -20);
    ctx.quadraticCurveTo(-40, -24, -60, -20); ctx.closePath();
    ctx.fillStyle = cg; ctx.fill();
    if (q > 0) {
      // fur texture on the crown
      ctx.beginPath();
      for (let i = 0; i < 9; i++) { const x = -40 + i * 10 + sh * 0.3; ctx.moveTo(x, -54); ctx.quadraticCurveTo(x + 3, -44, x + (i - 4) * 1.2, -34 - (i % 2) * 4); }
      ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(ORANGE_D, 0.5); ctx.stroke();
    }
    // red shrine-fox markings: sweeping flames over the eyes and a dot on the brow
    ctx.fillStyle = '#d8232f';
    for (const sd of [-1, 1]) {
      const ex = sd * FACE.eyeX + sh;
      ctx.beginPath();
      ctx.moveTo(ex - sd * 10, -19); ctx.quadraticCurveTo(ex + sd * 8, -28, ex + sd * 26, -24);
      ctx.quadraticCurveTo(ex + sd * 12, -22, ex - sd * 10, -19); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(ex + sd * 12, -16); ctx.quadraticCurveTo(ex + sd * 22, -18, ex + sd * 30, -10);
      ctx.quadraticCurveTo(ex + sd * 20, -14, ex + sd * 12, -16); ctx.fill();
    }
    ellipse(ctx, sh * 0.8, -36, 3, 4.5); ctx.fill();
    // white muzzle highlight and soft cheek shading
    const mg = ctx.createRadialGradient(sh, 26, 4, sh, 26, 34);
    mg.addColorStop(0, '#ffffff'); mg.addColorStop(1, rgba(WHITE, 0));
    ctx.fillStyle = mg; ctx.fillRect(-40 + sh, -8, 80, 70);
    const lg = ctx.createLinearGradient(0, 20, 0, 54);
    lg.addColorStop(0, 'rgba(150,120,110,0)'); lg.addColorStop(1, 'rgba(150,120,110,0.25)');
    ctx.fillStyle = lg; ctx.fillRect(-60, 20, 120, 40);
    flush(ctx, -50, 10, f.flush);
    ctx.restore();
  });
  ctx.save(); ctx.translate(0, bowShift);
  face(ctx, R, FACE);
  // muzzle line, nose and whisker dots
  const nx = sh * 0.85, ny = 24 + R.look.y * 1.5;
  ctx.beginPath(); ctx.moveTo(nx, ny + 6); ctx.lineTo(nx, ny + 11);
  ctx.lineWidth = 2; ctx.strokeStyle = rgba(INK, 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(nx - 7, ny - 1); ctx.quadraticCurveTo(nx, ny - 5, nx + 7, ny - 1); ctx.quadraticCurveTo(nx + 3, ny + 7, nx, ny + 7); ctx.quadraticCurveTo(nx - 3, ny + 7, nx - 7, ny - 1);
  ctx.fillStyle = '#2a1416'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, nx - 2.5, ny - 0.5, 2.4, 1.3); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  if (q > 0) {
    ctx.beginPath();
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const x = nx + sd * (13 + i * 5), y = ny + 6 + (i % 2) * 4; ctx.moveTo(x + 1, y); ctx.arc(x, y, 1, 0, TAU); }
    ctx.fillStyle = rgba(ORANGE_D, 0.7); ctx.fill();
    // fine whiskers
    ctx.beginPath();
    for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) { const x = nx + sd * 18, y = ny + 8 + i * 5; ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sd * 20, y - 3 + i * 3, x + sd * 38, y - 4 + i * 8 + Math.sin(t * 2 + sd) * 1.5); }
    ctx.lineWidth = 1; ctx.strokeStyle = rgba(INK, 0.45); ctx.stroke();
  }
  ctx.restore();
  // forelock: three soft curved locks sweeping to one side, orange with pale tips
  const fl = Math.sin(t * 1.6) * 1.5;
  for (let i = 0; i < 3; i++) {
    const x0 = -20 + i * 14 + sh * 0.4, y0 = -56 + Math.abs(i - 1) * 2;
    const lock = () => {
      ctx.beginPath(); ctx.moveTo(x0 - 9, y0);
      ctx.quadraticCurveTo(x0 - 6, y0 + 16, x0 + 7 + fl, y0 + 26 - i * 3);
      ctx.quadraticCurveTo(x0 + 3, y0 + 12, x0 + 10, y0 - 2); ctx.closePath();
    };
    const lg = ctx.createLinearGradient(0, y0, 0, y0 + 26);
    lg.addColorStop(0, ORANGE); lg.addColorStop(0.7, shade(ORANGE, 0.25)); lg.addColorStop(1, '#ffe2c4');
    shape(ctx, lock, lg, { lw: 1.8 });
  }
  // kanzashi: red cord bow with a little bell at the base of the right ear
  ctx.save(); ctx.translate(38, -42); ctx.rotate(0.3);
  knotTails(ctx, 0, 0, Math.PI / 2 - 0.2, 22, 6, t, RED, INK, 0.8);
  suzu(ctx, 6, 18 + Math.sin(t * 2.4) * 1.5, 5, t, INK);
  if (q > 0) { blossom(ctx, -6, -4, 7, t * 0.1, '#f7c6d0', GOLD, INK); }
  ctx.restore();
}

// ------------------------------------------------------------------ arms & props

function fanArt(ctx, r) {
  // red rising sun and a sakura sprig painted on the paper
  const g = ctx.createRadialGradient(r * 0.62, -r * 0.1, 2, r * 0.62, -r * 0.1, r * 0.22);
  g.addColorStop(0, '#ff5040'); g.addColorStop(1, '#c8202e');
  circle(ctx, r * 0.66, -r * 0.08, r * 0.18); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.moveTo(r * 0.45, r * 0.4); ctx.quadraticCurveTo(r * 0.7, r * 0.2, r * 0.95, r * 0.3);
  ctx.lineWidth = 2.2; ctx.strokeStyle = '#4a2a20'; ctx.stroke();
  for (const [x, y] of [[0.62, 0.28], [0.8, 0.22], [0.9, 0.34]]) blossom(ctx, r * x, r * y, r * 0.07, x * 4, '#f6b8c8', '#d9a83a');
  // gold leaf edge
  ctx.beginPath(); ctx.arc(0, 0, r * 0.97, -Math.PI, Math.PI); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(217,168,58,0.8)'; ctx.stroke();
}

function arm(ctx, R, sd) {
  const sh = sd < 0 ? R.ls : R.rs, el = sd < 0 ? R.le : R.re, w = sd < 0 ? R.lh : R.rh, ang = sd < 0 ? R.lang : R.rang;
  const type = sd < 0 ? R.lt : R.rt;
  const { t, q } = R;
  // when the hand is raised, the wide sleeve slides down and shows the furry forearm
  const up = clamp((el[1] - w[1]) / 50);
  const open = [lerp(w[0], el[0], up * 0.55), lerp(w[1], el[1], up * 0.55)];
  if (up > 0.05) { limb(ctx, open[0], open[1], w[0], w[1], 18, 15, 0); ctx.fillStyle = WHITE; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
  const sway = Math.sin(t * 1.7 + sd) * 5 + R.lean * -60 + (R.s.action === 'cheer' ? -bump(R.s.actionT) * 10 : 0);
  kimonoSleeve(ctx, sh, el, open, sd, {
    color: HAORI, lining: RED, hang: 66, depth: 44, open: 17, sway, q, cord: RED, rim: rgba('#ffffff', 0.9),
    pat: q > 1 ? asanoha(ctx, 'rgba(150,160,200,0.33)', null, 14, 0.8) : null,
  });
  const ca = Math.cos(ang), sa = Math.sin(ang);
  if (sd < 0) {
    // folding fan in the left hand
    const fo = R.f.fanO ?? 0.7, fa = R.f.fanA ?? -2;
    const flutter = R.s.mood === 'idle' || R.s.mood === 'happy' || R.s.mood === 'taunt' ? Math.sin(t * (R.s.mood === 'happy' ? 9 : 3.2)) * 0.12 : 0;
    sensu(ctx, w[0] + ca * 6, w[1] + sa * 6, fa + flutter, 58, fo, { art: q > 0 ? fanArt : null });
  } else if (type === 'grip' || type === 'brush') {
    // brush in the right hand: point the tip outward-down, or along the stroke while writing
    const st = R.f.stroke || 0;
    const ba = lerp(ang + 0.9, -0.6 + R.f.strokeU * 1.6, st);
    fude(ctx, w[0] + ca * 8, w[1] + sa * 8, ba, 62);
  }
  hand(ctx, w[0], w[1], ang, type === 'brush' ? 'grip' : type, sd, { skin: WHITE, q, paw: true, pad: '#f2a6a6', size: 0.95 });
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const R = rig(s, CFG);
  const { q, t } = R;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  floorShadow(ctx, R, 96);
  rootXform(ctx, R);
  ctx.save(); upperXform(ctx, R); drawTails(ctx, R); ctx.restore();
  drawHakama(ctx, R);
  ctx.save();
  upperXform(ctx, R);
  // neck
  const nk = () => { ctx.beginPath(); ctx.roundRect(-14, R.headY + 30, 28, R.shY - R.headY - 26, 8); };
  shape(ctx, nk, shade(WHITE, -0.08), { lw: 3 });
  drawTorso(ctx, R);
  ctx.save(); headXform(ctx, R); ctx.scale(1.14, 1.14); drawHead(ctx, R); ctx.restore();
  arm(ctx, R, 1);
  arm(ctx, R, -1);
  // place: a sumi stroke appears in the air beside her, then an enso
  if (s.action === 'place') {
    const a = s.actionT, u = clamp((a - 0.2) / 0.55);
    const pts = [];
    const cx = R.rs[0] + 150, cy = R.rs[1] - 14;
    for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push([cx - 16 + k * 30 + Math.sin(k * 3) * 4, cy - 30 + k * 58]); }
    const fade = 1 - smooth((a - 0.82) / 0.18);
    enso(ctx, cx, cy, 44, clamp((a - 0.1) / 0.5), 0.7 * fade, '#2a1418');
    inkTrail(ctx, pts, u, fade, 11, '#1a1016');
  }
  const hx = R.headX, hy = R.headY;
  dizzy(ctx, hx, hy - 90, 64, 14, t, R.fx.dizzy);
  impact(ctx, hx + 72, hy - 16, 26, R.fx.impact);
  burst(ctx, R.rh[0] + 20, R.rh[1], 50, R.fx.burst, t, '#ffd8e0');
  if (q > 0) {
    sparkles(ctx, 0, R.shY - 40, 130, 110, t, R.fx.sparkle, '#ffe8f0');
    // happy: a few sakura petals swirl around her
    const pa = (s.mood === 'happy' || s.mood === 'win' || s.action === 'cheer') ? R.k : 0;
    if (pa > 0.05) {
      for (let i = 0; i < 6; i++) {
        const ph = (t * 0.35 + i / 6) % 1, an = i * 1.7 + t * 0.8;
        const x = Math.cos(an) * (90 + i * 8), y = R.shY - 80 + ph * 160;
        ctx.save(); ctx.globalAlpha = pa * bump(ph);
        blossom(ctx, x, y, 6 + (i % 3), t * 2 + i, '#f9c3d2', '#f08aa8', rgba(INK, 0.5));
        ctx.restore();
      }
    }
  }
  ctx.restore();
  ctx.restore();
}

// ------------------------------------------------------------------ module

export default {
  id: 'kitsune',
  name: { en: 'Yuki the Fox', sv: 'Räven Yuki' },
  title: { en: 'Keeper of the Garden', sv: 'Trädgårdens väktare' },
  bio: {
    en: 'Yuki has tended the shrine garden for three hundred springs, and every tail she grows marks a century of perfectly solved puzzles. She writes her numbers with a calligraphy brush and believes a calm mind, like a raked gravel path, finds every answer.',
    sv: 'Yuki har skött tempelträdgården i trehundra vårar, och varje svans hon fått markerar ett sekel av perfekt lösta gåtor. Hon skriver sina siffror med tuschpensel och tror att ett lugnt sinne, likt en krattad grusgång, hittar varje svar.',
  },
  lines: {
    greet: {
      en: ['Welcome to my garden. Shall we begin?', 'The koi are watching. Let us play gently.', 'Nine numbers, nine petals. Ready?', 'Breathe in, breathe out... now, the first square.', 'Ah, a new visitor! Mind the stepping stones.'],
      sv: ['Välkommen till min trädgård. Ska vi börja?', 'Koikarparna tittar på. Låt oss spela varsamt.', 'Nio siffror, nio kronblad. Redo?', 'Andas in, andas ut... och så första rutan.', 'Åh, en ny gäst! Akta trampstenarna.'],
    },
    cheer: {
      en: ['Lovely! Like a blossom opening.', 'A perfect line, smooth as raked gravel.', 'My tails are wagging, all three of them!', 'Beautiful brushwork!', 'The garden approves.'],
      sv: ['Underbart! Som en blomma som slår ut.', 'En perfekt rad, slät som krattat grus.', 'Mina svansar viftar, alla tre!', 'Vackert penseldrag!', 'Trädgården gillar det.'],
    },
    worried: {
      en: ['Oh dear, that number feels out of season.', 'Hmm, a weed among the flowers?', 'Careful, two of the same in one row.', 'My ears just drooped a little...', 'Take a breath. The answer will bloom.'],
      sv: ['Oj då, den siffran känns lite fel årstid.', 'Hm, ett ogräs bland blommorna?', 'Försiktigt, två likadana i samma rad.', 'Mina öron sjönk visst lite...', 'Ta ett andetag. Svaret slår snart ut.'],
    },
    hint: {
      en: ['Look where only one number can grow.', 'Count what each box is missing.', 'Sometimes the quietest square speaks first.', 'Follow the row like a stream to the sea.', 'One little candidate is hiding there.'],
      sv: ['Titta där bara en siffra kan växa.', 'Räkna vad varje ruta saknar.', 'Ibland talar den tystaste rutan först.', 'Följ raden som en bäck mot havet.', 'En liten kandidat gömmer sig där.'],
    },
    taunt: {
      en: ['Hehe, my fan hides a smile.', 'A fox always knows one move ahead.', 'Is that cell blushing, or is it you?', 'Patience, little one. I have plenty of tails.', 'The petals fall my way today.'],
      sv: ['Hihi, min solfjäder döljer ett leende.', 'En räv ligger alltid ett drag före.', 'Är det rutan som rodnar, eller du?', 'Tålamod, lilla vän. Jag har gott om svansar.', 'Kronbladen faller åt mitt håll i dag.'],
    },
    lose: {
      en: ['Splendid! You solved it like a true master.', 'My garden has never looked so orderly.', 'I bow to you. Truly elegant.', 'Even the old pine tree is impressed.', 'You may keep my fan as a souvenir. Almost.'],
      sv: ['Strålande! Du löste den som en sann mästare.', 'Min trädgård har aldrig sett så ordnad ut.', 'Jag bugar för dig. Verkligen elegant.', 'Till och med den gamla tallen är imponerad.', 'Du får behålla min solfjäder som minne. Nästan.'],
    },
    win: {
      en: ['The garden needs a little more tending. Again?', 'Every master was once a seedling.', 'Rest a moment by the pond, then try again.', 'Do not worry, cherry trees bloom every year.', 'A fox never laughs at a friend. Well, only a little.'],
      sv: ['Trädgården behöver lite mer omvårdnad. Igen?', 'Varje mästare var en gång ett frö.', 'Vila en stund vid dammen och försök sedan igen.', 'Oroa dig inte, körsbärsträden blommar varje år.', 'En räv skrattar aldrig åt en vän. Nåja, bara lite.'],
    },
  },
  color: '#e8742a',
  boss: false,
  scene: 'garden',
  height: 410,
  width: 300,
  head: { x: 0, y: -314, r: 68 },
  draw,
};
