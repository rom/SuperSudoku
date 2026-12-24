// DOM user interface: screens, dialogs, HUD, number pad, speech bubbles.
// Built with a tiny element helper; all text goes through i18n.
import { t, tr, getLanguage, LANGS, num, dateFmt } from './i18n.js';
import { VARIANTS, FAMILIES, symbol, dailyVariant } from './sudoku.js';
import * as C from './campaign.js';
import { CHARACTERS } from './art/characters.js';
import { Character } from './art/character.js';
import { SCENES, SCENE_IDS } from './art/scenes.js';
import { THEMES, THEME_IDS } from './themes.js';
import { ACTIONS, DEFAULT_KEYS } from './store.js';
import { keyLabel } from './input.js';
import { framed } from './arcade.js';
import { showFlags } from './langflags.js';

const $ = (s, r = document) => r.querySelector(s);

/** Element builder: h('div.card#id', {onclick, class, ...}, children...) */
export function h(tag, attrs, ...kids) {
  const m = tag.trim().replace(/\s+/g, '.').match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
  if (!m) throw new Error('h: bad tag ' + tag);
  const el = document.createElement(m[1] || 'div');
  for (const p of (m[2] || '').match(/[.#][\w-]+/g) || []) { if (p[0] === '.') el.classList.add(p.slice(1)); else el.id = p.slice(1); }
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}
const svgNS = 'http://www.w3.org/2000/svg';
function svg(markup, cls) {
  const d = new DOMParser().parseFromString(`<svg xmlns="${svgNS}" ${markup}</svg>`, 'image/svg+xml').documentElement;
  if (cls) d.setAttribute('class', cls);
  return document.importNode(d, true);
}

const FLAGS = {
  en: 'viewBox="0 0 60 36"><clipPath id="fe"><rect width="60" height="36" rx="4"/></clipPath><g clip-path="url(#fe)"><rect width="60" height="36" fill="#012169"/><path d="M0,0 60,36M60,0 0,36" stroke="#fff" stroke-width="7"/><path d="M0,0 60,36M60,0 0,36" stroke="#C8102E" stroke-width="3"/><path d="M30,0v36M0,18h60" stroke="#fff" stroke-width="11"/><path d="M30,0v36M0,18h60" stroke="#C8102E" stroke-width="6"/></g>',
  sv: 'viewBox="0 0 60 36"><clipPath id="fs"><rect width="60" height="36" rx="4"/></clipPath><g clip-path="url(#fs)"><rect width="60" height="36" fill="#006AA7"/><path d="M0,18h60M22,0v36" stroke="#FECC00" stroke-width="7"/></g>',
};

export const flagSVG = (l) => `<svg ${FLAGS[l]}</svg>`;

/** Language flag buttons in the settings. */
function flags(app) {
  return h('div.flags.big', { role: 'group', 'aria-label': t('settings.language') },
    LANGS.map((l) => h('button.flag' + (getLanguage() === l ? '.on' : ''), {
      title: t('lang.' + l), 'aria-label': t('lang.' + l), 'aria-pressed': String(getLanguage() === l),
      onclick: () => app.setLanguage(l),
    }, svg(FLAGS[l]), h('span', t('lang.short.' + l)))));
}

// ------------------------------------------------------------ screens and dialogs

let current = null;
let dialogs = [];
const root = () => $('#ui');

function mount(app, name, build, opts = {}) {
  current = { name, build, opts };
  // leaving a finished game for any menu clears the board, HUD and pad
  if (app.game && app.game.over && name !== 'game') app.endGameView();
  app.screen = name;
  const r = root();
  r.replaceChildren();
  dialogs = [];
  const el = build(app, opts);
  el.classList.add('screen', 'screen-' + name);
  r.append(el);
  showFlags(name !== 'game');
  focusFirst(el);
}
function focusFirst(el) {
  requestAnimationFrame(() => {
    const f = el.querySelector('[autofocus]') || el.querySelector('button:not([disabled]), input, select');
    if (f && !app0?.touch) f.focus({ preventScroll: true });
  });
}
let app0 = null;

/** Re-render after a language change. */
export function refresh(app) {
  if (current) {
    const d = dialogs[dialogs.length - 1];
    mount(app, current.name, current.build, current.opts);
    d?.reopen();
  }
  if (app.game) { hud(app); pad(app); }
}

/** reopen shows the dialog again (after a change of language). */
export function dialog(app, cls, content, { onClose, reopen, closable = true }) {
  const back = h('div.dialog-back', { onclick: (e) => { if (e.target === back && closable) closeDialog(); } });
  const d = h('div.dialog.' + cls, { role: 'dialog', 'aria-modal': 'true' }, content);
  back.append(d);
  root().append(back);
  dialogs.push({ el: back, onClose, reopen, closable });
  showFlags(true);
  focusFirst(d);
  app.sfx('open');
  return d;
}
export function closeDialog(silent = false) {
  const d = dialogs.pop();
  if (!d) return false;
  showFlags(dialogs.length > 0 || current?.name !== 'game');
  d.el.classList.add('closing');
  setTimeout(() => d.el.remove(), 160);
  if (!silent && typeof d.onClose === 'function') d.onClose();
  return true;
}
export const hasDialog = () => dialogs.length > 0;
export const topDialogClosable = () => dialogs.length > 0 && dialogs[dialogs.length - 1].closable;

/** Arrow-key navigation between focusable controls in menus. */
export function menuNav(app, a) {
  if (!['up', 'down', 'left', 'right', 'pause'].includes(a)) return false;
  if (a === 'pause') {
    if (hasDialog()) { if (topDialogClosable()) { closeDialog(); app.sfx('close'); } return true; }
    if (current && current.name !== 'title' && current.name !== 'game') { app.sfx('close'); title(app); return true; }
    return false;
  }
  const scope = dialogs.length ? dialogs[dialogs.length - 1].el : root();
  const els = [...scope.querySelectorAll('button:not([disabled]), input, select')].filter((e) => e.offsetParent !== null);
  if (!els.length) return true;
  const i = els.indexOf(document.activeElement);
  if (i < 0) { els[0].focus(); return true; }
  const cur = els[i].getBoundingClientRect();
  const dir = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[a];
  let best = null, bd = Infinity;
  for (const e of els) {
    if (e === els[i]) continue;
    const r = e.getBoundingClientRect();
    const dx = (r.left + r.width / 2) - (cur.left + cur.width / 2), dy = (r.top + r.height / 2) - (cur.top + cur.height / 2);
    const along = dx * dir[0] + dy * dir[1];
    if (along <= 2) continue;
    const across = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
    const d = along + across * 2.2;
    if (d < bd) { bd = d; best = e; }
  }
  if (!best && (a === 'down' || a === 'right')) best = els[(i + 1) % els.length];
  if (!best && (a === 'up' || a === 'left')) best = els[(i - 1 + els.length) % els.length];
  if (best) { best.focus(); app.sfx('hover'); }
  return true;
}

// ------------------------------------------------------------ small controls

function btn(label, onclick, opts = {}) {
  return h('button.btn' + (opts.cls ? '.' + opts.cls : ''), { onclick, title: opts.title, autofocus: opts.autofocus, disabled: opts.disabled, 'aria-label': opts.aria },
    opts.icon ? h('span.ico', opts.icon) : null, label ? h('span.lbl', label) : null, opts.sub ? h('small', opts.sub) : null);
}
function header(app, text, back = () => title(app)) {
  return h('header.bar', btn('', () => { app.sfx('close'); back(); }, { icon: '‹', cls: 'back', aria: t('ui.back'), title: t('ui.back') }), h('h2', text));
}
function seg(options, value, onchange, cls = '') {
  return h('div.seg' + (cls ? '.' + cls : ''), { role: 'radiogroup' }, options.map(([v, label, sub]) =>
    h('button' + (v === value ? '.on' : ''), { role: 'radio', 'aria-checked': String(v === value), onclick: (e) => { onchange(v); const p = e.currentTarget.parentNode; [...p.children].forEach((c) => { c.classList.toggle('on', c === e.currentTarget); c.setAttribute('aria-checked', String(c === e.currentTarget)); }); } }, label, sub ? h('small', sub) : null)));
}
function row(label, control, hint) { return h('div.row', h('label', label, hint ? h('small', hint) : null), h('div.ctl', control)); }
function range(min, max, step, value, onchange, fmt = (v) => Math.round(v * 100) + '%') {
  const out = h('output', fmt(value));
  return h('span.range', h('input', { type: 'range', min, max, step, value, oninput: (e) => { onchange(+e.target.value); out.textContent = fmt(+e.target.value); } }), out);
}
function toggle(on, onchange) {
  const b = h('button.toggle' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': String(on), onclick: () => { on = !on; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); onchange(on); } }, h('i'));
  return b;
}
function color(value, onchange, fallback) {
  const ok = /^#[0-9a-f]{6}$/i.test(value);
  return h('span.color', h('input', { type: 'color', value: ok ? value : fallback, oninput: (e) => onchange(e.target.value) }),
    btn(t('settings.reset'), (e) => { onchange(''); e.currentTarget.previousSibling.value = fallback; }, { cls: 'small' }));
}

/** A character portrait drawn into a small canvas. */
export function portrait(id, size = 96, mood = 'happy') {
  const c = h('canvas.portrait', { width: size * 2, height: size * 2, style: { width: size + 'px', height: size + 'px' } });
  const ch = new Character(id, { quality: 2 });
  ch.setMood(mood); ch.update(0.6); ch.s.blink = 0;
  const x = c.getContext('2d');
  const art = ch.art;
  const g = x.createRadialGradient(size, size * 0.8, size * 0.2, size, size, size);
  g.addColorStop(0, '#fff8ea'); g.addColorStop(1, art.color || '#c33');
  x.fillStyle = g; x.beginPath(); x.arc(size, size, size, 0, Math.PI * 2); x.fill();
  ch.portrait(x, size, size, size * 0.96);
  return c;
}

/** Mini drawing of a variant's grid (for menus). */
export function variantIcon(id, size = 64) {
  const n = VARIANTS[id].n;
  const c = h('canvas.vicon', { width: size * 2, height: size * 2, style: { width: size + 'px', height: size + 'px' } });
  const x = c.getContext('2d'); x.scale(2, 2);
  const cs = (size - 4) / n, o = 2;
  x.fillStyle = '#f8f1e1'; x.fillRect(o, o, size - 4, size - 4);
  const box = { 4: [2, 2], 6: [3, 2], 9: [3, 3], 12: [4, 3], 16: [4, 4] }[n];
  if (id.startsWith('jigsaw')) {
    const cols = ['#f9d9cf', '#d8ecd2', '#d5e2f3', '#f5e7bd', '#e7d7ef', '#cfeae8', '#f4d6e2', '#e3e9c9', '#e9dccb'];
    for (let i = 0; i < n * n; i++) { const r = Math.floor(((i % n) + Math.floor(i / n) * 1.7 + Math.sin(i) * 1.3) / (n / Math.sqrt(n) + 0.4)) % n; x.fillStyle = cols[(r + 9) % cols.length]; x.fillRect(o + (i % n) * cs, o + Math.floor(i / n) * cs, cs + 0.3, cs + 0.3); }
  }
  x.fillStyle = 'rgba(226,72,61,0.22)';
  if (id === 'diagonal') for (let i = 0; i < n; i++) { x.fillRect(o + i * cs, o + i * cs, cs, cs); x.fillRect(o + (n - 1 - i) * cs, o + i * cs, cs, cs); }
  if (id === 'windoku') for (const [a, b] of [[1, 1], [1, 5], [5, 1], [5, 5]]) x.fillRect(o + b * cs, o + a * cs, cs * 3, cs * 3);
  if (id === 'centerdot') for (let by = 0; by < 3; by++) for (let bx = 0; bx < 3; bx++) { x.beginPath(); x.arc(o + (bx * 3 + 1.5) * cs, o + (by * 3 + 1.5) * cs, cs * 0.4, 0, 7); x.fill(); }
  if (id === 'evenodd') { x.fillStyle = 'rgba(90,70,50,0.25)'; for (let i = 0; i < n * n; i += 3) { if ((i * 7) % 5 < 2) x.fillRect(o + (i % n) * cs + cs * 0.15, o + Math.floor(i / n) * cs + cs * 0.15, cs * 0.7, cs * 0.7); } }
  if (id === 'antiknight' || id === 'antiking') {
    x.strokeStyle = '#e2483d'; x.lineWidth = 1.4; const cx = o + 4.5 * cs, cy = o + 4.5 * cs;
    const mv = id === 'antiknight' ? [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] : [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [1, 0], [0, -1], [-1, 0]];
    for (const [a, b] of mv) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + b * cs, cy + a * cs); x.stroke(); }
  }
  x.strokeStyle = 'rgba(60,40,30,0.35)'; x.lineWidth = 0.6;
  for (let k = 1; k < n; k++) { x.beginPath(); x.moveTo(o + k * cs, o); x.lineTo(o + k * cs, o + n * cs); x.moveTo(o, o + k * cs); x.lineTo(o + n * cs, o + k * cs); x.stroke(); }
  x.strokeStyle = '#2a1a10'; x.lineWidth = 1.4;
  if (!id.startsWith('jigsaw')) for (let k = 0; k <= n; k++) {
    if (k % box[0] === 0) { x.beginPath(); x.moveTo(o + k * cs, o); x.lineTo(o + k * cs, o + n * cs); x.stroke(); }
    if (k % box[1] === 0) { x.beginPath(); x.moveTo(o, o + k * cs); x.lineTo(o + n * cs, o + k * cs); x.stroke(); }
  } else x.strokeRect(o, o, n * cs, n * cs);
  if (id.startsWith('killer')) { x.setLineDash([2, 2]); x.strokeStyle = '#6d4930'; x.lineWidth = 0.8; x.strokeRect(o + cs * 0.15, o + cs * 0.15, cs * 1.7, cs * 0.7); x.strokeRect(o + cs * 2.15, o + cs * 0.15, cs * 0.7, cs * 1.7); x.strokeRect(o + cs * 3.15, o + cs * 1.15, cs * 1.7, cs * 1.7); x.setLineDash([]); }
  return c;
}

export const variantName = (id) => t('variant.' + id);

// ------------------------------------------------------------ title

export function title(app) {
  app0 = app;
  app.showTitleScene();
  mount(app, 'title', () => {
    const run = app.store.progress.run;
    return h('div.title',
      h('div.logo', h('div.kanji', '数独'), h('h1', h('span.super', 'Super'), h('span.sudoku', 'Sudoku')), h('p.tag', t('title.tagline'))),
      h('nav.menu',
        btn(run ? t('menu.continue') : t('menu.campaign'), () => { app.sfx('select'); campaign(app); }, { autofocus: true, icon: '⛩', cls: 'primary', sub: run ? t('menu.runAt', { level: run.level, difficulty: t('difficulty.' + run.difficulty) }) : t('menu.campaignSub') }),
        btn(t('menu.free'), () => { app.sfx('select'); freePlay(app); }, { icon: '✎', sub: t('menu.freeSub') }),
        btn(t('menu.daily'), () => { app.sfx('select'); app.startDaily(); }, { icon: '☀', sub: variantName(dailyVariant()) }),
        h('div.menu-row',
          btn(t('menu.scores'), () => { app.sfx('select'); scores(app); }, { icon: '🏆' }),
          btn(t('menu.settings'), () => { app.sfx('select'); settings(app); }, { icon: '⚙' }),
          btn(t('menu.help'), () => { app.sfx('select'); help(app); }, { icon: '?' }),
          btn(t('menu.demo'), () => { app.sfx('select'); app.startDemo(); }, { icon: '▶' })),
        btn(t('menu.intro'), () => { app.sfx('select'); app.playFilm('intro'); }, { icon: '🎬', cls: 'ghost' }),
        (framed || app.cfg.exitUrl) ? btn(framed ? t('menu.exitArcade') : t('menu.exit'), () => app.exit(), { icon: '⏏', cls: 'ghost' }) : null,
      ),
      h('footer.version', 'v' + (app.cfg.version || 'dev')));
  });
}

// ------------------------------------------------------------ campaign

const CHAPTERS = ['spring', 'summer', 'autumn', 'winter'];
export function campaign(app) {
  app.stage.set('castle', 'day', 5, 'spring');
  mount(app, 'campaign', () => {
    const p = app.store.progress, run = p.run;
    const unlocked = Math.max(p.unlocked, app.cfg.unlockAll ? 40 : 1);
    const wrap = h('div.campaign');
    wrap.append(header(app, t('campaign.title')));
    const top = h('div.run-info');
    if (run) {
      top.append(h('div.run-stats',
        h('b', t('campaign.runScore', { score: num(run.score) })), h('span', t('difficulty.' + run.difficulty)), h('span', t('campaign.levelOf', { level: run.level }))),
      btn(t('campaign.play', { level: run.level }), () => briefing(app, run.level), { cls: 'primary', autofocus: true, icon: '▶' }),
      btn(t('campaign.endRun'), () => confirmEndRun(app), { cls: 'ghost' }));
    } else {
      top.append(h('p', t('campaign.pick')));
    }
    wrap.append(top);
    const grid = h('div.chapters');
    CHAPTERS.forEach((season, ci) => {
      const ch = h('section.chapter.' + season, h('h3', h('span.season', t('season.' + season)), ' · ', t('campaign.chapter' + (ci + 1))));
      const levels = h('div.levels');
      for (let n = ci * 10 + 1; n <= ci * 10 + 10; n++) {
        const L = C.LEVELS[n - 1];
        const locked = n > unlocked;
        const stars = p.stars[n] || 0;
        const cur = run && run.level === n;
        levels.append(h('button.level' + (L.boss ? '.boss' : '') + (locked ? '.locked' : '') + (cur ? '.current' : ''), {
          disabled: locked || (run && n !== run.level),
          title: `${n}: ${tr(SCENES[L.scene].name)} · ${variantName(L.variant)}`,
          onclick: () => { app.sfx('select'); if (run) briefing(app, n); else newRun(app, n); },
        }, h('span.n', String(n)), h('span.v', variantName(L.variant)), L.boss ? h('span.b', tr(CHARACTERS[L.host].name)) : null,
        h('span.stars', '★'.repeat(stars) + '☆'.repeat(3 - stars))));
      }
      ch.append(levels);
      grid.append(ch);
    });
    wrap.append(grid);
    return wrap;
  });
}

function newRun(app, level, diff = app.store.settings.difficulty) {
  const d = dialog(app, 'newrun', [
    h('h3', t('campaign.newRun')),
    h('p', t('campaign.newRunText', { level })),
    row(t('settings.difficulty'), seg(C.DIFFICULTIES.map((x) => [x, t('difficulty.' + x)]), diff, (v) => { diff = v; }, 'wrap')),
    h('p.small', t('campaign.heartsInfo')),
    h('div.actions',
      btn(t('ui.cancel'), () => closeDialog(), { cls: 'ghost' }),
      btn(t('campaign.start'), () => { closeDialog(true); app.newRun(level, diff); briefing(app, level); }, { cls: 'primary', autofocus: true })),
  ], { reopen: () => newRun(app, level, diff) });
  return d;
}

function confirmEndRun(app) {
  dialog(app, 'confirm', [
    h('h3', t('campaign.endRun')), h('p', t('campaign.endRunText')),
    h('div.actions', btn(t('ui.cancel'), () => closeDialog(), { cls: 'ghost', autofocus: true }),
      btn(t('campaign.endRunYes'), () => { closeDialog(true); app.endRun(); }, { cls: 'danger' })),
  ], { reopen: () => confirmEndRun(app) });
}

export function briefing(app, n) {
  const L = C.LEVELS[n - 1];
  app.stage.set(L.scene, L.mood, L.seed, L.season);
  app.setCast(L.host);
  mount(app, 'briefing', () => {
    const ch = CHARACTERS[L.host];
    const run = app.store.progress.run;
    const diff = run ? run.difficulty : app.store.settings.difficulty;
    return h('div.briefing',
      header(app, t('campaign.level', { n }), () => campaign(app)),
      h('div.card',
        h('div.who', portrait(L.host, 110, L.boss ? 'taunt' : 'happy'),
          h('div', h('h3', tr(ch.name)), h('p.sub', tr(ch.title)), h('p.bio', tr(ch.bio)))),
        h('div.facts',
          h('div', h('small', t('ui.scene')), h('b', tr(SCENES[L.scene].name)), ' · ', t('season.' + L.season)),
          h('div', h('small', t('ui.variant')), h('b', variantName(L.variant))),
          h('div', h('small', t('ui.difficulty')), h('b', t('difficulty.' + C.DIFFICULTIES[C.levelGrade(L, diff)]))),
          L.boss ? h('div.bossnote', t('campaign.bossRule', { name: tr(ch.name) })) : null),
        h('div.vrule', variantIcon(L.variant, 72), h('p', t('rules.' + L.variant))),
        h('div.actions',
          btn(t('campaign.go'), () => { app.sfx('start'); app.startLevel(n); }, { cls: 'primary', autofocus: true, icon: '▶' }))));
  });
}

// ------------------------------------------------------------ free play

export function freePlay(app) {
  const st = app.store.settings;
  let variant = st.variant, diff = st.difficulty, rules = st.ruleset, scene = st.scenario;
  app.stage.set('gameroom', 'day', 2, 'summer');
  app.setCast('tanuki');
  mount(app, 'free', () => {
    const info = h('p.vinfo', t('rules.' + variant));
    const vgrid = h('div.variants');
    for (const [fam, ids] of Object.entries(FAMILIES)) {
      vgrid.append(h('h4', t('family.' + fam)));
      const g = h('div.vgrid');
      for (const id of ids) {
        g.append(h('button.variant' + (id === variant ? '.on' : ''), {
          onclick: (e) => { variant = id; vgrid.querySelectorAll('.variant').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); info.textContent = t('rules.' + id); app.sfx('select'); },
        }, variantIcon(id, 56), h('span', variantName(id)), h('small', VARIANTS[id].n + '×' + VARIANTS[id].n)));
      }
      vgrid.append(g);
    }
    return h('div.free',
      header(app, t('menu.free')),
      h('div.cols',
        h('div.col', vgrid, info),
        h('div.col.opts',
          row(t('ui.difficulty'), seg(C.DIFFICULTIES.map((x) => [x, t('difficulty.' + x)]), diff, (v) => { diff = v; }, 'wrap')),
          row(t('ui.ruleset'), seg(['standard', 'paper', 'zen', 'timeattack'].map((x) => [x, t('ruleset.' + x)]), rules, (v) => { rules = v; }, 'wrap'), t('ruleset.hint')),
          row(t('ui.scene'), h('select', { onchange: (e) => { scene = e.target.value; } },
            ['auto', ...SCENE_IDS].map((id) => h('option', { value: id, selected: id === scene }, id === 'auto' ? t('ui.auto') : tr(SCENES[id].name))))),
          app.store.progress.saved ? btn(t('free.resume'), () => app.resumeSaved(), { icon: '↺' }) : null,
          h('div.actions', btn(t('free.start'), () => {
            Object.assign(st, { variant, difficulty: diff, ruleset: rules, scenario: scene }); app.store.save();
            app.sfx('start'); app.startFree({ variant, difficulty: diff, ruleset: rules, scene });
          }, { cls: 'primary', icon: '▶', autofocus: true })))));
  });
}

// ------------------------------------------------------------ in-game HUD and number pad

let hudEl = null, padEl = null;
export function hud(app) {
  const g = app.game;
  if (!g) return;
  if (hudEl) hudEl.remove();
  const label = g.mode === 'campaign' ? t('campaign.level', { n: g.level.n }) : g.mode === 'daily' ? t('menu.daily') : g.mode === 'demo' ? 'DEMO' : t('menu.free');
  hudEl = h('div.hud',
    h('div.left',
      btn('', () => app.pause(), { icon: '☰', cls: 'icon', aria: t('ui.pause'), title: t('ui.pause') }),
      h('div.what', h('b', label), h('span', variantName(g.s.p.variant) + ' · ' + t('difficulty.' + g.s.p.difficulty)))),
    h('div.mid',
      h('div.hearts', { 'aria-label': t('hud.hearts') }),
      h('div.timer', { 'aria-label': t('hud.time') }),
      g.boss ? h('div.race', h('div.who', portrait(g.level.host, 34, 'taunt')), h('div.bar', h('i')), h('span.pct')) : null),
    h('div.right',
      h('div.score'),
      btn('', () => app.toggleMute(), { icon: app.store.settings.muted ? '🔇' : '🔊', cls: 'icon mute', aria: t('settings.mute'), title: t('settings.mute') })));
  $('#hud').replaceChildren(hudEl);
  hudTick(app, true);
}
export function hudTick(app, force = false) {
  const g = app.game;
  if (!g || !hudEl) return;
  const sec = Math.floor(g.seconds);
  if (force || sec !== g._lastSec) {
    g._lastSec = sec;
    const tm = hudEl.querySelector('.timer');
    if (g.rules === 'zen' || !app.store.settings.showTimer) tm.textContent = '';
    else if (g.limit) { const left = Math.max(0, Math.ceil(g.limit - g.seconds)); tm.textContent = '⏳ ' + clock(left); tm.classList.toggle('low', left < 30); }
    else tm.textContent = '⏱ ' + clock(sec);
  }
  const hearts = hudEl.querySelector('.hearts');
  const hk = g.maxHearts + ':' + g.hearts;
  if (force || hearts.dataset.k !== hk) {
    hearts.dataset.k = hk;
    hearts.replaceChildren(...(g.maxHearts ? Array.from({ length: g.maxHearts }, (_, i) => h('span' + (i < g.hearts ? '.on' : ''), i < g.hearts ? '♥' : '♡')) : []));
  }
  const sc = hudEl.querySelector('.score');
  const scoreText = g.mode === 'campaign' ? num(g.runScore) : '';
  if (sc.textContent !== scoreText) sc.textContent = scoreText;
  if (g.boss) {
    const k = Math.min(1, g.bossProgress);
    hudEl.querySelector('.race .bar i').style.width = (k * 100).toFixed(1) + '%';
    hudEl.querySelector('.race .pct').textContent = Math.floor(k * 100) + '%';
    hudEl.querySelector('.race').classList.toggle('danger', k > 0.8);
  }
}
export function clock(s) { s = Math.max(0, Math.floor(s)); const m = Math.floor(s / 60); return (m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); }

export function pad(app) {
  const g = app.game;
  if (!g) return;
  if (padEl) padEl.remove();
  const n = g.s.n;
  const digits = h('div.digits', { style: { '--cols': String(n <= 4 ? 2 : n <= 12 ? 3 : 4) } });
  for (let d = 1; d <= n; d++) {
    digits.append(h('button.digit', { dataset: { d: String(d) }, onclick: () => app.padDigit(d), 'aria-label': t('pad.digit', { d: symbol(d, n) }) }, h('span', symbol(d, n)), h('small')));
  }
  padEl = h('div.pad', { class: 'n' + n },
    digits,
    h('div.tools',
      h('button.tool.notes', { onclick: () => app.toggleNotes(), title: t('pad.notes'), 'aria-label': t('pad.notes') }, h('span.ico', '✎'), h('small', t('pad.notes'))),
      h('button.tool', { onclick: () => app.erase(), title: t('pad.erase'), 'aria-label': t('pad.erase') }, h('span.ico', '⌫'), h('small', t('pad.erase'))),
      h('button.tool', { onclick: () => app.undo(), title: t('pad.undo'), 'aria-label': t('pad.undo') }, h('span.ico', '↶'), h('small', t('pad.undo'))),
      h('button.tool.hint', { onclick: () => app.hint(), title: t('pad.hint'), 'aria-label': t('pad.hint') }, h('span.ico', '💡'), h('small', t('pad.hint'))),
      h('button.tool', { onclick: () => app.autoNotes(), title: t('pad.auto'), 'aria-label': t('pad.auto') }, h('span.ico', '⚃'), h('small', t('pad.auto')))));
  $('#padwrap').replaceChildren(padEl);
  padRefresh(app);
}
export function padRefresh(app) {
  const g = app.game;
  if (!g || !padEl) return;
  const counts = g.s.digitCounts(), n = g.s.n;
  padEl.querySelectorAll('.digit').forEach((b) => {
    const d = +b.dataset.d, left = n - counts[d];
    b.querySelector('small').textContent = left > 0 ? String(left) : '✓';
    b.classList.toggle('done', left <= 0);
    b.classList.toggle('armed', g.armed === d);
    b.classList.toggle('cur', g.padDigit === d);
  });
  padEl.querySelector('.notes').classList.toggle('on', g.notesMode);
  padEl.classList.toggle('notes-mode', g.notesMode);
}
export function hudRemove() { if (hudEl) hudEl.remove(); hudEl = null; if (padEl) padEl.remove(); padEl = null; $('#hud').replaceChildren(); $('#padwrap').replaceChildren(); }

/** Game screen (just a container; the board is drawn on the canvas). */
export function gameScreen(app) {
  mount(app, 'game', () => h('div.gamescreen'));
}

// ------------------------------------------------------------ speech bubbles, banners, toasts

let bubbleEl = null, bubbleTimer = 0;
export function bubble(app, text, color, at) {
  if (!app.store.settings.bubbles || !text) return;
  if (!bubbleEl) { bubbleEl = h('div.bubble'); $('#bubbles').append(bubbleEl); }
  bubbleEl.textContent = text;
  bubbleEl.style.setProperty('--c', color || '#e2483d');
  bubbleEl.style.left = at.x + 'px';
  bubbleEl.style.top = at.y + 'px';
  bubbleEl.classList.toggle('flip', at.flip);
  bubbleEl.classList.remove('show'); void bubbleEl.offsetWidth; bubbleEl.classList.add('show');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => bubbleEl && bubbleEl.classList.remove('show'), 2600 + text.length * 40);
}
export function clearBubble() { if (bubbleEl) bubbleEl.classList.remove('show'); }
export function banner(text, sub, secs = 1.6, cls = '') {
  const b = h('div.banner' + (cls ? '.' + cls : ''), h('b', text), sub ? h('span', sub) : null);
  $('#banners').append(b);
  setTimeout(() => b.classList.add('out'), secs * 1000);
  setTimeout(() => b.remove(), secs * 1000 + 600);
}
export function toast(msg) {
  const el = h('div.toast', msg);
  $('#toasts').append(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3200);
}

// ------------------------------------------------------------ pause, results

export function pauseMenu(app) {
  const g = app.game;
  dialog(app, 'pause', [
    h('h3', t('ui.paused')),
    h('p.small', variantName(g.s.p.variant) + ' · ' + t('difficulty.' + g.s.p.difficulty) + ' · ' + t('ruleset.' + g.rules)),
    h('div.menu',
      btn(t('ui.resume'), () => { closeDialog(); }, { cls: 'primary', autofocus: true, icon: '▶' }),
      btn(t('ui.rules'), () => { closeDialog(true); rulesCard(app); }, { icon: '?' }),
      btn(t('menu.settings'), () => { closeDialog(true); settings(app, { inGame: true }); }, { icon: '⚙' }),
      g.mode !== 'demo' ? btn(t('ui.restart'), () => { closeDialog(true); app.restart(); }, { icon: '↺' }) : null,
      btn(t('ui.quit'), () => { closeDialog(true); app.quitGame(); }, { icon: '⌂' }),
      framed ? btn(t('menu.exitArcade'), () => app.exit(), { icon: '⏏', cls: 'ghost' }) : null),
  ], { onClose: () => app.resume(), reopen: () => pauseMenu(app) });
}
function rulesCard(app) {
  const id = app.game.s.p.variant;
  dialog(app, 'rules', [h('h3', variantName(id)), h('div.vrule', variantIcon(id, 96), h('p', t('rules.' + id))), h('p', t('rules.basic')),
    h('div.actions', btn(t('ui.ok'), () => closeDialog(), { cls: 'primary', autofocus: true }))], { onClose: () => app.resume(), reopen: () => rulesCard(app) });
}

/** Level / puzzle solved. make() returns {title, lines:[[label,value]], total, stars, actions:[[label, fn, primary]]} */
export function results(app, make) {
  const r = make();
  dialog(app, 'results' + (r.fail ? '.fail' : ''), [
    h('h3', r.title),
    r.sub ? h('p', r.sub) : null,
    r.stars != null ? h('div.bigstars', [0, 1, 2].map((i) => h('span' + (i < r.stars ? '.on' : ''), { style: { '--i': String(i) } }, '★'))) : null,
    h('table.lines', r.lines.map(([a, b]) => h('tr', h('td', a), h('td', b)))),
    r.total != null ? h('div.total', h('small', t('results.total')), h('b.count', { dataset: { to: String(r.total) } }, '0')) : null,
    h('div.actions', r.actions.map(([label, fn, primary], i) => btn(label, () => { closeDialog(true); fn(); }, { cls: primary ? 'primary' : 'ghost', autofocus: i === r.actions.length - 1 || primary }))),
  ], { closable: false, reopen: () => results(app, make) });
  countUp();
}
function countUp() {
  const el = document.querySelector('.results .count');
  if (!el) return;
  const to = +el.dataset.to, t0 = performance.now();
  const step = (now) => { const k = Math.min(1, (now - t0) / 1200); el.textContent = num(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

export function askName(app, score, onDone, name = app.store.settings.name || '') {
  const input = h('input', { type: 'text', maxlength: 16, value: name, autofocus: true, 'aria-label': t('scores.name'), autocomplete: 'nickname' });
  const msg = h('p.err');
  const submit = () => {
    const v = input.value.trim();
    if (!/^[\p{L}\p{N} ._-]{1,16}$/u.test(v)) { msg.textContent = t('scores.badName'); return; }
    app.store.settings.name = v; app.store.save();
    closeDialog(true); onDone(v);
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  dialog(app, 'askname', [h('h3', t('scores.newEntry')), h('p', t('scores.yourScore', { score: num(score) })), input, msg,
    h('div.actions', btn(t('ui.skip'), () => { closeDialog(true); onDone(null); }, { cls: 'ghost' }), btn(t('scores.submit'), submit, { cls: 'primary' }))], { closable: false, reopen: () => askName(app, score, onDone, input.value) });
}

// ------------------------------------------------------------ top 10

export async function scores(app, opts = {}) {
  let diff = opts.difficulty || 'all';
  app.stage.set('lounge', 'night', 3, 'winter');
  app.setCast('tsuru');
  const body = h('div.scorebody', h('p.loading', t('ui.loading')));
  mount(app, 'scores', () => { load(); return h('div.scores', header(app, t('scores.title')),
    seg([['all', t('scores.all')], ...C.DIFFICULTIES.map((d) => [d, t('difficulty.' + d)])], diff, (v) => { diff = v; load(); }, 'wrap tabs'),
    body); });
  async function load() {
    body.replaceChildren(h('p.loading', t('ui.loading')));
    let entries = [];
    try {
      const r = await fetch('api/scores?difficulty=' + encodeURIComponent(diff), { cache: 'no-store' });
      const j = await r.json();
      entries = j.entries || [];
      if (j.enabled === false) entries = app.store.data.local.filter((e) => diff === 'all' || e.difficulty === diff);
    } catch { entries = app.store.data.local.filter((e) => diff === 'all' || e.difficulty === diff); }
    entries = entries.slice(0, 10);
    if (!entries.length) { body.replaceChildren(h('p.empty', t('scores.empty'))); return; }
    body.replaceChildren(h('table.top', h('thead', h('tr', h('th', '#'), h('th', t('scores.name')), h('th', t('scores.score')), h('th', t('ui.difficulty')), h('th', t('scores.level')), h('th', t('scores.date')))),
      h('tbody', entries.map((e, i) => h('tr' + (opts.highlight && e.name === opts.highlight.name && e.score === opts.highlight.score ? '.me' : ''),
        h('td.rank', i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)), h('td', e.name), h('td.num', num(e.score)), h('td', t('difficulty.' + e.difficulty)), h('td.num', String(e.level)), h('td', e.date ? dateFmt(e.date) : ''))))));
  }
}

// ------------------------------------------------------------ settings

export function settings(app, opts = {}) {
  const st = app.store.settings;
  let tab = opts.tab || 'general';
  const save = () => { app.store.save(); app.applySettings(); };
  const build = () => {
    const tabs = ['general', 'display', 'sound', 'controls', 'data'];
    const content = h('div.tabbody');
    const tabBar = h('div.seg.tabs', tabs.map((x) => h('button' + (x === tab ? '.on' : ''), { onclick: () => { tab = x; app.sfx('select'); rebuild(); } }, t('settings.tab.' + x))));
    if (tab === 'general') {
      content.append(
        row(t('settings.language'), flags(app)),
        row(t('settings.name'), h('input', { type: 'text', maxlength: 16, value: st.name, oninput: (e) => { st.name = e.target.value.trim(); save(); } })),
        row(t('settings.difficulty'), seg(C.DIFFICULTIES.map((x) => [x, t('difficulty.' + x)]), st.difficulty, (v) => { st.difficulty = v; save(); }, 'wrap')),
        row(t('ui.ruleset'), seg(['standard', 'paper', 'zen', 'timeattack'].map((x) => [x, t('ruleset.' + x)]), st.ruleset, (v) => { st.ruleset = v; save(); }, 'wrap')),
        row(t('settings.autoRemoveNotes'), toggle(st.autoRemoveNotes, (v) => { st.autoRemoveNotes = v; save(); })),
        row(t('settings.characters'), toggle(st.characters, (v) => { st.characters = v; save(); })),
        row(t('settings.bubbles'), toggle(st.bubbles, (v) => { st.bubbles = v; save(); })),
        row(t('settings.skipIntro'), toggle(st.skipIntro, (v) => { st.skipIntro = v; save(); })),
        row(t('settings.demoSpeed'), range(0.25, 4, 0.25, st.demoSpeed, (v) => { st.demoSpeed = v; save(); }, (v) => v + '×')));
    } else if (tab === 'display') {
      const th = THEMES[st.theme] || THEMES.washi;
      content.append(
        row(t('settings.theme'), h('div.themes', THEME_IDS.map((id) => h('button.theme' + (id === st.theme ? '.on' : ''), {
          style: { '--p': THEMES[id].paper, '--f': THEMES[id].frame, '--i': THEMES[id].user, '--a': THEMES[id].accent },
          onclick: (e) => { st.theme = id; save(); e.currentTarget.parentNode.querySelectorAll('.theme').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); },
        }, h('i'), h('span', tr(THEMES[id].name)))))),
        row(t('settings.inkColor'), color(st.inkColor, (v) => { st.inkColor = v; save(); }, th.user)),
        row(t('settings.accent'), color(st.accent, (v) => { st.accent = v; save(); }, th.accent)),
        row(t('settings.scene'), h('select', { onchange: (e) => { st.scenario = e.target.value; save(); } },
          ['auto', ...SCENE_IDS].map((id) => h('option', { value: id, selected: id === st.scenario }, id === 'auto' ? t('ui.auto') : tr(SCENES[id].name))))),
        row(t('settings.highlightPeers'), toggle(st.highlightPeers, (v) => { st.highlightPeers = v; save(); })),
        row(t('settings.highlightSame'), toggle(st.highlightSame, (v) => { st.highlightSame = v; save(); })),
        row(t('settings.showConflicts'), toggle(st.showConflicts, (v) => { st.showConflicts = v; save(); })),
        row(t('settings.showTimer'), toggle(st.showTimer, (v) => { st.showTimer = v; save(); })),
        row(t('settings.quality'), seg(['auto', 'low', 'medium', 'high'].map((x) => [x, t('quality.' + x)]), st.quality, (v) => { st.quality = v; save(); })),
        row(t('settings.reducedMotion'), toggle(st.reducedMotion, (v) => { st.reducedMotion = v; save(); })),
        row(t('settings.fullscreen'), btn(t('settings.toggleFullscreen'), () => app.toggleFullscreen(), { cls: 'small' })),
        row(t('settings.fps'), toggle(st.showFps, (v) => { st.showFps = v; save(); })));
    } else if (tab === 'sound') {
      content.append(
        row(t('settings.master'), range(0, 1, 0.05, st.masterVolume, (v) => { st.masterVolume = v; save(); })),
        row(t('settings.music'), range(0, 1, 0.05, st.musicVolume, (v) => { st.musicVolume = v; save(); })),
        row(t('settings.sfx'), range(0, 1, 0.05, st.sfxVolume, (v) => { st.sfxVolume = v; save(); app.sfx('place'); })),
        row(t('settings.mute'), toggle(st.muted, (v) => { st.muted = v; save(); })));
    } else if (tab === 'controls') {
      const list = h('div.keys');
      for (const a of ACTIONS) {
        const keys = st.keys[a] || [];
        list.append(h('div.keyrow', h('span.act', t('action.' + a)),
          h('span.k', keys.map((k, i) => h('button.key', { title: t('settings.keyRemove'), onclick: () => { st.keys[a].splice(i, 1); save(); rebuild(); } }, keyLabel(k), h('i', '×')))),
          h('button.key.add', { onclick: (e) => {
            e.currentTarget.textContent = t('settings.pressKey');
            app.input.capture = (code) => {
              if (code !== 'Escape' || a === 'pause') {
                for (const b of ACTIONS) st.keys[b] = (st.keys[b] || []).filter((k) => k !== code);
                st.keys[a] = [...(st.keys[a] || []), code].slice(-3);
                save();
              }
              rebuild();
            };
          } }, '+')));
      }
      content.append(h('p.small', t('settings.digitsNote')), list,
        h('p.small', t('settings.gamepadNote')),
        btn(t('settings.resetKeys'), () => { st.keys = structuredClone(DEFAULT_KEYS); save(); rebuild(); }, { cls: 'ghost' }));
    } else {
      content.append(
        h('p', t('settings.dataText')),
        h('div.actions',
          btn(t('settings.resetSettings'), () => { app.store.resetSettings(); app.applySettings(); app.setLanguage(app.store.settings.language === 'auto' ? null : app.store.settings.language); rebuild(); app.toast(t('settings.done')); }, { cls: 'ghost' }),
          btn(t('settings.resetProgress'), () => { if (confirm(t('settings.resetProgressConfirm'))) { app.store.resetProgress(); app.toast(t('settings.done')); } }, { cls: 'danger' })));
    }
    return h('div.settings', header(app, t('menu.settings'), () => (opts.inGame ? app.backToGame() : title(app))), tabBar, content);
  };
  let el;
  const rebuild = () => { const n = build(); if (el) el.replaceWith(n); n.classList.add('screen', 'screen-settings'); el = n; };
  mount(app, 'settings', () => { el = build(); return el; }, opts);
}

// ------------------------------------------------------------ help

const HELP_TOPICS = ['play', 'rules', 'variants', 'rulesets', 'campaign', 'controls', 'tips', 'about'];
export function help(app, opts = {}) {
  let topic = opts.topic || 'play';
  mount(app, 'help', () => {
    const body = h('article.helpbody');
    const nav = h('nav.helpnav', HELP_TOPICS.map((x) => h('button' + (x === topic ? '.on' : ''), { onclick: (e) => { topic = x; nav.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); fill(); app.sfx('select'); } }, t('help.' + x))));
    const fill = () => {
      body.replaceChildren(h('h3', t('help.' + topic)));
      if (topic === 'variants') {
        for (const id of Object.keys(VARIANTS)) body.append(h('div.vrule', variantIcon(id, 64), h('div', h('b', variantName(id) + ' (' + VARIANTS[id].n + '×' + VARIANTS[id].n + ')'), h('p', t('rules.' + id)))));
      } else if (topic === 'controls') {
        const st = app.store.settings;
        body.append(...rich(t('help.text.controls')));
        body.append(h('table.lines', ACTIONS.map((a) => h('tr', h('td', t('action.' + a)), h('td', (st.keys[a] || []).map(keyLabel).join(', '))))));
        body.append(...rich(t('help.text.gamepad')));
      } else body.append(...rich(t('help.text.' + topic)));
    };
    fill();
    return h('div.help', header(app, t('menu.help'), () => (opts.inGame ? app.backToGame() : title(app))), h('div.cols', nav, body));
  }, opts);
}
/** Tiny markup: blank line = paragraph, "- " = list item, **bold**. */
function rich(s) {
  const out = [];
  for (const block of s.split(/\n\n+/)) {
    const lines = block.split('\n');
    if (lines.every((l) => l.startsWith('- '))) out.push(h('ul', lines.map((l) => h('li', inline(l.slice(2))))));
    else out.push(h('p', inline(block)));
  }
  return out;
}
function inline(s) { return s.split(/(\*\*[^*]+\*\*)/).map((p) => (p.startsWith('**') ? h('b', p.slice(2, -2)) : p)); }

export const isScreen = (n) => current && current.name === n;
