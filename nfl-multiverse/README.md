# NFL Multiverse · 2026

Serve the site root over HTTP with `python3 -m http.server 3000`. Open
`/nfl-multiverse/`. No build step, API keys or account are required.

- The dashboard advances through the season using a module worker. Use **New season** to enter a seed. One checkpoint is retained in IndexedDB per browser profile. Starting another season replaces it after confirmation.
- The scheduled workflow uses Python 3.12 and Node 22. Run `python3 scripts/multiverse.py` at the site root to rebuild from public sources. A missing game, incomplete box or missing team fails the build. Set `NFL_CACHE` to a local directory of CSVs for repeatable offline runs. A normal run uses fresh downloads.
- **Update to today** loads the most recent published complete week. Bye-week rosters carry forward. The staff file has its own update date. A manual local checkpoint stays pinned to its original data.
- Run `node nfl-multiverse/test.mjs` to simulate the remaining schedule twice and replay 24 independent full seasons with fixed seeds. Tests check score and player reconciliation, preservation of actual results, reproducibility, standings, reseeding, honors, voting totals, alternates and MVP profiles. Replay averages must stay within the observed annual ranges from 2021–25. Upsets compare entering win percentages from Week 5. These are distribution checks using current rosters and current team tendencies, not forecasts or independent out-of-sample backtests.
- Optional browser checks use Python Playwright and Chromium. With the local server running, run `python3 scripts/test_multiverse_ui.py`. It uses fresh browser contexts at four widths.
- Pro Bowl voting follows Week 16, All-Pro follows Week 18, and the conference championships trigger other awards and Pro Bowl replacements. A separate ballot follows the Super Bowl. Third-team All-Pro is a simulator addition. Community honors are fictional. The model approximates voter preferences, health, clock management and coaching effects. It does not yet include a transaction engine or multiyear player development.

## Sources

Schedules from [nfldata](https://github.com/nflverse/nfldata), weekly and historical player/team statistics, rosters, depth, injuries, snap counts, draft records and possession times from [nflverse](https://github.com/nflverse/nflverse-data/releases) including Pro Football Reference data. See [nflverse licensing](https://nflverse.nflverse.com/) for attribution and upstream sources. Logos are the original NFL team marks served by ESPN at `https://a.espncdn.com/i/teamlogos/nfl/500/{code}.png`, including lar and wsh. They remain the property of their respective owners. Staff data comes from the site's Coaching Staff Builder. Team codes and tiebreakers are adapted from the Playoff Predictor without importing its UI or account state.
