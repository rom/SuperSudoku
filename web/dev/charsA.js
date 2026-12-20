// charsA dev grid: charsA.html?id=kitsune&mode=moods|actions|q&t=1.3&at=0.5&talk=0.6&blink=0&lx=0&ly=0&cols=5&bench=1
// Draws one character in every mood (or every action at progress `at`) without the runtime wrapper.
const q = new URLSearchParams(location.search);
const id = q.get('id') || 'kitsune';
const mod = (await import(`../js/art/chars/${id}.js`)).default;
const moods = ['idle', 'think', 'happy', 'sad', 'angry', 'taunt', 'surprised', 'win', 'lose'];
const actions = ['place', 'bow', 'hit', 'cheer', 'enter', 'defeat', 'attack'];
const mode = q.get('mode') || 'moods';
const T = +(q.get('t') || 1.3), AT = +(q.get('at') || 0.5);
const st = (mood, action, at, quality = 2) => ({
  t: T, mood, moodT: +(q.get('mt') || 2), prevMood: q.get('pm') || 'idle', blink: +(q.get('blink') || 0),
  look: { x: +(q.get('lx') || 0), y: +(q.get('ly') || 0) }, talk: +(q.get('talk') || 0), breath: Math.sin(T * 1.7),
  action, actionT: at, hp: +(q.get('hp') || 1), quality,
});
let cells;
if (mode === 'moods') cells = moods.map((m) => [m, st(m, null, 0)]);
else if (mode === 'actions') cells = actions.map((a) => [a + ' ' + AT, st(q.get('mood') || 'idle', a, AT)]);
else if (mode === 'seq') { const a = q.get('action') || 'bow'; cells = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((x) => [a + ' ' + x, st(q.get('mood') || 'idle', a, x)]); }
else if (mode === 'time') cells = [0, 0.4, 0.8, 1.2, 1.6, 2.0, 2.4, 2.8].map((x) => { const s = st(q.get('mood') || 'idle', null, 0); s.t += x; s.moodT += x; s.breath = Math.sin(s.t * 1.7); return ['t+' + x, s]; });
else if (mode === 'one') cells = [[q.get('mood') || 'idle', st(q.get('mood') || 'idle', q.get('action'), AT, 2)]];
else cells = [0, 1, 2].map((ql) => ['q' + ql, st(q.get('mood') || 'idle', q.get('action'), AT, ql)]);
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const dpr = devicePixelRatio || 1, w = innerWidth, h = innerHeight;
cv.width = w * dpr; cv.height = h * dpr;
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e4d8c0'); g.addColorStop(1, '#9c8a6c');
ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
const cols = +(q.get('cols') || Math.min(cells.length, 5)), rows = Math.ceil(cells.length / cols);
const cw = w / cols, ch = h / rows;
const sc = Math.min(ch * 0.78 / mod.height, cw * 0.95 / mod.width);
cells.forEach(([label, s], i) => {
  const cx = cw * (i % cols + 0.5), fy = ch * (Math.floor(i / cols) + 0.9);
  ctx.save(); ctx.translate(cx, fy); ctx.scale(sc, sc);
  try { mod.draw(ctx, s); } catch (e) { console.error(label, e.stack); }
  ctx.restore();
  ctx.fillStyle = '#000'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, cx, fy + 16);
});
if (q.get('bench')) {
  const run = (mood, quality) => {
    const s = st(mood, null, 0, quality); const N = 200;
    ctx.getImageData(0, 0, 1, 1);
    const t0 = performance.now();
    for (let i = 0; i < N; i++) { s.t += 0.016; ctx.save(); ctx.translate(200, 700); ctx.scale(+(q.get('bs') || 1.5), +(q.get('bs') || 1.5)); mod.draw(ctx, s); ctx.restore(); }
    ctx.getImageData(0, 0, 1, 1);
    return (performance.now() - t0) / N;
  };
  run('idle', 2);
  const out = [];
  for (const m of ['idle', 'happy', 'angry', 'win']) out.push(m + ' q2=' + run(m, 2).toFixed(3) + ' q0=' + run(m, 0).toFixed(3));
  console.error('BENCH ' + id + ' ' + out.join(' | '));
}
