// The whitelist reader is the second wall behind esc(): whatever a spreadsheet cell holds, no
// script, handler or code-running link can come out of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMarkup, decode } from '../js/markup.js';

const flat = (t) => t.flatMap((n) => (typeof n === 'string' ? [] : [n, ...flat(n.children)]));

test('allowed markup survives with its attributes', () => {
  const [td] = parseMarkup('<td class="num" style="color:red" data-id="P3" title="a &amp; b">12</td>');
  assert.equal(td.tag, 'td');
  assert.deepEqual(td.attrs, { class: 'num', style: 'color:red', 'data-id': 'P3', title: 'a & b' });
  assert.deepEqual(td.children, ['12']);
});

test('scripts, handlers and code-running links never come out', () => {
  const t = parseMarkup('<img src=x onerror=alert(1)><script>alert(2)</script><b onclick="x()" onmouseover=y>hi</b><a href="javascript:alert(3)">l</a><span style="background:url(http://x)">s</span><input type="image" src="x">');
  const nodes = flat(t);
  assert.ok(!nodes.some((n) => ['img', 'script'].includes(n.tag)));
  assert.ok(!nodes.some((n) => Object.keys(n.attrs).some((k) => k.startsWith('on') || k === 'src')));
  assert.equal(nodes.find((n) => n.tag === 'a').attrs.href, undefined);
  assert.equal(nodes.find((n) => n.tag === 'span').attrs.style, undefined);
  assert.equal(nodes.find((n) => n.tag === 'input').attrs.type, undefined);
});

test('escaped data stays text, and stray < in prose stays text', () => {
  assert.deepEqual(parseMarkup('&lt;img onerror=x&gt; p<0.001 &#8805; 3'), ['<img onerror=x> p<0.001 ≥ 3']);
  assert.equal(decode('&nbsp;&#x41;&bogus;'), ' A&bogus;');
});

test('nesting and unclosed tags', () => {
  const [table] = parseMarkup('<table><tr><td>a<br>b</td></tr></table>tail');
  assert.equal(table.children[0].children[0].children.length, 3);
  const t = parseMarkup('<b>x<i>y</b>z');
  assert.equal(t[0].tag, 'b');
  assert.equal(t[1], 'z');
});
