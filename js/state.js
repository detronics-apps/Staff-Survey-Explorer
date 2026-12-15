// The few settings this device remembers. The survey data itself is never stored.
// Everything read back from storage is untrusted and goes through migrate().
import { migrateActions } from './actions.js';

const KEY = 'survey-explorer';

export const THEMES = ['system', 'light', 'dark'];
export const LEVELS = ['simple', 'advanced', 'expert'];

// The company profile is this company's own facts, kept on this device only. Levels and bands are
// ordered lists, lowest first; an empty list means "take them from the export". themes: null means
// the generic defaults in themes.js.
export const defaults = {
  theme: 'system', level: 'simple', welcomed: '',
  company: { name: '', kind: '', headcount: 0, years: 0, levels: { pos: [], exp: [], ten: [] }, themes: null },
  actions: [],
};

export const state = structuredClone(defaults);

/** Untrusted input -> a clean state: known keys only, allowed values only. */
export function migrate(incoming) {
  const out = structuredClone(defaults);
  if (!incoming || typeof incoming !== 'object') return out;
  if (THEMES.includes(incoming.theme)) out.theme = incoming.theme;
  if (LEVELS.includes(incoming.level)) out.level = incoming.level;
  const c = incoming.company;
  if (c && typeof c === 'object') {
    const str = (x, n) => (typeof x === 'string' ? x.trim().slice(0, n) : '');
    const num = (x, max) => (Number.isFinite(x) && x >= 0 && x <= max ? Math.round(x) : 0);
    const list = (x, n, len) => (Array.isArray(x) ? [...new Set(x.filter((v) => typeof v === 'string').map((v) => v.trim().slice(0, len)).filter(Boolean))].slice(0, n) : []);
    out.company = {
      name: str(c.name, 80), kind: str(c.kind, 80), headcount: num(c.headcount, 100000), years: num(c.years, 300),
      levels: Object.fromEntries(['pos', 'exp', 'ten'].map((k) => [k, list(c.levels?.[k], 30, 80)])),
      themes: Array.isArray(c.themes) ? c.themes.filter((t) => t && typeof t === 'object').slice(0, 30)
        .map((t) => ({ name: str(t.name, 60), words: list(t.words, 60, 40) })) : null,
    };
  }
  out.actions = migrateActions(incoming.actions);
  if (typeof incoming.welcomed === 'string' && /^\d{4}-\d\d-\d\d/.test(incoming.welcomed)) out.welcomed = incoming.welcomed.slice(0, 24);
  return out;
}

export function load() {
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  Object.assign(state, migrate(stored));
  return state;
}

const savedHooks = [];
/** Run after every save: the linked Drive file listens here. */
export function onSaved(fn) { savedHooks.push(fn); }

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  for (const fn of savedHooks) { try { fn(); } catch {} }
}
