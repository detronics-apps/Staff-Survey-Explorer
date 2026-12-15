// Footer texts: licence & terms, imprint & privacy, quick start. Pure data.
export const LICENCE = 'MIT';
export const YEAR = 2026;

export const TERMS = [
  `Detronics Survey Explorer is free software under the ${LICENCE} licence (see LICENSE in the source). It is provided as is, without warranty of any kind.`,
  'It is a tool for exploring survey answers. It describes what people answered; it does not predict what anyone will do, and it does not decide anything. Decisions about people stay with the people who make them.',
  'The statistics are exploratory. With a few dozen responses most differences are uncertain, and the app says so where it matters.',
];

export const PRIVACY = [
  'Everything happens in this browser. The page makes no network requests after it loads: no analytics, no cookies, no fonts or libraries from other sites.',
  'The spreadsheet you load is read in memory and forgotten when you close or reload the tab. It is never stored or uploaded.',
  'This device remembers only your chosen detail level and theme, whether you have seen the welcome, the week you set for each survey round (by file name), your company profile and your action plan, and which project file in your Google Drive folder is linked (if you link one). Clear this site’s data in your browser to remove them.',
  'A project file (Save project, or the linked Google Drive file) holds the company profile and the action plan, never survey answers. The page writes it to a folder you pick and never connects to Google itself: Google Drive for Desktop does the syncing.',
  'The report for AI is a file you download or copy yourself. Where it goes next is your choice: check it before you share it, and use an AI service your company allows for staff data.',
  'On a shared computer, close the tab when you are done.',
];

export const IMPRINT = ['Made by Detronics · www.detronics.co.za', 'Found a security problem? Please report it privately through the repository’s security page (see SECURITY.md) rather than in a public issue.'];

export const QUICK_START = [
  { t: 'Set up your company', d: 'Fill in the company profile and download the Google Form (Setup and Settings in the menu). Just looking? Try the made-up sample data.' },
  { t: 'Upload the answers', d: 'When the answers are in, download the response sheet as .xlsx and press Upload in Analyze.' },
  { t: 'Read the results, then plan', d: 'Simple shows what is working, who may be at risk and whether it builds up, where to focus and what people value. Then add what you will change in N · Action plan (all in Results).' },
  { t: 'Go deeper when you need to', d: 'Advanced adds every chart and the group filters; Expert adds the explanations, the statistics and the data checks.' },
  { t: 'Let AI write the report or presentation', d: 'In Export: one file with the prompt, the totals and the anonymised written answers. Read it before you share it.' },
];
