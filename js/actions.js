// Action plans: what the company changed after a survey, and how the measure it aimed at moved in
// the surveys that followed. Pure: no DOM. Rounds come in as [{date:'YYYY-MM-DD', m: roundMetrics(resp)}].
// The words are "after", never "because of": other things change between surveys too.
import { PILLARS, propP, meanP, mean } from './survey.js';

export const STATUSES = ['planned', 'in place', 'stopped'];
/** Changes often take this many surveys to show; fewer rounds since an action reads as "too early". */
export const SETTLE = 3;

const share = (k) => ({ v: (m) => (m.n ? m[k] / m.n : NaN), n: (m) => m.n, p: (a, b) => propP(a[k], a.n, b[k], b.n), kind: 'share' });
export const MEASURES = [
  { k: 'happy', label: 'Happy overall (score 36+)', up: true, ...share('happy') },
  { k: 'sec', label: 'Secure on core aspects', up: true, ...share('sec') },
  { k: 'flag', label: 'Flagged High or Elevated risk', up: false, ...share('flag') },
  { k: 'score', label: 'Average weighted satisfaction (30 = neutral)', up: true, kind: 'score', v: (m) => mean(m.sc), n: (m) => m.sc.length, p: (a, b) => meanP(a.sc, b.sc) },
  { k: 'satAns', label: 'Answers satisfied (all pillars)', up: true, kind: 'share', v: (m) => (m.nAns ? m.pos / m.nAns : NaN), n: (m) => m.nAns, p: () => NaN },
  ...PILLARS.map((s, j) => ({ k: 'p:' + s.p, label: `${s.p}: opinions satisfied`, up: true, kind: 'share',
    v: (m) => (m.st[j].op ? m.st[j].sat / m.st[j].op : NaN), n: (m) => m.st[j].op, p: (a, b) => propP(a.st[j].sat, a.st[j].op, b.st[j].sat, b.st[j].op) })),
];
export const measureOf = (k) => MEASURES.find((x) => x.k === k) || null;

/** A measure's value as words: 42% or 31.5. */
export function valueText(ms, v) {
  if (!Number.isFinite(v)) return '–';
  return ms.kind === 'share' ? `${Math.round(v * 100)}%` : v.toFixed(1);
}
/** A change as words: +8 pts or -1.2. */
export function deltaText(ms, d) {
  if (!Number.isFinite(d)) return '–';
  const s = d > 0 ? '+' : d < 0 ? '−' : '±';
  return ms.kind === 'share' ? `${s}${Math.abs(Math.round(d * 100))} pts` : `${s}${Math.abs(d).toFixed(1)}`;
}

const isDate = (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(Date.parse(x));
const str = (x, n) => (typeof x === 'string' ? x.trim().slice(0, n) : '');

/** Untrusted list (storage or a loaded file) -> clean actions. Unknown measures and bad dates are dropped. */
export function migrateActions(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list.filter((a) => a && typeof a === 'object').slice(0, 200).map((a) => {
    let id = str(a.id, 40) || Math.random().toString(36).slice(2, 10);
    while (seen.has(id)) id += 'x';
    seen.add(id);
    return {
      id, title: str(a.title, 120), detail: str(a.detail, 1000),
      measure: measureOf(a.measure) ? a.measure : 'happy',
      after: isDate(a.after) ? a.after : '', from: isDate(a.from) ? a.from : '',
      status: STATUSES.includes(a.status) ? a.status : 'planned',
    };
  }).filter((a) => a.title);
}

/**
 * How the action's measure moved. The baseline is the survey the plan was agreed after (or, without one,
 * the last survey before it was put in place). Every later survey is compared with that baseline, so a
 * change that takes two or three surveys to show is still visible.
 */
export function impact(action, rounds) {
  const ms = measureOf(action.measure), R = [...rounds].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const base = (action.after && R.find((r) => r.date === action.after))
    || (action.from ? R.filter((r) => r.date < action.from).pop() : null) || null;
  const notYet = action.status === 'planned' && !action.from;
  const later = base && !notYet ? R.filter((r) => r.date > base.date && (!action.from || r.date >= action.from)) : [];
  const bv = base ? ms.v(base.m) : NaN;
  const after = later.map((r, i) => {
    const v = ms.v(r.m), d = v - bv;
    return { i: i + 1, date: r.date, v, n: ms.n(r.m), d, better: !Number.isFinite(d) || Math.abs(d) < 1e-9 ? null : (d > 0) === ms.up, p: ms.p(r.m, base.m) };
  });
  let note;
  if (!base) note = action.after ? 'The survey this plan was agreed after is not loaded, so there is nothing to compare with.' : 'No survey before this action is loaded, so there is nothing to compare with.';
  else if (notYet) note = 'Not in place yet. Set the date it was put in place to follow it.';
  else if (!after.length) note = 'Waiting for the first survey after it.';
  else if (after.length < SETTLE) note = `${after.length} of ${SETTLE} surveys since: a change often takes 2 to 3 surveys to show, so it is too early to judge.`;
  else note = `${after.length} surveys since.`;
  return { ms, base: base ? { date: base.date, v: bv, n: ms.n(base.m) } : null, after, note };
}

/** Other actions aimed at the same measure in the same stretch of time: the change cannot be pinned on one of them. */
export function overlaps(action, actions, rounds) {
  const imp = impact(action, rounds);
  if (!imp.base) return [];
  const end = imp.after.length ? imp.after[imp.after.length - 1].date : '9999-12-31';
  return actions.filter((o) => o.id !== action.id && o.measure === action.measure && o.status !== 'planned'
    && (o.from || o.after) && (o.from || o.after) >= imp.base.date && (o.from || o.after) <= end);
}
