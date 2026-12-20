// Grid preview for one character (charsB dev tool):
// charsB.html?id=obaachan&set=moods&t=1.3&talk=0.5   (3x3 moods)
// charsB.html?id=obaachan&set=actions&action=bow     (actionT 0.1..0.9)
// charsB.html?id=obaachan&set=perf                   (timing)
import { CHARACTERS } from '../js/art/characters.js';
const q = new URLSearchParams(location.search);
const art = CHARACTERS[q.get('id') || 'obaachan'];
const set = q.get('set') || 'moods';
const T = +(q.get('t') || 1.3);
const moods = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
const mk = (o) => Object.assign({ t: T, mood: 'idle', moodT: 3, prevMood: 'idle', blink: +(q.get('blink') || 0), look: { x: +(q.get('lx') || 0), y: +(q.get('ly') || 0) },
  talk: +(q.get('talk') || 0), breath: Math.sin(T * 1.7), action: null, actionT: 0, hp: 1, quality: +(q.get('q') ?? 2) }, o);
let cells = [];
if (set === 'moods') cells = moods.map((m) => [m, mk({ mood: m })]);
else if (set === 'actions') {
  const acts = (q.get('action') || 'place,bow,hit,cheer,enter,defeat').split(',');
  const ts = (q.get('ts') || '0.15,0.35,0.5,0.7,0.95').split(',').map(Number);
  for (const a of acts) for (const at of ts) cells.push([a + ' ' + at, mk({ action: a, actionT: at, mood: q.get('mood') || 'idle' })]);
} else if (set === 'one') cells = [[q.get('mood') || 'idle', mk({ mood: q.get('mood') || 'idle', action: q.get('action'), actionT: +(q.get('at') || 0.5) })]];
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1;
cv.width = w * dpr; cv.height = h * dpr;
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e6dcc6'); g.addColorStop(1, '#9c8a6c');
ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
if (set === 'perf') {
  const PX = +(q.get('px') || h * 0.8);
  const res = [];
  for (const m of moods) {
    const st = mk({ mood: m });
    for (let i = 0; i < 20; i++) { st.t = i * 0.1; ctx.save(); ctx.translate(w / 2, h * 0.9); ctx.scale(PX / art.height, PX / art.height); art.draw(ctx, st); ctx.restore(); }
    const t0 = performance.now(), N = 200;
    for (let i = 0; i < N; i++) { st.t = i * 0.037; st.talk = (i % 5) / 5; ctx.save(); ctx.translate(w / 2, h * 0.9); ctx.scale(PX / art.height, PX / art.height); art.draw(ctx, st); ctx.restore(); }
    ctx.getImageData(0, 0, 1, 1);
    res.push(m + ' ' + ((performance.now() - t0) / N).toFixed(3) + 'ms');
  }
  console.warn('PERF ' + art.id + ': ' + res.join(', '));
  document.getElementById('info').textContent = res.join(' | ');
} else {
  const n = cells.length, cols = set === 'actions' ? (q.get('ts') || '0.15,0.35,0.5,0.7,0.95').split(',').length : Math.ceil(Math.sqrt(n * w / h * 0.75));
  const rows = Math.ceil(n / cols), cw = w / cols, ch = h / rows;
  ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
  cells.forEach(([label, st], i) => {
    const cx = (i % cols + 0.5) * cw, cy = (Math.floor(i / cols) + 0.93) * ch;
    const sc = Math.min(ch * 0.85 / art.height, cw * 0.95 / art.width);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
    try { art.draw(ctx, st); } catch (e) { console.error(e.stack); }
    ctx.restore();
    ctx.fillStyle = '#000'; ctx.fillText(label, cx, cy + 14);
  });
  // draw the head frame for checking
  if (q.get('frame')) cells.forEach(([, st], i) => {
    const cx = (i % cols + 0.5) * cw, cy = (Math.floor(i / cols) + 0.93) * ch, sc = Math.min(ch * 0.85 / art.height, cw * 0.95 / art.width);
    ctx.strokeStyle = 'red'; ctx.beginPath(); ctx.arc(cx + art.head.x * sc, cy + art.head.y * sc, art.head.r * sc, 0, 6.3); ctx.stroke();
    ctx.strokeRect(cx - art.width / 2 * sc, cy - art.height * sc, art.width * sc, art.height * sc);
  });
}
