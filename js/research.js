// "The research behind the survey": why each question is asked, why it is asked that way, how the
// answers are used, the ways of asking that were compared, and what backs each fairness claim.
// Pure data, plus one function that checks the fairness claims against the answers loaded.
import { CORE, EXTRA, NA } from './survey.js';

/** Topics in reading order. Each has a title and any of: text, points, table {head, rows}, after. */
export const TOPICS = [
  { id: 'aim', title: 'What the survey sets out to understand',
    points: ['What motivates people and makes the company a good place to work.',
      'What makes people willing to contribute beyond their normal responsibilities, and whether those contributions are noticed and appreciated.',
      'Whether a personal thank-you is enough, or whether other recognition and support would mean more.',
      'How to build a healthier, more supportive and rewarding place to work, without encouraging burnout.'],
    after: 'The aim is to support the people who already contribute extra, not to persuade everyone to contribute more. And without leading anyone: no question nudges people towards the answers management would like to hear.' },
  { id: 'boundary', title: 'Understand employees, not investigate private lives',
    text: 'Enough context to see real differences between groups, but not so much personal information that anyone could be identified, or that the company learns things about private lives it has no need to know. That boundary explains the questions asked, and the ones deliberately left out.',
    points: ['Two separate subjects: what makes the company a good place to work and how people experience it (section 2), and how extra effort should be recognised and how current rewards are experienced (section 3).',
      'Broad background only: experience, time at the company and position in broad bands, used only to compare groups. Never a profile of a person.',
      'Not a push for more effort: no question asks people to give more unpaid time or effort. The aim is to make needs and existing contributions visible, so decisions are better informed.'] },
  { id: 'short', title: 'Short, no pressure, and invited rather than investigated',
    points: ['Enough information to understand the underlying issues; short enough that people finish it; and not leading.',
      'Mostly closed questions: quick to answer and easy to analyse. Each number gets one short "explain your answer", because open questions take time to answer and to read.',
      'Feeling investigated: too many personal questions and people wonder what the survey is really for. They answer guardedly, or say what they think is expected instead of what they think.',
      'Question fatigue: too many questions and people stop, or keep going but stop answering carefully and honestly, just to get it done.'],
    after: 'Every question had to earn its place. The form is about the shortest the survey can be while still giving useful results.' },
  { id: 'ways', title: 'Ways of asking that were compared',
    table: { head: ['Approach', 'What it shows', 'Why it was or was not used'], rows: [
      ['Select everything that matters', 'Avoids forcing a choice between real needs', 'Many tick everything; it still cannot tell which matters most (see below)'],
      ['Select a limited number', 'Stops people ticking everything', 'Can hide secondary preferences and minority needs'],
      ['Single top choice', 'The strongest preference', 'Only counts heads: a need some would leave over loses to a mild majority preference (see below)'],
      ['Rank every category', 'A complete order', 'Hides how big the gaps are; nobody\'s first choice can win (see below)'],
      ['Rate each independently', 'Absolute importance of each', 'Useful, but when all score high, priorities stay hidden'],
      ['Paired comparisons', 'Two options at a time', 'Unnecessary unless tied to a specific decision'],
      ['Token allocation (chosen)', 'Relative priority within a fixed total', 'Kept to show trade-offs, knowing it does not measure absolute importance']] },
    after: 'Tokens measure something specific, relative priority under a constraint, while independent ratings measure absolute importance. Tokens were not chosen because they were convenient.' },
  { id: 'ranking', title: 'Why not ranking: the gaps disappear',
    points: ['One need can outweigh the rest. Someone may have one thing that matters: if it is not met, they leave. A ranking still places the others second, third and fourth.',
      'Equal needs still have to be ranked. Someone who finds them all about equally important must put them in an order anyway.',
      'The gap between ranks is invisible. The step from first to second can be far bigger than from second to third; a ranking shows every step as the same size.',
      'Nobody\'s first choice can win. Something ranked second by everyone, and first by nobody, comes out on top and becomes the company\'s focus.'],
    table: { caption: 'Illustration, not survey data: three people, four options', head: ['', 'A', 'B', 'C', 'D'], rows: [
      ['Person 1: rank', '1', '2', '3', '4'], ['Person 2: rank', '4', '2', '1', '3'], ['Person 3: rank', '3', '2', '4', '1'],
      ['Average rank (lower wins)', '2.67', '2.00', '2.67', '2.67'],
      ['Person 1: 12 tokens', '9', '1', '1', '1'], ['Person 2: 12 tokens', '1', '1', '9', '1'], ['Person 3: 12 tokens', '1', '1', '1', '9'],
      ['Total tokens', '11', '3', '11', '11']] },
    after: 'Ranked, B comes out on top, yet it is nobody\'s first choice. With tokens, each person\'s one strong need shows, and B matters little to anyone.' },
  { id: 'onechoice', title: 'Why not one choice, or tick all that apply',
    points: ['One choice only counts heads. One option can be what part of the company would leave over, say 40%. The other 60% pick something that matters to them, but nothing they would leave over. The count cannot tell the two apart, so the most-picked option wins.',
      'The cost: the company focuses on the wrong thing, and starts losing the people whose need lost the vote.',
      'Tick all that apply: many people tick all three, because all three matter. It still does not show which matters most, or by how much.'],
    table: { caption: 'Illustration, not survey data: ten people, three options. 4 people would leave without A (tokens A 8, B 1, C 1); 6 people slightly prefer B, nothing they would leave over (tokens A 3, B 4, C 3).',
      head: ['Asked as', 'A', 'B', 'C', 'What it says'], rows: [
        ['One choice', '4', '6', '0', 'B wins'], ['Tick all', '10', '10', '10', 'A tie'], ['10 tokens', '50', '28', '22', 'A stands out']] },
    after: 'One choice points the company at B, while 4 in 10 people would leave over A. Ticking all three says nothing. Tokens show the need people would leave over.' },
  { id: 'circumstances', title: 'Personal circumstances: considered, then removed',
    text: 'Circumstances shape preferences: someone supporting several people may value pay, flexibility or leave differently. A single broad question on how many people depend on someone financially or practically was drafted, and then removed.',
    points: ['Appropriate to ask: what support, flexibility, benefits or recognition people value.',
      'Not appropriate for this survey: why someone personally needs it, their financial obligations, or what their family looks like. People can say flexibility matters without explaining their family, and that pay matters without explaining their finances.'],
    after: 'The information had research value; that value did not justify collecting it here.' },
  { id: 'leftout', title: 'Questions considered and deliberately left out',
    table: { head: ['Question', 'Why it could have helped', 'Why it was left out'], rows: [
      ['How many dependants do you support?', 'Differences in financial priorities', 'Private financial and family information the company does not need'],
      ['Do you have children?', 'Preferences on flexibility and leave', 'Private, and invites assumptions about what parents or non-parents need'],
      ['What responsibilities do you have outside work?', 'Why flexibility matters', 'Too broad: invites disclosure of family, finances and caregiving'],
      ['What are your career ambitions?', 'Interest in development and promotion', 'Could feel like a career or performance assessment'],
      ['What extra contributions have you made?', 'Shows invisible contributions', 'Turns into a performance declaration; could expose colleagues who do not take part'],
      ['Which client or team do you work with?', 'Differences between teams or clients', 'Small groups are easy to identify; comparing assignments is not the aim'],
      ['Which department are you in?', 'Differences between departments', 'More identifiable, for little gain in a small company'],
      ['What is your exact job title?', 'Responsibilities and seniority', 'Identifies people in a small company; broad levels are enough'],
      ['What is your exact age?', 'Generational differences', 'Personal and not needed; experience and time at the company are more relevant']] },
    after: 'A question can be valuable for research and still be inappropriate for this survey.' },
  { id: 'directions', title: 'Other directions not taken',
    table: { head: ['Idea', 'Why it was considered', 'Why it was not used'], rows: [
      ['Ask whether people would join a particular programme', 'Test interest in possible initiatives', 'Would test willingness to contribute, not what support people need'],
      ['Promise that chosen rewards would be put in place', 'Make choices feel concrete', 'Management might not be able to deliver, and a promised reward would sway answers'],
      ['Ask people to list their own extra contributions', 'Make invisible work visible', 'A personal performance declaration, and a different question from what recognition people value']] },
    after: 'Two subjects, kept apart: someone can be content with pay and the normal work but feel extra contributions go unrecognised, or value development without wanting it used as payment for extra effort. So the form asks about the job (section 2) and about extra effort (section 3) separately.' },
];

/** Question by question: why it is asked, why it is asked this way, and where the answers are used in this app. */
export const QUESTIONS = [
  { q: 'Questions 1–3: professional background',
    why: 'Three different kinds of context: career experience, time with the company, and position. Related but not interchangeable: ten years of experience can come with a recent start here.',
    how: ['One broad band or level each: enough to compare groups.', 'Position in a few broad levels instead of exact job titles, which identify people in a small company.',
      'Exact years, start dates or titles were not used: combined, they could identify someone, without improving the group comparisons.'],
    used: ['Knowledge at stake (R)', 'Whether risk builds up with time at the company (R2)', 'The longest-serving group (L)', 'Group comparisons (B, G)'] },
  { q: 'Question 4: 10 tokens over Pay, Type of work and Culture',
    why: 'To learn relative importance: how each person prioritises the three when they have to choose. Pay is the financial value, Type of work the work itself, Culture the people and atmosphere around it.',
    how: ['"How important is pay?" lets someone call all three very important: it shows that all matter, not which matters most.',
      'Separate scores do not compare: one person gives Pay 10 and the others 0, another gives Pay 5 and the others 10.',
      'A fixed 10 tokens forces a split on the same scale for everyone: more tokens means more relative weight.',
      'Understood limit: fewer tokens means less relative weight, not unimportant.'],
    used: ['The weight in the weighted satisfaction score and in points lost (R6, P)', 'Preference groups (A)', 'The most valued pillar in the risk flags (R)', 'Core Aspects (C)'] },
  { q: 'Question 6: satisfaction with the same three',
    why: 'Importance alone does not show whether people are satisfied with how things are today.',
    how: ['The same pillars as question 4, so it can tell apart: valued and satisfied; valued but dissatisfied; less important, however satisfied.',
      'Not only "what are you dissatisfied with?": the scale captures positive, neutral and negative experience, instead of assuming the survey only looks for problems.',
      'A neutral middle and Not sure / Not applicable: nobody is forced into an opinion.'],
    used: ['The level in the weighted score and in points lost (R6, P)', 'Strengths to keep (K)', 'Current experience (S)', 'Always read next to the tokens from question 4'] },
  { q: 'Question 8: 12 tokens over Money, Time, Work and Acknowledgement',
    why: 'To learn what people value in return for extra effort, without assuming money is the only reward that matters. A thank-you is not compensation, leave or development: someone may value being noticed without expecting a reward for every contribution.',
    how: ['The same approach as question 4: relative preference, not "is each one important?".',
      '12 tokens: an equal start of 3 per reward, with room to spread preferences without ranking all four.'],
    used: ['Points lost on rewards, scaled from 12 to 10 tokens so they compare with the core (P)', 'Extra Effort (E)'] },
  { q: 'Question 10: satisfaction with the rewards today',
    why: 'To learn how people experience the current rewards, alongside what they say they value.',
    how: ['The same rewards as question 8: shows the gaps between preferred rewards and current satisfaction.',
      'The same scale as question 6, so rewards and core aspects read the same way.',
      'Not sure / Not applicable: people can say they cannot judge a reward instead of rating something they have not experienced.'],
    used: ['Points lost on rewards (P)', 'Strengths to keep (K)', 'Current experience (S)'] },
  { q: 'Questions 5, 7, 9 and 11: explain your answer',
    why: 'A number shows what, not why.',
    how: ['Two people can give Pay the same tokens: one for financial security, another for fair pay for their contribution.',
      'Two people heavy on Time: one wants flexible hours, another to recover personal time spent working. One category does not mean one thing.',
      'Dissatisfaction with a reward can mean it is unavailable, hard to reach, applied unevenly, or not relevant.',
      'Open-ended, in people\'s own words, with no suggested reasons.'],
    used: ['Written explanations and their themes (W)', 'The written answers in the report pack (Export)'] },
];

export const DECISIONS = { head: ['Decision', 'Why'], rows: [
  ['No names or e-mail addresses', 'Opinions are not linked to people, so answers are more honest'],
  ['No exact personal measurements', 'Less identifiable, still useful at group level'],
  ['No questions about dependants or family', 'Keeps the survey on the workplace, not private lives'],
  ['No individual performance questions', 'About needs and experience, not evaluating contributions'],
  ['No asking people to justify their needs', 'Preferences without disclosing private circumstances'],
  ['A written explanation after each number', 'Numbers show patterns; explanations show the reasons'],
  ['Both importance and satisfaction', 'What matters, and where experience falls short'],
  ['Several forms of reward', 'Not assuming everyone values the same recognition'],
  ['Broad background bands', 'Group comparisons without employee profiles'],
  ['The same questions every round', 'Results can only be compared over time if the questionnaire does not change']] };

export const NUMBERS = { head: ['Number in this app', 'Built from questions', 'Section'], rows: [
  ['Weighted satisfaction score', '4 + 6', 'R6'], ['Points lost (core aspects)', '4 + 6', 'P'], ['Points lost (rewards)', '8 + 10', 'P'],
  ['Satisfied : dissatisfied counts', '6 + 10', 'K'], ['Preference groups', '4', 'A'], ['Risk flags', '4 + 6', 'R'],
  ['Knowledge at stake', '1 + 2 + 3', 'R'], ['Trend with time at the company', '2 + score', 'R2'],
  ['The longest-serving group', '2', 'L'], ['Themes in the written answers', '5, 7, 9 and 11', 'W']] };

/**
 * What backs each fairness claim: what the form does, and what it does not. With answers loaded, the
 * checkable cells carry the counts from those answers, so each claim can be checked for this company.
 */
export function fairness(resp = []) {
  const n = resp.length, all = resp.flatMap((r) => [...CORE.map((p) => r.csat[p]), ...EXTRA.map((p) => r.esat[p])]);
  const neither = all.filter((x) => x === 'Neither satisfied nor dissatisfied').length, unsure = all.filter((x) => x === NA).length;
  const badCore = resp.filter((r) => !r.coreValid).length, badExtra = resp.filter((r) => !r.extraValid).length;
  const wrote = ['c5', 'c7', 'c9', 'c11'].map((k) => resp.filter((r) => r.cm[k] && r.cm[k].trim()).length);
  return { head: ['Claim', 'What the form does', 'What it does not do'], rows: [
    ['No question suggests an answer', 'Every question asks for the person\'s own view ("what matters most to you", "how satisfied are you"); no question describes the company as good or bad; satisfied and dissatisfied answers are both offered.', 'The answer columns are in the same order for everyone; they are not shuffled.'],
    ['Everyone rates the same thing', 'Each pillar and reward is described on the form, next to the questions that use it.', 'The form cannot confirm that people read the descriptions.'],
    ['Tokens force a real choice', 'A fixed total of 10 and 12, chosen after comparing six other ways of asking (above).',
      `The form checks each number but not the total.${n ? ` In these answers ${badCore} core and ${badExtra} reward splits do not add up; they are left out of the token charts.` : ''}`],
    ['Nobody is pushed into an opinion', `A neutral middle and Not sure / Not applicable on every row.${n ? ` In these answers: Neither ${neither} times, Not sure ${unsure} times.` : ''}`, '—'],
    ['Answers compare across pillars', 'The same six answer columns in questions 6 and 10, and the rewards in the same order in questions 8 and 10.', '—'],
    ['Every number has a reason', `An open "explain your answer" after every number.${n ? ` ${wrote.join(', ')} of ${n} people wrote one (questions 5, 7, 9, 11).` : ''}`, 'Not compulsory: anyone can skip it.'],
    ['Nobody is identified', 'No name or e-mail collected; background only in broad bands; the app never shows experience, time here and position together next to one person.', 'Google Forms records a timestamp automatically; the app never shows it.']] };
}
