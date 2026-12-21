// App shell: Detronics chrome, detail levels, welcome, guide, footer modals and the report export.
// The dashboard itself lives in ui/dashboard.js.
import { load, save, state, LEVELS, onSaved } from './state.js';
import { projectText, projectFileName, readProject } from './project.js';
import * as drive from './ui/drive.js';
import { el, icon, clear, download, toast } from './ui/dom.js';
import { loadArrayBuffer, reportInput, resizePlots, setProfile, currentCategories, roundSeries, isCensus } from './ui/dashboard.js';
import { MEASURES, STATUSES, SETTLE, measureOf, impact, overlaps, migrateActions, valueText, deltaText } from './actions.js';
import { appsScript, formText, exportHeaders, levelsOr, FORM_TITLE } from './form.js';
import { DEFAULT_THEMES, wordsOf } from './themes.js';
import { buildReport } from './report.js';
import { sampleRows, SAMPLE_NAME } from './sample.js';
import { HOWTOS, FAQS, TILES, searchHelp } from './help.js';
import { TOPICS, QUESTIONS, DECISIONS, NUMBERS, fairness } from './research.js';
import { LICENCE, YEAR, TERMS, PRIVACY, IMPRINT, QUICK_START } from './legal.js';

/* global XLSX */
export const APP_VERSION = '1.4.0';

const COFFEE = 'https://buymeacoffee.com/detronics';
const LEVEL_TEXT = {
  simple: 'Simple: the answer path in Results. What is working (K3), where the score is lost (P1), the longest-serving group (L1), risk and its trend (R2, R7), where to focus (F2), the token splits (C2, E2), value against satisfaction (S2) and the action plan (N).',
  advanced: 'Advanced: adds every chart, the group filters, survey rounds and the written comments.',
  expert: 'Expert: adds the explanations (how to read each chart, the written findings K1, R1 and F1), the statistical tables, the supporting analysis and the data checks. No number changes between levels.',
};
const THEME_GLYPH = { system: '◐', light: '☀', dark: '☾' };

function applyTheme() {
  if (state.theme === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', state.theme);
  const b = document.getElementById('theme-toggle');
  if (b) { b.textContent = THEME_GLYPH[state.theme]; b.title = b.ariaLabel = `Theme: ${state.theme} - click to change`; }
}

// ---- Main menu: one page at a time -------------------------------------------------------------
const PAGES = ['setup', 'settings', 'analyze', 'results', 'export', 'help'];
function showPage(name, scroll = true) {
  if (!PAGES.includes(name)) return;
  document.querySelectorAll('.page').forEach((p) => { p.hidden = p.dataset.page !== name; });
  document.querySelectorAll('.menubar [data-page]').forEach((b) => (b.dataset.page === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  if (scroll) window.scrollTo(0, 0);
  requestAnimationFrame(resizePlots); // charts drawn while their page was hidden come out the wrong size
}
/** Go to an element wherever it is: open its page first. */
function goTo(id) {
  const t = document.getElementById(id);
  if (!t) return;
  const page = t.closest('.page');
  if (page && page.hidden) showPage(page.dataset.page, false);
  if (t.tagName === 'DETAILS') t.open = true;
  requestAnimationFrame(() => t.scrollIntoView({ behavior: 'smooth' }));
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
      el('div', { class: 'header-actions' }, [
        el('button', { class: 'btn btn-project', type: 'button', dataset: { action: 'project-save' }, title: 'Save this company’s details and action plan as a project file', 'aria-label': 'Save project' },
          [icon(['M5 4h11l3 3v13H5z', 'M8 4v5h7V4', 'M8 20v-6h8v6']), el('span', { class: 'btn-label', text: 'Save project' })]),
        el('button', { class: 'btn btn-project', type: 'button', dataset: { action: 'project-open' }, title: 'Open another company’s project file', 'aria-label': 'Open project' },
          [icon(['M3 7h6l2 2h10v10H3z', 'M3 7V5h6l2 2']), el('span', { class: 'btn-label', text: 'Open project' })]),
        coffee, theme]),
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
      el('button', { class: 'btn btn-primary', type: 'button', text: 'Set up my company', on: { click: () => { dlg.close(); showPage('settings'); } } }), ' ',
      el('button', { class: 'btn', type: 'button', text: 'Try the sample data', on: { click: () => { dlg.close(); loadSample(); } } }), ' ',
      el('button', { class: 'btn', type: 'button', text: 'Upload my export', on: { click: () => { dlg.close(); showPage('analyze'); } } }),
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

const picked = (name, dflt) => document.querySelector(`input[name="${name}"]:checked`)?.value || dflt;
const reportArgs = (input) => ({ ...input, version: APP_VERSION, company: state.company, format: picked('reportFormat', 'report'), audience: picked('reportAudience', 'all'), actions: state.actions, series: roundSeries() });

// ---- The research behind the survey -----------------------------------------------------------
const tableOf = ({ head, rows, caption }) => el('div', { class: 'tablewrap', style: 'max-height:none' }, [el('table', {}, [
  ...(caption ? [el('caption', { text: caption })] : []),
  el('thead', {}, [el('tr', {}, head.map((h) => el('th', { text: h })))]),
  el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c) => el('td', { text: c })))))])]);
const listOf = (items) => el('ul', {}, items.map((t) => el('li', { text: t })));
const topic = (title, body, open = false) => el('details', { class: 'card help-item', ...(open ? { open: '' } : {}) }, [el('summary', { text: title }), ...body]);

/** Why each question is asked, and asked that way; the fairness claims are checked against the answers loaded. */
function renderResearch() {
  const resp = reportInput()?.resp || [];
  clear(document.getElementById('research')).append(
    ...TOPICS.map((t) => topic(t.title, [
      ...(t.text ? [el('p', { text: t.text })] : []), ...(t.points ? [listOf(t.points)] : []),
      ...(t.table ? [tableOf(t.table)] : []), ...(t.after ? [el('p', { text: t.after })] : [])])),
    topic('Question by question: why, why this way, and where the answers are used', QUESTIONS.map((q) => el('div', { class: 'research-q' }, [
      el('h4', { text: q.q }), el('p', {}, [el('b', { text: 'Why it is asked. ' }), q.why]),
      el('p', {}, [el('b', { text: 'Why it is asked this way.' })]), listOf(q.how),
      el('p', {}, [el('b', { text: 'Where the answers are used: ' }), q.used.join(' · ')])]))),
    topic('Decisions that run through the whole survey', [tableOf(DECISIONS)]),
    topic('From the questions to the numbers in this app', [tableOf(NUMBERS)]),
    topic('Was the survey asked fairly? What backs each claim', [
      el('p', { class: 'muted', text: resp.length ? `Checked against the ${resp.length} answers loaded.` : 'Load the answers to see the counts behind each claim for your company.' }),
      tableOf(fairness(resp))]));
}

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

// ---- Action plan ------------------------------------------------------------------------------
let editing = null; // id of the action in the form, 'new' for a new one, null for none
const fmtDate = (d) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');

function commitActions() { save(); renderActions(); refreshReport(); }

function impactTable(a, rounds) {
  const r = impact(a, rounds), word = (p) => (Number.isFinite(p) ? (p < 0.05 ? (isCensus() ? 'clear change' : 'likely real') : (isCensus() ? 'rests on a few people' : 'could be chance')) : '');
  const label = (date) => rounds.find((x) => x.date === date)?.label || fmtDate(date);
  const others = overlaps(a, state.actions, rounds);
  return [
    r.base ? el('div', { class: 'tablewrap' }, [el('table', {}, [
      el('tr', {}, [el('th', { text: 'Survey' }), el('th', { class: 'num', text: r.ms.label }), el('th', { text: 'Change since the baseline' })]),
      el('tr', {}, [el('td', {}, [label(r.base.date), el('span', { class: 'muted', text: ' · baseline' })]), el('td', { class: 'num', text: `${valueText(r.ms, r.base.v)} (n=${r.base.n})` }), el('td', { class: 'muted', text: '–' })]),
      ...r.after.map((x) => el('tr', {}, [
        el('td', {}, [label(x.date), el('span', { class: 'muted', text: ` · ${x.i} survey${x.i > 1 ? 's' : ''} after` })]),
        el('td', { class: 'num', text: `${valueText(r.ms, x.v)} (n=${x.n})` }),
        el('td', {}, [el('b', { class: x.better === null ? 'muted' : x.better ? 'delta-good' : 'delta-bad', text: `${x.better === null ? '→' : x.d > 0 ? '▲' : '▼'} ${deltaText(r.ms, x.d)}` }),
          word(x.p) ? el('span', { class: `tag ${x.p < 0.05 ? 'clear' : 'nodata'}`, text: word(x.p) }) : null])])),
    ])]) : null,
    el('p', { class: r.after.length >= SETTLE ? 'muted' : 'note', text: r.note }),
    others.length ? el('p', { class: 'warn', text: `Also aimed at this measure in the same time: ${others.map((o) => o.title).join(', ')}. The change cannot be put down to one of them.` }) : null,
  ];
}

function actionForm(rounds) {
  if (!editing) return el('p', {}, [el('button', { type: 'button', class: 'btn btn-primary', text: 'Add action', on: { click: () => { editing = 'new'; renderActions(); document.getElementById('actTitle')?.focus(); } } })]);
  const a = state.actions.find((x) => x.id === editing) || { title: '', detail: '', measure: 'happy', after: rounds.length ? rounds[rounds.length - 1].date : '', from: '', status: 'planned' };
  const afterOpts = [{ value: '', label: 'No survey yet / not loaded' }, ...rounds.map((r) => ({ value: r.date, label: r.label }))];
  if (a.after && !rounds.some((r) => r.date === a.after)) afterOpts.push({ value: a.after, label: `${fmtDate(a.after)} (not loaded)` });
  const f = {
    title: el('input', { type: 'text', id: 'actTitle', maxlength: 120, value: a.title, placeholder: 'For example: pay review for early-career staff' }),
    detail: el('textarea', { rows: 3, maxlength: 1000, value: a.detail, placeholder: 'What exactly changes, for whom, and how you will know it happened' }),
    measure: el('select', {}, MEASURES.map((m) => el('option', { value: m.k, text: m.label, selected: m.k === a.measure }))),
    after: el('select', {}, afterOpts.map((o) => el('option', { value: o.value, text: o.label, selected: o.value === a.after }))),
    from: el('input', { type: 'date', value: a.from }),
    status: el('select', {}, STATUSES.map((s) => el('option', { value: s, text: s[0].toUpperCase() + s.slice(1), selected: s === a.status }))),
  };
  const msg = el('span', { class: 'muted' });
  const saveIt = () => {
    const [clean] = migrateActions([{ id: a.id || Date.now().toString(36), title: f.title.value, detail: f.detail.value, measure: f.measure.value, after: f.after.value, from: f.from.value, status: f.status.value }]);
    if (!clean) { msg.textContent = 'Give the action a short name first.'; f.title.focus(); return; }
    state.actions = a.id ? state.actions.map((x) => (x.id === a.id ? clean : x)) : [...state.actions, clean];
    editing = null; document.activeElement?.blur(); commitActions();
  };
  const lab = (t, c, hint) => el('label', {}, [t, hint ? el('span', { class: 'muted', text: hint }) : null, c]);
  return el('div', { class: 'action-form card' }, [
    el('h3', { text: a.id ? 'Edit action' : 'New action' }),
    el('div', { class: 'profile-grid' }, [
      lab('What will change', f.title), lab('Measure it should move', f.measure),
      lab('Agreed after the survey of', f.after, '(the baseline)'), lab('Put in place on', f.from, '(leave empty while planned)'), lab('Status', f.status)]),
    lab('Details', f.detail, '(optional)'),
    el('p', { class: 'report-actions' }, [
      el('button', { type: 'button', class: 'btn btn-primary', text: a.id ? 'Save action' : 'Add action', on: { click: saveIt } }),
      el('button', { type: 'button', class: 'btn', text: 'Cancel', on: { click: () => { editing = null; document.activeElement?.blur(); renderActions(); } } }), msg]),
  ]);
}

function renderActions() {
  const rounds = roundSeries();
  const list = [...state.actions].sort((x, y) => ((x.after || x.from || '9') < (y.after || y.from || '9') ? -1 : 1));
  document.getElementById('actionsList').replaceChildren(...(list.length ? list.map((a) => el('div', { class: 'card action-card', dataset: { field: 'action-' + a.id } }, [
    el('div', { class: 'action-head' }, [el('h3', { text: a.title }), el('span', { class: `tag ${a.status === 'in place' ? 'clear' : 'nodata'}`, text: a.status })]),
    el('p', { class: 'muted', text: [`Aims to move: ${measureOf(a.measure).label}`, a.after ? `agreed after the survey of ${fmtDate(a.after)}` : '', a.from ? `in place from ${fmtDate(a.from)}` : ''].filter(Boolean).join(' · ') }),
    a.detail ? el('p', { text: a.detail }) : null,
    ...impactTable(a, rounds),
    el('p', { class: 'report-actions' }, [
      el('button', { type: 'button', class: 'btn', text: 'Edit action', on: { click: () => { editing = a.id; renderActions(); document.getElementById('actTitle')?.focus(); } } }),
      el('button', { type: 'button', class: 'btn', text: 'Remove action', on: { click: () => { if (confirm(`Remove “${a.title}” from the action plan?`)) { state.actions = state.actions.filter((x) => x.id !== a.id); if (editing === a.id) editing = null; commitActions(); } } } })]),
  ])) : [el('p', { class: 'muted', text: rounds.length ? 'No actions yet. After you have read the results, add what the company will change.' : 'No actions yet. Load an export to compare against, or add the plan now and load the surveys later.' })]));
  document.getElementById('actionForm').replaceChildren(actionForm(rounds));
}

// ---- Projects and Google Drive --------------------------------------------------------------------
const currentProject = () => projectText(state, APP_VERSION);
const hasWork = () => !!(state.company.name || state.company.headcount || state.actions.length || state.company.levels.pos.length);

/** Replace the company and action plan with a loaded project. False if the reader said no. */
function applyProject(p) {
  if (hasWork() && p.company.name !== state.company.name
    && !confirm(`Replace ${state.company.name || 'the current company'} with ${p.company.name || 'the company in this file'}? Save the current one first (Save project) if you still need it.`)) return false;
  drive.quietly(() => { state.company = p.company; state.actions = p.actions; save(); });
  editing = null;
  setProfile(state.company); renderProfile(); renderActions(); refreshReport();
  return true;
}

async function saveProject() {
  const d = drive.driveState();
  if (d.status === 'linked') { await drive.keepMine(currentProject()); toast(`Saved to ${d.name} in your Drive folder.`); return; }
  download(new Blob([currentProject()], { type: 'application/json' }), projectFileName(state.company));
  toast('Saved. Keep the file somewhere safe (for example a Google Drive folder) and open it next time with Open project.');
}

/** The linked file was read again after a restart: same as here, take it quietly; different, ask. */
function adoptDrive(text) {
  if (text == null) return;
  try {
    const p = readProject(text);
    if (JSON.stringify(p) === JSON.stringify({ company: state.company, actions: state.actions })) return;
    if (!hasWork()) { drive.quietly(() => { state.company = p.company; state.actions = p.actions; save(); }); setProfile(state.company); renderProfile(); renderActions(); refreshReport(); }
    else drive.markConflict();
  } catch (e) { toast(e.message); }
}

function renderDrive() {
  const d = drive.driveState(), box = document.getElementById('driveBox'), banner = document.getElementById('driveBanner');
  const btn = (text, fn, primary) => el('button', { type: 'button', class: `btn${primary ? ' btn-primary' : ''}`, text, on: { click: fn } });
  const take = async (text) => { if (text == null) return; try { const p = readProject(text); drive.quietly(() => { state.company = p.company; state.actions = p.actions; save(); }); setProfile(state.company); renderProfile(); renderActions(); refreshReport(); } catch (e) { toast(e.message); } };
  const reconnect = async () => adoptDrive(await drive.reconnect());
  const theirs = async () => take(await drive.loadTheirs());
  const mine = () => drive.keepMine(currentProject());
  const openFile = async () => {
    const got = await drive.open();
    if (!got) return;
    try { const p = readProject(got.text); if (applyProject(p)) { await got.link(); toast(`Opened and linked ${drive.driveState().name}.`); } } catch (e) { toast(e.message); }
  };
  const create = async () => { if (await drive.create(projectFileName(state.company), currentProject())) toast('Linked. Changes are now saved to that file automatically.'); };
  const time = d.lastSaved ? `, last at ${d.lastSaved.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}` : '';
  let body;
  if (!drive.supported) body = [el('p', { class: 'note', text: 'Linking a file needs Chrome or Edge on a computer. In this browser use Save project and Open project (top right), and keep the files in your Google Drive folder.' })];
  else if (d.status === 'off') body = [el('p', { class: 'muted', text: 'Not linked: this company is saved on this device only.' }), el('p', { class: 'report-actions' }, [btn('Create a project file in Drive', create, true), btn('Open a project file from Drive', openFile)])];
  else if (d.status === 'linked') body = [el('p', {}, [el('span', { class: 'tag clear', text: 'Linked' }), ` ${d.name}: saved automatically${time}.`]), el('p', { class: 'report-actions' }, [btn('Save now', mine), btn('Open another company’s file', openFile), btn('Unlink', () => drive.disconnect())])];
  else if (d.status === 'needs-permission') body = [el('p', { text: `Linked to ${d.name}, but the browser needs your permission again after a restart.` }), el('p', { class: 'report-actions' }, [btn('Reconnect', reconnect, true), btn('Unlink', () => drive.disconnect())])];
  else if (d.status === 'conflict') body = [el('p', { class: 'warn', text: `${d.name} was changed somewhere else (another computer or a colleague). Nothing was overwritten.` }), el('p', { class: 'report-actions' }, [btn('Load the Drive version', theirs, true), btn('Keep this device’s version', mine)])];
  else body = [el('p', { class: 'warn', text: d.message }), el('p', { class: 'report-actions' }, [btn('Try again', reconnect), btn('Unlink', () => drive.disconnect())])];
  box.replaceChildren(...body);
  // The two states that need an answer from wherever the reader is.
  banner.replaceChildren(...(d.status === 'needs-permission' || d.status === 'conflict' ? [el('div', { class: 'drive-banner' }, [
    el('span', { text: d.status === 'conflict' ? `The Google Drive file ${d.name} was changed elsewhere.` : `Reconnect the Google Drive file ${d.name} to keep saving this company there.` }),
    ...(d.status === 'conflict' ? [btn('Load the Drive version', theirs, true), btn('Keep mine', mine)] : [btn('Reconnect', reconnect, true)])])] : []));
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
    const menu = e.target.closest('.menubar [data-page], [data-page-go]');
    if (menu) { showPage(menu.dataset.page || menu.dataset.pageGo); return; }
    const link = e.target.closest('a[href^="#"]');
    if (link && link.getAttribute('href').length > 1) { e.preventDefault(); goTo(link.getAttribute('href').slice(1)); return; }
    const a = e.target.closest('[data-action]')?.dataset.action;
    if (!a) return;
    if (a === 'sample') loadSample();
    if (a.startsWith('form-')) formDownload(a);
    if (a === 'project-save') saveProject();
    if (a === 'project-open') document.getElementById('projectInput').click();
    if (a === 'goto-report') showPage('export');
    if (a === 'report-download' || a === 'report-copy') {
      const text = currentReport();
      const msg = document.getElementById('reportMsg');
      if (!text) { msg.textContent = 'Load an export first.'; return; }
      if (a === 'report-download') { download(new Blob([text], { type: 'text/markdown' }), `Survey report pack ${new Date().toISOString().slice(0, 10)}.md`); msg.textContent = 'Downloaded. Read the written answers before you share it.'; }
      else { try { await navigator.clipboard.writeText(text); msg.textContent = 'Copied. Read the written answers before you paste it.'; } catch { msg.textContent = 'The browser did not allow copying. Use Download instead.'; } }
      toast(msg.textContent);
    }
  });
  document.addEventListener('survey:loaded', () => showPage('results'));
  document.addEventListener('survey:render', () => {
    refreshReport();
    if (!document.getElementById('secProfile').contains(document.activeElement)) renderProfile();
  });
  document.addEventListener('survey:rounds', () => { if (!document.getElementById('secActions').contains(document.activeElement)) renderActions(); });
  document.getElementById('projectInput').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const p = readProject(f.size > 2e6 ? '' : await f.text());
      if (!applyProject(p)) return;
      if (drive.driveState().status !== 'off') { await drive.disconnect(); toast(`Opened ${p.company.name || 'the project'}. The Google Drive link was for the previous company, so it was removed: link this one in Settings.`); }
      else toast(`Opened ${p.company.name || 'the project'}.`);
    } catch (err) { toast(err.message); }
  });
  onSaved(() => drive.scheduleWrite(currentProject));
  drive.subscribe(renderDrive);
  window.addEventListener('focus', () => drive.check());
  document.querySelectorAll('input[name="reportFormat"], input[name="reportAudience"]').forEach((r) => r.addEventListener('change', refreshReport));
  wireProfile();
  document.getElementById('helpSearch').addEventListener('input', renderHelp);
}

function init() {
  load();
  document.getElementById('chrome-top').replaceWith(...header());
  // the section bar sticks under the pinned top bar, and a jump to a section lands below both: keep their heights in CSS
  const topbar = document.querySelector('.topbar'), secNav = document.getElementById('nav');
  const sticky = new ResizeObserver(() => {
    const t = topbar.offsetHeight, n = getComputedStyle(secNav).position === 'sticky' ? secNav.offsetHeight : 0; // not pinned on a phone
    document.documentElement.style.setProperty('--topbar-h', `${t}px`);
    document.documentElement.style.setProperty('--stick-h', `${t + n}px`);
  });
  sticky.observe(topbar);
  sticky.observe(secNav);

  // the section index marks the section being read: the last one whose top has passed under the pinned bars
  let spyQueued = false;
  const spy = () => {
    spyQueued = false;
    const links = [...document.querySelectorAll('#secIndex a')].filter((a) => a.offsetParent);
    const line = topbar.offsetHeight + (getComputedStyle(secNav).position === 'sticky' ? secNav.offsetHeight : 0) + 24;
    let current = null;
    for (const a of links) {
      const t = document.getElementById(a.getAttribute('href').slice(1));
      if (t && t.offsetParent && t.getBoundingClientRect().top <= line) current = a;
    }
    current ??= links[0];
    for (const a of links) a.setAttribute('aria-current', String(a === current));
  };
  const queueSpy = () => { if (!spyQueued) { spyQueued = true; requestAnimationFrame(spy); } };
  window.addEventListener('scroll', queueSpy, { passive: true });
  window.addEventListener('resize', queueSpy);
  new MutationObserver(queueSpy).observe(document.body, { attributes: true, attributeFilter: ['data-level'] });
  document.addEventListener('survey:loaded', queueSpy);
  document.getElementById('chrome-bottom').replaceWith(footer());
  document.getElementById('helpTiles').append(...TILES.map((t) => el('div', { class: 'tile' }, [el('b', { text: t.t }), el('div', { class: 'def', text: t.d })])));
  applyTheme();
  showPage(state.company.name || state.company.headcount ? 'analyze' : 'setup', false);
  applyLevel();
  renderHelp();
  renderResearch();
  document.addEventListener('survey:render', renderResearch);
  setProfile(state.company);
  renderProfile();
  renderActions();
  refreshReport();
  wire();
  renderDrive();
  drive.restore().then(adoptDrive);
  if (!state.welcomed) welcome();
}

init();
