# Detronics Survey Explorer: features

## Intent

Any company can run a short staff survey on what keeps people (pay, type of work,
culture) and how extra effort should be rewarded. The answers only help if they turn into
decisions without anyone being exposed. This app reads the raw export in the browser, shows what is
working before what is not, flags who may be on the path to leaving without ever revealing who
answered what, and hands the write-up to an AI with the anonymity rules attached.

## Core philosophy

- **Strengths first.** K comes before R: what to protect before what to fix.
- **Never expose a person.** IDs never sit next to position, experience and tenure together;
  dots carry no labels; the report pack has no IDs and shuffles each question's answers.
- **Honest about small numbers.** Every group shows n; groups under 3 are "too few"; chance is
  tested and named.
- **Helps decide, never decides.** Flags are signals, the bands describe scores not behaviour,
  and the AI prompt asks for options and questions, not verdicts.

## Features

### Dashboard (ported 1:1 from the single-file dashboard)
Why: the analysis was already agreed with the owner; the app had to keep every number. Decision:
the renderers were moved unchanged and their output routed through a markup whitelist (see
SECURITY.md) instead of being rewritten, so the port could be checked block by block against the
original. Verified: the same export gives identical text in all 24 dynamic blocks.
Show it: load the sample data, switch to Expert, scroll through T to D.

### Three detail levels
Why: managers need the answer, analysts need the statistics. Simple shows the tiles plus K3, R2, R7, F2,
C2, E2, S2 and the action plan (the owner's choice: the charts a manager acts on, not the generated
score plot R6, which sits at Advanced); Advanced adds every chart, filters, rounds and comments; Expert
adds the explanations (every how-to-read note and the written findings K1, R1, F1), the statistical
tables, supporting analysis and data checks. Explanations sit at Expert so the lower levels stay
charts only. A level only hides.
Show it: the Simple · Advanced · Expert bar under the header.

### Report for AI
Why: the owner wanted the report written by AI without handing it identifiable data. One
Markdown file: the prompt (anonymity, numbers-only, no causes, small-group and decide-don't-dictate
rules, and the report's sections), the results as totals, and the written answers with no IDs,
no background, shuffled per question. A preview shows exactly what is in it.
Decided against: per-person rows (re-identifiable), sending to an AI from the page (it would
leave the browser).
Show it: X · Report for AI → Preview → Download.

### Any company, its own levels
Why: the first version was built around one company, and its role levels, bands and a client's name
were written into the code. Now nothing about a company is in the code. The company profile holds
its staff count, years, role levels and bands (lowest first) and its own comment themes, on its
device only. Levels missing from the profile are put in order from the answers (numbers in time
bands, seniority words in role names) and shown for checking. Knowledge at stake spreads its points
over however many levels the company has.
Show it: P · Company profile → move a level → the knowledge table in R changes.

### The form, the sheet and the set-up guide
Why: a company should be able to go from nothing to a report without help. 0 · Set up walks through
it and downloads a Google Apps Script that creates the form (with the company's levels) and its
response sheet in the company's own Google account, so nothing passes through Detronics. Also the
questions as text and a blank response sheet. The export's headers come from the same definition the
reader uses, pinned by a test.
Decided against: hosting one shared form (answers would pass through someone else's account).

### Report or presentation
The same rules in the prompt; the output is either a written report or a slide-by-slide outline.

### Action plan (N)
Why: a survey is only worth running if something changes after it, and the next survey should say
whether the thing that changed moved anything. Each action names the measure it should move, the
survey it was agreed after (the baseline) and when it was put in place. Every later survey is
compared with that baseline, not with the survey before it, because a change often takes 2 to 3
surveys to show; until three surveys have passed it says "too early to judge".
Decisions: the wording is "what moved after", never "the effect of": people come and go and other
things change between surveys. Two actions aimed at the same measure at the same time are named
together, since the change cannot be split between them. The plan lives on the device and travels
as a .json file; it goes into the report for AI with the same "after, not because" rule.
Decided against: a score for whether an action "worked" (that is a verdict, and the app does not
give verdicts).
Show it: load two sample rounds, add an action agreed after round 1, watch the table fill in.

### Menu: Setup, Analyze, Results, Export | Settings, How to
Why: one long page made a first-time reader scroll past set-up and settings to reach the results,
and back up again to export. The menu follows the order the work happens in, one page at a time.
Analyze holds one big Upload button; uploading opens Results. Settings and How to sit after a line at the end of the menu: they are about the app, not steps of
the job (the Detronics convention, skill r14). Both work before any file is loaded.

### Section index beside the report
Why: three screens into Results it was hard to tell where you were or get to another section. The
letters (T, K, R, F, N, B, A, C, E, G, S, W, D, with R2, R6 and R7 under R) sit in a column down
the left, pinned under the top bar; a click jumps to the section, and the one being read is marked
as you scroll. The filter bar stays horizontal above the report. Decided against: keeping the
letters in the filter bar, where they wrapped into several lines and hid the report. On a phone the
index is one row of letters (44 px taps) above the report, as a column would leave no room for charts.
Show it: load the sample, scroll Results, watch the marked letter follow.

### Projects and Google Drive
Why: the survey repeats every 3 to 4 months, and a consultant runs it for several companies. The
company's settings and action plan must survive between surveys and stay apart per company.
A project file holds exactly those two things, never survey answers. Save project / Open project
work in every browser. In Chrome or Edge, Settings links the company to a file in a Google Drive for
Desktop folder: saved automatically, read before every write, and a version changed elsewhere is
never overwritten (the reader chooses).
Decided against: signing in to Google from the page (it would need a server-side app registration
and would send data through Google's API; Drive for Desktop syncs a local file instead).
Show it: Settings → Create a project file in Drive; change the staff count; open the file in Drive.

### Points lost (P)
Why: the weighted score says how satisfied people are; it does not say where improving pays off most. Points lost
= tokens × (5 − satisfaction) show the room to improve, weighted by what people value, and add up to exactly
50 − score per person. Decided: per person on a 10-token scale so rewards (12 tokens) compare with the core; "Not
sure" and broken token splits left out rather than guessed. Show it: Results → P, the longest red bar.

### The longest-serving group (L, and its own report pack)
Why: the people who have been here longest hold the most knowledge the company would lose, show newer staff their
own future here, and their feedback deserves extra weight. Decided: the group is the top tenure band anyone
answered, so it fits a company of any age (3+ years for a young company, longer for an older one), widened until
it has 3 people; totals only, and the pack does not break the group down by background. Show it: Results → L, then
Export → "The longest-serving group".

### The research behind the survey (How to)
Why: the first reaction to any survey is "you should have asked it another way". This section shows the ways that
were compared and why each question is asked as it is. The fairness claims are checked live against the answers
loaded, so "nobody is pushed into an opinion" comes with the counts of Neither and Not sure answers.

### Sample data
Why: a first-time visitor needs to see it work without a real file, and the tests need an export.
28 made-up, seeded respondents in the export's exact column shape. Real data replaces it.

### Self-teaching shell
Welcome with four starting steps (once, then from "I am new here"), a How-to section with search
that understands "who might leave" or "chatgpt", FAQs, and feature tiles.
