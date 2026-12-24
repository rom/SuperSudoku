// SuperSudoku client bootstrap and game flow: screens, the render loop,
// input, the campaign, free play, the daily puzzle, the demo and films.
import { loadLanguages, detectLanguage, setLanguage, getLanguage, onLanguage, t, tr, num } from './i18n.js';
import { Store } from './store.js';
import { Input } from './input.js';
import { Fx } from './fx.js';
import { Sudoku, digitFromKey, parTime, dailySeed, dailyVariant, symbol } from './sudoku.js';
import { Board } from './board.js';
import { resolveTheme } from './themes.js';
import * as C from './campaign.js';
import { Stage, SCENE_IDS } from './art/scenes.js';
import { Character } from './art/character.js';
import { CHARACTERS } from './art/characters.js';
import { Audio } from './audio.js';
import { playFilm } from './cinema.js';
import { framed, exitToArcade } from './arcade.js';
import * as UI from './ui.js';
import { mountFlags } from './langflags.js';

const $ = (s) => document.querySelector(s);
const SCENE_HOST = { garden: 'kitsune', castle: 'nekomaru', gameroom: 'tanuki', livingroom: 'obaachan', beach: 'kai', lounge: 'tsuru' };
const VARIANT_SCENE = { classic: 'garden', mini4: 'livingroom', mini6: 'livingroom', big12: 'castle', mega16: 'castle', diagonal: 'beach', windoku: 'lounge', centerdot: 'garden', jigsaw: 'gameroom', jigsaw6: 'gameroom', killer: 'lounge', killer6: 'beach', evenodd: 'livingroom', antiknight: 'castle', antiking: 'gameroom' };
const BOSS_FACTOR = [1.7, 1.5, 1.3, 1.15, 1.0, 0.9]; // boss solving time as a share of par, per difficulty
const pick = (a) => a[Math.floor(Math.random() * a.length)];

class App {
  constructor() {
    this.cfg = {};
    this.screen = '';
    this.game = null;
    this.cast = null;      // the Character on stage
    this.castId = '';
    this.fx = new Fx();
    this.board = new Board();
    this.stage = new Stage();
    this.audio = new Audio();
    this.t = 0;
    this.quality = 2;
    this.frameTimes = [];
    this.touch = matchMedia('(pointer: coarse)').matches;
    this.blots = [];
    this.film = null;
    this.demo = null;
  }

  async boot() {
    const bootMsg = $('#boot .boot-msg');
    try { this.cfg = await (await fetch('api/config', { cache: 'no-store' })).json(); } catch { this.cfg = {}; }
    await loadLanguages().catch(() => {});
    this.store = new Store(this.cfg);
    const st = this.store.settings;
    setLanguage(st.language && st.language !== 'auto' ? st.language : detectLanguage(this.cfg.language));
    onLanguage(() => { document.title = 'SuperSudoku'; UI.refresh(this); });
    mountFlags({ names: { en: 'English', sv: 'Svenska' }, draw: UI.flagSVG, current: getLanguage, onChange: onLanguage, pick: (l) => this.setLanguage(l) });
    if (bootMsg) bootMsg.textContent = t('ui.loading');
    this.input = new Input(() => this.store.settings.keys);
    this.input.on((a, e) => this.onAction(a, e));
    this.input.digitHook = (e) => this.onDigitKey(e);
    this.canvas = $('#bg');
    this.ctx = this.canvas.getContext('2d');
    this.bindPointer();
    addEventListener('resize', () => this.layout());
    addEventListener('orientationchange', () => setTimeout(() => this.layout(), 200));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.audio.suspend(); if (this.game && !this.game.over && this.game.mode !== 'demo') this.pause(); this.saveFree(); }
      else this.audio.resume();
    });
    addEventListener('pagehide', () => this.saveFree());
    // unlock audio on the first gesture
    const unlock = () => { this.audio.unlock(); this.applySettings(); if (this.screen === 'title' && !this.film) this.audio.playMusic({ track: 'menu', seed: 1 }); };
    addEventListener('pointerdown', unlock, { once: true, capture: true });
    addEventListener('keydown', unlock, { once: true, capture: true });
    this.applySettings();
    this.layout();
    requestAnimationFrame((n) => this.loop(n));
    $('#boot').classList.add('done');
    setTimeout(() => $('#boot').remove(), 700);
    if (this.cfg.demo || new URLSearchParams(location.search).has('demo')) { this.startDemo(); return; }
    UI.title(this);
    if (!st.skipIntro && !this.store.progress.introSeen && !this.cfg.skipIntro) {
      this.store.progress.introSeen = true; this.store.save();
      this.playFilm('intro');
    }
  }

  // ------------------------------------------------------------ settings, language, sound
  setLanguage(l) {
    this.store.settings.language = l || 'auto'; this.store.save();
    setLanguage(l || detectLanguage(this.cfg.language));
    this.sfx('select');
  }
  applySettings() {
    const st = this.store.settings;
    const m = st.muted ? 0 : st.masterVolume;
    this.audio.setMusicVolume(st.musicVolume * m);
    this.audio.setSfxVolume(st.sfxVolume * m);
    this.audio.setMuted(st.muted);
    this.board.setTheme(resolveTheme(st.theme, st));
    this.board.setOptions({ peers: st.highlightPeers, same: st.highlightSame, conflicts: st.showConflicts, reducedMotion: st.reducedMotion });
    document.documentElement.dataset.theme = st.theme;
    document.documentElement.classList.toggle('reduced', st.reducedMotion);
    $('#fps').hidden = !st.showFps;
    if (st.quality !== 'auto') this.setQuality({ low: 0, medium: 1, high: 2 }[st.quality]);
  }
  setQuality(q) {
    if (q === this.quality) return;
    this.quality = q;
    this.stage.setQuality(q);
    this.board.setOptions({ quality: q });
    this.board.invalidate();
    if (this.cast) this.cast.setQuality(q);
  }
  sfx(name, o) { try { this.audio.sfx(name, o); } catch { /* audio not ready */ } }
  toggleMute() {
    const st = this.store.settings; st.muted = !st.muted; this.store.save(); this.applySettings();
    UI.toast(st.muted ? t('settings.muted') : t('settings.unmuted'));
    if (this.game) UI.hud(this);
  }
  toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  toast(m) { UI.toast(m); }

  // ------------------------------------------------------------ layout
  layout() {
    const dpr = Math.min(devicePixelRatio || 1, innerWidth * innerHeight > 4e6 ? 1.5 : 2.5);
    const w = innerWidth, h = innerHeight;
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    const hudH = Math.max(46, Math.min(120, h * 0.075));
    const m = Math.max(8, Math.min(w, h) * 0.02);
    const landscape = w / h > 1.05;
    this.landscape = landscape;
    let board, padRect;
    if (landscape) {
      const avail = h - hudH - 2 * m;
      // reserve a column for the host character on wide screens
      const charW = w / h > 1.35 ? Math.min(h * 0.3, w * 0.2) : 0;
      const room = w - charW - m * 3.5;
      let size = Math.min(avail, room / 1.4);
      const padW = Math.max(150, Math.min(size * 0.42, room - size));
      if (size + padW > room) size = Math.max(200, room - padW);
      const total = charW + size + m * 1.5 + padW;
      const x0 = Math.max(m, (w - total) / 2) + charW;
      board = { x: Math.round(x0), y: Math.round(hudH + m + (avail - size) / 2), size: Math.round(size) };
      padRect = { x: board.x + size + m * 1.5, y: board.y, w: padW, h: size };
    } else {
      const size = Math.min(w - 2 * m, (h - hudH) * 0.6);
      board = { x: Math.round((w - size) / 2), y: Math.round(hudH + m), size: Math.round(size) };
      padRect = { x: m, y: board.y + size + m, w: w - 2 * m, h: Math.min(h - (board.y + size + m) - m, size * 0.55) };
    }
    this.boardRect = board;
    this.board.layout(board);
    const pw = $('#padwrap');
    Object.assign(pw.style, { left: padRect.x + 'px', top: padRect.y + 'px', width: padRect.w + 'px', height: padRect.h + 'px' });
    pw.classList.toggle('stacked', !landscape);
    document.documentElement.style.setProperty('--hud-h', hudH + 'px');
    this.charSpot = landscape
      ? { x: board.x - Math.min(board.x - m, h * 0.3) / 2 - m * 0.5, y: h * 0.97, h: Math.min(h * 0.6, (board.x - m) * 1.9), show: board.x > w * 0.1 }
      : { x: w * 0.16, y: h * 0.995, h: Math.max(0, h - padRect.y - padRect.h) * 1.12, show: h - (padRect.y + padRect.h) > h * 0.1 };
  }

  // ------------------------------------------------------------ render loop
  loop(now) {
    requestAnimationFrame((n) => this.loop(n));
    const dt = Math.min(0.05, ((now - (this.last || now)) / 1000)) || 0.016;
    this.last = now;
    this.t += dt;
    this.input.poll(now);
    this.adaptQuality(dt);
    if (this.film) return; // the film draws itself
    const g = this.game;
    if (g && !g.paused && !g.over) this.tickGame(dt);
    if (this.demo) this.tickDemo(dt);
    this.idleDemo(now);
    const { ctx, w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.stage.drawBack(ctx, w, h, this.t, dpr, dt);
    if (this.cast && this.store.settings.characters) {
      this.cast.update(dt);
      const sp = this.castSpot();
      if (sp.show && sp.h > 60) this.cast.draw(ctx, sp.x, sp.y, sp.h, sp.flip);
    }
    // foreground scenery (branches, petals) stays behind the puzzle so it never hides a cell
    this.stage.drawFront(ctx, w, h, this.t);
    if (g) {
      this.board.update(dt);
      this.board.draw(ctx, this.t, dpr);
      this.drawBlots(ctx, dt);
    }
    this.fx.update(dt);
    this.fx.draw(ctx, w, h);
    if (g) UI.hudTick(this);
  }
  castSpot() {
    if (this.screen === 'game' || this.game) return this.charSpot;
    // menus: the character stands at the right
    const w = this.w, h = this.h;
    return { x: this.landscape ? w * 0.84 : w * 0.8, y: h * 0.92, h: this.landscape ? h * 0.62 : h * 0.32, show: true, flip: true };
  }
  adaptQuality(dt) {
    if (this.store.settings.quality !== 'auto') return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    if (avg > 1 / 28 && this.quality > 0) this.setQuality(this.quality - 1);
    else if (avg < 1 / 55 && this.quality < 2) this.setQuality(this.quality + 1);
    const f = $('#fps'); if (!f.hidden) f.textContent = Math.round(1 / avg) + ' fps · q' + this.quality;
  }

  // ------------------------------------------------------------ characters
  setCast(id) {
    if (!CHARACTERS[id]) return;
    if (id !== this.castId) {
      this.cast = new Character(id, { quality: this.quality });
      this.castId = id;
      this.cast.act('enter');
    }
  }
  say(key, mood, hold = 2.5) {
    const c = this.cast;
    if (!c) return;
    if (mood) c.setMood(mood, hold);
    const lines = c.art.lines && c.art.lines[key];
    const list = lines ? (lines[getLanguage()] || lines.en) : null;
    if (!list || !list.length) return;
    const text = pick(list);
    c.say(Math.min(3, 0.6 + text.length * 0.05));
    const sp = this.castSpot();
    const sc = sp.h / c.art.height;
    let at;
    if (sp.show && this.store.settings.characters) at = { x: sp.x + (sp.flip ? -1 : 1) * c.art.head.r * sc * 0.6, y: sp.y + (c.art.head.y - c.art.head.r * 1.3) * sc, flip: !!sp.flip };
    else at = { x: this.boardRect.x + this.boardRect.size * 0.5, y: this.boardRect.y + 10, flip: false };
    UI.bubble(this, text, c.art.color, at);
  }
  showTitleScene() {
    this.stopDemo(false);
    this.endGameView();
    const seasons = ['spring', 'summer', 'autumn', 'winter'];
    const sc = pick(SCENE_IDS);
    this.stage.set(sc, pick(['day', 'dusk', 'night']), 1 + Math.floor(Math.random() * 9), pick(seasons));
    this.setCast(SCENE_HOST[sc]);
    this.cast.act('bow');
    if (!this.film) this.audio.playMusic({ track: 'menu', seed: 1 });
  }

  // ------------------------------------------------------------ campaign runs
  newRun(level, difficulty) {
    this.store.progress.run = { difficulty, startLevel: level, level, score: 0, wins: 0, losses: 0, seconds: 0 };
    this.store.save();
  }
  async endRun(finished = false) {
    const run = this.store.progress.run;
    this.store.progress.run = null; this.store.save();
    if (!run) { UI.campaign(this); return; }
    const beaten = run.level - run.startLevel;
    if (beaten <= 0 || run.score <= 0) { UI.campaign(this); return; }
    const shown = await this.submitScore(run);
    if (!finished && !shown) UI.campaign(this);
  }
  async submitScore(run) {
    const entry = { score: run.score, difficulty: run.difficulty, startLevel: run.startLevel, level: run.level - 1, wins: run.wins, losses: run.losses, seconds: Math.round(run.seconds) };
    return new Promise((resolve) => UI.askName(this, run.score, async (name) => {
      if (!name) { resolve(); return; }
      let rank = 0;
      try {
        const r = await fetch('api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, ...entry }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || r.status);
        rank = j.rank;
      } catch (e) {
        // keep a local list when the server cannot take it
        const loc = this.store.data.local;
        loc.push({ name, ...entry, date: new Date().toISOString() });
        loc.sort((a, b) => b.score - a.score); loc.length = Math.min(loc.length, 10); this.store.save();
        UI.toast(t('scores.savedLocal'));
      }
      if (rank) UI.toast(t('scores.rank', { rank }));
      UI.scores(this, { difficulty: entry.difficulty, highlight: { name, score: entry.score } });
      resolve(true);
    }));
  }

  async startLevel(n) {
    const L = C.LEVELS[n - 1];
    const run = this.store.progress.run || (this.newRun(n, this.store.settings.difficulty), this.store.progress.run);
    const grade = C.DIFFICULTIES[C.levelGrade(L, run.difficulty)];
    if (L.boss && !this.store.settings.skipIntro) await this.playFilm('boss' + n);
    const s = await this.loadPuzzle(L.variant, grade, L.seed);
    if (!s) return;
    this.beginGame({ mode: 'campaign', s, level: L, rules: 'standard', scene: L.scene, mood: L.mood, season: L.season, host: L.host, difficulty: run.difficulty });
  }
  async startFree({ variant, difficulty, ruleset, scene, seed }) {
    seed = seed ?? Math.floor(Math.random() * 2 ** 31);
    const s = await this.loadPuzzle(variant, difficulty, seed);
    if (!s) return;
    const sc = scene && scene !== 'auto' ? scene : VARIANT_SCENE[variant] || 'garden';
    const seasons = ['spring', 'summer', 'autumn', 'winter'];
    this.beginGame({ mode: 'free', s, rules: ruleset, scene: sc, mood: pick(['day', 'day', 'dusk', 'night']), season: seasons[Math.floor(seed / 7) % 4], host: SCENE_HOST[sc], difficulty, freeOpts: { variant, difficulty, ruleset, scene, seed } });
  }
  async startDaily() {
    const variant = dailyVariant(), seed = dailySeed(), difficulty = this.store.settings.difficulty;
    const s = await this.loadPuzzle(variant, difficulty, seed);
    if (!s) return;
    const sc = SCENE_IDS[seed % SCENE_IDS.length];
    this.beginGame({ mode: 'daily', s, rules: 'standard', scene: sc, mood: 'day', season: ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][new Date().getMonth()], host: SCENE_HOST[sc], difficulty });
  }
  async resumeSaved() {
    const sv = this.store.progress.saved;
    if (!sv) return;
    await this.startFree(sv.opts);
    if (this.game && this.game.s.p.seed === sv.opts.seed) { this.game.s.restore(sv.snap); this.game.seconds = sv.seconds || 0; this.board.invalidate(); UI.padRefresh(this); }
  }
  saveFree() {
    const g = this.game;
    if (!g || g.mode !== 'free' || g.over || !g.freeOpts) return;
    this.store.progress.saved = { opts: g.freeOpts, snap: g.s.snapshot(), seconds: g.seconds };
    this.store.save();
  }

  async loadPuzzle(variant, difficulty, seed) {
    const wait = setTimeout(() => UI.toast(t('ui.preparing')), 400);
    $('#spinner').hidden = false;
    try {
      const r = await fetch(`api/puzzle?variant=${encodeURIComponent(variant)}&difficulty=${encodeURIComponent(difficulty)}&seed=${seed}`);
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
      return new Sudoku(await r.json());
    } catch (e) {
      UI.toast(t('ui.puzzleError') + ' (' + e.message + ')');
      return null;
    } finally { clearTimeout(wait); $('#spinner').hidden = true; }
  }

  // ------------------------------------------------------------ a game
  beginGame(o) {
    const s = o.s;
    const di = Math.max(0, C.DIFFICULTIES.indexOf(o.difficulty));
    const par = parTime(s.p);
    const run = this.store.progress.run;
    const g = this.game = {
      mode: o.mode, s, rules: o.rules, level: o.level || null, boss: !!(o.level && o.level.boss),
      difficulty: o.difficulty, di, par, seconds: 0, over: false, paused: false,
      maxHearts: o.rules === 'standard' || o.rules === 'timeattack' ? C.HEARTS[o.difficulty] || 4 : 0,
      notesMode: false, armed: 0, padDigit: 1, freeOpts: o.freeOpts,
      limit: o.rules === 'timeattack' ? Math.round(par * 1.1) : 0,
      runScore: o.mode === 'campaign' && run ? run.score : 0,
      bossProgress: 0, bossTotal: par * BOSS_FACTOR[di], nextAttack: 25 + Math.random() * 15,
      sceneOpts: o,
    };
    g.hearts = g.maxHearts;
    if (o.mode === 'demo') { g.maxHearts = 0; g.hearts = 0; }
    this.board.setPuzzle(s);
    this.board.cursor = false;
    this.applySettings();
    this.stage.set(o.scene, o.mood, s.p.seed % 1000, o.season);
    this.setCast(o.host);
    if (g.boss) this.cast.setHP(1);
    this.blots = [];
    UI.gameScreen(this);
    UI.hud(this); UI.pad(this);
    const music = g.boss ? (o.level.n === 40 ? 'finale' : 'boss') : 'level';
    this.audio.playMusic({ track: music, level: o.level ? o.level.n : 1 + (s.p.seed % 40), scene: o.scene, seed: s.p.seed });
    // start on the first empty cell for keyboard players
    this.board.sel = -1;
    if (o.mode !== 'demo') {
      setTimeout(() => this.say('greet', g.boss ? 'taunt' : 'happy'), 600);
      if (this.cast) this.cast.act('bow');
      UI.banner(o.mode === 'campaign' ? t('campaign.level', { n: o.level.n }) : UI.variantName(s.p.variant), t('difficulty.' + s.p.difficulty) + ' · ' + t('ruleset.' + o.rules), 1.8);
    }
    if (this.store.progress.saved && o.mode === 'free') { this.store.progress.saved = null; this.store.save(); }
  }
  endGameView() {
    this.game = null;
    UI.hudRemove();
    UI.clearBubble();
    this.blots = [];
  }

  tickGame(dt) {
    const g = this.game;
    g.seconds += dt;
    if (g.limit && g.seconds >= g.limit) { this.fail('time'); return; }
    if (g.boss) {
      g.bossProgress += dt / g.bossTotal;
      const { ok, todo } = g.s.progress();
      this.cast.setHP(1 - ok / Math.max(1, todo));
      if (g.bossProgress >= 1) { this.fail('boss'); return; }
      if (g.di > 0) {
        g.nextAttack -= dt;
        if (g.nextAttack <= 0) { g.nextAttack = 30 + Math.random() * 20 - g.di * 3; this.bossAttack(); }
      }
    }
  }
  bossAttack() {
    this.cast.act('attack');
    this.cast.setMood('angry', 2);
    this.say('taunt');
    this.sfx('bossAttack');
    const s = this.game.s, n = s.n;
    const cx = Math.floor(Math.random() * n), cy = Math.floor(Math.random() * n);
    this.blots.push({ x: cx, y: cy, r: 1.2 + Math.random() * 0.8 + this.game.di * 0.15, t: 0, life: 4 + this.game.di * 0.5, seed: Math.random() * 1000 });
  }
  drawBlots(ctx, dt) {
    if (!this.blots.length) return;
    const b0 = this.board, cs = b0.cell, g = b0.grid;
    for (const b of this.blots) {
      b.t += dt;
      const k = b.t < 0.4 ? b.t / 0.4 : Math.min(1, (b.life - b.t) / 1.2);
      const x = g.x + (b.x + 0.5) * cs, y = g.y + (b.y + 0.5) * cs, r = b.r * cs;
      ctx.save(); ctx.globalAlpha = Math.max(0, k) * 0.92;
      for (let i = 0; i < 7; i++) {
        const a = b.seed + i * 2.1, rr = r * (0.55 + 0.25 * Math.sin(a * 3.1));
        const gx = x + Math.cos(a) * r * 0.45, gy = y + Math.sin(a) * r * 0.45;
        const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, rr);
        gr.addColorStop(0, 'rgba(12,8,20,0.95)'); gr.addColorStop(0.7, 'rgba(25,12,40,0.85)'); gr.addColorStop(1, 'rgba(25,12,40,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(gx, gy, rr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    this.blots = this.blots.filter((b) => b.t < b.life);
  }

  // ------------------------------------------------------------ input
  bindPointer() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      if (this.film) { this.film.skip(); return; }
      if (this.demo) { this.stopDemo(); return; }
      const g = this.game;
      if (!g || g.over || g.paused || g.mode === 'demo') return;
      const i = this.board.pick(e.clientX, e.clientY);
      if (i < 0) { this.board.sel = -1; this.board.highlightDigit = 0; return; }
      this.board.cursor = false;
      if (g.armed && !g.s.isGiven(i)) { this.board.sel = i; this.enter(g.armed); return; }
      this.board.sel = i;
      this.board.highlightDigit = 0;
      this.sfx('select', { pitch: 1 + (i % 5) * 0.03 });
    });
    c.addEventListener('pointermove', (e) => { if (this.game && e.pointerType === 'mouse') this.board.hover = this.board.pick(e.clientX, e.clientY); });
    c.addEventListener('pointerleave', () => { this.board.hover = -1; });
    $('#film').addEventListener('pointerdown', () => this.film && this.film.skip());
  }
  onDigitKey(e) {
    const g = this.game;
    if (this.film) return false;
    if (!g || g.over || g.paused || g.mode === 'demo' || UI.hasDialog() || this.screen !== 'game') return false;
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    let key = e.key;
    if (/^Digit[1-9]$/.test(e.code) || /^Numpad[1-9]$/.test(e.code)) key = e.code.slice(-1);
    const d = digitFromKey(key, g.s.n);
    if (!d) return false;
    if (this.board.sel < 0) { g.armed = g.armed === d ? 0 : d; this.board.highlightDigit = g.armed; UI.padRefresh(this); return true; }
    this.enter(d, e.shiftKey);
    return true;
  }
  onAction(a, e) {
    if (this.film) { if (a !== 'any' || (e && e.key)) this.film.skip(); return; }
    if (this.demo) { this.stopDemo(); return; }
    if (a === 'any') return;
    if (a === 'mute') { this.toggleMute(); return; }
    if (a === 'fullscreen') { this.toggleFullscreen(); return; }
    const g = this.game;
    const inGame = g && this.screen === 'game' && !UI.hasDialog();
    if (!inGame) {
      if (a === 'help' && this.screen !== 'help') { UI.help(this); return; }
      UI.menuNav(this, a);
      return;
    }
    if (g.over) return;
    const n = g.s.n;
    const move = (dx, dy) => {
      const b = this.board;
      if (b.sel < 0) b.sel = Math.floor(n / 2) * n + Math.floor(n / 2);
      else { const x = (b.sel % n + dx + n) % n, y = (Math.floor(b.sel / n) + dy + n) % n; b.sel = y * n + x; }
      b.cursor = true; b.highlightDigit = 0;
      this.sfx('hover');
    };
    switch (a) {
      case 'up': move(0, -1); break;
      case 'down': move(0, 1); break;
      case 'left': move(-1, 0); break;
      case 'right': move(1, 0); break;
      case 'place': if (this.board.sel >= 0) this.enter(g.padDigit); break;
      case 'erase': this.erase(); break;
      case 'notes': this.toggleNotes(); break;
      case 'hint': this.hint(); break;
      case 'undo': this.undo(); break;
      case 'autoNotes': this.autoNotes(); break;
      case 'digitNext': g.padDigit = g.padDigit % n + 1; this.board.highlightDigit = g.padDigit; UI.padRefresh(this); this.sfx('hover'); break;
      case 'digitPrev': g.padDigit = (g.padDigit + n - 2) % n + 1; this.board.highlightDigit = g.padDigit; UI.padRefresh(this); this.sfx('hover'); break;
      case 'pause': this.pause(); break;
      case 'help': this.pause(false); UI.help(this, { inGame: true }); break;
    }
  }

  // ------------------------------------------------------------ playing
  padDigit(d) {
    const g = this.game;
    if (!g || g.over || g.mode === 'demo') return;
    g.padDigit = d;
    const sel = this.board.sel;
    if (sel >= 0 && !g.s.isGiven(sel) && (!g.s.values[sel] || g.s.wrong[sel] || g.notesMode || g.s.values[sel] !== d)) { this.enter(d); return; }
    // no editable cell selected: arm the digit (tap cells to place it)
    g.armed = g.armed === d ? 0 : d;
    this.board.highlightDigit = g.armed || d;
    this.sfx('select');
    UI.padRefresh(this);
  }
  toggleNotes() { const g = this.game; if (!g) return; g.notesMode = !g.notesMode; this.sfx('note'); UI.padRefresh(this); }
  enter(d, forceNote = false) {
    const g = this.game, s = g.s, i = this.board.sel;
    if (g.over || g.locked) return;
    if (i < 0 || s.isGiven(i)) { this.sfx('wrong', { pitch: 1.4 }); return; }
    if (g.notesMode || forceNote) {
      if (s.values[i]) return;
      if (s.toggleNote(i, d)) { this.sfx('note', { pitch: 0.9 + d * 0.03 }); UI.padRefresh(this); }
      return;
    }
    const check = g.rules !== 'paper';
    const r = s.place(i, d, { check, autoNotes: this.store.settings.autoRemoveNotes });
    if (!r.changed) return;
    this.board.highlightDigit = d;
    const c = this.board.cellCenter(i);
    const pan = (c.x / this.w) * 2 - 1;
    if (r.wrong) {
      this.board.placed(i, true);
      this.sfx('wrong', { pan });
      this.mistake();
    } else {
      this.board.placed(i, false);
      this.sfx('place', { pan, pitch: 0.92 + d * 0.025 });
      if (this.cast && Math.random() < 0.25) this.cast.act('place');
      for (const u of r.units) {
        this.board.unit(u.cells, i);
        this.sfx('unit', { pan });
        if (g.boss) { this.cast.act('hit'); this.sfx('bossHit'); if (Math.random() < 0.4) this.say('worried', 'sad', 1.5); }
        else if (Math.random() < 0.5) this.say('cheer', 'happy', 2);
      }
    }
    UI.padRefresh(this);
    if (g.rules === 'paper' && s.filled()) {
      if (s.solved()) this.win();
      else {
        const bad = []; for (let k = 0; k < s.count; k++) if (s.values[k] !== s.solution[k]) bad.push(k);
        this.board.flashCells(bad);
        UI.toast(t('game.paperWrong', { n: bad.length }));
        this.sfx('wrong');
      }
    } else if (r.solved) this.win();
  }
  mistake() {
    const g = this.game;
    if (g.boss) g.bossProgress += 0.03;
    this.say('worried', 'surprised', 1.5);
    if (!g.maxHearts) return;
    g.hearts--;
    this.sfx('heart');
    UI.hudTick(this, true);
    if (g.hearts <= 0) { g.locked = true; setTimeout(() => this.fail('hearts'), 500); }
  }
  erase() {
    const g = this.game, i = this.board.sel;
    if (!g || g.over || i < 0 || g.s.isGiven(i)) return;
    if (g.s.values[i]) g.s.place(i, 0);
    else if (g.s.notes[i]) { g.s._push(i); g.s.notes[i] = 0; }
    else return;
    this.board.erased(i);
    this.sfx('erase');
    UI.padRefresh(this);
  }
  undo() {
    const g = this.game;
    if (!g || g.over) return;
    const i = g.s.undo();
    if (i === -1 && !g.s.history) return;
    if (i >= 0) this.board.sel = i;
    this.sfx('undo');
    UI.padRefresh(this);
  }
  autoNotes() {
    const g = this.game;
    if (!g || g.over) return;
    const any = g.s.notes.some((m, i) => m && !g.s.values[i]);
    if (any && this.lastAuto && performance.now() - this.lastAuto < 4000) g.s.clearNotes(); else g.s.fillNotes();
    this.lastAuto = performance.now();
    this.sfx('note');
    UI.toast(any ? t('game.notesToggled') : t('game.notesFilled'));
  }
  hint() {
    const g = this.game;
    if (!g || g.over) return;
    const h = g.s.hint();
    if (!h) return;
    g.s.hints++;
    this.board.sel = h.cell;
    this.board.hint(h.cell, h.cells);
    this.sfx('hint');
    this.say('hint', 'think', 2);
    const n = g.s.n, cell = `${String.fromCharCode(65 + (h.cell % n))}${Math.floor(h.cell / n) + 1}`;
    UI.toast(t('hint.' + h.reason, { cell, digit: symbol(h.digit, n), house: t('house.' + (h.house || 'box')) }));
    if (h.reason === 'reveal' || h.reason === 'wrong') {
      // reveal the digit after a moment
      setTimeout(() => { if (this.game === g && !g.over) { if (g.s.values[h.cell]) g.s.place(h.cell, 0); this.board.sel = h.cell; const nm = g.notesMode; g.notesMode = false; this.enter(h.digit); g.notesMode = nm; } }, 900);
    }
  }

  // ------------------------------------------------------------ outcomes
  async win() {
    const g = this.game;
    if (g.over) return;
    g.over = true;
    this.board.solved();
    this.board.sel = -1;
    this.sfx('solved');
    this.audio.stopMusic(1.2);
    if (this.cast) { if (g.boss) { this.cast.act('defeat'); this.cast.setMood('lose'); } else { this.cast.act('cheer'); this.cast.setMood('happy', 4); } }
    this.say('lose');
    this.fx.confetti(this.w, this.h, ['#e2483d', '#ffd166', '#ffb7c5', '#ffffff', '#7cb342'], 1);
    await sleep(1600);
    if (this.game !== g) return;
    if (g.mode === 'demo') return;
    this.sfx('levelWin');
    if (g.mode === 'campaign') return this.levelWon(g);
    const key = g.s.p.variant + '/' + g.s.p.difficulty, best = this.store.progress.best[key];
    const secs = Math.round(g.seconds);
    const record = !best || secs < best.seconds;
    if (record) this.store.progress.best[key] = { seconds: secs };
    this.store.progress.solved++;
    if (g.mode === 'daily') this.store.progress.daily[dailySeed()] = secs;
    this.store.save();
    UI.results(this, () => ({
      title: g.mode === 'daily' ? t('results.dailyDone') : t('results.solved'),
      sub: record ? t('results.record') : null,
      stars: g.s.mistakes === 0 && g.s.hints === 0 ? 3 : g.s.mistakes <= 2 ? 2 : 1,
      lines: [[t('hud.time'), UI.clock(secs)], [t('results.mistakes'), String(g.s.mistakes)], [t('results.hints'), String(g.s.hints)], [t('results.best'), UI.clock(record ? secs : best.seconds)]],
      actions: [[t('ui.menu'), () => UI.title(this)], ...(g.mode === 'free' ? [[t('results.another'), () => this.startFree({ ...g.freeOpts, seed: undefined }), true]] : [[t('ui.ok'), () => UI.title(this), true]])],
    }));
  }
  async levelWon(g) {
    const L = g.level, run = this.store.progress.run;
    const tb = C.timeBonus(g.seconds, g.par);
    const flawless = g.s.mistakes === 0;
    const score = C.levelScore(L.n, run.difficulty, g.hearts, flawless, tb, g.s.hints);
    const stars = flawless && g.s.hints === 0 ? 3 : g.s.mistakes <= 1 && g.s.hints <= 1 ? 2 : 1;
    run.score += score; g.runScore = run.score; run.wins++; run.seconds += g.seconds; run.level = L.n + 1;
    const p = this.store.progress;
    p.stars[L.n] = Math.max(p.stars[L.n] || 0, stars);
    p.unlocked = Math.max(p.unlocked, Math.min(40, L.n + 1));
    this.store.save();
    if (!this.store.settings.reducedMotion) await this.playFilm('clear', { level: L.n });
    if (this.game !== g) return;
    const m = C.MULT[run.difficulty];
    const lines = () => [
      [t('results.base'), num(C.levelBase(L.n))],
      [t('results.hearts', { n: g.hearts }), '+' + num(C.HEART_BONUS * g.hearts)],
      [t('results.flawless'), flawless ? '+' + C.FLAWLESS_BONUS : '—'],
      [t('results.time', { time: UI.clock(g.seconds) }), '+' + tb],
      [t('results.multiplier'), '×' + m],
      [t('results.hints'), g.s.hints ? '−' + C.HINT_COST * g.s.hints : '0'],
    ];
    const last = L.n === 40;
    UI.results(this, () => ({
      title: L.boss ? t('results.bossDown', { name: tr(CHARACTERS[L.host].name) }) : t('results.levelDone', { n: L.n }),
      stars, lines: lines(), total: score,
      actions: last
        ? [[t('results.finale'), async () => { await this.playFilm('ending'); this.store.progress.run = run; await this.endRun(true); }, true]]
        : [[t('ui.menu'), () => UI.campaign(this)], [t('results.next'), () => UI.briefing(this, L.n + 1), true]],
    }));
  }
  fail(reason) {
    const g = this.game;
    if (!g || g.over) return;
    g.over = true;
    this.sfx('levelLose');
    this.audio.stopMusic(1);
    if (this.cast) { this.cast.setMood(g.boss ? 'win' : 'sad'); if (g.boss) this.cast.act('cheer'); }
    this.say('win');
    const run = this.store.progress.run;
    if (g.mode === 'campaign' && run) { run.losses++; run.seconds += g.seconds; this.store.save(); }
    setTimeout(() => {
      if (this.game !== g) return;
      UI.results(this, () => ({
        fail: true,
        title: t('results.fail.' + reason),
        sub: t('results.failSub'),
        lines: [[t('hud.time'), UI.clock(g.seconds)], [t('results.mistakes'), String(g.s.mistakes)]],
        actions: g.mode === 'campaign'
          ? [[t('campaign.endRun'), () => this.endRun()], [t('ui.menu'), () => UI.campaign(this)], [t('ui.retry'), () => this.startLevel(g.level.n), true]]
          : [[t('ui.menu'), () => UI.title(this)], [t('ui.retry'), () => this.restart(), true]],
      }));
    }, 1200);
  }
  pause(showMenu = true) {
    const g = this.game;
    if (!g || g.over || g.paused) return;
    g.paused = true;
    this.board.hidden = g.mode !== 'demo' && g.rules !== 'zen'; // no peeking while the clock is stopped
    this.sfx('open');
    if (showMenu) UI.pauseMenu(this);
  }
  resume() {
    const g = this.game;
    if (!g) return;
    g.paused = false;
    this.board.hidden = false;
  }
  backToGame() {
    if (!this.game) { UI.title(this); return; }
    UI.gameScreen(this); UI.hud(this); UI.pad(this);
    this.resume();
  }
  restart() {
    const g = this.game;
    if (!g) return;
    if (g.mode === 'campaign') return this.startLevel(g.level.n);
    const s = new Sudoku(g.s.p);
    this.beginGame({ ...g.sceneOpts, s });
  }
  quitGame() {
    const g = this.game;
    this.saveFree();
    this.endGameView();
    if (g && g.mode === 'campaign') UI.campaign(this); else UI.title(this);
  }

  // ------------------------------------------------------------ films
  playFilm(id, opts = {}) {
    if (this.film) return Promise.resolve();
    const canvas = $('#film');
    canvas.hidden = false;
    document.body.classList.add('filming');
    this.audio.stopMusic(0.5);
    let f;
    try { f = playFilm(canvas, id, { level: opts.level || 1, lang: getLanguage(), audio: this.audio, quality: this.quality }); }
    catch (e) { console.error(e); canvas.hidden = true; document.body.classList.remove('filming'); return Promise.resolve(); }
    this.film = f;
    if (id === 'intro' || id === 'ending') this.audio.playMusic({ track: id === 'ending' ? 'finale' : 'menu', seed: 1 });
    else if (id.startsWith('boss')) this.audio.playMusic({ track: 'boss', level: +id.slice(4), seed: 7 });
    else this.audio.playMusic({ track: 'victory', seed: opts.level || 1 });
    return f.done.catch(() => {}).then(() => {
      canvas.hidden = true;
      document.body.classList.remove('filming');
      this.film = null;
      if (this.screen === 'title') this.audio.playMusic({ track: 'menu', seed: 1 });
    });
  }

  // ------------------------------------------------------------ demo (attract mode)
  idleDemo(now) {
    const idle = this.cfg.demoIdle ?? 60;
    if (!idle || this.demo || this.film || this.screen !== 'title' || UI.hasDialog()) return;
    if (now - this.input.lastInput > idle * 1000) this.startDemo();
  }
  async startDemo() {
    this.stopDemo(false);
    const variant = pick(['classic', 'classic', 'diagonal', 'windoku', 'jigsaw', 'killer', 'mini6', 'evenodd', 'centerdot', 'big12', 'antiknight']);
    const sc = pick(SCENE_IDS);
    this.demo = { step: 0, wait: 1.5, phase: 'move', target: null, count: 0 };
    const demo = this.demo;
    const s = await this.loadPuzzle(variant, pick(['easy', 'normal', 'hard']), Math.floor(Math.random() * 2 ** 31));
    if (!s || this.demo !== demo) { if (!s) this.stopDemo(); return; }
    this.beginGame({ mode: 'demo', s, rules: 'zen', scene: sc, mood: pick(['day', 'dusk', 'night', 'storm']), season: pick(['spring', 'summer', 'autumn', 'winter']), host: SCENE_HOST[sc], difficulty: s.p.difficulty });
    this.demo = demo;
    $('#demo').hidden = false;
    if (Math.random() < 0.6) s.fillNotes();
    this.say('greet', 'happy');
  }
  tickDemo(dt) {
    const d = this.demo, g = this.game;
    if (!g || g.mode !== 'demo') return;
    if (g.over) {
      d.wait -= dt;
      if (d.wait <= -4) this.startDemo();
      return;
    }
    d.wait -= dt * (this.store.settings.demoSpeed || 1) * (this.cfg.demoSpeed || 1);
    if (d.wait > 0) return;
    const b = this.board, n = g.s.n;
    if (!d.target) {
      const h = g.s.hint();
      if (!h) return;
      d.target = h;
      if (b.sel < 0) b.sel = Math.floor(n / 2) * (n + 1);
      // now and then explain the step, like a teacher at the board
      if (d.count % 4 === 1 && h.cells && !document.querySelector('#toasts .toast')) {
        b.hint(h.cell, h.cells);
        const cell = `${String.fromCharCode(65 + (h.cell % n))}${Math.floor(h.cell / n) + 1}`;
        UI.toast(t('hint.' + h.reason, { cell, digit: symbol(h.digit, n), house: t('house.' + (h.house || 'box')) }));
        d.wait = 1.2;
      }
    }
    // walk the cursor to the target, then write the digit
    const tx = d.target.cell % n, ty = Math.floor(d.target.cell / n);
    const x = b.sel % n, y = Math.floor(b.sel / n);
    b.cursor = true;
    if (x !== tx || y !== ty) {
      b.sel = (y + Math.sign(ty - y)) * n + (x + Math.sign(tx - x));
      d.wait = 0.09;
      return;
    }
    if (d.target.reason === 'wrong' && g.s.values[d.target.cell]) g.s.place(d.target.cell, 0);
    this.enter(d.target.digit);
    d.target = null;
    d.count++;
    d.wait = 0.35 + Math.random() * 0.5;
    if (g.over) d.wait = 0;
    else if (d.count % 9 === 0) this.say('cheer', 'happy');
  }
  stopDemo(toTitle = true) {
    if (!this.demo) return;
    this.demo = null;
    $('#demo').hidden = true;
    if (toTitle) { this.input.lastInput = performance.now(); UI.title(this); }
  }

  exit() {
    this.saveFree();
    this.audio.stopMusic(0.3);
    if (framed) exitToArcade('menu');
    else if (this.cfg.exitUrl) location.href = this.cfg.exitUrl;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const app = new App();
window.__supersudoku = app; // for tests and screenshots
app.boot().catch((e) => { console.error(e); const m = $('#boot .boot-msg'); if (m) m.textContent = 'Error · Fel: ' + e.message; });
