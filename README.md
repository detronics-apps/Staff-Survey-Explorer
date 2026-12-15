# Detronics Survey Explorer

**Live: https://detronics-apps.github.io/Staff-Survey-Explorer/**

A staff survey any company can run: **Core Aspects and Extra Effort** (what people value at work and
how extra effort should be rewarded). The app gives you the form, reads the answers and shows what is
working, who may be at risk of leaving, what people value, and how that differs by experience,
position and time at the company. Then export a **report pack for AI**: one file with a
ready-made prompt, the results as group totals and the anonymised written answers, to paste into
an AI assistant that writes the report.

One static page. No backend, no build step, no network requests once the page has loaded.

## Using it

The menu under the detail levels runs in the order of the work, then, after a line, the pages about
the app:

1. **Setup**: the steps from form to report, and the downloads: the Google Form script (run it at
   script.google.com: New project, paste, Save, Run `createSurveyForm`), the questions (.md) and a
   blank response sheet (.xlsx).
2. **Analyze**: **Upload** the response sheet export (.xlsx), several rounds at once if you have them.
   No file yet? **Try it with made-up sample data**.
3. **Results**: at Simple, what is working (K3), who may be at risk and whether it builds up (R2, R7), where to focus (F2),
   how people split their tokens (C2, E2), whether what they value is what satisfies them (S2) and the action plan (N); every chart, filter and survey round at Advanced; the explanations (how to read each chart,
   the written findings K1, R1, F1) and the statistics at Expert. A level
   only hides; no number changes. In **N · Action plan**, add what the company will change after each
   survey; every later survey is compared with that baseline.
4. **Export**: the report pack for AI, as a **Written report** or a **Presentation**. Read the
   written answers before sharing.
5. **Settings** (fill it in first): the company's facts (staff count, years in business, role levels
   and experience and time-at-company bands, lowest first) and, in Chrome or Edge, a link to a
   project file in a Google Drive for Desktop folder so the company is saved there for the next survey.
6. **How to**: the searchable guide.

**Save project / Open project** (top right) keep one file per company: its settings and action
plan, never survey answers. Use them to switch between companies.

## Running it locally

```bash
python -m http.server 8080
```

## Tests

```bash
npm test
```

Node's built-in runner, nothing to install. Covers reading the export, the scores, flags, bands and
tiers (worked by hand), the statistics, the report pack's anonymity, the markup whitelist, the
stored settings and the security baseline.

## Code layout

| Path | What |
|---|---|
| `js/survey.js` | Reading the export, ordering the company's levels, statistics, scores and flags. Pure. |
| `js/form.js` | The form: Google Apps Script, question list and export headers, from the company's levels. Pure. |
| `js/themes.js` | Generic comment themes, editable per company. Pure. |
| `js/report.js` | The report pack for AI: prompt, totals, shuffled anonymous answers. Pure. |
| `js/markup.js` | Whitelist reader for the dashboard's markup strings. Pure. |
| `js/sample.js` | Seeded made-up responses in the export's shape. Pure. |
| `js/project.js` | Project file: company profile + action plan, read back through `migrate()`. Pure. |
| `js/ui/drive.js` | Link a project file in a Drive for Desktop folder: File System Access API, conflict-safe writes. |
| `js/actions.js` | Action plan: measures, baseline, change per later survey, overlaps. Pure. |
| `js/help.js`, `js/legal.js`, `js/state.js` | Guide and search, footer texts, remembered settings. Pure. |
| `js/ui/dashboard.js` | Every chart, table and finding. |
| `js/main.js` | Chrome, levels, welcome, guide, footer, report export. |
| `vendor/` | Plotly 2.35.2 (strict build, no eval) and SheetJS 0.20.3, served from this site. |

## Deploying

GitHub Pages from `main`, root folder. `.nojekyll` is present. Changes go through a pull request
once the tests pass.

## Privacy

The spreadsheet is read in the browser's memory and never stored or sent anywhere. The page
loads nothing from other sites. This device remembers the detail level, theme, whether the welcome was
seen, the week set for each survey round, and the company profile (name, staff count, levels,
comment themes) and the action plan — never survey answers. A project file (Save project, or the
linked Drive file) holds the same company profile and action plan; the page writes it to a folder you
pick and never connects to Google itself. Wherever a respondent ID (P1, P2…) is
shown, position, experience and tenure are replaced by one "knowledge at stake" band, so the three
are never shown together next to an ID. The report pack has no IDs at all, and its written answers
are shuffled per question. **Never commit a survey export to this repository** (`.gitignore` blocks
`.xlsx` and `.csv`).

## Security

Content Security Policy on the page (`script-src 'self'`), no inline scripts or handlers, vendored
libraries only. See [SECURITY.md](SECURITY.md).

## Accuracy

The statistics are exploratory and say so: sign tests, Wilson intervals, Spearman and
Kruskal–Wallis with permutation p-values, small groups marked. The strength/mixed/problem cut-offs,
the weighted satisfaction bands and the knowledge-at-stake points are judgement calls, labelled as
such in the app. Nothing here predicts what a person will do.

## Licence

MIT - see [LICENSE](LICENSE). Plotly is MIT, SheetJS Community Edition is Apache-2.0 (see `vendor/`).
