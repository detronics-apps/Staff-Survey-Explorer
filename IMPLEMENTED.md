# Implemented

| Date | Request | Why | How |
|---|---|---|---|
| 2026-12-15 | Turn the single-file dashboard into a hosted Detronics app | Share it as a real app on GitHub Pages | Renderers ported unchanged; pure logic split into `js/survey.js`; markup routed through the `js/markup.js` whitelist; libraries vendored |
| 2026-12-15 | Export the results with a prompt for AI | Have AI write the report without exposing people | `js/report.js`: prompt + totals + shuffled anonymous answers; preview, download, copy |
| 2026-12-15 | Usable by any company | Not one company's tool | Company profile in state.js; setCategories() orders levels from profile or answers; themes.js; test bans company names in code |
| 2026-12-15 | Download the form and sheet, set-up how-to | Go from nothing to a report without help | form.js builds an Apps Script, question list and headers from the profile levels |
| 2026-12-15 | AI presentation | Owner wants slides | promptFor('slides') swaps the section list for a slide plan, same rules |
| 2026-12-15 | Menu bar: Setup, Settings, Analyze, Results, Export | One page at a time, in the order of the work | `.page[data-page]` wrappers, `showPage()` in main.js; `goTo()` opens the right page for any in-page link; `survey:loaded` event switches to Results |
| 2026-12-15 | Save/load projects; Google Drive link in Settings | Keep company data for the next survey; several companies | `js/project.js` (pure, via migrate); `js/ui/drive.js` File System Access + IndexedDB handle, read-before-write conflict check, `onSaved` hook in state.js |
| 2026-12-15 | Action plan after each survey, and what moved since | See whether a change made a difference, allowing 2–3 surveys to show | `js/actions.js`: impact() compares every later round with the baseline round; overlaps() names other actions on the same measure; stored via migrate, .json download/load, in the report pack |
| 2026-12-15 | Simple / Advanced / Expert | Managers vs analysts | `data-min` on sections, one CSS rule hides; Plotly resized on reveal |
