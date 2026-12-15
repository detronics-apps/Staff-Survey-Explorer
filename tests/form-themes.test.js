// The downloadable form and the comment themes. No company's own details may live in the code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as S from '../js/survey.js';
import { appsScript, formText, exportHeaders, levelsOr, DEFAULT_LEVELS } from '../js/form.js';
import { compileThemes, wordsOf, DEFAULT_THEMES } from '../js/themes.js';

test('the export of the generated form is read with every column found', () => {
  const d = S.buildData([exportHeaders()]);
  assert.deepEqual(d.mapRows.filter((m) => m.idx < 0).map((m) => m.label), []);
});

test('the form script uses the company levels, escapes them and is valid JavaScript', () => {
  const src = appsScript({ pos: ['Junior "A"', 'Lead'] }, 'Acme </script>');
  new Function(src); // parses
  assert.ok(src.includes(JSON.stringify(['Junior "A"', 'Lead'])));
  assert.ok(src.includes(JSON.stringify(DEFAULT_LEVELS.exp)), 'unset levels fall back to the starting example');
  assert.match(src, /setCollectEmail\(false\)/);
  assert.ok(formText({ ten: ['Under 1 year', 'Over 1 year'] }).includes('   - Over 1 year'));
  assert.deepEqual(levelsOr({ exp: [] }).exp, DEFAULT_LEVELS.exp);
});

test('themes match at a word start, any case, and empty themes drop out', () => {
  const [[name, re]] = compileThemes([{ name: 'Growth', words: ['promot', 'Career path'] }, { name: 'Empty', words: [] }]);
  assert.equal(name, 'Growth');
  assert.ok(re.test('No PROMOTION in sight')); re.lastIndex = 0;
  assert.ok(re.test('my career  path')); re.lastIndex = 0;
  assert.ok(!re.test('unpromoted'));
  assert.equal(compileThemes(DEFAULT_THEMES).length, DEFAULT_THEMES.length);
  assert.deepEqual(wordsOf(' a, B ,a,, '), ['a', 'b']);
  assert.equal(compileThemes([{ name: 'x', words: ['a.b(c'] }]).length, 1, 'regex characters are escaped');
});

test('no company-specific names or levels are written into the code', () => {
  const files = ['index.html', ...readdirSync('js').filter((f) => f.endsWith('.js')).map((f) => 'js/' + f), ...readdirSync('js/ui').map((f) => 'js/ui/' + f)];
  const banned = /Mid - Senior|Above Senior|Graduate - Junior|about 35|engineering company/;
  for (const f of files) assert.doesNotMatch(readFileSync(f, 'utf8'), banned, f);
});
