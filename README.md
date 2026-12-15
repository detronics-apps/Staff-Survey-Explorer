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

1. **P · Company profile**: staff count, years in business, and your own role levels and
   experience and time-at-company bands (lowest first). Saved on this device only.
2. **0 · Set up** → **Download Google Form script**. At script.google.com: New project, paste, Save,
   Run `createSurveyForm`. It creates the form (with your levels) and its response sheet in your own
   Google account. The questions (.md) and a blank response sheet (.xlsx) can be downloaded too.
3. Send the form link to staff; when the answers are in, download the response sheet as .xlsx.
4. Press **Load export…** (or drop the file on the page). No file yet? Press **Sample data**.
3. **Simple** shows the answer path: strengths to keep (K), retention risk (R), key findings (F)
   and the report for AI (X). **Advanced** adds every chart, the group filters and survey rounds.
   **Expert** adds the statistical tables, the supporting analysis and the data checks. A level only
   hides; no number changes.
5. **N · Action plan**: after each survey, add what the company will change, the measure it should
   move and when it was put in place. Each later survey is compared with the survey it was agreed
   after, so a change that takes 2 to 3 surveys to show is still seen. Download it as .json to keep it.
6. **X · Report for AI**: choose **Written report** or **Presentation**, preview, then download or
   copy. Read the written answers before sharing.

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
comment themes) and the action plan — never survey answers. Wherever a respondent ID (P1, P2…) is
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
