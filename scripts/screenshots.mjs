#!/usr/bin/env node
// Takes the README screenshots (docs/images/*.jpg) from a running server and
// doubles as an end-to-end smoke test (it fails on page errors).
//
//   ./bin/supersudoku -port 8080 -sandbox=false -data-dir /tmp/ttt &
//   node scripts/screenshots.mjs [http://localhost:8080/]
//
// Needs Node 20+ and Playwright with Chromium (a local or global install).

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  const root = execFileSync('npm', ['root', '-g']).toString().trim();
  ({ chromium } = require(join(root, 'playwright')));
}

const url = process.argv[2] || 'http://localhost:8080/';
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'images');
mkdirSync(out, { recursive: true });
const errors = [];

const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

async function open(viewport, { lang = 'en', settings = {}, progress = {}, query = '' } = {}) {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: lang === 'sv' ? 'sv-SE' : 'en-US' });
  await ctx.addInitScript(([s, p]) => {
    localStorage.setItem('supersudoku.v1', JSON.stringify({
      settings: { language: s.lang, name: 'Ada', bubbles: true, ...s },
      progress: { introSeen: true, unlocked: 40, stats: { xp: 6120, stamina: 58, strength: 61 }, stars: { 1: 3, 2: 3, 3: 2, 4: 3, 5: 1, 6: 3, 7: 2, 8: 3, 9: 3, 10: 2, 11: 3, 12: 1, 13: 2, 14: 3 }, ...p },
    }));
  }, [{ lang, ...settings }, progress]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.warn('page error:', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.warn('console:', m.text()); } });
  await page.goto(url + '?skipintro=1' + query);
  await page.waitForFunction(() => window.__supersudoku && window.__supersudoku.screen, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  return { browser, page };
}

const shot = async (page, name, wait = 1200) => {
  if (only && !only.has(name)) return;
  await page.waitForTimeout(wait);
  await page.screenshot({ path: join(out, name + '.jpg'), type: 'jpeg', quality: 86 });
  console.log('wrote', name);
};

/** Start a match and replay moves without AI interference. */
async function match(page, o, moves = [], view = '2d') {
  await page.evaluate(async ([o, moves, view]) => {
    const app = window.__supersudoku;
    if (app.view !== view) await app.setView(view);
    app.startMatch(o);
    const m = app.match;
    m.seats.right.kind = 'human'; m.seats.left.kind = 'human';
    clearTimeout(m.timer);
    for (const mv of moves) { m.active = true; m.apply(mv, m.turnSeat); }
    clearTimeout(m.timer);
    m.seats.right.kind = 'ai'; m.seats.left.kind = o.type === 'demo' ? 'ai' : 'human';
    m.active = !m.g.winner;
    if (!m.g.winner) { app._cursor = -1; }
  }, [o, moves, view]);
}

const B = (s) => s; // readability

async function main() {
  // ---- title, English and Swedish
  {
    const { browser, page } = await open({ width: 1600, height: 900 });
    await shot(page, 'title', 2500);
    await page.evaluate(() => { const ui = document.querySelector('.flag:nth-child(2)'); ui && ui.click(); });
    await shot(page, 'title-sv', 1500);
    await browser.close();
  }
  // ---- campaign map and boss briefing
  {
    const { browser, page } = await open({ width: 1600, height: 900 }, { progress: { run: { difficulty: 'hard', level: 14, score: 6150, lives: 2, wins: 31, losses: 6, best: 13, seconds: 3600, started: Date.now(), startLevel: 1 } } });
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.campaign(window.__supersudoku); });
    await shot(page, 'campaign', 2000);
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.campaign(window.__supersudoku, { chapter: 3 }); UI.briefing(window.__supersudoku, 30); });
    await shot(page, 'briefing-boss', 2200);
    await browser.close();
  }
  // ---- games in 2D
  {
    const { browser, page } = await open({ width: 1600, height: 900 }, { settings: { theme: 'chalk', avatar: 'pixel' } });
    await match(page, { type: 'campaign', level: 2, difficulty: 'normal', practice: true, left: 'pixel', right: 'vinnie', scene: 'club', mood: 'day' }, [4, 0, 2, 6]);
    await page.evaluate(() => { const a = window.__supersudoku; a.board.setCursor(3); a.chars.right.setMood('surprised', 9); a.say('right', 'worried'); });
    await shot(page, 'game-classic', 2500);
    await match(page, { type: 'quick', variant: 'ultimate', difficulty: 'hard', left: 'fenn', right: 'macaw', scene: 'jungle', mood: 'day' }, [40, 36, 4, 42, 50, 72, 64, 30, 10, 31, 12, 39, 37, 32, 16]);
    await shot(page, 'game-ultimate', 2500);
    await page.evaluate(() => { const a = window.__supersudoku; a.store.settings.theme = 'notebook'; a.saveSettings(); });
    await match(page, { type: 'quick', variant: 'gomoku', difficulty: 'hard', left: 'rosa', right: 'purrkins', scene: 'livingroom', mood: 'night' }, [112, 113, 97, 127, 82, 67, 98, 96, 83, 128, 99, 84, 114, 130, 100, 115, 129]);
    await shot(page, 'game-gomoku', 2500);
    await page.evaluate(() => { const a = window.__supersudoku; a.store.settings.theme = 'neon'; a.saveSettings(); });
    await match(page, { type: 'quick', variant: 'connect4', difficulty: 'hard', left: 'pixel', right: 'conductor', scene: 'gameroom', mood: 'night' }, [3, 3, 4, 2, 5, 6, 2, 4, 3, 2, 4]);
    await shot(page, 'game-connect4', 3000);
    await browser.close();
  }
  // ---- 3D
  {
    const { browser, page } = await open({ width: 1600, height: 900 }, { settings: { theme: 'wood' } });
    await match(page, { type: 'quick', variant: 'qubic', difficulty: 'hard', left: 'sunny', right: 'lux', scene: 'lounge', mood: 'night' }, [21, 0, 42, 63, 22, 5, 26, 38, 25], '3d');
    await shot(page, 'game-qubic-3d', 4000);
    await page.evaluate(() => { const a = window.__supersudoku; a.store.settings.theme = 'candy'; a.saveSettings(); });
    await match(page, { type: 'quick', variant: 'connect4', difficulty: 'hard', left: 'rosa', right: 'sunny', scene: 'beach', mood: 'day' }, [3, 3, 4, 2, 5, 6, 2, 4, 3, 2, 4, 5], '3d');
    await shot(page, 'game-connect4-3d', 4000);
    await browser.close();
  }
  // ---- bosses
  {
    const { browser, page } = await open({ width: 1600, height: 900 }, { settings: { theme: 'chalk' } });
    for (const [lvl, scene, mood, moves] of [[10, 'woods', 'night', [4, 0, 8]], [20, 'beach', 'storm', [38, 37, 31]], [30, 'station', 'night', [40, 36, 4]], [40, 'lounge', 'cosmic', [112, 113, 97]]]) {
      const boss = { 10: 'golem', 20: 'noughtilus', 30: 'baron', 40: 'xoxo' }[lvl];
      const variant = { 10: 'classic', 20: 'connect4', 30: 'ultimate', 40: 'gomoku' }[lvl];
      await page.evaluate(([lvl, boss]) => { const a = window.__supersudoku; a.store.progress.seenFilms['boss-' + lvl] = true; }, [lvl, boss]);
      await match(page, { type: 'campaign', level: lvl, difficulty: 'hard', practice: true, left: 'pixel', right: boss, scene, mood }, moves.map((x) => x));
      await page.evaluate(([variant]) => { void variant; const a = window.__supersudoku; a.chars.right.setMood('taunt', 9); a.say('right', 'taunt'); }, [variant]);
      await shot(page, 'boss-' + boss, 2600);
    }
    await browser.close();
  }
  // ---- character and scene galleries (drawn in the page)
  {
    const { browser, page } = await open({ width: 1800, height: 820 });
    await page.evaluate(async () => {
      const { Character } = await import('./js/art/character.js');
      const { REGULAR, BOSSES } = await import('./js/art/characters.js');
      document.querySelector('#ui').hidden = true; document.querySelector('#hud').hidden = true;
      const cv = document.createElement('canvas');
      cv.width = 1800; cv.height = 820; Object.assign(cv.style, { position: 'fixed', inset: '0', zIndex: 50 });
      document.body.append(cv);
      const x = cv.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 820); g.addColorStop(0, '#2b2340'); g.addColorStop(1, '#120e1c');
      x.fillStyle = g; x.fillRect(0, 0, 1800, 820);
      const moods = ['happy', 'taunt', 'idle', 'surprised', 'win', 'think', 'happy', 'taunt', 'idle', 'happy'];
      REGULAR.forEach((id, i) => { const c = new Character(id); c.s.t = 2 + i; c.s.mood = moods[i]; c.s.moodT = 3; c.draw(x, 95 + i * 179, 800, 360); });
      window.__gal = { cv, x, Character, BOSSES };
    });
    await shot(page, 'characters', 500);
    await page.evaluate(() => {
      const { x, Character, BOSSES } = window.__gal;
      const g = x.createLinearGradient(0, 0, 0, 820); g.addColorStop(0, '#3a1830'); g.addColorStop(1, '#0c0710');
      x.fillStyle = g; x.fillRect(0, 0, 1800, 820);
      BOSSES.forEach((id, i) => { const c = new Character(id); c.s.t = 3 + i; c.s.mood = 'taunt'; c.s.moodT = 3; c.draw(x, 230 + i * 450, 800, 640); });
    });
    await shot(page, 'bosses', 500);
    await page.evaluate(async () => {
      const { SCENES, SCENE_IDS } = await import('./js/art/scenes.js');
      const { x } = window.__gal;
      x.fillStyle = '#0c0a12'; x.fillRect(0, 0, 1800, 820);
      const w = 356, h = 400;
      SCENE_IDS.forEach((id, i) => {
        const c = document.createElement('canvas'); c.width = 712; c.height = 800;
        const cx = c.getContext('2d'); cx.scale(2, 2);
        SCENES[id].drawBack(cx, w, h, { mood: 'day', seed: 3, quality: 2 }); SCENES[id].drawAnim?.(cx, w, h, 2, { mood: 'day', seed: 3, quality: 2 });
        x.drawImage(c, 4 + (i % 5) * 359, 6 + Math.floor(i / 5) * 408, w, h);
      });
    });
    await shot(page, 'scenes', 500);
    await browser.close();
  }
  // ---- menus
  {
    const { browser, page } = await open({ width: 1600, height: 900 });
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.settings(window.__supersudoku, { tab: 'display' }); });
    await shot(page, 'settings', 2000);
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.help(window.__supersudoku, { tab: 'variants' }); });
    await shot(page, 'help', 2000);
    // six sample runs so the list is not empty (the server accepts six submissions a minute per address)
    await page.evaluate(async () => {
      const runs = [['Greta', 'insane', 31, 0.95], ['Hugo', 'super-hard', 27, 0.9], ['Ada', 'hard', 24, 0.92], ['Femi', 'normal', 40, 0.8],
        ['Björn', 'hard', 18, 0.85], ['Chen', 'normal', 22, 0.9]];
      const mult = { 'super-easy': 0.5, easy: 0.75, normal: 1, hard: 1.5, 'super-hard': 2, insane: 3 };
      for (const [name, difficulty, level, f] of runs) {
        let max = 0;
        for (let l = 1; l <= level; l++) max += Math.round(mult[difficulty] * ((100 + 20 * l) * (l % 10 === 0 ? 2 : 1) + 25 * 6 + 100));
        await fetch('api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, difficulty, level, startLevel: 1, score: Math.floor(max * f * 0.9), wins: level + 2, losses: 3, seconds: level * 95 }) }).catch(() => {});
      }
    });
    await page.evaluate(async () => { const UI = await import('./js/ui.js'); UI.scores(window.__supersudoku, {}); });
    await shot(page, 'top10', 2000);
    await browser.close();
  }
  // ---- demo, phone, tablet and 4K TV
  {
    const { browser, page } = await open({ width: 1600, height: 900 }, { query: '&demo=1' });
    await shot(page, 'demo', 9000);
    await browser.close();
  }
  {
    const { browser, page } = await open({ width: 390, height: 844 }, { settings: { theme: 'marker' } });
    await shot(page, 'phone-title', 1500);
    await match(page, { type: 'quick', variant: 'connect4', difficulty: 'normal', left: 'sunny', right: 'fenn', scene: 'woods', mood: 'day' }, [3, 3, 4, 2, 5]);
    await shot(page, 'phone-game', 2500);
    await browser.close();
  }
  {
    const { browser, page } = await open({ width: 3840, height: 2160 }, { settings: { theme: 'chalk' } });
    await match(page, { type: 'campaign', level: 17, difficulty: 'hard', practice: true, left: 'conductor', right: 'sunny', scene: 'beach', mood: 'day' }, [38, 37, 31, 30]);
    await shot(page, 'tv-4k', 3000);
    await browser.close();
  }
  // ---- films
  {
    const { browser, page } = await open({ width: 1600, height: 900 });
    for (const [film, at] of [['intro', 6000], ['boss-40', 7000]]) {
      await page.evaluate((f) => { window.__supersudoku.film(f); }, film);
      await shot(page, 'film-' + film, at);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(800);
    }
    await browser.close();
  }
  if (errors.length) { console.error(`${errors.length} page error(s)`); process.exit(1); }
}

main().catch((e) => { console.error(e); process.exit(1); });
void B;
