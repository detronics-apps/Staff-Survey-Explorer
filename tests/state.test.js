// Storage is written by whoever had the device: migrate() keeps only known keys with allowed values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate, defaults } from '../js/state.js';

test('stored settings cannot add keys, change types or reach the prototype', () => {
  const s = migrate(JSON.parse('{"theme":"dark","level":"hacker","welcomed":"<img src=x>","extra":1,"__proto__":{"polluted":true}}'));
  assert.equal(s.theme, 'dark');
  assert.equal(s.level, 'simple');
  assert.equal(s.welcomed, '');
  assert.equal('extra' in s, false);
  assert.equal({}.polluted, undefined);
});

test('nonsense falls back to the defaults', () => {
  assert.deepEqual(migrate(null), defaults);
  assert.deepEqual(migrate('x'), defaults);
  assert.equal(migrate({ level: 'expert', welcomed: '2026-12-15T08:00:00.000Z' }).level, 'expert');
});
