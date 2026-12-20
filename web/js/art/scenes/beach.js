// Japanese beach: a great vermilion torii standing in the sea, a distant
// snow-capped volcano, pine-crowned rocky islets, a wooden pier with a moored
// boat, striped beach umbrellas with a goza mat and watermelon, and a
// kakigōri (shaved ice) stall with noren, lanterns and the 氷 banner.
// Seasons: sakura / green pine / momiji / snow; summer nights get fireworks.
// Storm: towering Hokusai-like curling waves, rain and lightning.
// drawAnim: shore waves and foam, glitter paths under the sun or moon,
// sparkles, gulls, the fluttering banner, torii reflection shimmer, spray.
import {
  unit, dprOf, memo, makeCanvas, glowAt, bloom, gradedLayer, GRADE, mc, vignette, lightPool, bossUnderglow,
  skyFill, stars, nebula, planet, moon, cloud, softCloud, streaks, godRays, lightning, drawBolt, drawFlash, rain,
  twinkles, moodAnim, moodFront, SEASON, seasonFall, fireworks, brush, kanjiIce, seigaiha, woodRect, pine, seasonTree,
} from './_kitB.js';
import { rng, clamp, lerp, mix, shade, rgba, TAU, noise1, curve, contactShadow, roundRect } from '../kit.js';

const SKY = {
  day: [[0, '#2f7fd0'], [0.55, '#7fbcea'], [0.9, '#cfe8f4'], [1, '#f4eedc']],
  dusk: [[0, '#2a2a6a'], [0.35, '#7a4a8a'], [0.65, '#e8708a'], [0.85, '#ffa060'], [1, '#ffd890']],
  night: [[0, '#03081a'], [0.55, '#0f1a42'], [1, '#2a3a6c']],
  storm: [[0, '#0e1418'], [0.55, '#26343a'], [1, '#56706e']],
  boss: [[0, '#0e020c'], [0.45, '#3c0826'], [0.82, '#9a1c3a'], [1, '#ff6a3a']],
  cosmic: [[0, '#05021a'], [0.5, '#1a0c48'], [1, '#55307e']],
};
// sea colours: horizon, middle, near
const SEA = {
  day: ['#a8d8e4', '#3a9ec2', '#1a6e98'],
  dusk: ['#ffc890', '#b07090', '#3a3a70'],
  night: ['#3a4a7a', '#16224e', '#0a1232'],
  storm: ['#6a7a78', '#34484a', '#1a282c'],
  boss: ['#c04a4a', '#4a1028', '#1e0612'],
  cosmic: ['#8a5ac0', '#2e1e60', '#120a30'],
};
const SAND = { day: '#ecd6a8', dusk: '#ecd6a8', night: '#ecd6a8', storm: '#c8b898', boss: '#ecd6a8', cosmic: '#ecd6a8' };
const lit = (mood) => (mood === 'night' ? 1 : mood === 'dusk' ? 0.7 : mood === 'storm' ? 0.6 : mood === 'boss' ? 0.8 : mood === 'cosmic' ? 0.7 : 0);

function layout(w, h) {
  const u = unit(w, h), port = h > w * 1.1;
  const S = 0.8 * Math.min(w, h), side = Math.max(0, (w - S) / 2);
  const HY = h * (port ? 0.255 : 0.47), SY = h * (port ? 0.7 : 0.735);
  const L = { u, port, S, side, HY, SY, w, h, cx: w / 2 };
  const ts = port ? u * 0.95 : clamp(side * 0.8 / 300, u * 0.5, u * 1.05);
  L.torii = { x: port ? w * 0.64 : w - side * 0.5, y: HY + (SY - HY) * (port ? 0.25 : 0.3), s: ts };
  L.volc = { x: port ? w * 0.2 : Math.max(side * 0.42, w * 0.1), s: port ? u * 0.75 : u };
  L.sun = { x: L.torii.x - ts * 110, y: HY - u * 38 }; // dusk sun, low behind the torii
  L.day = { x: port ? w * 0.82 : w - side * 0.22, y: h * 0.11 };
  L.moon = { x: port ? w * 0.42 : Math.max(side * 0.75, w * 0.16), y: h * 0.11 };
  const ps = port ? u * 0.7 : Math.min(u, side / 380 + u * 0.2);
  L.stall = { x: port ? w * 0.75 : w - side * 0.42, y: h * (port ? 0.92 : 0.865), s: ps };
  L.umb = { x: port ? w * 0.2 : side * 0.5, y: h * (port ? 0.95 : 0.95), s: ps };
  L.pier = { x0: -u * 30, y0: SY + (h - SY) * 0.18, x1: port ? w * 0.36 : side * 0.98, y1: HY + (SY - HY) * 0.32, w0: u * 120, w1: u * 26 };
  L.tree = { x: w + u * 30, y: -u * 30, s: port ? u * 0.55 : u * 0.8 };
  L.islets = port
    ? [{ x: w * 0.92, z: 0.18, s: u * 0.7 }]
    : [{ x: L.torii.x + ts * 210, z: 0.24, s: u * 0.9 }, { x: side * 0.12, z: 0.1, s: u * 0.6 }, { x: L.volc.x + u * 330, z: 0.06, s: u * 0.45 }];
  if (side > u * 600) L.islets.push({ x: w - side * 0.95, z: 0.14, s: u * 0.7 });
  L.umb2 = side > u * 520 ? { x: w - side * 0.95, y: h * 0.91, s: ps * 0.85 } : null;
  L.occ = occluders(L);
  return L;
}

/** Sub-paths covering the props that stand in front of the sea, so the sea animation can be clipped around them. */
function occluders(L) {
  const list = [];
  const { x, y, s } = L.stall, W = 250 * s, Hr = 230 * s, ry = y - Hr;
  list.push((c) => { c.moveTo(x - W * 0.68, ry + 12 * s); c.lineTo(x - W * 0.52, ry - 52 * s); c.lineTo(x + W * 0.52, ry - 52 * s); c.lineTo(x + W * 0.68, ry + 12 * s); c.closePath(); });
  list.push((c) => c.rect(x - W / 2 - 10 * s, ry + 12 * s, W + 20 * s, Hr - 12 * s));
  for (const U of [L.umb, L.umb2]) {
    if (!U) continue;
    const R = 130 * U.s, tx = U.x - 18 * U.s, ty = U.y - 230 * U.s;
    list.push((c) => { c.moveTo(tx + R * 1.05, ty + R * 0.05); c.ellipse(tx, ty - R * 0.05, R * 1.05, R * 0.42, -0.12, 0, TAU); c.closePath(); });
  }
  const P = L.pier;
  const at = (t) => { const e = Math.pow(t, 0.8); return [lerp(P.x0, P.x1, e), lerp(P.y0, P.y1, e), lerp(P.w0, P.w1, e)]; };
  list.push((c) => {
    for (let i = 0; i <= 8; i++) { const [px, py, pw] = at(i / 8); if (i) c.lineTo(px - pw * 0.12, py - pw * 0.22); else c.moveTo(px - pw * 0.12, py - pw * 0.22); }
    for (let i = 8; i >= 0; i--) { const [px, py, pw] = at(i / 8); c.lineTo(px + pw * 0.12, py + pw * 0.36); }
    c.closePath();
  });
  return list;
}
const seaY = (L, z) => L.HY + (L.SY - L.HY) * z;

// ------------------------------------------------------------------ sky + sea (ungraded)

function drawSky(ctx, L, mood, rand) {
  const { w, h, u, HY } = L;
  skyFill(ctx, w, 0, HY + 2, SKY[mood]);
  if (mood === 'day') {
    glowAt(ctx, L.day.x, L.day.y, u * 520, '#fff2c8', 0.5);
    glowAt(ctx, L.day.x, L.day.y, u * 150, '#ffffff', 0.8, 1);
    for (let i = 0; i < 12; i++) {
      const k = rand(), y = lerp(h * 0.06, HY * 0.88, k);
      cloud(ctx, rand, rand() * w, y, u * lerp(90, 30, k) * (0.7 + rand() * 0.5), '#ffffff', '#f2f6fb', '#b9c8dc');
    }
    streaks(ctx, rand, w, HY * 0.8, HY * 0.98, 6, '#ffffff', 0.5, u);
  } else if (mood === 'dusk') {
    const { x, y } = L.sun;
    glowAt(ctx, x, y, u * 700, '#ff9a50', 0.55);
    glowAt(ctx, x, y, u * 260, '#ffd890', 0.8, 0.6);
    // banded sunset clouds lit from below
    for (let i = 0; i < 16; i++) {
      const cy = lerp(h * 0.05, HY * 0.9, rand()), cw = u * (120 + rand() * 260), ch = u * (6 + rand() * 12);
      const cx = rand() * w;
      const g = ctx.createLinearGradient(0, cy - ch, 0, cy + ch);
      g.addColorStop(0, rgba('#5a3a6a', 0.75)); g.addColorStop(0.7, rgba('#c86a7a', 0.7)); g.addColorStop(1, rgba('#ffc080', 0.85));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, cw, ch, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#fff4d0'; ctx.beginPath(); ctx.arc(x, y, u * 34, 0, TAU); ctx.fill();
    godRays(ctx, x, y, -Math.PI / 2, Math.PI * 0.9, 12, h * 0.6, '#ffc080', 0.12, rand);
  } else if (mood === 'night') {
    stars(ctx, rand, 0, 0, w, HY * 0.95, Math.round(260 * w / 1440 + 80), u);
    moon(ctx, L.moon.x, L.moon.y, u * 34, '#f6f0d8', '#b8ccff', 0.55);
    for (let i = 0; i < 6; i++) { const k = rand(); softCloud(ctx, rand, rand() * w, lerp(h * 0.14, HY * 0.85, k), u * lerp(100, 45, k), '#6a7ab0', '#1a2450', { n: 5, alpha: 0.6, lit: 0.6 }); }
  } else if (mood === 'storm') {
    for (let layer = 0; layer < 4; layer++) {
      const n = Math.ceil(w / (u * 240)) + 2;
      for (let i = 0; i < n; i++) {
        const x = (i + rand() * 0.8) / n * w * 1.1 - w * 0.05, y = lerp(HY * 0.05, HY * 0.8, layer / 4 + rand() * 0.12);
        const D = ['#3a4550', '#2c353e', '#222a31', '#323c44'][layer];
        softCloud(ctx, rand, x, y, u * (150 + rand() * 110) * (1.15 - layer * 0.18), shade(D, 0.85), D, { n: 6, lit: layer === 3 ? 0.5 : 0.9 });
      }
    }
    ctx.save(); ctx.globalAlpha = 0.25;
    for (let i = 0; i < 8; i++) {
      const x = rand() * w, ww = u * (60 + rand() * 140);
      const g = ctx.createLinearGradient(0, HY * 0.4, 0, HY);
      g.addColorStop(0, rgba('#8a98a8', 0)); g.addColorStop(1, rgba('#8a98a8', 0.8));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, HY * 0.4); ctx.lineTo(x + ww, HY * 0.4); ctx.lineTo(x + ww - u * 60, HY); ctx.lineTo(x - u * 60, HY); ctx.fill();
    }
    ctx.restore();
  } else if (mood === 'boss') {
    stars(ctx, rand, 0, 0, w, HY * 0.4, 90, u, '#ffd0d8');
    const x = L.moon.x, y = L.moon.y + u * 30;
    glowAt(ctx, x, y, u * 600, '#ff3a3a', 0.45);
    godRays(ctx, x, y, Math.PI / 2, Math.PI * 1.6, 14, Math.max(w, h) * 0.7, '#ff3a4a', 0.12, rand);
    glowAt(ctx, x, y, u * 150, '#ffb070', 0.9, 1);
    ctx.fillStyle = '#12020a'; ctx.beginPath(); ctx.arc(x, y, u * 46, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba('#ffd2a0', 0.9); ctx.lineWidth = u * 2.5; ctx.stroke();
    for (let i = 0; i < 10; i++) { const k = rand(); softCloud(ctx, rand, rand() * w, lerp(h * 0.16, HY * 0.9, k), u * lerp(140, 50, k), '#ff6a4a', '#2a0618', { n: 6, lit: 0.8 }); }
  } else if (mood === 'cosmic') {
    nebula(ctx, rand, 0, 0, w, HY, u, { n: 18, alpha: 0.6 });
    stars(ctx, rand, 0, 0, w, HY, Math.round(320 * w / 1440 + 80), u);
    planet(ctx, L.moon.x, L.moon.y + u * 40, u * 58, '#8c5cff', '#ffcf9a', -0.3);
    moon(ctx, L.volc.x + u * 160, h * 0.08, u * 18, '#ffd9f0', '#ff7ad8', 0.6);
  }
}

function drawSea(ctx, L, mood, rand) {
  const { w, h, u, HY, SY } = L;
  const C = SEA[mood];
  const g = ctx.createLinearGradient(0, HY, 0, SY + u * 30);
  g.addColorStop(0, C[0]); g.addColorStop(0.25, C[1]); g.addColorStop(1, C[2]);
  ctx.fillStyle = g; ctx.fillRect(0, HY, w, SY - HY + u * 40);
  // horizon haze line
  const hg = ctx.createLinearGradient(0, HY - u * 6, 0, HY + u * 18);
  hg.addColorStop(0, rgba(C[0], 0)); hg.addColorStop(0.4, rgba(shade(C[0], 0.3), 0.7)); hg.addColorStop(1, rgba(C[0], 0));
  ctx.fillStyle = hg; ctx.fillRect(0, HY - u * 6, w, u * 24);
  // wave texture: short strokes growing towards the viewer
  for (let i = 0; i < 900 * Math.min(2.5, w / 1440); i++) {
    const z = Math.pow(rand(), 1.6), y = HY + (SY - HY) * z;
    const len = u * (4 + z * 40) * (0.5 + rand()), x = rand() * w;
    const dark = rand() < 0.55;
    ctx.strokeStyle = rgba(dark ? shade(C[2], -0.3) : shade(C[0], 0.25), (dark ? 0.25 : 0.22) * (0.4 + z));
    ctx.lineWidth = Math.max(0.6, u * (0.6 + z * 2.2));
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len / 2, y - u * (1 + z * 3), x + len, y); ctx.stroke();
  }
  // light reflections on the water
  if (mood === 'dusk') {
    const { x } = L.sun;
    const rg = ctx.createLinearGradient(0, HY, 0, SY);
    rg.addColorStop(0, rgba('#ffd890', 0.85)); rg.addColorStop(1, rgba('#ff9050', 0.15));
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.moveTo(x - u * 30, HY); ctx.lineTo(x + u * 30, HY); ctx.lineTo(x + u * 170, SY); ctx.lineTo(x - u * 170, SY); ctx.fill();
  } else if (mood === 'night' || mood === 'boss') {
    const x = L.moon.x, col = mood === 'boss' ? '#ff5a4a' : '#c8d8ff';
    const rg = ctx.createLinearGradient(0, HY, 0, SY);
    rg.addColorStop(0, rgba(col, 0.4)); rg.addColorStop(1, rgba(col, 0.05));
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.moveTo(x - u * 14, HY); ctx.lineTo(x + u * 14, HY); ctx.lineTo(x + u * 110, SY); ctx.lineTo(x - u * 110, SY); ctx.fill();
  } else if (mood === 'day') {
    const rg = ctx.createLinearGradient(0, HY, 0, SY);
    rg.addColorStop(0, rgba('#ffffff', 0.25)); rg.addColorStop(1, rgba('#ffffff', 0));
    ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(L.day.x - u * 40, HY); ctx.lineTo(L.day.x + u * 40, HY); ctx.lineTo(L.day.x + u * 200, SY); ctx.lineTo(L.day.x - u * 200, SY); ctx.fill();
  } else if (mood === 'cosmic') {
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    nebula(ctx, rng(5), 0, HY, w, SY - HY, u, { n: 6, alpha: 0.25 });
    ctx.restore();
  }
}

// ------------------------------------------------------------------ distant land

function volcano(ctx, L, season, mood, rand) {
  const { u, HY } = L;
  const x = L.volc.x, s = L.volc.s;
  const Wv = 560 * s, Hv = 270 * s, top = HY - Hv, plat = 34 * s;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(x - Wv, HY + 2);
    ctx.bezierCurveTo(x - Wv * 0.55, HY - Hv * 0.12, x - Wv * 0.25, HY - Hv * 0.5, x - plat, top);
    ctx.lineTo(x - plat * 0.3, top - 3 * s); ctx.lineTo(x + plat * 0.2, top + 2 * s); ctx.lineTo(x + plat, top);
    ctx.bezierCurveTo(x + Wv * 0.25, HY - Hv * 0.5, x + Wv * 0.55, HY - Hv * 0.12, x + Wv, HY + 2);
    ctx.closePath();
  };
  shape();
  const base = mood === 'dusk' ? '#7a5a8a' : '#5a6a9a';
  const g = ctx.createLinearGradient(0, top, 0, HY);
  g.addColorStop(0, shade(base, -0.1)); g.addColorStop(0.7, base); g.addColorStop(1, mix(base, '#c8dcea', 0.55));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); shape(); ctx.clip();
  // lit / shaded flanks
  const sg = ctx.createLinearGradient(x - Wv * 0.4, 0, x + Wv * 0.4, 0);
  sg.addColorStop(0, rgba('#ffffff', 0.12)); sg.addColorStop(0.5, rgba('#ffffff', 0)); sg.addColorStop(1, rgba('#000020', 0.18));
  ctx.fillStyle = sg; ctx.fillRect(x - Wv, top - 10, Wv * 2, Hv + 12);
  // ridges
  ctx.strokeStyle = rgba('#2a3050', 0.18); ctx.lineWidth = Math.max(0.6, s * 1.4);
  for (let i = 0; i < 12; i++) {
    const a = (i / 11 - 0.5) * 1.6, x0 = x + a * plat;
    ctx.beginPath(); ctx.moveTo(x0, top + 2 * s); ctx.quadraticCurveTo(x0 + a * Wv * 0.25, HY - Hv * 0.45, x0 + a * Wv * 0.55, HY - Hv * (0.05 + rand() * 0.1)); ctx.stroke();
  }
  // snow cap (larger in winter/spring)
  const sl = { winter: 0.62, spring: 0.45, autumn: 0.28, summer: 0.14 }[season];
  const sy = top + Hv * sl;
  ctx.beginPath();
  ctx.moveTo(x - plat - Wv * 0.05, top - 4);
  ctx.lineTo(x + plat + Wv * 0.05, top - 4);
  const half = (sy - top) / Hv * Wv * 0.7 + plat;
  ctx.lineTo(x + half, sy);
  const n = 16;
  for (let i = 1; i < n; i++) {
    const k = i / n, xx = x + half - k * half * 2;
    const dip = (i % 2 ? 1 : 0.25) * Hv * (0.04 + rand() * 0.08) * (1 - Math.abs(k - 0.5));
    ctx.lineTo(xx, sy - (i % 2 ? 0 : dip) + (i % 2 ? dip : 0));
  }
  ctx.lineTo(x - half, sy); ctx.closePath();
  const snow = ctx.createLinearGradient(x - half, 0, x + half, 0);
  snow.addColorStop(0, '#ffffff'); snow.addColorStop(0.55, '#eef4ff'); snow.addColorStop(1, '#b8c4e0');
  ctx.fillStyle = snow; ctx.fill();
  // snow streaks in the gullies
  ctx.strokeStyle = rgba('#ffffff', 0.7); ctx.lineWidth = Math.max(0.6, s * 1.2);
  for (let i = 0; i < 10; i++) { const k = (i / 9 - 0.5); ctx.beginPath(); ctx.moveTo(x + k * half * 1.6, sy - Hv * 0.02); ctx.lineTo(x + k * half * 2.1, sy + Hv * (0.04 + rand() * 0.08)); ctx.stroke(); }
  // haze at the foot
  const fg = ctx.createLinearGradient(0, HY - Hv * 0.3, 0, HY);
  fg.addColorStop(0, rgba(SEA[mood][0], 0)); fg.addColorStop(1, rgba(SEA[mood][0], 0.65));
  ctx.fillStyle = fg; ctx.fillRect(x - Wv, HY - Hv * 0.3, Wv * 2, Hv * 0.3 + 2);
  ctx.restore();
  void u;
}

function farShore(ctx, L, season, rand) {
  const { w, u, HY } = L;
  // low wooded hills along the horizon (both sides)
  ctx.fillStyle = '#4a6a6a';
  ctx.beginPath(); ctx.moveTo(0, HY + 1);
  for (let x = 0; x <= w + u * 30; x += u * 30) {
    const edge = Math.min(1, Math.min(x, w - x) / (w * 0.3));
    const hh = u * (6 + 14 * (1 - edge)) * (0.6 + 0.4 * noise1(x / (u * 120), 3) + 0.4);
    ctx.lineTo(x, HY - hh);
  }
  ctx.lineTo(w, HY + 1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.15); ctx.fillRect(0, HY - u * 3, w, u * 3);
  void season; void rand;
}

function islet(ctx, L, I, season, mood, rand) {
  const { u } = L;
  const y = seaY(L, I.z), s = I.s, x = I.x;
  const W = 150 * s, H = 90 * s;
  const pts = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const top = Math.sin(k * Math.PI) * (0.75 + rand() * 0.35);
    pts.push([x - W / 2 + k * W + (rand() - 0.5) * W * 0.06, y - H * top + (rand() - 0.5) * H * 0.12]);
  }
  ctx.beginPath(); ctx.moveTo(x - W * 0.58, y + 2);
  pts.forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.lineTo(x + W * 0.58, y + 2); ctx.closePath();
  const g = ctx.createLinearGradient(x - W / 2, y - H, x + W / 2, y);
  g.addColorStop(0, '#9a8a78'); g.addColorStop(0.5, '#6a5e52'); g.addColorStop(1, '#3a322c');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = rgba('#2a2420', 0.35); ctx.lineWidth = Math.max(0.6, s * 1.5);
  for (let i = 0; i < 7; i++) { const yy = y - H * (0.1 + i * 0.12); ctx.beginPath(); ctx.moveTo(x - W, yy + (rand() - 0.5) * H * 0.1); ctx.lineTo(x + W, yy - H * 0.08 + (rand() - 0.5) * H * 0.1); ctx.stroke(); }
  ctx.fillStyle = rgba('#ffffff', 0.12); ctx.fillRect(x - W, y - H * 1.2, W * 0.5, H * 1.2);
  // moss/grass cap
  ctx.fillStyle = season === 'winter' ? '#f2f6ff' : season === 'autumn' ? '#8a7a3a' : '#4a7a3a';
  ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py + H * 0.05) : ctx.moveTo(px, py + H * 0.05))); for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1] - H * 0.06); ctx.fill();
  ctx.restore();
  // pines on top
  const np = Math.max(2, Math.round(s / u * 3));
  for (let i = 0; i < np; i++) {
    const k = 0.25 + (i / Math.max(1, np - 1)) * 0.5;
    const pi = Math.round(k * n), p = pts[pi];
    pine(ctx, p[0], p[1] + H * 0.04, H * (0.9 + rand() * 0.6), rand, mood === 'cosmic' ? '#2a3a4a' : '#2c4a30', { snow: season === 'winter', detail: s > u * 0.5, lean: (k - 0.5) * 1.2 });
  }
  // shore foam ring + reflection
  ctx.fillStyle = rgba('#ffffff', 0.55);
  ctx.beginPath(); ctx.ellipse(x, y + s, W * 0.6, H * 0.06, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.globalAlpha = 0.25; ctx.translate(0, y * 2 + 4 * s); ctx.scale(1, -0.5);
  ctx.fillStyle = '#2a2420'; ctx.beginPath(); ctx.moveTo(x - W * 0.55, y); pts.forEach(([px, py]) => ctx.lineTo(px, py)); ctx.lineTo(x + W * 0.55, y); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ the great torii

function torii(ctx, T, mood, rand, reflect) {
  const { x, y, s } = T;
  const W = 300 * s, H = 340 * s;
  const red = '#e0402a', redD = '#9a2014', redL = '#ff7a52', blk = '#1c1616';
  const pillar = (px, by, ph, pw, lit) => {
    const g = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
    g.addColorStop(0, lit ? redL : shade(red, -0.05)); g.addColorStop(0.45, red); g.addColorStop(1, redD);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(px - pw * 0.5, by); ctx.lineTo(px - pw * 0.42, by - ph); ctx.lineTo(px + pw * 0.42, by - ph); ctx.lineTo(px + pw * 0.5, by); ctx.closePath(); ctx.fill();
    // black base (kamaki) with a gold band
    ctx.fillStyle = blk; ctx.fillRect(px - pw * 0.55, by - pw * 0.9, pw * 1.1, pw * 0.9);
    ctx.fillStyle = '#c8a040'; ctx.fillRect(px - pw * 0.55, by - pw * 0.92, pw * 1.1, pw * 0.08);
    // weathering streaks
    ctx.strokeStyle = rgba('#5a1008', 0.25); ctx.lineWidth = Math.max(0.5, pw * 0.04);
    for (let i = 0; i < 3; i++) { const sx = px + (rand() - 0.5) * pw * 0.6; ctx.beginPath(); ctx.moveTo(sx, by - ph * (0.2 + rand() * 0.6)); ctx.lineTo(sx, by - pw); ctx.stroke(); }
  };
  ctx.save();
  // supporting pillars (sode-bashira), slightly in front and lower
  for (const sd of [-1, 1]) {
    const px = x + sd * W * 0.39, by = y + 8 * s, ph = H * 0.5, pw = 15 * s;
    pillar(px, by, ph, pw, sd < 0);
    ctx.fillStyle = blk; ctx.beginPath(); ctx.moveTo(px - pw * 0.9, by - ph); ctx.quadraticCurveTo(px, by - ph - pw * 0.8, px + pw * 0.9, by - ph); ctx.closePath(); ctx.fill();
    for (const hy of [0.32, 0.8]) {
      const yy = by - ph * hy;
      ctx.fillStyle = red; ctx.fillRect(Math.min(px, x + sd * W * 0.3), yy - 4 * s, Math.abs(px - (x + sd * W * 0.3)), 8 * s);
      ctx.fillStyle = rgba('#000000', 0.25); ctx.fillRect(Math.min(px, x + sd * W * 0.3), yy + 2 * s, Math.abs(px - (x + sd * W * 0.3)), 2 * s);
    }
  }
  // main pillars
  pillar(x - W * 0.3, y, H, 26 * s, true);
  pillar(x + W * 0.3, y, H, 26 * s, false);
  // nuki (tie beam)
  const ny = y - H * 0.74;
  const ng = ctx.createLinearGradient(0, ny - 9 * s, 0, ny + 9 * s);
  ng.addColorStop(0, redL); ng.addColorStop(0.5, red); ng.addColorStop(1, redD);
  ctx.fillStyle = ng; ctx.fillRect(x - W * 0.43, ny - 9 * s, W * 0.86, 18 * s);
  ctx.fillStyle = redD; ctx.fillRect(x - W * 0.43, ny - 9 * s, 5 * s, 18 * s); ctx.fillRect(x + W * 0.43 - 5 * s, ny - 9 * s, 5 * s, 18 * s);
  // shimaki + kasagi (curved black top beam)
  const ky = y - H - 8 * s;
  const sg = ctx.createLinearGradient(0, ky, 0, ky + 16 * s);
  sg.addColorStop(0, redL); sg.addColorStop(1, redD);
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.moveTo(x - W * 0.47, ky + 2 * s); ctx.quadraticCurveTo(x, ky + 8 * s, x + W * 0.47, ky + 2 * s); ctx.lineTo(x + W * 0.46, ky + 18 * s); ctx.quadraticCurveTo(x, ky + 22 * s, x - W * 0.46, ky + 18 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = blk;
  ctx.beginPath();
  ctx.moveTo(x - W * 0.56, ky - 22 * s);
  ctx.quadraticCurveTo(x - W * 0.42, ky - 4 * s, x, ky - 6 * s);
  ctx.quadraticCurveTo(x + W * 0.42, ky - 4 * s, x + W * 0.56, ky - 22 * s);
  ctx.lineTo(x + W * 0.55, ky - 6 * s);
  ctx.quadraticCurveTo(x + W * 0.42, ky + 6 * s, x, ky + 4 * s);
  ctx.quadraticCurveTo(x - W * 0.42, ky + 6 * s, x - W * 0.55, ky - 6 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.lineWidth = Math.max(0.6, 1.6 * s);
  ctx.beginPath(); ctx.moveTo(x - W * 0.55, ky - 21 * s); ctx.quadraticCurveTo(x - W * 0.42, ky - 4 * s, x, ky - 6 * s); ctx.quadraticCurveTo(x + W * 0.42, ky - 4 * s, x + W * 0.55, ky - 21 * s); ctx.stroke();
  // gakuzuka strut + plaque
  const gy0 = ky + 18 * s, gy1 = ny - 9 * s;
  ctx.fillStyle = red; ctx.fillRect(x - 7 * s, gy0, 14 * s, gy1 - gy0);
  const pw = 34 * s, ph = 46 * s, py = (gy0 + gy1) / 2 - ph / 2;
  ctx.fillStyle = '#c89a3a'; ctx.fillRect(x - pw / 2 - 3 * s, py - 3 * s, pw + 6 * s, ph + 6 * s);
  ctx.fillStyle = '#1a1210'; ctx.fillRect(x - pw / 2, py, pw, ph);
  if (!reflect) {
    // gold brush marks on the plaque
    brush(ctx, [[x - pw * 0.15, py + ph * 0.15], [x - pw * 0.12, py + ph * 0.45]], pw * 0.12, '#e8c060');
    brush(ctx, [[x + pw * 0.18, py + ph * 0.12], [x + pw * 0.1, py + ph * 0.3], [x + pw * 0.2, py + ph * 0.48]], pw * 0.1, '#e8c060');
    brush(ctx, [[x - pw * 0.2, py + ph * 0.6], [x + pw * 0.2, py + ph * 0.62]], pw * 0.09, '#e8c060');
    brush(ctx, [[x, py + ph * 0.55], [x - pw * 0.05, py + ph * 0.88]], pw * 0.1, '#e8c060');
  }
  ctx.restore();
}

function toriiReflection(ctx, L, mood, rand) {
  const T = L.torii;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, T.y, L.w, L.SY - T.y + L.u * 20); ctx.clip();
  ctx.globalAlpha = mood === 'storm' ? 0.18 : 0.38;
  ctx.translate(0, T.y * 2 + 2 * T.s); ctx.scale(1, -0.85);
  torii(ctx, T, mood, rng(3), true);
  ctx.restore();
  // water-line foam around the pillar bases
  ctx.fillStyle = rgba('#ffffff', 0.6);
  for (const dx of [-0.39, -0.3, 0.3, 0.39]) { ctx.beginPath(); ctx.ellipse(T.x + dx * 300 * T.s, T.y + (Math.abs(dx) > 0.35 ? 8 : 0) * T.s, 22 * T.s, 4 * T.s, 0, 0, TAU); ctx.fill(); }
  void rand;
}

// ------------------------------------------------------------------ storm waves (Hokusai-like)

function greatWave(ctx, x, y, s, dir, rand) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
  // body: rises from the left and curls over to the right
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-1.2, 0.1);
    ctx.bezierCurveTo(-0.7, 0.05, -0.45, -0.35, -0.2, -0.75);
    ctx.bezierCurveTo(0.0, -1.05, 0.38, -1.08, 0.58, -0.88);
    ctx.bezierCurveTo(0.72, -0.74, 0.7, -0.55, 0.56, -0.5);
    ctx.bezierCurveTo(0.42, -0.46, 0.36, -0.62, 0.3, -0.6);
    ctx.bezierCurveTo(0.12, -0.5, 0.18, -0.2, 0.5, 0.1);
    ctx.closePath();
  };
  body();
  const g = ctx.createLinearGradient(0, -1, 0, 0.1);
  g.addColorStop(0, '#2a5a7a'); g.addColorStop(0.5, '#1a3a5a'); g.addColorStop(1, '#0e2236');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); body(); ctx.clip();
  // flowing inner lines
  ctx.strokeStyle = rgba('#d8eaf0', 0.55); ctx.lineWidth = 0.012;
  for (let i = 0; i < 9; i++) {
    const k = i / 9;
    ctx.beginPath(); ctx.moveTo(-1.1 + k * 0.5, 0.08);
    ctx.bezierCurveTo(-0.6 + k * 0.35, -0.1 - k * 0.1, -0.35 + k * 0.3, -0.45 - k * 0.3, -0.1 + k * 0.3, -0.7 - k * 0.15);
    ctx.stroke();
  }
  // lighter inner face
  const fg = ctx.createRadialGradient(0.35, -0.55, 0.02, 0.35, -0.55, 0.5);
  fg.addColorStop(0, rgba('#6aa0b8', 0.6)); fg.addColorStop(1, rgba('#6aa0b8', 0));
  ctx.fillStyle = fg; ctx.fillRect(-0.2, -1.1, 1, 1.2);
  ctx.restore();
  // foam lip with claws
  ctx.fillStyle = '#f4f8fa';
  ctx.beginPath();
  ctx.moveTo(-0.3, -0.62);
  ctx.bezierCurveTo(-0.15, -0.95, 0.3, -1.12, 0.56, -0.9);
  ctx.bezierCurveTo(0.66, -0.8, 0.68, -0.66, 0.6, -0.58);
  ctx.bezierCurveTo(0.5, -0.82, 0.2, -0.95, -0.3, -0.62);
  ctx.fill();
  for (let i = 0; i < 11; i++) {
    const k = i / 10;
    const px = lerp(-0.25, 0.62, k), py = -0.66 - Math.sin(k * Math.PI) * 0.36 + (k > 0.85 ? (k - 0.85) * 1.2 : 0);
    const a = -Math.PI / 2 + k * 2.6;
    ctx.save(); ctx.translate(px, py); ctx.rotate(a + 1.2);
    for (let f = 0; f < 3; f++) {
      ctx.beginPath(); ctx.moveTo(-0.02 + f * 0.02, 0); ctx.quadraticCurveTo(0.0 + f * 0.02, 0.06, 0.04 + f * 0.025, 0.08 + rand() * 0.02); ctx.quadraticCurveTo(0.02 + f * 0.02, 0.04, 0.0 + f * 0.02, 0); ctx.fill();
    }
    ctx.restore();
  }
  // spray dots
  ctx.fillStyle = rgba('#ffffff', 0.9);
  for (let i = 0; i < 26; i++) { const a = rand() * Math.PI, r = 0.08 + rand() * 0.25; ctx.beginPath(); ctx.arc(0.3 + Math.cos(a) * r, -1.0 - Math.sin(a) * r * 0.5, 0.008 + rand() * 0.012, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ------------------------------------------------------------------ pier + boat

function pier(ctx, L, season, mood, rand) {
  const P = L.pier, { u } = L;
  const at = (t) => {
    const e = Math.pow(t, 0.8);
    return { x: lerp(P.x0, P.x1, e), y: lerp(P.y0, P.y1, e), w: lerp(P.w0, P.w1, e) };
  };
  const deckH = (q) => q.w * 0.35;
  // posts (behind deck) and their reflections
  for (let i = 0; i <= 12; i++) {
    const q = at(i / 12);
    const ph = q.w * 0.9;
    for (const sd of [-0.42, 0.42]) {
      const px = q.x + sd * q.w * 0.25, py = q.y + sd * q.w * 0.18;
      ctx.fillStyle = '#4a3020'; ctx.fillRect(px - q.w * 0.04, py, q.w * 0.08, ph);
      ctx.fillStyle = rgba('#2a1a10', 0.3); ctx.fillRect(px - q.w * 0.04, py + ph, q.w * 0.08, ph * 0.8);
      ctx.fillStyle = rgba('#ffffff', 0.45); ctx.beginPath(); ctx.ellipse(px, py + ph, q.w * 0.09, q.w * 0.02, 0, 0, TAU); ctx.fill();
    }
  }
  // deck: a strip with planks
  const N = 40;
  const left = [], right = [];
  for (let i = 0; i <= N; i++) { const q = at(i / N); left.push([q.x - q.w * 0.12, q.y - q.w * 0.22]); right.push([q.x + q.w * 0.12, q.y + q.w * 0.22]); }
  // side face
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); right.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = N; i >= 0; i--) { const q = at(i / N); ctx.lineTo(right[i][0], right[i][1] + deckH(q) * 0.4); }
  ctx.fill();
  ctx.beginPath(); left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); for (let i = N; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]); ctx.closePath();
  const dg = ctx.createLinearGradient(P.x0, P.y0, P.x1, P.y1);
  dg.addColorStop(0, '#b08458'); dg.addColorStop(1, '#8a6a4a');
  ctx.fillStyle = dg; ctx.fill();
  ctx.strokeStyle = rgba('#3a2412', 0.55);
  for (let i = 0; i < 70; i++) {
    const t = i / 70, a = Math.floor(t * N), b = Math.min(N, a + 1), f = t * N - a;
    const l = [lerp(left[a][0], left[b][0], f), lerp(left[a][1], left[b][1], f)], r = [lerp(right[a][0], right[b][0], f), lerp(right[a][1], right[b][1], f)];
    ctx.lineWidth = Math.max(0.4, at(t).w * 0.012);
    ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(r[0], r[1]); ctx.stroke();
  }
  if (season === 'winter') {
    ctx.fillStyle = rgba('#f4f8ff', 0.85);
    ctx.beginPath(); left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); for (let i = N; i >= 0; i--) ctx.lineTo(lerp(left[i][0], right[i][0], 0.7), lerp(left[i][1], right[i][1], 0.7)); ctx.fill();
  }
  // rope rail + lantern posts
  ctx.strokeStyle = '#c8b088'; ctx.lineWidth = Math.max(0.6, u * 1.4);
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) { const q = at(i / 6), px = q.x - q.w * 0.12, py = q.y - q.w * 0.22 - q.w * 0.45; if (i) ctx.quadraticCurveTo(lerp(at((i - 0.5) / 6).x - at((i - 0.5) / 6).w * 0.12, px, 0.5), py + q.w * 0.12, px, py); else ctx.moveTo(px, py); }
  ctx.stroke();
  L.pierLamps = [];
  for (let i = 0; i <= 6; i++) {
    const q = at(i / 6), px = q.x - q.w * 0.12, py = q.y - q.w * 0.22;
    ctx.fillStyle = '#3a2416'; ctx.fillRect(px - q.w * 0.02, py - q.w * 0.48, q.w * 0.04, q.w * 0.48);
    if (i % 2 === 0 && i > 0) {
      const lr = q.w * 0.07;
      ctx.fillStyle = lit(mood) > 0 ? '#ffd890' : '#f0e4c8'; roundRect(ctx, px - lr, py - q.w * 0.62, lr * 2, lr * 2.4, lr * 0.4); ctx.fill();
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(px - lr * 1.2, py - q.w * 0.64, lr * 2.4, lr * 0.4);
      L.pierLamps.push([px, py - q.w * 0.5, q.w]);
    }
  }
  // moored fishing boat by the far end
  const q = at(0.82);
  boat(ctx, q.x + q.w * 0.9, q.y + q.w * 0.75, q.w * 1.6, mood);
}

function boat(ctx, x, y, s, mood) {
  // hull
  ctx.save();
  ctx.fillStyle = rgba('#000000', 0.25); ctx.beginPath(); ctx.ellipse(x, y + s * 0.06, s * 0.55, s * 0.05, 0, 0, TAU); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.55, y - s * 0.16);
  ctx.quadraticCurveTo(x - s * 0.1, y - s * 0.12, x + s * 0.5, y - s * 0.24);
  ctx.quadraticCurveTo(x + s * 0.45, y + s * 0.02, x + s * 0.3, y + s * 0.05);
  ctx.lineTo(x - s * 0.45, y + s * 0.04);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y - s * 0.2, 0, y + s * 0.05);
  g.addColorStop(0, '#8a6a4a'); g.addColorStop(1, '#3a2818');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#2a7ab0'; ctx.lineWidth = Math.max(0.8, s * 0.025);
  ctx.beginPath(); ctx.moveTo(x - s * 0.52, y - s * 0.11); ctx.quadraticCurveTo(x - s * 0.1, y - s * 0.07, x + s * 0.47, y - s * 0.18); ctx.stroke();
  // little cabin + mast with a flag
  ctx.fillStyle = '#e8e0d0'; ctx.fillRect(x - s * 0.15, y - s * 0.3, s * 0.18, s * 0.16);
  ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x - s * 0.17, y - s * 0.32, s * 0.22, s * 0.03);
  ctx.fillStyle = '#3a7ab0'; ctx.fillRect(x - s * 0.12, y - s * 0.26, s * 0.05, s * 0.05);
  ctx.strokeStyle = '#3a2416'; ctx.lineWidth = Math.max(0.6, s * 0.015);
  ctx.beginPath(); ctx.moveTo(x + s * 0.2, y - s * 0.18); ctx.lineTo(x + s * 0.2, y - s * 0.62); ctx.stroke();
  ctx.fillStyle = '#e0402a'; ctx.beginPath(); ctx.moveTo(x + s * 0.2, y - s * 0.62); ctx.lineTo(x + s * 0.36, y - s * 0.57); ctx.lineTo(x + s * 0.2, y - s * 0.52); ctx.fill();
  if (lit(mood) > 0) { ctx.fillStyle = '#ffd890'; ctx.fillRect(x - s * 0.06, y - s * 0.26, s * 0.05, s * 0.05); }
  ctx.restore();
}

// ------------------------------------------------------------------ beach + props

function beach(ctx, L, season, mood, rand) {
  const { w, h, u, SY } = L;
  const g = ctx.createLinearGradient(0, SY, 0, h);
  const sand = SAND[mood];
  g.addColorStop(0, shade(sand, -0.22)); g.addColorStop(0.12, shade(sand, -0.08)); g.addColorStop(0.5, sand); g.addColorStop(1, shade(sand, 0.06));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, SY);
  for (let x = 0; x <= w + u * 40; x += u * 40) ctx.lineTo(x, SY + Math.sin(x / (u * 170)) * u * 4 + noise1(x / (u * 90), 2) * u * 3);
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  // wet sand band with sky reflection
  const wg = ctx.createLinearGradient(0, SY, 0, SY + (h - SY) * 0.22);
  wg.addColorStop(0, rgba(shade(sand, -0.45), 0.6)); wg.addColorStop(1, rgba(shade(sand, -0.45), 0));
  ctx.fillStyle = wg; ctx.fillRect(0, SY - u * 4, w, (h - SY) * 0.22);
  // ripples and grain
  ctx.strokeStyle = rgba(shade(sand, -0.3), 0.25); ctx.lineWidth = Math.max(0.6, u * 1.2);
  for (let i = 0; i < 60 * Math.min(2.5, w / 1440); i++) {
    const y = lerp(SY + (h - SY) * 0.3, h, rand()), x = rand() * w, l = u * (30 + rand() * 80);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l / 2, y - u * 3, x + l, y); ctx.stroke();
  }
  for (let i = 0; i < 900 * Math.min(2.5, w / 1440); i++) {
    ctx.fillStyle = rgba(rand() < 0.5 ? '#ffffff' : '#8a6a40', 0.25);
    ctx.fillRect(rand() * w, lerp(SY, h, rand()), Math.max(0.6, u * 1.2), Math.max(0.6, u * 1.2));
  }
  // shells, pebbles, seaweed
  for (let i = 0; i < 26; i++) {
    const y = lerp(SY + (h - SY) * 0.15, h, rand()), x = rand() * w, s = u * (3 + (y - SY) / (h - SY) * 7);
    const kind = rand();
    if (kind < 0.4) { ctx.fillStyle = mix('#ffe8d8', '#f0b0a0', rand()); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, s, Math.PI * 1.1, Math.PI * 1.9); ctx.closePath(); ctx.fill(); ctx.strokeStyle = rgba('#a06050', 0.6); ctx.lineWidth = Math.max(0.5, s * 0.12); for (let j = 0; j < 4; j++) { const a = Math.PI * (1.15 + j * 0.2); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); ctx.stroke(); } }
    else if (kind < 0.75) { ctx.fillStyle = mix('#7a7a72', '#b8b0a0', rand()); ctx.beginPath(); ctx.ellipse(x, y, s * 0.9, s * 0.55, 0, 0, TAU); ctx.fill(); }
    else { ctx.strokeStyle = '#3a5a2a'; ctx.lineWidth = Math.max(0.6, s * 0.25); ctx.beginPath(); ctx.moveTo(x - s * 2, y); ctx.quadraticCurveTo(x, y - s, x + s * 2, y + s * 0.3); ctx.stroke(); }
  }
  if (season === 'winter') {
    for (let i = 0; i < 30; i++) { const y = lerp(SY + (h - SY) * 0.35, h, rand()), x = rand() * w, s = u * (20 + (y - SY) / (h - SY) * 80); ctx.fillStyle = rgba('#f4f8ff', 0.85); ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.18, 0, 0, TAU); ctx.fill(); }
  }
  // footprints trail
  ctx.fillStyle = rgba(shade(sand, -0.35), 0.35);
  for (let i = 0; i < 14; i++) {
    const t = i / 13, x = lerp(L.umb.x + u * 80, w * 0.5, t), y = lerp(h * 0.97, SY + (h - SY) * 0.25, t) + (i % 2 ? u * 6 : -u * 6) * (1 - t * 0.6);
    const s = u * (7 - t * 4);
    ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.45, -0.3, 0, TAU); ctx.fill();
  }
}

function umbrella(ctx, U, mood, cols, rand, closed) {
  const { x, y, s } = U;
  const H = 230 * s, R = 130 * s;
  contactShadow(ctx, x + 40 * s, y - 4 * s, R * 1.15, R * 0.28, 0.35);
  // pole
  ctx.strokeStyle = '#f0ece4'; ctx.lineWidth = Math.max(1, 5 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 18 * s, y - H); ctx.stroke();
  const tx = x - 18 * s, ty = y - H;
  if (closed) {
    ctx.fillStyle = cols[0];
    ctx.beginPath(); ctx.moveTo(tx, ty - 10 * s); ctx.quadraticCurveTo(tx + 22 * s, ty + 60 * s, tx + 6 * s, ty + 120 * s); ctx.lineTo(tx - 6 * s, ty + 120 * s); ctx.quadraticCurveTo(tx - 22 * s, ty + 60 * s, tx, ty - 10 * s); ctx.fill();
    ctx.strokeStyle = cols[1]; ctx.lineWidth = Math.max(1, 4 * s); ctx.beginPath(); ctx.moveTo(tx - 10 * s, ty + 50 * s); ctx.lineTo(tx + 10 * s, ty + 56 * s); ctx.stroke();
    return;
  }
  // canopy: a tilted dome of alternating panels with a scalloped rim
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(-0.12);
  const n = 12, apex = [0, -R * 0.42];
  const rim = (a) => [Math.cos(a) * R, R * 0.05 + Math.sin(a) * R * 0.24];
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => Math.sin((i + 0.5) / n * TAU) - Math.sin((j + 0.5) / n * TAU));
  for (const i of order) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, am = (a0 + a1) / 2;
    const p0 = rim(a0), p1 = rim(a1), pm = rim(am);
    ctx.beginPath(); ctx.moveTo(apex[0], apex[1]);
    ctx.quadraticCurveTo(p0[0] * 0.92, -R * 0.3, p0[0], p0[1]);
    ctx.quadraticCurveTo(pm[0] * 0.9, pm[1] - R * 0.02, p1[0], p1[1]);
    ctx.quadraticCurveTo(p1[0] * 0.92, -R * 0.3, apex[0], apex[1]);
    const c = cols[i % 2];
    const lightK = 0.5 + 0.5 * Math.cos(am - Math.PI * 1.15);
    ctx.fillStyle = shade(c, -0.32 + lightK * 0.42 - (Math.sin(am) < 0 ? 0.1 : 0)); ctx.fill();
    ctx.strokeStyle = rgba('#000000', 0.12); ctx.lineWidth = Math.max(0.5, s); ctx.stroke();
  }
  // sheen
  ctx.fillStyle = rgba('#ffffff', 0.18); ctx.beginPath(); ctx.ellipse(-R * 0.35, -R * 0.2, R * 0.3, R * 0.08, -0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f0ece4'; ctx.beginPath(); ctx.arc(apex[0], apex[1] - 3 * s, 5 * s, 0, TAU); ctx.fill();
  ctx.restore();
  void mood; void rand;
}

function gozaPicnic(ctx, L, season, mood, rand) {
  const { x, y, s } = L.umb;
  const mx = x + 70 * s, my = y - 6 * s;
  // woven goza mat (rotated rectangle in perspective)
  ctx.save(); ctx.translate(mx, my); ctx.scale(1, 0.32); ctx.rotate(-0.25);
  const W = 260 * s, H = 170 * s;
  ctx.fillStyle = '#d8c48a'; ctx.fillRect(-W / 2, -H / 2, W, H);
  ctx.strokeStyle = rgba('#9a8048', 0.5); ctx.lineWidth = Math.max(0.6, 2 * s);
  for (let i = -W / 2; i < W / 2; i += 6 * s) { ctx.beginPath(); ctx.moveTo(i, -H / 2); ctx.lineTo(i, H / 2); ctx.stroke(); }
  ctx.fillStyle = '#2a4a8a'; ctx.fillRect(-W / 2, -H / 2, W, 10 * s); ctx.fillRect(-W / 2, H / 2 - 10 * s, W, 10 * s);
  ctx.restore();
  if (season === 'winter') return;
  // watermelon + slice + uchiwa fan
  const wx = mx + 40 * s, wy = my - 14 * s, wr = 34 * s;
  contactShadow(ctx, wx + 6 * s, wy + wr * 0.8, wr * 1.2, wr * 0.3, 0.4);
  const g = ctx.createRadialGradient(wx - wr * 0.35, wy - wr * 0.4, wr * 0.1, wx, wy, wr);
  g.addColorStop(0, '#6ac04a'); g.addColorStop(0.7, '#2a7a2a'); g.addColorStop(1, '#14481a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(wx, wy, wr, wr * 0.9, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(wx, wy, wr, wr * 0.9, 0, 0, TAU); ctx.clip();
  ctx.strokeStyle = '#0e3a12'; ctx.lineWidth = Math.max(1, wr * 0.1);
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); for (let j = 0; j <= 10; j++) { const yy = wy - wr + j * wr * 0.2, xx = wx + i * wr * 0.3 + Math.sin(j * 1.7 + i) * wr * 0.05 + (yy - wy) * i * 0.05; if (j) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); } ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = rgba('#ffffff', 0.35); ctx.beginPath(); ctx.ellipse(wx - wr * 0.4, wy - wr * 0.45, wr * 0.25, wr * 0.12, -0.5, 0, TAU); ctx.fill();
  const sx = mx - 40 * s, sy = my - 4 * s, sr = 30 * s;
  ctx.fillStyle = '#2a7a2a'; ctx.beginPath(); ctx.moveTo(sx - sr, sy); ctx.arc(sx, sy, sr, Math.PI, TAU); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f0d8'; ctx.beginPath(); ctx.moveTo(sx - sr * 0.9, sy); ctx.arc(sx, sy, sr * 0.9, Math.PI, TAU); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f04a4a'; ctx.beginPath(); ctx.moveTo(sx - sr * 0.82, sy); ctx.arc(sx, sy, sr * 0.82, Math.PI, TAU); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a1010';
  for (let i = 0; i < 7; i++) { const a = Math.PI * (1.15 + i * 0.1), r = sr * (0.45 + (i % 2) * 0.15); ctx.beginPath(); ctx.ellipse(sx + Math.cos(a) * r, sy + Math.sin(a) * r, sr * 0.04, sr * 0.07, a, 0, TAU); ctx.fill(); }
  // uchiwa
  const ux = mx - 95 * s, uy = my + 6 * s;
  ctx.strokeStyle = '#c8a870'; ctx.lineWidth = Math.max(1, 3 * s); ctx.beginPath(); ctx.moveTo(ux, uy); ctx.lineTo(ux + 30 * s, uy + 8 * s); ctx.stroke();
  ctx.save(); ctx.translate(ux, uy); ctx.scale(1, 0.45);
  ctx.fillStyle = '#f4f0e8'; ctx.beginPath(); ctx.arc(-10 * s, -4 * s, 26 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a6ab0'; ctx.beginPath(); ctx.arc(-10 * s, -4 * s, 26 * s, 0.3, 2.6); ctx.fill();
  ctx.fillStyle = '#e04a3a'; ctx.beginPath(); ctx.arc(-16 * s, -12 * s, 7 * s, 0, TAU); ctx.fill();
  ctx.restore();
  void rand; void mood;
}

function stall(ctx, L, season, mood, rand) {
  const { x, y, s } = L.stall;
  const W = 250 * s, Hc = 95 * s, Hr = 230 * s;
  const closed = season === 'winter';
  contactShadow(ctx, x, y, W * 0.75, W * 0.12, 0.45);
  // back wall / interior
  ctx.fillStyle = '#3a2a1e'; ctx.fillRect(x - W / 2, y - Hr, W, Hr);
  // shelf with syrup bottles
  const shy = y - Hc - 70 * s;
  ctx.fillStyle = '#6a4a2e'; ctx.fillRect(x - W * 0.45, shy, W * 0.9, 5 * s);
  const syr = ['#e83a4a', '#3ac06a', '#3a8ae8', '#f0c030', '#f08ab0', '#e8e0d0'];
  for (let i = 0; i < 9; i++) {
    const bx = x - W * 0.4 + i * W * 0.1, bh = 30 * s, bw = 11 * s, c = syr[i % syr.length];
    const g = ctx.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0);
    g.addColorStop(0, shade(c, -0.3)); g.addColorStop(0.35, shade(c, 0.35)); g.addColorStop(1, shade(c, -0.4));
    ctx.fillStyle = g; roundRect(ctx, bx - bw / 2, shy - bh, bw, bh, bw * 0.3); ctx.fill();
    ctx.fillRect(bx - bw * 0.2, shy - bh - 7 * s, bw * 0.4, 8 * s);
    ctx.fillStyle = '#f4f0e8'; ctx.fillRect(bx - bw * 0.4, shy - bh * 0.6, bw * 0.8, bh * 0.25);
  }
  // corner posts
  for (const sd of [-1, 1]) woodRect(ctx, x + sd * W / 2 - (sd > 0 ? 10 * s : 0), y - Hr, 10 * s, Hr, '#7a5432', rand, { vertical: true, lines: 3 });
  // counter
  woodRect(ctx, x - W / 2 - 6 * s, y - Hc, W + 12 * s, Hc, '#9a6a3e', rand, { lines: 7, hi: 0.15 });
  ctx.fillStyle = rgba('#000000', 0.3);
  for (let i = 1; i < 5; i++) ctx.fillRect(x - W / 2 - 6 * s, y - Hc + i * Hc / 5, W + 12 * s, Math.max(0.6, s));
  ctx.fillStyle = '#c8a070'; ctx.fillRect(x - W / 2 - 10 * s, y - Hc - 6 * s, W + 20 * s, 8 * s);
  // seigaiha panel on the counter front
  seigaiha(ctx, x - W * 0.3, y - Hc * 0.75, W * 0.6, Hc * 0.5, 9 * s, '#2a5a9a', rgba('#ffffff', 0.85), Math.max(0.6, 1.2 * s));
  if (closed) {
    // wooden shutters
    for (let i = 0; i < 6; i++) woodRect(ctx, x - W / 2 + i * W / 6, y - Hr + 30 * s, W / 6 - 2 * s, Hr - Hc - 36 * s, '#8a6440', rand, { vertical: true, lines: 3 });
  } else {
    // kakigōri bowls + the hand-crank ice shaver
    const by = y - Hc - 6 * s;
    const ice = ['#f04a5a', '#5ad07a', '#4aa8f0'];
    for (let i = 0; i < 3; i++) {
      const bx = x - W * 0.3 + i * 36 * s;
      ctx.fillStyle = rgba('#d8f0ff', 0.8); ctx.beginPath(); ctx.moveTo(bx - 14 * s, by - 14 * s); ctx.lineTo(bx + 14 * s, by - 14 * s); ctx.lineTo(bx + 8 * s, by); ctx.lineTo(bx - 8 * s, by); ctx.fill();
      ctx.fillStyle = '#f8fbff'; ctx.beginPath(); ctx.ellipse(bx, by - 16 * s, 15 * s, 4 * s, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx - 15 * s, by - 16 * s); ctx.quadraticCurveTo(bx - 10 * s, by - 44 * s, bx, by - 46 * s); ctx.quadraticCurveTo(bx + 10 * s, by - 44 * s, bx + 15 * s, by - 16 * s); ctx.fill();
      const sg = ctx.createLinearGradient(0, by - 46 * s, 0, by - 22 * s);
      sg.addColorStop(0, ice[i]); sg.addColorStop(1, rgba(ice[i], 0));
      ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(bx - 13 * s, by - 26 * s); ctx.quadraticCurveTo(bx - 9 * s, by - 44 * s, bx, by - 46 * s); ctx.quadraticCurveTo(bx + 9 * s, by - 44 * s, bx + 13 * s, by - 26 * s); ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.8); ctx.beginPath(); ctx.ellipse(bx - 4 * s, by - 38 * s, 3 * s, 5 * s, -0.4, 0, TAU); ctx.fill();
    }
    const mx = x + W * 0.25, my = y - Hc - 6 * s;
    ctx.fillStyle = '#b8202a';
    ctx.fillRect(mx - 18 * s, my - 8 * s, 36 * s, 8 * s); ctx.fillRect(mx - 14 * s, my - 70 * s, 6 * s, 62 * s); ctx.fillRect(mx + 8 * s, my - 70 * s, 6 * s, 62 * s);
    ctx.fillRect(mx - 18 * s, my - 74 * s, 36 * s, 8 * s);
    ctx.fillStyle = '#e8f4ff'; ctx.fillRect(mx - 8 * s, my - 60 * s, 16 * s, 14 * s);
    ctx.strokeStyle = '#b8202a'; ctx.lineWidth = Math.max(1, 3 * s);
    ctx.beginPath(); ctx.arc(mx, my - 86 * s, 14 * s, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx, my - 86 * s); ctx.lineTo(mx + 14 * s, my - 96 * s); ctx.stroke();
    ctx.fillStyle = '#f0f0f0'; ctx.beginPath(); ctx.arc(mx + 14 * s, my - 96 * s, 3 * s, 0, TAU); ctx.fill();
  }
  // roof: weathered shingle awning with ridge
  const ry = y - Hr;
  ctx.beginPath(); ctx.moveTo(x - W * 0.68, ry + 12 * s); ctx.quadraticCurveTo(x, ry - 14 * s, x + W * 0.68, ry + 12 * s); ctx.lineTo(x + W * 0.5, ry - 46 * s); ctx.lineTo(x - W * 0.5, ry - 46 * s); ctx.closePath();
  const rg = ctx.createLinearGradient(0, ry - 46 * s, 0, ry + 12 * s);
  rg.addColorStop(0, '#5a4a3e'); rg.addColorStop(1, '#3a2e26');
  ctx.fillStyle = rg; ctx.fill();
  ctx.strokeStyle = rgba('#1a1410', 0.5); ctx.lineWidth = Math.max(0.6, s);
  for (let i = 1; i < 6; i++) { const yy = ry - 46 * s + i * 10 * s; ctx.beginPath(); ctx.moveTo(x - W * (0.5 + i * 0.03), yy); ctx.lineTo(x + W * (0.5 + i * 0.03), yy); ctx.stroke(); }
  ctx.fillStyle = '#2a201a'; ctx.fillRect(x - W * 0.52, ry - 52 * s, W * 1.04, 8 * s);
  if (season === 'winter') { ctx.fillStyle = '#f4f8ff'; ctx.beginPath(); ctx.moveTo(x - W * 0.54, ry - 50 * s); ctx.lineTo(x + W * 0.54, ry - 50 * s); ctx.lineTo(x + W * 0.62, ry - 4 * s); ctx.quadraticCurveTo(x, ry - 24 * s, x - W * 0.62, ry - 4 * s); ctx.closePath(); ctx.fill(); }
  // noren curtain (3 panels with waves)
  if (!closed) {
    for (let i = 0; i < 3; i++) {
      const nx = x - W * 0.48 + i * W * 0.32, nw = W * 0.3, nh = 52 * s, ny = ry + 4 * s;
      ctx.fillStyle = '#1e3a78'; ctx.fillRect(nx, ny, nw, nh);
      ctx.save(); ctx.beginPath(); ctx.rect(nx, ny, nw, nh); ctx.clip();
      ctx.strokeStyle = rgba('#ffffff', 0.85); ctx.lineWidth = Math.max(0.8, 2 * s);
      for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let xx = nx; xx <= nx + nw; xx += 4 * s) ctx.lineTo(xx, ny + nh * (0.55 + k * 0.15) + Math.sin((xx - nx) / (8 * s) + k) * 3 * s); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = rgba('#ffffff', 0.9); ctx.beginPath(); ctx.arc(nx + nw / 2, ny + nh * 0.3, 8 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e04a3a'; ctx.beginPath(); ctx.arc(nx + nw / 2, ny + nh * 0.3, 5 * s, 0, TAU); ctx.fill();
    }
  }
  // chōchin lanterns at the corners
  L.lanterns = [];
  for (const sd of [-1, 1]) {
    const lx = x + sd * W * 0.6, ly = ry + 26 * s, lr = 13 * s;
    ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = Math.max(0.6, s); ctx.beginPath(); ctx.moveTo(lx, ry); ctx.lineTo(lx, ly - lr * 1.2); ctx.stroke();
    const on = lit(mood) > 0;
    const g = ctx.createRadialGradient(lx - lr * 0.3, ly - lr * 0.3, lr * 0.1, lx, ly, lr * 1.3);
    g.addColorStop(0, on ? '#ffe0a0' : '#ff7a5a'); g.addColorStop(1, on ? '#e8402a' : '#a8201a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(lx, ly, lr, lr * 1.25, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba('#5a1008', 0.5); ctx.lineWidth = Math.max(0.5, s * 0.8);
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(lx, ly + k * lr * 0.4, lr * Math.sqrt(1 - (k * 0.32) ** 2), lr * 0.08, 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = '#1a1010'; ctx.fillRect(lx - lr * 0.6, ly - lr * 1.3, lr * 1.2, lr * 0.2); ctx.fillRect(lx - lr * 0.6, ly + lr * 1.12, lr * 1.2, lr * 0.2);
    L.lanterns.push([lx, ly, lr]);
  }
  // banner pole (the banner itself flutters in drawAnim)
  const px = x - W * 0.82, top = y - Hr - 40 * s;
  ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = Math.max(1, 5 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px, top); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px, top + 4 * s); ctx.lineTo(px + 72 * s, top + 4 * s); ctx.stroke();
  L.flag = { x: px + 4 * s, y: top + 6 * s, w: 66 * s, h: 92 * s };
}

/** Flat banner sprite: white cloth, red 氷, blue waves and red plovers. */
function flagSprite(F, mood, dpr) {
  return memo(`kflag|${Math.round(F.w * dpr)}|${mood}`, () => {
    const W = Math.ceil(F.w * dpr), H = Math.ceil(F.h * dpr);
    const cv = makeCanvas(W, H), c = cv.getContext('2d');
    const s = W / 66;
    c.fillStyle = '#fbf8f0'; c.fillRect(0, 0, W, H);
    // blue waves at the bottom
    c.fillStyle = '#2a6ac8';
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 2) c.lineTo(x, H * 0.8 + Math.sin(x / (8 * s)) * 3 * s);
    c.lineTo(W, H); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.2 * s;
    c.beginPath(); for (let x = 0; x <= W; x += 2) c.lineTo(x, H * 0.88 + Math.sin(x / (6 * s) + 1) * 2 * s); c.stroke();
    // plovers (chidori)
    c.fillStyle = '#d82a2a';
    for (const [px, py] of [[0.2, 0.7], [0.8, 0.68]]) { c.beginPath(); c.ellipse(px * W, py * H, 4 * s, 2.5 * s, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(px * W - 2 * s, py * H); c.lineTo(px * W - 7 * s, py * H - 4 * s); c.lineTo(px * W, py * H - 2 * s); c.fill(); }
    // red kanji
    kanjiIce(c, W / 2, H * 0.38, W * 0.82, '#d8202a');
    // hem shading
    c.fillStyle = rgba('#000000', 0.08); c.fillRect(0, 0, W, 3 * s);
    if (mood !== 'day') { c.globalCompositeOperation = 'multiply'; c.fillStyle = mc('#ffffff', mood, 0.85); c.fillRect(0, 0, W, H); }
    return cv;
  });
}

// ------------------------------------------------------------------ animation pieces

const GULLS = memo('ssBeachGulls', () => { const r = rng(42); return Array.from({ length: 6 }, () => ({ x: r(), y: r(), s: 0.6 + r() * 0.6, sp: 0.01 + r() * 0.015, ph: r() * TAU, dir: r() < 0.5 ? -1 : 1 })); });
function gull(ctx, x, y, s, flap, col) {
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * 0.12); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const wy = -flap * s * 0.5;
  ctx.beginPath(); ctx.moveTo(x - s, y + wy); ctx.quadraticCurveTo(x - s * 0.5, y - s * 0.35 + wy * 0.3, x, y); ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.35 + wy * 0.3, x + s, y + wy); ctx.stroke();
}

function shoreWaves(ctx, L, t, mood) {
  const { w, h, u, SY } = L;
  const storm = mood === 'storm';
  const C = SEA[mood];
  const foam = mc('#ffffff', mood === 'day' ? 'day' : mood, 0.8);
  for (let i = 0; i < 3; i++) {
    const p = ((t * (storm ? 0.16 : 0.1)) + i / 3) % 1;
    const e = Math.sin(p * Math.PI);
    const y = SY - u * 6 + (h - SY) * 0.16 * Math.pow(p, 0.7) * (storm ? 1.6 : 1);
    const a = e * (storm ? 0.9 : 0.75);
    // translucent water sheet behind the front
    ctx.fillStyle = rgba(C[1], 0.35 * a);
    ctx.beginPath(); ctx.moveTo(0, SY - u * 8);
    for (let x = 0; x <= w + u * 30; x += u * 30) ctx.lineTo(x, y + Math.sin(x / (u * 110) + i * 2 + t * 0.4) * u * 6 + noise1(x / (u * 60), i) * u * 3);
    ctx.lineTo(w, SY - u * 8); ctx.closePath(); ctx.fill();
    // foam front (lacy double line)
    ctx.strokeStyle = rgba(foam, a); ctx.lineWidth = u * (storm ? 5 : 3.2) * (0.6 + e * 0.6);
    ctx.beginPath();
    for (let x = 0; x <= w + u * 20; x += u * 20) { const yy = y + Math.sin(x / (u * 110) + i * 2 + t * 0.4) * u * 6 + noise1(x / (u * 60), i) * u * 3; if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }
    ctx.stroke();
    ctx.strokeStyle = rgba(foam, a * 0.45); ctx.lineWidth = u * 1.4;
    ctx.beginPath();
    for (let x = 0; x <= w + u * 20; x += u * 20) { const yy = y - u * 7 + Math.sin(x / (u * 80) + i * 3 + t * 0.6) * u * 4; if (x) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }
    ctx.stroke();
  }
}

function glitter(ctx, L, t, x, col, width, n, seed) {
  const { u, HY, SY } = L;
  const P = memo(`bgl|${seed}|${n}`, () => { const r = rng(seed); return Array.from({ length: n }, () => ({ z: Math.pow(r(), 0.8), o: r() - 0.5, ph: r() * TAU, sp: 1 + r() * 3 })); });
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  for (let b = 0; b < 3; b++) {
    ctx.globalAlpha = [0.35, 0.6, 0.9][b];
    ctx.beginPath();
    for (let i = b; i < P.length; i += 3) {
      const d = P[i];
      const k = Math.sin(t * d.sp + d.ph);
      if (k < 0.2) continue;
      const y = HY + (SY - HY) * d.z, wd = lerp(width * 0.15, width, d.z);
      const xx = x + d.o * wd * 2 + Math.sin(t * 0.7 + d.ph) * u * 4, l = u * (3 + d.z * 22) * k;
      ctx.lineWidth = Math.max(0.8, u * (0.8 + d.z * 2));
      ctx.moveTo(xx - l, y); ctx.lineTo(xx + l, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ module

let LAST = null;
function anchors(w, h) {
  if (LAST && LAST.w === w && LAST.h === h) return LAST;
  const L = layout(w, h);
  // geometry the animation needs, without drawing: replay stall/pier anchor maths
  const { x, y, s } = L.stall, W = 250 * s, Hr = 230 * s;
  L.flag = { x: x - W * 0.82 + 4 * s, y: y - Hr - 40 * s + 6 * s, w: 66 * s, h: 92 * s };
  L.lanterns = [-1, 1].map((sd) => [x + sd * W * 0.6, y - Hr + 26 * s, 13 * s]);
  LAST = L;
  return L;
}

export default {
  id: 'beach',
  name: { en: 'Japanese Beach', sv: 'Japansk strand' },
  palette: { bg: '#123a52', accent: '#e0402a', ink: '#ffffff', panel: '#f6efe0' },
  musicStyle: 'beach',

  drawBack(ctx, w, h, o = {}) {
    const mood = o.mood || 'day', season = SEASON[o.season] ? o.season : 'spring', seed = o.seed || 1;
    const L = layout(w, h);
    const R = (k) => rng(seed * 101 + k);
    ctx.save();
    drawSky(ctx, L, mood, R(1));
    drawSea(ctx, L, mood, R(2));
    const grade = mood === 'day' ? null : mood === 'dusk' ? [[0, '#ffc8a8'], [0.5, '#e89880'], [1, '#b87a78']] : mood === 'night' ? [[0, '#5a68b0'], [0.6, '#4a5898'], [1, '#3e4a84']] : GRADE[mood];
    gradedLayer(ctx, w, h, grade, (c) => {
      volcano(c, L, season, mood, R(3));
      farShore(c, L, season, R(4));
      L.islets.slice().sort((a, b) => a.z - b.z).forEach((I, i) => islet(c, L, I, season, mood, R(10 + i)));
    });
    if (mood === 'storm') {
      // great curling waves out at sea
      const { u, HY, SY, side } = L;
      const r = R(7);
      const waves = [[side * 0.35, HY + (SY - HY) * 0.55, u * 120, 1], [w - side * 0.2, HY + (SY - HY) * 0.75, u * 150, -1], [w * 0.5, HY + (SY - HY) * 0.35, u * 90, 1], [w * 0.15, HY + (SY - HY) * 0.25, u * 60, -1]];
      waves.forEach(([x, y, s, d]) => greatWave(ctx, x, y, s, d, r));
    }
    gradedLayer(ctx, w, h, grade, (c) => {
      toriiReflection(c, L, mood, R(5));
      torii(c, L.torii, mood, R(6), false);
      pier(c, L, season, mood, R(8));
      beach(c, L, season, mood, R(9));
      // seasonal tree at the right edge (pine in summer), framing the torii
      const T = L.tree, r = R(12);
      // a seasonal branch reaching in from the top-right corner
      seasonTree(c, T.x, T.y, T.s * 330, r, season, { lean: -2.05, depth: 5 });
      stall(c, L, season, mood, R(11));
      const closed = mood === 'storm' || season === 'winter';
      umbrella(c, L.umb, mood, ['#e0402a', '#fbf6ee'], R(13), closed);
      if (L.umb2) umbrella(c, L.umb2, mood, ['#2a6ac8', '#fbf6ee'], R(14), closed);
      gozaPicnic(c, L, season, mood, R(15));
    });
    // emissive lights
    const k = lit(mood);
    if (k > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      (L.lanterns || []).forEach(([x, y, r]) => glowAt(ctx, x, y, r * 6, '#ff9a4a', 0.6 * k, 0.5));
      (L.pierLamps || []).forEach(([x, y, s]) => { glowAt(ctx, x, y - s * 0.1, s * 0.9, '#ffc070', 0.7 * k, 0.6); });
      // floodlights on the torii
      const T = L.torii;
      glowAt(ctx, T.x, T.y - 200 * T.s, 300 * T.s, '#ff7a4a', 0.4 * k);
      for (const dx of [-0.3, 0.3]) glowAt(ctx, T.x + dx * 300 * T.s, T.y - 10 * T.s, 60 * T.s, '#ffb060', 0.7 * k, 0.4);
      glowAt(ctx, L.stall.x, L.stall.y - 150 * L.stall.s, 160 * L.stall.s, '#ffb060', 0.35 * k);
      lightPool(ctx, L.stall.x, L.stall.y, 200 * L.stall.s, 40 * L.stall.s, '#ffb060', 0.35 * k);
      ctx.restore();
    }
    if (mood === 'boss') bossUnderglow(ctx, w, h, 1);
    vignette(ctx, w, h, mood === 'day' ? 0.22 : 0.45, mood === 'boss' ? '#1a0008' : '#000814', 0.5);
    ctx.restore();
    LAST = L;
  },

  drawAnim(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day', season = SEASON[o.season] ? o.season : 'spring';
    const L = anchors(w, h), { u, HY, SY } = L;
    const dpr = dprOf(ctx);
    ctx.save();
    // everything on the water is clipped around the props standing in front of it
    const by0 = HY - u * 4, by1 = SY + (h - SY) * 0.32;
    ctx.beginPath(); ctx.rect(0, by0, w, by1 - by0); L.occ.forEach((f) => f(ctx)); ctx.clip('evenodd');
    // sparkles / glitter paths
    if (mood === 'day') { twinkles(ctx, t, u, [0, w, HY + (SY - HY) * 0.1, SY], { n: 34, size: 7, seed: 13, yPow: 1.4 }); glitter(ctx, L, t, L.day.x, '#ffffff', u * 150, 40, 3); }
    else if (mood === 'dusk') glitter(ctx, L, t, L.sun.x, '#ffd890', u * 150, 70, 5);
    else if (mood === 'night') glitter(ctx, L, t, L.moon.x, '#dfe8ff', u * 100, 50, 7);
    else if (mood === 'boss') glitter(ctx, L, t, L.moon.x, '#ff6a4a', u * 100, 40, 9);
    else if (mood === 'cosmic') twinkles(ctx, t, u, [0, w, HY, SY], { n: 30, size: 7, seed: 17, color: '#e8c8ff' });
    // shimmer breaking up the torii reflection
    const T = L.torii;
    ctx.strokeStyle = rgba(SEA[mood][1], 0.55); ctx.lineWidth = Math.max(1, u * 1.6);
    ctx.beginPath();
    for (let i = 0; i < 9; i++) { const y = T.y + (i + 0.5) * T.s * 28 + Math.sin(t * 1.3 + i) * T.s * 3; const x0 = T.x - 190 * T.s + Math.sin(t * 0.9 + i * 1.7) * 20 * T.s; ctx.moveTo(x0, y); ctx.lineTo(x0 + 380 * T.s * (0.5 + 0.5 * Math.sin(i * 2.3)), y); }
    ctx.stroke();
    // foam pulsing around the torii feet
    const fp = 0.5 + 0.5 * Math.sin(t * 1.6);
    ctx.fillStyle = rgba(mc('#ffffff', mood === 'day' ? 'day' : mood, 0.5), 0.35 * fp);
    for (const dx of [-0.3, 0.3]) { ctx.beginPath(); ctx.ellipse(T.x + dx * 300 * T.s, T.y + 2 * T.s, (28 + fp * 10) * T.s, (4 + fp * 2) * T.s, 0, 0, TAU); ctx.fill(); }
    // storm spray from the great waves
    if (mood === 'storm') {
      ctx.fillStyle = rgba('#e8f0f4', 0.7);
      ctx.beginPath();
      const { side } = L;
      for (const [x, y, s, d] of [[side * 0.35, HY + (SY - HY) * 0.55, u * 120, 1], [w - side * 0.2, HY + (SY - HY) * 0.75, u * 150, -1]]) {
        for (let i = 0; i < 18; i++) {
          const k = ((t * 0.5 + i / 18) % 1);
          const px = x + d * s * (0.2 + i * 0.03 + k * 0.6), py = y - s * (1.0 - k * 0.9 + Math.sin(i) * 0.1) + k * k * s * 0.6;
          const r = u * (1.5 + (i % 3)) * (1 - k);
          ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, TAU);
        }
      }
      ctx.fill();
    }
    shoreWaves(ctx, L, t, mood);
    ctx.restore();
    ctx.save();
    // gulls
    if (mood === 'day' || mood === 'dusk') {
      const col = mood === 'dusk' ? '#3a2030' : '#f8f8f8';
      for (const g of GULLS) {
        const k = (g.x + t * g.sp * g.dir + 10) % 1;
        const x = k * (w + u * 200) - u * 100, y = h * 0.08 + g.y * HY * 0.6 + Math.sin(t * 0.5 + g.ph) * u * 14;
        gull(ctx, x, y, u * 16 * g.s, Math.sin(t * 6 * g.s + g.ph), col);
      }
    }
    // fireworks over the sea on summer nights
    if (season === 'summer' && (mood === 'night' || mood === 'dusk')) {
      const r = L.side > u * 150 ? [[0, L.side * 1.05], [w - L.side * 1.05, w]] : [[0, w]];
      r.forEach(([x0, x1], i) => fireworks(ctx, t + i * 1.3, u, [x0, x1, h * 0.04, HY * (L.port ? 0.95 : 0.7)], { seed: 3 + i, size: L.port ? 45 : 70, slots: 2 }));
    }
    // the 氷 banner fluttering
    const F = L.flag;
    if (F) {
      const spr = flagSprite(F, mood, dpr);
      const rows = 14, rh = spr.height / rows;
      const wind = mood === 'storm' ? 2.2 : 1;
      for (let i = 0; i < rows; i++) {
        const k = i / rows;
        const dx = Math.round((Math.sin(t * 2.6 * wind - k * 4) * 7 * wind * k + Math.sin(t * 5.3 * wind - k * 9) * 2 * k) * F.w / 66 * dpr) / dpr;
        ctx.drawImage(spr, 0, Math.round(i * rh), spr.width, Math.ceil(rh), Math.round((F.x + dx) * dpr) / dpr, F.y + Math.round(i * rh) / dpr, spr.width / dpr, Math.ceil(rh) / dpr);
      }
    }
    ctx.restore();
    // weather / seasons
    if (mood !== 'storm' && season !== 'summer') seasonFall(ctx, w, h, t, u, season, { n: season === 'winter' ? 80 : 18, seed: 21, wind: 0.5, mood: mood === 'day' ? null : mood });
    moodAnim(ctx, w, h, t, u, mood, { sky: [0, HY], period: 6, seed: 2, embers: 26, glyphs: 12 });
  },

  drawFront(ctx, w, h, t, o = {}) {
    const mood = o.mood || 'day';
    const L = anchors(w, h);
    moodFront(ctx, w, h, t, L.u, mood, { angle: 0.35, rainN: 200, floor: [L.SY, h], period: 6, seed: 2 });
  },
};
