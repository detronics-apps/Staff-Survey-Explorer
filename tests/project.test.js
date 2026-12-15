import test from 'node:test';
import assert from 'node:assert/strict';
import { projectText, projectFileName, readProject } from '../js/project.js';
import { defaults } from '../js/state.js';

test('a project round-trips the company and the action plan, and nothing else', () => {
  const st = structuredClone(defaults);
  st.company.name = 'Acme'; st.company.headcount = 40; st.company.levels.pos = ['Junior', 'Senior'];
  st.actions = [{ id: 'a', title: 'Pay review', detail: '', measure: 'happy', after: '2026-01-05', from: '', status: 'planned' }];
  st.level = 'expert';
  const text = projectText(st, '1.2.0');
  const back = readProject(text);
  assert.deepEqual(back.company, st.company);
  assert.deepEqual(back.actions, st.actions);
  assert.doesNotMatch(text, /expert|welcomed|theme"/);
});

test('anything that is not a project is refused, and hostile values are cleaned', () => {
  assert.throws(() => readProject('not json'), /not a project/);
  assert.throws(() => readProject('{"company":{}}'), /not a project/);
  const p = readProject(JSON.stringify({ kind: 'Detronics Survey Explorer project', company: { name: 'x'.repeat(500), headcount: -5, levels: { pos: [1, 'A', 'A'] } }, actions: 'nope' }));
  assert.equal(p.company.name.length, 80); assert.equal(p.company.headcount, 0);
  assert.deepEqual(p.company.levels.pos, ['A']); assert.deepEqual(p.actions, []);
});

test('the file name comes from the company name, safely', () => {
  assert.equal(projectFileName({ name: 'Acme / B.V.' }), 'Acme  BV survey project.json');
  assert.equal(projectFileName({ name: '' }), 'Company survey project.json');
  assert.equal(projectFileName({ name: '../../x' }), 'x survey project.json');
});
