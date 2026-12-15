import test from 'node:test';
import assert from 'node:assert/strict';
import { impact, overlaps, migrateActions, deltaText, valueText, measureOf, MEASURES } from '../js/actions.js';
import { PILLARS } from '../js/survey.js';

const m = (n, happy) => ({ n, happy, sec: 0, flag: 0, sc: [30, 31], pos: 1, neg: 1, nAns: 2, st: PILLARS.map(() => ({ sat: 1, op: 2 })) });
const rounds = [{ date: '2026-01-05', m: m(20, 5) }, { date: '2026-04-06', m: m(20, 8) }, { date: '2026-07-06', m: m(20, 12) }];
const act = (o) => migrateActions([{ id: 'a', title: 'Pay review', measure: 'happy', after: '2026-01-05', from: '2026-02-01', status: 'in place', ...o }])[0];

test('every later survey is compared with the baseline, not with the one before', () => {
  const r = impact(act({}), rounds);
  assert.equal(r.base.date, '2026-01-05');
  assert.deepEqual(r.after.map((x) => deltaText(r.ms, x.d)), ['+15 pts', '+35 pts']);
  assert.equal(r.after[1].better, true);
  assert.match(r.note, /2 of 3 surveys since.*too early/);
});

test('without an "agreed after" survey the baseline is the last survey before it was put in place', () => {
  const r = impact(act({ after: '', from: '2026-05-01' }), rounds);
  assert.equal(r.base.date, '2026-04-06');
  assert.equal(r.after.length, 1);
});

test('surveys between agreeing and putting it in place are not counted as after', () => {
  const r = impact(act({ from: '2026-05-01' }), rounds);
  assert.deepEqual(r.after.map((x) => x.date), ['2026-07-06']);
});

test('the honest notes: nothing to compare with, not in place, waiting', () => {
  assert.match(impact(act({ after: '2025-01-01', from: '' }), rounds).note, /not loaded/);
  const planned = impact(act({ status: 'planned', from: '' }), rounds);
  assert.match(planned.note, /Not in place yet/);
  assert.equal(planned.after.length, 0, 'a plan not yet in place has no surveys after it');
  assert.match(impact(act({ after: '2026-07-06', from: '' }), rounds).note, /Waiting for the first survey/);
});

test('a lower risk count reads as better', () => {
  const r = impact(act({ measure: 'flag' }), [{ date: '2026-01-05', m: { ...m(20, 0), flag: 6 } }, { date: '2026-04-06', m: { ...m(20, 0), flag: 2 } }]);
  assert.equal(r.after[0].better, true);
  assert.equal(deltaText(r.ms, r.after[0].d), '−20 pts');
});

test('other actions on the same measure in the same stretch are named', () => {
  const list = migrateActions([
    { id: 'a', title: 'Pay review', measure: 'happy', after: '2026-01-05', from: '2026-02-01', status: 'in place' },
    { id: 'b', title: 'Flexible hours', measure: 'happy', from: '2026-03-01', status: 'in place' },
    { id: 'c', title: 'Training', measure: 'flag', from: '2026-03-01', status: 'in place' },
  ]);
  assert.deepEqual(overlaps(list[0], list, rounds).map((x) => x.id), ['b']);
});

test('untrusted actions are cleaned', () => {
  const [a] = migrateActions([{ title: '  x '.repeat(100), measure: 'bogus', after: 'yesterday', status: 'done', extra: 1 }, null, { title: '' }]);
  assert.equal(a.measure, 'happy'); assert.equal(a.after, ''); assert.equal(a.status, 'planned');
  assert.ok(a.title.length <= 120); assert.equal(a.extra, undefined);
  assert.equal(migrateActions([{ title: 'x' }, { title: 'y' }]).length, 2);
  assert.deepEqual(migrateActions('nope'), []);
});

test('every pillar has a measure and values read as words', () => {
  assert.equal(MEASURES.filter((x) => x.k.startsWith('p:')).length, PILLARS.length);
  assert.equal(valueText(measureOf('score'), 31.54), '31.5');
  assert.equal(valueText(measureOf('happy'), NaN), '–');
});
