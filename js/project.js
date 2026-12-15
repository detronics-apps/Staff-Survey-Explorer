// A project is one company's saved work: its profile and its action plan. Never survey answers.
// One file per company, so a consultant running the survey for several companies keeps them apart.
// Pure: no DOM.
import { migrate } from './state.js';

export const PROJECT_KIND = 'Detronics Survey Explorer project';

/** The project file's content, as text. */
export function projectText(state, version = '') {
  return JSON.stringify({ kind: PROJECT_KIND, version, saved: new Date().toISOString(), company: state.company, actions: state.actions }, null, 2);
}

/** A file name from the company name: "Acme survey project.json". */
export function projectFileName(company) {
  const n = String(company?.name || '').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60);
  return `${n || 'Company'} survey project.json`;
}

/** Untrusted text -> {company, actions}, or throws when it is not a project from this app. */
export function readProject(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This file is not a project from this app.'); }
  if (!data || typeof data !== 'object' || data.kind !== PROJECT_KIND) throw new Error('This file is not a project from this app.');
  const clean = migrate({ company: data.company, actions: data.actions });
  return { company: clean.company, actions: clean.actions };
}
