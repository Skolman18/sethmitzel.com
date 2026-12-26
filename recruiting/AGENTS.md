# AGENTS.md — Recruiting Database (Codex + all agents)

Source of truth for agent instructions in this folder. `CLAUDE.md` points here.

## What this is
Static page at sethmitzel.com/recruiting/ mirroring Seth's Google Sheet
"College Football Recruiting Database". Vanilla HTML/CSS/JS, no build step,
no dependencies, no backend. Keep it that way unless Seth asks otherwise.

## Rules
- Work on a branch, open a PR, merge only when Seth says "push it live".
  (Initial publish Dec 26, 2026 was his explicit exception.)
- Touch only `recruiting/` plus the homepage card in root `index.html`
  (Sports group) and `shot-recruiting.svg`. Never edit mortgage, congress,
  polls, sports-book, or other pages in a recruiting PR.
- Free only: no paid APIs, keys, or services. Site is noindex; keep it so.
- Never publish the navy "SCM" logo. Nothing personal / no About content.
- The Google Sheet is the source of truth. `data.json` is an export — never
  hand-invent players; refresh via `refresh-data.py` (see README).
- Commit edits are browser-only: localStorage key `recruiting-commits-v1`
  (rank → school; absent = sheet value). UI must keep saying so. Do not fake
  a backend or write to the Sheet without Seth's explicit go-ahead.
- Scoring: commit points = 401 − overall rank; team score = sum. Rankings
  computed live in `recruiting.js`, never hard-coded.
- Bump `?v=` on recruiting.css/recruiting.js links in index.html when changed.

## Verify before PR
Serve repo root, open /recruiting/: board + rankings load with no console
errors; search, position/school filters, commit change re-sorts rankings,
Reset and JSON/CSV export work; layout sane at mobile width. Report player
count and #1 team from data.json as a sanity check.
