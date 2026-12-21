// The "report for AI" pack: one Markdown file holding the prompt, the results as group totals and
// the written answers with no IDs and no background, shuffled per question so one person's answers
// cannot be joined up. Pure: data in, text out.
import { CORE, EXTRA, SAT, NA, VARS, MISSING, WARN_N, PILLARS, SAT_BANDS, RISK, KNOW_BANDS,
  pillarStats, keepTier, TIERS, satScore, riskOf, knowledge, bandOf, isSat, isDis, mean, mulberry32, lostStats, longestServing } from './survey.js';
import { impact, overlaps, valueText, deltaText, measureOf } from './actions.js';

const QUESTIONS = {
  c5: 'Q5 – Why did you split your 10 Core Aspects tokens that way?',
  c7: 'Q7 – Your current experience of the core aspects (pay, type of work, culture)',
  c9: 'Q9 – Why did you split your 12 extra-effort reward tokens that way?',
  c11: 'Q11 – Your current experience of the rewards for extra effort',
};

const pct = (k, n) => (n ? `${Math.round((k / n) * 100)}%` : '–');
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–');
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '–');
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
3. Where people are less satisfied – the pillars rated Mixed or Problem, with the counts, and where the most score points are lost (the room to improve).
4. Retention signals – how many people carry each flag and how much experience is at stake, as totals only.
5. What people wrote – the main themes in the written answers, how many answers mention each, paraphrased, with positives and negatives kept apart.
6. Differences between groups – only where every group has at least 3 people; say clearly when groups are too small to compare.
7. Options and questions to ask staff – what the company could explore, and what it would need to find out first.
8. Action plan – if the data lists actions: what was done since earlier surveys and what moved after each, with how many surveys have passed. Leave this section out if there are no actions.
9. Limits of this data – sample size, who did not answer, and anything else that should make readers careful.`;

// Rules every pack adds, whatever it makes.
const MORE_RULES = `
9. The questionnaire stays exactly the same from one survey to the next, so results can be compared over time. Never suggest changing, adding or removing questions or answer options.
10. Explain how each measure is calculated, in a sentence, before its results. Use the numbers with the decimals given here.
11. Write only the content: no speaker notes, and no notes about how you handled the data or what you left out.`;

const SLIDES = `Make a presentation, not a written report: give a slide-by-slide outline the reader can paste into a presentation tool (or build the file directly if you can make slides). For each slide give a short title that states the message, three to five short bullet points, and the chart or table to show (from the numbers in this file only). Use these slides:
1. Title – the survey name, the company, the round and how many people answered.
2. The headlines – four or five points a manager can take away.
3. What is working – the strengths to keep, with a simple bar chart of satisfied vs dissatisfied per pillar.
4. Where people are less satisfied – the Mixed and Problem pillars, with the counts.
4b. Where the score is lost – points lost per person per pillar, most first, with kept : lost.
5. What people value most – the average tokens per pillar.
6. Retention signals – the counts per flag and the experience at stake, totals only.
7. What people wrote – the main themes, paraphrased, positives and negatives apart.
8. Differences between groups – only where every group has at least 3 people.
9. Options and questions to ask staff.
10. Action plan – what was done and what moved after it (only if the data lists actions).
11. Limits of this data.`;

const LONGEST = `This pack is about one group only: the people who have been with the company the longest (the group is named in the data). They get a closer look for three reasons: they hold the most knowledge the company would lose if they left; how they are treated shows newer staff what their own future here looks like, if nothing changes; and their feedback deserves extra weight. Compare them with everyone else only where the data gives both. The group is small, so the anonymity rules matter even more: never describe one person, and never mention position or experience together with anything a person wrote.

Write it with these sections:
1. Why this group – two or three sentences on the reasons above, and how many people it covers.
2. How they weigh pay, work and culture, and the rewards for extra effort – against everyone else.
3. Where their satisfaction score is lost – points lost per person per pillar, against everyone else, most first.
4. Retention signals – the counts per flag, totals only.
5. What they wrote – the themes in their written answers, paraphrased, how many mention each, positives and negatives apart.
6. What it would take to keep them – options and questions to ask this group, without deciding for the company.
7. Limits – the group's size and what that means for every number above.`;

const REVIEW = `Do not write a report. Review one instead: the reader will paste their report or presentation after this file. Test it slide by slide (or section by section) against the data in this file:
1. Is every number in it here, with the same value and its n? List any that are not.
2. Does it claim a cause, a prediction, or a pattern in a group of fewer than 3 people? Quote the words and give a safer wording.
3. Could anything point to a person? Name the passage, not the person.
4. Is a measure used before it is explained?
5. Is anything important in the data left out?
Then give your own reading of the data in a separate section headed "My reading", clearly as your view, and keep it apart from the checks.`;

/** The prompt: a written report, a presentation outline, the longest-serving group, or a review of a draft. Same rules. */
export function promptFor(format = 'report', audience = 'all') {
  const i = PROMPT.indexOf('Write the report with these sections:'), rules = PROMPT.slice(0, i).trimEnd() + MORE_RULES + '\n\n';
  if (format === 'review') return rules + REVIEW;
  if (audience === 'longest') return rules + LONGEST + (format === 'slides' ? '\n\nMake it a presentation: one slide per section, a title that states the message, three to five short bullet points and the chart or table to show. Big numbers, few words, every percentage with its n.' : '');
  if (format === 'slides') return rules + SLIDES + '\n\nKeep slides light: big numbers, few words, every percentage with its n.';
  return rules + PROMPT.slice(i);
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

/** Points lost per pillar as a Markdown table; with `rest`, set against everyone else. */
function lostTable(list, rest) {
  const a = lostStats(list), b = rest && lostStats(rest), per = (x) => `${f2(x.lostPer)} (n=${x.n})`;
  return table(['Question', 'Pillar', 'Points lost per person', ...(b ? ['Everyone else'] : []), 'Kept : lost'],
    a.map((x, i) => [x.qlab, x.p, per(x), ...(b ? [per(b[i])] : []), x.lost ? `${f2(x.ratio)} : 1` : 'nothing lost']).sort((x, y) => parseFloat(y[2]) - parseFloat(x[2])));
}
const LOST_HOW = 'For each person and pillar: points kept = tokens × satisfaction level (Very dissatisfied 1 … Very satisfied 5); points lost = tokens × (5 − level), so Very satisfied loses nothing, Mostly 1, Neither 2, Somewhat dissatisfied 3 and Very dissatisfied 4 per token. A person\'s core points lost add up to 50 − their weighted satisfaction score. Points lost show where the room to improve is, weighted by what people value; they are not a count of unhappy people. Per person = the total divided by the people who rated that pillar; reward tokens are scaled from 12 to 10 so every pillar is on the same scale. "Not sure" answers and token splits that do not add up are left out. Kept : lost says how well each token is delivered, whatever the pillar weighs.';

export function buildReport({ resp: everyone, headcount = 0, round = '', rounds = 1, date = new Date(), version = '', company = {}, format = 'report', audience = 'all', actions = [], series = [] }, seed = 1) {
  const g = audience === 'longest' ? longestServing(everyone) : null, resp = g ? g.list : everyone;
  const n = resp.length, st = pillarStats(resp);
  st.forEach((x) => { x.tier = keepTier(x.sat, x.dis, x.nAns); });
  const out = [];
  out.push('# Survey report pack: Core Aspects and Extra Effort', '',
    `Made with Detronics Survey Explorer${version ? ` v${version}` : ''} on ${date.toISOString().slice(0, 10)}. Paste this whole file into an AI assistant and ask it to ${{ slides: 'make the presentation', review: 'review your report or presentation (paste it after this file)' }[format] || 'write the report'}.`, '',
    '> Before you share this file: read the written answers at the end and delete anything that could identify a person. Use an AI service your company allows for staff data.', '',
    '## Instructions for the AI', '', promptFor(format, audience), '', '---', '', 'DATA STARTS HERE', '', ...aboutCompany(company, headcount));

  out.push('## About the survey', '',
    `- Responses: **${everyone.length}**${headcount ? ` out of about ${headcount} staff (${pct(everyone.length, headcount)} answered)` : ''}.${round ? ` Round: ${round}.` : ''}${rounds > 1 ? ` (${rounds} rounds were loaded; this pack covers the round shown.)` : ''}`,
    '- Core Aspects (Q4): each person split 10 tokens over Pay (salary, bonuses, benefits), Type of work (interest, challenge, projects) and Culture (people, relationships, management, atmosphere) by how much each matters to them.',
    '- Extra Effort (Q8): each person split 12 tokens over how the company should reward extra effort: Money (bonuses, pay increases), Time (leave, flexible hours, time off in lieu), Work (more interesting work, development, progression) and Acknowledgement (thanks, being noticed).',
    '- Q6 and Q10 asked how satisfied people are today with each pillar: Very dissatisfied, Somewhat dissatisfied, Neither, Mostly satisfied, Very satisfied, or Not sure / Not applicable.',
    '- No names, IDs or timestamps are in this file.', '');

  if (g) {
    out.push('## The group this pack is about', '',
      `- The people who have been with the company the longest: time at the company ${g.cats.join(' or ')}. **${n}** of the ${everyone.length} who answered${g.cats.length > 1 ? ' (the longest band alone had fewer than 3 people, so the next band is included)' : ''}.`,
      '- Everything below is about this group only, unless a column says "Everyone else". Their background is not broken down further, to keep a small group anonymous.', '');
    if (n < WARN_N) out.push('Fewer than 3 people: too few to report on.', '');
  } else {
    out.push('## Who answered (group totals)', '');
    for (const v of ['pos', 'exp', 'ten']) {
      const cats = [...VARS[v].cats, MISSING];
      out.push(`- ${VARS[v].label}: ${cats.map((c) => [c, resp.filter((r) => r.bg[v] === c).length]).filter((x) => x[1]).map(([c, k]) => `${c} ${k}`).join(' · ')}`);
    }
    out.push('');
  }

  out.push('## Results per pillar', '',
    'Rating: neutral answers are left out; **Strength** = at least 4 satisfied for every dissatisfied person and fewer than 25% of everyone dissatisfied; **Mixed** = 2 to 4 satisfied per dissatisfied; **Problem** = fewer than 2 to 1, or 25% or more dissatisfied. The cut-offs are a judgement call, not a statistical standard.', '',
    table(['Question', 'Pillar', 'Average tokens', 'Gave it the most tokens', 'Satisfied', 'Neutral', 'Dissatisfied', 'Not sure', 'Rating'],
      st.map((s) => [s.qlab, s.p, `${f1(s.mean)} of ${s.total} (n=${s.n})`, `${s.top} of ${s.n}`, `${s.sat} (${pct(s.sat, s.nAns)})`,
        String(s.nAns - s.sat - s.dis), `${s.dis} (${pct(s.dis, s.nAns)})`, String(s.na), s.tier >= 0 ? TIERS[s.tier].k : 'no answers'])), '');

  if (g) out.push('**Average tokens, this group against everyone else**', '', table(['Pillar', 'This group', 'Everyone else'],
    st.map((s, i) => { const o = pillarStats(g.rest)[i]; return [s.p, `${f2(s.mean)} of ${s.total} (n=${s.n})`, `${f2(o.mean)} of ${o.total} (n=${o.n})`]; })), '');

  const sc = resp.map(satScore).filter(Boolean).map((s) => s.v);
  out.push('## Weighted satisfaction score', '',
    'For each person: the tokens they gave each core pillar × their satisfaction with it (Very dissatisfied 1 … Very satisfied 5), added up. 10 = very dissatisfied with everything, 50 = very satisfied with everything, 30 = neutral. The bands describe the score, not behaviour.', '',
    `Average **${f2(mean(sc))}** across ${sc.length} people.${g ? ` Everyone else: ${f2(mean(g.rest.map(satScore).filter(Boolean).map((s) => s.v)))}.` : ''}`, '',
    table(['Band', 'Score', 'People'], SAT_BANDS.map((b) => [b.k, b.range, `${sc.filter((v) => bandOf(v) === b).length} (${pct(sc.filter((v) => bandOf(v) === b).length, sc.length)})`])), '');

  out.push('## Points lost: the room to improve', '', LOST_HOW, '', lostTable(resp, g?.rest), '');

  const risk = resp.map(riskOf);
  out.push('## Retention signals (totals only)', '',
    'A person is flagged when a core pillar they value is one they are dissatisfied with. **High** = dissatisfied with both of their two most valued pillars, or all three. **Elevated** = dissatisfied with their most valued pillar, or with two pillars. **Watch** = not High or Elevated, but a weighted satisfaction score of 35 or lower. These are signals, not predictions.', '',
    table(['Flag', 'People'], RISK.map((R, t) => [R.k, `${risk.filter((x) => x.tier === t).length} of ${n}`])), '',
    '"Knowledge at stake" is an estimate from experience, time at the company and position (each up to 40 points), shown only as a band.', '',
    table(['Knowledge at stake', 'People', 'High or Elevated'], [...KNOW_BANDS].reverse().map((b) => {
      const L = resp.filter((r) => knowledge(r).band === b[1]);
      return [b[1], String(L.length), L.length < WARN_N ? 'fewer than 3 people, not shown' : String(L.filter((r) => riskOf(r).tier <= 1).length)];
    })), '');

  if (!g) out.push('## Satisfaction by group (groups of at least 3)', '',
    'Share of core-aspect satisfaction answers that are Mostly or Very satisfied, and the share that are dissatisfied. Each person gives up to 3 answers.', '');
  for (const v of g ? [] : ['pos', 'exp', 'ten']) {
    out.push(`**${VARS[v].label}**`, '');
    out.push(table(['Group', 'People', 'Satisfied answers', 'Dissatisfied answers', 'Average weighted satisfaction'], VARS[v].cats.map((c) => {
      const L = resp.filter((r) => r.bg[v] === c);
      if (L.length < WARN_N) return [c, String(L.length), 'fewer than 3 people, not shown', '', ''];
      const a = L.flatMap((r) => CORE.map((p) => r.csat[p])).filter((x) => SAT.includes(x));
      const s = L.map(satScore).filter(Boolean).map((x) => x.v);
      return [c, String(L.length), pct(a.filter(isSat).length, a.length), pct(a.filter(isDis).length, a.length), f2(mean(s))];
    })), '');
  }

  if (!g) out.push(...actionPlan(actions, series));

  out.push('## Written answers (anonymise before use)', '',
    'Shuffled within each question, with no IDs and no background, so answers to different questions cannot be joined into one person. Remove names and identifying details before quoting anything.', '');
  Object.entries(QUESTIONS).forEach(([k, q], i) => {
    const list = shuffle(resp.map((r) => r.cm[k]).filter((t) => t && t.trim()).map(cleanComment), seed + i * 7919);
    out.push(`### ${q}`, '', ...(list.length ? list.map((t) => `- ${t}`) : ['- (no answers)']), '');
  });
  out.push(`(${NA} answers are counted under "Not sure" and left out of the satisfied/dissatisfied shares.)`, '');
  return out.join('\n');
}
