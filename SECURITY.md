# Security

Detronics Survey Explorer runs entirely in the browser: no server, no accounts, no analytics, nothing uploaded. Its
data stays on the device - and in a Drive folder or file, if the person connects one.

## Reporting a problem

Please report a security problem privately, not in a public issue: use **Report a vulnerability**
on this repository's Security tab (GitHub private vulnerability reporting - switch it on under
Settings > Code security), or the email address in the app's Imprint. You will get an answer within
a week, and a fix ships as soon as it is tested.

## How changes are published

Changes reach `main` through a pull request once the tests pass (`.github/workflows/test.yml`) and
the diff has been read. GitHub Pages republishes `main` in about a minute.

## Withdrawing a bad version

1. Revert the change on `main` - or **Settings > Pages > Unpublish site** to take the app down
   entirely. There is no service worker, so every visitor has the fixed files within about ten
   minutes (the Pages cache).
2. If the GitHub account may have been involved: change its password, check two-factor login and
   active sessions, and revoke personal access tokens and deploy keys.
3. Tell the people who use it what happened and what, if anything, they should do (export their
   data, reconnect a folder, clear the site's data).

## Decisions specific to this app

- **Markup strings through a whitelist, not `innerHTML`.** The dashboard was ported from a
  single-file page whose renderers build HTML strings (data escaped with `esc()`). Rather than
  assign them as `innerHTML`, `el.markup = '…'` (one reviewed line in `js/ui/dashboard.js`) runs them
  through `js/markup.js`, which keeps only a short list of tags and attributes and builds elements
  one by one. No script, event handler, `src`, external `href` or `url()` can survive it, even if a
  spreadsheet cell slipped past `esc()`. `tests/markup.test.js` pins that.
- **Shared origin is acceptable here.** The app stores no personal data: the survey is held in
  memory only. localStorage keeps the level, theme, a welcome timestamp, round dates and the company
  profile (company name, staff count, levels, comment-theme words) and the action plan, all read back through `migrate()`.
  A project file (Open project, or the linked Drive file) goes through `readProject()` → `migrate()`:
  it must carry the project marker, and only known fields with length caps, real dates and known
  measures survive. The linked file's handle is kept in IndexedDB on this origin; it gives access to
  that one file only, and Unlink deletes it. Writes read the file first and never overwrite a
  version changed elsewhere (conflict: the reader chooses).
- **The downloadable Apps Script** is built from the profile with every value `JSON.stringify`-ed, and
  a test parses it with hostile labels.
- **Plotly's strict build** is used because the standard build needs `unsafe-eval`.
- **Survey exports never enter the repository** (`.gitignore`).
