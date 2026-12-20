// Client-side Sudoku model: the state of one puzzle being played (values,
// pencil marks, mistakes, undo), rule checks, completed units and hints.
// Pure logic, no DOM. Puzzles come from the server (/api/puzzle) with their
// unique solution; see internal/sudoku for the generator.

/** Variant ids in menu order, with their grid size (kept in step with internal/sudoku). */
export const VARIANTS = {
  classic: { n: 9 }, mini4: { n: 4 }, mini6: { n: 6 }, big12: { n: 12 }, mega16: { n: 16 },
  diagonal: { n: 9 }, windoku: { n: 9 }, centerdot: { n: 9 }, jigsaw: { n: 9 }, jigsaw6: { n: 6 },
  killer: { n: 9 }, killer6: { n: 6 }, evenodd: { n: 9 }, antiknight: { n: 9 }, antiking: { n: 9 },
};
export const VARIANT_IDS = Object.keys(VARIANTS);
/** Variant families for the menus. */
export const FAMILIES = {
  sizes: ['mini4', 'mini6', 'classic', 'big12', 'mega16'],
  shapes: ['diagonal', 'windoku', 'centerdot', 'jigsaw', 'jigsaw6'],
  extra: ['killer', 'killer6', 'evenodd', 'antiknight', 'antiking'],
};

/** Symbol shown for digit d in an n×n grid: 1-9, then A, B, C... */
export function symbol(d, n) {
  if (!d) return '';
  if (n <= 9 || d <= 9) return String(d);
  return String.fromCharCode(55 + d); // 10 -> A
}
/** Digit for a typed key ('1'..'9', 'a'..'g'), or 0. */
export function digitFromKey(key, n) {
  if (/^[1-9]$/.test(key)) { const d = +key; return d <= n ? d : 0; }
  if (n > 9 && /^[a-g]$/i.test(key)) { const d = key.toUpperCase().charCodeAt(0) - 55; return d <= n ? d : 0; }
  return 0;
}

const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KING = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

export class Sudoku {
  /** p: the server's puzzle JSON. */
  constructor(p) {
    this.p = p;
    const n = (this.n = p.size);
    this.count = n * n;
    this.solution = Int8Array.from(p.solution);
    this.givens = Int8Array.from(p.givens);
    this.values = Int8Array.from(p.givens);
    this.notes = new Uint32Array(this.count);
    this.wrong = new Uint8Array(this.count); // 1 = a wrong digit sits here (shown in red)
    this.regions = Int8Array.from(p.regions);
    this.parity = p.parity ? Int8Array.from(p.parity) : null;
    this.cages = p.cages || [];
    this.cageOf = new Int16Array(this.count).fill(-1);
    this.cages.forEach((c, i) => c.cells.forEach((cell) => { this.cageOf[cell] = i; }));
    this.full = (1 << n) - 1;
    // houses: rows, columns, regions, extras (each holds every digit once)
    this.houses = [];
    this.houseKind = [];
    for (let y = 0; y < n; y++) { this.houses.push(Array.from({ length: n }, (_, x) => y * n + x)); this.houseKind.push('row'); }
    for (let x = 0; x < n; x++) { this.houses.push(Array.from({ length: n }, (_, y) => y * n + x)); this.houseKind.push('col'); }
    const regs = Array.from({ length: n }, () => []);
    this.regions.forEach((r, i) => regs[r].push(i));
    for (const r of regs) { this.houses.push(r); this.houseKind.push('box'); }
    for (const e of p.extra || []) { if (e.length === n) { this.houses.push(e); this.houseKind.push(p.extraKind || 'extra'); } }
    this.cellHouses = Array.from({ length: this.count }, () => []);
    this.houses.forEach((h, hi) => h.forEach((c) => this.cellHouses[c].push(hi)));
    // peers: may not share a digit
    this.peers = Array.from({ length: this.count }, () => new Set());
    const link = (a, b) => { if (a !== b) { this.peers[a].add(b); this.peers[b].add(a); } };
    for (const h of this.houses) for (const a of h) for (const b of h) link(a, b);
    for (const c of this.cages) for (const a of c.cells) for (const b of c.cells) link(a, b);
    this.moves = [...(p.antiKnight ? KNIGHT : []), ...(p.antiKing ? KING : [])];
    for (let i = 0; i < this.count; i++) {
      const y = Math.floor(i / n), x = i % n;
      for (const [dy, dx] of this.moves) {
        const yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < n && xx >= 0 && xx < n) link(i, yy * n + xx);
      }
    }
    this.peers = this.peers.map((s) => [...s]);
    this.history = [];
    this.mistakes = 0;
    this.hints = 0;
    this.done = new Set(); // houses/cages already celebrated
  }

  isGiven(i) { return this.givens[i] !== 0; }
  /** Bitmask of digits not used by any peer of i (and allowed by parity). */
  candidates(i) {
    let used = 0;
    for (const p of this.peers[i]) if (this.values[p]) used |= 1 << (this.values[p] - 1);
    let m = this.full & ~used;
    if (this.parity && this.parity[i]) {
      let par = 0;
      for (let d = 1; d <= this.n; d++) if ((this.parity[i] === 2) === (d % 2 === 0)) par |= 1 << (d - 1);
      m &= par;
    }
    return m;
  }
  /** Cells that break a rule with cell i's digit (same digit among its peers). */
  conflictsOf(i) {
    const d = this.values[i];
    if (!d) return [];
    return this.peers[i].filter((p) => this.values[p] === d);
  }
  /** All cells currently in conflict. */
  allConflicts() {
    const out = new Set();
    for (let i = 0; i < this.count; i++) for (const p of this.conflictsOf(i)) { out.add(i); out.add(p); }
    return out;
  }
  /** How many of each digit are placed (index 1..n). */
  digitCounts() {
    const c = new Array(this.n + 1).fill(0);
    for (const v of this.values) if (v) c[v]++;
    return c;
  }
  filled() { return this.values.every((v) => v !== 0); }
  solved() { return this.values.every((v, i) => v === this.solution[i]); }
  /** Number of correct non-given cells and of cells to fill. */
  progress() {
    let ok = 0, todo = 0;
    for (let i = 0; i < this.count; i++) if (!this.givens[i]) { todo++; if (this.values[i] === this.solution[i]) ok++; }
    return { ok, todo };
  }

  _push(i) { this.history.push({ i, v: this.values[i], w: this.wrong[i], notes: this.notes.slice() }); if (this.history.length > 500) this.history.shift(); }

  /**
   * Place digit d in cell i (0 erases). check: compare with the solution.
   * Returns { changed, correct, wrong, units: [{kind, cells}], solved }.
   */
  place(i, d, { check = true, autoNotes = true } = {}) {
    if (this.isGiven(i) || this.values[i] === d) return { changed: false };
    this._push(i);
    this.values[i] = d;
    this.notes[i] = 0;
    const correct = d === 0 || d === this.solution[i];
    this.wrong[i] = d && check && !correct ? 1 : 0;
    if (d && !correct && check) this.mistakes++;
    if (d && autoNotes && (correct || !check)) for (const p of this.peers[i]) this.notes[p] &= ~(1 << (d - 1));
    const units = d && (correct || !check) ? this._newUnits(i) : [];
    return { changed: true, correct, wrong: !!this.wrong[i], units, solved: this.solved() };
  }
  /** Units (houses and killer cages) through i that are now complete and correct. */
  _newUnits(i) {
    const out = [];
    const ok = (cells) => cells.every((c) => this.values[c] && this.values[c] === this.solution[c]);
    for (const hi of this.cellHouses[i]) {
      const key = 'h' + hi;
      if (!this.done.has(key) && ok(this.houses[hi])) { this.done.add(key); out.push({ kind: this.houseKind[hi], cells: this.houses[hi] }); }
    }
    const ci = this.cageOf[i];
    if (ci >= 0 && !this.done.has('c' + ci) && ok(this.cages[ci].cells)) { this.done.add('c' + ci); out.push({ kind: 'cage', cells: this.cages[ci].cells }); }
    return out;
  }
  toggleNote(i, d) {
    if (this.values[i] || this.isGiven(i)) return false;
    this._push(i);
    this.notes[i] ^= 1 << (d - 1);
    return true;
  }
  /** Pencil in every candidate in every empty cell. */
  fillNotes() {
    this.history.push({ i: -1, notes: this.notes.slice() });
    for (let i = 0; i < this.count; i++) if (!this.values[i]) this.notes[i] = this.candidates(i);
  }
  clearNotes() {
    this.history.push({ i: -1, notes: this.notes.slice() });
    this.notes.fill(0);
  }
  undo() {
    const h = this.history.pop();
    if (!h) return -1;
    if (h.i >= 0) { this.values[h.i] = h.v; this.wrong[h.i] = h.w; }
    this.notes.set(h.notes);
    return h.i;
  }

  /**
   * A hint: the easiest next step a person could find, with the reason.
   * { cell, digit, reason: 'wrong'|'naked'|'hidden'|'cage'|'reveal', house }
   */
  hint() {
    for (let i = 0; i < this.count; i++) if (this.values[i] && this.values[i] !== this.solution[i]) return { cell: i, digit: this.solution[i], reason: 'wrong' };
    const empty = [];
    for (let i = 0; i < this.count; i++) if (!this.values[i]) empty.push(i);
    if (!empty.length) return null;
    // a cage with one empty cell
    for (const c of this.cages) {
      const open = c.cells.filter((x) => !this.values[x]);
      if (open.length === 1) return { cell: open[0], digit: this.solution[open[0]], reason: 'cage', cells: c.cells };
    }
    // hidden single in a house
    for (let hi = 0; hi < this.houses.length; hi++) {
      const h = this.houses[hi];
      for (let d = 1; d <= this.n; d++) {
        const bit = 1 << (d - 1);
        if (h.some((c) => this.values[c] === d)) continue;
        const spots = h.filter((c) => !this.values[c] && this.candidates(c) & bit);
        if (spots.length === 1 && this.solution[spots[0]] === d) return { cell: spots[0], digit: d, reason: 'hidden', house: this.houseKind[hi], cells: h };
      }
    }
    // naked single
    for (const i of empty) {
      const c = this.candidates(i);
      if (c && (c & (c - 1)) === 0 && this.solution[i] === 31 - Math.clz32(c) + 1) return { cell: i, digit: this.solution[i], reason: 'naked' };
    }
    // nothing simple: reveal the empty cell with the fewest candidates
    let best = empty[0], bc = 99;
    for (const i of empty) { const k = popcount(this.candidates(i)); if (k < bc) { bc = k; best = i; } }
    return { cell: best, digit: this.solution[best], reason: 'reveal' };
  }

  /** Serializable snapshot for saving a game in progress. */
  snapshot() {
    return { values: [...this.values], notes: [...this.notes], wrong: [...this.wrong], mistakes: this.mistakes, hints: this.hints };
  }
  restore(s) {
    if (!s || s.values?.length !== this.count) return;
    s.values.forEach((v, i) => { if (!this.givens[i]) this.values[i] = v; });
    this.notes.set(s.notes.slice(0, this.count));
    this.wrong.set(s.wrong.slice(0, this.count));
    this.mistakes = s.mistakes | 0;
    this.hints = s.hints | 0;
    for (let i = 0; i < this.count; i++) if (this.values[i] === this.solution[i]) this._newUnits(i);
  }
}

export function popcount(m) { let c = 0; while (m) { m &= m - 1; c++; } return c; }

/** Par time in seconds for a puzzle (time bonus falls to 0 at par). */
export function parTime(p) {
  const empty = p.givens.filter((g) => !g).length;
  const per = [6, 8, 11, 15, 20, 26][['super-easy', 'easy', 'normal', 'hard', 'super-hard', 'insane'].indexOf(p.difficulty)] || 12;
  return Math.round(30 + empty * per * (p.cages && p.cages.length ? 1.3 : 1));
}

/** Seed of the daily puzzle for a date (same for every player that day). */
export function dailySeed(date = new Date()) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}
/** Variant of the daily puzzle: cycles through the 9×9 variants by day. */
export function dailyVariant(date = new Date()) {
  const ids = ['classic', 'diagonal', 'windoku', 'jigsaw', 'killer', 'evenodd', 'centerdot', 'antiknight', 'classic', 'antiking'];
  return ids[Math.floor(date.getTime() / 86400000) % ids.length];
}
