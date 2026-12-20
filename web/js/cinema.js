// Film sequences ("cinema"): the intro legend of the Nine Lanterns, the four
// boss entrances, a level-clear celebration that is different for every one
// of the 40 levels, and the ending.
//
//   import { playFilm } from './cinema.js';
//   const film = playFilm(canvas, 'boss10', { level, lang, audio, quality, onEnd });
//   film.skip(); await film.done;
//
// Every frame is a pure function of film time T (camera tracks, actor moods
// and actions, particles, text cards), so films can be sought or frozen
// (renderFilmFrame, used by web/dev/cinema.html). The actors are the regular
// Character objects (art/character.js) whose animation state is driven
// deterministically from the timeline; the sets are the scene Stages.
import { Character } from './art/character.js';
import { CHARACTERS, REGULAR, BOSSES } from './art/characters.js';
import { Stage, SCENES } from './art/scenes.js';
import { LEVELS } from './campaign.js';
import * as FX from './cinema-fx.js';

const { TAU, clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOutBack, noise1, mix, shade, rgba, glow, circle, hash, win, env, pulse, track, step, rands } = FX;

export const FILM_IDS = ['intro', 'boss10', 'boss20', 'boss30', 'boss40', 'clear', 'ending'];
const ACTION_LEN = { place: 0.7, bow: 1.3, hit: 0.6, attack: 1.4, cheer: 1.2, enter: 1.1, defeat: 1.6 };
const HOME = { garden: 'kitsune', castle: 'nekomaru', gameroom: 'tanuki', livingroom: 'obaachan', beach: 'kai', lounge: 'tsuru' };

// ------------------------------------------------------------------ texts

const TXT = {
  i1: { en: 'Long ago, nine paper lanterns kept the Numbers of Japan in perfect order.', sv: 'För länge sedan höll nio papperslyktor ordning på alla Japans siffror.' },
  i2: { en: 'Then, one stormy night, a wild wind blew the lanterns out — and scattered the Numbers across the land.', sv: 'Men en stormig natt blåste en vild vind ut lyktorna – och siffrorna spreds över hela landet.' },
  i3: { en: 'Now a journey through Japan begins: one whole year, from cherry blossom to winter snow.', sv: 'Nu börjar en resa genom Japan: ett helt år, från körsbärsblom till vintersnö.' },
  i4: { en: 'Six friendly hosts will welcome you into their homes…', sv: 'Sex vänliga värdar välkomnar dig in i sina hem…' },
  i5: { en: '…and every grid you solve brings the Numbers one step closer to home.', sv: '…och varje rutnät du löser för siffrorna ett steg närmare hem.' },
  i6: { en: 'But four mighty guardians want the Numbers for themselves!', sv: 'Men fyra mäktiga väktare vill behålla siffrorna själva!' },
  tagline: { en: 'Bring the Numbers home.', sv: 'Led siffrorna hem.' },
  spring: { en: 'Spring', sv: 'Vår' }, summer: { en: 'Summer', sv: 'Sommar' }, autumn: { en: 'Autumn', sv: 'Höst' }, winter: { en: 'Winter', sv: 'Vinter' },
  boss: { en: 'Boss', sv: 'Boss' }, megaboss: { en: 'Megaboss', sv: 'Megaboss' }, level: { en: 'Level', sv: 'Nivå' },
  clear: { en: 'Clear!', sv: 'Klart!' },
  cleared: { en: 'Level {n} cleared', sv: 'Nivå {n} avklarad' },
  bossCleared: { en: '{name} is defeated!', sv: '{name} är besegrad!' },
  e1: { en: 'At last Ryujin bows. The Numbers fly home, and the Nine Lanterns shine again.', sv: 'Till sist bugar Ryujin. Siffrorna flyger hem, och de nio lyktorna lyser igen.' },
  e2: { en: 'Friends and former rivals gather in the garden…', sv: 'Vänner och forna rivaler samlas i trädgården…' },
  e3: { en: '…to thank the one who brought the Numbers home: you!', sv: '…för att tacka den som förde hem siffrorna: du!' },
  e4: { en: 'Spring, summer, autumn, winter — the year is complete.', sv: 'Vår, sommar, höst och vinter – året är fullbordat.' },
  thanks: { en: 'Thank you for playing', sv: 'Tack för att du spelade' },
  starring: { en: 'Starring', sv: 'Medverkande' },
  guardians: { en: 'and the four guardians', sv: 'samt de fyra väktarna' },
  made: { en: 'Every character, scene and note made in code', sv: 'Varje figur, miljö och ton skapad med kod' },
  end: { en: 'The End', sv: 'Slut' },
};

const BOSS = {
  boss10: {
    id: 'oni', level: 10, scene: 'castle', mood: 'night', season: 'spring',
    line: { en: 'Numbers? Mine! Come and take them — if your brush is brave enough!', sv: 'Siffrorna? Mina! Kom och ta dem – om din pensel är modig nog!' },
  },
  boss20: {
    id: 'kappa', level: 20, scene: 'beach', mood: 'storm', season: 'summer',
    line: { en: 'The sea keeps what it takes. Solve faster than the tide, little one!', sv: 'Havet behåller det det tar. Lös snabbare än tidvattnet, lilla vän!' },
  },
  boss30: {
    id: 'tengu', level: 30, scene: 'garden', mood: 'dusk', season: 'autumn',
    line: { en: 'From the mountain wind I see every mistake — before you make it.', sv: 'Från bergsvinden ser jag varje misstag – innan du gör det.' },
  },
  boss40: {
    id: 'ryujin', level: 40, scene: 'lounge', mood: 'cosmic', season: 'winter',
    line: { en: 'I am the storm between the stars. Nine Numbers — and not one of them is yours!', sv: 'Jag är stormen mellan stjärnorna. Nio siffror – och inte en enda är din!' },
  },
};

// ------------------------------------------------------------------ director

class Director {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lang = opts.lang === 'sv' ? 'sv' : 'en';
    this.q = clamp(Math.round(opts.quality ?? 2), 0, 2);
    this.stages = new Map();
    this.chars = new Map();
    this.sil = null;
  }
  L(o, params) {
    let s = o == null ? '' : typeof o === 'string' ? o : (o[this.lang] ?? o.en ?? '');
    if (Array.isArray(s)) s = s[0] || '';
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] ?? m));
    return s;
  }
  name(id) { const a = CHARACTERS[id]; return a ? this.L(a.name) : id; }
  title(id) { const a = CHARACTERS[id]; return a ? this.L(a.title) : ''; }
  get pm() { return [0.45, 0.7, 1][this.q]; }

  size() {
    const c = this.canvas;
    let w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) { w = innerWidth; h = innerHeight; }
    let dpr = Math.min(window.devicePixelRatio || 1, this.q === 0 ? 1 : 2);
    const maxPx = this.q === 2 ? 3840 * 2160 : 2560 * 1440; // cap the backing store (4K TVs)
    if (w * h * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (w * h));
    return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)), dpr };
  }
  begin(T) {
    const { w, h, dpr } = this.size();
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const U = Math.min(w, h), portrait = w < h * 0.95;
    this.F = {
      w, h, dpr, U, T, portrait, FY: h * 0.88,
      CH: Math.min(h * 0.52, w * (portrait ? 0.72 : 0.62)), // host height (400 art units)
      S: portrait ? w * 0.26 : Math.min(w * 0.3, h * 0.62), // horizontal spread for actors
    };
    this.shakeAmt = 0;
    return this.F;
  }

  // ----- stages
  stage(scene, mood = 'day', season = 'spring', seed = 7) {
    const key = `${scene}|${mood}|${season}|${seed}`;
    let st = this.stages.get(key);
    if (st) this.stages.delete(key);
    else { st = new Stage(); st.set(scene, mood, seed, season); st.prev = null; st.setQuality && st.setQuality(this.q); }
    this.stages.set(key, st);
    while (this.stages.size > 8) this.stages.delete(this.stages.keys().next().value);
    return st;
  }
  /** Render a stage's cached background ahead of time (returns true if it did work). */
  prewarm(args) {
    const st = this.stage(...args), F = this.F;
    if (!st._ensure) return false;
    const was = st.key;
    try { st._ensure(F.w, F.h, F.dpr); } catch { /* ignore */ }
    return st.key !== was;
  }

  // ----- camera: { x, y (0..1 focus), z (zoom >= 1), shake }; depth scales horizontal parallax
  camT(cam, depth = 1) {
    const { w, h, U, T } = this.F;
    const z = Math.max(1, cam.z ?? 1);
    let fx = w / 2 + ((cam.x ?? 0.5) * w - w / 2) * depth;
    let fy = (cam.y ?? 0.5) * h;
    fx = clamp(fx, w / (2 * z), w - w / (2 * z));
    fy = clamp(fy, h / (2 * z), h - h / (2 * z));
    const sh = (cam.shake || 0) + this.shakeAmt;
    const sx = sh * U * 0.025 * noise1(T * 31, 1), sy = sh * U * 0.025 * noise1(T * 29, 2);
    return { z, fx, fy, sx, sy };
  }
  apply(cam, depth = 1) {
    const c = this.camT(cam, depth), { w, h } = this.F;
    this.ctx.translate(w / 2 + c.sx, h / 2 + c.sy);
    this.ctx.scale(c.z, c.z);
    this.ctx.translate(-c.fx, -c.fy);
  }
  toScreen(cam, x, y, depth = 1) {
    const c = this.camT(cam, depth), { w, h } = this.F;
    return [(x - c.fx) * c.z + w / 2 + c.sx, (y - c.fy) * c.z + h / 2 + c.sy, c.z];
  }
  world(cam, fn, depth = 1) { const ctx = this.ctx; ctx.save(); this.apply(cam, depth); fn(ctx); ctx.restore(); }
  bg(st, cam, alpha = 1) {
    const F = this.F, ctx = this.ctx;
    ctx.save();
    this.apply(cam, 0.6);
    if (alpha < 1) ctx.globalAlpha = alpha;
    st.drawBack(ctx, F.w, F.h, F.T, F.dpr, 0);
    ctx.restore();
  }
  front(st, alpha = 1) {
    const F = this.F;
    if (alpha <= 0) return;
    this.ctx.save();
    if (alpha < 1) this.ctx.globalAlpha = alpha;
    st.drawFront(this.ctx, F.w, F.h, F.T);
    this.ctx.restore();
  }

  // ----- actors
  char(id) {
    let c = this.chars.get(id);
    if (c === undefined) {
      try { c = new Character(id, { quality: this.q }); } catch { c = null; }
      this.chars.set(id, c);
    }
    return c;
  }
  heightOf(id, k = 1) { const a = CHARACTERS[id]; return a ? this.F.CH * k * a.height / 400 : this.F.CH * k; }
  /**
   * Draw an actor (in the current transform). a: { id, x, y, H, flip, mood, act: [[t, action]],
   * look: [x, y] | tracks, talk: [[t0, dur]], hp, alpha, seed }. lt = film time.
   */
  actor(a, lt) {
    const c = this.char(a.id);
    if (!c) return;
    const s = c.s, F = this.F;
    const seed = a.seed ?? (a.id.charCodeAt(0) + a.id.length * 7);
    const T = lt + seed * 3.7;
    const m = a.mood ? step(a.mood, lt) : { v: 'idle', at: -99, prev: 'idle' };
    let action = null, actionT = 0;
    for (const [t0, name] of a.act || []) {
      if (lt < t0) continue;
      const p = (lt - t0) / (ACTION_LEN[name] || 1);
      if (p <= 1) { action = name; actionT = p; } else if (name === 'defeat') { action = 'defeat'; actionT = 1; } else { action = null; actionT = 0; }
    }
    const bp = (T * 0.93 + seed * 3) % 3.9;
    let talk = 0;
    for (const [t0, d] of a.talk || []) if (lt >= t0 && lt < t0 + d) talk = Math.abs(Math.sin(T * 13)) * (0.6 + 0.4 * Math.sin(T * 3.1));
    const lx = (a.look ? track(a.look[0], lt) : 0) + noise1(T * 0.5, seed) * 0.15;
    const ly = (a.look ? track(a.look[1], lt) : 0) + noise1(T * 0.43, seed + 4) * 0.08;
    s.t = T; s.mood = m.v; s.prevMood = m.prev; s.moodT = lt - m.at;
    s.blink = bp < 0.16 ? 1 - Math.abs(bp / 0.08 - 1) : 0;
    s.look = { x: clamp(lx, -1, 1), y: clamp(ly, -1, 1) };
    s.talk = talk; s.breath = Math.sin(T * (m.v === 'angry' ? 3.2 : 1.7));
    s.action = action; s.actionT = actionT; s.hp = track(a.hp ?? 1, lt); s.quality = this.q;
    if (a.nodraw) return;
    const alpha = track(a.alpha ?? 1, lt);
    if (alpha <= 0) return;
    const ctx = this.ctx, args = [track(a.x, lt), track(a.y ?? F.FY, lt), track(a.H, lt) || this.heightOf(a.id), !!a.flip];
    if (alpha < 0.995) { this.layer((x) => c.draw(x, ...args), alpha); return; }
    ctx.save();
    c.draw(ctx, ...args);
    ctx.restore();
  }
  /** Draw fn(ctx) into an offscreen layer (same transform) and composite it with alpha
   *  (art modules may reset globalAlpha, so fades go through a layer). */
  layer(fn, alpha) {
    const F = this.F, ctx = this.ctx;
    if (!this.lay) this.lay = document.createElement('canvas');
    const c = this.lay;
    if (c.width !== this.canvas.width || c.height !== this.canvas.height) { c.width = this.canvas.width; c.height = this.canvas.height; }
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
    x.setTransform(ctx.getTransform());
    x.save(); fn(x); x.restore();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha *= alpha;
    ctx.drawImage(c, 0, 0);
    ctx.restore();
    void F;
  }
  /** Draw fn() into an offscreen layer and composite it as a silhouette with a glowing coloured rim. */
  silhouette(fn, color = '#120608', rim = '#ff3b2a', rimA = 0.7) {
    const F = this.F;
    if (!this.sil) this.sil = document.createElement('canvas');
    const c = this.sil;
    if (c.width !== this.canvas.width || c.height !== this.canvas.height) { c.width = this.canvas.width; c.height = this.canvas.height; }
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
    x.setTransform(F.dpr, 0, 0, F.dpr, 0, 0);
    const main = this.ctx; this.ctx = x;
    try { fn(x); } finally { this.ctx = main; }
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = rim; x.fillRect(0, 0, F.w, F.h);
    const ctx = this.ctx, d = Math.max(1.5, F.U * 0.004);
    ctx.save();
    ctx.globalAlpha *= rimA;
    for (const [ox, oy] of [[-d, -d], [d, -d], [0, -d * 1.4], [-d * 1.2, 0], [d * 1.2, 0]]) ctx.drawImage(c, ox, oy, F.w, F.h);
    ctx.restore();
    x.fillStyle = color; x.fillRect(0, 0, F.w, F.h);
    const g = x.createLinearGradient(0, F.h * 0.3, 0, F.h);
    g.addColorStop(0, rgba(rim, 0)); g.addColorStop(1, rgba(rim, 0.22));
    x.fillStyle = g; x.fillRect(0, 0, F.w, F.h);
    x.globalCompositeOperation = 'source-over';
    ctx.drawImage(c, 0, 0, F.w, F.h);
  }

  // ----- overlays
  bars(a) { FX.letterbox(this.ctx, this.F.w, this.F.h, a); }
  sub(text, a) { FX.subtitle(this.ctx, this.F.w, this.F.h, this.L(text), a); }
  vig(k) { FX.vignette(this.ctx, this.F.w, this.F.h, k); }
  flash(a, c) { FX.flash(this.ctx, this.F.w, this.F.h, a, c); }
  /** Ink-wipe: draw A, then B revealed through a growing ink blot (p 0..1). */
  inkWipe(drawA, drawB, p, seed = 1, cx = 0.5, cy = 0.5) {
    const ctx = this.ctx, { w, h } = this.F;
    if (p <= 0) { drawA(); return; }
    if (p >= 1) { drawB(); return; }
    drawA();
    const r = easeIn(p) * Math.hypot(w, h) * 0.75 + 1;
    ctx.save();
    FX.inkBlotPath(ctx, w * cx, h * cy, r, seed);
    ctx.clip();
    drawB();
    ctx.restore();
    ctx.save();
    FX.inkBlotPath(ctx, w * cx, h * cy, r, seed);
    ctx.strokeStyle = 'rgba(16,10,12,0.85)'; ctx.lineWidth = Math.min(w, h) * 0.03 * (1 - p);
    ctx.stroke();
    ctx.restore();
  }
}

function sfx(audio, name, o) {
  try { if (audio && typeof audio.sfx === 'function') audio.sfx(name, o || {}); } catch { /* audio is optional */ }
}

/** Season particles over a shot. */
function seasonFx(D, season, mood, t, a = 1, k = 1) {
  const { ctx, F } = { ctx: D.ctx, F: D.F }, pm = D.pm * k;
  if (season === 'spring') FX.petals(ctx, F.w, F.h, t, { n: 34 * pm, a, seed: 5, q: D.q });
  else if (season === 'summer') {
    if (mood === 'night' || mood === 'dusk') FX.fireflies(ctx, F.w, F.h, t, { n: 26 * pm, a, y0: F.h * 0.35, hspan: F.h * 0.5 });
    else FX.petals(ctx, F.w, F.h, t, { n: 10 * pm, a: a * 0.7, colors: ['#bfe3a0', '#9fd486'], seed: 6, size: 0.8 });
  } else if (season === 'autumn') FX.leaves(ctx, F.w, F.h, t, { n: 26 * pm, a, seed: 9 });
  else FX.snow(ctx, F.w, F.h, t, { n: 90 * pm, a });
}

// ------------------------------------------------------------------ text cards

/** Lower-third host card: portrait, name and title over a brush band. */
function hostCard(D, id, lt, a = 1, side = -1) {
  if (a <= 0 || lt < 0) return;
  const { ctx, F } = D, art = CHARACTERS[id];
  if (!art) return;
  const U = F.U, bar = FX.barSize(F.w, F.h);
  const th = U * (F.portrait ? 0.12 : 0.085), len = Math.min(F.w * 0.86, U * 0.85);
  const y = F.h - bar - U * (F.portrait ? 0.2 : 0.13);
  const x0 = F.portrait ? F.w * 0.07 : side < 0 ? F.w * 0.95 - len : F.w * 0.05;
  ctx.save();
  ctx.globalAlpha = a;
  FX.brushBand(ctx, x0, y, x0 + len, y - th * 0.05, th, easeOut(win(lt, 0, 0.45)), mix(art.color || '#333333', '#140c10', 0.72), 3, { alpha: 0.94, splat: false });
  const pr = th * 0.62, px = x0 + pr * 1.05;
  const pp = easeOutBack(win(lt, 0.1, 0.5));
  if (pp > 0) {
    ctx.save();
    ctx.translate(px, y); ctx.scale(pp, pp); ctx.translate(-px, -y);
    circle(ctx, px, y, pr * 1.08); ctx.fillStyle = '#f6efe0'; ctx.fill();
    ctx.lineWidth = pr * 0.1; ctx.strokeStyle = art.color || '#c8202a'; ctx.stroke();
    circle(ctx, px, y, pr); ctx.fillStyle = mix(art.color || '#888888', '#fff7e8', 0.7); ctx.fill();
    const c = D.char(id);
    if (c) { D.actor({ id, nodraw: true, mood: 'happy' }, lt + 2); c.portrait(ctx, px, y, pr); }
    ctx.restore();
  }
  const tx = px + pr * 1.4, maxW = len - (tx - x0) - th * 0.3;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const np = win(lt, 0.25, 0.7);
  if (np > 0) {
    const npx = FX.fitPx(ctx, D.name(id), th * 0.4, maxW, 700);
    ctx.save();
    ctx.beginPath(); ctx.rect(tx - 4, y - th, maxW * easeOut(np) + 8, th * 2); ctx.clip();
    ctx.font = FX.font(npx, 700); ctx.fillStyle = '#fff7e8'; ctx.fillText(D.name(id), tx, y - th * 0.14);
    const tpx = FX.fitPx(ctx, D.title(id), th * 0.27, maxW, 400, FX.HAND);
    ctx.font = FX.font(tpx, 400, FX.HAND); ctx.fillStyle = mix(art.color || '#ffd27a', '#fff4dc', 0.75); ctx.fillText(D.title(id), tx, y + th * 0.24);
    ctx.restore();
  }
  ctx.restore();
}

/** Big boss name card with brush band, title and hanko seal. */
function bossCard(D, id, level, lt, out = 1) {
  if (lt < 0 || out <= 0) return;
  const { ctx, F } = D, art = CHARACTERS[id] || { color: '#c8202a' };
  const U = F.U, bar = FX.barSize(F.w, F.h);
  const y = F.portrait ? F.h * 0.62 : F.h - bar - U * 0.24;
  const th = U * (F.portrait ? 0.18 : 0.15);
  const x0 = F.w * 0.04, x1 = F.w * 0.96;
  ctx.save();
  ctx.globalAlpha = out;
  const bandC = mix(art.color || '#c8202a', '#120a0c', 0.68);
  FX.brushBand(ctx, x0, y + th * 0.08, x1, y - th * 0.05, th, easeOut(win(lt, 0, 0.5)), bandC, level, { bend: 0.03 });
  const mega = level === 40;
  const lab = `${D.L(mega ? TXT.megaboss : TXT.boss).toUpperCase()} · ${D.L(TXT.level).toUpperCase()} ${level}`;
  const lp = win(lt, 0.15, 0.5);
  if (lp > 0) {
    ctx.save();
    ctx.globalAlpha *= lp;
    ctx.font = FX.font(th * 0.17, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${Math.round(th * 0.04)}px`;
    ctx.fillStyle = mega ? '#ffd866' : '#f6d9a8';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = th * 0.04;
    ctx.strokeText(lab, F.w / 2, y - th * 0.78); ctx.fillText(lab, F.w / 2, y - th * 0.78);
    ctx.restore();
  }
  const shake = pulse(lt, 0.6, 9) * U * 0.006;
  FX.inkText(ctx, D.name(id), F.w / 2 + shake * Math.sin(lt * 80), y - th * 0.08, th * 0.62, easeOut(win(lt, 0.2, 0.75)), {
    dpr: F.dpr, gold: mega, color: '#fff4e0', outline: 0.14, outlineColor: '#140a0a', rough: mega ? 0.04 : 0.2, maxW: F.w * 0.74,
  });
  const tp = win(lt, 0.55, 1.15);
  if (tp > 0) {
    const tt = D.title(id);
    ctx.save();
    ctx.globalAlpha *= tp;
    const px = FX.fitPx(ctx, tt, th * 0.24, F.w * 0.8, 400, FX.HAND);
    ctx.font = FX.font(px, 400, FX.HAND); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = mix(art.color || '#ffb347', '#fff0d0', 0.55);
    ctx.fillText(tt, F.w / 2, y + th * 0.36 + (1 - easeOut(tp)) * th * 0.2);
    ctx.restore();
  }
  ctx.font = FX.font(th * 0.62, 700);
  const nw = Math.min(ctx.measureText(D.name(id)).width, F.w * 0.74);
  const hx = Math.min(F.w / 2 + nw / 2 + th * 0.55, F.w - th * 0.45);
  FX.hanko(ctx, hx, y - th * 0.3, th * 0.5, String(level), win(lt, 0.9, 1.25), { rot: 0.12 });
  ctx.restore();
}

// ------------------------------------------------------------------ INTRO

const GLIMPSES = [
  { scene: 'garden', mood: 'day', season: 'spring', side: -1 },
  { scene: 'castle', mood: 'dusk', season: 'spring', side: 1 },
  { scene: 'gameroom', mood: 'night', season: 'summer', side: -1 },
  { scene: 'beach', mood: 'day', season: 'summer', side: 1 },
  { scene: 'livingroom', mood: 'dusk', season: 'autumn', side: -1 },
  { scene: 'lounge', mood: 'night', season: 'winter', side: 1 },
];
const G0 = 8.0, GL = 1.9;

function lanternPos(F, i) {
  const span = F.portrait ? 0.86 : 0.78;
  const x = F.w * (0.5 - span / 2 + span * (i / 8));
  const y = F.h * (F.portrait ? 0.2 : 0.2) + Math.sin(Math.PI * i / 8) * F.h * 0.1;
  return [x, y];
}

function filmIntro() {
  const dur = 27.2;
  const cues = [
    [0.15, 'gong'], [1.2, 'open'], [4.55, 'bossAttack'], [4.7, 'petal'], [5.2, 'erase'],
    ...GLIMPSES.map((g, i) => [G0 + i * GL + 0.05, i % 2 ? 'select' : 'open']),
    [19.45, 'bossAttack'], [19.9, 'bossHit'], [20.4, 'bossHit'], [20.9, 'bossHit'], [21.3, 'gong'],
    [23.1, 'star'], [24.3, 'solved'],
  ];
  const prep = [
    [0, ['garden', 'night', 'spring', 3]],
    ...GLIMPSES.map((g, i) => [G0 + i * GL - 0.5, [g.scene, g.mood, g.season, 11 + i]]),
  ];

  // shot 1: the nine lanterns on a stormy spring night
  function shot1(D, T) {
    const { ctx, F } = D, U = F.U;
    const st = D.stage('garden', 'night', 'spring', 3);
    const cam = { x: track([[0, 0.45], [8, 0.55]], T), y: track([[0, 0.35], [8, 0.5]], T), z: track([[0, 1.32], [8, 1.12]], T), shake: pulse(T, 4.6, 2.5) * 0.35 };
    D.bg(st, cam);
    // storm darkening after the gust
    const storm = smooth(win(T, 4.4, 5.6));
    FX.flash(ctx, F.w, F.h, 0.15 + storm * 0.3, '#060818');
    if (storm > 0) FX.rain(ctx, F.w, F.h, T, { n: 140 * D.pm, a: storm * 0.8, slant: 0.35 });
    // lightning
    const lf = pulse(T, 4.55, 5) + pulse(T, 6.3, 7) * 0.6;
    if (lf > 0.05) {
      FX.lightning(ctx, F.w * 0.78, -10, F.w * 0.7, F.h * 0.55, pulse(T, 4.55, 4), 5, U);
      FX.lightning(ctx, F.w * 0.2, -10, F.w * 0.28, F.h * 0.45, pulse(T, 6.3, 6), 9, U);
    }
    // rope + lanterns (screen space, light parallax)
    const gust = smooth(win(T, 4.5, 5)) * (1 - smooth(win(T, 6.5, 8)));
    const lit = 1 - smooth(win(T, 4.6, 5.3));
    const appear = (i) => easeOutBack(win(T, 0.6 + i * 0.22, 1.2 + i * 0.22));
    const s = Math.min(U * 0.11, F.w * 0.085);
    ctx.save();
    ctx.translate((0.5 - cam.x) * F.w * 0.15, 0);
    ctx.strokeStyle = '#1a1210'; ctx.lineWidth = Math.max(1, U * 0.004);
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const [x, y] = lanternPos(F, i);
      const yy = y - s * 1.0 + Math.sin(T * 6 + i) * gust * U * 0.01;
      if (i) ctx.lineTo(x, yy); else ctx.moveTo(x - F.w * 0.2, yy - F.h * 0.12), ctx.lineTo(x, yy);
    }
    const [lx, ly] = lanternPos(F, 8); ctx.lineTo(lx + F.w * 0.2, ly - s - F.h * 0.12);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const ap = appear(i);
      if (ap <= 0) continue;
      const [x, y] = lanternPos(F, i);
      const rot = Math.sin(T * 1.3 + i) * 0.05 + gust * Math.sin(T * 7 + i * 1.7) * 0.45;
      const yy = y + Math.sin(T * 6 + i) * gust * U * 0.01;
      ctx.save();
      ctx.translate(x, yy - s * 0.4); ctx.scale(ap, ap); ctx.translate(-x, -(yy - s * 0.4));
      FX.chochin(ctx, x, yy, s, { lit: lit * (0.85 + 0.15 * Math.sin(T * 9 + i * 3)), label: lit > 0.02 ? i + 1 : null, rot, cord: 0.65 });
      ctx.restore();
    }
    ctx.restore();
    // the Numbers fly away on the wind
    for (let i = 0; i < 9; i++) {
      const t0 = 4.7 + i * 0.12, p = win(T, t0, t0 + 2.4);
      if (p <= 0 || p >= 1) continue;
      const [x, y] = lanternPos(F, i);
      const ang = -0.6 + hash(i, 4) * 1.6, dist = Math.hypot(F.w, F.h) * 0.75;
      const e = easeIn(p);
      const px = x + Math.cos(ang) * dist * e + Math.sin(p * 9 + i) * U * 0.04, py = y + Math.sin(ang) * dist * e * 0.6 - Math.sin(p * Math.PI) * U * 0.15;
      ctx.save();
      for (let k = 6; k >= 0; k--) { // sparkle trail
        const q = Math.max(0, p - k * 0.025), ee = easeIn(q);
        const tx = x + Math.cos(ang) * dist * ee + Math.sin(q * 9 + i) * U * 0.04, ty = y + Math.sin(ang) * dist * ee * 0.6 - Math.sin(q * Math.PI) * U * 0.15;
        glow(ctx, tx, ty, U * 0.03 * (1 - k / 8), '#ffd866', 0.4 * (1 - k / 7));
      }
      ctx.font = FX.font(U * 0.07 * (1 + p * 0.5), 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.translate(px, py); ctx.rotate(p * (hash(i, 2) - 0.5) * 8);
      ctx.fillStyle = '#ffe7a0'; ctx.shadowColor = '#ffb030'; ctx.shadowBlur = U * 0.03;
      ctx.fillText(String(i + 1), 0, 0);
      ctx.restore();
    }
    FX.petals(ctx, F.w, F.h, T + gust * 3, { n: (20 + gust * 60) * D.pm, wind: 1 + gust * 8, speed: 1 + gust, seed: 7, q: D.q });
    D.front(st);
    // open: fade in from black
    FX.fade(ctx, F.w, F.h, 1 - smooth(win(T, 0, 1.4)));
  }

  function glimpse(D, T, i) {
    const g = GLIMPSES[i], lt = T - (G0 + i * GL);
    const { ctx, F } = D;
    const host = HOME[g.scene];
    const st = D.stage(g.scene, g.mood, g.season, 11 + i);
    const dir = i % 2 ? -1 : 1;
    const cam = { x: 0.5 + dir * lerp(-0.06, 0.06, lt / GL), y: 0.62, z: lerp(1.2, 1.1, easeOut(lt / GL)) };
    D.bg(st, cam);
    const x = F.portrait ? F.w * 0.5 : F.w / 2 + g.side * F.S * 0.9;
    D.world(cam, () => D.actor({ id: host, x, H: D.heightOf(host, 1.05), flip: g.side > 0, mood: [[-9, 'happy']], act: [[0.15, 'bow']], look: [-g.side * 0.3, 0.1] }, lt));
    seasonFx(D, g.season, g.mood, T, 1);
    D.front(st);
    hostCard(D, host, lt - 0.3, env(lt, 0, GL + 0.3, 0.2, 0.35), g.side);
    // season label
    const lp = env(lt, 0.1, GL + 0.2, 0.3, 0.3);
    if (lp > 0) {
      const U = F.U, bar = FX.barSize(F.w, F.h);
      ctx.save();
      ctx.globalAlpha = lp;
      ctx.font = FX.font(U * 0.032, 600); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const txt = `${D.L(TXT[g.season])}  ·  ${D.L(SCENES[g.scene] ? SCENES[g.scene].name : g.scene)}`;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = U * 0.006; ctx.lineJoin = 'round';
      ctx.strokeText(txt, F.w * 0.05, bar + U * 0.03); ctx.fillStyle = '#fff4dc'; ctx.fillText(txt, F.w * 0.05, bar + U * 0.03);
      ctx.restore();
    }
  }

  function bosses(D, T) {
    const { ctx, F } = D, lt = T - 19.4, U = F.U;
    const g = ctx.createLinearGradient(0, 0, 0, F.h);
    g.addColorStop(0, '#080204'); g.addColorStop(0.55, '#2a060c'); g.addColorStop(0.85, '#4a0a10'); g.addColorStop(1, '#100306');
    ctx.fillStyle = g; ctx.fillRect(0, 0, F.w, F.h);
    glow(ctx, F.w / 2, F.FY, Math.max(F.w, F.h) * 0.5, '#ff3020', 0.28);
    FX.lightRays(ctx, F.w / 2, F.h * 1.05, Math.max(F.w, F.h), 0.5, T, '#ff5030', 9, 8, 1.6, -Math.PI / 2);
    FX.embers(ctx, F.w, F.h, T, { n: 50 * D.pm, a: 0.9 });
    const order = ['oni', 'kappa', 'tengu', 'ryujin'];
    const xs = F.portrait ? [0.25, 0.75, 0.25, 0.75] : [0.17, 0.39, 0.61, 0.83];
    const ys = F.portrait ? [0.55, 0.55, 0.95, 0.95] : [0.92, 0.92, 0.92, 0.92];
    const k = F.portrait ? 0.5 : 0.62;
    const cam = { x: 0.5, y: 0.5, z: lerp(1.0, 1.08, lt / 2.4), shake: pulse(lt, 0.5, 5) * 0.4 + pulse(lt, 1.0, 5) * 0.4 + pulse(lt, 1.5, 5) * 0.4 + pulse(lt, 1.9, 4) * 0.7 };
    D.silhouette(() => {
      D.world(cam, () => {
        order.forEach((id, i) => {
          const t0 = 0.05 + i * 0.5, p = win(lt, t0, t0 + 0.3);
          if (p <= 0) return;
          D.actor({ id, x: F.w * xs[i], y: F.h * ys[i] - (1 - easeOut(p)) * U * 0.05, H: D.heightOf(id, k * (id === 'ryujin' ? 1.1 : 1)), flip: xs[i] > 0.5, mood: 'angry', alpha: p, act: [[t0, 'attack']] }, lt);
        });
      });
    }, '#0a0204', '#ff4a2a', 0.9);
    // glowing eyes of the silhouettes (from the art's head anchors)
    order.forEach((id, i) => {
      const t0 = 0.05 + i * 0.5, a = win(lt, t0 + 0.15, t0 + 0.4);
      const art = CHARACTERS[id];
      if (a <= 0 || !art) return;
      const H = D.heightOf(id, k * (id === 'ryujin' ? 1.1 : 1)), sc = H / art.height;
      const [hx, hy] = D.toScreen(cam, F.w * xs[i] + art.head.x * sc * (xs[i] > 0.5 ? -1 : 1), F.h * ys[i] + art.head.y * sc);
      glow(ctx, hx, hy, art.head.r * sc * 2.2, '#ff2a1a', 0.35 * a * (0.8 + 0.2 * Math.sin(T * 12 + i)));
    });
    D.flash(pulse(lt, 0.05, 7) * 0.7 + pulse(lt, 0.55, 7) * 0.6 + pulse(lt, 1.05, 7) * 0.6 + pulse(lt, 1.55, 6) * 0.8, '#ffe0d0');
  }

  function title(D, T) {
    const { ctx, F } = D, lt = T - 21.7, U = F.U;
    FX.washi(ctx, F.w, F.h, F.dpr);
    const z = lerp(1.08, 1.0, easeOut(lt / 5.5));
    ctx.save();
    ctx.translate(F.w / 2, F.h * 0.6); ctx.scale(z, z); ctx.translate(-F.w / 2, -F.h * 0.6);
    FX.inkFuji(ctx, F.w, F.h, T, easeInOut(win(lt, 0, 2.2)), { base: F.h * (F.portrait ? 0.72 : 0.8) });
    ctx.restore();
    FX.sakuraBranch(ctx, F.w, F.h, T, win(lt, 0.4, 2.2), 1, U * (F.portrait ? 1.1 : 1));
    if (!F.portrait) FX.sakuraBranch(ctx, F.w, F.h, T + 1, win(lt, 0.8, 2.6) * 0.8, -1, U * 0.8);
    FX.petals(ctx, F.w, F.h, T, { n: 40 * D.pm, a: win(lt, 0.5, 1.5), seed: 15, wind: 1.3, q: D.q });
    // the title: gold, revealed by the brush
    const ty = F.h * (F.portrait ? 0.24 : 0.2);
    const px = Math.min(U * 0.17, F.w * 0.13);
    const tp = easeInOut(win(lt, 1.3, 2.6));
    if (tp > 0) {
      const sh = 1 + 0.03 * pulse(lt, 2.6, 4);
      const bw = Math.min(F.w * 0.4, px * 3.2);
      FX.brushBand(ctx, F.w * 0.5 - bw, ty + px * 0.62, F.w * 0.5 + bw, ty + px * 0.5, px * 0.16, easeOut(win(lt, 2.0, 2.8)), '#b8222a', 21, { bend: 0.02, splat: false });
      FX.inkText(ctx, 'SuperSudoku', F.w / 2, ty, px, tp, { dpr: F.dpr, gold: true, outline: 0.1, outlineColor: '#2a1608', rough: 0.04, maxW: F.w * 0.88, scale: sh });
      // glints running over the letters
      const gl = win(lt, 2.7, 3.6);
      if (gl > 0 && gl < 1) {
        const gx = F.w * 0.5 + (gl - 0.5) * Math.min(F.w * 0.88, px * 6.5);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        FX.twinkle(ctx, gx, ty - px * 0.25, px * 0.22, Math.sin(gl * Math.PI), '#fff8d0');
        glow(ctx, gx, ty, px * 0.6, '#fff0b0', 0.4 * Math.sin(gl * Math.PI));
        ctx.restore();
      }
      for (let i = 0; i < 7; i++) {
        const a = Math.sin(T * (1.3 + i * 0.4) + i * 2);
        FX.twinkle(ctx, F.w * 0.5 + (hash(i, 8) - 0.5) * Math.min(F.w * 0.85, px * 6.5), ty + (hash(i, 3) - 0.5) * px * 1.2, px * 0.12, a * win(lt, 2.6, 3.2));
      }
    }
    const tg = win(lt, 2.9, 3.6);
    if (tg > 0) {
      const tpx = FX.fitPx(ctx, D.L(TXT.tagline), px * 0.36, F.w * 0.8, 400, FX.HAND);
      ctx.save(); ctx.globalAlpha = tg;
      ctx.font = FX.font(tpx, 400, FX.HAND); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#4a1a14'; ctx.fillText(D.L(TXT.tagline), F.w / 2, ty + px * 0.98 + (1 - tg) * px * 0.2);
      ctx.restore();
    }
    FX.hanko(ctx, F.w / 2 + Math.min(F.w * 0.42, px * 3.5), ty - px * 0.45, px * 0.42, 'SS', win(lt, 2.7, 3.0));
    FX.vignette(ctx, F.w, F.h, 0.35, '#3a2a1a');
  }

  function draw(D, T) {
    const { ctx, F } = D;
    if (T < G0 + 0.3) {
      const p = win(T, G0 - 0.25, G0 + 0.3);
      D.inkWipe(() => shot1(D, T), () => glimpse(D, T, 0), p, 3, 0.5, 0.45);
    } else if (T < G0 + 6 * GL) {
      const i = Math.min(5, Math.floor((T - G0) / GL)), tb = G0 + (i + 1) * GL;
      if (i < 5 && T > tb - 0.25) D.inkWipe(() => glimpse(D, T, i), () => glimpse(D, T, i + 1), win(T, tb - 0.25, tb + 0.3), 5 + i, i % 2 ? 0.3 : 0.7, 0.5);
      else if (i > 0 && T < G0 + i * GL + 0.3) D.inkWipe(() => glimpse(D, T, i - 1), () => glimpse(D, T, i), win(T, G0 + i * GL - 0.25, G0 + i * GL + 0.3), 4 + i, i % 2 ? 0.7 : 0.3, 0.5);
      else glimpse(D, T, i);
    } else if (T < 21.7) {
      bosses(D, T);
      FX.flash(ctx, F.w, F.h, 1 - win(T, 19.4, 19.7), '#000000');
    } else {
      title(D, T);
      FX.flash(ctx, F.w, F.h, 1 - smooth(win(T, 21.7, 22.4)), '#120406');
    }
    D.vig(0.45);
    D.bars(T < 21.7 ? win(T, 0, 1.2) : 1 - win(T, 21.7, 23));
    const subs = [[0.8, 4.3, TXT.i1], [4.5, 7.9, TXT.i2], [8.2, 12.0, TXT.i3], [12.2, 15.7, TXT.i4], [15.9, 19.3, TXT.i5], [19.5, 21.7, TXT.i6]];
    for (const [a, b, s] of subs) D.sub(s, env(T, a, b, 0.3, 0.3));
    FX.fade(ctx, F.w, F.h, win(T, dur - 0.7, dur));
  }
  return { dur, cues, prep, draw };
}

// ------------------------------------------------------------------ BOSS ENTRANCES

function filmBoss(key) {
  const B = BOSS[key], dur = key === 'boss40' ? 10.5 : 9.6;
  const seed = 40 + B.level;
  const tCard = key === 'boss40' ? 6.3 : 5.7;
  const cues = {
    boss10: [[0.2, 'gong'], [1.0, 'bossHit'], [1.7, 'bossHit'], [2.4, 'bossHit'], [3.55, 'bossAttack'], [4.95, 'gong'], [5.0, 'bossHit'], [5.7, 'star']],
    boss20: [[0.2, 'gong'], [1.2, 'bossHit'], [2.6, 'bossAttack'], [4.6, 'bossHit'], [4.65, 'gong'], [5.7, 'star']],
    boss30: [[0.2, 'gong'], [1.6, 'petal'], [2.9, 'bossAttack'], [4.9, 'gong'], [5.0, 'petal'], [5.7, 'star']],
    boss40: [[0.2, 'gong'], [2.2, 'bossHit'], [3.4, 'bossHit'], [4.0, 'bossAttack'], [5.15, 'gong'], [5.2, 'bossHit'], [6.3, 'star']],
  }[key];
  const prep = [[0, [B.scene, B.mood, B.season, seed]]];

  function draw(D, T) {
    const { ctx, F } = D, U = F.U;
    const st = D.stage(B.scene, B.mood, B.season, seed);
    const id = B.id, H = Math.min(D.heightOf(id, F.portrait ? 0.95 : 1.05), F.h * 0.64);
    const bx = F.portrait ? F.w * 0.5 : F.w * 0.62;
    let cam, actor = null, fxBack = null, fxFront = null;
    const talk = [[tCard + 0.6, 2.6]];
    if (key === 'boss10') {
      // Akaoni storms the castle at night: footsteps, a leap, a club slam
      const land = 3.55, slam = 4.95;
      const steps = [1.0, 1.7, 2.4];
      const stepShake = steps.reduce((s, t0) => s + pulse(T, t0, 7) * 0.5, 0);
      cam = {
        x: track([[0, 0.3], [3.0, 0.45], [4.6, bx / F.w], [5.2, bx / F.w], [9.6, 0.5]], T),
        y: track([[0, 0.3], [3.0, 0.55], [5.0, 0.62], [9.6, 0.6]], T),
        z: track([[0, 1.35], [3.0, 1.18], [4.7, 1.12], [5.0, 1.3, 'o5'], [5.8, 1.12], [9.6, 1.08]], T),
        shake: stepShake + pulse(T, land, 5) * 0.9 + pulse(T, slam, 3.5) * 1.6,
      };
      const jp = win(T, 3.0, land);
      const x = jp < 1 ? lerp(F.w * 1.15, bx, easeOut(jp)) : bx;
      const y = jp < 1 ? lerp(-F.h * 0.1, F.FY, easeIn(jp)) - Math.sin(jp * Math.PI) * F.h * 0.25 : F.FY;
      actor = T >= 3.0 && { id, x, y, H, flip: !F.portrait, mood: [[0, 'angry'], [tCard + 0.4, 'taunt']], act: [[3.0, 'enter'], [slam - 0.7, 'attack']], talk, look: [-0.4, 0.1] };
      fxBack = () => {
        FX.embers(ctx, F.w, F.h, T, { n: 40 * D.pm, a: 0.8 + pulse(T, slam, 2) });
        // falling dust from the roofs on each footstep
        for (const t0 of steps) FX.sparks(ctx, F.w * (0.3 + hash(t0, 1) * 0.4), F.h * 0.05, T, t0, U, { color: '#c9b79a', n: 18, dir: Math.PI / 2, spread: 0.8, speed: 0.15, g: 1.5, life: 1.2, seed: Math.round(t0 * 10) });
      };
      fxFront = () => {
        FX.dustPuff(ctx, ...D.toScreen(cam, bx, F.FY).slice(0, 2), T, land, U * 1.1);
        const [sx, sy] = D.toScreen(cam, bx - H * 0.35 * (F.portrait ? -1 : 1), F.FY);
        FX.cracks(ctx, sx, sy, win(T, slam, slam + 0.4), U, 7, 1 - win(T, 8.5, 9.4));
        FX.shockwave(ctx, sx, sy, T, slam, U, '#ffd8a0', { r: 0.9 });
        FX.shockwave(ctx, sx, sy, T, slam + 0.12, U, '#ff7040', { r: 0.6 });
        FX.sparks(ctx, sx, sy, T, slam, U, { color: '#ffb060', n: 40, speed: 0.9, spread: Math.PI * 0.9, life: 1.1 });
        FX.dustPuff(ctx, sx, sy, T, slam, U * 1.5, { n: 22, seed: 5 });
        D.flash(pulse(T, slam, 6) * 0.85, '#fff0e0');
        D.flash(pulse(T, land, 8) * 0.3, '#ffe0c0');
      };
    } else if (key === 'boss20') {
      // the Grand Kappa rises from the storm waves
      const rise = win(T, 2.6, 4.6);
      cam = {
        x: track([[0, 0.25], [2.4, 0.5], [5, bx / F.w], [9.6, 0.5]], T),
        y: track([[0, 0.7], [2.4, 0.7], [4.6, 0.55], [9.6, 0.6]], T),
        z: track([[0, 1.25], [2.6, 1.15], [4.6, 1.22], [9.6, 1.08]], T),
        shake: 0.15 + pulse(T, 1.2, 4) * 0.4 + rise * (1 - rise) * 1.6 + pulse(T, 4.6, 3) * 1.1,
      };
      const y = F.FY + (1 - easeOut(rise)) * H * 1.05;
      actor = T >= 2.5 && { id, x: bx, y, H, flip: !F.portrait, mood: [[0, 'angry'], [tCard + 0.4, 'taunt']], act: [[2.6, 'enter'], [4.3, 'attack']], talk, look: [-0.3, 0] };
      fxBack = () => {
        const lf = [1.2, 4.6, 4.85, 7.5];
        lf.forEach((t0, i) => FX.lightning(ctx, F.w * (0.15 + hash(i, 6) * 0.7), -10, F.w * (0.2 + hash(i, 7) * 0.6), F.h * (0.4 + hash(i, 2) * 0.2), pulse(T, t0, 5), 31 + i, U));
      };
      fxFront = () => {
        const [sx] = D.toScreen(cam, bx, F.FY);
        const base = F.h * (0.86 - 0.05 * rise) + Math.sin(T * 0.8) * U * 0.01;
        // the water bulge where he rises
        if (rise > 0 && rise < 1) glow(ctx, sx, base, U * 0.4, '#9fe0ff', 0.25 * Math.sin(rise * Math.PI));
        FX.stormWaves(ctx, F.w, F.h, T, base, U, { amp: 1 + rise * 0.6 + pulse(T, 4.6, 2) });
        FX.spray(ctx, sx, base, T, 2.7, U, { n: 40, speed: 1.1 });
        FX.spray(ctx, sx, base, T, 3.6, U, { n: 30, speed: 0.9, seed: 57 });
        FX.spray(ctx, sx - U * 0.2, base, T, 4.6, U, { n: 30, speed: 1.0, seed: 59 });
        FX.spray(ctx, sx + U * 0.2, base, T, 4.7, U, { n: 30, speed: 1.0, seed: 61 });
        FX.rain(ctx, F.w, F.h, T, { n: 170 * D.pm, a: 0.85, slant: 0.4 });
        D.flash(pulse(T, 1.2, 9) * 0.5 + pulse(T, 4.6, 7) * 0.75 + pulse(T, 4.85, 9) * 0.5 + pulse(T, 7.5, 9) * 0.35, '#e8f0ff');
      };
    } else if (key === 'boss30') {
      // the Tengu Master descends at dusk on great wings, gusts of maple leaves
      const land = 4.9;
      cam = {
        x: track([[0, 0.3], [2.6, 0.55], [4.9, bx / F.w], [9.6, 0.5]], T),
        y: track([[0, 0.55], [2.8, 0.25], [4.9, 0.6], [9.6, 0.6]], T),
        z: track([[0, 1.22], [2.8, 1.2], [4.9, 1.16], [5.1, 1.24, 'o5'], [9.6, 1.08]], T),
        shake: pulse(T, land, 4) * 0.8,
      };
      const dp = win(T, 2.8, land);
      const y = lerp(-F.h * 0.15, F.FY, easeOut(dp)) + Math.sin(T * 6) * U * 0.02 * (1 - dp);
      actor = T >= 2.8 && { id, x: bx + Math.sin(T * 1.8) * U * 0.04 * (1 - dp), y, H, flip: !F.portrait, mood: [[0, 'angry'], [tCard + 0.4, 'taunt']], act: [[2.8, 'enter'], [land, 'attack']], talk, look: [-0.3, 0.2] };
      const gusts = [1.6, 3.3, 4.0, land];
      fxBack = () => {
        FX.lightRays(ctx, F.w * 0.85, F.h * 0.35, Math.max(F.w, F.h) * 1.2, 0.9, T, '#ffb070', 11, 3, 1.3, Math.PI * 0.85);
        // wing shadow sweeping over the garden
        const sp = win(T, 1.6, 2.6);
        if (sp > 0 && sp < 1) {
          const sx = lerp(F.w * 1.3, -F.w * 0.3, sp);
          ctx.save(); ctx.globalAlpha = 0.35 * Math.sin(sp * Math.PI); ctx.fillStyle = '#1a0a10';
          FX.ellipse(ctx, sx, F.h * 0.8, U * 0.6, U * 0.08); ctx.fill(); ctx.restore();
        }
      };
      fxFront = () => {
        const g = gusts.reduce((s, t0) => s + pulse(T, t0, 2.5), 0);
        FX.leaves(ctx, F.w, F.h, T, { n: (30 + g * 30) * D.pm, gust: g * 0.35 + T * 0.05, wind: 1.2 + g * 3, seed: 19 });
        // wind streaks
        ctx.save(); ctx.strokeStyle = `rgba(255,240,220,${0.25 * Math.min(1, g)})`; ctx.lineWidth = U * 0.003; ctx.lineCap = 'round';
        for (let i = 0; i < 9; i++) {
          const yy = F.h * (0.15 + hash(i, 4) * 0.7), xx = ((T * 1.8 + hash(i, 5)) % 1.4 - 0.2) * F.w;
          ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + U * 0.15, yy - U * 0.03, xx + U * 0.32, yy + U * 0.01); ctx.stroke();
        }
        ctx.restore();
        // black feathers drifting down
        for (let i = 0; i < 10; i++) {
          const t0 = 3.0 + i * 0.25, p = (T - t0) / 4;
          if (p < 0 || p > 1) continue;
          const fx = F.w * (0.3 + hash(i, 9) * 0.5) + Math.sin(T * 2 + i) * U * 0.06, fy = lerp(F.h * 0.1, F.h * 1.05, p);
          ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.sin(T * 3 + i) * 0.8);
          ctx.fillStyle = '#1b1418'; FX.ellipse(ctx, 0, 0, U * 0.008, U * 0.03); ctx.fill();
          ctx.strokeStyle = '#4a3a40'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -U * 0.03); ctx.lineTo(0, U * 0.035); ctx.stroke();
          ctx.restore();
        }
        const [sx, sy] = D.toScreen(cam, bx, F.FY);
        FX.dustPuff(ctx, sx, sy, T, land, U * 1.2, { color: '#d8a070' });
        FX.shockwave(ctx, sx, sy, T, land, U, '#ffe0b0', { r: 0.8 });
        D.flash(pulse(T, land, 7) * 0.35, '#fff0d8');
      };
    } else {
      // Ryujin coils through a cosmic sky full of golden numerals
      const appear = 5.1;
      cam = {
        x: track([[0, 0.4], [4.5, 0.6], [5.2, 0.5], [10.5, 0.5]], T),
        y: track([[0, 0.3], [4.5, 0.35], [5.2, 0.55], [10.5, 0.58]], T),
        z: track([[0, 1.3], [4.8, 1.2], [5.3, 1.32, 'o5'], [10.5, 1.1]], T),
        shake: 0.1 + pulse(T, 2.2, 4) * 0.4 + pulse(T, 3.4, 4) * 0.4 + pulse(T, appear, 3) * 1.4,
      };
      const xR = F.w * 0.5;
      const ep = win(T, appear - 0.2, appear + 0.6);
      actor = T >= appear - 0.2 && { id, x: xR, y: F.FY, H: H * lerp(0.6, 1, easeOutBack(ep)), alpha: ep, mood: [[0, 'angry'], [tCard + 0.4, 'taunt']], act: [[appear - 0.2, 'enter'], [appear + 0.9, 'attack']], talk, look: [0, 0.1] };
      fxBack = () => {
        FX.nebula(ctx, F.w, F.h, T, 0.9);
        FX.starSky(ctx, F.w, F.h, T, { n: 140 * D.pm, a: 0.8 });
        FX.goldNumerals(ctx, F.w, F.h, T, { n: Math.round(24 * D.pm) + 6, cx: F.w / 2, cy: F.h * 0.42, rx: F.w * 0.48, ry: F.h * 0.32, spin: 0.25 + pulse(T, appear, 1) * 2, a: 0.9 });
        // the dragon's body sweeping through the sky (before he takes form)
        const bodyA = 1 - win(T, appear - 0.3, appear + 0.3);
        if (bodyA > 0) {
          ctx.save(); ctx.globalAlpha = bodyA;
          const k = 1 + T * 0.19; // head already beyond the top-left edge; the body streams after it
          const C = (v) => {
            const vv = clamp(v, -0.2, 1.0), ex = v - vv;
            return [F.w * (1.15 - 1.3 * vv) - ex * F.w * 1.5,
              F.h * (0.5 + 0.26 * Math.sin(vv * TAU + 0.6) - 0.3 * (vv - 0.5)) - ex * F.h * 0.4];
          };
          const path = (u) => C(k - u * 0.95);
          glowPath(ctx, path, U, T);
          FX.dragonBody(ctx, path, (u) => U * 0.06 * (1 - u * 0.7), T, { c1: '#1f7a6a', c2: '#ffd166', q: D.q, n: D.q === 0 ? 40 : 80 });
          ctx.restore();
        }
        [2.2, 3.4, appear, appear + 1.1].forEach((t0, i) => FX.lightning(ctx, F.w * (0.2 + hash(i, 3) * 0.6), -10, F.w * (0.25 + hash(i, 4) * 0.5), F.h * (0.5 + hash(i, 5) * 0.3), pulse(T, t0, 5), 70 + i, U));
        // pearl glow where he forms
        glow(ctx, F.w * 0.5, F.h * 0.45, U * 0.5, '#9ff0ff', 0.4 * env(T, appear - 0.6, appear + 0.6, 0.5, 0.5));
      };
      fxFront = () => {
        const [sx, sy] = D.toScreen(cam, xR, F.FY);
        FX.shockwave(ctx, sx, sy, T, appear, U, '#bff4ff', { r: 1.1 });
        FX.sparks(ctx, sx, sy - H * 0.5, T, appear, U, { color: '#ffe08a', n: 50, speed: 1.0, life: 1.3 });
        FX.snow(ctx, F.w, F.h, T, { n: 40 * D.pm, a: 0.5 });
        D.flash(pulse(T, 2.2, 9) * 0.35 + pulse(T, 3.4, 9) * 0.35 + pulse(T, appear, 4) * 0.9, '#f0f8ff');
      };
    }
    D.bg(st, cam);
    if (key === 'boss10' || key === 'boss20') FX.fade(ctx, F.w, F.h, 0.15, '#05030a');
    fxBack && fxBack();
    if (actor) D.world(cam, () => D.actor(actor, T));
    D.front(st);
    fxFront && fxFront();
    // dramatic red/violet grading towards the card
    const grade = win(T, tCard - 0.4, tCard + 0.4);
    if (grade > 0) { ctx.save(); ctx.globalAlpha = 0.25 * grade; ctx.fillStyle = key === 'boss40' ? '#2a0a40' : '#3a0608'; ctx.fillRect(0, 0, F.w, F.h); ctx.restore(); }
    D.vig(0.55 + 0.2 * grade);
    D.bars(win(T, 0, 0.9));
    bossCard(D, id, B.level, T - tCard, 1 - win(T, dur - 0.7, dur - 0.2));
    D.sub(B.line, env(T, tCard + 0.6, dur - 0.4, 0.3, 0.3));
    FX.fade(ctx, F.w, F.h, Math.max(1 - smooth(win(T, 0, 0.8)), win(T, dur - 0.45, dur)));
  }
  return { dur, cues, prep, draw };
}

/** Soft cosmic aura along a path (behind the dragon). */
function glowPath(ctx, path, U, T) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i <= 12; i++) { const [x, y] = path(i / 12); glow(ctx, x, y, U * 0.16, '#4ad6c0', 0.12 + 0.05 * Math.sin(T * 3 + i)); }
  ctx.restore();
}

// ------------------------------------------------------------------ LEVEL CLEAR (40 variations)

const PALETTES = [
  ['#ff5a5f', '#ffd166', '#fff3c4'], ['#7bdff2', '#b2f7ef', '#f7d6e0'], ['#f72585', '#ffd6ff', '#b5179e'], ['#ffbe0b', '#fb5607', '#ffe8a3'],
  ['#80ed99', '#e9ff70', '#57cc99'], ['#a0c4ff', '#fffffc', '#bdb2ff'], ['#ff8fab', '#ffe5ec', '#ffc2d1'], ['#e9c46a', '#e76f51', '#f4a261'],
];

/**
 * Celebration effect families. Each draws over the whole frame at clear time t
 * (seconds since the film started). layer 'back' draws behind the host, 'front' in front.
 * o: { pal, side (-1 host left / 1 host right), seed, ox (prop x on the free side), D, cam }
 */
const FAMILIES = {
  fireworks: { layer: 'back', draw(D, t, o) {
    const { F } = D, U = F.U, kinds = ['peony', 'chrys', 'willow', 'ring', 'heart', 'peony', 'chrys'];
    const bursts = [];
    for (let i = 0; i < 7; i++) {
      bursts.push({
        t0: 0.55 + i * 0.42 + hash(i, o.seed) * 0.15,
        x: F.w * (0.12 + 0.76 * hash(i + 1, o.seed + 3)), y: F.h * (0.12 + 0.28 * hash(i + 2, o.seed + 5)),
        r: U * (0.16 + 0.12 * hash(i, o.seed + 7)), c1: o.pal[i % 3], c2: o.pal[(i + 1) % 3], kind: kinds[(i + o.seed) % kinds.length], n: 54,
      });
    }
    FX.fireworks(D.ctx, F.w, F.h, t, bursts, U, D.q);
  } },
  lanterns: { layer: 'back', draw(D, t, o) {
    const { F } = D;
    FX.lanternsRise(D.ctx, F.w, F.h, t, { n: 30 * D.pm + 6, t0: 0, spawn: 2.2, speed: 2.2, seed: 37 + o.seed, colors: [o.pal[1], '#ffb347', '#ffc76b', o.pal[0]].map((c) => mix(c, '#ffb347', 0.5)) });
  } },
  koi: { layer: 'front', draw(D, t, o) {
    const { ctx, F } = D, U = F.U, pats = ['kohaku', 'ogon', 'showa', 'asagi'];
    for (let i = 0; i < 4; i++) {
      const t0 = 0.4 + i * 0.55, p = (t - t0) / 1.5;
      const L = U * (0.16 + hash(i, o.seed) * 0.06);
      const x0 = F.w * (o.side > 0 ? 0.08 + i * 0.12 : 0.92 - i * 0.12), dx = -o.side * F.w * (0.25 + hash(i, 3) * 0.15);
      if (p > 0 && p < 1) {
        const x = x0 + dx * p, y = F.h + L * 0.3 - Math.sin(p * Math.PI) * F.h * (0.55 + hash(i, o.seed + 1) * 0.15);
        const vx = dx, vy = -Math.cos(p * Math.PI) * Math.PI * F.h * 0.6;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(vy, vx)); ctx.scale(1, vx < 0 ? -1 : 1);
        FX.koi(ctx, L, t + i, pats[(i + o.seed) % 4]);
        ctx.restore();
        FX.sparks(ctx, x, y, t, t0 + 0.75, U, { color: '#fff3c0', n: 10, speed: 0.25, life: 0.6, seed: 90 + i });
      }
      FX.spray(ctx, x0, F.h, t, t0, U, { n: 24, speed: 0.7, seed: 50 + i });
      FX.spray(ctx, x0 + dx, F.h, t, t0 + 1.5, U, { n: 24, speed: 0.6, seed: 60 + i });
    }
  } },
  cranes: { layer: 'back', draw(D, t, o) {
    const { ctx, F } = D, U = F.U, dir = -o.side;
    const lead = (t - 0.1) / 4.2;
    for (let i = 0; i < 9; i++) {
      const row = Math.ceil(i / 2), sideK = i % 2 ? 1 : -1;
      const px = lerp(dir > 0 ? -0.2 : 1.2, dir > 0 ? 1.25 : -0.25, lead) * F.w - dir * row * U * 0.09;
      const py = F.h * (0.22 + 0.05 * Math.sin(t * 0.8)) + sideK * row * U * 0.055 + Math.sin(t * 2 + i) * U * 0.01;
      FX.crane(ctx, px, py, U * (0.13 - row * 0.008), t * 5 + i * 0.7, dir);
    }
    for (let i = 0; i < 6; i++) FX.twinkle(ctx, F.w * hash(i, o.seed), F.h * (0.1 + hash(i, 4) * 0.3), U * 0.012, Math.sin(t * 3 + i) * 0.8);
  } },
  sakura: { layer: 'front', draw(D, t, o) {
    const { ctx, F } = D;
    const gust = 1 + 2 * Math.sin(clamp(t / 4.5) * Math.PI);
    FX.petals(ctx, F.w, F.h, t * 1.4, { n: 110 * D.pm, wind: -o.side * gust * 1.5, speed: 1.3, seed: 81 + o.seed, size: 1.2, q: D.q, colors: [mix('#ffc4d4', o.pal[0], 0.15), '#ffd8e3', '#ffb7cb', '#fff0f4'] });
    FX.sakuraBranch(ctx, F.w, F.h, t, win(t, 0.1, 1.2), o.side, F.U * 0.9);
  } },
  daruma: { layer: 'front', draw(D, t, o) {
    const { ctx, F } = D, U = F.U, s = U * 0.24;
    const [x, y] = D.toScreen(o.cam, o.ox, F.FY);
    const pop = easeOutBack(win(t, 0.2, 0.7));
    if (pop <= 0) return;
    const wob = Math.sin((t - 1.6) * 9) * 0.25 * pulse(t, 1.6, 1.5) + (1 - pop) * 0.3;
    ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop); ctx.translate(-x, -y);
    FX.contactShadowLike(ctx, x, y, s * 0.4);
    FX.daruma(ctx, x, y, s, win(t, 1.0, 1.55), wob, o.seed % 3 === 0 ? '#c8202a' : o.seed % 3 === 1 ? '#e8b030' : '#c8202a');
    ctx.restore();
    // the brush that paints the eye
    const bp = win(t, 0.8, 1.8);
    if (bp > 0 && bp < 1) {
      const ex = x + s * 0.1, ey = y - s * 0.62;
      const a = -Math.PI / 2 + TAU * win(t, 1.0, 1.55);
      const bx = ex + Math.cos(a) * s * 0.03, by = ey + Math.sin(a) * s * 0.03;
      ctx.save(); ctx.globalAlpha = Math.sin(bp * Math.PI);
      ctx.translate(bx, by); ctx.rotate(-0.6);
      ctx.fillStyle = '#7a4a22'; ctx.fillRect(-s * 0.015, -s * 0.55, s * 0.03, s * 0.45);
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.moveTo(-s * 0.025, -s * 0.1); ctx.quadraticCurveTo(0, s * 0.05, s * 0.025, -s * 0.1); ctx.fill();
      ctx.restore();
    }
    FX.sparks(ctx, x, y - s * 0.6, t, 1.6, U, { color: '#ffd866', n: 30, speed: 0.6 });
    FX.confetti(ctx, F.w, F.h, t, 1.6, { x, y: y - s, n: 40 * D.pm, colors: [o.pal[0], o.pal[1], '#ffd866', '#c8202a'], seed: 72 });
  } },
  maneki: { layer: 'front', draw(D, t, o) {
    const { ctx, F } = D, U = F.U, s = U * 0.28;
    const [x, y] = D.toScreen(o.cam, o.ox, F.FY);
    const pop = easeOutBack(win(t, 0.15, 0.65));
    if (pop <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop); ctx.translate(-x, -y);
    FX.contactShadowLike(ctx, x, y, s * 0.35);
    FX.manekiNeko(ctx, x, y, s, t * 7);
    ctx.restore();
    for (let i = 0; i < 26 * D.pm; i++) {
      const t0 = 0.8 + hash(i, o.seed) * 2.4, p = (t - t0) / 1.6;
      if (p < 0 || p > 1) continue;
      const cx = F.w * hash(i, 5), cy = lerp(-U * 0.05, F.h * 1.05, easeIn(p));
      FX.koban(ctx, cx, cy, U * 0.022, t * 6 + i);
      if (hash(i, 2) > 0.6) FX.twinkle(ctx, cx + U * 0.02, cy - U * 0.02, U * 0.012, 1 - p);
    }
  } },
  origami: { layer: 'front', draw(D, t, o) {
    const { ctx, F } = D, U = F.U;
    const cols = [o.pal[0], o.pal[1], o.pal[2], '#e63946', '#2a9d8f', '#f4a261'];
    for (let i = 0; i < 14 * D.pm + 4; i++) {
      const t0 = hash(i, o.seed) * 1.2, p = (t - t0) / 3.4;
      if (p < 0 || p > 1) continue;
      const from = i % 2 ? -0.15 : 1.15;
      const x = lerp(from, 1 - from + (hash(i, 3) - 0.5) * 0.4, easeInOut(p)) * F.w;
      const y = F.h * (0.15 + hash(i, 4) * 0.55) + Math.sin(p * TAU + i) * U * 0.06;
      FX.origamiCrane(ctx, x, y, U * (0.05 + hash(i, 6) * 0.05), Math.sin(t * 2 + i) * 0.2, cols[i % cols.length], Math.sin(t * 8 + i));
    }
  } },
  taiko: { layer: 'front', draw(D, t, o) {
    const { ctx, F } = D, U = F.U, s = U * 0.27;
    const [x, y] = D.toScreen(o.cam, o.ox, F.FY);
    const hits = [0.5, 0.85, 1.2, 1.4, 1.6, 2.3, 3.0];
    const pop = easeOutBack(win(t, 0.05, 0.45));
    if (pop <= 0) return;
    const hit = hits.reduce((m, t0) => Math.max(m, pulse(t, t0, 10)), 0);
    D.shakeAmt += hit * 0.25;
    ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop); ctx.translate(-x, -y);
    FX.contactShadowLike(ctx, x, y, s * 0.45);
    FX.taiko(ctx, x, y, s, hit, t * 0.8);
    ctx.restore();
    for (const t0 of hits) {
      const dt = t - t0;
      if (dt < 0 || dt > 0.8) continue;
      ctx.save(); ctx.globalAlpha = 1 - dt / 0.8;
      ctx.strokeStyle = o.pal[0]; ctx.lineWidth = U * 0.01 * (1 - dt / 0.8);
      FX.ellipse(ctx, x - s * 0.08, y - s * 0.55, s * 0.36 + easeOut(dt / 0.8) * U * 0.25, (s * 0.36 + easeOut(dt / 0.8) * U * 0.25) * 0.85); ctx.stroke();
      ctx.restore();
      FX.sparks(ctx, x - s * 0.08, y - s * 0.95, t, t0, U, { color: o.pal[1], n: 14, speed: 0.45, life: 0.6, spread: Math.PI * 0.8, seed: Math.round(t0 * 10) });
    }
  } },
  kusudama: { layer: 'front', draw(D, t, o) {
    const { ctx, F } = D, U = F.U;
    const x = F.w * (0.5 - o.side * (F.portrait ? 0.34 : 0.3)), bar = FX.barSize(F.w, F.h), y = bar + U * 0.16, r = U * 0.09;
    const open = win(t, 0.9, 1.4);
    // cord
    ctx.strokeStyle = '#c8202a'; ctx.lineWidth = U * 0.005;
    ctx.beginPath(); ctx.moveTo(x, -5); ctx.lineTo(x, y - r); ctx.stroke();
    // streamers out of the ball
    if (open > 0) {
      for (let i = 0; i < 9; i++) {
        const len = F.h * (0.32 + 0.12 * hash(i, 4)) * easeOut(win(t, 0.95 + i * 0.03, 1.8 + i * 0.05));
        const c = [o.pal[0], o.pal[1], '#ffffff', '#c8202a', '#ffd866'][i % 5];
        ctx.strokeStyle = c; ctx.lineWidth = U * 0.012;
        ctx.beginPath();
        const sx = x + (i - 4) * r * 0.2;
        ctx.moveTo(sx, y);
        for (let k = 1; k <= 12; k++) ctx.lineTo(sx + Math.sin(t * 5 + k * 0.9 + i) * U * 0.02 * (k / 12) * 2 + (i - 4) * k * U * 0.006, y + len * (k / 12));
        ctx.stroke();
      }
    }
    // the two halves swinging open
    for (const sgn of [-1, 1]) {
      ctx.save();
      ctx.translate(x + sgn * r * 0.05, y - r * 0.2); ctx.rotate(sgn * easeOutBack(open) * 1.1);
      ctx.beginPath(); ctx.arc(-sgn * 0, r * 0.2, r, sgn > 0 ? -Math.PI / 2 : Math.PI / 2, sgn > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.closePath();
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.1, r * 0.1, 0, r * 0.2, r);
      g.addColorStop(0, '#ffd866'); g.addColorStop(1, '#c08a10');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#8a5a0a'; ctx.lineWidth = U * 0.003; ctx.stroke();
      ctx.restore();
    }
    FX.confetti(ctx, F.w, F.h, t, 1.0, { x, y, n: 90 * D.pm, burst: 1.4, up: 0.5, colors: [o.pal[0], o.pal[1], o.pal[2], '#ffffff', '#c8202a', '#ffd866'], seed: 74 + o.seed });
  } },
  koinobori: { layer: 'back', draw(D, t, o) {
    const { ctx, F } = D, U = F.U;
    const px = F.w * (0.5 - o.side * (F.portrait ? 0.4 : 0.44)), top = F.h * (F.portrait ? 0.4 : 0.36);
    const rise = easeOut(win(t, 0, 0.8));
    ctx.save(); ctx.translate(0, (1 - rise) * F.h * 0.6);
    ctx.fillStyle = '#5a3a20'; ctx.fillRect(px - U * 0.006, top, U * 0.012, F.h);
    ctx.fillStyle = '#ffd866'; circle(ctx, px, top, U * 0.015); ctx.fill();
    const cols = ['#1d1d2a', '#c8202a', '#2a6ad8', o.pal[0]];
    const dir = o.side; // streamers fly away from the host
    ctx.save(); ctx.translate(px, 0); ctx.scale(dir, 1); ctx.translate(-px, 0);
    cols.forEach((c, i) => FX.koinobori(ctx, px, top + U * (0.07 + i * 0.12), U * (0.42 - i * 0.06), t + i * 0.4, c, i));
    ctx.restore();
    ctx.restore();
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = U * 0.003; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const yy = F.h * (0.15 + hash(i, 2) * 0.45), xx = (((t * 1.5 + hash(i, 6)) % 1.3) - 0.15) * F.w;
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + U * 0.2, yy - U * 0.01); ctx.stroke();
    }
    ctx.restore();
  } },
  fans: { layer: 'front', draw(D, t, o) {
    const { ctx, F } = D, U = F.U, n = 5;
    const [cx, fy] = D.toScreen(o.cam, o.ox, F.FY);
    const cy = fy - U * 0.12, R = U * 0.26;
    for (let i = 0; i < n; i++) {
      const p = easeOutBack(win(t, 0.5 + i * 0.1, 1.1 + i * 0.1));
      if (p <= 0) continue;
      const a = -Math.PI * (0.85 - 0.7 * (i / (n - 1)));
      const x = lerp(cx, cx + Math.cos(a) * R, p), y = lerp(F.h * 1.1, cy + Math.sin(a) * R, p);
      const c1 = i % 2 ? o.pal[0] : '#c8202a';
      FX.sensu(ctx, x, y, U * 0.1, (a + Math.PI / 2) + Math.sin(t * 3 + i) * 0.12 + (1 - p) * 4, win(t, 0.9 + i * 0.1, 1.5 + i * 0.1), c1, i % 2 ? '#fff6e8' : mix(o.pal[2], '#fff6e8', 0.5));
    }
    FX.sparks(ctx, cx, cy, t, 1.5, U, { color: o.pal[1], n: 24, speed: 0.5 });
  } },
  hotaru: { layer: 'back', draw(D, t, o) {
    const { ctx, F } = D, U = F.U;
    FX.fireflies(ctx, F.w, F.h, t, { n: 50 * D.pm + 10, color: mix('#d8ff7a', o.pal[1], 0.3), y0: F.h * 0.15, hspan: F.h * 0.75, seed: 23 + o.seed });
    // a swirl of fireflies circling the host
    const [hx, hy] = D.toScreen(o.cam, o.hx, F.FY - o.hh * 0.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const a = t * 1.6 + i / 16 * TAU, r = o.hh * (0.55 + 0.1 * Math.sin(t * 2 + i));
      const x = hx + Math.cos(a) * r * 0.7, y = hy + Math.sin(a) * r * 0.35 - (t - 1) * U * 0.02;
      glow(ctx, x, y, U * 0.03, '#e8ff9a', 0.5 * win(t, 0.3, 1) * (0.6 + 0.4 * Math.sin(t * 8 + i)));
    }
    ctx.restore();
  } },
  momiji: { layer: 'front', draw(D, t, o) {
    const { ctx, F } = D, U = F.U;
    const [hx, hy] = D.toScreen(o.cam, o.hx, F.FY - o.hh * 0.45);
    const cols = ['#d9381e', '#ef6c1a', '#f2a024', '#b5261b', '#e8532a'];
    for (let i = 0; i < 36 * D.pm + 6; i++) {
      const r0 = hash(i, o.seed), a = t * (2 + r0) + i * 0.7;
      const rad = U * (0.08 + r0 * 0.4) * (0.4 + easeOut(win(t, 0, 1.5)));
      const x = hx + Math.cos(a) * rad, y = hy + Math.sin(a) * rad * 0.45 - (t - 1.5) * U * 0.06 * r0;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a * 2); ctx.scale(Math.abs(Math.cos(a * 1.5)) + 0.2, 1);
      ctx.globalAlpha = win(t, 0, 0.5);
      FX.mapleLeafFill(ctx, U * (0.012 + r0 * 0.012), cols[i % cols.length]);
      ctx.restore();
    }
  } },
  stars: { layer: 'back', draw(D, t, o) {
    const { ctx, F } = D, U = F.U;
    FX.starSky(ctx, F.w, F.h * 0.6, t, { n: 60 * D.pm, a: 0.5 * win(t, 0, 1), seed: 41 + o.seed });
    for (let i = 0; i < 8; i++) {
      const t0 = 0.3 + i * 0.45, p = (t - t0) / 0.9;
      const x = F.w * (0.1 + hash(i, o.seed + 2) * 0.8), y = F.h * (0.05 + hash(i, 3) * 0.2);
      FX.shootingStar(ctx, x, y, Math.PI * (o.side > 0 ? 0.8 : 0.2) + (hash(i, 7) - 0.5) * 0.3, U * 0.6, p, U);
      if (p > 0.6 && p < 1.6) FX.twinkle(ctx, x + Math.cos(Math.PI * (o.side > 0 ? 0.8 : 0.2)) * U * 0.6, y + Math.sin(Math.PI * 0.2) * U * 0.6, U * 0.02, 1 - Math.abs(p - 1) * 1.6, o.pal[2]);
    }
    FX.goldNumerals(ctx, F.w, F.h * 0.7, t, { n: 9, a: 0.6 * win(t, 0.5, 1.5), seed: 44 + o.seed, size: 0.8 });
  } },
};
const FAMILY_IDS = Object.keys(FAMILIES);

/** The celebration recipe of a level (deterministic). */
export function clearRecipe(n) {
  n = clamp(Math.round(n || 1), 1, 40);
  const F = FAMILY_IDS.length;
  let primary = (n * 7) % F;
  let secondary = (primary + 4 + Math.floor((n - 1) / F) * 3) % F;
  if (n === 10) { primary = FAMILY_IDS.indexOf('fireworks'); secondary = FAMILY_IDS.indexOf('stars'); } // fireworks over the castle
  if (n === 40) { primary = FAMILY_IDS.indexOf('lanterns'); secondary = FAMILY_IDS.indexOf('fireworks'); }
  if (secondary === primary) secondary = (secondary + 1) % F;
  // only one floor prop at a time
  const props = ['daruma', 'maneki', 'taiko'];
  if (props.includes(FAMILY_IDS[primary]) && props.includes(FAMILY_IDS[secondary])) secondary = (secondary + 2) % F;
  if (n % 10 === 0) { // the defeated boss stands on the free side: no floor props there
    while (props.includes(FAMILY_IDS[primary])) primary = (primary + 1) % F;
    while (props.includes(FAMILY_IDS[secondary]) || secondary === primary) secondary = (secondary + 1) % F;
  }
  return { n, primary: FAMILY_IDS[primary], secondary: FAMILY_IDS[secondary], pal: PALETTES[(n * 3) % PALETTES.length], side: n % 2 ? -1 : 1, seed: n };
}

function filmClear(level) {
  const L = LEVELS[clamp(Math.round(level || 1), 1, 40) - 1];
  const R = clearRecipe(L.n);
  const dur = 4.8;
  const bossLvl = L.boss;
  const host = bossLvl ? HOME[L.scene] : L.host;
  const mood = bossLvl ? ({ storm: 'dusk', cosmic: 'night' }[L.mood] || L.mood) : L.mood;
  const cues = [[0.05, 'levelWin'], [0.65, 'star'], [1.0, 'unit']];
  if (R.primary === 'fireworks' || R.secondary === 'fireworks') cues.push([0.6, 'gong']);
  const prep = [[0, [L.scene, mood, L.season, L.seed]]];
  function draw(D, T) {
    const { ctx, F } = D, U = F.U;
    const st = D.stage(L.scene, mood, L.season, L.seed);
    const side = R.side;
    const cam = { x: 0.5 + side * 0.04 * (1 - T / dur), y: track([[0, 0.55], [dur, 0.6]], T), z: track([[0, 1.04], [0.6, 1.12, 'o5'], [dur, 1.16]], T) };
    const hx = F.portrait ? F.w * (0.5 + side * 0.18) : F.w / 2 + side * F.S;
    const hh = D.heightOf(host, F.portrait ? 0.78 : 0.88);
    const ox = F.portrait ? F.w * (0.5 - side * 0.26) : F.w / 2 - side * F.S * 0.95;
    const o = { pal: R.pal, side, seed: R.seed, ox, hx, hh, cam };
    const fams = [FAMILIES[R.primary], FAMILIES[R.secondary]];
    D.bg(st, cam);
    // night/dusk skies get a darker grade so lights pop
    if (mood !== 'day') FX.fade(ctx, F.w, F.h, 0.12);
    for (const f of fams) if (f.layer === 'back') { try { f.draw(D, T, o); } catch (e) { console.error(e); } }
    D.world(cam, () => {
      if (bossLvl) {
        const b = BOSSES[L.n / 10 - 1];
        D.actor({ id: b, x: F.w / 2 - side * F.S * (F.portrait ? 0.6 : 0.95), H: Math.min(D.heightOf(b, 0.7), F.h * 0.5), hp: 0, flip: side < 0, mood: 'lose', act: [[-2, 'defeat']] }, T);
      }
      D.actor({ id: host, x: hx, H: hh, flip: side > 0, mood: [[-9, 'happy'], [0.3, 'win']], act: [[0.25, 'cheer'], [1.6, 'cheer'], [3.0, 'cheer']], look: [-side * 0.4, -0.2], talk: [[1.2, 1.0]] }, T);
    });
    D.front(st);
    seasonFx(D, L.season, mood, T, 0.8, 0.6);
    for (const f of fams) if (f.layer === 'front') { try { f.draw(D, T, o); } catch (e) { console.error(e); } }
    // big brush "Clear!"
    const ty = F.h * (F.portrait ? 0.24 : 0.27), px = Math.min(U * 0.16, F.w * 0.16);
    const tx = F.w / 2 - side * (F.portrait ? 0 : F.w * 0.07);
    const bandW = Math.min(F.w * 0.42, px * 2.3);
    FX.brushBand(ctx, tx - bandW, ty + px * 0.12, tx + bandW, ty - px * 0.05, px * 1.0, easeOut(win(T, 0.35, 0.75)), mix('#c8202a', R.pal[0], 0.15), R.seed + 3, { bend: 0.04 });
    const sp = win(T, 0.55, 0.9);
    const sc = sp < 1 ? lerp(1.7, 1, easeOutBack(sp)) : 1 + 0.02 * Math.sin(T * 4);
    FX.inkText(ctx, D.L(TXT.clear), tx, ty, px, sp > 0 ? 1 : 0, { dpr: F.dpr, color: '#fffaf0', outline: 0.12, outlineColor: '#1a0c0c', rough: 0, scale: sc, rot: -0.05 * side, alpha: win(T, 0.55, 0.7), maxW: F.w * 0.8 });
    FX.sparks(ctx, tx, ty, T, 0.7, U, { color: R.pal[1], n: 28, speed: 0.7 });
    for (let i = 0; i < 5; i++) FX.twinkle(ctx, tx + (hash(i, R.seed) - 0.5) * bandW * 1.8, ty + (hash(i, 9) - 0.5) * px, px * 0.12, Math.sin(T * 3 + i * 1.3) * win(T, 0.9, 1.2), '#fff6d0');
    const sub = bossLvl ? D.L(TXT.bossCleared, { name: D.name(BOSSES[L.n / 10 - 1]) }) : D.L(TXT.cleared, { n: L.n });
    const lp = win(T, 0.9, 1.3);
    if (lp > 0) {
      ctx.save(); ctx.globalAlpha = lp;
      const spx = FX.fitPx(ctx, sub, px * 0.3, F.w * 0.8, 400, FX.HAND);
      ctx.font = FX.font(spx, 400, FX.HAND); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(20,10,10,0.75)'; ctx.lineWidth = spx * 0.2;
      ctx.strokeText(sub, tx, ty + px * 0.85); ctx.fillStyle = '#fff4dc'; ctx.fillText(sub, tx, ty + px * 0.85);
      ctx.restore();
    }
    D.vig(0.4);
    D.bars(win(T, 0, 0.5) * (1 - win(T, dur - 0.5, dur)));
    D.flash(pulse(T, 0, 5) * 0.6, '#fffaf0');
    FX.fade(ctx, F.w, F.h, win(T, dur - 0.35, dur) * 0.6);
  }
  return { dur, cues, prep, draw };
}

// ------------------------------------------------------------------ ENDING

function filmEnding() {
  const dur = 27.5;
  const cues = [[0.3, 'bossHit'], [0.9, 'levelWin'], [2.5, 'star'], [3.0, 'star'], [3.5, 'star'], [4.0, 'star'], [5.4, 'open'],
    [7.0, 'select'], [10.4, 'solved'], [12.0, 'petal'], [18.8, 'gong'], [19.2, 'star'], [26.0, 'close']];
  const prep = [[0, ['lounge', 'cosmic', 'winter', 47]], [4, ['garden', 'dusk', 'spring', 51]],
    [10, ['garden', 'night', 'spring', 52]], [12, ['garden', 'night', 'summer', 52]], [13, ['garden', 'night', 'autumn', 52]], [14, ['garden', 'night', 'winter', 52]]];

  function shotA(D, T) { // Ryujin defeated, the Numbers fly home
    const { ctx, F } = D, U = F.U;
    const st = D.stage('lounge', 'cosmic', 'winter', 47);
    const cam = { x: 0.5, y: track([[0, 0.6], [5.5, 0.45]], T), z: track([[0, 1.25], [5.5, 1.1]], T), shake: pulse(T, 0.3, 4) * 0.8 };
    D.bg(st, cam);
    FX.fade(ctx, F.w, F.h, 0.2 * win(T, 0, 2), '#0a0820');
    D.world(cam, () => D.actor({ id: 'ryujin', x: F.w / 2, H: D.heightOf('ryujin', 0.95), hp: 0, mood: [[-9, 'lose']], act: [[0.2, 'hit'], [1.0, 'defeat']] }, T));
    FX.sparks(ctx, F.w / 2, F.h * 0.55, T, 0.3, U, { color: '#ffe08a', n: 50, speed: 1 });
    D.front(st);
    // nine lanterns rekindled by the returning numerals
    const s = Math.min(U * 0.1, F.w * 0.08);
    for (let i = 0; i < 9; i++) {
      const [lx, ly] = lanternPos(F, i);
      const ap = easeOutBack(win(T, 1.4 + i * 0.08, 2.0 + i * 0.08));
      const t0 = 1.8 + i * 0.25, p = win(T, t0, t0 + 1.2);
      const lit = win(T, t0 + 1.1, t0 + 1.5);
      if (ap > 0) {
        ctx.save(); ctx.globalAlpha = ap;
        FX.chochin(ctx, lx, ly, s, { lit, label: lit > 0.1 ? i + 1 : null, rot: Math.sin(T * 1.3 + i) * 0.05, cord: 0.9 });
        ctx.restore();
      }
      if (p > 0 && p < 1) {
        const sx = F.w / 2 + Math.cos(i) * U * 0.1, sy = F.h * 0.55;
        const e = easeInOut(p);
        const x = lerp(sx, lx, e) + Math.sin(p * Math.PI) * U * 0.2 * (i % 2 ? 1 : -1), y = lerp(sy, ly, e) - Math.sin(p * Math.PI) * U * 0.1;
        glow(ctx, x, y, U * 0.05, '#ffd866', 0.6);
        ctx.font = FX.font(U * 0.06, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff2c0'; ctx.fillText(String(i + 1), x, y);
      }
      if (lit > 0 && lit < 1) FX.sparks(ctx, lx, ly, T, t0 + 1.15, U, { color: '#ffd866', n: 14, speed: 0.3, life: 0.6, seed: 100 + i });
    }
  }

  const GANG = ['kitsune', 'nekomaru', 'tanuki', 'obaachan', 'kai', 'tsuru'];
  function gather(D, T, scene, mood, season, seed, cam, lt) {
    const { F } = D;
    const st = D.stage(scene, mood, season, seed);
    D.bg(st, cam);
    D.world(cam, () => {
      // the former rivals behind, smaller
      BOSSES.forEach((b, i) => {
        const x = F.w * (F.portrait ? 0.12 + i * 0.25 : 0.2 + i * 0.2);
        D.actor({ id: b, x, y: F.FY - F.h * 0.07, H: Math.min(D.heightOf(b, F.portrait ? 0.4 : 0.48), F.h * 0.42), mood: [[-9, 'happy']], act: [[1.6 + i * 0.15, 'bow']], flip: x > F.w / 2 }, lt);
      });
      GANG.forEach((id, i) => {
        const k = F.portrait ? 0.46 : 0.56;
        const x = F.w * (F.portrait ? 0.1 + i * 0.16 : 0.12 + i * 0.152);
        const enter = win(lt, 0.1 + i * 0.12, 0.8 + i * 0.12);
        D.actor({
          id, x: x + (1 - easeOut(enter)) * (i < 3 ? -1 : 1) * F.w * 0.4, H: D.heightOf(id, k), flip: x > F.w / 2,
          mood: [[-9, 'happy'], [4.8, 'win']], act: [[1.4 + i * 0.12, 'bow'], [4.8 + (i % 2) * 0.2, 'cheer']], look: [0, 0.2],
        }, lt);
      });
    });
    return st;
  }
  function shotB(D, T) {
    const lt = T - 5.6;
    const cam = { x: track([[5.6, 0.42], [12, 0.55]], T), y: 0.62, z: track([[5.6, 1.18], [12, 1.08]], T) };
    const st = gather(D, T, 'garden', 'dusk', 'spring', 51, cam, lt);
    FX.petals(D.ctx, D.F.w, D.F.h, T, { n: 40 * D.pm, seed: 5, q: D.q });
    FX.confetti(D.ctx, D.F.w, D.F.h, lt, 4.8, { x: D.F.w / 2, y: D.F.h * 0.4, n: 60 * D.pm, burst: 2 });
    D.front(st);
  }
  function shotC(D, T) { // the year turns; sky lanterns rise; tilt up into the stars
    const { ctx, F } = D, U = F.U, lt = T - 12;
    const seasons = ['spring', 'summer', 'autumn', 'winter'];
    const tilt = easeInOut(win(T, 16.4, 18.8));
    // sky behind (revealed as the garden slides down)
    const g = ctx.createLinearGradient(0, 0, 0, F.h);
    g.addColorStop(0, '#060a22'); g.addColorStop(0.6, '#141c46'); g.addColorStop(1, '#2a2450');
    ctx.fillStyle = g; ctx.fillRect(0, 0, F.w, F.h);
    FX.starSky(ctx, F.w, F.h, T, { n: 160 * D.pm, a: 0.4 + tilt * 0.6 });
    const off = tilt * F.h * 1.05;
    ctx.save(); ctx.translate(0, off);
    const si = Math.min(3, Math.floor(lt / 1.2)), sf = win(lt - si * 1.2, 0.9, 1.2);
    const cam = { x: 0.5, y: 0.6, z: 1.08 };
    const stA = D.stage('garden', 'night', seasons[si], 52);
    D.bg(stA, cam);
    if (si < 3 && sf > 0) D.bg(D.stage('garden', 'night', seasons[si + 1], 52), cam, sf);
    if (tilt > 0) { // melt the top of the set into the night sky
      const mg = ctx.createLinearGradient(0, -F.h * 0.02, 0, F.h * 0.35);
      mg.addColorStop(0, 'rgba(6,10,34,1)'); mg.addColorStop(1, 'rgba(6,10,34,0)');
      ctx.fillStyle = mg; ctx.fillRect(0, -F.h * 0.05, F.w, F.h * 0.4);
    }
    D.world(cam, () => GANG.forEach((id, i) => {
      const x = F.w * (F.portrait ? 0.1 + i * 0.16 : 0.2 + i * 0.12);
      D.actor({ id, x, H: D.heightOf(id, F.portrait ? 0.4 : 0.5), flip: x > F.w / 2, mood: 'happy', look: [0, -0.8] }, T);
    }));
    const season = seasons[si];
    seasonFx(D, season, 'night', T, 1 - sf);
    if (si < 3) seasonFx(D, seasons[si + 1], 'night', T, sf);
    ctx.restore();
    FX.lanternsRise(ctx, F.w, F.h, T, { n: 50 * D.pm + 8, t0: 12, spawn: 5, speed: 1.4 + tilt * 1.2, y0: F.h * 1.05 + off * 0.3, seed: 39, size: 1.1 });
    // season names drifting in ink-gold
    const lp = env(lt, si * 1.2, si * 1.2 + 1.2, 0.25, 0.25) * (1 - tilt);
    if (lp > 0) FX.inkText(ctx, D.L(TXT[season]), F.w / 2, F.h * 0.25, U * 0.09, 1, { dpr: F.dpr, gold: true, outline: 0.08, rough: 0.04, alpha: lp });
  }
  function credits(D, T) {
    const { ctx, F } = D, U = F.U, lt = T - 18.6;
    const g = ctx.createLinearGradient(0, 0, 0, F.h);
    g.addColorStop(0, '#04061a'); g.addColorStop(1, '#141a40');
    ctx.fillStyle = g; ctx.fillRect(0, 0, F.w, F.h);
    FX.nebula(ctx, F.w, F.h, T, 0.5, ['#3a1d6e', '#1d3e89', '#6a2c51', '#1a6d6f']);
    FX.starSky(ctx, F.w, F.h, T, { n: 180 * D.pm, a: 1 });
    FX.lanternsRise(ctx, F.w, F.h, T, { n: 40 * D.pm + 8, t0: 14, spawn: 9, speed: 1.5, seed: 39, size: 0.9 });
    const px = Math.min(U * 0.11, F.w * 0.075);
    const ty = F.h * 0.22;
    FX.inkText(ctx, D.L(TXT.thanks), F.w / 2, ty, px, easeInOut(win(lt, 0.2, 1.4)), { dpr: F.dpr, gold: true, outline: 0.08, outlineColor: '#2a1608', rough: 0.04, maxW: F.w * 0.9, glowColor: '#ffb030' });
    const blockA = 1 - win(lt, 5.6, 6.2);
    ctx.save(); ctx.globalAlpha = blockA;
    if (blockA > 0.01) {
    // starring: host portraits
    const sp = win(lt, 1.6, 2.2);
    if (sp > 0) {
      ctx.save(); ctx.globalAlpha *= sp;
      ctx.font = FX.font(px * 0.32, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#d8c8a8';
      ctx.fillText(D.L(TXT.starring), F.w / 2, ty + px * 1.0);
      ctx.restore();
    }
    const n = GANG.length, cols = F.portrait ? 3 : 6;
    const r = Math.min(F.w / (cols * 2.6), U * 0.075);
    GANG.forEach((id, i) => {
      const a = easeOutBack(win(lt, 1.8 + i * 0.15, 2.4 + i * 0.15));
      if (a <= 0) return;
      const row = Math.floor(i / cols), col = i % cols, inRow = Math.min(cols, n - row * cols);
      const x = F.w / 2 + (col - (inRow - 1) / 2) * r * 2.6, y = ty + px * 1.6 + r + row * r * 3.1;
      const art = CHARACTERS[id];
      ctx.save(); ctx.translate(x, y); ctx.scale(a, a); ctx.translate(-x, -y);
      glow(ctx, x, y, r * 1.6, '#ffc060', 0.25);
      circle(ctx, x, y, r * 1.08); ctx.fillStyle = art ? art.color : '#c8202a'; ctx.fill();
      circle(ctx, x, y, r); ctx.fillStyle = '#f6efe0'; ctx.fill();
      const c = D.char(id);
      if (c) { D.actor({ id, nodraw: true, mood: 'happy' }, T); c.portrait(ctx, x, y, r); }
      ctx.font = FX.font(FX.fitPx(ctx, D.name(id), r * 0.36, r * 2.5, 600), 600);
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = '#fff2d8';
      ctx.fillText(D.name(id), x, y + r * 1.2);
      ctx.restore();
    });
    const rows = Math.ceil(n / cols);
    const yb = ty + px * 1.6 + rows * r * 3.1 + r * 0.6;
    const ga = win(lt, 3.2, 3.8);
    if (ga > 0) {
      ctx.save(); ctx.globalAlpha *= ga;
      ctx.font = FX.font(px * 0.3, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#d8c8a8';
      ctx.fillText(D.L(TXT.guardians), F.w / 2, yb);
      const names = BOSSES.map((b) => D.name(b)).join('  ·  ');
      ctx.font = FX.font(FX.fitPx(ctx, names, px * 0.34, F.w * 0.9, 700), 700); ctx.fillStyle = '#ffb08a';
      ctx.fillText(names, F.w / 2, yb + px * 0.5);
      ctx.restore();
    }
    const ma = win(lt, 4.3, 5.0);
    if (ma > 0) {
      ctx.save(); ctx.globalAlpha *= ma;
      ctx.font = FX.font(FX.fitPx(ctx, D.L(TXT.made), px * 0.3, F.w * 0.9, 400, FX.HAND), 400, FX.HAND);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#c8d0e8';
      ctx.fillText(D.L(TXT.made), F.w / 2, yb + px * 1.25);
      ctx.restore();
    }
    }
    ctx.restore();
    const ea = win(lt, 6.1, 7.2);
    if (ea > 0) {
      const fy = F.h * 0.56, fpx = Math.min(U * 0.15, F.w * 0.12);
      glow(ctx, F.w / 2, fy, fpx * 4, '#ffb347', 0.2 * ea);
      FX.inkText(ctx, 'SuperSudoku', F.w / 2, fy, fpx, easeInOut(ea), { dpr: F.dpr, gold: true, outline: 0.08, outlineColor: '#2a1608', rough: 0.04, maxW: F.w * 0.86 });
      ctx.font = FX.font(fpx, 700);
      const tw = Math.min(ctx.measureText('SuperSudoku').width, F.w * 0.86);
      FX.hanko(ctx, Math.min(F.w / 2 + tw / 2 + fpx * 0.5, F.w - fpx * 0.5), fy + fpx * 0.55, fpx * 0.75, D.L(TXT.end), win(lt, 7.0, 7.4));
    }
  }

  function draw(D, T) {
    const { ctx, F } = D;
    if (T < 5.4) shotA(D, T);
    else if (T < 6.0) D.inkWipe(() => shotA(D, T), () => shotB(D, T), win(T, 5.4, 6.0), 8, 0.5, 0.3);
    else if (T < 12) shotB(D, T);
    else if (T < 12.5) D.inkWipe(() => shotB(D, T), () => shotC(D, T), win(T, 12, 12.5), 9, 0.5, 0.8);
    else if (T < 18.6) shotC(D, T);
    else if (T < 19.3) { shotC(D, T); FX.fade(ctx, F.w, F.h, win(T, 18.6, 19.3), '#04061a'); }
    else credits(D, T);
    D.vig(0.4);
    D.bars(win(T, 0, 1) * (1 - win(T, 18.6, 19.6)));
    const subs = [[0.6, 5.3, TXT.e1], [6.0, 9.2, TXT.e2], [9.3, 12.0, TXT.e3], [12.6, 16.8, TXT.e4]];
    for (const [a, b, s] of subs) D.sub(s, env(T, a, b, 0.3, 0.3));
    FX.fade(ctx, F.w, F.h, Math.max(1 - smooth(win(T, 0, 1)), win(T, dur - 1.4, dur)));
  }
  return { dur, cues, prep, draw };
}

// ------------------------------------------------------------------ public API

function build(id, opts = {}) {
  if (id === 'intro') return filmIntro();
  if (id === 'ending') return filmEnding();
  if (id === 'clear') return filmClear(opts.level);
  if (BOSS[id]) return filmBoss(id);
  const m = /^boss-?(\d+)$/.exec(id || '');
  if (m && BOSS['boss' + m[1]]) return filmBoss('boss' + m[1]);
  return null;
}

/** Duration in seconds of a film (0 if unknown). */
export function filmDuration(id, opts = {}) { const f = build(id, opts); return f ? f.dur : 0; }

function renderAt(D, film, T) {
  D.begin(T);
  const F = D.F;
  try { film.draw(D, T); } catch (e) {
    console.error('cinema', e);
    D.ctx.setTransform(F.dpr, 0, 0, F.dpr, 0, 0); D.ctx.fillStyle = '#000'; D.ctx.fillRect(0, 0, F.w, F.h);
  }
}

/** Developer helper: render one frame of a film at time t (returns the duration). */
export async function renderFilmFrame(canvas, id, opts = {}, t = 0) {
  const film = build(id, opts);
  if (!film) return 0;
  await FX.loadFonts();
  const D = canvas.__cinemaD && canvas.__cinemaD.lang === (opts.lang === 'sv' ? 'sv' : 'en') ? canvas.__cinemaD : new Director(canvas, opts);
  canvas.__cinemaD = D;
  D.q = clamp(Math.round(opts.quality ?? 2), 0, 2);
  renderAt(D, film, clamp(t, 0, film.dur));
  return film.dur;
}

/**
 * Play a film full-screen in canvas. Returns { done: Promise, skip() }.
 * opts: { level, lang: 'en'|'sv', audio (optional, sfx cues), quality 0..2, onEnd }
 */
export function playFilm(canvas, id, opts = {}) {
  let resolve;
  const done = new Promise((r) => { resolve = r; });
  const film = build(id, opts);
  let ended = false, raf = 0;
  const finish = () => {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    removeEventListener('resize', onResize);
    try { if (typeof opts.onEnd === 'function') opts.onEnd(); } catch (e) { console.error(e); }
    resolve();
  };
  const onResize = () => { /* the next frame re-measures the canvas */ };
  if (!film || !canvas || !canvas.getContext) { Promise.resolve().then(finish); return { done, skip: finish }; }
  addEventListener('resize', onResize);
  const D = new Director(canvas, opts);
  let T = 0, last = 0, cueI = 0, slow = 0, started = false;
  const cues = film.cues.slice().sort((a, b) => a[0] - b[0]);
  const prep = film.prep || [];
  const frame = (now) => {
    if (ended) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (started) T += dt;
    started = true;
    while (cueI < cues.length && cues[cueI][0] <= T) { const c = cues[cueI++]; sfx(opts.audio, c[1], c[2]); }
    const t0 = performance.now();
    if (D.F) { // pre-render the next shot's background (at most one per frame)
      for (const [pt, args] of prep) if (pt > T && pt < T + 1.5 && D.prewarm(args)) break;
    }
    renderAt(D, film, Math.min(T, film.dur));
    // adaptive quality: drop a level if frames stay slow
    const ms = performance.now() - t0;
    slow = ms > 28 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 20 && D.q > 0) { D.q--; slow = 0; }
    if (T >= film.dur) { finish(); return; }
    raf = requestAnimationFrame(frame);
  };
  FX.loadFonts().then(() => {
    if (ended) return;
    D.begin(0);
    for (const [pt, args] of prep) if (pt <= 0.5) D.prewarm(args);
    raf = requestAnimationFrame(frame);
  });
  return { done, skip: finish };
}
