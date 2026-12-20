// Persistent settings and progress in localStorage (versioned, validated).
const KEY = 'supersudoku.v1';

// Remappable actions. Digits (1-9, and A-G on 12×12 / 16×16 grids) are
// typed directly and are not remappable, so no default uses the letters A-G.
export const ACTIONS = ['up', 'down', 'left', 'right', 'place', 'erase', 'notes', 'hint', 'undo', 'autoNotes', 'digitNext', 'digitPrev', 'pause', 'mute', 'fullscreen', 'help'];
export const DEFAULT_KEYS = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  place: ['Space', 'Enter'], erase: ['Delete', 'Backspace', 'Digit0'], notes: ['KeyN'], hint: ['KeyH'],
  undo: ['KeyU', 'KeyZ'], autoNotes: ['KeyK'], digitNext: ['KeyX', 'Period'], digitPrev: ['KeyY', 'Comma'],
  pause: ['Escape', 'KeyP'], mute: ['KeyM'], fullscreen: ['KeyO'], help: ['F1'],
};

export function defaults(server = {}) {
  return {
    settings: {
      language: server.language && server.language !== 'auto' ? server.language : 'auto',
      name: server.playerName || '',
      difficulty: server.defaultDifficulty || 'normal',
      variant: server.variant || 'classic',
      ruleset: server.ruleset || 'standard',
      theme: server.theme || 'washi',
      scenario: server.scenario || 'auto',
      musicVolume: server.musicVolume ?? 0.6,
      sfxVolume: server.sfxVolume ?? 0.8,
      masterVolume: 1,
      muted: false,
      inkColor: '', accent: '',
      quality: 'auto',          // auto | low | medium | high
      reducedMotion: false,
      showFps: false,
      showTimer: true,
      highlightPeers: true,
      highlightSame: true,
      showConflicts: true,
      autoRemoveNotes: true,
      characters: true,
      bubbles: true,
      demoSpeed: server.demoSpeed ?? 1,
      keys: structuredClone(DEFAULT_KEYS),
      skipIntro: !!server.skipIntro,
    },
    progress: {
      unlocked: server.unlockAll ? 40 : Math.max(1, server.startLevel || 1),
      stars: {},              // level -> 1..3
      best: {},               // "variant/difficulty" -> {seconds, score}
      run: null,              // campaign run in progress
      saved: null,            // free play game in progress
      daily: {},              // "YYYYMMDD" -> seconds
      introSeen: false,
      solved: 0,
    },
    local: [],                // local top list (when the server has none)
  };
}

export class Store {
  constructor(server) {
    this.def = defaults(server);
    this.data = this.def;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.data = merge(this.def, JSON.parse(raw));
    } catch { /* private mode or corrupt: defaults */ }
    if (server && server.unlockAll) this.data.progress.unlocked = 40;
    for (const a of ACTIONS) if (!Array.isArray(this.data.settings.keys[a])) this.data.settings.keys[a] = DEFAULT_KEYS[a].slice();
  }
  get settings() { return this.data.settings; }
  get progress() { return this.data.progress; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* quota */ } }
  resetProgress() { this.data.progress = structuredClone(this.def.progress); this.save(); }
  resetSettings() { this.data.settings = structuredClone(this.def.settings); this.save(); }
}

function merge(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def;
  if (def && typeof def === 'object') {
    const out = { ...def };
    if (val && typeof val === 'object') for (const k of Object.keys(val)) out[k] = k in def ? merge(def[k], val[k]) : val[k];
    return out;
  }
  return val === undefined || (def !== null && val !== null && typeof val !== typeof def) ? def : val;
}
