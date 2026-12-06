# sethmitzel.com

Seth Mitzel's central hub — everything Seth Mitzel, all in one place.
Static site, hosted free on GitHub Pages from `main`.

## Pages
- `index.html` — home. Top nav (Home / Sales Tax / Mortgage / Blog / YouTube) and a big-type index: Sales tax, Mortgage, a "Next tool" spot saved for the next build, Blog, and YouTube. To add a tool, copy an `<li>` block in the list.
- `mortgage.html` — just a redirect to the Mortgage Calculator app (Mortgage Mastery on Replit), so old links still work.
- `polls/` — election polls. Voters answer five quick questions once, then vote once in each open poll. `polls/manage.html` is the sign-in-only manager page (make and edit polls, results, Excel export, social graphics). Backed by the Supabase project `sethmitzel-polls`; see `polls/README.md`.
- `playoff-predictor.html` (+ `.js`, `.css`) — NFL Playoff Predictor: pick Weeks 1–18 and the playoff bracket; live standings, seeds, NFL tiebreakers, and draft order. Schedule/scores live in `nfl-2026.json`, refreshed every 3 hours by `.github/workflows/update-nfl.yml` (`scripts/update_nfl.py`, from nflverse). Picks save in the browser and can be shared as a link. The **Update** button resets 2026 to the real scores and standings as of today (with Undo). Once all 2026 regular-season games are picked, the 2027 season unlocks: `nfl-2027.json` holds a made-up week order built in 2026 finishing-place slots (e.g. AE1 = AFC East 1st), made by `scripts/gen_nfl_2027.py`; matchups and home/away follow the NFL formula, and Week 18 is all division games. 2026 games have a ▾ box score (real stats for played games from `nfl-2026-stats.json`, built by `scripts/update_nfl_stats.py`; projected, editable stats for picked games: team totals come from a real team box score from 2006–2026 with a similar score (`nfl-box-history.json`, built once by `scripts/build_box_history.py`, plus 2026 games in `nfl-box-templates.json` from `scripts/build_box_templates.py`), adjusted to the team's style, then split across current players using player ratings (`nfl-player-ratings.json`, built hourly by `scripts/update_player_ratings.py`): each player's expected usage and efficiency blend this season, the two before it, and the position norm with weights from a 2007–2025 rest-of-season backtest; the QB's rating drives completion %, yards per attempt and INTs; a 50–99 overall shows in box scores and scales how much an injury hurts the line. The `TUNE` settings in the JS were calibrated so single-game milestones (300-yd passers, 100-yd rushers/receivers, 2-sack and 10-tackle games) and season leaders match 2006–2025 rates). A League leaders tab totals real + picked games. Made-up scores come from real NFL finals in `nfl-scores.json` (`scripts/build_score_history.py`). Lineups come from current rosters, depth charts and the injury report (`nfl-2026-roster.json`, built hourly by `scripts/update_nfl_roster.py`): traded/cut players move or drop off, injured players sit and return on a sensible timeline, and "Simulate the rest" plays weeks in order with new injuries that carry forward and move lines (starter values in `VAL`). An Injuries tab lists who's out. A small ⟲ button next to the season switch replays any season from 2006–2025 (`nfl-history/<year>.json`, built once by `scripts/build_history_seasons.py`), with that year's playoff format and season length, jumping in at any week; picked games reveal the real result. "Share" makes a PNG of the playoff picture or bracket (drawn on a canvas) for the phone share sheet, or copies a link. Standings show z/y/x/e marks (clinched #1 seed / division / playoff spot / eliminated) that only appear when certain under worst-case outcomes. Friends can make a username + password account (no email) to auto-save their work and keep named scenarios; this uses `pp_*` functions in the `sethmitzel-polls` Supabase project (see `sql/playoff-predictor-accounts.sql`). Logos load from ESPN's image server, with colored badges as a fallback.
- `blog.html` — blog. To add a post, copy a `<article class="post">` block in `blog.html`, newest first.
- `styles.css` — navy, blue, and white theme. Navy matches the SCM monogram. Fonts are DM Serif Display (headlines and logo) and Instrument Sans (reading text).
- `favicon.png` — the SCM monogram (browser tab icon). `monogram.png` is a trimmed copy used in the header.
- `CNAME` — custom domain: sethmitzel.com.

## Links
- Sales Tax Calculator: https://sales-tax-ledger.lovable.app
- Mortgage Calculator (Mortgage Mastery, Replit): https://mortgage-mastery--sethmitzel.replit.app
- YouTube: https://www.youtube.com/@sethmitzelextras (SethMitzelExtras — his extras/random videos channel).
- `projects.js` is no longer used — the home-page list is written directly in `index.html`, so it's easy to edit by hand.

## Editing
Change the list, nav, or text by editing the HTML files directly and pushing to `main`. Bump the `?v=` number on the `styles.css` link when you change the theme, so visitors' browsers pick up the new version instead of a cached one.

## Custom domain (not bought yet)
Cheapest: Spaceship, $9.48 first year, then $10.68/year. Point it at GitHub Pages and turn on Enforce HTTPS.
