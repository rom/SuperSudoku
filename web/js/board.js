// The Sudoku board view (Canvas 2D): a lacquered wooden frame with a washi
// paper grid, every variant's markings (jigsaw regions, diagonals, windoku
// windows, centre dots, killer cages, even/odd marks), highlights, pencil
// marks and the animations (ink placement, mistakes, completed units,
// solved board). Static layers are cached in offscreen canvases.
import { symbol } from './sudoku.js';
import { rng } from './art/kit.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; t = clamp(t); return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

/** Layout of pencil marks inside a cell: [cols, rows] for each size. */
const NOTE_GRID = { 4: [2, 2], 6: [3, 2], 9: [3, 3], 12: [4, 3], 16: [4, 4] };

export class Board {
  constructor() {
    this.s = null;          // Sudoku model
    this.theme = null;
    this.rect = { x: 0, y: 0, size: 100 };
    this.sel = -1;          // selected cell
    this.cursor = false;    // keyboard cursor visible
    this.hover = -1;
    this.highlightDigit = 0;
    this.opts = { peers: true, same: true, conflicts: true, notesOnTop: false, quality: 2, reducedMotion: false };
    this.anims = [];        // {kind, cell(s), t, dur, ...}
    this.parts = [];        // particles
    this.cacheUnder = null;
    this.cacheOver = null;
    this.cacheKey = '';
    this.shake = 0;
    this.solvedT = -1;
    this.hidden = false;
    this.fade = 1;
  }

  setPuzzle(s) { this.s = s; this.sel = -1; this.anims = []; this.parts = []; this.cacheKey = ''; this.solvedT = -1; this.highlightDigit = 0; }
  setTheme(th) { this.theme = th; this.cacheKey = ''; }
  setOptions(o) { Object.assign(this.opts, o); }
  layout(r) { if (r.x !== this.rect.x || r.y !== this.rect.y || r.size !== this.rect.size) { this.rect = { ...r }; this.cacheKey = ''; } }
  invalidate() { this.cacheKey = ''; }

  // geometry
  get frame() { return Math.max(6, this.rect.size * 0.034); }
  get grid() { const f = this.frame; return { x: this.rect.x + f, y: this.rect.y + f, size: this.rect.size - 2 * f }; }
  get cell() { return this.grid.size / this.s.n; }
  cellRect(i) {
    const n = this.s.n, g = this.grid, c = g.size / n;
    return { x: g.x + (i % n) * c, y: g.y + Math.floor(i / n) * c, w: c, h: c };
  }
  cellCenter(i) { const r = this.cellRect(i); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
  /** CSS px -> cell index or -1. */
  pick(px, py) {
    if (!this.s) return -1;
    const g = this.grid, n = this.s.n;
    const x = Math.floor((px - g.x) / (g.size / n)), y = Math.floor((py - g.y) / (g.size / n));
    return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
  }

  // ------------------------------------------------------------ events
  placed(i, wrong) {
    this.anims.push({ kind: wrong ? 'wrong' : 'ink', cell: i, t: 0, dur: wrong ? 0.7 : 0.55 });
    const c = this.cellCenter(i), cs = this.cell;
    if (wrong) { this.shake = 0.35; return; }
    const r = rng((i + 1) * 7919 + this.anims.length);
    const ink = this.theme.user;
    const n = this.opts.quality > 0 ? 10 : 4;
    for (let k = 0; k < n; k++) {
      const a = r() * TAU, sp = cs * (1.2 + r() * 2.2);
      this.parts.push({ kind: 'ink', x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: cs * (0.03 + r() * 0.05), c: ink, t: 0, life: 0.35 + r() * 0.3 });
    }
  }
  erased(i) { this.anims.push({ kind: 'erase', cell: i, t: 0, dur: 0.35 }); }
  /** A completed row/column/box/cage: a golden wave from the placed cell. */
  unit(cells, from) {
    const c0 = this.cellCenter(from);
    const cs = this.cell;
    this.anims.push({ kind: 'unit', cells, from, t: 0, dur: 1.4 });
    const r = rng(from * 31 + cells.length);
    for (const c of cells) {
      const p = this.cellCenter(c);
      const delay = Math.hypot(p.x - c0.x, p.y - c0.y) / (cs * 9);
      const k = this.opts.quality > 0 ? 3 : 1;
      for (let j = 0; j < k; j++) {
        const a = r() * TAU;
        this.parts.push({ kind: 'petal', x: p.x, y: p.y, vx: Math.cos(a) * cs * 1.5, vy: -cs * (1 + r() * 2), s: cs * (0.1 + r() * 0.08), rot: r() * TAU, vr: (r() - 0.5) * 8, c: j % 2 ? '#ffb7c5' : this.theme.gold, t: -delay, life: 1.2 + r() * 0.6 });
      }
    }
  }
  solved() { this.solvedT = 0; }
  hint(i, cells) { this.anims.push({ kind: 'hint', cell: i, cells: cells || [], t: 0, dur: 2.2 }); }
  /** Mark cells (e.g. wrong ones found when checking a full grid in paper mode). */
  flashCells(cells, color) { for (const c of cells) this.anims.push({ kind: 'flash', cell: c, color, t: 0, dur: 1.6 }); }

  update(dt) {
    for (const a of this.anims) a.t += dt;
    this.anims = this.anims.filter((a) => a.t < a.dur);
    for (const p of this.parts) {
      p.t += dt;
      if (p.t < 0) continue;
      if (p.kind === 'ink') { p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt); }
      else { p.vy += this.cell * 4 * dt; p.vx *= Math.pow(0.4, dt); p.rot += p.vr * dt; p.x += Math.sin(p.t * 4 + p.rot) * this.cell * 0.4 * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.solvedT >= 0) this.solvedT += dt;
  }

  // ------------------------------------------------------------ caches
  _ensureCache(dpr) {
    const key = `${this.rect.size}|${this.theme.id}|${this.theme.user}|${dpr}|${this.s.p.seed}|${this.s.p.variant}|${this.opts.quality}`;
    if (key === this.cacheKey) return;
    this.cacheKey = key;
    const S = this.rect.size;
    const mk = () => { const c = document.createElement('canvas'); c.width = Math.ceil(S * dpr); c.height = Math.ceil(S * dpr); const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; };
    const [cu, xu] = mk();
    const [co, xo] = mk();
    xu.translate(-this.rect.x, -this.rect.y);
    xo.translate(-this.rect.x, -this.rect.y);
    this._drawFrameAndPaper(xu);
    this._drawRegions(xu);
    this._drawGridAndMarks(xo);
    this.cacheUnder = cu; this.cacheOver = co;
  }

  _drawFrameAndPaper(ctx) {
    const th = this.theme, { x, y, size } = this.rect, f = this.frame;
    // drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = size * 0.05; ctx.shadowOffsetY = size * 0.018;
    rr(ctx, x, y, size, size, f * 0.9); ctx.fillStyle = th.frame; ctx.fill();
    ctx.restore();
    // lacquered frame with bevel
    const g = ctx.createLinearGradient(x, y, x + size, y + size);
    g.addColorStop(0, th.frameHi); g.addColorStop(0.45, th.frame); g.addColorStop(1, th.frameLo);
    rr(ctx, x, y, size, size, f * 0.9); ctx.fillStyle = g; ctx.fill();
    // wood grain
    const r = rng(17);
    ctx.save(); rr(ctx, x, y, size, size, f * 0.9); ctx.clip();
    ctx.globalAlpha = 0.12; ctx.strokeStyle = th.frameLo; ctx.lineWidth = 1;
    for (let k = 0; k < 40; k++) {
      const yy = y + r() * size; ctx.beginPath(); ctx.moveTo(x, yy);
      for (let xx = 0; xx <= size; xx += size / 12) ctx.lineTo(x + xx, yy + Math.sin(xx / size * 9 + k) * f * 0.25);
      ctx.stroke();
    }
    ctx.restore();
    // highlight edge + thin lacquer inlay line
    ctx.lineWidth = Math.max(1, f * 0.08); ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    rr(ctx, x + ctx.lineWidth, y + ctx.lineWidth, size - 2 * ctx.lineWidth, size - 2 * ctx.lineWidth, f * 0.85); ctx.stroke();
    ctx.lineWidth = Math.max(1, f * 0.1); ctx.strokeStyle = th.lacquer; ctx.globalAlpha = 0.85;
    rr(ctx, x + f * 0.55, y + f * 0.55, size - f * 1.1, size - f * 1.1, f * 0.4); ctx.stroke(); ctx.globalAlpha = 1;
    // corner ornaments (gold)
    ctx.fillStyle = th.gold;
    for (const [cx, cy] of [[x, y], [x + size, y], [x, y + size], [x + size, y + size]]) {
      ctx.beginPath(); ctx.arc(cx + (cx === x ? f * 0.5 : -f * 0.5), cy + (cy === y ? f * 0.5 : -f * 0.5), f * 0.22, 0, TAU); ctx.fill();
    }
    // paper
    const gr = this.grid;
    const pg = ctx.createRadialGradient(gr.x + gr.size * 0.4, gr.y + gr.size * 0.35, gr.size * 0.1, gr.x + gr.size / 2, gr.y + gr.size / 2, gr.size * 0.8);
    pg.addColorStop(0, th.paper); pg.addColorStop(1, th.paper2);
    ctx.fillStyle = pg; ctx.fillRect(gr.x, gr.y, gr.size, gr.size);
    if (this.opts.quality > 0) {
      // washi fibres
      ctx.save(); ctx.beginPath(); ctx.rect(gr.x, gr.y, gr.size, gr.size); ctx.clip();
      ctx.strokeStyle = th.fiber; ctx.lineCap = 'round';
      const n = Math.round(gr.size * (this.opts.quality > 1 ? 0.9 : 0.4));
      for (let k = 0; k < n; k++) {
        const px = gr.x + r() * gr.size, py = gr.y + r() * gr.size, len = gr.size * (0.008 + r() * 0.03), a = r() * TAU;
        ctx.lineWidth = 0.5 + r() * 1.2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + Math.cos(a + 1) * len * 0.5, py + Math.sin(a + 1) * len * 0.5, px + Math.cos(a) * len, py + Math.sin(a) * len); ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawRegions(ctx) {
    const s = this.s, th = this.theme, n = s.n;
    const p = s.p;
    ctx.save();
    // jigsaw: tint every region; standard: subtle checkerboard of boxes
    const jig = p.variant.startsWith('jigsaw');
    for (let i = 0; i < s.count; i++) {
      const r = this.cellRect(i), reg = s.regions[i];
      if (jig) { ctx.globalAlpha = 0.75; ctx.fillStyle = th.regions[reg % th.regions.length]; ctx.fillRect(r.x, r.y, r.w + 0.5, r.h + 0.5); }
      else {
        const perRow = n / p.boxW;
        const bx = reg % perRow, by = Math.floor(reg / perRow);
        if ((bx + by) % 2 === 1) { ctx.globalAlpha = 1; ctx.fillStyle = th.peer; ctx.fillRect(r.x, r.y, r.w + 0.5, r.h + 0.5); }
      }
    }
    ctx.globalAlpha = 1;
    // extra houses
    const kind = p.extraKind;
    if (kind === 'windoku' || kind === 'centerdot' || kind === 'diagonal') {
      ctx.fillStyle = th.extra;
      for (const h of p.extra) for (const c of h) { const r = this.cellRect(c); ctx.fillRect(r.x, r.y, r.w, r.h); }
    }
    if (kind === 'centerdot') {
      ctx.strokeStyle = th.accent; ctx.lineWidth = Math.max(1, this.cell * 0.05); ctx.globalAlpha = 0.55;
      for (const c of p.extra[0]) { const r = this.cellRect(c); ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.42, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    if (kind === 'diagonal') {
      const g = this.grid;
      ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(1.5, this.cell * 0.06); ctx.setLineDash([this.cell * 0.2, this.cell * 0.14]);
      ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + g.size, g.y + g.size); ctx.moveTo(g.x + g.size, g.y); ctx.lineTo(g.x, g.y + g.size); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    // even / odd marks
    if (s.parity) {
      ctx.fillStyle = th.parity;
      for (let i = 0; i < s.count; i++) {
        if (!s.parity[i]) continue;
        const r = this.cellRect(i), m = r.w * 0.1;
        if (s.parity[i] === 2) { rr(ctx, r.x + m, r.y + m, r.w - 2 * m, r.h - 2 * m, r.w * 0.12); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.4, 0, TAU); ctx.fill(); }
      }
    }
    ctx.restore();
  }

  _drawGridAndMarks(ctx) {
    const s = this.s, th = this.theme, n = s.n, g = this.grid, cs = this.cell;
    ctx.save();
    ctx.lineCap = 'round';
    // thin lines
    ctx.strokeStyle = th.thin; ctx.lineWidth = Math.max(1, cs * 0.025);
    ctx.beginPath();
    for (let k = 1; k < n; k++) { ctx.moveTo(g.x + k * cs, g.y); ctx.lineTo(g.x + k * cs, g.y + g.size); ctx.moveTo(g.x, g.y + k * cs); ctx.lineTo(g.x + g.size, g.y + k * cs); }
    ctx.stroke();
    // thick region borders (ink brush: slightly varying width)
    ctx.strokeStyle = th.thick; ctx.lineWidth = Math.max(2, cs * 0.075);
    ctx.beginPath();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x;
      if (x < n - 1 && s.regions[i] !== s.regions[i + 1]) { ctx.moveTo(g.x + (x + 1) * cs, g.y + y * cs); ctx.lineTo(g.x + (x + 1) * cs, g.y + (y + 1) * cs); }
      if (y < n - 1 && s.regions[i] !== s.regions[i + n]) { ctx.moveTo(g.x + x * cs, g.y + (y + 1) * cs); ctx.lineTo(g.x + (x + 1) * cs, g.y + (y + 1) * cs); }
    }
    ctx.stroke();
    ctx.lineWidth = Math.max(2.5, cs * 0.1);
    ctx.strokeRect(g.x, g.y, g.size, g.size);
    // killer cages: dashed inset outlines and sums
    if (s.cages.length) {
      const ins = cs * 0.09;
      ctx.strokeStyle = th.cage; ctx.lineWidth = Math.max(1, cs * 0.028); ctx.setLineDash([cs * 0.08, cs * 0.07]); ctx.lineCap = 'butt';
      ctx.beginPath();
      for (let i = 0; i < s.count; i++) {
        const ci = s.cageOf[i]; if (ci < 0) continue;
        const x = i % n, y = Math.floor(i / n), r = this.cellRect(i);
        const same = (xx, yy) => xx >= 0 && yy >= 0 && xx < n && yy < n && s.cageOf[yy * n + xx] === ci;
        const L = r.x + (same(x - 1, y) ? 0 : ins), R = r.x + r.w - (same(x + 1, y) ? 0 : ins);
        const T = r.y + (same(x, y - 1) ? 0 : ins), B = r.y + r.h - (same(x, y + 1) ? 0 : ins);
        if (!same(x, y - 1)) { ctx.moveTo(L, T); ctx.lineTo(R, T); }
        if (!same(x, y + 1)) { ctx.moveTo(L, B); ctx.lineTo(R, B); }
        if (!same(x - 1, y)) { ctx.moveTo(L, T); ctx.lineTo(L, B); }
        if (!same(x + 1, y)) { ctx.moveTo(R, T); ctx.lineTo(R, B); }
        // close the inner corners
        if (same(x - 1, y) && same(x, y - 1) && !same(x - 1, y - 1)) { ctx.moveTo(r.x, r.y + ins); ctx.lineTo(r.x + ins, r.y + ins); ctx.lineTo(r.x + ins, r.y); }
        if (same(x + 1, y) && same(x, y - 1) && !same(x + 1, y - 1)) { ctx.moveTo(r.x + r.w, r.y + ins); ctx.lineTo(r.x + r.w - ins, r.y + ins); ctx.lineTo(r.x + r.w - ins, r.y); }
        if (same(x - 1, y) && same(x, y + 1) && !same(x - 1, y + 1)) { ctx.moveTo(r.x, r.y + r.h - ins); ctx.lineTo(r.x + ins, r.y + r.h - ins); ctx.lineTo(r.x + ins, r.y + r.h); }
        if (same(x + 1, y) && same(x, y + 1) && !same(x + 1, y + 1)) { ctx.moveTo(r.x + r.w, r.y + r.h - ins); ctx.lineTo(r.x + r.w - ins, r.y + r.h - ins); ctx.lineTo(r.x + r.w - ins, r.y + r.h); }
      }
      ctx.stroke(); ctx.setLineDash([]);
      const fs = cs * 0.22;
      ctx.font = `600 ${fs}px Fredoka, sans-serif`; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      for (const c of s.cages) {
        const first = Math.min(...c.cells), r = this.cellRect(first);
        const label = String(c.sum), tw = ctx.measureText(label).width;
        ctx.fillStyle = th.paper; ctx.fillRect(r.x + ins * 0.6, r.y + ins * 0.6, tw + fs * 0.25, fs * 1.05);
        ctx.fillStyle = th.cage; ctx.fillText(label, r.x + ins * 0.6 + fs * 0.12, r.y + ins * 0.6 + fs * 0.05);
      }
    }
    // givens
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${cs * (n > 9 ? 0.56 : 0.62)}px Fredoka, sans-serif`;
    for (let i = 0; i < s.count; i++) {
      if (!s.givens[i]) continue;
      const r = this.cellRect(i);
      ctx.fillStyle = th.given;
      ctx.fillText(symbol(s.givens[i], n), r.x + r.w / 2, r.y + r.h * 0.54);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------ frame
  draw(ctx, t, dpr = 1) {
    if (!this.s || !this.theme || this.hidden) return;
    this._ensureCache(dpr);
    const s = this.s, th = this.theme, n = s.n, cs = this.cell;
    ctx.save();
    if (this.shake > 0 && !this.opts.reducedMotion) {
      const k = this.shake / 0.35;
      ctx.translate(Math.sin(t * 70) * cs * 0.08 * k, Math.cos(t * 53) * cs * 0.03 * k);
    }
    const { x, y, size } = this.rect;
    ctx.drawImage(this.cacheUnder, x, y, size, size);

    // highlights
    const sel = this.sel;
    const selDigit = this.highlightDigit || (sel >= 0 ? s.values[sel] : 0);
    if (sel >= 0 && this.opts.peers) {
      ctx.fillStyle = th.peer;
      for (const p of s.peers[sel]) { const r = this.cellRect(p); ctx.fillRect(r.x, r.y, r.w, r.h); }
    }
    if (selDigit && this.opts.same) {
      ctx.fillStyle = th.same;
      for (let i = 0; i < s.count; i++) if (s.values[i] === selDigit) { const r = this.cellRect(i); ctx.fillRect(r.x, r.y, r.w, r.h); }
      // pencil marks of the same digit get a soft dot
    }
    if (this.opts.conflicts) {
      const conf = s.allConflicts();
      if (conf.size) { ctx.fillStyle = th.conflict; for (const c of conf) { const r = this.cellRect(c); ctx.fillRect(r.x, r.y, r.w, r.h); } }
    }
    for (const a of this.anims) {
      if (a.kind === 'hint') {
        const k = Math.sin(a.t * 6) * 0.5 + 0.5, fade = clamp((a.dur - a.t) * 2);
        ctx.fillStyle = th.gold; ctx.globalAlpha = 0.12 * fade;
        for (const c of a.cells) { const r = this.cellRect(c); ctx.fillRect(r.x, r.y, r.w, r.h); }
        ctx.globalAlpha = (0.3 + 0.35 * k) * fade; const r = this.cellRect(a.cell); ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.globalAlpha = 1;
      } else if (a.kind === 'flash') {
        const fade = clamp((a.dur - a.t) * 1.5) * (0.5 + 0.5 * Math.sin(a.t * 10));
        ctx.fillStyle = a.color || th.conflict; ctx.globalAlpha = fade; const r = this.cellRect(a.cell); ctx.fillRect(r.x, r.y, r.w, r.h); ctx.globalAlpha = 1;
      }
    }
    if (sel >= 0) {
      const r = this.cellRect(sel);
      ctx.fillStyle = th.sel; ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    if (this.hover >= 0 && this.hover !== sel) {
      const r = this.cellRect(this.hover);
      ctx.fillStyle = th.peer; ctx.fillRect(r.x, r.y, r.w, r.h);
    }

    ctx.drawImage(this.cacheOver, x, y, size, size);

    // user digits and pencil marks
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const anim = new Map();
    for (const a of this.anims) if (a.cell !== undefined && (a.kind === 'ink' || a.kind === 'wrong' || a.kind === 'erase')) anim.set(a.cell, a);
    const digitFont = `${cs * (n > 9 ? 0.6 : 0.7)}px ${th.hand}, Fredoka, sans-serif`;
    const [nc, nr] = NOTE_GRID[n] || [3, 3];
    const noteFont = `${cs / Math.max(nc, nr) * 0.78}px ${th.hand}, Fredoka, sans-serif`;
    for (let i = 0; i < s.count; i++) {
      if (s.givens[i]) continue;
      const v = s.values[i], r = this.cellRect(i);
      if (v) {
        const a = anim.get(i);
        let sc = 1, rot = 0;
        if (a && a.kind === 'ink') { sc = 0.4 + 0.6 * easeOutBack(a.t / 0.35); rot = (1 - clamp(a.t / 0.3)) * -0.3; }
        if (a && a.kind === 'wrong') { sc = 1 + Math.sin(a.t * 30) * 0.1 * (1 - a.t / a.dur); }
        ctx.save();
        ctx.translate(r.x + r.w / 2, r.y + r.h * 0.53); ctx.rotate(rot); ctx.scale(sc, sc);
        ctx.font = digitFont;
        ctx.fillStyle = s.wrong[i] ? th.wrong : th.user;
        if (a && a.kind === 'ink' && this.opts.quality > 0) { ctx.globalAlpha = 0.25 * (1 - a.t / a.dur); ctx.fillText(symbol(v, n), cs * 0.04, cs * 0.04); ctx.globalAlpha = 1; }
        ctx.fillText(symbol(v, n), 0, 0);
        if (s.wrong[i]) { ctx.strokeStyle = th.wrong; ctx.lineWidth = cs * 0.04; ctx.beginPath(); ctx.moveTo(-cs * 0.3, cs * 0.3); ctx.lineTo(cs * 0.3, -cs * 0.3); ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1; }
        ctx.restore();
      } else if (s.notes[i]) {
        if (this._labelsFor !== s) { this._labelsFor = s; this._labels = new Set(s.cages.map((c) => Math.min(...c.cells))); }
        // in a killer cage's first cell the sum sits top left: squeeze the marks below it
        const lab = this._labels.has(i), top = lab ? r.h * 0.28 : 0, side = lab ? r.w * 0.08 : 0;
        ctx.font = lab ? `${cs / Math.max(nc, nr) * 0.62}px ${th.hand}, Fredoka, sans-serif` : noteFont;
        const pw = (r.w - 2 * side) / nc, ph = (r.h - top - side) / nr;
        for (let d = 1; d <= n; d++) {
          if (!(s.notes[i] & (1 << (d - 1)))) continue;
          const cx = r.x + side + ((d - 1) % nc + 0.5) * pw, cy = r.y + top + (Math.floor((d - 1) / nc) + 0.55) * ph;
          if (d === selDigit) { ctx.fillStyle = th.same; ctx.beginPath(); ctx.arc(cx, cy - ph * 0.05, Math.min(pw, ph) * 0.46, 0, TAU); ctx.fill(); }
          ctx.fillStyle = th.note;
          ctx.fillText(symbol(d, n), cx, cy);
        }
      }
      const a = anim.get(i);
      if (a && a.kind === 'erase') {
        ctx.globalAlpha = 1 - a.t / a.dur; ctx.strokeStyle = th.note; ctx.lineWidth = cs * 0.05;
        ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.2 + r.w * 0.25 * (a.t / a.dur), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (a && a.kind === 'ink' && this.opts.quality > 0) {
        // ink ring spreading on the paper
        const k = a.t / a.dur;
        ctx.globalAlpha = 0.35 * (1 - k); ctx.strokeStyle = th.user; ctx.lineWidth = cs * 0.06 * (1 - k);
        ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w * (0.25 + 0.4 * k), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }

    // completed units: golden wave
    for (const a of this.anims) {
      if (a.kind !== 'unit') continue;
      const c0 = this.cellCenter(a.from);
      for (const c of a.cells) {
        const p = this.cellCenter(c), r = this.cellRect(c);
        const delay = Math.hypot(p.x - c0.x, p.y - c0.y) / (cs * 9);
        const k = (a.t - delay) / 0.6;
        if (k <= 0 || k >= 1) continue;
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.55;
        const gg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r.w * 0.75);
        gg.addColorStop(0, '#fff7d6'); gg.addColorStop(1, th.gold);
        ctx.fillStyle = gg; ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      ctx.globalAlpha = 1;
    }
    // solved: a sweep of light and a pulsing frame
    if (this.solvedT >= 0) {
      const k = this.solvedT;
      const g = this.grid;
      ctx.save(); ctx.beginPath(); ctx.rect(g.x, g.y, g.size, g.size); ctx.clip();
      for (let i = 0; i < s.count; i++) {
        const xx = i % n, yy = Math.floor(i / n);
        const d = (xx + yy) / (2 * n);
        const kk = (k - d * 1.2) / 0.7;
        if (kk <= 0 || kk >= 1) continue;
        const r = this.cellRect(i);
        ctx.globalAlpha = Math.sin(kk * Math.PI) * 0.6; ctx.fillStyle = th.gold; ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      ctx.globalAlpha = 1;
      const sx = g.x - g.size + (k % 2.5) / 2.5 * g.size * 3;
      const sg = ctx.createLinearGradient(sx, g.y, sx + g.size * 0.4, g.y + g.size);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.35)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(g.x, g.y, g.size, g.size);
      ctx.restore();
    }

    // keyboard cursor: animated brush-stroke square
    if (this.cursor && sel >= 0) {
      const r = this.cellRect(sel), pad = cs * 0.04, k = (Math.sin(t * 5) + 1) / 2;
      ctx.strokeStyle = th.accent; ctx.lineWidth = Math.max(2, cs * (0.07 + 0.03 * k)); ctx.lineJoin = 'round';
      ctx.strokeRect(r.x + pad, r.y + pad, r.w - 2 * pad, r.h - 2 * pad);
    }

    // particles
    for (const p of this.parts) {
      if (p.t < 0) continue;
      const a = clamp(1 - p.t / p.life);
      ctx.globalAlpha = a;
      if (p.kind === 'ink') { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, TAU); ctx.fill(); }
      else {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(Math.cos(p.t * 5 + p.rot)) * 0.7 + 0.3);
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.quadraticCurveTo(p.s * 0.9, -p.s * 0.2, 0, p.s); ctx.quadraticCurveTo(-p.s * 0.9, -p.s * 0.2, 0, -p.s); ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
