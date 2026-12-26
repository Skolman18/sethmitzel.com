# Recruiting Database

College football recruiting board at https://sethmitzel.com/recruiting/ — Seth's
Google Sheet ("College Football Recruiting Database") as a website.

## Data flow
Google Sheet (source of truth) → export Overall tab → `data.json` → page renders
it. The page never writes to the Sheet. Commit-picker edits save in the
browser's localStorage only (`recruiting-commits-v1`, map of rank → school);
Reset clears them; Export JSON/CSV downloads the board with edits applied.

## Files
- `index.html` — page shell. `recruiting.css` — styles. `recruiting.js` — all logic.
- `data.json` — `{generatedAt, source, scoring, schools[86], players[]}`.
  Player: `{rk, name, pos, posRk, committed, from, considering}`.
- `refresh-data.py` — rebuilds `data.json` from a Sheet export (see below).
- `AGENTS.md` — instructions for Codex (source of truth). `CLAUDE.md` — Claude Code pointer.

## Scoring
Each commit = 401 − overall rank (#1 = 400 pts). Team score = sum of its
commits' points. Rankings, commits, and avg rank are computed live in JS —
never hard-code them.

## Refresh data from the Sheet
1. Export the Overall tab (A1:G400) and Team Rankings helper school list to JSON
   (e.g. via the Google Sheets API / Muse's sheets connector) as
   `overall.json` (`{"values":[[...],...]}`) and `team.json` in this folder,
   or adapt paths in the script.
2. `python3 refresh-data.py overall.json team.json`
3. Verify player count and top team printout, delete the temp exports, commit.

## Verify
Serve the repo root (`python3 -m http.server`) and open `/recruiting/`:
board loads, search/filter narrow rows, changing a commitment re-sorts Team
Rankings, Reset restores sheet data, exports download. Check mobile width.

## Team logos
The transparent PNG files in `logos/` are local copies of ESPN's college
team images (`https://a.espncdn.com/i/teamlogos/ncaa/500/{id}.png`).
When adding schools, match the full team name in `../coaching-cfb-logos.json`.
Save each logo using the school name in lowercase with spaces replaced by
hyphens and ampersands removed, e.g. Texas A&M becomes `texas-am.png`.
Check that each school loads its correct image in the picker and rankings.

## School pages
Open a school from Team Rankings or use `?school=florida` (same slug as
the logo filename). Add the nickname and two hex colors to `schools.js`
when adding a team. Roster counts and points reflect browser picks.

## Local player edits
Use the Edit pencil on either roster. Overall and position ranks are linked.
Moving a player inserts them into the new slot and shifts intervening players.
Position rank uses the national order, including when editing a school roster.

Commitments keep the original sheet rank as their key. The separate
`recruiting-players-v1` browser record holds the order and changed fields
for the current sheet export date. A new export date ignores old profile
edits. Export CSV or JSON before replacing the sheet data. Both exports
include the entire updated board. Reset clears all local picks and profiles.
