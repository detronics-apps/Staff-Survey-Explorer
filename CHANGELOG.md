# Changelog

## 1.4.0 - 2026-12-21
- P · Points lost: where the satisfaction score is lost, per pillar and per person: tokens × (5 − satisfaction),
  with points kept beside it and kept : lost per pillar. Rewards are scaled from 12 to 10 tokens so every pillar
  compares. At Advanced, P2 splits it by time at the company, experience or position (groups of 3 or more).
- L · The longest-serving group: the top time-at-company band anyone answered (widened until it has at least 3
  people), set against everyone else: core points lost, flags, tokens and points lost per pillar. Totals only.
- Export: choose who the pack is about (everyone, or the longest-serving group with only their written answers),
  and a third kind of output: a review that checks an existing report or presentation against the data.
- Every pack: points lost explained before they are given; scores and points lost to 2 decimals; new rules that
  the questionnaire never changes between rounds, measures are explained before their results, and no speaker
  notes or notes about the AI's own handling.
- R7 is renamed "Impact versus weighted satisfaction". New R8 under it: the four quadrants laid out as in R7,
  each a ring of the risk flags inside it, with the quadrant's share of everyone in the middle. L3 shows the same
  for the longest-serving group.
- How to → The research behind the survey: why each question is asked and asked that way, the ways of asking
  compared (ranking, one choice, tick all, ratings, tokens) with worked illustrations, questions left out, and
  what backs each fairness claim, with the counts from the answers loaded.
## 1.3.0 - 2026-12-16
- Section index: the section letters moved out of the filter bar into a vertical menu down the
  left of Results, pinned under the top bar. A click jumps to the section, and the section being
  read is marked as you scroll. The filter bar keeps only the filters, and takes no room at Simple.
  On a phone the index is a row of letters above the report.

## 1.2.9 - 2026-12-16
- The top bar stays on screen: the logo, Save/Open project, the Simple · Advanced · Expert level
  and the menu are pinned while the report scrolls, with the section bar pinned under them. A jump
  to a section lands just below both. On a phone the section bar scrolls with the page as before.

## 1.2.8 - 2026-12-15
- Fix: a grey box covered the top right of every chart, over titles and plots. The app's level bar
  and Plotly's chart menu share the class name `modebar`, so the chart menus took the bar's grey
  background and padding. The bar's rules now apply only to the bar itself; the chart menus are
  Plotly's own again, shown only while the pointer is over a chart.
- Fix: the edge titles of the C2 and E2 triangles slid inside the triangle after switching level,
  because they were placed for the width the chart had before. They are now redrawn once the
  chart has its new width.

## 1.2.7 - 2026-12-15
- Fix: on a short page (Analyze, Export, Results before a survey is loaded) the footer stopped
  partway up the window. The open page now fills the space, so the footer sits at the bottom.

## 1.2.6 - 2026-12-15
- Explanations moved to Expert: the written findings K1, R1 and F1, and every "how to read this"
  note in Results, now show only at Expert. Simple and Advanced show the charts without them.

## 1.2.5 - 2026-12-15
- Simple level now shows K3, R2, R7, F2, C2, E2 and S2, and no longer R6 or F1 (both stay at
  Advanced). At Simple the flat views C2 and E2 take the full width; the 3D views and their options
  stay at Advanced.
- Fix: side-by-side charts (F2, S2, R7) could not shrink with their column, so on narrower desktop
  windows (seen at 1024 px) the page ran wider than the window.

## 1.2.4 - 2026-12-15
- Retention risk sections numbered down the page: the risk trend is now R2 (was R7), and the old
  R2–R6 are R3–R7. Every cross-reference follows.
- Removed the S1 chart: it showed the same answers as K3, which also pools them and gives the
  ratio. S now starts with the by-group view (S1), then S2 and S3.

## 1.2.3 - 2026-12-15
- Menu: Setup · Analyze · Results · Export, then after a line Settings · How to (the Detronics
  convention, skill r14). How to has its own page.

## 1.2.2 - 2026-12-15
- Fix: on a wide screen the menu bar was squeezed to 1 pixel on any page longer than the window
  (the page is a full-height flex column). Top-level parts no longer shrink; a test pins it.

## 1.2.1 - 2026-12-15
- Fix: 1.2.0 shipped with a broken quote in js/main.js, so the page stopped loading after the menu.
  New test: every script under js/ must parse.

## 1.2.0 - 2026-12-15
- A menu under the detail levels: Setup, Settings, Analyze (with Upload), Results and Export, one
  page at a time. Uploading opens Results.
- Save project / Open project (top right): one file per company with its settings and action plan.
- Settings → Google Drive: link the company to a project file in a Drive for Desktop folder; saved
  automatically, conflict-safe, Chrome or Edge on a computer.
- The action plan's own .json buttons are replaced by the project file.

## 1.1.0 - 2026-12-15
- N · Action plan: record what changes after each survey and the measure it should move; every later
  survey is compared with the baseline, with "too early to judge" until three surveys have passed.
  Saved on this device, downloadable as .json, and included in the report for AI.

## 1.0.1 - 2026-12-15
- Company profile: fields, level lists and their buttons line up; even spacing in the level boxes.
- Set-up guide suggests repeating the survey every 3 to 4 months.

## 1.0.0 - 2026-12-15
- First release: the survey dashboard as a Detronics app, with detail levels, report pack for AI,
  sample data, welcome, guide, legal footer and vendored libraries.
- Universal: a company profile (staff, years, role levels, bands, comment themes); no company
  details in the code; levels ordered from the answers when not set.
- 0 · Set up: step-by-step guide, Google Form script, question list and blank response sheet.
- Report for AI can ask for a presentation instead of a written report.
