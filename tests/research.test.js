// The research section: its illustrations add up, every section it points to exists, and the
// fairness claims carry the counts from the answers loaded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOPICS, QUESTIONS, NUMBERS, fairness } from '../js/research.js';
import { buildData } from '../js/survey.js';
import { sampleRows } from '../js/sample.js';

const rowsOf = (id) => TOPICS.find((t) => t.id === id).table.rows;

test('the ranking illustration: average ranks and token totals are what the table says', () => {
  const R = rowsOf('ranking'), num = (r) => r.slice(1).map(Number);
  const ranks = R.slice(0, 3).map(num), toks = R.slice(4, 7).map(num);
  [0, 1, 2, 3].forEach((i) => {
    assert.equal((ranks.reduce((t, r) => t + r[i], 0) / 3).toFixed(2), R[3][i + 1]);
    assert.equal(String(toks.reduce((t, r) => t + r[i], 0)), R[7][i + 1]);
  });
  toks.forEach((r) => assert.equal(r.reduce((a, b) => a + b), 12));
});

test('the one-choice illustration: 4 × (8,1,1) + 6 × (3,4,3) tokens', () => {
  const tok = rowsOf('onechoice')[2];
  assert.deepEqual(tok.slice(1, 4).map(Number), [4 * 8 + 6 * 3, 4 * 1 + 6 * 4, 4 * 1 + 6 * 3]);
});

test('every section the research points to exists in the page', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const codes = new Set([...html.matchAll(/<span class="code">([A-Z]\d?)<\/span>/g)].map((m) => m[1]));
  const used = [...QUESTIONS.flatMap((q) => q.used.join(' ').match(/\(([A-Z]\d?)(?:, ([A-Z]\d?))*\)/g) || []), ...NUMBERS.rows.map((r) => `(${r[2]})`)]
    .flatMap((s) => s.replace(/[()]/g, '').split(', ')).filter((c) => /^[A-Z]\d?$/.test(c));
  for (const c of used) assert.ok(codes.has(c), `section ${c} is not on the page`);
});

test('fairness claims carry the counts from the answers, and none without answers', () => {
  const { resp } = buildData(sampleRows());
  const live = fairness(resp).rows.flat().join(' '), bare = fairness().rows.flat().join(' ');
  assert.match(live, new RegExp(`of ${resp.length} people wrote one`));
  assert.match(live, /Neither \d+ times, Not sure \d+ times/);
  assert.doesNotMatch(bare, /In these answers|people wrote one/);
});
