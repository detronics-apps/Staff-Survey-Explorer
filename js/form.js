// The survey form itself, so any company can run it: the questions (built from the company's own
// role levels and bands), a Google Apps Script that creates the Google Form and its linked Google
// Sheet in the company's own Google account, and the header row of the export. One definition, so
// the form, the blank sheet and the reader in survey.js cannot drift apart. Pure.
import { CORE, EXTRA, SAT, NA } from './survey.js';

/** Starting levels for a company that has not set its own (editable in the profile). */
export const DEFAULT_LEVELS = {
  pos: ['Junior', 'Intermediate', 'Senior', 'Lead'],
  exp: ['Less than 2 years', '2–4 years', '5–9 years', '10–14 years', '15 years or more'],
  ten: ['Less than 1 year', '1–2 years', '3–5 years', 'More than 5 years'],
};

export const FORM_TITLE = 'Core aspects and Extra effort';

const T = {
  exp: '1. Years of experience (post degree)',
  ten: '2. How long have you worked at the company?',
  pos: '3. Current position level',
  q4: '4. You have 10 tokens. Divide them over what matters most to you in your job (whole numbers, adding up to 10).',
  c5: '5. Please explain why you distributed your 10 tokens in that ratio',
  q6: '6. How satisfied are you with the following core aspects?',
  c7: '7. Explain your current experience of the core aspects',
  q8: '8. You have 12 tokens. Divide them over how you would like extra effort to be rewarded (whole numbers, adding up to 12).',
  c9: '9. Please explain why you distributed your 12 tokens in that ratio',
  q10: '10. How satisfied are you with the current rewards for extra effort?',
  c11: '11. Explain your current experience with rewards for extra effort',
};
const PILLAR_HELP = {
  Pay: 'base salary and fixed benefits', 'Type of work': 'the projects, tasks and challenge', Culture: 'the people, the atmosphere and how we work together',
  Money: 'a bonus or paid overtime', Time: 'time off in return', Work: 'more interesting or challenging work', Acknowledgement: 'being noticed and thanked',
};

/** Levels to use: the profile's where set, otherwise the defaults. */
export const levelsOr = (levels = {}) => Object.fromEntries(['pos', 'exp', 'ten'].map((k) => [k, levels[k]?.length ? [...levels[k]] : [...DEFAULT_LEVELS[k]]]));

/** The export's header row, as Google Forms writes it for this form. */
export function exportHeaders() {
  return ['Timestamp', T.exp, T.ten, T.pos, ...CORE.map((p) => `${p}:`), T.c5, ...CORE.map((p) => `${T.q6} [${p}]`), T.c7,
    ...EXTRA.map((p) => `${p}:`), T.c9, ...EXTRA.map((p) => `${T.q10} [${p}]`), T.c11];
}

/** The questions as plain text, for reading through before the survey goes out. */
export function formText(levels) {
  const L = levelsOr(levels), opts = (a) => a.map((x) => `   - ${x}`).join('\n');
  return [`# ${FORM_TITLE}: the questions`, '',
    'Anonymous: the form does not collect names or e-mail addresses.', '',
    `${T.exp}\n${opts(L.exp)}`, `${T.ten}\n${opts(L.ten)}`, `${T.pos}\n${opts(L.pos)}`,
    `${T.q4}\n${CORE.map((p) => `   - ${p}: ${PILLAR_HELP[p]}`).join('\n')}`, T.c5,
    `${T.q6} (each of ${CORE.join(', ')})\n${opts([...SAT, NA])}`, T.c7,
    `${T.q8}\n${EXTRA.map((p) => `   - ${p}: ${PILLAR_HELP[p]}`).join('\n')}`, T.c9,
    `${T.q10} (each of ${EXTRA.join(', ')})\n${opts([...SAT, NA])}`, T.c11, ''].join('\n\n');
}

const js = (v) => JSON.stringify(v);

/** A Google Apps Script that creates the form and its response sheet in the runner's own account. */
export function appsScript(levels, company = '') {
  const L = levelsOr(levels), title = company ? `${FORM_TITLE} – ${company}` : FORM_TITLE;
  const tok = (list, max) => `${js(list)}.forEach(function (p) {
    form.addTextItem().setTitle(p + ':').setHelpText(${js(PILLAR_HELP)}[p]).setRequired(true)
      .setValidation(FormApp.createTextValidation().requireNumberBetween(0, ${max}).setHelpText('A whole number from 0 to ${max}').build());
  });`;
  return `/**
 * Creates the "${FORM_TITLE}" staff survey as a Google Form, with a Google Sheet that collects the
 * answers, in YOUR Google account. Made by Detronics Survey Explorer.
 *
 * How to run it:
 *  1. Go to https://script.google.com and click "New project".
 *  2. Delete what is in the editor, paste this whole file, and click Save.
 *  3. Choose createSurveyForm in the function list at the top and click Run.
 *  4. Google asks you to allow the script to manage your forms and spreadsheets: allow it.
 *  5. Open "Execution log": it shows the link to send to staff, the link to edit the form, and the
 *     link to the response sheet.
 *
 * The form does not collect e-mail addresses, so answers are anonymous. Keep it that way.
 */
function createSurveyForm() {
  var SAT = ${js([...SAT, NA])};
  var form = FormApp.create(${js(title)});
  form.setDescription('This survey is anonymous: it does not ask for your name or e-mail address. It takes about 10 minutes. ' +
    'It asks what matters most to you at work and how extra effort should be rewarded.');
  form.setCollectEmail(false);
  form.setProgressBar(true);
  form.addMultipleChoiceItem().setTitle(${js(T.exp)}).setChoiceValues(${js(L.exp)}).setRequired(true);
  form.addMultipleChoiceItem().setTitle(${js(T.ten)}).setChoiceValues(${js(L.ten)}).setRequired(true);
  form.addMultipleChoiceItem().setTitle(${js(T.pos)}).setChoiceValues(${js(L.pos)}).setRequired(true);
  form.addSectionHeaderItem().setTitle(${js(T.q4)});
  ${tok(CORE, 10)}
  form.addParagraphTextItem().setTitle(${js(T.c5)});
  form.addGridItem().setTitle(${js(T.q6)}).setRows(${js(CORE)}).setColumns(SAT).setRequired(true);
  form.addParagraphTextItem().setTitle(${js(T.c7)});
  form.addSectionHeaderItem().setTitle(${js(T.q8)});
  ${tok(EXTRA, 12)}
  form.addParagraphTextItem().setTitle(${js(T.c9)});
  form.addGridItem().setTitle(${js(T.q10)}).setRows(${js(EXTRA)}).setColumns(SAT).setRequired(true);
  form.addParagraphTextItem().setTitle(${js(T.c11)});
  var sheet = SpreadsheetApp.create(${js(title + ' (Responses)')});
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());
  Logger.log('Send this link to staff: ' + form.getPublishedUrl());
  Logger.log('Edit the form: ' + form.getEditUrl());
  Logger.log('Response sheet (download it as .xlsx for the app): ' + sheet.getUrl());
}
`;
}
