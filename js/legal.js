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
  'This device remembers only your chosen detail level and theme, whether you have seen the welcome, the week you set for each survey round (by file name), your company profile and your action plan. Clear this site’s data in your browser to remove them.',
  'The report for AI is a file you download or copy yourself. Where it goes next is your choice: check it before you share it, and use an AI service your company allows for staff data.',
  'On a shared computer, close the tab when you are done.',
];

export const IMPRINT = ['Made by Detronics · www.detronics.co.za', 'Found a security problem? Please report it privately through the repository’s security page (see SECURITY.md) rather than in a public issue.'];

export const QUICK_START = [
  { t: 'Set up your company', d: 'Fill in the company profile and download the Google Form (0 · Set up). Just looking? Try the made-up sample data.' },
  { t: 'Load the export', d: 'When the answers are in, download the response sheet as .xlsx and press Load export…' },
  { t: 'Read K, R and F, then plan', d: 'Simple shows what is working, who may be at risk (as counts and IDs only) and the key findings. Then add what you will change in N · Action plan.' },
  { t: 'Go deeper when you need to', d: 'Advanced adds every chart and the group filters; Expert adds the statistics and data checks.' },
  { t: 'Let AI write the report or presentation', d: 'One file with the prompt, the totals and the anonymised written answers. Read it before you share it.' },
];
