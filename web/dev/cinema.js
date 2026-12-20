// Film preview: cinema.html?film=boss10&t=3.2&still=1&lang=sv&level=7&q=2
//   still=1 renders the single frame at t (for screenshots); otherwise the film plays
//   (from t if given) and loops. Buttons pick films; click the canvas to skip.
import { playFilm, renderFilmFrame, filmDuration, FILM_IDS, clearRecipe } from '../js/cinema.js';

const q = new URLSearchParams(location.search);
const cv = document.getElementById('c'), info = document.getElementById('info'), bar = document.getElementById('bar');
const film = q.get('film') || 'intro';
const opts = { level: +(q.get('level') || 1), lang: q.get('lang') || 'en', quality: +(q.get('q') ?? 2), audio: null };
const recipe = film === 'clear' ? ` [${clearRecipe(opts.level).primary} + ${clearRecipe(opts.level).secondary}]` : '';
Object.assign(bar.style, { position: 'fixed', right: '8px', top: '8px', display: 'flex', gap: '4px', flexWrap: 'wrap', maxWidth: '60vw' });
const link = (label, params) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => { const p = new URLSearchParams(location.search); for (const [k, v] of Object.entries(params)) p.set(k, v); p.delete('t'); p.delete('still'); location.search = p.toString(); };
  bar.appendChild(b);
};
FILM_IDS.forEach((id) => link(id, { film: id }));
link('lvl-', { level: Math.max(1, opts.level - 1) });
link('lvl+', { level: Math.min(40, opts.level + 1) });
link(opts.lang === 'sv' ? 'EN' : 'SV', { lang: opts.lang === 'sv' ? 'en' : 'sv' });

if (q.get('still')) {
  const t = +(q.get('t') || 0);
  const t0 = performance.now();
  renderFilmFrame(cv, film, opts, t).then((dur) => {
    // render twice: the first frame builds the cached scene backgrounds
    const t1 = performance.now();
    renderFilmFrame(cv, film, opts, t).then(() => {
      info.textContent = `${film}${recipe} t=${t.toFixed(2)}/${dur.toFixed(1)}s first ${(t1 - t0).toFixed(0)}ms, frame ${(performance.now() - t1).toFixed(1)}ms`;
    });
  });
} else {
  const loop = async () => {
    let frames = 0, t0 = performance.now();
    const f = playFilm(cv, film, { ...opts, onEnd: () => { info.textContent += ' (ended)'; } });
    cv.onclick = () => f.skip();
    const tick = () => { frames++; info.textContent = `${film}${recipe} ${((performance.now() - t0) / 1000).toFixed(1)}/${filmDuration(film, opts).toFixed(1)}s ${(frames / ((performance.now() - t0) / 1000)).toFixed(0)} fps`; if (!done) requestAnimationFrame(tick); };
    let done = false;
    requestAnimationFrame(tick);
    await f.done;
    done = true;
    setTimeout(loop, 800);
  };
  loop();
}
