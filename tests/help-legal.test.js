import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchHelp } from '../js/help.js';
import { LICENCE } from '../js/legal.js';

test('the guide understands the reader\'s own words', () => {
  assert.match(searchHelp('who might leave')[0].q, /leaving|flag/i);
  assert.match(searchHelp('chatgpt')[0].q, /AI/);
  assert.match(searchHelp('what does 30 mean')[0].q, /30/);
  assert.equal(searchHelp('zzzz').length, 0);
});

test('the licence named in the app is the one in LICENSE', () => {
  const file = readFileSync(new URL('../LICENSE', import.meta.url), 'utf8');
  assert.match(file, new RegExp(`^${LICENCE} License`));
});
