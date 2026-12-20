// Character preview: chars.html?ids=kitsune,tanuki&mood=happy&action=bow&t=1.2&still=1&hp=0.5
// Without ids every character is shown. Click to cycle moods.
import { Character } from '../js/art/character.js';
import { CHARACTERS } from '../js/art/characters.js';
const q = new URLSearchParams(location.search);
const ids = (q.get('ids') || Object.keys(CHARACTERS).join(',')).split(',');
const moods = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
let mi = Math.max(0, moods.indexOf(q.get('mood') || 'idle'));
const chars = ids.map((id) => new Character(id));
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const info = document.getElementById('info');
function apply() {
  for (const c of chars) {
    c.setMood(moods[mi]);
    if (q.get('action')) c.act(q.get('action'));
    if (q.get('hp')) c.setHP(+q.get('hp'));
    if (q.get('talk')) c.say(100);
  }
  info.textContent = moods[mi] + (q.get('action') ? ' / ' + q.get('action') : '');
}
apply();
cv.onclick = () => { mi = (mi + 1) % moods.length; apply(); };
const still = q.get('still'), T = +(q.get('t') || 0);
if (still) for (const c of chars) { c.update(T || 0.5); c.s.blink = 0; if (q.get('action')) { c.s.actionT = +(q.get('at') || 0.5); } }
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const dpr = devicePixelRatio || 1, w = innerWidth, h = innerHeight;
  if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d9cbb0'); g.addColorStop(1, '#8c7a5e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const n = chars.length, colW = w / n, floor = h * 0.9;
  chars.forEach((c, i) => {
    if (!still) c.update(dt);
    const t0 = performance.now();
    const hh = Math.min(h * 0.8 * (c.boss ? 1 : 0.85), colW * 1.3 * c.art.height / c.art.width);
    c.draw(ctx, colW * (i + 0.5), floor, hh);
    c.ms = performance.now() - t0;
    ctx.fillStyle = '#000'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${c.id} ${c.ms.toFixed(2)}ms`, colW * (i + 0.5), h - 8);
  });
  if (!still) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
