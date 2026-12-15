# Detronics Survey Explorer: skill sync

Skill revision: r15

Built on r13 (2026-12-15); r14 and r15 adopted the same day.

Which revision of the detronics-app skill this app is in step with. To bring it up to date later:
read this number, take every entry above it in the skill's CHANGELOG.md, run each entry's Detect
line against this app, and apply each entry's Applies-to criterion. See the skill,
references/skill-revisions.md.

## Adopted

- r13 - built on it
- r14 - Settings and How to after the rule at the end of the menu
- r15 - level bar rules scoped to `body > .modebar` (kept the old name; pinned by tests/syntax.test.js)

## Skipped, and why

- Interactive mode: no single drawing is the app's subject (a dashboard of many charts).
- Share links: there is no state worth sharing, and survey data must never go into a link.
- Accordion sidebar with locks: the app is one long report page with a sticky section nav, not a sidebar of controls.
- Achievements, hints and questions: not a teaching tool; a guide and welcome cover it.
- Own subdomain: no personal data is stored (memory only), so the shared origin is acceptable (SECURITY.md).
- Renderers built with el(): ported markup strings go through the js/markup.js whitelist instead, to keep exact parity with the original dashboard (SECURITY.md).
