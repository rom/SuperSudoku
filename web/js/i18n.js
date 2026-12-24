// Internationalisation: flat JSON dictionaries in web/i18n/<lang>.json,
// "{name}" placeholders, and tr() for inline {en, sv} objects carried by the
// art modules.
export const LANGS = ['en', 'sv'];
const dicts = {};
let lang = 'en';
const listeners = new Set();

export async function loadLanguages() {
  await Promise.all(LANGS.map(async (l) => {
    const r = await fetch(`i18n/${l}.json`, { cache: 'no-cache' });
    dicts[l] = await r.json();
  }));
}
/** The first of the browser's languages the game has, then the server's
 *  default, then English. */
export function detectLanguage(server, wanted = navigator.languages || [navigator.language]) {
  for (const l of [...wanted, server]) {
    const s = String(l).slice(0, 2).toLowerCase();
    if (LANGS.includes(s)) return s;
  }
  return 'en';
}
export function setLanguage(l) {
  if (!LANGS.includes(l)) l = 'en';
  lang = l;
  document.documentElement.lang = l;
  listeners.forEach((f) => f(l));
}
export const getLanguage = () => lang;
export const onLanguage = (f) => { listeners.add(f); return () => listeners.delete(f); };

/** Translate a key with {placeholders}. Falls back to English, then the key. */
export function t(key, params) {
  let s = (dicts[lang] && dicts[lang][key]) ?? (dicts.en && dicts.en[key]) ?? key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
  return s;
}
export const has = (key) => !!(dicts[lang] && dicts[lang][key]) || !!(dicts.en && dicts.en[key]);
/** Resolve an inline {en, sv} object (or arrays inside it). */
export function tr(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return obj[lang] ?? obj.en ?? '';
}
/** Number formatting for the current language. */
export const num = (n) => new Intl.NumberFormat(lang === 'sv' ? 'sv-SE' : 'en-GB').format(n);
export const dateFmt = (d) => new Intl.DateTimeFormat(lang === 'sv' ? 'sv-SE' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(d));
