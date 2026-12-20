// Tests for the audio modules that run in Node without a browser:
//   node --test web/test/audio.test.mjs
// Web Audio itself is exercised by the dev page (web/dev/audio.html?check=1).
import test from 'node:test';
import assert from 'node:assert/strict';

import { Audio, SFX_NAMES, TRACK_IDS, SCENE_IDS } from '../js/audio.js';
import {
  SCALES, scaleMidi, nearestDeg, parseProg, chordPcs, voiceChord, swingTime, hash, makeRng,
  levelSong, trackSong, songDigest, sceneForLevel, compose, STYLES, PROGS, QUALITY,
} from '../js/audio-theory.js';

test('audio.js imports in Node and is a quiet no-op without Web Audio', () => {
  const a = new Audio();
  assert.equal(a.unlock(), false);
  assert.equal(a.sfx('click'), false);
  a.playMusic({ track: 'level', level: 3, scene: 'beach' });
  a.setMusicVolume(0.3); a.setSfxVolume(2); a.setMuted(true);
  a.stopMusic(); a.suspend(); a.resume();
  assert.equal(a.vol.sfx, 1);
  assert.equal(a.stats().playing, false);
});

test('contract names are all present', () => {
  for (const n of ['click', 'hover', 'open', 'close', 'select', 'place', 'note', 'erase', 'undo', 'wrong', 'hint', 'unit', 'solved',
    'levelWin', 'levelLose', 'heart', 'bossHit', 'bossAttack', 'gong', 'start', 'tick', 'star', 'petal']) assert.ok(SFX_NAMES.includes(n), n);
  assert.deepEqual([...TRACK_IDS].sort(), ['boss', 'finale', 'level', 'menu', 'victory']);
  assert.deepEqual(SCENE_IDS, ['garden', 'castle', 'gameroom', 'livingroom', 'beach', 'lounge']);
});

test('Japanese scales have the right intervals', () => {
  assert.deepEqual(SCALES.in, [0, 1, 5, 7, 8]);
  assert.deepEqual(SCALES.yo, [0, 2, 5, 7, 9]);
  assert.deepEqual(SCALES.hirajoshi, [0, 2, 3, 7, 8]);
  assert.deepEqual(SCALES.ryukyu, [0, 4, 5, 7, 11]);
  assert.deepEqual(SCALES.majpenta, [0, 2, 4, 7, 9]);
  for (const k in SCALES) {
    const s = SCALES[k];
    assert.equal(s[0], 0, k);
    for (let i = 1; i < s.length; i++) assert.ok(s[i] > s[i - 1] && s[i] < 12, k);
  }
});

test('scaleMidi walks octaves and nearestDeg inverts it', () => {
  assert.equal(scaleMidi(60, 'in', 0), 60);
  assert.equal(scaleMidi(60, 'in', 1), 61);
  assert.equal(scaleMidi(60, 'in', 5), 72);
  assert.equal(scaleMidi(60, 'in', -1), 56);
  assert.equal(scaleMidi(62, 'yo', 7), 62 + 12 + 5);
  for (const sc of ['in', 'yo', 'hirajoshi', 'ryukyu']) for (let d = -6; d < 12; d++) assert.equal(nearestDeg(57, sc, scaleMidi(57, sc, d)), d);
});

test('chords and voicing', () => {
  const bars = parseProg('5:M7 7:7 4:m7|9:m7');
  assert.equal(bars.length, 3);
  assert.equal(bars[2].length, 2);
  assert.deepEqual(chordPcs(60, bars[0][0]), [5, 9, 0, 4]); // F A C E
  for (const id in PROGS) for (const p of PROGS[id]) for (const bar of parseProg(p)) for (const c of bar) assert.ok(QUALITY[c.q], id + ' ' + p);
  const v = voiceChord([0, 4, 7], null, 55, 74);
  assert.ok(v.every((n) => n >= 55 && n <= 74));
  assert.deepEqual(v.map((n) => n % 12).sort((a, b) => a - b), [0, 4, 7]);
});

test('swing and rng helpers', () => {
  assert.equal(swingTime(1.5, 0), 1.5);
  assert.ok(swingTime(1.5, 0.16) > 1.5);
  assert.equal(swingTime(2, 0.16), 2);
  const a = makeRng(42), b = makeRng(42);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
  assert.notEqual(hash('a', 1), hash('a', 2));
});

test('same level + seed -> identical song (deterministic)', () => {
  for (const lv of [1, 7, 10, 23, 40]) {
    const a = songDigest(levelSong(lv, sceneForLevel(lv), 0), 48);
    const b = songDigest(levelSong(lv, sceneForLevel(lv), 0), 48);
    assert.equal(a, b, 'level ' + lv);
  }
  // also bar-by-bar, and independent of the order bars are requested in
  const s1 = levelSong(5, 'beach'), s2 = levelSong(5, 'beach');
  const fwd = []; for (let i = 0; i < 40; i++) fwd.push(JSON.stringify(s1.bar(i)));
  for (let i = 39; i >= 0; i--) assert.equal(JSON.stringify(s2.bar(i)), fwd[i]);
});

test('all 40 levels get different music; the seed varies it too', () => {
  const seen = new Set();
  for (let lv = 1; lv <= 40; lv++) {
    const d = songDigest(levelSong(lv, sceneForLevel(lv), 0), 24);
    assert.ok(!seen.has(d), 'duplicate music for level ' + lv);
    seen.add(d);
  }
  assert.notEqual(songDigest(levelSong(3, 'garden', 0)), songDigest(levelSong(3, 'garden', 1)));
  assert.notEqual(songDigest(levelSong(3, 'garden', 0)), songDigest(levelSong(3, 'castle', 0)));
});

test('scene shapes the style; boss levels are boss music', () => {
  assert.equal(levelSong(3, 'lounge').style, 'lounge');
  assert.equal(levelSong(3, 'lounge').parts.bass, 'upright');
  assert.equal(levelSong(4, 'gameroom').bassStyle, 'chipOct');
  assert.equal(levelSong(10, 'castle').style, 'boss');
  assert.equal(levelSong(40, 'lounge').style, 'finale');
  assert.equal(levelSong(40, 'lounge', 0, false).style, 'lounge');
  assert.equal(levelSong(5, 'livingroom').beats, 3);
  for (const sc of SCENE_IDS) assert.ok(STYLES[sc], sc);
});

test('songs are well formed, in range and loop seamlessly', () => {
  const songs = [trackSong('menu'), trackSong('boss', { level: 20 }), trackSong('finale'), ...SCENE_IDS.map((s, i) => levelSong(i + 1, s))];
  for (const s of songs) {
    assert.ok(s.tempo >= 60 && s.tempo <= 170, s.label);
    assert.ok(s.loop);
    let notes = 0;
    for (let i = 0; i < s.introBars + s.formBars * 3; i++) {
      for (const e of s.bar(i)) {
        assert.ok(e.t >= 0 && e.t < s.beats + 1e-9, `${s.label} bar ${i}: t=${e.t}`);
        assert.ok(e.d > 0 && e.v > 0 && e.v <= 1.2, s.label);
        if (e.n != null) { notes++; assert.ok(e.n >= 24 && e.n <= 100, `${s.label} note ${e.n}`); }
        if (e.ns) for (const n of e.ns) assert.ok(n >= 24 && n <= 100, s.label);
      }
      // the music never stops: every bar after the intro has something in it
      if (i >= s.introBars) assert.ok(s.bar(i).length > 0, `${s.label} bar ${i} empty`);
    }
    assert.ok(notes > 50, s.label);
  }
});

test('each pass through the form is arranged differently (music evolves)', () => {
  const s = levelSong(13, 'garden');
  const pass = (L) => { const out = []; for (let i = 0; i < s.formBars; i++) out.push(JSON.stringify(s.bar(s.introBars + L * s.formBars + i))); return out.join(); };
  assert.notEqual(pass(0), pass(1));
  assert.notEqual(pass(1), pass(2));
});

test('victory is a short one-shot sting', () => {
  const v = trackSong('victory');
  assert.equal(v.loop, false);
  assert.ok(v.bar(0).length > 5);
  assert.equal(v.bar(5).length, 0);
});

test('the menu theme is a fixed, hand-written melody', () => {
  const a = songDigest(trackSong('menu', { seed: 1 })), b = songDigest(trackSong('menu', { seed: 2 }));
  assert.equal(a, b);
  const m = compose('garden', 1);
  assert.ok(m.sections.A.mel.length === 8);
});
