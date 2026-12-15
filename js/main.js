// App shell: Detronics chrome, detail levels, welcome, guide, footer modals and the report export.
// The dashboard itself lives in ui/dashboard.js.
import { load, save, state, LEVELS } from './state.js';
import { el, icon, clear, download, toast } from './ui/dom.js';
import { loadArrayBuffer, reportInput, resizePlots, setProfile, currentCategories } from './ui/dashboard.js';
import { appsScript, formText, exportHeaders, levelsOr, FORM_TITLE } from './form.js';
import { DEFAULT_THEMES, wordsOf } from './themes.js';
import { buildReport } from './report.js';
import { sampleRows, SAMPLE_NAME } from './sample.js';
import { HOWTOS, FAQS, TILES, searchHelp } from './help.js';
import { LICENCE, YEAR, TERMS, PRIVACY, IMPRINT, QUICK_START } from './legal.js';

/* global XLSX */
export const APP_VERSION = '1.0.0';

const COFFEE = 'https://buymeacoffee.com/detronics';
const LEVEL_TEXT = {
  simple: 'Simple: the answer path. What is working (K), who may be at risk (R), the key findings (F) and the report for AI.',
  advanced: 'Advanced: adds every chart, the group filters, survey rounds and the written explanations.',
  expert: 'Expert: adds the statistical tables, the supporting analysis and the data checks. No number changes between levels.',
};
const THEME_GLYPH = { system: '◐', light: '☀', dark: '☾' };

function applyTheme() {
  if (state.theme === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', state.theme);
  const b = document.getElementById('theme-toggle');
  if (b) { b.textContent = THEME_GLYPH[state.theme]; b.title = b.ariaLabel = `Theme: ${state.theme} - click to change`; }
}

function applyLevel() {
  document.body.dataset.level = state.level;
  document.querySelectorAll('.levels .chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.level === state.level)));
  const t = document.getElementById('level-text');
  if (t) t.textContent = LEVEL_TEXT[state.level];
  requestAnimationFrame(resizePlots);
}

function header() {
  const coffee = el('a', { class: 'btn btn-icon', href: COFFEE, target: '_blank', 'aria-label': 'Buy me a coffee (opens in a new tab)', title: 'Buy me a coffee' },
    [icon(['M6.5 8 H15.5 V13 A4.5 4.5 0 0 1 6.5 13 Z', 'M15.5 9.5 h1.8 a2.6 2.6 0 0 1 0 5.2 h-1.8', 'M4 19.5 Q 11 21.8 18 19.5',
      'M9.3 5.2 q -1.4 -1.1 0 -2.2 q 1.4 -1.1 0 -2.2', 'M12.7 5.2 q -1.4 -1.1 0 -2.2 q 1.4 -1.1 0 -2.2'])]);
  const theme = el('button', { class: 'btn btn-icon', type: 'button', id: 'theme-toggle', on: { click: () => {
    state.theme = { system: 'light', light: 'dark', dark: 'system' }[state.theme]; applyTheme(); save();
  } } });
  return [
    el('header', { class: 'app-header' }, [
      el('div', { class: 'brand' }, [
        el('a', { class: 'brand__home', href: 'https://www.detronics.co.za/', target: '_blank', 'aria-label': 'Detronics website (opens in a new tab)' },
          [el('img', { class: 'brand__logo', src: 'assets/logo.png', alt: 'Detronics' })]),
        el('span', { class: 'brand__sep', 'aria-hidden': 'true' }),
        el('span', { class: 'brand__tool', text: 'Survey Explorer' }),
      ]),
      el('div', { class: 'header-actions' }, [coffee, theme]),
    ]),
    el('div', { class: 'modebar' }, [
      el('div', { class: 'levels chipset', role: 'group', 'aria-label': 'Detail level' }, LEVELS.map((lv) => el('button', {
        class: 'chip', type: 'button', dataset: { level: lv }, text: lv[0].toUpperCase() + lv.slice(1),
        on: { click: () => { state.level = lv; save(); applyLevel(); } },
      }))),
      el('span', { id: 'level-text', class: 'muted' }),
    ]),
  ];
}

function modal(title, body) {
  const dlg = el('dialog', { class: 'modal panel', 'aria-label': title }, [
    el('h2', { text: title }), ...body,
    el('p', {}, [el('button', { class: 'btn btn-primary', type: 'button', text: 'Close', on: { click: () => dlg.close() } })]),
  ]);
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

function welcome() {
  const dlg = modal('Welcome to the Survey Explorer', [
    el('p', { text: 'A staff survey any company can run: what people value at work and how extra effort should be rewarded. It gives you the form, reads the answers, and shows what is working, who may be at risk and what people value, then hands an AI a ready-made, anonymised brief for the report or presentation. Everything runs in this browser; nothing is uploaded.' }),
    el('ol', { class: 'steps' }, QUICK_START.map((s) => el('li', {}, [el('b', { text: s.t }), ' ', s.d]))),
    el('p', {}, [
      el('button', { class: 'btn btn-primary', type: 'button', text: 'Set up my company', on: { click: () => { dlg.close(); const d = document.getElementById('secSetup'); d.open = true; d.scrollIntoView({ behavior: 'smooth' }); } } }), ' ',
      el('button', { class: 'btn', type: 'button', text: 'Try the sample data', on: { click: () => { dlg.close(); loadSample(); } } }), ' ',
      el('button', { class: 'btn', type: 'button', text: 'Load my export', on: { click: () => { dlg.close(); document.getElementById('fileInput').click(); } } }),
    ]),
  ]);
  if (!state.welcomed) { state.welcomed = new Date().toISOString(); save(); }
  return dlg;
}

function footer() {
  const link = (text, fn) => el('button', { class: 'linkish', type: 'button', text, on: { click: fn } });
  return el('footer', { class: 'app-footer' }, [
    el('span', { text: 'Runs entirely in your browser - nothing is uploaded.' }),
    el('nav', {}, [
      link('Licence & terms', () => modal('Licence & terms', [...TERMS.map((t) => el('p', { text: t })), el('p', { class: 'muted', text: `© ${YEAR} Detronics · ${LICENCE} licence` })])),
      link('Imprint & privacy', () => modal('Imprint & privacy', [el('h3', { text: 'Privacy' }), ...PRIVACY.map((t) => el('p', { text: t })), el('h3', { text: 'Imprint' }), ...IMPRINT.map((t) => el('p', { text: t }))])),
      link('I am new here', welcome),
      el('a', { class: 'linkish', href: COFFEE, target: '_blank', text: 'Buy me a coffee' }),
      el('span', { class: 'muted', text: `v${APP_VERSION}` }),
    ]),
  ]);
}

function renderHelp() {
  const q = document.getElementById('helpSearch').value;
  const hits = searchHelp(q);
  const card = (e) => el('details', { class: 'card help-item' }, [el('summary', { text: e.q }), el('p', { text: e.a })]);
  clear(document.getElementById('helpList')).append(...(q.trim()
    ? (hits.length ? hits.map(card) : [el('p', { class: 'muted', text: 'Nothing matches. Try other words, or browse the list without a search.' })])
    : [el('h3', { text: 'How to…' }), ...HOWTOS.map(card), el('h3', { text: 'Questions' }), ...FAQS.map(card)]));
}

function loadSample() {
  const ws = XLSX.utils.aoa_to_sheet(sampleRows());
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Form Responses 1');
  loadArrayBuffer(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), SAMPLE_NAME, Date.now());
}

const reportFormat = () => document.querySelector('input[name="reportFormat"]:checked')?.value || 'report';
const reportArgs = (input) => ({ ...input, version: APP_VERSION, company: state.company, format: reportFormat() });

function currentReport() {
  const input = reportInput();
  return input ? buildReport(reportArgs(input), (Date.now() % 100000) + 1) : null;
}

// ---- Company profile -------------------------------------------------------------------------
const LEVEL_NAMES = { pos: ['Role levels', 'Position levels as your staff know them, lowest first.'],
  exp: ['Experience bands', 'Years of professional experience, shortest first.'], ten: ['Time-at-company bands', 'Time at the company, shortest first.'] };

/** The list shown for one variable: the profile's own, else the order found in the export, else the defaults. */
function shownLevels(v) {
  const own = state.company.levels[v];
  if (own.length) return { list: own, src: 'Your profile' };
  const found = currentCategories();
  if (found && found[v].length) return { list: found[v], src: 'Found in the export, put in order automatically' };
  return { list: levelsOr()[v], src: 'Starting example: change it to your own' };
}

function commitProfile(redraw = true) {
  save();
  if (redraw) setProfile(state.company);
  renderProfile();
}

function setLevels(v, list) { state.company.levels[v] = list; commitProfile(); }

function levelColumn(v) {
  const { list, src } = shownLevels(v), [title, hint] = LEVEL_NAMES[v];
  const found = currentCategories(), extra = found && state.company.levels[v].length ? found[v].filter((x) => !list.includes(x)) : [];
  const move = (i, d) => { const a = [...list]; [a[i], a[i + d]] = [a[i + d], a[i]]; setLevels(v, a); };
  const input = el('input', { type: 'text', maxlength: 80, placeholder: 'New level', 'aria-label': `New entry for ${title}` });
  const add = () => { const x = input.value.trim(); if (x && !list.includes(x)) setLevels(v, [...list, x]); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  return el('div', { class: 'level-col', dataset: { field: 'levels-' + v } }, [
    el('h3', { text: title }), el('div', { class: 'muted', text: `${hint} ${src}.` }),
    el('ol', {}, list.map((x, i) => el('li', {}, [el('span', { text: x }),
      el('button', { type: 'button', class: 'btn', text: '↑', disabled: i === 0 ? '' : null, 'aria-label': `Move ${x} up`, on: { click: () => move(i, -1) } }),
      el('button', { type: 'button', class: 'btn', text: '↓', disabled: i === list.length - 1 ? '' : null, 'aria-label': `Move ${x} down`, on: { click: () => move(i, 1) } }),
      el('button', { type: 'button', class: 'btn', text: 'Remove', 'aria-label': `Remove ${x}`, on: { click: () => setLevels(v, list.filter((_, j) => j !== i)) } })]))),
    extra.length ? el('p', { class: 'warn', text: `In the export but not in this list: ${extra.join(', ')}. Add them, or they are shown as separate groups at the end.` }) : null,
    el('div', { class: 'level-add' }, [input, el('button', { type: 'button', class: 'btn', text: 'Add level', on: { click: add } })]),
    state.company.levels[v].length ? el('button', { type: 'button', class: 'btn', text: 'Clear: use the order in the export', on: { click: () => setLevels(v, []) } })
      : el('button', { type: 'button', class: 'btn', text: 'Keep this list as mine', on: { click: () => setLevels(v, [...list]) } }),
  ]);
}

function themeEditor() {
  const themes = state.company.themes || DEFAULT_THEMES.map((t) => ({ name: t.name, words: [...t.words] }));
  const put = (next) => { state.company.themes = next; commitProfile(); };
  return [
    ...themes.map((t, i) => el('div', { class: 'theme-row' }, [
      el('input', { type: 'text', value: t.name, maxlength: 60, 'aria-label': 'Theme name', on: { change: (e) => put(themes.map((x, j) => (j === i ? { ...x, name: e.target.value.trim() } : x))) } }),
      el('input', { type: 'text', value: t.words.join(', '), 'aria-label': `Words for ${t.name}`, on: { change: (e) => put(themes.map((x, j) => (j === i ? { ...x, words: wordsOf(e.target.value) } : x))) } }),
      el('button', { type: 'button', class: 'btn', text: 'Remove theme', on: { click: () => put(themes.filter((_, j) => j !== i)) } })])),
    el('p', { class: 'report-actions' }, [
      el('button', { type: 'button', class: 'btn', text: 'Add theme', on: { click: () => put([...themes, { name: 'New theme', words: [] }]) } }),
      el('button', { type: 'button', class: 'btn', text: 'Back to the standard themes', on: { click: () => put(null) } })]),
  ];
}

function renderProfile() {
  const c = state.company;
  const fields = { pfName: 'name', pfKind: 'kind', headcount: 'headcount', pfYears: 'years' };
  for (const [id, k] of Object.entries(fields)) { const n = document.getElementById(id); if (document.activeElement !== n) n.value = c[k] || ''; }
  document.getElementById('profileLevels').replaceChildren(el('div', { class: 'level-cols' }, ['pos', 'exp', 'ten'].map(levelColumn)));
  document.getElementById('profileThemes').replaceChildren(...themeEditor());
  document.getElementById('profileMsg').textContent = c.name || c.headcount ? `Saved on this device${c.name ? ` for ${c.name}` : ''}.` : 'Fill this in first: it is saved on this device only.';
}

function wireProfile() {
  const fields = { pfName: ['name', 'text'], pfKind: ['kind', 'text'], headcount: ['headcount', 'num'], pfYears: ['years', 'num'] };
  for (const [id, [k, t]] of Object.entries(fields)) {
    document.getElementById(id).addEventListener('change', (e) => {
      const v = e.target.value.trim();
      state.company[k] = t === 'num' ? Math.max(0, Math.round(Number(v) || 0)) : v.slice(0, 80);
      save(); setProfile(state.company); refreshReport();
      document.getElementById('profileMsg').textContent = 'Saved on this device.';
    });
  }
}

function formDownload(kind) {
  const L = levelsOr(state.company.levels), slug = FORM_TITLE.replace(/\W+/g, '-');
  if (kind === 'form-script') download(new Blob([appsScript(L, state.company.name)], { type: 'text/plain' }), `${slug}-create-form.gs`);
  if (kind === 'form-text') download(new Blob([formText(L)], { type: 'text/markdown' }), `${slug}-questions.md`);
  if (kind === 'form-sheet') {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([exportHeaders()]), 'Form Responses 1');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Question', 'Allowed answers, lowest first'],
      ['Years of experience', L.exp.join(' | ')], ['Time at the company', L.ten.join(' | ')], ['Position level', L.pos.join(' | ')]]), 'Answer options');
    download(new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${slug}-blank-responses.xlsx`);
  }
  toast(kind === 'form-script' ? 'Downloaded. Paste it into a new project at script.google.com and run createSurveyForm.' : 'Downloaded.');
}

function refreshReport() {
  const input = reportInput();
  document.getElementById('reportHc').textContent = input?.headcount || '–';
  document.getElementById('reportPreview').value = input ? buildReport(reportArgs(input), 1) : 'Load an export first.';
}

function wire() {
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-action]')?.dataset.action;
    if (!a) return;
    if (a === 'sample') loadSample();
    if (a.startsWith('form-')) formDownload(a);
    if (a === 'goto-report') document.getElementById('secReport').scrollIntoView({ behavior: 'smooth' });
    if (a === 'report-download' || a === 'report-copy') {
      const text = currentReport();
      const msg = document.getElementById('reportMsg');
      if (!text) { msg.textContent = 'Load an export first.'; return; }
      if (a === 'report-download') { download(new Blob([text], { type: 'text/markdown' }), `Survey report pack ${new Date().toISOString().slice(0, 10)}.md`); msg.textContent = 'Downloaded. Read the written answers before you share it.'; }
      else { try { await navigator.clipboard.writeText(text); msg.textContent = 'Copied. Read the written answers before you paste it.'; } catch { msg.textContent = 'The browser did not allow copying. Use Download instead.'; } }
      toast(msg.textContent);
    }
  });
  let folded = false;
  document.addEventListener('survey:render', () => {
    refreshReport();
    if (!folded && reportInput()) { folded = true; document.getElementById('secSetup').open = false; document.getElementById('secProfile').open = false; }
    if (!document.getElementById('secProfile').contains(document.activeElement)) renderProfile();
  });
  document.querySelectorAll('input[name="reportFormat"]').forEach((r) => r.addEventListener('change', refreshReport));
  wireProfile();
  document.getElementById('helpSearch').addEventListener('input', renderHelp);
}

function init() {
  load();
  document.getElementById('chrome-top').replaceWith(...header());
  document.getElementById('chrome-bottom').replaceWith(footer());
  document.getElementById('helpTiles').append(...TILES.map((t) => el('div', { class: 'tile' }, [el('b', { text: t.t }), el('div', { class: 'def', text: t.d })])));
  applyTheme();
  applyLevel();
  renderHelp();
  setProfile(state.company);
  renderProfile();
  refreshReport();
  wire();
  if (!state.welcomed) welcome();
}

init();
