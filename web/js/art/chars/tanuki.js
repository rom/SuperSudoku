// Ponta the Tanuki - jolly gamer, host of the game room (scene: gameroom).
// Original design: a round raccoon-dog with a dark eye mask, cream muzzle and
// brows, a drum-like belly, a white hachimaki with a red sun, an indigo happi
// coat with a seigaiha collar and kikko lining, a twisted red-and-white rope
// belt, a big straw kasa hat on his back, geta sandals and a bushy ringed
// tail. He clutches a (fictional) handheld console that shows a tiny Sudoku.
import {
  rig, makePoses, makeFaces, rootXform, upperXform, headXform, floorShadow, twoSeg, hand, face, flush,
  dizzy, impact, burst, sparkles, legs, shape, inside, INK, shade, rgba, ellipse, circle, clamp, lerp, TAU,
  bump, smooth, ribbon, ribbonPath, furPath, tuft, furStrokes, fude, inkTrail, enso, seigaiha, kikko, knotTails,
  starPath, limb,
} from './_kitA.js';
import { blob, volume } from '../kit.js';

const FUR = '#a7825a';
const FUR_L = '#c9a57a';
const FUR_D = '#5c4230';
const MASK = '#3a2a22';
const CREAM = '#f7ead2';
const HAPPI = '#2f4f8c';
const HAPPI_D = '#1c3160';
const RED = '#d23a2e';
const STRAW = '#d9b46a';
const SHELL = '#f2e4c4';
const SCREEN = '#9fe0b0';

// ------------------------------------------------------------------ poses

const EAR = { idle: 0, think: 0.1, happy: -0.15, sad: 0.8, angry: 0.7, taunt: 0, surprised: -0.3, win: -0.2, lose: 0.95 };
// both: 1 = console held with both paws between them; 0 = in the left paw
const BOTH = { idle: 1, think: 0, happy: 0, sad: 1, angry: 0, taunt: 0, surprised: 0, win: 0, lose: 0 };
const faceOver = {
  idle: { lid: 0.08, mouth: 'smile', blush: 0.4 },
  think: { mouth: 'side', lid: 0.3 },
  happy: { blush: 0.8 },
  taunt: { eyes: 'wink', mouth: 'tongue' },
  win: { blush: 1 },
};
for (const m of Object.keys(EAR)) faceOver[m] = { ...(faceOver[m] || {}), ear: EAR[m], both: BOTH[m] };

const DIMS = { shX: 52, shY: -196, hipX: 26, hipY: -100, headY: -282, L1: 48, L2: 46, thigh: 50, shin: 46, footX: 30 };
const CFG = {
  dims: DIMS,
  poses: makePoses({
    idle: { lh: [-26, 58], lt: 'grip', rh: [-26, 58], rt: 'grip', tilt: 0.04, stance: 1.05 },
    think: { lh: [-18, 64], lt: 'grip', rh: [-36, -84], rt: 'open', tilt: -0.12, hdx: 4 },
    happy: { lh: [54, 10], lt: 'grip', rh: [60, 20], rt: 'open' },
    sad: { lh: [-32, 80], lt: 'grip', rh: [-32, 80], rt: 'grip', hdy: 10 },
    angry: { lh: [-10, 64], lt: 'grip', rh: [36, -50], rt: 'fist', stance: 1.25 },
    taunt: { lh: [-14, 62], lt: 'grip', rh: [80, -14], rt: 'point', lean: -0.06, tilt: 0.12 },
    surprised: { lh: [30, -46], lt: 'grip', rh: [30, -46], rt: 'open' },
    win: { lh: [46, -96], lt: 'grip', rh: [56, -92], rt: 'fist' },
    lose: { lh: [-6, -74], lt: 'grip', rh: [-6, -74], rt: 'open', crouch: 0.2 },
  }),
  faces: makeFaces(faceOver),
};

const FACE = {
  eyeX: 24, eyeY: 0, eyeR: 13, eyeRy: 14.5, browY: -26, browW: 17, browThick: 5, browColor: MASK,
  mouthY: 36, mouthW: 20, skin: FUR, lidColor: '#4a382c', irisColor: '#8a5a2a', iris: 0.74,
  cheekX: 40, cheekY: 20, cheekR: 13, blushColor: '#ff7a7a', sweatX: 56, sweatY: -26, veinX: 38, veinY: -38,
  mouthOpts: { inside: '#5a1a22', tongue: '#ec7a84' },
};
const HEAD = [[0, -54], [34, -50], [54, -32], [62, -6], [64, 18], [54, 36], [30, 50], [0, 54], [-30, 50], [-54, 36], [-64, 18], [-62, -6], [-54, -32], [-34, -50]];

// ------------------------------------------------------------------ back pieces

function drawHat(ctx, R) {
  // big straw kasa slung on the back, peeking out around the shoulders and head
  const { q, t, shY } = R;
  const cx = -14, cy = shY - 6, r = 96;
  const tl = -0.35 + Math.sin(t * 1.1) * 0.02;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(tl); ctx.scale(1, 0.92);
  circle(ctx, 0, 0, r);
  const g = ctx.createRadialGradient(-20, -24, 6, 0, 0, r);
  g.addColorStop(0, shade(STRAW, 0.25)); g.addColorStop(0.7, STRAW); g.addColorStop(1, shade(STRAW, -0.3));
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    // woven straw: radial spokes and concentric rings
    ctx.beginPath();
    const n = q > 1 ? 36 : 20;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3)); }
    ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(shade(STRAW, -0.45), 0.55); ctx.stroke();
    ctx.beginPath();
    for (let k = 1; k <= 5; k++) { const rr = (r * k) / 5.6; ctx.moveTo(rr, 0); ctx.arc(0, 0, rr, 0, TAU); }
    ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(shade(STRAW, -0.4), 0.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r - 6, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = rgba(shade(STRAW, -0.5), 0.6); ctx.stroke();
  }
  // peaked crown of the kasa (seen from behind as a shaded cone)
  const pk = ctx.createRadialGradient(-6, -8, 2, 0, 0, 34);
  pk.addColorStop(0, rgba(shade(STRAW, 0.5), 0.9)); pk.addColorStop(1, rgba(STRAW, 0));
  ctx.fillStyle = pk; ctx.fillRect(-34, -34, 68, 68);
  circle(ctx, 0, 0, 7); ctx.fillStyle = shade(STRAW, -0.35); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

function drawTail(ctx, R) {
  const { t, s, q } = R;
  const happy = s.mood === 'happy' || s.mood === 'win' || s.action === 'cheer' ? 1 : 0;
  const sad = s.mood === 'sad' || s.mood === 'lose' || s.action === 'defeat' ? 1 : 0;
  const sur = s.mood === 'surprised' ? 1 : 0, angry = s.mood === 'angry' ? 1 : 0;
  const k = smooth(s.moodT / 0.5);
  const N = 7, sp = [], ws = [];
  const wag = Math.sin(t * (1.6 + happy * 6)) * (0.12 + happy * 0.2);
  let x = 40, y = R.hipY + 6, a = lerp(-0.55, 0.25, sad * k) + wag - sur * 0.5 * k;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    sp.push([x, y]);
    ws.push((26 + Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.85) * 50) * (1 + sur * 0.3 * k + angry * 0.15));
    a += (-0.12 + Math.sin(t * 1.8 - u * 2.5) * 0.06) * (sad ? -0.6 : 1);
    x += Math.cos(a) * 21; y += Math.sin(a) * 21;
    if (y > R.rootY - 20) y = R.rootY - 20;
  }
  ws[N] = 10;
  const rb = ribbon(sp, ws);
  const path = () => ribbonPath(ctx, rb, 0.5, q > 0 ? 9 : 0, 21);
  const g = ctx.createLinearGradient(sp[0][0], sp[0][1], sp[N][0], sp[N][1]);
  g.addColorStop(0, FUR_D); g.addColorStop(0.3, FUR); g.addColorStop(0.8, FUR_L); g.addColorStop(1, FUR_D);
  shape(ctx, path, g, { lw: 3.4 });
  if (q > 0) {
    inside(ctx, path, () => {
      // dark rings + black tip
      for (const i of [2, 4, 6]) {
        const p = sp[i], d = Math.atan2(sp[i + 1][1] - p[1], sp[i + 1][0] - p[0]);
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(d);
        ctx.beginPath(); ctx.moveTo(-6, -60); ctx.quadraticCurveTo(4, 0, -6, 60); ctx.lineTo(6, 60); ctx.quadraticCurveTo(16, 0, 6, -60); ctx.closePath();
        ctx.fillStyle = rgba(MASK, 0.5); ctx.fill(); ctx.restore();
      }
      circle(ctx, sp[N][0], sp[N][1], 26); ctx.fillStyle = MASK; ctx.fill();
      const seeds = [];
      for (let i = 1; i < N; i++) { const p = sp[i], d = Math.atan2(sp[i + 1][1] - p[1], sp[i + 1][0] - p[0]); seeds.push([p[0], p[1] - 12, d - 0.3], [p[0], p[1] + 14, d + 0.3]); }
      furStrokes(ctx, seeds, 20, 'rgba(255,240,210,0.35)', 1.6);
    });
  }
}

// ------------------------------------------------------------------ body

function drawBody(ctx, R) {
  const { shY, hipY, q, t, s } = R;
  const by = hipY - 22; // belt line
  // drum belly breathes; on 'cheer' it gets a happy drum bounce
  const drum = s.action === 'cheer' ? bump(s.actionT * 2 % 1) * 3 : 0;
  const bw = 68 + R.s.breath * 1.5 + drum, bh = 58;
  const bellyC = [0, shY + 58];
  // happi coat back panels
  const coat = () => {
    ctx.beginPath();
    ctx.moveTo(-20, shY - 12); ctx.quadraticCurveTo(-56, shY - 10, -62, shY + 10);
    ctx.quadraticCurveTo(-82, shY + 70, -72, hipY + 18);
    ctx.lineTo(72, hipY + 18);
    ctx.quadraticCurveTo(82, shY + 70, 62, shY + 10);
    ctx.quadraticCurveTo(56, shY - 10, 20, shY - 12); ctx.closePath();
  };
  const cg = ctx.createLinearGradient(-80, 0, 80, 0);
  cg.addColorStop(0, shade(HAPPI, 0.2)); cg.addColorStop(0.5, HAPPI); cg.addColorStop(1, shade(HAPPI, -0.4));
  shape(ctx, coat, cg, { lw: 3.4, q, rim: rgba('#9ab8ff', 0.5), rimW: 3 });
  // belly (cream fur) bulging out between the open coat
  const belly = () => { ellipse(ctx, bellyC[0], bellyC[1], bw * 0.62, bh * 0.98); };
  shape(ctx, belly, volume(ctx, -10, bellyC[1] - 18, bw, CREAM, 0.2, 0.22), { lw: 3 });
  if (q > 0) {
    inside(ctx, belly, () => {
      ctx.beginPath(); ctx.arc(2, bellyC[1] + 14, 3.5, 0.2, Math.PI - 0.2); ctx.lineWidth = 2; ctx.strokeStyle = rgba(FUR_D, 0.6); ctx.stroke();
      const sg = ctx.createRadialGradient(-14, bellyC[1] - 24, 4, -14, bellyC[1] - 24, 30); sg.addColorStop(0, 'rgba(255,255,255,0.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(-50, bellyC[1] - 60, 80, 70);
      furStrokes(ctx, [[-20, bellyC[1] - 40, -1.4], [-6, bellyC[1] - 46, -1.6], [10, bellyC[1] - 44, -1.8], [24, bellyC[1] - 36, -2]], 8, rgba(FUR, 0.5), 1.3);
    });
  }
  // coat front panels with the collar band (eri): seigaiha on deep indigo
  for (const sd of [-1, 1]) {
    const front = () => {
      ctx.beginPath();
      ctx.moveTo(sd * 18, shY - 12);
      ctx.quadraticCurveTo(sd * 30, shY + 30, sd * (bw * 0.6 + 2), bellyC[1] + 4);
      ctx.quadraticCurveTo(sd * (bw * 0.6 + 4), hipY + 4, sd * 52, hipY + 18);
      ctx.lineTo(sd * 74, hipY + 18);
      ctx.quadraticCurveTo(sd * 82, shY + 70, sd * 62, shY + 10);
      ctx.quadraticCurveTo(sd * 56, shY - 10, sd * 18, shY - 12); ctx.closePath();
    };
    shape(ctx, front, cg, { lw: 3.2 });
    if (q > 0) {
      inside(ctx, front, () => {
        // hem stripe of white lines (happi decoration)
        ctx.fillStyle = HAPPI_D; ctx.fillRect(-90, hipY + 2, 180, 16);
        ctx.beginPath(); for (const yy of [hipY + 6, hipY + 13]) { ctx.moveTo(-90, yy); ctx.lineTo(90, yy); }
        ctx.lineWidth = 2; ctx.strokeStyle = '#e8eefc'; ctx.stroke();
        // fold shading
        ctx.beginPath(); ctx.moveTo(sd * 50, shY + 30); ctx.quadraticCurveTo(sd * 62, shY + 60, sd * 60, hipY); ctx.lineWidth = 2.4; ctx.strokeStyle = rgba(HAPPI_D, 0.6); ctx.stroke();
      });
    }
    // collar band
    const eri = () => {
      ctx.beginPath();
      ctx.moveTo(sd * 18, shY - 14); ctx.quadraticCurveTo(sd * 30, shY + 30, sd * (bw * 0.6 + 2), bellyC[1] + 4);
      ctx.quadraticCurveTo(sd * (bw * 0.6 + 4), hipY + 4, sd * 52, hipY + 18);
      ctx.lineTo(sd * 66, hipY + 18);
      ctx.quadraticCurveTo(sd * (bw * 0.6 + 18), hipY, sd * (bw * 0.6 + 16), bellyC[1]);
      ctx.quadraticCurveTo(sd * 42, shY + 22, sd * 34, shY - 12); ctx.closePath();
    };
    shape(ctx, eri, q > 0 ? seigaiha(ctx, '#e9eefb', '#18264a', 7, 3) : '#18264a', { lw: 2.6 });
  }
  // the hat cord across the chest
  ctx.beginPath(); ctx.moveTo(-40, shY - 2); ctx.quadraticCurveTo(-6, shY + 24, 34, shY + 4);
  ctx.lineWidth = 4.6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = '#c99a52'; ctx.stroke();
  // twisted red-and-white rope belt with a knot and two tassels
  const belt = () => { ctx.beginPath(); ctx.moveTo(-72, by - 6); ctx.quadraticCurveTo(0, by + 14, 72, by - 6); ctx.lineTo(72, by + 8); ctx.quadraticCurveTo(0, by + 28, -72, by + 8); ctx.closePath(); };
  shape(ctx, belt, RED, { lw: 3 });
  if (q > 0) {
    inside(ctx, belt, () => {
      ctx.beginPath();
      for (let x = -76; x < 76; x += 9) { const yy = by + 4 + (x * x) / 72 / 72 * -10 + 8; ctx.moveTo(x, yy - 12); ctx.quadraticCurveTo(x + 6, yy - 4, x + 4, yy + 10); }
      ctx.lineWidth = 3.6; ctx.strokeStyle = '#fff6ea'; ctx.stroke();
    });
  }
  knotTails(ctx, 26, by + 12, Math.PI / 2 - 0.2, 30, 8, t * 0.8, RED, INK, 0.6);
}

// ------------------------------------------------------------------ head

function drawEars(ctx, R) {
  const { f, t } = R;
  const e = f.ear || 0;
  const tw = Math.max(0, Math.sin(t * 0.9 + 0.5) - 0.94) * 8;
  for (const sd of [-1, 1]) {
    const flat = clamp(e, -0.4, 1.2);
    ctx.save();
    ctx.translate(sd * 40, -40 + Math.max(0, flat) * 8);
    ctx.rotate(sd * (0.45 + flat * 0.7 + (sd < 0 ? tw * 0.12 : 0)));
    const ear = () => { ctx.beginPath(); ctx.moveTo(-18, 8); ctx.quadraticCurveTo(-20, -24, 0, -30); ctx.quadraticCurveTo(20, -24, 18, 8); ctx.closePath(); };
    shape(ctx, ear, volume(ctx, -4, -12, 30, MASK, 0.25, 0.3), { lw: 3.2 });
    const inn = () => { ctx.beginPath(); ctx.moveTo(-10, 6); ctx.quadraticCurveTo(-11, -14, 0, -19); ctx.quadraticCurveTo(11, -14, 10, 6); ctx.closePath(); };
    inn(); ctx.fillStyle = '#e0b89a'; ctx.fill();
    ctx.beginPath(); for (let i = 0; i < 3; i++) { const x = -5 + i * 5; ctx.moveTo(x, 6); ctx.quadraticCurveTo(x, -6, x + (i - 1) * 3, -12); }
    ctx.lineWidth = 1.8; ctx.strokeStyle = CREAM; ctx.stroke();
    ctx.restore();
  }
}

function drawHead(ctx, R) {
  const { q, f, t, s } = R;
  const sh = R.look.x * 6;
  const bowShift = R.bow * 10;
  drawEars(ctx, R);
  // fluffy cheek ruff
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const ang = (sd > 0 ? 0 : Math.PI) + sd * (0.0 + i * 0.36);
      tuft(ctx, sd * 54, 12 + i * 10, ang, 24 - i * 3, 22, i % 2 ? FUR_L : FUR, INK, 2.6);
    }
  }
  const head = () => blob(ctx, HEAD, 0.42);
  shape(ctx, head, volume(ctx, -12, -16, 88, FUR, 0.22, 0.3), { q, rim: rgba('#ffe2b8', 0.7), rimW: 4, lw: 3.6 });
  inside(ctx, head, () => {
    ctx.save(); ctx.translate(0, bowShift);
    // light forehead blaze
    const bg = ctx.createRadialGradient(sh * 0.6, -40, 2, sh * 0.6, -40, 26);
    bg.addColorStop(0, rgba(CREAM, 0.9)); bg.addColorStop(1, rgba(CREAM, 0));
    ctx.fillStyle = bg; ctx.fillRect(-30, -70, 60, 60);
    // the tanuki mask: dark patches around the eyes drooping onto the cheeks
    ctx.fillStyle = MASK;
    for (const sd of [-1, 1]) {
      const ex = sd * FACE.eyeX + sh;
      ctx.beginPath();
      ctx.moveTo(ex - sd * 16, -14);
      ctx.bezierCurveTo(ex - sd * 8, -26, ex + sd * 20, -24, ex + sd * 26, -6);
      ctx.bezierCurveTo(ex + sd * 32, 14, ex + sd * 24, 34, ex + sd * 10, 30);
      ctx.bezierCurveTo(ex - sd * 2, 26, ex - sd * 8, 18, ex - sd * 14, 12);
      ctx.bezierCurveTo(ex - sd * 20, 4, ex - sd * 20, -6, ex - sd * 16, -14);
      ctx.fill();
    }
    // cream brows above the mask
    ctx.fillStyle = CREAM;
    for (const sd of [-1, 1]) { ellipse(ctx, sd * (FACE.eyeX + 2) + sh, -24, 12, 5.5, sd * 0.2); ctx.fill(); }
    // muzzle
    const mg = ctx.createRadialGradient(sh, 30, 4, sh, 30, 32);
    mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.7, CREAM); mg.addColorStop(1, rgba(CREAM, 0));
    ctx.fillStyle = mg; ctx.fillRect(sh - 40, 0, 80, 64);
    flush(ctx, -50, 10, f.flush);
    ctx.restore();
  });
  ctx.save(); ctx.translate(0, bowShift);
  face(ctx, R, FACE);
  // nose: a big round black button
  const nx = sh, ny = 20 + R.look.y * 1.5;
  ctx.beginPath(); ctx.moveTo(nx - 9, ny - 2); ctx.quadraticCurveTo(nx, ny - 7, nx + 9, ny - 2); ctx.quadraticCurveTo(nx + 7, ny + 8, nx, ny + 9); ctx.quadraticCurveTo(nx - 7, ny + 8, nx - 9, ny - 2);
  ctx.fillStyle = '#1e1416'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, nx - 3, ny - 1.5, 3, 1.6); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(nx, ny + 9); ctx.lineTo(nx, ny + 14); ctx.lineWidth = 2; ctx.strokeStyle = rgba(INK, 0.8); ctx.stroke();
  if (q > 0) {
    ctx.beginPath();
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const x = nx + sd * (14 + i * 5), y = ny + 10 + (i % 2) * 4; ctx.moveTo(x + 1.1, y); ctx.arc(x, y, 1.1, 0, TAU); }
    ctx.fillStyle = rgba(FUR_D, 0.8); ctx.fill();
  }
  ctx.restore();
  // hachimaki: white headband with a red sun, knot at the side with fluttering tails
  const hb = () => { ctx.beginPath(); ctx.moveTo(-62, -30); ctx.quadraticCurveTo(0, -50, 62, -30); ctx.lineTo(60, -16); ctx.quadraticCurveTo(0, -36, -60, -16); ctx.closePath(); };
  const hg = ctx.createLinearGradient(0, -46, 0, -16); hg.addColorStop(0, '#ffffff'); hg.addColorStop(1, '#dcd8d0');
  shape(ctx, hb, hg, { lw: 3 });
  if (q > 0) { inside(ctx, hb, () => { ctx.beginPath(); for (let x = -50; x <= 50; x += 14) { ctx.moveTo(x, -44); ctx.quadraticCurveTo(x + 3, -34, x - 2, -22); } ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(120,110,100,0.35)'; ctx.stroke(); }); }
  circle(ctx, sh * 0.4, -32, 8.5); ctx.fillStyle = volume(ctx, sh * 0.4, -32, 8.5, RED, 0.3, 0.2); ctx.fill();
  const wind = 1 + (s.mood === 'happy' || s.mood === 'win' ? 1 : 0) + (s.action === 'cheer' || s.action === 'enter' ? 1.5 : 0);
  knotTails(ctx, -58, -24, Math.PI - 0.5, 38, 10, t, '#f6f3ee', INK, wind);
}

// ------------------------------------------------------------------ console

function gameConsole(ctx, x, y, ang, R) {
  const { q, t, s } = R;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const W = 70, H = 44;
  const body = () => { ctx.beginPath(); ctx.roundRect(-W / 2, -H / 2, W, H, 12); };
  const g = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  g.addColorStop(0, shade(SHELL, 0.4)); g.addColorStop(0.5, SHELL); g.addColorStop(1, shade(SHELL, -0.25));
  shape(ctx, body, g, { lw: 3 });
  ctx.beginPath(); ctx.roundRect(-W / 2 + 3, H / 2 - 7, W - 6, 4, 2); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fill();
  // screen bezel + glowing screen with a tiny 3x3 board and a blinking cursor
  ctx.beginPath(); ctx.roundRect(-15, -17, 30, 28, 4); ctx.fillStyle = '#2c2a3a'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  const glowK = s.mood === 'happy' || s.mood === 'win' ? 0.25 + 0.2 * Math.sin(t * 8) : 0;
  const sg = ctx.createLinearGradient(0, -14, 0, 8);
  sg.addColorStop(0, shade(SCREEN, 0.3 + glowK)); sg.addColorStop(1, shade(SCREEN, -0.15 + glowK));
  ctx.fillStyle = sg; ctx.fillRect(-12, -14, 24, 22);
  if (q > 0) {
    ctx.beginPath();
    for (let i = 1; i < 3; i++) { ctx.moveTo(-12 + i * 8, -14); ctx.lineTo(-12 + i * 8, 8); ctx.moveTo(-12, -14 + i * 22 / 3); ctx.lineTo(12, -14 + i * 22 / 3); }
    ctx.lineWidth = 0.9; ctx.strokeStyle = 'rgba(20,60,40,0.7)'; ctx.stroke();
    // pixel "digits"
    ctx.fillStyle = '#245a3a';
    for (const [cx, cy] of [[0, 0], [2, 1], [1, 2], [0, 2]]) ctx.fillRect(-10 + cx * 8 + 1.5, -12.5 + cy * 7.33 + 1, 3, 4);
    const cur = Math.floor(t * 1.5) % 9, on = Math.sin(t * 10) > 0;
    if (on) { ctx.lineWidth = 1.4; ctx.strokeStyle = '#e8452e'; ctx.strokeRect(-12 + (cur % 3) * 8 + 0.7, -14 + Math.floor(cur / 3) * 7.33 + 0.7, 6.6, 5.9); }
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(-2, -14); ctx.lineTo(-12, -2); ctx.closePath(); ctx.fill();
  }
  // d-pad
  ctx.save(); ctx.translate(-25, -2);
  ctx.beginPath(); ctx.roundRect(-3.5, -9, 7, 18, 1.5); ctx.roundRect(-9, -3.5, 18, 7, 1.5);
  ctx.fillStyle = '#2c2a3a'; ctx.fill();
  ctx.restore();
  // A/B buttons (B presses when he is playing)
  const press = s.mood === 'idle' && Math.sin(t * 7) > 0.6 ? 1 : 0;
  for (const [bx, by, c] of [[22, -6, '#e8452e'], [28, 3, '#e8b02e']]) {
    circle(ctx, bx, by + press * 0.8, 4.8); ctx.fillStyle = volume(ctx, bx, by, 4.8, c, 0.4, 0.3); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  }
  // speaker grille
  if (q > 0) { ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(18 + i * 4, 12); ctx.lineTo(21 + i * 4, 17); } ctx.lineWidth = 1.4; ctx.strokeStyle = rgba(INK, 0.5); ctx.stroke(); }
  ctx.restore();
}

// ------------------------------------------------------------------ arms

function arm(ctx, R, sd) {
  const sh = sd < 0 ? R.ls : R.rs, el = sd < 0 ? R.le : R.re, w = sd < 0 ? R.lh : R.rh, ang = sd < 0 ? R.lang : R.rang;
  const type = sd < 0 ? R.lt : R.rt;
  const { q } = R;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const end = [w[0] - ca * 4, w[1] - sa * 4];
  // short, wide happi sleeve over the upper arm; the furry forearm comes out of the cuff
  const ua = Math.atan2(el[1] - sh[1], el[0] - sh[0]);
  const ux = Math.cos(ua), uy = Math.sin(ua), nx = -uy, ny = ux;
  const sl = [sh[0] - ux * 8, sh[1] - uy * 8], se = [el[0] + ux * 12, el[1] + uy * 12];
  const fa = Math.atan2(end[1] - el[1], end[0] - el[0]);
  limb(ctx, el[0], el[1], end[0], end[1], 28, 22, 0); ctx.fillStyle = INK; ctx.fill();
  limb(ctx, el[0], el[1], end[0], end[1], 22, 16, 0);
  ctx.fillStyle = volume(ctx, (el[0] + end[0]) / 2, (el[1] + end[1]) / 2, 30, FUR_D, 0.25, 0.3); ctx.fill();
  const sw = Math.sin(R.t * 2 + sd) * 2;
  const sleeve = () => {
    ctx.beginPath();
    ctx.moveTo(sl[0] + nx * 22, sl[1] + ny * 22);
    ctx.quadraticCurveTo((sl[0] + se[0]) / 2 + nx * 30, (sl[1] + se[1]) / 2 + ny * 30, se[0] + nx * 30, se[1] + ny * 30 + 4 + sw);
    ctx.quadraticCurveTo(se[0] + ux * 8, se[1] + uy * 8 + 6, se[0] - nx * 30, se[1] - ny * 30 + 4 + sw);
    ctx.quadraticCurveTo((sl[0] + se[0]) / 2 - nx * 28, (sl[1] + se[1]) / 2 - ny * 28, sl[0] - nx * 22, sl[1] - ny * 22);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(sl[0] - 30, sl[1], se[0] + 30, se[1]);
  g.addColorStop(0, shade(HAPPI, 0.15)); g.addColorStop(1, shade(HAPPI, -0.35));
  shape(ctx, sleeve, g, { lw: 3, q, rim: rgba('#9ab8ff', 0.5), rimW: 3 });
  if (q > 0) {
    inside(ctx, sleeve, () => {
      ctx.save(); ctx.translate(se[0], se[1]); ctx.rotate(ua);
      ctx.fillStyle = HAPPI_D; ctx.fillRect(-10, -44, 22, 88);
      ctx.beginPath(); ctx.moveTo(-6, -44); ctx.lineTo(-6, 44); ctx.moveTo(-1, -44); ctx.lineTo(-1, 44); ctx.lineWidth = 1.8; ctx.strokeStyle = '#e8eefc'; ctx.stroke();
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(sl[0] + nx * 8, sl[1] + ny * 8); ctx.quadraticCurveTo((sl[0] + se[0]) / 2 + nx * 14, (sl[1] + se[1]) / 2 + ny * 14, se[0] + nx * 14 - ux * 12, se[1] + ny * 14 - uy * 12);
      ctx.lineWidth = 2; ctx.strokeStyle = rgba(HAPPI_D, 0.7); ctx.stroke();
    });
  }
  void fa;
  if (type === 'brush') {
    const st = R.f.stroke || 0;
    fude(ctx, w[0] + ca * 8, w[1] + sa * 8, lerp(ang + 0.9, -0.6 + R.f.strokeU * 1.6, st), 58);
  }
  hand(ctx, w[0], w[1], ang, type === 'brush' ? 'grip' : type, sd, { skin: MASK, q, paw: true, pad: '#8a6a5a', size: 1.05 });
}

// ------------------------------------------------------------------ feet

function getaFoot(ctx, x, y, sd, q) {
  ctx.save(); ctx.translate(x, y);
  // two wooden teeth and the board
  for (const tx of [-12, 12]) { ctx.beginPath(); ctx.rect(sd * 4 + tx - 4, -9, 8, 9); ctx.fillStyle = '#7a5530'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.beginPath(); ctx.roundRect(sd * 4 - 26, -16, 52, 8, 3);
  const g = ctx.createLinearGradient(0, -16, 0, -8); g.addColorStop(0, '#d8a868'); g.addColorStop(1, '#9a6a38');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  // round dark paw with toes
  const paw = () => { ctx.beginPath(); ctx.moveTo(-18 + sd * 2, -15); ctx.quadraticCurveTo(-20 + sd * 2, -34, sd * 4, -34); ctx.quadraticCurveTo(24 + sd * 4, -34, 22 + sd * 4, -15); ctx.closePath(); };
  shape(ctx, paw, volume(ctx, sd * 2 - 6, -28, 24, MASK, 0.3, 0.3), { lw: 2.6 });
  if (q > 0) { ctx.beginPath(); for (const tx of [-6, 2, 10]) { ctx.moveTo(sd * 4 + tx, -16); ctx.lineTo(sd * 4 + tx, -22); } ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,240,220,0.35)'; ctx.stroke(); }
  // red hanao thong
  ctx.beginPath(); ctx.moveTo(sd * 4 - 18, -16); ctx.quadraticCurveTo(sd * 4, -28, sd * 4 + 18, -16);
  ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3.2; ctx.strokeStyle = RED; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const R = rig(s, CFG);
  const { q, t } = R;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  floorShadow(ctx, R, 104);
  rootXform(ctx, R);
  ctx.save(); upperXform(ctx, R); drawHat(ctx, R); drawTail(ctx, R); ctx.restore();
  legs(ctx, R, {
    color: FUR_D, w: [42, 34, 30], ankle: 14, q, pelvisDrop: 24, creases: false,
    shoe: (c, x, y, sd) => getaFoot(c, x, y, sd, q),
    detail: q > 1 ? (c, h, k, a, sd) => furStrokes(c, [[k[0] - sd * 8, k[1] - 4, 1.2 + sd * 0.3], [k[0] - sd * 10, k[1] + 12, 1.5 + sd * 0.2]], 9, 'rgba(255,235,200,0.25)', 1.3) : null,
  });
  ctx.save();
  upperXform(ctx, R);
  drawBody(ctx, R);
  ctx.save(); headXform(ctx, R); ctx.scale(1.12, 1.12); drawHead(ctx, R); ctx.restore();
  // console: between both paws (two-handed moods) or in the left paw
  const both = clamp(R.f.both ?? 0) * clamp(1 - (Math.hypot(R.lh[0] - R.rh[0], R.lh[1] - R.rh[1]) - 56) / 40);
  const cx = lerp(R.lh[0] + 8, (R.lh[0] + R.rh[0]) / 2, both), cy = lerp(R.lh[1] - 14, (R.lh[1] + R.rh[1]) / 2 - 6, both);
  const cang = lerp(R.lang - Math.PI / 2 + 0.2, 0, both) * (1 - both) + (s.mood === 'sad' ? 0.25 : 0) * both;
  arm(ctx, R, 1);
  if (both < 0.5) { arm(ctx, R, -1); gameConsole(ctx, cx, cy, cang, R); }
  else { gameConsole(ctx, cx, cy, cang, R); arm(ctx, R, -1); }
  if (both >= 0.5 && R.rt !== 'brush') {
    // re-draw the right paw over the console so both paws grip it
    hand(ctx, R.rh[0], R.rh[1], R.rang, 'grip', 1, { skin: MASK, q, paw: true, pad: '#8a6a5a', size: 1.05 });
  }
  if (both >= 0.5 && q > 1) {
    // screen light on his belly and chin
    const gg = ctx.createRadialGradient(cx, cy - 20, 4, cx, cy - 20, 70);
    gg.addColorStop(0, 'rgba(160,240,190,0.22)'); gg.addColorStop(1, 'rgba(160,240,190,0)');
    ctx.fillStyle = gg; ctx.fillRect(cx - 70, cy - 90, 140, 140);
  }
  if (s.action === 'place') {
    const a = s.actionT, u = clamp((a - 0.2) / 0.55);
    const ex = R.rs[0] + 150, ey = R.rs[1] - 14, pts = [];
    for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push([ex - 16 + k * 30 + Math.sin(k * 3) * 4, ey - 30 + k * 58]); }
    const fade = 1 - smooth((a - 0.82) / 0.18);
    enso(ctx, ex, ey, 44, clamp((a - 0.1) / 0.5), 0.7 * fade, '#2a1a12');
    inkTrail(ctx, pts, u, fade, 11, '#1a1010');
  }
  const hx = R.headX, hy = R.headY;
  dizzy(ctx, hx, hy - 96, 70, 14, t, R.fx.dizzy);
  impact(ctx, hx + 80, hy - 10, 28, R.fx.impact);
  burst(ctx, R.rh[0] + 20, R.rh[1], 50, R.fx.burst, t, '#c8ffd8');
  if (q > 0) {
    sparkles(ctx, 0, R.shY - 50, 140, 120, t, R.fx.sparkle, '#e8fff0');
    // happy/win: little pixel stars pop out of the console
    const pa = (s.mood === 'happy' || s.mood === 'win') ? R.k : 0;
    if (pa > 0.05) {
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.8 + i / 4) % 1;
        const px = cx + Math.sin(i * 2.4 + t) * 30 * ph, py = cy - 20 - ph * 90;
        ctx.save(); ctx.globalAlpha = pa * bump(ph);
        starPath(ctx, px, py, 7, t * 2 + i, 5, 0.5); ctx.fillStyle = i % 2 ? '#ffe06a' : '#9fe0b0'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'tanuki',
  name: { en: 'Ponta the Tanuki', sv: 'Tanukin Ponta' },
  title: { en: 'Champion of the Game Room', sv: 'Spelrummets mästare' },
  bio: {
    en: 'Ponta has never met a game he would not play, from go and shogi to the blinking handheld he keeps in his happi coat. He drums his belly when a puzzle is going well, and he always, always wants one more round.',
    sv: 'Ponta har aldrig mött ett spel han inte vill spela, från go och shogi till den blinkande handkonsolen han har i sin happi-rock. Han trummar på magen när en gåta går bra, och han vill alltid, alltid köra en runda till.',
  },
  lines: {
    greet: {
      en: ['Player two has entered the game! Let us go!', 'New level unlocked! Ready, set, solve!', 'Snacks? Check. Headband? Check. Sudoku? Check!', 'Welcome to my game room! Mind the cables.', 'Ponta here! Press start whenever you like.'],
      sv: ['Spelare två har anslutit! Nu kör vi!', 'Ny bana upplåst! Klara, färdiga, lös!', 'Snacks? Check. Pannband? Check. Sudoku? Check!', 'Välkommen till mitt spelrum! Akta sladdarna.', 'Ponta här! Tryck start när du vill.'],
    },
    cheer: {
      en: ['Combo! Do it again!', 'Ding ding ding! Line cleared!', 'High score material, right there!', 'That deserves a belly drum! Pon pon!', 'Achievement unlocked: Box Boss!'],
      sv: ['Kombo! Gör det igen!', 'Pling pling pling! Raden klar!', 'Det där är rekordmaterial!', 'Det förtjänar en magtrumma! Pong pong!', 'Prestation upplåst: Rutornas boss!'],
    },
    worried: {
      en: ['Oops, a glitch in the matrix!', 'Uh oh, that one costs a heart.', 'Wait, wait, rewind that!', 'My tail just puffed up. That is a bad sign.', 'Lag! It must have been lag.'],
      sv: ['Hoppsan, en bugg i matrisen!', 'Oj då, den kostar ett hjärta.', 'Vänta, vänta, spola tillbaka!', 'Min svans blev alldeles yvig. Det är ett dåligt tecken.', 'Lagg! Det måste ha varit lagg.'],
    },
    hint: {
      en: ['Pro tip: check the box with the most numbers.', 'Secret move: only one digit fits there!', 'Speedrunners always scan the rows first.', 'Psst, I peeked at the walkthrough. Look there!', 'Try the column, it is practically glowing.'],
      sv: ['Proffstips: kolla rutan med flest siffror.', 'Hemligt drag: bara en siffra passar där!', 'Speedrunners skannar alltid raderna först.', 'Psst, jag kikade i guiden. Titta där!', 'Prova kolumnen, den lyser ju nästan.'],
    },
    taunt: {
      en: ['Too slow! I am on a speedrun here.', 'Hehe, I know all the cheat codes.', 'Is that your final answer? Bwahaha!', 'My belly is bigger and so is my score!', 'Button mashing will not save you now!'],
      sv: ['För långsamt! Jag kör speedrun här.', 'Hihi, jag kan alla fuskkoder.', 'Är det ditt slutgiltiga svar? Bwahaha!', 'Min mage är större och det är min poäng också!', 'Knapptryckande räddar dig inte nu!'],
    },
    lose: {
      en: ['GG! You are the new high score!', 'Whoa, flawless run! Respect!', 'I need a rematch. And a snack.', 'Okay, okay, you beat the boss level. Me.', 'Pon pon! That was a legendary play!'],
      sv: ['GG! Du är det nya rekordet!', 'Wow, felfri runda! Respekt!', 'Jag kräver revansch. Och ett mellanmål.', 'Okej, okej, du klarade bossbanan. Mig.', 'Pong pong! Det där var legendariskt spelat!'],
    },
    win: {
      en: ['Game over... but insert coin and try again!', 'Respawn and go again, you have got this!', 'Every pro started on easy mode.', 'Ha! The tanuki takes the round!', 'Tip: save often, guess never.'],
      sv: ['Game over... men stoppa i ett mynt och försök igen!', 'Återuppstå och kör igen, du fixar det!', 'Alla proffs började på lätt nivå.', 'Ha! Tanukin tar rundan!', 'Tips: spara ofta, gissa aldrig.'],
    },
  },
  color: '#2f4f8c',
  boss: false,
  scene: 'gameroom',
  height: 380,
  width: 320,
  head: { x: 0, y: -282, r: 72 },
  draw,
};
