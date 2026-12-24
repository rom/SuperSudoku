#!/usr/bin/env node
// Takes the README screenshots (docs/images/*.jpg) from a running server and
// doubles as an end-to-end smoke test (exits non-zero on page errors).
//
//   ./bin/supersudoku -port 8080 -sandbox=false -data-dir /tmp/ss &
//   node scripts/screenshots.mjs [http://localhost:8080/] [name,name,...]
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

const url = (process.argv[2] || 'http://localhost:8080/').replace(/\/?$/, '/');
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'images');
mkdirSync(out, { recursive: true });
const errors = [];
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

const STARS = Object.fromEntries(Array.from({ length: 23 }, (_, i) => [i + 1, [3, 3, 2, 3, 1, 3, 2][i % 7]]));

async function open(viewport, { lang = 'en', settings = {}, progress = {}, query = '', scale = 1 } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, locale: lang === 'sv' ? 'sv-SE' : 'en-US' });
  await ctx.addInitScript(([s, p]) => {
    localStorage.setItem('supersudoku.v1', JSON.stringify({
      settings: { name: 'Ada', bubbles: true, skipIntro: true, ...s },
      progress: { introSeen: true, unlocked: 24, stars: p.stars, ...p },
    }));
  }, [{ language: lang, ...settings }, { stars: STARS, ...progress }]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.warn('page error:', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.warn('console:', m.text()); } });
  await page.goto(url + query);
  await page.waitForFunction(() => window.__supersudoku && window.__supersudoku.screen, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  return { ctx, page };
}

const want = (name) => !only || only.has(name);
async function shot(page, name, wait = 1200) {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: join(out, name + '.jpg'), type: 'jpeg', quality: 86 });
  console.log('wrote', name);
}

/** Start a free-play puzzle and fill in some correct digits and notes, like a game in progress. */
async function freeGame(page, o, { fill = 0.35, notes = 4, wrong = false } = {}) {
  await page.evaluate(async ([o, fill, notes, wrong]) => {
    const app = window.__supersudoku;
    await app.startFree(o);
    const s = app.game.s;
    const empty = [...s.values.keys()].filter((i) => !s.values[i]);
    // deterministic "random" order
    empty.sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101));
    const k = Math.floor(empty.length * fill);
    for (const i of empty.slice(0, k)) s.place(i, s.solution[i]);
    const rest = empty.slice(k);
    for (const i of rest.slice(0, notes)) { const c = s.candidates(i); for (let d = 1; d <= s.n; d++) if (c & (1 << (d - 1))) s.toggleNote(i, d); }
    if (wrong && rest.length > notes) { const i = rest[notes]; s.place(i, (s.solution[i] % s.n) + 1); }
    app.board.sel = rest[0] ?? 0; app.board.cursor = true;
    app.game.seconds = 263;
  }, [o, fill, notes, wrong]);
}

async function main() {
  // ---- title screens and menus
  if (['title', 'title-sv', 'campaign', 'freeplay', 'settings', 'help', 'top10'].some(want)) {
    const { ctx, page } = await open({ width: 1600, height: 900 });
    if (want('title')) await shot(page, 'title', 1500);
    if (want('campaign')) { await page.click('text=Campaign'); await shot(page, 'campaign'); await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    if (want('freeplay')) { await page.click('text=Free play'); await page.click('text=Killer'); await shot(page, 'freeplay'); await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    if (want('settings')) { await page.click('text=Settings'); await page.click('text=Display'); await shot(page, 'settings'); await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    if (want('help')) { await page.click('text=Help'); await page.click('text=Variants'); await shot(page, 'help'); await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    if (want('top10')) {
      await page.evaluate(async () => {
        const names = ['Ada', 'Kenji', 'Saga', 'Hiro', 'Elsa']; // stays under the default 6 submissions per minute
        for (let i = 0; i < names.length; i++) {
          const level = 40 - i * 4, sec = 40 * 600;
          await fetch('api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: names[i], score: 30000 - i * 3100, difficulty: 'normal', startLevel: 1, level, seconds: sec, wins: level, losses: i }) });
        }
      });
      await page.click('text=Top 10'); await page.click('.tabs >> text=Normal').catch(() => {}); await shot(page, 'top10');
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    }
    if (want('title-sv')) { await page.click('#lang-flags [lang=sv]'); await shot(page, 'title-sv', 1200); }
    await ctx.close();
  }

  // ---- games in progress (landscape)
  const games = [
    ['game-classic', { variant: 'classic', difficulty: 'normal', ruleset: 'standard', scene: 'garden', seed: 101 }, { wrong: true }],
    ['game-killer', { variant: 'killer', difficulty: 'normal', ruleset: 'standard', scene: 'livingroom', seed: 7 }, { fill: 0.3 }],
    ['game-jigsaw', { variant: 'jigsaw', difficulty: 'hard', ruleset: 'zen', scene: 'gameroom', seed: 3 }, {}],
    ['game-mega16', { variant: 'mega16', difficulty: 'easy', ruleset: 'paper', scene: 'castle', seed: 5 }, { fill: 0.25, notes: 0 }],
    ['game-windoku', { variant: 'windoku', difficulty: 'normal', ruleset: 'standard', scene: 'beach', seed: 9 }, {}],
    ['game-evenodd', { variant: 'evenodd', difficulty: 'hard', ruleset: 'timeattack', scene: 'lounge', seed: 4 }, {}],
  ];
  for (const [name, o, f] of games) {
    if (!want(name)) continue;
    const { ctx, page } = await open({ width: 1600, height: 900 });
    await freeGame(page, o, f);
    await shot(page, name, 2500);
    await ctx.close();
  }

  // ---- boss level: race bar and the boss as host
  if (want('boss')) {
    const { ctx, page } = await open({ width: 1600, height: 900 }, { progress: { unlocked: 40 } });
    await page.evaluate(async () => { const app = window.__supersudoku; app.newRun(20, 'hard'); await app.startLevel(20); app.game.bossProgress = 0.42; app.game.seconds = 300; });
    await shot(page, 'boss', 3000);
    await ctx.close();
  }

  // ---- films
  for (const [name, id, t] of [['film-intro', 'intro', 24.5], ['film-boss', 'boss40', 7.5], ['film-clear', 'clear', 2.6]]) {
    if (!want(name)) continue;
    const { ctx, page } = await open({ width: 1600, height: 900 });
    await page.evaluate(async ([id, t]) => {
      const { renderFilmFrame } = await import('./js/cinema.js');
      const c = document.getElementById('film');
      c.hidden = false;
      document.body.classList.add('filming');
      renderFilmFrame(c, id, { level: 7, lang: 'en', quality: 2 }, t);
    }, [id, t]);
    await shot(page, name, 800);
    await ctx.close();
  }

  // ---- demo mode
  if (want('demo')) {
    const { ctx, page } = await open({ width: 1600, height: 900 }, { query: '?demo' });
    await shot(page, 'demo', 9000);
    await ctx.close();
  }

  // ---- phone and tablet portrait, Swedish
  if (want('phone')) {
    const { ctx, page } = await open({ width: 390, height: 844 }, { lang: 'sv', scale: 2 });
    await freeGame(page, { variant: 'classic', difficulty: 'easy', ruleset: 'standard', scene: 'beach', seed: 21 }, {});
    await shot(page, 'phone', 2500);
    await ctx.close();
  }
  if (want('phone-title')) {
    const { ctx, page } = await open({ width: 390, height: 844 }, { lang: 'sv', scale: 2 });
    await shot(page, 'phone-title', 1500);
    await ctx.close();
  }
  if (want('tablet')) {
    const { ctx, page } = await open({ width: 820, height: 1180 });
    await freeGame(page, { variant: 'diagonal', difficulty: 'normal', ruleset: 'standard', scene: 'castle', seed: 2 }, {});
    await shot(page, 'tablet', 2500);
    await ctx.close();
  }
  // ---- 4K TV (saved at full size)
  if (want('tv')) {
    const { ctx, page } = await open({ width: 3840, height: 2160 });
    await freeGame(page, { variant: 'antiknight', difficulty: 'hard', ruleset: 'standard', scene: 'garden', seed: 12 }, {});
    await shot(page, 'tv', 3500);
    await ctx.close();
  }

  // ---- arcade launcher cover (960×600), saved next to the catalog entry
  if (want('cover')) {
    const { ctx, page } = await open({ width: 960, height: 600 });
    await freeGame(page, { variant: 'classic', difficulty: 'normal', ruleset: 'zen', scene: 'garden', seed: 42 }, { fill: 0.3, notes: 0 });
    await page.evaluate(() => { document.querySelector('#hud').style.visibility = 'hidden'; document.querySelector('#bubbles').style.visibility = 'hidden'; window.__supersudoku.board.cursor = false; });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(out, '..', '..', 'deploy', 'arcade', 'supersudoku.jpg'), type: 'jpeg', quality: 88 });
    console.log('wrote cover');
    await ctx.close();
  }

  await browser.close();
  if (errors.length) { console.error(`${errors.length} page error(s)`); process.exit(1); }
}

main().catch(async (e) => { console.error(e); await browser.close(); process.exit(1); });
