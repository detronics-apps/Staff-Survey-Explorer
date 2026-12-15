// The "report for AI" pack: one Markdown file holding the prompt, the results as group totals and
// the written answers with no IDs and no background, shuffled per question so one person's answers
// cannot be joined up. Pure: data in, text out.
import { CORE, EXTRA, SAT, NA, VARS, MISSING, WARN_N, PILLARS, SAT_BANDS, RISK, KNOW_BANDS,
  pillarStats, keepTier, TIERS, satScore, riskOf, knowledge, bandOf, isSat, isDis, mean, mulberry32 } from './survey.js';
import { impact, overlaps, valueText, deltaText, measureOf } from './actions.js';

const QUESTIONS = {
  c5: 'Q5 – Why did you split your 10 Core Aspects tokens that way?',
  c7: 'Q7 – Your current experience of the core aspects (pay, type of work, culture)',
  c9: 'Q9 – Why did you split your 12 extra-effort reward tokens that way?',
  c11: 'Q11 – Your current experience of the rewards for extra effort',
};

const pct = (k, n) => (n ? `${Math.round((k / n) * 100)}%` : '–');
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–');
const row = (cells) => `| ${cells.join(' | ')} |`;
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');

/** Comment text as one safe Markdown line: no line breaks, no table pipes, no headings. */
export function cleanComment(t) {
  return String(t).replace(/\s+/g, ' ').replace(/\|/g, '/').replace(/^[#>*\-\s]+/, '').trim();
}

export function shuffle(list, seed) {
  const a = [...list], rnd = mulberry32(seed);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const PROMPT = `You are helping a company write an internal report on its staff survey "Core Aspects and Extra Effort" (what people value at work and how extra effort should be rewarded). The company is described under "About the company" in the data. Read the data that follows these instructions, then write the report.

Rules you must follow:
1. Anonymity comes first. Never name or hint at a person. In the written answers, remove or generalise names of people, clients, projects, places, dates, amounts and any unusual personal detail. Do not quote anyone word for word if the wording could identify them: paraphrase instead, and only quote a short, generic phrase. Never combine details (role, experience, time at the company, a life event) in a way that could point to one person, and do not try to work out who wrote what.
2. Use only the numbers in this file. Do not invent, estimate or round them into new claims. Every percentage you give must say how many people it is based on (n).
3. Groups of fewer than 3 people are not shown and must not be discussed. Treat groups of 3–4 as anecdotes, not trends.
4. Do not claim causes. The survey shows what people answered, not why. Write "goes together with", never "because of", unless a written answer gives the reason, and then say it is that person's view.
5. Help the company decide; do not decide for it. Offer options and questions to ask staff, with what each would take, rather than verdicts or a single recommendation.
6. "Flags" are early-warning signals from survey answers at one moment. Nobody said they are leaving. Talk about them only as counts.
7. Plain English, short sentences, no statistics jargon. Explain any measure the first time you use it.
8. Actions the company took are listed under "Action plan". Say what moved *after* each action, never that the action caused it: other things change between surveys too. A change often takes 2 to 3 surveys to show, so do not call an action a failure, or a success, on one survey. Where two actions aimed at the same measure at the same time, say the change cannot be put down to either.

Write the report with these sections:
1. Summary – five bullet points a busy manager can read in one minute.
2. What is working – the strengths to keep, and who they matter most to.
3. Where people are less satisfied – the pillars rated Mixed or Problem, with the counts.
4. Retention signals – how many people carry each flag and how much experience is at stake, as totals only.
5. What people wrote – the main themes in the written answers, how many answers mention each, paraphrased, with positives and negatives kept apart.
6. Differences between groups – only where every group has at least 3 people; say clearly when groups are too small to compare.
7. Options and questions to ask staff – what the company could explore, and what it would need to find out first.
8. Action plan – if the data lists actions: what was done since earlier surveys and what moved after each, with how many surveys have passed. Leave this section out if there are no actions.
9. Limits of this data – sample size, who did not answer, and anything else that should make readers careful.`;

const SLIDES = `Make a presentation, not a written report: give a slide-by-slide outline the reader can paste into a presentation tool (or build the file directly if you can make slides). For each slide give a short title that states the message, three to five short bullet points, the chart or table to show (from the numbers in this file only) and one or two lines of speaker notes. Use these slides:
1. Title – the survey name, the company, the round and how many people answered.
2. The headlines – four or five points a manager can take away.
3. What is working – the strengths to keep, with a simple bar chart of satisfied vs dissatisfied per pillar.
4. Where people are less satisfied – the Mixed and Problem pillars, with the counts.
5. What people value most – the average tokens per pillar.
6. Retention signals – the counts per flag and the experience at stake, totals only.
7. What people wrote – the main themes, paraphrased, positives and negatives apart.
8. Differences between groups – only where every group has at least 3 people.
9. Options and questions to ask staff.
10. Action plan – what was done and what moved after it (only if the data lists actions).
11. Limits of this data.`;

/** The prompt for a written report or for a presentation outline (same rules, different output). */
export function promptFor(format = 'report') {
  if (format !== 'slides') return PROMPT;
  const i = PROMPT.indexOf('Write the report with these sections:');
  return PROMPT.slice(0, i) + SLIDES + '\n\nKeep slides light: big numbers, few words, every percentage with its n.';
}

/** The company's own description, from its profile. The name is left out unless given. */
function aboutCompany(c, headcount) {
  const lines = [
    c.name ? `- Name: ${c.name}` : '',
    c.kind ? `- Kind of work: ${c.kind}` : '',
    headcount ? `- Staff: about ${headcount}` : '',
    c.years ? `- Years in existence: ${c.years}` : '',
    ...['pos', 'exp', 'ten'].map((v) => (c.levels?.[v]?.length ? `- ${{ pos: 'Role levels', exp: 'Experience bands', ten: 'Time-at-company bands' }[v]}, lowest first: ${c.levels[v].join(' → ')}` : '')),
  ].filter(Boolean);
  return lines.length ? ['## About the company', '', ...lines, ''] : [];
}

/** Build the report pack. `seed` only sets the shuffle order of the written answers. */
/** The action plan as Markdown: each action, its baseline and every survey since, compared with the baseline. */
export function actionPlan(actions = [], series = []) {
  if (!actions.length) return [];
  const label = (d) => series.find((r) => r.date === d)?.label || d;
  const out = ['## Action plan and what moved after it', '',
    'What the company decided to change after earlier surveys. Each action is compared with the survey it was agreed after (the baseline); every later survey is compared with that same baseline. "pts" are percentage points. These show what moved after an action, not what caused it.', ''];
  for (const a of actions) {
    const r = impact(a, series), others = overlaps(a, actions, series);
    out.push(`### ${a.title.replace(/[\r\n#|]+/g, ' ')}`, '',
      `- Status: ${a.status}${a.from ? ` (put in place on ${a.from})` : ''}${a.after ? `; agreed after the survey of ${a.after}` : ''}.`,
      `- Aims to move: ${measureOf(a.measure).label}.`,
      ...(a.detail ? [`- Details: ${a.detail.replace(/\s+/g, ' ')}`] : []),
      ...(others.length ? [`- Also aimed at this measure in the same time: ${others.map((o) => o.title).join(', ')}.`] : []), '');
    if (r.base) out.push(table(['Survey', r.ms.label, 'Change since baseline'], [
      [`${label(r.base.date)} (baseline)`, `${valueText(r.ms, r.base.v)} (n=${r.base.n})`, '–'],
      ...r.after.map((x) => [`${label(x.date)} (${x.i} after)`, `${valueText(r.ms, x.v)} (n=${x.n})`,
        `${deltaText(r.ms, x.d)}${x.better === null ? '' : x.better ? ' (better)' : ' (worse)'}${Number.isFinite(x.p) ? (x.p < 0.05 ? ', unlikely to be chance' : ', could be chance') : ''}`])]), '');
    out.push(r.note, '');
  }
  return out;
}

export function buildReport({ resp, headcount = 0, round = '', rounds = 1, date = new Date(), version = '', company = {}, format = 'report', actions = [], series = [] }, seed = 1) {
  const n = resp.length, st = pillarStats(resp);
  st.forEach((x) => { x.tier = keepTier(x.sat, x.dis, x.nAns); });
  const out = [];
  out.push('# Survey report pack: Core Aspects and Extra Effort', '',
    `Made with Detronics Survey Explorer${version ? ` v${version}` : ''} on ${date.toISOString().slice(0, 10)}. Paste this whole file into an AI assistant and ask it to ${format === 'slides' ? 'make the presentation' : 'write the report'}.`, '',
    '> Before you share this file: read the written answers at the end and delete anything that could identify a person. Use an AI service your company allows for staff data.', '',
    '## Instructions for the AI', '', promptFor(format), '', '---', '', 'DATA STARTS HERE', '', ...aboutCompany(company, headcount));

  out.push('## About the survey', '',
    `- Responses: **${n}**${headcount ? ` out of about ${headcount} staff (${pct(n, headcount)} answered)` : ''}.${round ? ` Round: ${round}.` : ''}${rounds > 1 ? ` (${rounds} rounds were loaded; this pack covers the round shown.)` : ''}`,
    '- Core Aspects (Q4): each person split 10 tokens over Pay (salary, bonuses, benefits), Type of work (interest, challenge, projects) and Culture (people, relationships, management, atmosphere) by how much each matters to them.',
    '- Extra Effort (Q8): each person split 12 tokens over how the company should reward extra effort: Money (bonuses, pay increases), Time (leave, flexible hours, time off in lieu), Work (more interesting work, development, progression) and Acknowledgement (thanks, being noticed).',
    '- Q6 and Q10 asked how satisfied people are today with each pillar: Very dissatisfied, Somewhat dissatisfied, Neither, Mostly satisfied, Very satisfied, or Not sure / Not applicable.',
    '- No names, IDs or timestamps are in this file.', '');

  out.push('## Who answered (group totals)', '');
  for (const v of ['pos', 'exp', 'ten']) {
    const cats = [...VARS[v].cats, MISSING];
    out.push(`- ${VARS[v].label}: ${cats.map((c) => [c, resp.filter((r) => r.bg[v] === c).length]).filter((x) => x[1]).map(([c, k]) => `${c} ${k}`).join(' · ')}`);
  }
  out.push('');

  out.push('## Results per pillar', '',
    'Rating: neutral answers are left out; **Strength** = at least 4 satisfied for every dissatisfied person and fewer than 25% of everyone dissatisfied; **Mixed** = 2 to 4 satisfied per dissatisfied; **Problem** = fewer than 2 to 1, or 25% or more dissatisfied. The cut-offs are a judgement call, not a statistical standard.', '',
    table(['Question', 'Pillar', 'Average tokens', 'Gave it the most tokens', 'Satisfied', 'Neutral', 'Dissatisfied', 'Not sure', 'Rating'],
      st.map((s) => [s.qlab, s.p, `${f1(s.mean)} of ${s.total} (n=${s.n})`, `${s.top} of ${s.n}`, `${s.sat} (${pct(s.sat, s.nAns)})`,
        String(s.nAns - s.sat - s.dis), `${s.dis} (${pct(s.dis, s.nAns)})`, String(s.na), s.tier >= 0 ? TIERS[s.tier].k : 'no answers'])), '');

  const sc = resp.map(satScore).filter(Boolean).map((s) => s.v);
  out.push('## Weighted satisfaction score', '',
    'For each person: the tokens they gave each core pillar × their satisfaction with it (Very dissatisfied 1 … Very satisfied 5), added up. 10 = very dissatisfied with everything, 50 = very satisfied with everything, 30 = neutral. The bands describe the score, not behaviour.', '',
    `Average **${f1(mean(sc))}** across ${sc.length} people.`, '',
    table(['Band', 'Score', 'People'], SAT_BANDS.map((b) => [b.k, b.range, `${sc.filter((v) => bandOf(v) === b).length} (${pct(sc.filter((v) => bandOf(v) === b).length, sc.length)})`])), '');

  const risk = resp.map(riskOf);
  out.push('## Retention signals (totals only)', '',
    'A person is flagged when a core pillar they value is one they are dissatisfied with. **High** = dissatisfied with both of their two most valued pillars, or all three. **Elevated** = dissatisfied with their most valued pillar, or with two pillars. **Watch** = not High or Elevated, but a weighted satisfaction score of 35 or lower. These are signals, not predictions.', '',
    table(['Flag', 'People'], RISK.map((R, t) => [R.k, `${risk.filter((x) => x.tier === t).length} of ${n}`])), '',
    '"Knowledge at stake" is an estimate from experience, time at the company and position (each up to 40 points), shown only as a band.', '',
    table(['Knowledge at stake', 'People', 'High or Elevated'], [...KNOW_BANDS].reverse().map((b) => {
      const L = resp.filter((r) => knowledge(r).band === b[1]);
      return [b[1], String(L.length), L.length < WARN_N ? 'fewer than 3 people, not shown' : String(L.filter((r) => riskOf(r).tier <= 1).length)];
    })), '');

  out.push('## Satisfaction by group (groups of at least 3)', '',
    'Share of core-aspect satisfaction answers that are Mostly or Very satisfied, and the share that are dissatisfied. Each person gives up to 3 answers.', '');
  for (const v of ['pos', 'exp', 'ten']) {
    out.push(`**${VARS[v].label}**`, '');
    out.push(table(['Group', 'People', 'Satisfied answers', 'Dissatisfied answers', 'Average weighted satisfaction'], VARS[v].cats.map((c) => {
      const L = resp.filter((r) => r.bg[v] === c);
      if (L.length < WARN_N) return [c, String(L.length), 'fewer than 3 people, not shown', '', ''];
      const a = L.flatMap((r) => CORE.map((p) => r.csat[p])).filter((x) => SAT.includes(x));
      const s = L.map(satScore).filter(Boolean).map((x) => x.v);
      return [c, String(L.length), pct(a.filter(isSat).length, a.length), pct(a.filter(isDis).length, a.length), f1(mean(s))];
    })), '');
  }

  out.push(...actionPlan(actions, series));

  out.push('## Written answers (anonymise before use)', '',
    'Shuffled within each question, with no IDs and no background, so answers to different questions cannot be joined into one person. Remove names and identifying details before quoting anything.', '');
  Object.entries(QUESTIONS).forEach(([k, q], i) => {
    const list = shuffle(resp.map((r) => r.cm[k]).filter((t) => t && t.trim()).map(cleanComment), seed + i * 7919);
    out.push(`### ${q}`, '', ...(list.length ? list.map((t) => `- ${t}`) : ['- (no answers)']), '');
  });
  out.push(`(${NA} answers are counted under "Not sure" and left out of the satisfied/dissatisfied shares.)`, '');
  return out.join('\n');
}
