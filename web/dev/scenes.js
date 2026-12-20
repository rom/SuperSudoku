// Scene preview: scenes.html?id=garden&mood=night&season=autumn&seed=3&t=2&board=1
// Keys: S next scene, M next mood, N next season. board=1 draws the board area.
import { Stage, SCENE_IDS, MOODS, SEASONS } from '../js/art/scenes.js';
const q = new URLSearchParams(location.search);
let si = Math.max(0, SCENE_IDS.indexOf(q.get('id') || 'garden'));
let mi = Math.max(0, MOODS.indexOf(q.get('mood') || 'day'));
let ni = Math.max(0, SEASONS.indexOf(q.get('season') || 'spring'));
const seed = +(q.get('seed') || 1), T = q.get('t');
const st = new Stage();
const cv = document.getElementById('c'), ctx = cv.getContext('2d'), info = document.getElementById('info');
addEventListener('keydown', (e) => {
  if (e.key === 's') si = (si + 1) % SCENE_IDS.length;
  if (e.key === 'm') mi = (mi + 1) % MOODS.length;
  if (e.key === 'n') ni = (ni + 1) % SEASONS.length;
});
const t0 = performance.now();
function frame(now) {
  const dpr = devicePixelRatio || 1, w = innerWidth, h = innerHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  st.set(SCENE_IDS[si], MOODS[mi], seed, SEASONS[ni]);
  const t = T != null ? +T : (now - t0) / 1000;
  const a = performance.now();
  st.drawBack(ctx, w, h, t, dpr, 1);
  if (q.get('board')) { const s = Math.min(w, h) * 0.8; ctx.fillStyle = 'rgba(246,239,224,0.92)'; ctx.fillRect((w - s) / 2, (h - s) / 2, s, s); }
  st.drawFront(ctx, w, h, t);
  info.textContent = `${SCENE_IDS[si]} / ${MOODS[mi]} / ${SEASONS[ni]}  ${(performance.now() - a).toFixed(1)} ms`;
  if (T == null) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
