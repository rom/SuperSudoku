// Every text exists in every language with the same placeholders, and every
// key the client asks for exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { detectLanguage } from '../js/i18n.js';
import { defaults } from '../js/store.js';

const web = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, web), 'utf8');
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? flat(v, `${p}${k}.`) : [[p + k, v]]));
const load = (f) => Object.fromEntries(flat(JSON.parse(read(`i18n/${f}`))));
const holes = (v) => [...new Set(JSON.stringify(v).match(/\{[\w:]+\}/g))].sort().join();
const en = load('en.json');

for (const f of readdirSync(new URL('i18n/', web)).filter((x) => x !== 'en.json')) {
  test(`${f} has every text with its placeholders`, () => {
    const other = load(f);
    assert.deepEqual(Object.keys(other).sort(), Object.keys(en).sort());
    assert.deepEqual(Object.keys(en).filter((k) => !String(other[k]).trim() || holes(en[k]) !== holes(other[k])), []);
  });
}

test('every key in the client has a text', () => {
  const files = readdirSync(new URL('js/', web), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`);
  const missing = [];
  for (const f of ['index.html', ...files]) {
    for (const [, a, b] of read(f).replace(/^\s*\/\/.*$/gm, '').matchAll(/(?<![\w.$])t\(\s*'([^'\\]+)'|data-i18n(?:-\w+)*="([^"]+)"/g)) {
      const key = a || b; // t('chapter' + n) needs a key that starts like that
      if (!(key in en) && !Object.keys(en).some((k) => k.startsWith(key))) missing.push(`${f}: ${key}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('language order: saved choice, browser, server, English', () => {
  assert.equal(defaults({ language: 'sv' }).settings.language, 'auto'); // only the player's choice is saved
  assert.equal(detectLanguage('en', ['fi', 'sv-SE', 'en']), 'sv');
  assert.equal(detectLanguage('sv', ['en-GB', 'sv']), 'en');
  assert.equal(detectLanguage('sv', ['fi', 'fr']), 'sv');
  assert.equal(detectLanguage('auto', ['fi']), 'en');
});
