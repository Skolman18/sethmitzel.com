# Architecture

A map for finding the right files without scanning the repo (it has over 9,000). If a change makes this page wrong, fix it in the same task.

A static site on GitHub Pages, served from `main`. Most pages are plain HTML, CSS and JavaScript with no build step, and each tool stands alone. `README.md` describes every tool in depth: search it for the folder's name and read only that entry.

| Tool | Files | Notes |
| --- | --- | --- |
| Home, blog, about, videos | `index.html`, `blog.html`, `about.html`, `youtube.html`, `watch.html`, `styles.css`, `player.js` | Mitzel Casino stays last on the home page |
| **Sibley Bay** | `scripts/billionaire-places/` (source), `billionaire-list/bay2/` (live) | Built. Read `docs/rules/sibley-bay.md` first |
| Billionaire List and its other maps | `billionaire-list/`, `scripts/billionaire-bay/`, `scripts/billionaire-downtown/`, `scripts/billionaire-places/` | The other map pages are built too, and share `kit.js` and `viewer.js` with Sibley Bay |
| Congress Tracker | `congress*.html`, `congress*.js`, `congress.css`, `scripts/congress_*.py`, `scripts/update_congress.py` | Data in `congress/` refreshes itself |
| NFL Playoff Predictor | `playoff-predictor.*`, `scripts/update_nfl*.py` | Data in `nfl-*.json` |
| Coaching Staff Builder and staff architects | `coaching-staff-builder.*`, `architect*`, `cfb-architect.js`, `staff-*`, `scripts/coaching-staffs/` | |
| NFL Multiverse | `nfl-multiverse/`, `scripts/multiverse*.py` | Has its own README |
| Cabinet Builder, Road to 1,216 | `cabinet-builder*`, `road-to-1216.*` | |
| Recruiting | `recruiting/` | Has its own `AGENTS.md`, which wins there |
| Mortgage | `mortgage/` | React app with its own tests |
| Book Club | `book-club/`, `sql/book-club*`, `supabase/functions/book-club-ai/` | |
| Tax Check, sales tax pages | `receipt-scanner/`, `tax/` | Rates come from the sales-tax-ledger repo |
| Polls, College Football Reform | `polls/`, `cfb-reform/`, `sql/` | Use the shared database |
| Games | `casino/`, `elf-defense/`, `brick-breaker.html` | Tests in each `tests/` folder |
| Pages on their own | `family-tree/`, `prairie-tycoon/`, `contract-for-the-future/`, `conservative-library/`, `sports-book/`, `true-pay.html` | |
| Accounts and saved work | `sql/`, `supabase/` | One Supabase project shared by several tools |

## Files that change on their own

Scheduled jobs in `.github/workflows/` commit fresh data to `main` all day (scores hourly, Congress every 15 minutes). They're listed under `automated` in `agent.config.json`. Don't edit them by hand, and don't include them in a pull request.

## Don't open these unless the task is about them

`congress/`, `nfl-history/`, `nfl-multiverse/snapshots/`, `coaching-photos*.json`, `coaching-staffs.json`, `coaching-history.json`, `nfl-*.json`, `billionaire-list/**/bay*.js` (built), `**/*.min.js`.
