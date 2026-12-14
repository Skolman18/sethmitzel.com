# NFL Multiverse · 2026

Serve the site root over HTTP with `python3 -m http.server 3000`. Open
`/nfl-multiverse/`. No build step, API keys or account are required.

- The dashboard advances through the season using a module worker. Use **New season** to enter a seed. Each universe retains its own checkpoint in IndexedDB. Starting another season keeps your existing timelines.
- The scheduled workflow uses Python 3.12 and Node 22. Run `python3 scripts/multiverse.py` at the site root to rebuild from public sources. A missing game, incomplete box or missing team fails the build. Set `NFL_CACHE` to a local directory of CSVs for repeatable offline runs. A normal run uses fresh downloads.
- **Update to today** loads the most recent published complete week. Bye-week rosters carry forward. The staff file has its own update date. A manual local checkpoint stays pinned to its original data.
- Run `node nfl-multiverse/test.mjs` to simulate the remaining schedule twice and replay 24 independent full seasons with fixed seeds. Tests check score and player reconciliation, preservation of actual results, reproducibility, standings, reseeding, honors, voting totals, alternates and MVP profiles. Replay averages must stay within the observed annual ranges from 2021–25. Upsets compare entering win percentages from Week 5. These are distribution checks using current rosters and current team tendencies, not forecasts or independent out-of-sample backtests.
- Optional browser checks use Python Playwright and Chromium. With the local server running, run `python3 scripts/test_multiverse_ui.py`. It uses fresh browser contexts at four widths.
- Pro Bowl voting follows Week 16, All-Pro follows Week 18, and the conference championships trigger other awards and Pro Bowl replacements. A separate ballot follows the Super Bowl. Third-team All-Pro is a simulator addition. Community honors are fictional. The model approximates voter preferences, health, clock management and coaching effects.

## Sources

Schedules from [nfldata](https://github.com/nflverse/nfldata), weekly and historical player/team statistics, rosters, depth, injuries, snap counts, draft records and possession times from [nflverse](https://github.com/nflverse/nflverse-data/releases) including Pro Football Reference data. See [nflverse licensing](https://nflverse.nflverse.com/) for attribution and upstream sources. Logos are the original NFL team marks served by ESPN at `https://a.espncdn.com/i/teamlogos/nfl/500/{code}.png`, including lar and wsh. They remain the property of their respective owners. Staff data comes from the site's Coaching Staff Builder. Team codes and tiebreakers are adapted from the Playoff Predictor without importing its UI or account state.

## Continuing into another season

After the Super Bowl, select **Enter offseason**. Step through the coaching carousel, retirements, contracts, free agency, draft, undrafted signings and camp. **Draft room** lets you paste rankings or upload a Name,College CSV before the draft, make any selection or let teams pick. **Sim seasons** advances through the intervening stages automatically. History lets you browse completed seasons. Keep using the same browser and origin to access your local save.

Annual cap figures come from [Over The Cap via nflverse](https://github.com/nflverse/nflverse-data/releases/tag/contracts). The app marks estimated deals, including cases where only total value and guarantees are available. Missing dead money from earlier transactions, incentives, void years, compensatory formulas, future cap growth, waiver decisions and IR handling can affect results. Check the pick transfer date in the draft room. Later transactions and conditional obligations may be missing.

College data comes from [SportsDataverse cfbfastR-data](https://github.com/sportsdataverse/cfbfastR-data) via CollegeFootballData under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The build filters 2026 rosters to FBS players, joins by athlete ID and aggregates production for ranking. The 2027–30 boards project eligibility and draft order. These are model rankings. Generated classes start in 2031. No college API key is required.

From the repository root, install DuckDB with `python3 -m pip install duckdb==2.0.1` and run `python3 scripts/multiverse_league.py` after rebuilding season.json. The same NFL_CACHE setting works here. Run the following in addition to the single-season suite with Node 22.12 or later.

- `node nfl-multiverse/league.test.mjs` checks dollar conservation through a restructure and trade, 2027 opponents and venues against the Predictor, board import, manual picks and reproducible weekly simulation.
- `node nfl-multiverse/multiyear.test.mjs` runs a continuous seeded league for 20 full seasons after 2026. It checks schedules, roster sizes, cap compliance, injury counts, retirement ages, round-level draft outcomes, awards and statistical leaders. Historical exits use last observed participation as a proxy for retirement. A passing run checks the tested ranges for that seed. It cannot establish the accuracy of each individual transaction or career.

## Directing the league

- **Events** opens the editor for immediate changes and future locks. Use the player, team and game shortcuts to preselect a subject. A common command such as “Burrow gets traded to the Vikings for 3 firsts this offseason” pre-fills the same review form. The local text shortcut understands a limited set of single events. Always check the year, destination, picks and player before confirming. No LLM is contacted.
- Use **Force trade** to override trade valuation and apply cap adjustments. Reported cap splits and projections have the limitations described above. The trade form currently supports one player on each side and multiple picks from the acquiring team.
- **Universes** provides local timelines and Playoff Predictor sign-in. Sign in before creating the timeline you intend to sync. Choose **Save to cloud** once for that universe to opt into automatic updates. Load it on your other device from the cloud list. Guest saves stay local. The Predictor's private, RLS-enabled account service stores the seed, data hashes, timeline commands and metadata. Local checkpoints include the results. Opening a cloud save replays its commands in the worker. New snapshots retain previous assets by SHA-256. Use one device at a time. The client checks for a changed revision before saving but the Predictor RPC has no atomic compare-and-swap.
- **Rewind & branch** replays the command history to the chosen completed week, including locks entered by then. The parent keeps its original history. **Undo** and **Redo** recalculate later results on the current timeline. For earlier score changes, branch before that game. Pre-upgrade saves use their current local checkpoint as the earliest branch point.
- Run `node nfl-multiverse/control.test.mjs` for trades, locks, scoring, undo and deterministic branch tests. `python3 scripts/test_multiverse_controls.py` tests phone and desktop flows using an isolated simulated Supabase backend. No production account is created.
