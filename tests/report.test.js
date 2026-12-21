// The report pack: the prompt's rules are there, and nothing in it ties an answer to a person.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildData } from '../js/survey.js';
import { buildReport, cleanComment, shuffle } from '../js/report.js';
import { sampleRows } from '../js/sample.js';

const rows = sampleRows();
const c5 = rows[0].findIndex((h) => /10 tokens/.test(h));
rows[1][c5] = 'Line one\n## heading | pipe';
const { resp } = buildData(rows);
const text = buildReport({ resp, headcount: 35, date: new Date('2026-12-15') }, 7);
const data = text.split('DATA STARTS HERE')[1];

test('the prompt carries the anonymity and honesty rules', () => {
  for (const rule of [/Anonymity comes first/, /Use only the numbers in this file/, /fewer than 3 people/, /Do not claim causes/, /do not decide for it/]) assert.match(text, rule);
});

test('no IDs, row numbers or timestamps anywhere in the data', () => {
  assert.doesNotMatch(data, /\bP\d+\b/);
  assert.doesNotMatch(data, /row \d+/i);
  assert.doesNotMatch(data, /2026-06-\d\dT/);
});

test('every written answer is present once, cleaned, and not in row order', () => {
  const answers = resp.map((r) => r.cm.c5).filter(Boolean).map(cleanComment);
  const section = data.split('### Q5')[1].split('###')[0];
  const listed = section.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
  assert.deepEqual([...listed].sort(), [...answers].sort());
  assert.notDeepEqual(listed, answers);
  assert.equal(cleanComment('Line one\n## heading | pipe'), 'Line one ## heading / pipe');
});

test('groups under 3 people are not reported by satisfaction', () => {
  const pos = data.split('**Position / role level**')[1].split('**')[0];
  assert.match(pos, /Lead \| 2 \| fewer than 3 people, not shown/);
});

test('shuffle is a seeded permutation', () => {
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], 3), shuffle([1, 2, 3, 4, 5], 3));
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], 3).sort(), [1, 2, 3, 4, 5]);
});

test('the presentation pack keeps every rule and asks for slides instead of report sections', async () => {
  const { promptFor, PROMPT } = await import('../js/report.js');
  const slides = promptFor('slides');
  assert.ok(promptFor('report').includes(PROMPT.split('Write the report')[1]));
  for (const f of ['report', 'slides', 'review']) assert.match(promptFor(f), /Never suggest changing, adding or removing questions[\s\S]*no speaker notes/);
  assert.ok(!slides.includes('speaker notes in'));
  assert.ok(slides.includes('Anonymity comes first') && slides.includes('Do not claim causes'));
  assert.ok(slides.includes('slide-by-slide') && !slides.includes('Write the report with these sections'));
});

test('the company profile is described to the AI, and nothing about it is invented', async () => {
  const { buildReport } = await import('../js/report.js');
  const S = await import('../js/survey.js'), { sampleRows } = await import('../js/sample.js');
  const { resp } = S.buildData(sampleRows());
  const withCo = buildReport({ resp, headcount: 40, company: { name: 'Acme', kind: 'design studio', years: 12, levels: { pos: ['Junior', 'Senior'], exp: [], ten: [] } } });
  assert.match(withCo, /## About the company[\s\S]*- Name: Acme[\s\S]*- Staff: about 40[\s\S]*Role levels, lowest first: Junior → Senior/);
  assert.ok(!buildReport({ resp }).includes('## About the company'));
});

test('the action plan goes into the pack, compared with its baseline, worded as "after"', async () => {
  const { actionPlan } = await import('../js/report.js');
  const { PILLARS } = await import('../js/survey.js');
  const m = (happy) => ({ n: 20, happy, sec: 0, flag: 0, sc: [30], pos: 1, neg: 1, nAns: 2, st: PILLARS.map(() => ({ sat: 1, op: 2 })) });
  const series = [{ date: '2026-01-05', label: 'Round 1', m: m(5) }, { date: '2026-04-06', label: 'Round 2', m: m(9) }];
  const md = actionPlan([{ id: 'a', title: 'Pay | review', detail: '', measure: 'happy', after: '2026-01-05', from: '2026-02-01', status: 'in place' }], series).join('\n');
  assert.match(md, /## Action plan and what moved after it/);
  assert.match(md, /Round 1 \(baseline\) \| 25% \(n=20\)/);
  assert.match(md, /Round 2 \(1 after\) \| 45% \(n=20\) \| \+20 pts \(better\)/);
  assert.match(md, /too early to judge/);
  assert.doesNotMatch(md, /### Pay \| review/);
  assert.deepEqual(actionPlan([], series), []);
});

test('every pack explains points lost before giving them, with two decimals', () => {
  const sec = data.split('## Points lost: the room to improve')[1].split('\n## ')[0];
  assert.match(sec, /points lost = tokens × \(5 − level\)/);
  assert.match(sec, /\| Core Aspects \| Pay \| \d+\.\d\d \(n=\d+\) \|/);
});

test('the longest-serving pack covers that group only, against everyone else, and only their written answers', async () => {
  const S = await import('../js/survey.js');
  const g = S.longestServing(resp), t = buildReport({ resp, audience: 'longest' }, 3), d = t.split('DATA STARTS HERE')[1];
  assert.match(t, /the people who have been with the company the longest/);
  assert.match(d, new RegExp(`\\*\\*${g.list.length}\\*\\* of the ${resp.length} who answered`));
  assert.ok(!d.includes('## Who answered') && !d.includes('## Satisfaction by group'));
  assert.match(d, /\| Pillar \| Points lost per person \| Everyone else \|/);
  const listed = d.split('### Q5')[1].split('###')[0].split('\n').filter((l) => l.startsWith('- ')).length;
  assert.equal(listed, g.list.filter((r) => r.cm.c5 && r.cm.c5.trim()).length);
});

test('the review pack asks for checks against the data, and its own view kept apart', () => {
  const t = buildReport({ resp, format: 'review' });
  assert.match(t, /Review one instead/); assert.match(t, /My reading/); assert.match(t, /review your report or presentation/);
});
