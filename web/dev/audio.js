// Dev page for the audio engine: play every track, level and effect; run
// offline renders (OfflineAudioContext) and report level/peak/clipping.
//   /dev/audio.html            interactive
//   /dev/audio.html?check=1    renders everything, result in window.__audioReport
import { Audio, renderOffline, SFX_NAMES, SFX_EXTRA, SCENE_IDS } from '../js/audio.js';
import { levelSong, describe, sceneForLevel } from '../js/audio-theory.js';

const audio = new Audio();
window.__audio = audio;
const app = document.getElementById('app');
document.documentElement.style.overflow = 'auto';
document.body.style.overflow = 'auto';
document.body.style.height = 'auto';
Object.assign(app.style, { color: '#eee', font: '14px system-ui, sans-serif', padding: '12px', maxWidth: '1200px' });

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) { if (k === 'style') Object.assign(e.style, props[k]); else if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k]); else e[k] = props[k]; }
  for (const c of kids) e.append(c);
  return e;
}
const btn = (label, fn, id) => el('button', { textContent: label, id: id || '', onclick: () => { audio.unlock(); fn(); }, style: { margin: '2px', padding: '4px 8px', background: '#2b2f3a', color: '#fff', border: '1px solid #555', borderRadius: '4px', cursor: 'pointer' } });
const section = (title) => { const s = el('div', { style: { margin: '10px 0' } }, el('h3', { textContent: title, style: { margin: '6px 0' } })); app.append(s); return s; };

app.append(el('h2', { textContent: 'SuperSudoku audio' }));
const status = el('pre', { id: 'status', style: { background: '#1a1c22', padding: '8px', whiteSpace: 'pre-wrap', minHeight: '3em' } });

let scene = '';
const sel = el('select', { onchange: (e) => { scene = e.target.value; } }, el('option', { value: '', textContent: '(scene from level)' }), ...SCENE_IDS.map((s) => el('option', { value: s, textContent: s })));
const ctl = section('Controls');
ctl.append(btn('unlock', () => {}, 'unlock'), btn('stop music', () => audio.stopMusic(1), 'stop'), btn('suspend', () => audio.suspend()), btn('resume', () => audio.resume()),
  btn('mute', () => audio.setMuted(!audio.muted)), ' scene: ', sel);
for (const [name, fn] of [['music', (v) => audio.setMusicVolume(v)], ['sfx', (v) => audio.setSfxVolume(v)]]) {
  ctl.append(' ' + name + ' ', el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: name === 'music' ? 0.6 : 0.8, oninput: (e) => fn(+e.target.value) }));
}

const tr = section('Tracks');
for (const t of ['menu', 'boss', 'finale', 'victory']) tr.append(btn(t, () => audio.playMusic({ track: t, level: 10, scene: scene || undefined }), 'track-' + t));

const lv = section('Levels (each has its own piece)');
for (let l = 1; l <= 40; l++) {
  lv.append(btn(String(l), () => {
    audio.playMusic({ track: 'level', level: l, scene: scene || sceneForLevel(l) });
    const s = levelSong(l, scene || sceneForLevel(l));
    status.textContent = JSON.stringify(describe(s));
  }, 'level-' + l));
}

const fx = section('Sound effects');
for (const n of SFX_NAMES) fx.append(btn(n, () => audio.sfx(n, { pan: (Math.random() - 0.5) * 0.6 }), 'sfx-' + n));
fx.append(el('br'), 'extras: ');
for (const n of SFX_EXTRA) fx.append(btn(n, () => audio.sfx(n), 'sfx-' + n));

const chk = section('Offline render checks');
chk.append(btn('run checks', () => runChecks(), 'run-checks'));
app.append(status);
const table = el('pre', { id: 'report', style: { fontSize: '12px' } });
app.append(table);

setInterval(() => { const s = audio.stats(); if (s.song || s.voices) status.dataset.stats = JSON.stringify(s); }, 500);

async function runChecks() {
  const jobs = [];
  for (const t of ['menu', 'boss', 'finale', 'victory']) jobs.push({ kind: 'music', track: t, level: 10, seconds: t === 'victory' ? 5 : 8 });
  for (let l = 1; l <= 40; l++) jobs.push({ kind: 'music', track: 'level', level: l, seconds: 8 });
  for (const s of SCENE_IDS) jobs.push({ kind: 'music', track: 'level', level: 3, scene: s, seconds: 8 });
  for (const n of [...SFX_NAMES, ...SFX_EXTRA]) jobs.push({ kind: 'sfx', name: n, seconds: 2.5 });
  const rows = [];
  let bad = 0;
  for (const j of jobs) {
    try {
      const r = await renderOffline({ ...j, sampleRate: 16000 });
      const label = j.kind === 'sfx' ? 'sfx ' + j.name : `${j.track} ${j.level}${j.scene ? ' ' + j.scene : ''} [${r.song.style} ${r.song.scale} ${r.song.tempo}bpm ${r.song.parts.lead}]`;
      const silent = j.kind === 'sfx' ? r.peak < 0.01 : r.rms < 0.01;
      const flag = r.clipped ? 'CLIP' : silent ? 'SILENT' : 'ok';
      if (flag !== 'ok') bad++;
      rows.push({ label, peak: +r.peak.toFixed(3), rms: +r.rms.toFixed(4), silentWin: r.silentWindows, voices: r.voicesTotal, ms: r.ms, flag });
    } catch (e) {
      bad++; rows.push({ label: JSON.stringify(j), flag: 'ERROR ' + e.message });
    }
    table.textContent = rows.map((r) => `${r.flag.padEnd(6)} ${String(r.peak).padEnd(6)} rms ${String(r.rms).padEnd(7)} sw ${String(r.silentWin).padEnd(3)} v ${String(r.voices).padEnd(5)} ${String(r.ms).padStart(5)}ms  ${r.label}`).join('\n');
  }
  window.__audioReport = { rows, bad };
  status.textContent = `checks done: ${rows.length} renders, ${bad} problems`;
}

if (new URLSearchParams(location.search).get('check')) runChecks();
