// Client puzzle model tests: node --test web/test/*.test.mjs
// Fixtures are puzzles produced by the Go generator (/api/puzzle).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sudoku, symbol, digitFromKey, VARIANTS } from '../js/sudoku.js';

const FIX = JSON.parse(readFileSync(new URL('./puzzles.fixture.json', import.meta.url)));

test('symbols and keys', () => {
  assert.equal(symbol(9, 9), '9');
  assert.equal(symbol(10, 16), 'A');
  assert.equal(symbol(16, 16), 'G');
  assert.equal(digitFromKey('a', 16), 10);
  assert.equal(digitFromKey('a', 9), 0);
  assert.equal(digitFromKey('7', 6), 0);
  assert.equal(digitFromKey('6', 6), 6);
});

for (const [id, p] of Object.entries(FIX)) {
  test(`${id}: fixture matches the variant table`, () => {
    assert.equal(p.size, VARIANTS[id].n);
    assert.equal(p.givens.length, p.size * p.size);
  });

  test(`${id}: solution respects every peer constraint`, () => {
    const s = new Sudoku(p);
    for (let i = 0; i < s.count; i++) for (const q of s.peers[i]) assert.notEqual(s.solution[i], s.solution[q], `cells ${i} and ${q}`);
    for (const c of s.cages) assert.equal(c.cells.reduce((a, x) => a + s.solution[x], 0), c.sum);
  });

  test(`${id}: hints alone solve the puzzle`, () => {
    const s = new Sudoku(p);
    let guard = s.count + 5, solved = false;
    while (guard-- > 0) {
      const h = s.hint();
      if (!h) break;
      assert.equal(h.digit, s.solution[h.cell]);
      const r = s.place(h.cell, h.digit);
      assert.ok(r.correct);
      if (r.solved) { solved = true; break; }
    }
    assert.ok(solved);
    assert.ok(s.solved());
  });

  test(`${id}: wrong digits are counted and undo restores`, () => {
    const s = new Sudoku(p);
    const i = s.givens.findIndex((g) => g === 0);
    const wrong = (s.solution[i] % s.n) + 1;
    const r = s.place(i, wrong);
    assert.ok(r.changed && !r.correct && r.wrong);
    assert.equal(s.mistakes, 1);
    assert.equal(s.hint().reason, 'wrong');
    assert.equal(s.undo(), i);
    assert.equal(s.values[i], 0);
  });

  test(`${id}: candidates never exclude the solution`, () => {
    const s = new Sudoku(p);
    s.fillNotes();
    for (let i = 0; i < s.count; i++) if (!s.values[i]) assert.ok(s.notes[i] & (1 << (s.solution[i] - 1)), `cell ${i}`);
  });
}
