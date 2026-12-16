// The "How to use" guide: how-tos, FAQs and features worth knowing, plus a search that
// understands the reader's own words. Pure data and one pure function.

// What people type -> the words the app uses.
export const ALIASES = {
  leave: 'risk retention flag', leaving: 'risk retention flag', quit: 'risk retention flag', resign: 'risk retention flag',
  'who might leave': 'risk retention flag', unhappy: 'dissatisfied risk score', happy: 'satisfied strength score',
  setup: 'setup form google', form: 'form google script', questionnaire: 'form google script', slides: 'presentation slides', powerpoint: 'presentation slides', deck: 'presentation slides', company: 'company profile levels', roles: 'company profile levels',
  ai: 'report prompt export', chatgpt: 'report prompt export', claude: 'report prompt export', copilot: 'report prompt export',
  export: 'report download', download: 'report export', share: 'report export privacy',
  juniors: 'position experience group filter', seniors: 'position experience group filter', junior: 'position experience group filter',
  senior: 'position experience group filter', filter: 'group chips colour', upload: 'load export file', open: 'load export file',
  excel: 'load export file xlsx', spreadsheet: 'load export file xlsx', '30': 'neutral score', score: 'weighted satisfaction',
  anonymous: 'privacy ids anonymise', names: 'privacy ids anonymise', private: 'privacy', privacy: 'privacy ids',
  drive: 'google drive project link', 'google drive': 'google drive project link', project: 'project save open company', projects: 'project save open company', save: 'project save', load: 'project open upload', clients: 'project several companies', companies: 'project several companies', consultant: 'project several companies', menu: 'menu pages',
  action: 'action plan measure baseline', plan: 'action plan', actions: 'action plan', impact: 'action plan after baseline', delta: 'action plan change baseline', effect: 'action plan after baseline', 'did it work': 'action plan after baseline', improve: 'action plan',
  compare: 'rounds over time trend', 'over time': 'rounds trend', previous: 'rounds trend', simple: 'level', expert: 'level', advanced: 'level',
  comments: 'written explanations themes', wrote: 'written explanations themes', quotes: 'written explanations anonymise',
};

export const HOWTOS = [
  { q: 'Set up the survey for your company, start to finish', tags: 'setup start begin form google sheet company profile steps', a: 'The menu runs in that order. Setup walks through it: (1) fill in Settings with your staff count, years in business and your own role levels and bands; (2) download the Google Form script and run it at script.google.com to create the form and its response sheet in your Google account; (3) send the form link to all staff for about two weeks; (4) download the response sheet as .xlsx; (5) load it here; (6) read K, R and F; (7) export the pack in X and let AI write the report or make the presentation.' },
  { q: 'Find your way: the menu', tags: 'menu pages setup settings analyze results export', a: 'The menu under the detail levels runs in the order of the work: Setup (the steps and the form downloads), Analyze (Upload the survey export), Results (what is working, risk, findings and the action plan) and Export (the report pack for AI). After the line: Settings (your company’s facts and the Google Drive link) and How to (this guide). Uploading a file opens Results by itself.' },
  { q: 'Keep the company’s data in Google Drive for the next survey', tags: 'google drive project link save sync next time', a: 'In Chrome or Edge, install Google Drive for Desktop, make a folder for the projects and set it Available offline. Then Settings → Google Drive → Create a project file in Drive, and save it in that folder. From then on the company’s settings and action plan are saved to that file automatically. Next time, on any computer, press Open a project file from Drive. The page never connects to Google; Drive for Desktop syncs the file. Survey answers are never in the file.' },
  { q: 'Run the survey for several companies', tags: 'project several companies clients consultant save open switch', a: 'Keep one project file per company. Save project (top right) saves the current company’s settings and action plan; Open project loads another one, after asking. With Google Drive, link each company to its own file and switch with Open another company’s file. Load each company’s survey exports after opening its project.' },
  { q: 'Get the Google Form and the response sheet', tags: 'form google download script sheet template questions', a: 'In Setup press Download Google Form script. At script.google.com choose New project, paste it, Save, then Run createSurveyForm and allow it. The Execution log gives the link for staff, the editor link and the Google Sheet that collects answers. The form uses the role levels and bands in your company profile, so set those first. Download the questions to read them through, or the blank response sheet to collect answers another way.' },
  { q: 'Fill in the company details', tags: 'company profile levels roles bands headcount staff', a: 'Open Settings. Staff count tells the app how many people could have answered. Role levels and experience and time-at-company bands go lowest first: use ↑ and ↓ to reorder, Add level and Remove to change them. After loading an export the app shows any answer that is not in your list. Everything is saved on this device only.' },
  { q: 'Let AI make the presentation', tags: 'presentation slides powerpoint deck ai', a: 'In Export choose Presentation, download the pack, read the written answers and remove anything that could identify someone, then paste it into an AI assistant your company allows for staff data. Ask it to make a PowerPoint or Google Slides file, or paste the slide outline it gives into your presentation tool.' },
  { q: 'Add our own comment themes (clients, internal terms)', tags: 'themes words comments client tag', a: 'At Advanced, open Settings → Comment themes. Each theme has a name and the words that tag a written answer with it, comma separated. They stay on this device, so client names never go anywhere.' },
  { q: 'Load the survey export', tags: 'load export file xlsx csv start', a: 'In Google Forms open Responses, then the green Sheets icon, then File → Download → Microsoft Excel (.xlsx). In this app open Analyze and press Upload, or drop the file on the page. It is read inside your browser; nothing is uploaded.' },
  { q: 'See who may be on the path to leaving', tags: 'risk retention flag leave', a: 'Open R · Retention risk. The tiles count people per flag; At Expert, R1 says what to take into account. At Advanced, R5 lists flagged people by survey ID only (P1, P2…), never with their position, experience and tenure together.' },
  { q: 'Find what to keep doing', tags: 'strength keep satisfied', a: 'Open K · Strengths to keep. Pillars with at least 4 satisfied people for every dissatisfied one are Strengths. At Expert, K1 explains each pillar in a sentence.' },
  { q: 'Have an AI write the report', tags: 'report prompt export download ai', a: 'Open Export and press Download report pack (or Copy). Read the written answers in the preview first and delete anything that could identify a person. Then paste the whole file into an AI assistant your company allows; the prompt at the top tells it how to write the report and to keep everyone anonymous.' },
  { q: 'Look at one group only (for example juniors)', tags: 'filter group chips position experience colour', a: 'Switch to Advanced. Choose the variable under Colour & group by, then click the coloured chips to switch groups off and on. Every chart and finding follows the filter. Reset all filters puts everything back.' },
  { q: 'Compare with an earlier survey round', tags: 'rounds trend over time compare', a: 'Load both exports at once, or use Add another round… in T · Over time (Advanced). Set the week each round went out. T compares group totals per round; people are never matched between rounds.' },
  { q: 'Record the action plan and see what moved after it', tags: 'action plan measure baseline impact change delta after', a: 'Open N · Action plan and press Add action. Name what will change, pick the measure it should move (for example Happy overall, or Pay: opinions satisfied), choose the survey it was agreed after and, once it is done, the date it was put in place. When the next exports are loaded, each action shows its measure at the baseline survey and at every survey since, all compared with the baseline. Download the plan (.json) to keep it or hand it on; it also goes into the report for AI.' },
  { q: 'Read the written answers by theme', tags: 'written explanations themes comments', a: 'At Advanced, open W · Written explanations. Pick a question, search for a word, or click a theme chip. Themes are found by keywords, so read each comment before counting it.' },
  { q: 'Show more or less detail', tags: 'level simple advanced expert', a: 'Use the Simple · Advanced · Expert bar under the header. Simple shows the answer path: what is working (K3), who may be at risk and whether it builds up (R2, R7), where to focus (F2), how people split their tokens (C2, E2), whether what they value is what satisfies them (S2) and the action plan (N). Advanced adds every chart and the group filters. Expert adds the explanations (how to read each chart, and the written findings K1, R1 and F1), the statistical tables and the data checks. A level only hides; no number changes.' },
];

export const FAQS = [
  { q: 'What does a weighted satisfaction score of 30 mean?', tags: 'score neutral 30 weighted satisfaction', a: 'Neutral. For each core pillar the tokens a person gave it are multiplied by their satisfaction (1 = very dissatisfied … 5 = very satisfied) and added up: 10 is very dissatisfied with everything, 50 very satisfied with everything. Below 30 means on balance dissatisfied with what matters to them.' },
  { q: 'Does a flag mean someone is leaving?', tags: 'risk flag retention leave', a: 'No. A flag means a pillar the person values is one they are dissatisfied with, at the moment they answered. It is a reason for a conversation, not a prediction.' },
  { q: 'Can someone be identified from this page?', tags: 'privacy ids anonymise names', a: 'People appear only as P1, P2… in spreadsheet row order. Wherever an ID is shown, position, experience and tenure are replaced by one "knowledge at stake" band, because the three together could point to one person in a small company. Charts have no labels on the dots. The AI report has no IDs at all.' },
  { q: 'Is my data uploaded anywhere?', tags: 'privacy upload data', a: 'No. The page makes no network requests after it loads. The spreadsheet is read in this browser and forgotten when you close the tab. Only your choice of level, theme and whether you have seen the welcome are remembered on this device.' },
  { q: 'Why does a small group say "too few"?', tags: 'small group n too few', a: 'With fewer than 3 people a group describes individuals, not a pattern, so the app marks it and the report leaves it out. Groups of 3–4 are marked very small.' },
  { q: 'An action shows no change yet. Did it fail?', tags: 'action plan no change impact too early baseline', a: 'Not necessarily. A change often takes 2 to 3 surveys to show: people notice it, then believe it, then answer differently. N says “too early to judge” until three surveys have passed. Even then it shows what moved after the action, not what it caused: people joining and leaving, or another action aimed at the same measure, move the numbers too, and N names any such action.' },
  { q: 'Why does the report shuffle the written answers?', tags: 'report written anonymise shuffle', a: 'So that one person’s four answers cannot be read together and recognised. Each question’s answers are listed in a random order, with no IDs or background.' },
];

export const TILES = [
  { t: 'Export for AI', d: 'One file with the prompt, the totals and the anonymised written answers.' },
  { t: 'Three levels', d: 'Simple for the answer, Advanced for the charts, Expert for the statistics.' },
  { t: 'Projects', d: 'One file per company with its settings and action plan, saved and opened from the top right or kept in Google Drive.' },
  { t: 'Section index', d: 'The letters down the left of Results jump to each section and mark the one you are reading. On a phone they sit in a row above the report.' },
  { t: 'Action plan', d: 'What you changed after each survey, followed against its baseline for the next three surveys.' },
  { t: 'Survey rounds', d: 'Load each export as a round to see change over time, by group totals only.' },
  { t: 'Sample data', d: 'Made-up responses to try every chart without a real file.' },
  { t: 'Privacy by design', d: 'IDs never sit next to position, experience and tenure together.' },
];

/** Entries matching every word of the query (after aliases), best match first. */
export function searchHelp(query, entries = [...HOWTOS, ...FAQS]) {
  let q = String(query).toLowerCase().trim();
  if (!q) return entries;
  for (const [k, v] of Object.entries(ALIASES)) if (q.includes(k)) q += ' ' + v;
  const words = [...new Set(q.split(/[^a-z0-9]+/).filter((w) => w.length > 1))];
  return entries.map((e) => {
    const hay = `${e.q} ${e.tags} ${e.a}`.toLowerCase();
    return { e, s: words.filter((w) => hay.includes(w)).length + words.filter((w) => e.tags.includes(w)).length };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.e);
}
