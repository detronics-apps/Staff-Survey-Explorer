// Comment themes: a name and the words that tag a comment with it. The defaults are generic; each
// company edits, adds and removes its own (client names, internal terms) in the app, and those
// stay on its device. A word matches at the start of a word: "promot" finds promote, promotion.
export const DEFAULT_THEMES = [
  { name: 'Financial pressure', words: ['financ', 'expens', 'cost of', 'inflation', 'household', 'provid', 'house', 'survival', 'afford', 'econom', 'disposable income', 'money stress', 'bills'] },
  { name: 'Extra-effort reward unclear / absent', words: ['reward structure', 'no reward', 'no monetary reward', 'not aware', 'is it worth', 'what will i get', 'outweigh', 'for no reward'] },
  { name: 'Time & flexibility', words: ['leave', 'flexib', 'hours', 'work-life', 'work life', 'time off', 'burnout', 'overtime', 'from home', 'schedule', 'time away'] },
  { name: 'Career progression', words: ['promot', 'progress', 'growth', 'grow', 'career', 'plateau'] },
  { name: 'Interesting / challenging work', words: ['ad hoc', 'adhoc', 'challeng', 'stimulat', 'interesting', 'design', 'exciting'] },
  { name: 'Culture & people', words: ['cultur', 'clique', 'social', 'relationship', 'atmosphere', 'new people', 'the people', 'team'] },
  { name: 'Acknowledgement', words: ['acknowledg', 'aknowledg', 'recogni', 'noticed', 'thank', 'be seen', 'appreciat'] },
  { name: 'Clients & customers', words: ['client', 'customer'] },
];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Clean words from a comma-separated string or a list: trimmed, lower-case, no empties, no duplicates. */
export function wordsOf(input) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(',');
  return [...new Set(list.map((w) => String(w).trim().toLowerCase()).filter(Boolean))].slice(0, 60);
}

/** [name, RegExp] pairs, matching any word at a word start, any case. Themes with no words drop out. */
export function compileThemes(themes = DEFAULT_THEMES) {
  return themes.map((t) => [String(t.name), wordsOf(t.words)]).filter(([n, w]) => n.trim() && w.length)
    .map(([n, w]) => [n, new RegExp(`(?<![\\p{L}\\p{N}])(?:${w.map((x) => escapeRe(x).replace(/\s+/g, '\\s+')).join('|')})`, 'giu')]);
}
