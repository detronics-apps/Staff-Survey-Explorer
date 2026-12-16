// Every script must at least parse: a module that does not load leaves a blank page, and
// js/main.js and js/ui/* are not imported by any other test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : d.name.endsWith('.js') ? [join(dir, d.name)] : []));

for (const f of files('js')) {
  test(`${f} parses`, () => {
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  });
}

test('nothing at the top of the page can be squeezed flat (body is a full-height flex column)', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync('css/app.css', 'utf8');
  assert.match(css, /body\s*>\s*\*\s*\{\s*flex-shrink:\s*0;?\s*\}/, 'without it the menu bar shrinks to 1px on a long page');
  assert.match(css, /\.page\s*\{\s*flex:\s*1 0 auto;?\s*\}/, 'without it the footer floats mid-window on a short page');
  assert.doesNotMatch(css.replace(/\.topbar\s*>\s*\.modebar/g, ''), /\.modebar\b/, 'Plotly names its chart menu .modebar too: an unscoped rule turns every chart menu into a grey box over the titles');
  assert.match(css, /\.topbar\s*\{[^}]*position:\s*sticky/, 'the logo, level and menu must stay on screen while the report scrolls');
  assert.match(css, /body\s*\{\s*height:\s*auto;?\s*\}/, 'at height 100% the sticky top bar scrolls away after one screen');
  assert.match(css, /\.secindex\s*\{[^}]*position:\s*sticky/, 'the section index must stay beside the report while it scrolls');
});
