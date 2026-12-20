// Lord Nekomaru - proud samurai cat, lord of the castle (scene: castle).
// Original design: silver tabby with a white muzzle and grand upturned whiskers;
// indigo-lacquered armour with vermilion lacing (do cuirass, sode shoulder
// plates, kusazuri tassets), a kabuto helmet with a golden crescent crest and
// holes for his ears, dark hakama with shin guards, tabi and zori. A sheathed
// katana and wakizashi at his hip (never drawn), a lacquered gunbai war fan
// with a red tassel in his left paw.
import {
  rig, makePoses, makeFaces, rootXform, upperXform, headXform, floorShadow, twoSeg, hand, face, flush,
  dizzy, impact, burst, sparkles, legs, shape, inside, INK, shade, rgba, ellipse, circle, clamp, lerp, TAU,
  bump, smooth, ribbon, ribbonPath, furPath, tuft, furStrokes, zori, fude, inkTrail, enso, kikko, knotTails, sprite,
} from './_kitA.js';
import { blob, volume } from '../kit.js';

const FUR = '#a4abb8';
const FUR_D = '#6a7080';
const STRIPE = '#4e5464';
const WHITE = '#f6f4f0';
const INDIGO = '#26306e';
const INDIGO_L = '#3d4ba0';
const LACE = '#e0502a';
const LACE_D = '#a3301a';
const GOLD = '#e2b443';
const GOLD_D = '#9c7420';
const HAKAMA = '#3a3446';
const PINK = '#f0909c';

// ------------------------------------------------------------------ poses

const EAR = { idle: 0, think: 0.1, happy: -0.1, sad: 0.8, angry: 0.9, taunt: 0, surprised: -0.3, win: -0.15, lose: 1.0 };
// gunbai: absolute angle of the paddle (0 = right, -PI/2 = up)
const GUN = { idle: -1.95, think: -2.3, happy: -2.4, sad: 1.9, angry: -2.7, taunt: -1.75, surprised: -2.2, win: -1.6, lose: -2.6 };
const faceOver = {
  idle: { lid: 0.36, mouth: 'smile', blush: 0 },
  think: { lid: 0.45, mouth: 'side', lookUp: 0.8 },
  happy: { eyes: 'happy', mouth: 'grin', blush: 0.3 },
  sad: { tears: 0.4 },
  angry: { pupil: 0.55 },
  taunt: { eyes: 'n', lid: 0.48, mouth: 'smirk', brow: 0.6 },
  surprised: { pupil: 0.5 },
  win: { eyes: 'happy', blush: 0.4 },
  lose: { tears: 1 },
};
for (const m of Object.keys(EAR)) faceOver[m] = { ...(faceOver[m] || {}), ear: EAR[m], gun: GUN[m] };

const DIMS = { shX: 50, shY: -228, hipX: 21, hipY: -142, headY: -300, L1: 56, L2: 52, thigh: 72, shin: 66, footX: 26 };
const HILT = [-30, 70]; // right paw on the katana hilt (relative to the right shoulder)
const CFG = {
  dims: DIMS,
  poses: makePoses({
    idle: { lh: [10, 74], lt: 'grip', rh: HILT, rt: 'fist', tilt: 0.02, stance: 1.15 },
    think: { lh: [-4, 96], lt: 'grip', rh: [-44, -18], rt: 'chin', tilt: -0.12, stance: 1.1 },
    happy: { lh: [56, 26], lt: 'grip', rh: [44, 10], rt: 'open', lean: -0.05, stance: 1.2 },
    sad: { lh: [-14, 104], lt: 'grip', rh: [-16, 100], rt: 'rest', stance: 0.95 },
    angry: { lh: [62, -26], lt: 'grip', rh: HILT, rt: 'fist', stance: 1.35 },
    taunt: { lh: [16, -20], lt: 'grip', rh: HILT, rt: 'fist', lean: -0.06, tilt: 0.1, stance: 1.2 },
    surprised: { lh: [30, -52], lt: 'grip', rh: [30, -50], rt: 'open' },
    win: { lh: [44, -102], lt: 'grip', rh: [-8, 84], rt: 'fist', stance: 1.3 },
    lose: { lh: [10, -92], lt: 'grip', rh: [10, -92], rt: 'open' },
  }),
  faces: makeFaces(faceOver),
};

const FACE = {
  eyeX: 23, eyeY: -2, eyeR: 12.5, eyeRy: 14, browY: -24, browW: 18, browThick: 4.5, browColor: WHITE,
  mouthY: 33, mouthW: 18, skin: FUR, lidColor: '#b9bfca', irisColor: '#9cc43a', slit: true, iris: 0.8,
  cheekX: 36, cheekY: 16, cheekR: 12, blushColor: '#ff8a9a', sweatX: 54, sweatY: -18, veinX: 36, veinY: -16,
  mouthOpts: { inside: '#5a1a2a' },
};
const HEAD = [[0, -50], [32, -46], [50, -30], [58, -6], [62, 14], [54, 30], [34, 44], [0, 50], [-34, 44], [-54, 30], [-62, 14], [-58, -6], [-50, -30], [-32, -46]];

// ------------------------------------------------------------------ tail

function drawTail(ctx, R) {
  const { t, s, q } = R;
  const angry = s.mood === 'angry' ? 1 : 0, sur = s.mood === 'surprised' ? 1 : 0;
  const sad = s.mood === 'sad' || s.mood === 'lose' || s.action === 'defeat' ? 1 : 0;
  const happy = s.mood === 'happy' || s.mood === 'win' ? 1 : 0;
  const k = smooth(s.moodT / 0.5);
  const N = 10, sp = [], ws = [];
  const sw = 1.2 + angry * 3 + happy * 1.5;
  let x = -36, y = R.hipY + 6, a = -2.95;
  if (sad) a = lerp(a, -3.3, k);
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    sp.push([x, y]);
    ws.push((24 - u * 8) * (1 + sur * 0.5 * k + angry * 0.2));
    const hook = u > 0.7 ? (sad ? 0.05 : 0.32) : 0;
    a += (0.13 + Math.sin(t * sw - u * 3) * 0.1) * (sad ? -0.5 : 1) + hook * (1 - sad);
    if (sur) a = lerp(a, -Math.PI / 2 - 0.3, 0.25 * k);
    x += Math.cos(a) * 19; y += Math.sin(a) * 19;
    if (y > R.rootY - 14) y = R.rootY - 14;
  }
  const rb = ribbon(sp, ws);
  const path = () => ribbonPath(ctx, rb, 0.6, sur || angry ? 7 : 0, 9);
  const g = ctx.createLinearGradient(sp[0][0], sp[0][1], sp[N][0], sp[N][1]);
  g.addColorStop(0, FUR_D); g.addColorStop(0.5, FUR); g.addColorStop(1, shade(FUR, 0.1));
  shape(ctx, path, g, { lw: 3.4 });
  if (q > 0) {
    inside(ctx, path, () => {
      ctx.lineCap = 'butt';
      for (let i = 1; i <= N; i += 2) {
        ctx.beginPath(); ctx.moveTo(rb.left[i][0], rb.left[i][1]); ctx.lineTo(rb.right[i][0], rb.right[i][1]);
        ctx.lineWidth = 8; ctx.strokeStyle = STRIPE; ctx.stroke();
      }
      circle(ctx, sp[N][0], sp[N][1], 13); ctx.fillStyle = STRIPE; ctx.fill();
    });
  }
}

// ------------------------------------------------------------------ armour pieces

/** A laced armour panel of `rows` lames between (x0,y0)-(x1,y1) in local coords. */
function lames(ctx, x0, y0, w, h, rows, q, o = {}) {
  const col = o.color || INDIGO, lh = h / rows;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * lh;
    const lame = () => { ctx.beginPath(); ctx.roundRect(x0, y, w, lh + 1.5, 3); };
    const g = ctx.createLinearGradient(0, y, 0, y + lh);
    g.addColorStop(0, shade(col, 0.28)); g.addColorStop(0.35, col); g.addColorStop(1, shade(col, -0.35));
    shape(ctx, lame, g, { lw: 2.2 });
    if (q > 0) {
      // vermilion lacing: dense vertical cords (kebiki odoshi)
      ctx.beginPath();
      const n = Math.max(2, Math.round(w / (o.dense ? 6 : 9)));
      for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * (w / n); ctx.moveTo(x, y + 2); ctx.lineTo(x, y + lh - 1); }
      ctx.lineWidth = o.dense ? 3 : 3.4; ctx.strokeStyle = LACE; ctx.stroke();
      if (q > 1) { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,200,160,0.55)'; ctx.stroke(); }
      // gold rivet line at the top of each lame
      ctx.beginPath(); ctx.moveTo(x0 + 2, y + 1.5); ctx.lineTo(x0 + w - 2, y + 1.5); ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(GOLD, 0.8); ctx.stroke();
    }
  }
  // bottom binding (hishinui) with cross stitches
  if (q > 0) {
    const by = y0 + h - 2;
    ctx.beginPath();
    for (let x = x0 + 4; x < x0 + w - 3; x += 7) { ctx.moveTo(x, by - 3); ctx.lineTo(x + 4, by + 1); ctx.moveTo(x + 4, by - 3); ctx.lineTo(x, by + 1); }
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#f4e8d0'; ctx.stroke();
  }
}

/** Cached version of lames(): rendered once per panel type, stretched to height h. */
function lamesS(ctx, x0, y0, w, h, rows, q, o = {}) {
  const H0 = o.h0 || 60;
  ctx.save(); ctx.translate(x0, y0); ctx.scale(1, h / H0);
  sprite(ctx, `nk-lames|${w}|${rows}|${H0}|${q > 1 ? 2 : q}|${o.dense ? 1 : 0}`, -4, -4, w + 8, H0 + 8, (g) => lames(g, 0, 0, w, H0, rows, q, o));
  ctx.restore();
}

function drawKusazuri(ctx, R) {
  // armoured skirt panels hanging from the waist, swinging with the legs
  const { q, t } = R;
  const wy = R.hipY - 16;
  const swing = (R.lK[0] + R.rK[0]) * 0.05;
  const panels = [[-2, -1], [2, 1], [0, 0]]; // back-to-front draw order: sides then centre
  for (const [i] of panels) {
    const sd = Math.sign(i);
    const knee = sd < 0 ? R.lK : sd > 0 ? R.rK : [(R.lK[0] + R.rK[0]) / 2, (R.lK[1] + R.rK[1]) / 2];
    const cx = i * 22 + swing + Math.sin(t * 1.4 + i) * 1.2;
    const len = Math.max(40, (knee[1] - wy) * 0.82);
    ctx.save();
    ctx.translate(cx, wy);
    ctx.rotate(sd * 0.12 + (knee[0] - i * 12) * 0.002);
    lamesS(ctx, -22, 0, 44, len, 3, q, { h0: 56 });
    ctx.restore();
  }
}

function drawSode(ctx, R, sd) {
  // big rectangular shoulder plate, hanging from the shoulder and following the upper arm a little
  const { q, t } = R;
  const sh = sd < 0 ? R.ls : R.rs, el = sd < 0 ? R.le : R.re;
  const ua = Math.atan2(el[1] - sh[1], el[0] - sh[0]);
  const hang = lerp(Math.PI / 2, ua, 0.55) - Math.PI / 2 + Math.sin(t * 1.6 + sd) * 0.03;
  ctx.save();
  ctx.translate(sh[0] + sd * 8, sh[1] - 10);
  ctx.rotate(hang + sd * 0.12);
  lamesS(ctx, -26, 0, 52, 62, 4, q, { h0: 62 });
  // gold kanamono plate at the top
  const top = () => { ctx.beginPath(); ctx.roundRect(-28, -6, 56, 9, 3); };
  const g = ctx.createLinearGradient(0, -6, 0, 3); g.addColorStop(0, shade(GOLD, 0.3)); g.addColorStop(1, GOLD_D);
  shape(ctx, top, g, { lw: 2.2 });
  if (q > 0) { for (const x of [-18, 0, 18]) { circle(ctx, x, -1.5, 2); ctx.fillStyle = shade(GOLD, 0.5); ctx.fill(); } }
  ctx.restore();
}

function drawDo(ctx, R) {
  const { shY, hipY, q, t } = R;
  const wy = hipY - 14;
  // under-kimono at the neck: white collar crossing (left over right)
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-46, shY + 4); ctx.quadraticCurveTo(-56, shY + 40, -46, wy);
    ctx.quadraticCurveTo(0, wy + 10, 46, wy);
    ctx.quadraticCurveTo(56, shY + 40, 46, shY + 4);
    ctx.quadraticCurveTo(0, shY - 8, -46, shY + 4);
    ctx.closePath();
  };
  // chest plate (munaita) + lames
  ctx.save();
  inside(ctx, torso, () => {
    lamesS(ctx, -60, shY + 30, 120, wy - shY - 22, 4, q, { dense: true, h0: 70 });
  });
  ctx.restore();
  const pl = () => {
    ctx.beginPath();
    ctx.moveTo(-40, shY + 2); ctx.quadraticCurveTo(-46, shY + 18, -48, shY + 34);
    ctx.lineTo(48, shY + 34); ctx.quadraticCurveTo(46, shY + 18, 40, shY + 2);
    ctx.quadraticCurveTo(0, shY + 12, -40, shY + 2); ctx.closePath();
  };
  const pg = ctx.createLinearGradient(-48, 0, 48, 0);
  pg.addColorStop(0, shade(INDIGO_L, 0.25)); pg.addColorStop(0.45, INDIGO_L); pg.addColorStop(1, shade(INDIGO, -0.4));
  shape(ctx, pl, pg, { lw: 3 });
  // gold trim + crest (a paw print in a ring)
  ctx.beginPath(); ctx.moveTo(-40, shY + 4); ctx.quadraticCurveTo(0, shY + 14, 40, shY + 4); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
  const cx = 0, cy = shY + 21;
  circle(ctx, cx, cy, 10); ctx.fillStyle = volume(ctx, cx, cy, 10, GOLD, 0.4, 0.35); ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INDIGO;
  ellipse(ctx, cx, cy + 2.5, 3.6, 3); ctx.fill();
  for (const [dx, dy] of [[-4.5, -2.5], [-1.5, -5], [1.5, -5], [4.5, -2.5]]) { circle(ctx, cx + dx, cy + dy, 1.5); ctx.fill(); }
  // outline + rim light of the whole do
  torso(); ctx.lineWidth = 3.4; ctx.strokeStyle = INK; ctx.stroke();
  if (q > 0) {
    ctx.save(); torso(); ctx.clip();
    const sg = ctx.createLinearGradient(30, 0, 56, 0); sg.addColorStop(0, 'rgba(10,10,40,0)'); sg.addColorStop(1, 'rgba(10,10,40,0.35)');
    ctx.fillStyle = sg; ctx.fillRect(30, shY - 10, 30, wy - shY + 20);
    const hg = ctx.createLinearGradient(-50, 0, -30, 0); hg.addColorStop(0, 'rgba(190,210,255,0.35)'); hg.addColorStop(1, 'rgba(190,210,255,0)');
    ctx.fillStyle = hg; ctx.fillRect(-60, shY - 10, 30, wy - shY + 20);
    ctx.restore();
  }
  // white under-collar and fur ruff at the neck
  const ruff = [[-16, shY - 10], [16, shY - 10], [10, shY + 6], [0, shY + 12], [-10, shY + 6]];
  furPath(ctx, ruff, 4, 3); ctx.fillStyle = WHITE; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(INK, 0.7); ctx.stroke();
  for (const [x0, x1] of [[-19, 1], [19, -1]]) {
    ctx.beginPath(); ctx.moveTo(x0, shY - 9); ctx.lineTo(x1, shY + 9);
    ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 5.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  }
  // belt (uwa-obi): braided cord, knotted at the front with swinging tails
  const by = wy - 2;
  const belt = () => { ctx.beginPath(); ctx.moveTo(-50, by - 6); ctx.quadraticCurveTo(0, by + 2, 50, by - 6); ctx.lineTo(50, by + 5); ctx.quadraticCurveTo(0, by + 13, -50, by + 5); ctx.closePath(); };
  shape(ctx, belt, '#e8dcc0', { lw: 2.6 });
  if (q > 0) { inside(ctx, belt, () => { ctx.beginPath(); for (let x = -50; x < 50; x += 6) { ctx.moveTo(x, by - 8); ctx.lineTo(x + 5, by + 12); } ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(120,90,50,0.5)'; ctx.stroke(); }); }
  knotTails(ctx, -14, by + 4, Math.PI / 2 + 0.15, 30, 7, t * 0.7, '#e8dcc0', INK, 0.5);
}

function swordsStatic(ctx, q) {
  // katana (long) and wakizashi (short), worn edge-up at the wearer's left hip (viewer's right)
  const by = 0;
  const swords = [
    { hx: 8, hy: by - 26, ang: 0.78, hilt: 44, saya: 112, w: 10 },
    { hx: 14, hy: by - 8, ang: 0.55, hilt: 32, saya: 76, w: 8.5 },
  ];
  for (const S of swords.slice().reverse()) {
    ctx.save(); ctx.translate(S.hx, S.hy); ctx.rotate(S.ang);
    const hw = S.w / 2;
    // saya (black lacquer scabbard) with a sheen
    const saya = () => { ctx.beginPath(); ctx.moveTo(S.hilt + 8, -hw - 0.5); ctx.quadraticCurveTo(S.hilt + S.saya * 0.6, -hw - 3, S.hilt + S.saya, -hw + 1); ctx.quadraticCurveTo(S.hilt + S.saya + 5, 0, S.hilt + S.saya, hw); ctx.lineTo(S.hilt + 8, hw + 0.5); ctx.closePath(); };
    const sg = ctx.createLinearGradient(0, -hw, 0, hw); sg.addColorStop(0, '#5a4a5a'); sg.addColorStop(0.3, '#1a1220'); sg.addColorStop(1, '#0a060c');
    shape(ctx, saya, sg, { lw: 2.4 });
    if (q > 0) { ctx.beginPath(); ctx.moveTo(S.hilt + 14, -hw + 2); ctx.lineTo(S.hilt + S.saya - 8, -hw + 1); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke(); }
    // kojiri (gold end cap) and koiguchi
    ctx.beginPath(); ctx.roundRect(S.hilt + S.saya - 6, -hw, 8, S.w, 3); ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
    // sageo cord wrapped around the scabbard, end dangling
    ctx.beginPath(); ctx.moveTo(S.hilt + 22, -hw); ctx.lineTo(S.hilt + 26, hw); ctx.moveTo(S.hilt + 28, -hw); ctx.lineTo(S.hilt + 32, hw);
    ctx.lineWidth = 2.6; ctx.strokeStyle = LACE; ctx.stroke();
    // tsuba (guard)
    ellipse(ctx, S.hilt + 4, 0, 4, S.w * 1.15);
    ctx.fillStyle = volume(ctx, S.hilt + 4, 0, S.w, GOLD, 0.35, 0.4); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    // tsuka (hilt): white silk wrap over black ray skin, diamond windows
    const tsuka = () => { ctx.beginPath(); ctx.roundRect(0, -hw + 0.5, S.hilt, S.w - 1, 3); };
    shape(ctx, tsuka, '#151018', { lw: 2.2 });
    if (q > 0) {
      inside(ctx, tsuka, () => {
        ctx.beginPath();
        for (let x = 2; x < S.hilt; x += 8) { ctx.moveTo(x, -hw); ctx.lineTo(x + 6, hw); ctx.moveTo(x + 6, -hw); ctx.lineTo(x, hw); }
        ctx.lineWidth = 2.6; ctx.strokeStyle = '#f1ead8'; ctx.stroke();
      });
    }
    // kashira (pommel cap)
    ctx.beginPath(); ctx.roundRect(-4, -hw, 6, S.w, 2); ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
}

function drawSwords(ctx, R) {
  const { q, t } = R;
  const by = R.hipY - 14;
  ctx.save(); ctx.translate(0, by);
  sprite(ctx, 'nk-swords|' + Math.min(q, 2), -16, -52, 176, 150, (g) => swordsStatic(g, q));
  ctx.restore();
  // sageo tail swinging under the katana
  const sx = 40, sy = by + 12, sw = Math.sin(t * 1.5) * 4;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 4 + sw * 0.4, sy + 16, sx + sw, sy + 30);
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.4; ctx.strokeStyle = LACE; ctx.stroke();
}

// ------------------------------------------------------------------ head

function drawEars(ctx, R) {
  const { f, t, q } = R;
  const e = f.ear || 0;
  const tw = Math.max(0, Math.sin(t * 0.77 + 1) - 0.94) * 8;
  for (const sd of [-1, 1]) {
    const flat = clamp(e, -0.3, 1.2);
    ctx.save();
    ctx.translate(sd * 30, -58 + Math.max(0, flat) * 4);
    ctx.rotate(sd * (0.3 + flat * 0.75 + (sd > 0 ? tw * 0.1 : 0)));
    const h = 44 * (1 - Math.max(0, flat) * 0.2) * (1 - Math.min(0, flat) * 0.4);
    const ear = () => { ctx.beginPath(); ctx.moveTo(-13, 4); ctx.quadraticCurveTo(-12, -h * 0.6, sd * 2, -h); ctx.quadraticCurveTo(14, -h * 0.5, 13, 4); ctx.closePath(); };
    shape(ctx, ear, volume(ctx, -4, -h * 0.4, h, FUR, 0.25, 0.3), { lw: 3.2 });
    const inner = () => { ctx.beginPath(); ctx.moveTo(-11, 4); ctx.quadraticCurveTo(-6, -h * 0.5, sd * 1.5, -h * 0.78); ctx.quadraticCurveTo(8, -h * 0.4, 11, 4); ctx.closePath(); };
    inner(); ctx.fillStyle = '#e9a7b0'; ctx.fill();
    ctx.beginPath(); for (let i = 0; i < 3; i++) { const x = -5 + i * 5; ctx.moveTo(x, 4); ctx.quadraticCurveTo(x + 1, -h * 0.25, x + (i - 1) * 3, -h * 0.45); }
    ctx.lineWidth = 1.8; ctx.strokeStyle = WHITE; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sd * 2, -h); ctx.lineTo(sd * 3, -h - 7); ctx.lineWidth = 2.2; ctx.strokeStyle = STRIPE; ctx.stroke();
    ctx.restore();
  }
}

function drawKabutoBack(ctx, R) {
  const q = R.q;
  sprite(ctx, 'nk-shikoro|' + q, -110, -58, 220, 92, (g) => kabutoBackStatic(g, q));
}
function kabutoBackStatic(ctx, q) {
  // shikoro: neck guard lames flaring out behind the head
  const fl = 0;
  for (let i = 2; i >= 0; i--) {
    const y = -26 + i * 13, w = 74 + i * 9 + fl;
    const lame = () => { ctx.beginPath(); ctx.moveTo(-w + 8, y - 8); ctx.quadraticCurveTo(0, y - 20, w - 8, y - 8); ctx.quadraticCurveTo(w + 4, y + 4, w, y + 12); ctx.quadraticCurveTo(0, y + 2, -w, y + 12); ctx.quadraticCurveTo(-w - 4, y + 4, -w + 8, y - 8); ctx.closePath(); };
    const g = ctx.createLinearGradient(0, y - 14, 0, y + 12); g.addColorStop(0, INDIGO_L); g.addColorStop(1, shade(INDIGO, -0.4));
    shape(ctx, lame, g, { lw: 2.6 });
    if (q > 0) {
      ctx.beginPath();
      for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const x = sd * (w - 6 - k * 7); ctx.moveTo(x, y - 2 + k * 0.5); ctx.lineTo(x - sd * 1, y + 8 - k * 1.5); }
      ctx.lineWidth = 3; ctx.strokeStyle = LACE; ctx.stroke();
    }
  }
}

function kabutoA(ctx, q) {
  // fukigaeshi (turned-back wings) at the sides
  for (const sd of [-1, 1]) {
    const fk = () => { ctx.beginPath(); ctx.moveTo(sd * 46, -36); ctx.quadraticCurveTo(sd * 70, -44, sd * 74, -26); ctx.quadraticCurveTo(sd * 66, -14, sd * 50, -16); ctx.closePath(); };
    shape(ctx, fk, volume(ctx, sd * 60, -32, 20, INDIGO_L, 0.3, 0.3), { lw: 2.6 });
    ctx.beginPath(); ctx.moveTo(sd * 52, -34); ctx.quadraticCurveTo(sd * 66, -38, sd * 70, -27); ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.stroke();
    if (q > 0) { circle(ctx, sd * 60, -28, 3.4); ctx.fillStyle = GOLD; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke(); }
  }
  // bowl (hachi) with ear holes: drawn as two halves around the ears
  const bowl = () => { ctx.beginPath(); ctx.moveTo(-50, -28); ctx.bezierCurveTo(-52, -74, -22, -88, 0, -88); ctx.bezierCurveTo(22, -88, 52, -74, 50, -28); ctx.quadraticCurveTo(0, -36, -50, -28); ctx.closePath(); };
  const bg = ctx.createRadialGradient(-18, -76, 4, 0, -50, 60);
  bg.addColorStop(0, shade(INDIGO_L, 0.45)); bg.addColorStop(0.5, INDIGO); bg.addColorStop(1, shade(INDIGO, -0.5));
  shape(ctx, bowl, bg, { lw: 3.2 });
  if (q > 0) {
    inside(ctx, bowl, () => {
      // suji ridges with gold edges
      ctx.beginPath();
      for (let i = -4; i <= 4; i++) { ctx.moveTo(i * 4, -88); ctx.quadraticCurveTo(i * 9, -60, i * 12.5, -28); }
      ctx.lineWidth = 1.6; ctx.strokeStyle = rgba(GOLD, 0.75); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-20, -68, 7, 14, -0.5, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
    });
  }
  // ear holes: dark openings, the ears poke out of them, gold lips tuck the ear bases in
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(sd * 30, -60); ctx.rotate(sd * 0.3);
    ellipse(ctx, 0, 0, 14, 7); ctx.fillStyle = '#120c18'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
}
function kabutoB(ctx, q) {
  for (const sd of [-1, 1]) {
    ctx.save(); ctx.translate(sd * 30, -60); ctx.rotate(sd * 0.3);
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 7, 0, 0.1, Math.PI - 0.1); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
    ctx.restore();
  }
  // tehen: the gold rosette at the top
  circle(ctx, 0, -88, 5); ctx.fillStyle = volume(ctx, 0, -88, 5, GOLD, 0.4, 0.3); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  // mabizashi (visor) with gold rim
  const vis = () => { ctx.beginPath(); ctx.moveTo(-54, -30); ctx.quadraticCurveTo(0, -42, 54, -30); ctx.quadraticCurveTo(56, -22, 48, -20); ctx.quadraticCurveTo(0, -30, -48, -20); ctx.quadraticCurveTo(-56, -22, -54, -30); ctx.closePath(); };
  shape(ctx, vis, vgr(ctx, -40, -20, shade(INDIGO_L, 0.2), shade(INDIGO, -0.3)), { lw: 2.8 });
  ctx.beginPath(); ctx.moveTo(-50, -22); ctx.quadraticCurveTo(0, -32, 50, -22); ctx.lineWidth = 2.4; ctx.strokeStyle = GOLD; ctx.stroke();
}
function drawKabuto(ctx, R) {
  const { q, t, s } = R;
  sprite(ctx, 'nk-kabutoA|' + q, -80, -94, 160, 82, (g) => kabutoA(g, q));
  drawEars(ctx, R);
  sprite(ctx, 'nk-kabutoB|' + q, -63, -97, 126, 82, (g) => kabutoB(g, q));
  // maedate: golden crescent moon crest rising from a lacquered holder
  const wob = Math.sin(t * 2.2) * 0.02 + (s.action === 'hit' ? Math.sin(t * 40) * 0.08 * (1 - s.actionT) : 0);
  ctx.save(); ctx.translate(0, -40); ctx.rotate(wob);
  sprite(ctx, 'nk-moon|' + q, -68, -70, 136, 76, (g) => moonStatic(g, q));
  if (q > 0) {
    // twinkle on the crest
    const tw = Math.max(0, Math.sin(t * 1.3)) ** 6;
    if (tw > 0.05) {
      ctx.save(); ctx.globalAlpha = tw; ctx.translate(44, -50);
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(1, -1, 9, 0); ctx.quadraticCurveTo(1, 1, 0, 9); ctx.quadraticCurveTo(-1, 1, -9, 0); ctx.quadraticCurveTo(-1, -1, 0, -9);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
    }
  }
  ctx.restore();
}
function moonStatic(ctx, q) {
  ctx.beginPath(); ctx.roundRect(-7, -10, 14, 12, 3); ctx.fillStyle = GOLD_D; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  const moon = () => {
    ctx.beginPath();
    ctx.moveTo(-62, -64); ctx.bezierCurveTo(-48, -14, 48, -14, 62, -64);
    ctx.bezierCurveTo(38, -28, -38, -28, -62, -64); ctx.closePath();
  };
  const mg = ctx.createLinearGradient(0, -64, 0, -14);
  mg.addColorStop(0, '#fff1b8'); mg.addColorStop(0.4, GOLD); mg.addColorStop(1, GOLD_D);
  shape(ctx, moon, mg, { lw: 2.6 });
  if (q > 0) { ctx.beginPath(); ctx.moveTo(-54, -58); ctx.bezierCurveTo(-36, -28, 36, -28, 54, -58); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke(); }
}
function vgr(ctx, y0, y1, a, b) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

function drawHead(ctx, R) {
  const { q, f, t, s } = R;
  const sh = R.look.x * 6;
  const bowShift = R.bow * 10;
  drawKabutoBack(ctx, R);
  // big cheek ruff
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const ang = (sd > 0 ? 0 : Math.PI) + sd * (-0.05 + i * 0.36);
      tuft(ctx, sd * 50, 10 + i * 9, ang, 26 - i * 3, 22, i % 2 ? FUR : shade(FUR, 0.12), INK, 2.6);
    }
  }
  const head = () => blob(ctx, HEAD, 0.42);
  shape(ctx, head, volume(ctx, -12, -14, 84, FUR, 0.22, 0.3), { q, rim: rgba('#e6f0ff', 0.75), rimW: 4, lw: 3.6 });
  inside(ctx, head, () => {
    ctx.save(); ctx.translate(0, bowShift);
    // tabby stripes on the forehead and cheeks
    ctx.fillStyle = STRIPE;
    ctx.beginPath();
    for (const x of [-11, 0, 11]) { ctx.moveTo(x - 4 + sh * 0.5, -46); ctx.lineTo(x + sh * 0.5, -22 + Math.abs(x) * 0.4); ctx.lineTo(x + 4 + sh * 0.5, -46); ctx.closePath(); }
    ctx.fill();
    ctx.beginPath();
    for (const sd of [-1, 1]) for (const [y, l] of [[2, 18], [12, 15], [22, 11]]) { ctx.moveTo(sd * 64, y); ctx.quadraticCurveTo(sd * (64 - l * 0.6), y - 2, sd * (64 - l), y + 3); }
    ctx.lineWidth = 4; ctx.strokeStyle = STRIPE; ctx.stroke();
    // white muzzle and chin
    const mg = ctx.createRadialGradient(sh, 28, 4, sh, 28, 40);
    mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.65, WHITE); mg.addColorStop(1, rgba(WHITE, 0));
    ctx.fillStyle = mg; ctx.fillRect(sh - 44, -12, 88, 70);
    flush(ctx, -44, 10, f.flush);
    ctx.restore();
  });
  ctx.save(); ctx.translate(0, bowShift);
  face(ctx, R, FACE);
  // muzzle puffs, nose, grand whiskers
  for (const sd of [-1, 1]) {
    ellipse(ctx, sh + sd * 9.5, 22, 11.5, 8.5); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(sh + sd * 9.5, 22, 11.5, 8.5, 0, sd > 0 ? -0.4 : Math.PI * 0.4, sd > 0 ? Math.PI * 0.6 : Math.PI * 1.4);
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(INK, 0.7); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(sh - 7, 10); ctx.quadraticCurveTo(sh, 7, sh + 7, 10); ctx.quadraticCurveTo(sh + 2, 18, sh, 18); ctx.quadraticCurveTo(sh - 2, 18, sh - 7, 10);
  ctx.fillStyle = PINK; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  ellipse(ctx, sh - 2, 11, 2, 1.2); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  // whiskers: long and proudly upturned (droop when sad, bristle when angry)
  const droop = (s.mood === 'sad' || s.mood === 'lose') ? 1 : 0;
  const bristle = s.mood === 'angry' || s.mood === 'surprised' ? 1 : 0;
  const tw = Math.sin(t * 4) * 1.2 * (Math.sin(t * 0.6) > 0.6 ? 1 : 0);
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const y0 = 20 + i * 4, x0 = sh + sd * 18;
      const endY = lerp(y0 - 22 + i * 10, y0 + 16 + i * 6, droop) - bristle * 4 + tw;
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(x0 + sd * 24, y0 + 2, x0 + sd * 44, endY + 10 - droop * 8, x0 + sd * (60 - i * 4), endY);
    }
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.lineWidth = 0.9; ctx.strokeStyle = rgba(INK, 0.55); ctx.stroke();
  }
  // bushy white brow tufts over the eyes (pompous)
  if (q > 0) {
    for (const sd of [-1, 1]) {
      const bx = sd * 30 + sh, by = FACE.browY - 2 - f.brow * 5;
      ctx.beginPath(); ctx.moveTo(bx - sd * 10, by + 3); ctx.quadraticCurveTo(bx + sd * 6, by - 6 - f.brow * 3, bx + sd * 20, by - 12 - f.btilt * -8);
      ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    }
  }
  ctx.restore();
  drawKabuto(ctx, R);
}

// ------------------------------------------------------------------ arms & props

function gunbai(ctx, x, y, ang, R) {
  const { q, t } = R;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2);
  // handle (from the paw up to the paddle), paddle above (negative y)
  ctx.beginPath(); ctx.roundRect(-3.5, -40, 7, 56, 3);
  ctx.fillStyle = '#5a3420'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  // tassel cord at the handle end
  const sw = Math.sin(t * 2.3) * 5;
  ctx.beginPath(); ctx.moveTo(0, 16); ctx.quadraticCurveTo(sw * 0.4, 26, sw, 34); ctx.lineWidth = 2.4; ctx.strokeStyle = LACE; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sw - 4, 32); ctx.lineTo(sw * 1.3 - 6, 50); ctx.lineTo(sw * 1.3 + 6, 50); ctx.lineTo(sw + 4, 32); ctx.closePath();
  ctx.fillStyle = LACE; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
  sprite(ctx, 'nk-gunbai|' + q, -42, -134, 84, 104, (g) => gunbaiPaddle(g, q));
  ctx.restore();
}

function gunbaiPaddle(ctx, q) {
  // paddle: broad gourd shape, vermilion lacquer with a black rim, gold sun ring and the seven stars
  const pad = () => {
    ctx.beginPath(); ctx.moveTo(0, -34);
    ctx.bezierCurveTo(-10, -38, -22, -46, -26, -62); ctx.bezierCurveTo(-34, -84, -40, -112, -22, -122);
    ctx.quadraticCurveTo(-8, -128, 0, -122); ctx.quadraticCurveTo(8, -128, 22, -122);
    ctx.bezierCurveTo(40, -112, 34, -84, 26, -62); ctx.bezierCurveTo(22, -46, 10, -38, 0, -34); ctx.closePath();
  };
  const g = ctx.createLinearGradient(-36, 0, 36, 0); g.addColorStop(0, '#e8584a'); g.addColorStop(0.45, '#c8302a'); g.addColorStop(1, '#7a1410');
  shape(ctx, pad, g, { lw: 3 });
  inside(ctx, pad, () => {
    pad(); ctx.lineWidth = 9; ctx.strokeStyle = '#140c10'; ctx.stroke();
    pad(); ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.save(); ctx.translate(0, -2); ctx.scale(0.9, 0.93); ctx.translate(0, -6); ctx.stroke(); ctx.restore();
    circle(ctx, 0, -86, 15); ctx.lineWidth = 3.4; ctx.strokeStyle = GOLD; ctx.stroke();
    circle(ctx, 0, -86, 9); ctx.fillStyle = volume(ctx, 0, -86, 9, GOLD, 0.45, 0.3); ctx.fill();
    if (q > 0) {
      ctx.fillStyle = '#ffe9a0';
      for (const [px, py] of [[-14, -112], [-6, -107], [2, -110], [10, -106], [14, -98], [22, -100], [19, -110]]) { circle(ctx, px, py, 1.9); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-20, -70); ctx.bezierCurveTo(-28, -92, -30, -110, -18, -116); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
    }
    // central rib
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, -70); ctx.moveTo(0, -102); ctx.lineTo(0, -124); ctx.lineWidth = 3; ctx.strokeStyle = '#140c10'; ctx.stroke();
  });
}

function arm(ctx, R, sd) {
  const sh = sd < 0 ? R.ls : R.rs, el = sd < 0 ? R.le : R.re, w = sd < 0 ? R.lh : R.rh, ang = sd < 0 ? R.lang : R.rang;
  const type = sd < 0 ? R.lt : R.rt;
  const { q, t } = R;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const end = [w[0] - ca * 6, w[1] - sa * 6];
  // armoured sleeve (kote): indigo brocade with gold plates on the forearm
  twoSeg(ctx, sh, el, end, { color: '#2e2a48', w0: 30, w1: 25, w2: 22, q, rim: rgba('#a8b4ff', 0.4), light: 0.2, dark: 0.4 });
  if (q > 0) {
    const fa = Math.atan2(end[1] - el[1], end[0] - el[0]), L = Math.hypot(end[0] - el[0], end[1] - el[1]);
    ctx.save(); ctx.translate(el[0], el[1]); ctx.rotate(fa);
    for (let i = 0; i < 3; i++) {
      const x = 10 + i * (L - 18) / 3;
      ctx.beginPath(); ctx.roundRect(x, -8, (L - 18) / 3 - 3, 16, 3);
      ctx.fillStyle = vgr(ctx, -8, 8, shade(INDIGO_L, 0.25), INDIGO); ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
    }
    circle(ctx, 2, 0, 6); ctx.fillStyle = volume(ctx, 2, 0, 6, GOLD, 0.4, 0.35); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
  if (sd < 0) gunbai(ctx, w[0] + ca * 6, w[1] + sa * 6, R.f.gun ?? -1.7, R);
  else if (type === 'brush') {
    const st = R.f.stroke || 0;
    fude(ctx, w[0] + ca * 8, w[1] + sa * 8, lerp(ang + 0.9, -0.6 + R.f.strokeU * 1.6, st), 62);
  }
  hand(ctx, w[0], w[1], ang, type === 'brush' ? 'grip' : type, sd, { skin: FUR, q, paw: true, pad: PINK, size: 1.0 });
}

// ------------------------------------------------------------------ draw

function draw(ctx, s) {
  const R = rig(s, CFG);
  const { q, t } = R;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  floorShadow(ctx, R, 100);
  rootXform(ctx, R);
  ctx.save(); upperXform(ctx, R); drawTail(ctx, R); ctx.restore();
  legs(ctx, R, {
    color: HAKAMA, w: [40, 36, 30], ankle: 14, q, pelvisDrop: 26,
    shoe: (c, x, y, sd) => zori(c, x, y, sd, { sock: '#3a3548', strap: LACE, sole: '#d8c08a' }),
    detail: (c, h, k, a, sd) => {
      // suneate shin guard: indigo plates with gold hinges
      const ang = Math.atan2(a[1] - k[1], a[0] - k[0]);
      c.save(); c.translate((k[0] + a[0]) / 2, (k[1] + a[1]) / 2 + 4); c.rotate(ang - Math.PI / 2);
      const L = Math.hypot(a[0] - k[0], a[1] - k[1]);
      const sg = () => { c.beginPath(); c.roundRect(-14, -L / 2 + 4, 28, L - 6, 6); };
      shape(c, sg, vgr(c, -L / 2, L / 2, INDIGO_L, shade(INDIGO, -0.3)), { lw: 2.4 });
      if (q > 0) {
        c.beginPath(); for (const x of [-7, 0, 7]) { c.moveTo(x, -L / 2 + 8); c.lineTo(x, L / 2 - 6); } c.lineWidth = 2; c.strokeStyle = GOLD; c.stroke();
        c.beginPath(); c.moveTo(-14, -L / 2 + 14); c.lineTo(14, -L / 2 + 14); c.moveTo(-14, L / 2 - 10); c.lineTo(14, L / 2 - 10); c.lineWidth = 2.6; c.strokeStyle = LACE; c.stroke();
      }
      c.restore();
    },
  });
  ctx.save(); upperXform(ctx, R); drawKusazuri(ctx, R); ctx.restore();
  ctx.save();
  upperXform(ctx, R);
  drawDo(ctx, R);
  drawSwords(ctx, R);
  drawSode(ctx, R, -1); drawSode(ctx, R, 1);
  ctx.save(); headXform(ctx, R); ctx.scale(1.1, 1.1); drawHead(ctx, R); ctx.restore();
  arm(ctx, R, 1);
  arm(ctx, R, -1);
  if (s.action === 'place') {
    const a = s.actionT, u = clamp((a - 0.2) / 0.55);
    const cx = R.rs[0] + 150, cy = R.rs[1] - 14, pts = [];
    for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push([cx - 16 + k * 30 + Math.sin(k * 3) * 4, cy - 30 + k * 58]); }
    const fade = 1 - smooth((a - 0.82) / 0.18);
    enso(ctx, cx, cy, 44, clamp((a - 0.1) / 0.5), 0.7 * fade, '#1c1f3a');
    inkTrail(ctx, pts, u, fade, 11, '#141628');
  }
  const hx = R.headX, hy = R.headY;
  dizzy(ctx, hx, hy - 110, 70, 14, t, R.fx.dizzy);
  impact(ctx, hx + 76, hy - 10, 26, R.fx.impact);
  burst(ctx, R.lh[0] - 20, R.lh[1] - 40, 56, R.fx.burst, t, '#ffe7a0');
  if (q > 0) sparkles(ctx, 0, R.shY - 50, 140, 120, t, R.fx.sparkle, '#fff2b8');
  ctx.restore();
  ctx.restore();
}

export default {
  id: 'nekomaru',
  name: { en: 'Lord Nekomaru', sv: 'Herr Nekomaru' },
  title: { en: 'Lord of the Castle', sv: 'Borgens herre' },
  bio: {
    en: 'Lord Nekomaru has guarded the castle keep for nine lives and counting, and he will gladly tell you about every one of them. His armour is spotless, his whiskers are magnificent, and his katana stays politely in its scabbard: in his castle, battles are fought with numbers.',
    sv: 'Herr Nekomaru har vaktat borgens torn i nio liv och räknar fortfarande, och han berättar gärna om vartenda ett. Hans rustning är fläckfri, hans morrhår magnifika och hans katana stannar artigt i skidan: i hans borg utkämpas striderna med siffror.',
  },
  lines: {
    greet: {
      en: ['Halt! Who approaches my castle? Ah, a puzzler. Enter!', 'Kneel... no, wait, just sit. Let us duel with digits!', 'My castle walls are nine by nine. Can you breach them?', 'A samurai never rushes. Nor should you.', 'Welcome, honoured guest. Mind the moat.'],
      sv: ['Halt! Vem närmar sig min borg? Ah, en gåtlösare. Stig på!', 'Knäböj... nej, vänta, sätt dig bara. Nu duellerar vi med siffror!', 'Mina borgmurar är nio gånger nio. Kan du ta dig igenom?', 'En samuraj har aldrig bråttom. Det ska inte du heller ha.', 'Välkommen, ärade gäst. Akta vallgraven.'],
    },
    cheer: {
      en: ['Splendid! A wall falls before you!', 'Honourable work, warrior!', 'Hmph. Even I could not have done better. Almost.', 'My whiskers tremble with respect!', 'A clean strike, straight down the column!'],
      sv: ['Utmärkt! En mur faller för dig!', 'Hedervärt arbete, krigare!', 'Hmpf. Inte ens jag kunde gjort det bättre. Nästan.', 'Mina morrhår darrar av respekt!', 'Ett rent hugg, rakt ner genom kolumnen!'],
    },
    worried: {
      en: ['A misstep! The guards are whispering.', 'That number has wandered into the wrong district.', 'Steady your paw, warrior.', 'Hmm. My scrolls say otherwise.', 'Even the bravest samurai trips on a step.'],
      sv: ['Ett felsteg! Vakterna viskar redan.', 'Den siffran har vandrat in i fel kvarter.', 'Stadga tassen, krigare.', 'Hm. Mina skriftrullar säger något annat.', 'Även den modigaste samuraj snubblar på en trappa.'],
    },
    hint: {
      en: ['Study the battlefield: which box lacks only one?', 'A wise general checks every row before charging.', 'There. That square is undefended.', 'Count the enemies in this column, then strike.', 'Patience. The weakest gate reveals itself.'],
      sv: ['Studera slagfältet: vilken ruta saknar bara en?', 'En klok general kollar varje rad innan anfallet.', 'Där. Den rutan är oförsvarad.', 'Räkna fienderna i kolumnen, och slå sedan till.', 'Tålamod. Den svagaste porten visar sig själv.'],
    },
    taunt: {
      en: ['My strategy is flawless, like my fur.', 'Ho ho! You will need more than luck to storm my keep.', 'Nine lives, nine digits, zero mistakes.', 'Bow before the crescent moon!', 'Is that the best your army can do?'],
      sv: ['Min strategi är felfri, precis som min päls.', 'Ho ho! Det krävs mer än tur för att storma mitt torn.', 'Nio liv, nio siffror, noll misstag.', 'Buga inför halvmånen!', 'Är det det bästa din armé klarar?'],
    },
    lose: {
      en: ['My castle has fallen... with honour!', 'I yield! You are a true shogun of squares.', 'Magnificent. I shall write a poem about this defeat.', 'My helmet is off to you. Figuratively.', 'You have bested Lord Nekomaru. Tell everyone. Gently.'],
      sv: ['Min borg har fallit... med heder!', 'Jag ger mig! Du är en sann rutornas shogun.', 'Magnifikt. Jag ska skriva en dikt om detta nederlag.', 'Jag lyfter på hjälmen för dig. Bildligt talat.', 'Du har besegrat Herr Nekomaru. Berätta för alla. Varsamt.'],
    },
    win: {
      en: ['The walls hold! Train harder, young warrior.', 'Retreat, regroup, return!', 'Even a castle was built one stone at a time.', 'Ho ho! The crescent moon shines on me today.', 'Come back when your blade, I mean pencil, is sharper.'],
      sv: ['Murarna håller! Träna hårdare, unga krigare.', 'Retirera, samla dig, kom tillbaka!', 'Även en borg byggdes en sten i taget.', 'Ho ho! Halvmånen lyser på mig i dag.', 'Kom tillbaka när din klinga, jag menar penna, är vassare.'],
    },
  },
  color: '#3d4ba0',
  boss: false,
  scene: 'castle',
  height: 420,
  width: 310,
  head: { x: 0, y: -300, r: 70 },
  draw,
};
