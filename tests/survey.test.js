// The survey domain: reading the export, the scores and the flags. Numbers worked by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/survey.js';
import { sampleRows } from '../js/sample.js';

const person = (core, csat, extra = { Money: 3, Time: 3, Work: 3, Acknowledgement: 3 }) =>
  ({ coreValid: true, extraValid: true, core, csat, extra, esat: {}, bg: {} });
const [VD, SD, N, MS, VS] = S.SAT;

test('the sample export is read with every column found and no data problems', () => {
  const d = S.buildData(sampleRows());
  assert.equal(d.resp.length, 28);
  assert.deepEqual(d.mapRows.filter((m) => m.idx < 0), []);
  assert.deepEqual(d.resp.flatMap((r) => r.issues), []);
  assert.ok(d.resp.every((r) => S.CORE.reduce((a, p) => a + r.core[p], 0) === 10));
});

test('token splits that do not add up are kept as written and left out, never altered', () => {
  const rows = sampleRows(2);
  const pay = rows[0].indexOf('Pay:');
  rows[1][pay] = 9; rows[2][pay] = 'lots';
  const d = S.buildData(rows);
  assert.equal(d.resp[0].coreValid, false);
  assert.equal(d.resp[0].core.Pay, 9);
  assert.match(d.resp[1].issues.join(' '), /not a number/);
});

test('weighted satisfaction follows the worked examples in the dashboard', () => {
  assert.equal(S.satScore(person({ Pay: 5, 'Type of work': 3, Culture: 2 }, { Pay: N, 'Type of work': VS, Culture: VS })).v, 40);
  assert.equal(S.satScore(person({ Pay: 5, 'Type of work': 2, Culture: 3 }, { Pay: SD, 'Type of work': SD, Culture: SD })).v, 20);
  const partial = S.satScore(person({ Pay: 5, 'Type of work': 5, Culture: 0 }, { Pay: VS, 'Type of work': S.NA, Culture: N }));
  assert.deepEqual(partial, { v: 50, partial: true });
});

test('risk flags: High, Elevated, Watch and no flag', () => {
  const c = { Pay: 5, 'Type of work': 3, Culture: 2 };
  assert.equal(S.riskOf(person(c, { Pay: SD, 'Type of work': VD, Culture: VS })).tier, 0);
  assert.equal(S.riskOf(person(c, { Pay: SD, 'Type of work': MS, Culture: VS })).tier, 1);
  assert.equal(S.riskOf(person(c, { Pay: N, 'Type of work': N, Culture: N })).tier, 2);
  assert.equal(S.riskOf(person(c, { Pay: VS, 'Type of work': MS, Culture: SD })).tier, 3);
});

test('bands and tiers at their edges', () => {
  assert.equal(S.bandOf(42).k, 'Very satisfied');
  assert.equal(S.bandOf(41.9).k, 'Satisfied');
  assert.equal(S.bandOf(30).k, 'Passive');
  assert.equal(S.bandOf(29.9).k, 'Dissatisfied');
  assert.equal(S.bandOf(10).k, 'Very dissatisfied');
  assert.equal(S.keepTier(8, 2, 12), 0);   // 4 : 1, 17% dissatisfied
  assert.equal(S.keepTier(6, 2, 10), 1);   // 3 : 1
  assert.equal(S.keepTier(3, 2, 6), 2);    // under 2 : 1
  assert.equal(S.keepTier(12, 3, 12), 2);  // 4 : 1 but 25% of everyone dissatisfied
  assert.equal(S.keepTier(0, 0, 4), -1);
});

test('knowledge at stake spans 0 to 120 over the company profile levels', () => {
  const k = (exp, ten, pos) => S.knowledge({ bg: { exp: S.VARS.exp.cats[exp], ten: S.VARS.ten.cats[ten], pos: S.VARS.pos.cats[pos] } });
  S.buildData(sampleRows(1), { pos: ['Trainee', 'Engineer', 'Partner'], exp: ['0-3', '4-9', '10+'], ten: ['new', 'settled', 'veteran'] });
  assert.deepEqual(k(0, 0, 0), { score: 0, band: 'Low' });
  assert.deepEqual(k(2, 2, 2), { score: 120, band: 'Very high' });
  assert.deepEqual(k(1, 1, 1), { score: 60, band: 'Medium' });
  S.buildData(sampleRows(1), { pos: ['Only level'] });
  assert.equal(k(0, 0, 0).score, 0, 'a single level scores 0, not NaN');
});

test('levels missing from the profile are put in order from the answers themselves', () => {
  assert.deepEqual(S.orderLabels('ten', ['3 years or more', 'Less than 6 months', '1 year to less than 2 years', '6 months to less than 1 year']),
    ['Less than 6 months', '6 months to less than 1 year', '1 year to less than 2 years', '3 years or more']);
  assert.deepEqual(S.orderLabels('exp', ['more than 10 years', '2–4 years', 'Less than 2 year', '15+ years']),
    ['Less than 2 year', '2–4 years', 'more than 10 years', '15+ years']);
  assert.deepEqual(S.orderLabels('pos', ['Director', 'Senior Engineer', 'Intern', 'Team Lead', 'Graduate', 'Mid-level', 'Odd title']),
    ['Intern', 'Graduate', 'Mid-level', 'Senior Engineer', 'Team Lead', 'Director', 'Odd title']);
});

test('an answer that is not in the profile is kept as its own group and reported', () => {
  const rows = sampleRows(3); rows[1][3] = 'Chief Tea Officer';
  const d = S.buildData(rows, { pos: ['Junior', 'Intermediate', 'Senior', 'Lead'] });
  assert.equal(d.resp[0].bg.pos, 'Chief Tea Officer');
  assert.match(d.resp[0].issues.join(), /not in the company profile/);
});

test('statistics: ranks with ties, sign test and Wilson interval', () => {
  assert.deepEqual(S.ranks([10, 20, 20, 30]), [1, 2.5, 2.5, 4]);
  assert.equal(S.signP(0, 5), 0.0625);
  const [lo, hi] = S.wilson(8, 10);
  assert.ok(Math.abs(lo - 0.490) < 0.002 && Math.abs(hi - 0.943) < 0.002);
  assert.equal(S.spearman([1, 2, 3, 4], [2, 4, 6, 8]), 1);
});

test('points lost: tokens × (5 − level), and a person\'s core points lost are 50 − score', () => {
  const r = person({ Pay: 5, 'Type of work': 3, Culture: 2 }, { Pay: SD, 'Type of work': N, Culture: VS });
  const L = S.lostOf(r);
  assert.deepEqual(L.Pay, { kept: 10, lost: 15 });            // worked example: 5 tokens, Somewhat dissatisfied
  assert.deepEqual(L['Type of work'], { kept: 9, lost: 6 });   // neutral loses 2 per token
  assert.deepEqual(L.Culture, { kept: 10, lost: 0 });
  assert.equal(S.CORE.reduce((t, p) => t + L[p].lost, 0), 50 - S.satScore(r).v);
  assert.equal(S.lostOf({ ...r, csat: { ...r.csat, Pay: S.NA } }).Pay, null);
  assert.equal(S.lostOf({ ...r, coreValid: false }).Pay, null);
});

test('points lost per person put rewards on the 10-token scale', () => {
  const a = person({ Pay: 10, 'Type of work': 0, Culture: 0 }, { Pay: VD }, { Money: 12, Time: 0, Work: 0, Acknowledgement: 0 });
  a.esat = { Money: VD };
  const st = S.lostStats([a, { ...a, csat: { Pay: VS }, esat: { Money: S.NA } }]);
  const pay = st.find((x) => x.p === 'Pay'), money = st.find((x) => x.p === 'Money');
  assert.equal(pay.n, 2); assert.equal(pay.lost, 40); assert.equal(pay.lostPer, 20); assert.equal(pay.ratio, 60 / 40);
  assert.equal(money.n, 1); assert.equal(money.lost, 48); assert.equal(money.lostPer, 40);
});

test('the longest-serving group is the top tenure band, widened until it has 3 people', () => {
  S.VARS.ten.cats = ['<1', '1-2', '3-5', '5+'];
  const p = (ten) => ({ bg: { ten } });
  const L = [p('<1'), p('1-2'), p('1-2'), p('3-5'), p('3-5'), p('3-5'), p('5+')];
  const g = S.longestServing(L);
  assert.deepEqual(g.cats, ['3-5', '5+']); assert.equal(g.list.length, 4); assert.equal(g.rest.length, 3);
  const h = S.longestServing(L.slice(0, 6));                     // nobody in 5+: start at the top band anyone answered
  assert.deepEqual(h.cats, ['3-5']); assert.equal(h.list.length, 3);
});
