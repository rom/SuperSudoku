// Board themes: colours of the paper, the grid, the ink and the highlights.
// Players can override the ink and accent colours in the settings.

const base = {
  font: 'Fredoka', hand: '"Patrick Hand"',
};

export const THEMES = {
  washi: {
    ...base, id: 'washi', name: { en: 'Washi paper', sv: 'Washipapper' },
    paper: '#f8f1e1', paper2: '#eee1c4', fiber: 'rgba(150,110,60,0.10)',
    frame: '#4a2a17', frameHi: '#8a5530', frameLo: '#24120a', lacquer: '#b3261e',
    thin: 'rgba(70,45,30,0.30)', thick: '#2a1a10',
    given: '#1d1410', user: '#1c4da1', note: '#6a5644', wrong: '#d0262b',
    sel: 'rgba(233,75,60,0.30)', peer: 'rgba(140,100,50,0.11)', same: 'rgba(233,120,60,0.22)', conflict: 'rgba(214,40,40,0.20)',
    accent: '#e2483d', gold: '#d9a521', cage: '#6d4930', parity: 'rgba(90,70,50,0.17)', extra: 'rgba(226,72,61,0.11)',
    regions: ['#f9d9cf', '#d8ecd2', '#d5e2f3', '#f5e7bd', '#e7d7ef', '#cfeae8', '#f4d6e2', '#e3e9c9', '#e9dccb', '#d9d9f2', '#f2e0cf', '#d2ebdc', '#efd3d3', '#dbe6ef', '#efe9c9', '#e0d6ea'],
  },
  sumi: {
    ...base, id: 'sumi', name: { en: 'Sumi ink', sv: 'Sumibläck' },
    paper: '#262321', paper2: '#1b1917', fiber: 'rgba(255,240,210,0.05)',
    frame: '#0f0d0c', frameHi: '#3b3531', frameLo: '#000000', lacquer: '#c9a227',
    thin: 'rgba(240,225,200,0.20)', thick: '#e9dfc9',
    given: '#f3ead6', user: '#f4b63f', note: '#b9ab94', wrong: '#ff5a4f',
    sel: 'rgba(244,182,63,0.30)', peer: 'rgba(255,240,210,0.07)', same: 'rgba(244,182,63,0.20)', conflict: 'rgba(255,80,70,0.25)',
    accent: '#f4b63f', gold: '#ffd76a', cage: '#d9c9a8', parity: 'rgba(255,240,210,0.14)', extra: 'rgba(244,182,63,0.10)',
    regions: ['#3a2f2a', '#2c3a30', '#2c3442', '#3e3a28', '#382c3e', '#283c3b', '#3e2b33', '#36392a', '#3b3329', '#2f2f40', '#3d3229', '#283a30', '#3d2a2a', '#2d3540', '#3b3a29', '#332c3b'],
  },
  sakura: {
    ...base, id: 'sakura', name: { en: 'Cherry blossom', sv: 'Körsbärsblom' },
    paper: '#fff3f5', paper2: '#fbdde4', fiber: 'rgba(220,120,150,0.10)',
    frame: '#7c2d48', frameHi: '#c25f82', frameLo: '#43142a', lacquer: '#ffffff',
    thin: 'rgba(124,45,72,0.25)', thick: '#5a1f35',
    given: '#3d1426', user: '#d6336c', note: '#9b6a7d', wrong: '#e03131',
    sel: 'rgba(214,51,108,0.28)', peer: 'rgba(214,51,108,0.08)', same: 'rgba(240,101,149,0.22)', conflict: 'rgba(224,49,49,0.22)',
    accent: '#e64980', gold: '#f59f00', cage: '#8c3b5a', parity: 'rgba(124,45,72,0.14)', extra: 'rgba(230,73,128,0.12)',
    regions: ['#ffe0ea', '#e4f3dc', '#e0e8fb', '#fff0cc', '#f0e0f7', '#d9f2f0', '#ffd9e6', '#ecf1d6', '#f7e6d9', '#e3e3fa', '#fbe9dc', '#dcf3e6', '#f9dcdc', '#e2edf6', '#f6f1d6', '#eadff3'],
  },
  indigo: {
    ...base, id: 'indigo', name: { en: 'Indigo aizome', sv: 'Indigo aizome' },
    paper: '#1d2c4d', paper2: '#15213b', fiber: 'rgba(200,220,255,0.06)',
    frame: '#0b1226', frameHi: '#30467a', frameLo: '#04070f', lacquer: '#e9eef9',
    thin: 'rgba(210,225,255,0.22)', thick: '#e6edfb',
    given: '#f1f5ff', user: '#8fd3ff', note: '#a9b8d8', wrong: '#ff7b72',
    sel: 'rgba(143,211,255,0.28)', peer: 'rgba(200,220,255,0.07)', same: 'rgba(143,211,255,0.18)', conflict: 'rgba(255,123,114,0.25)',
    accent: '#8fd3ff', gold: '#ffd166', cage: '#c9d6f2', parity: 'rgba(200,220,255,0.14)', extra: 'rgba(143,211,255,0.10)',
    regions: ['#2b3d66', '#284a4a', '#30406e', '#43405c', '#3a3566', '#22485a', '#463a62', '#2f4a55', '#3c4262', '#283a6a', '#41436a', '#244a52', '#46385e', '#2a4060', '#3d4558', '#363b6c'],
  },
  matcha: {
    ...base, id: 'matcha', name: { en: 'Matcha', sv: 'Matcha' },
    paper: '#f3f5e4', paper2: '#e1e8c6', fiber: 'rgba(90,120,40,0.09)',
    frame: '#3d4a22', frameHi: '#6f8440', frameLo: '#1d250f', lacquer: '#c8a24a',
    thin: 'rgba(55,70,30,0.28)', thick: '#2b3517',
    given: '#1f2712', user: '#2f7d32', note: '#61704a', wrong: '#c62828',
    sel: 'rgba(124,179,66,0.32)', peer: 'rgba(90,120,40,0.10)', same: 'rgba(200,162,74,0.24)', conflict: 'rgba(198,40,40,0.20)',
    accent: '#7cb342', gold: '#c8a24a', cage: '#4f5f2a', parity: 'rgba(55,70,30,0.15)', extra: 'rgba(124,179,66,0.13)',
    regions: ['#f0e3c4', '#d4ecc6', '#d4e4ea', '#f1ebc0', '#e2dcea', '#cfe9dc', '#efdccf', '#e1ebc4', '#e6dfc8', '#d9dfe9', '#ece2cb', '#d0eacf', '#ecd8d0', '#d8e4e4', '#ebe8c6', '#e0daea'],
  },
  contrast: {
    ...base, id: 'contrast', name: { en: 'High contrast', sv: 'Hög kontrast' },
    paper: '#ffffff', paper2: '#ffffff', fiber: 'rgba(0,0,0,0)',
    frame: '#000000', frameHi: '#333333', frameLo: '#000000', lacquer: '#ffd400',
    thin: 'rgba(0,0,0,0.55)', thick: '#000000',
    given: '#000000', user: '#0047ff', note: '#333333', wrong: '#e00000',
    sel: 'rgba(255,212,0,0.65)', peer: 'rgba(0,0,0,0.08)', same: 'rgba(0,71,255,0.20)', conflict: 'rgba(224,0,0,0.30)',
    accent: '#ffd400', gold: '#ff9d00', cage: '#000000', parity: 'rgba(0,0,0,0.20)', extra: 'rgba(0,71,255,0.12)',
    regions: ['#ffe680', '#a8e6a1', '#9ecbff', '#ffb3a7', '#d6b3ff', '#8ff0e0', '#ffc2e0', '#d9f08f', '#ffd1a1', '#b3b8ff', '#f5c38f', '#9fe8b8', '#ffa8a8', '#a8d8f0', '#f0e68f', '#c8a8f0'],
  },
};
export const THEME_IDS = Object.keys(THEMES);

/** Theme with the player's colour overrides applied. */
export function resolveTheme(id, settings = {}) {
  const th = { ...(THEMES[id] || THEMES.washi) };
  if (/^#[0-9a-f]{6}$/i.test(settings.inkColor || '')) th.user = settings.inkColor;
  if (/^#[0-9a-f]{6}$/i.test(settings.accent || '')) { th.accent = settings.accent; th.sel = hexA(settings.accent, 0.3); th.same = hexA(settings.accent, 0.18); }
  return th;
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
