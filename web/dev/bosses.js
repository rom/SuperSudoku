// Boss contact sheet: bosses.html?id=oni&mode=moods|actions|hp|perf&t=1.3&at=0.5&action=attack
import { Character } from '../js/art/character.js';
const q = new URLSearchParams(location.search);
const id = q.get('id') || 'oni', mode = q.get('mode') || 'moods', T = +(q.get('t') || 1.3);
const moods = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
const cells = [];
if (mode === 'moods') for (const m of moods) cells.push({ label: m, mood: m });
if (mode === 'actions') {
  const act = q.get('action');
  const list = act ? [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.75, 0.9, 1].map((a) => ({ label: act + ' ' + a, action: act, at: a }))
    : ['place', 'bow', 'hit', 'attack', 'cheer', 'enter', 'defeat'].map((a) => ({ label: a, action: a, at: +(q.get('at') || 0.5) }));
  cells.push(...list);
}
if (mode === 'hp') for (const hp of [1, 0.7, 0.45, 0.25, 0.08]) cells.push({ label: 'hp ' + hp, hp, mood: q.get('mood') || 'idle' });
if (mode === 'one') cells.push({ label: id, mood: q.get('mood') || 'idle', action: q.get('action'), at: +(q.get('at') || 0.5), hp: +(q.get('hp') || 1) });
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const dpr = devicePixelRatio || 1, w = innerWidth, h = innerHeight;
cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, q.get('bg') || '#3a3050'); g.addColorStop(1, '#1a1424');
ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
const cols = Math.min(cells.length, +(q.get('cols') || 5)), rows = Math.ceil(cells.length / cols);
const cw = w / cols, ch = h / rows;
let total = 0, n = 0;
cells.forEach((c, i) => {
  const ch0 = new Character(id, { quality: +(q.get('q') ?? 2) });
  const s = ch0.s;
  s.t = T; s.mood = c.mood || 'idle'; s.prevMood = 'idle'; s.moodT = 5; s.blink = 0; s.breath = Math.sin(T * 1.7);
  s.look = { x: 0.2, y: 0 }; s.talk = q.get('talk') ? 0.6 : 0;
  if (c.action) { s.action = c.action; s.actionT = c.at; }
  if (c.hp !== undefined) s.hp = c.hp;
  const x = cw * (i % cols + 0.5), y = ch * (Math.floor(i / cols) + 0.86);
  const hh = Math.min(ch * 0.7, cw * 0.9 * ch0.art.height / ch0.art.width);
  ctx.save(); ctx.beginPath(); ctx.rect(cw * (i % cols), ch * Math.floor(i / cols), cw, ch); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.moveTo(cw * (i % cols), y); ctx.lineTo(cw * (i % cols + 1), y); ctx.stroke();
  const t0 = performance.now();
  const reps = mode === 'perf' ? 1 : 1;
  for (let r = 0; r < reps; r++) ch0.draw(ctx, x, y, hh);
  total += performance.now() - t0; n++;
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(c.label, x, ch * (Math.floor(i / cols) + 1) - 6);
});
// perf: draw 300 times at quality 2 offscreen-ish
const pc = new Character(id, { quality: +(q.get('q') ?? 2) });
pc.s.t = T; pc.s.mood = q.get('mood') || 'idle'; pc.s.moodT = 5; if (q.get('action')) { pc.s.action = q.get('action'); pc.s.actionT = +(q.get('at') || 0.5); }
if (q.get('hp')) pc.s.hp = +q.get('hp');
const oc = document.createElement('canvas'); oc.width = 600; oc.height = 700; const octx = oc.getContext('2d');
for (let i = 0; i < 30; i++) pc.draw(octx, 300, 680, 600);
const t1 = performance.now(); const N = 200;
for (let i = 0; i < N; i++) { pc.s.t += 0.016; pc.draw(octx, 300, 680, 600); }
const ms = (performance.now() - t1) / N;
document.getElementById('info').textContent = `${id} avg draw ${ms.toFixed(3)} ms`;
console.warn(`PERF ${id} ${ms.toFixed(3)} ms`);
