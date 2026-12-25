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

After the Super Bowl, select **Enter offseason**. Step through the coaching carousel, retirements, contracts, free agency, draft, undrafted signings and camp. **Draft room** lets you paste rankings or upload a Name,College CSV before the draft, make any selection, skip ahead to one team’s turn or let teams pick. **Mock draft** (`mock.mjs`) runs on a copy at any point before the draft, so it never changes the universe. **Sim seasons** advances through the intervening stages automatically. History lets you browse completed seasons. Keep using the same browser and origin to access your local save.

Annual cap figures come from [Over The Cap via nflverse](https://github.com/nflverse/nflverse-data/releases/tag/contracts). The app marks estimated deals, including cases where only total value and guarantees are available. Missing dead money from earlier transactions, incentives, void years, compensatory formulas, future cap growth, waiver decisions and IR handling can affect results. Traded 2027 and 2028 picks come from Wikipedia’s draft pages ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)). Check the pick transfer date in the draft room. Later transactions and conditional obligations may be missing.

College data comes from [SportsDataverse cfbfastR-data](https://github.com/sportsdataverse/cfbfastR-data) via CollegeFootballData under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The build filters 2026 rosters to FBS players, joins by athlete ID and aggregates production for ranking. The 2027 class uses scouting rankings and declaration tags from [Drafttek’s public big board](https://www.drafttek.com/2027-NFL-Draft-Big-Board/Top-NFL-Draft-Prospects-2027-Page-1.asp), credited in the draft room and refreshed by `scripts/multiverse_draft.py` until the real draft starts. `draft-2027.json` keeps the last good copy. Players reported as returning to school are listed in that script and move to 2028. The 2028–30 boards are model rankings. Generated classes start in 2031. No college API key is required.

From the repository root, install DuckDB with `python3 -m pip install duckdb==2.0.1` and run `python3 scripts/multiverse_league.py` after rebuilding season.json. The same NFL_CACHE setting works here. Run the following in addition to the single-season suite with Node 22.12 or later.

- `node nfl-multiverse/league.test.mjs` checks dollar conservation through a restructure and trade, 2027 opponents and venues against the Predictor, board import, manual picks and reproducible weekly simulation.
- `node nfl-multiverse/multiyear.test.mjs` runs a continuous seeded league for 20 full seasons after 2026. It checks schedules, roster sizes, cap compliance, injury counts, retirement ages, round-level draft outcomes, awards and statistical leaders. Historical exits use last observed participation as a proxy for retirement. A passing run checks the tested ranges for that seed. It cannot establish the accuracy of each individual transaction or career.

## Directing the league

- **Events** opens the editor for immediate changes and future locks. Use the player, team and game shortcuts to preselect a subject. A common command such as “Burrow gets traded to the Vikings for 3 firsts this offseason” pre-fills the same review form. The Master AI Box can split a sentence into linked events. Each review accepts up to 20 events. You can add further batches at any time. Always check the year, destination, picks and player before confirming. The published configuration runs locally.
- Use **Force trade** to override trade valuation and apply cap adjustments. Reported cap splits and projections have the limitations described above. The trade form currently supports one player on each side and multiple picks from the acquiring team.
- **Universes** provides local timelines and Playoff Predictor sign-in. Sign in before creating the timeline you intend to sync. Choose **Save to cloud** once for that universe to opt into automatic updates. Load it on your other device from the cloud list. Guest saves stay local. The Predictor's private, RLS-enabled account service stores the seed, data hashes, timeline commands and metadata. Local checkpoints include the results. Opening a cloud save replays its commands in the worker. New snapshots retain previous assets by SHA-256. Use one device at a time. The client checks for a changed revision before saving but the Predictor RPC has no atomic compare-and-swap.
- **Rewind & branch** replays the command history to the chosen completed week, including locks entered by then. The parent keeps its original history. **Undo** and **Redo** recalculate later results on the current timeline. Use a branch first if you want to compare a score change with an untouched copy. Pre-upgrade saves use their current local checkpoint as the earliest branch point.
- Run `node nfl-multiverse/control.test.mjs` for trades, locks, scoring, undo and deterministic branch tests. `python3 scripts/test_multiverse_controls.py` tests phone and desktop flows using an isolated simulated Supabase backend. No production account is created.

## Master AI Box and box scores

- **Master AI Box** is on the dashboard and in the header. Type an outcome in plain words, such as “Jordan Addison has 1,300 receiving yards, 15 touchdowns and wins Offensive Player of the Year”. The plan appears as you type. **Make it happen** applies it on the same page, with **Undo** and a button that plays through that season. Everything runs in the browser by matching wording (`phrases.mjs`, `templates.mjs`, `moves.mjs`, `commands.mjs`). No AI model is called.
- One sentence can hold several moves: “Puka Nacua signs with the Raiders and the Raiders draft Charlie Becker”. Named prospects can be drafted by a club, in a round or at a pick, and the club trades up when it has no suitable pick. Missing contract terms and trade prices get realistic values. A player under contract elsewhere moves in the coming offseason unless you add “right now”. When only part of a sentence makes sense, the box says which part it missed and offers to do the rest.
- **Optional AI fallback, off by default.** `translate.mjs` can send a sentence the box can’t read to the `nfl-multiverse-ai` Edge Function (`supabase/functions/nfl-multiverse-ai/index.ts`). The reply is a list of plain steps that the same rules read and check. To turn it on, run `sql/nfl-multiverse-ai.sql`, set `ANTHROPIC_API_KEY` and `MV_MODEL`, deploy the function without JWT verification, then put its URL in `address` in `translate.mjs`. This replaces the older Cloudflare helper in `scripts/multiverse-helper`, which the box no longer uses.
- `node nfl-multiverse/plain.test.mjs` checks everyday sentences and plays a named draft pick through a full offseason. `node nfl-multiverse/ai.test.mjs` checks the function’s limits with a stand-in service.
- Season totals cover passing, rushing, receiving, catches, sacks, interceptions and tackles. Team records work the same way (“The Vikings go 14-3”). `stat-goals.mjs` steers each game so the season finishes on the exact number, or at or above it for “at least”. Teammates, opponents and scores move with it so box scores still balance. Goals that can’t fit in the games left move to the next season unless the sentence names a season. A later manual box score edit can still change a total.
- Relative year 1 is the current league season. An offseason belongs to the upcoming draft year. A draft lock uses the club’s first available pick of the specified round and a matching prospect on the board. Follow-up commands can refer to that rookie. The preview identifies proposed dates, injury lengths and picks. Commands without an unambiguous interpretation may require the guided editor.
- **Scores → matchup → Edit score & box score** opens a completed game, including a real result in the original snapshot. Change either score, time of possession, overtime or individual stat lines. Use the team and category selectors to change several groups before reviewing. The editor balances connected statistics and proposes scoring adjustments where necessary. The data source can contain points outside individual stat lines, such as two-point conversions. The model retains those scoring differences when the final is inferred from stats.
- Saving replays subsequent weeks and seasons, including standings, awards and playoffs. The source dataset is unchanged. If a correction would eliminate a locked champion or invalidate an edited playoff matchup, resolve the other edit first. Undo and redo are in **Events**. For a future matchup use **Set score**, then edit the generated stat lines once the game is played.
- `node nfl-multiverse/phase5.test.mjs` validates command parsing, ambiguity, worker safeguards, linked rookie events and stat corrections. Run `python3 scripts/test_multiverse_master.py` against a local server for browser coverage. See [optional Worker setup](../scripts/multiverse-helper/README.md) for the disabled external fallback.

## History and connected tools

- **History** shows the 1999–2025 seasons alongside this timeline. Select a year for standings, the first round and available awards. **Open** enters an archived season. Return to the live season before making new timeline changes.
- **Records** tracks ten regular-season categories for games, seasons and careers. NFL marks use all-time baselines through 2025, with representative holders for ties. Franchise records and team histories cover the nflverse weekly era from 1999. The [retired numbers reference](https://en.wikipedia.org/wiki/List_of_NFL_retired_numbers) is a 2026 snapshot. See history-rules.mjs for the year-specific lists and [Hall eligibility rules](https://www.profootballhof.com/hall-of-famers/selection-process/).
- Career lines combine available nflverse statistics for the opening player pool, historical roster rows from 2010, injury reports from 2018, historical contract cash and generated seasons. The cash total uses available annual rows including the current contract year. It may omit payments or overstate amounts for partial seasons. Historical awards rely on draft-file counts and MVP history. Rings use roster membership. Career leaders compare players in the universe. Earlier retirees can hold real records without being playable.
- Each simulated Hall class is announced after the conference championships. Selection uses a seeded model of career production, recognition, longevity and waiting time. The candidate pool supplements simulated retirements with historical draft records, head coaches and a limited contributor list. The slate, votes and odds are estimates. The history worker indexes compressed archives separately from saves. A changed archive digest invalidates the cached history.
- **Universes → Start from Predictor** reads on-device picks or a signed-in scenario into a fresh universe. Current real finals stand. Matchups use team IDs, including 2027 place slots and conditional playoff picks. Complete supported scores are carried over. Explicit edits win. **Scores → Open in Playoff Predictor** sends a copy of this season to a private, editable replay in the same tab. Replay changes are temporary. Your normal Predictor saves remain separate.
- **Teams → Import staff** reads a local or saved Staff Builder board. Review the hires before confirming. Specified leadership roles replace incumbents. When the board includes assistants, that group is replaced too. Displaced coaches stay in Former coaches. Undo imports in Events.
- Rebuild the fixed historical dataset with `python3 scripts/multiverse_history.py` (same DuckDB dependency and optional NFL_CACHE). Run `node nfl-multiverse/phase6.test.mjs` and `python3 scripts/test_multiverse_history.py` for the historical data and cross-tool flows. The continuous multi-year test also reconstructs 21 archived seasons and checks class sizes, eligibility dates and duplicate inductions.

## Phase 7 · Players and league behavior

Open Players to search by name, team or position, or select a player's name anywhere in the game. The profile header shows the official NFL headshot, biographical details and career honors. Overview has the season line with league ranks, the five latest games and career tables for the player's position. Stats lists every category as totals or per game, with playoffs separate. Game log is a table for any season with totals and per-game averages. It covers the current season, seasons archived in this universe and pre-2026 nflverse entries. Game results link to full box scores only for seasons in the universe. Headshot paths are in `headshots.json`, which `scripts/multiverse_headshots.py` refreshes from the nflverse roster file. The photos load from the NFL’s image server and belong to the NFL. Players without one, including simulated draftees, show the team mark or position. The earlier Wikimedia cutouts in `portraits/` are no longer shown.

Games played come from `appearances.gz`. It counts games with a snap since 2013. Earlier seasons count games with a recorded statistic, so they can run low, and linemen have no count. A plus sign marks a career total with a missing season. Rebuild it with `python3 scripts/multiverse_appearances.py`.

Pro Bowl and AP All-Pro years since 2005 come from `honors.json`, built from Wikipedia's yearly pages ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)). They include undrafted players. Totals match the draft-file counts for the drafted players the two sources share. Hall of Fame scoring still uses the draft-file counts, so elections in existing timelines do not change. Rebuild with `python3 scripts/multiverse_honors.py /path/to/cache`.

The historical builder writes one compressed file per available season under logs. Run `node nfl-multiverse/phase7.test.mjs` to reconcile regular season and playoff entries to the career archive, check PNGs and test linked scenarios. Run `python3 scripts/test_multiverse_cards.py` with the local server running for mobile and desktop flows.

Model 7 is retained for existing universes. Older universes and branches keep their existing model for reproducible replays. Model 7 weighs starting opportunities, injuries, aging starters, draft investments and playoff windows in roster decisions. These weights are modeling assumptions. The annual league simulations check league-wide distributions. Individual decisions can still be unrealistic. Week recaps use only results through that week for streaks and season highs. The offseason report groups moves from the transaction log.

## Model 8 · Play-by-play simulation

Choose **New season** to use the new engine. The dashboard identifies the active model as Play-by-play or Classic. Original save data and the pinned model travel with branches. The snapshots directory holds earlier data for linked saves.

Open Game center after an unedited simulation for third and fourth down conversions, the longest successful field goal, and scoring lines. Explicit score locks use a constrained box score because the final is already known. A two-point conversion is credited to the quarterback as a team conversion proxy. The game does not retain full play logs. An in-game quarterback exit after a sack affects the rest of that game. The weekly injury model handles longer absences separately.

The browser worker loads compact fitted coefficients and empirical distributions once. Weighted player selection uses cumulative weights per matchup. No remote inference service is involved. Field position, downs, game clock, passing depth, blocking, coverage, rushing, kicking, and fourth-down decisions affect outcomes. Coach fourth-down preferences use historical data where available. Scheme variation, late clock management, special teams, offseason growth, injury risk, and offer adjustments remain approximations. Penalty totals are sampled separately and do not change field position. The simulator does not model every NFL rule.

### Offline verification

Run the existing test suite and these additional checks from the site root.

- `node nfl-multiverse/compatibility.test.mjs` compares a model 7 replay with the pre-release game digest and checks conversion edits and quarterback availability.
- `node nfl-multiverse/accuracy.test.mjs` tests all supported locked scores and runs 24 complete regular schedules. Use SEASONS and START to vary the sample and seed range.
- `node nfl-multiverse/validate-seeds.mjs /path/to/wasm /path/to/games.csv` uses the [nflseedR clinching engine](https://github.com/nflverse/nflseedR/releases/tag/wasm-latest) and [nfldata](https://github.com/nflverse/nfldata/blob/master/data/games.csv). Use the JS wrapper, clinching.js and clinching.wasm from the same release. Verified with version 2.1.0. This checks 70 historical seeds across 2021–25. It does not exercise every theoretical tiebreak.

For training, install pandas, NumPy, scikit-learn and optionally nflreadpy and pyarrow. Run `python scripts/train_multiverse.py` to load [nflfastR](https://github.com/nflverse/nflfastR) plays using [nflreadpy](https://github.com/nflverse/nflreadpy), or supply a cache directory with [nflverse play-by-play CSVs](https://github.com/nflverse/nflverse-data/releases/tag/pbp) named 2021.gz through 2025.gz. Model 8 used cached CSVs. The script trains on 2021–24 and checks 2025 Brier scores against constant-rate baselines. Preserve published coefficients for replay and assign a new model version for future changes.

For the independent fourth-down comparison, install rdata and save the [nfl4th precomputed data](https://github.com/nflverse/nfl4th/releases/download/nfl4th_infrastructure/pre_computed_go_boost.rds) as go.rds in the cache. Run `python scripts/validate_multiverse.py /path/to/cache > /tmp/reference.json` followed by `node nfl-multiverse/accuracy.test.mjs /tmp/reference.json`. This compares the tendency to go for it in situations where nfl4th strongly favors or disfavors the decision. It does not optimize play calls for win probability.

### December 2026 validation

The 2026 Week 14 snapshot was replayed over 1,000 regular schedules, in four batches of 250 starting at seeds 0, 250, 500 and 750. The historical reference covers 1,359 regular-season games in 2021–25. The full simulation was tuned against historical ranges. This measures statistical realism. It does not establish the accuracy of future game predictions.

| Per team per game unless specified       | Historical | Simulation |
| ---------------------------------------- | ---------: | ---------: |
| Points                                   |      22.51 |      22.61 |
| Gross passing yards                      |     234.66 |     230.07 |
| Rushing yards                            |     117.23 |     114.09 |
| Sacks taken                              |       2.41 |       2.39 |
| Interceptions thrown                     |       0.76 |       0.77 |
| Completion rate                          |     64.62% |     64.54% |
| Field goals made per attempt             |     85.13% |     84.14% |
| Home win share with half credit for ties |     54.08% |     55.04% |

## Model 9 · Coaching hires

New universes use the revised hiring rules. Existing timelines apply them to new commands and preserve the original rules for previously recorded commands. After the Super Bowl, select **Enter offseason → Coaches**. The report shows the latest head coach and coordinator appointments, previous jobs and reasons. The Moves tab records exits, promotions and assistant hires. Explicit staff edits and imports still allow custom choices.

Automated head coaching searches prioritize NFL offensive and defensive coordinators, including internal promotions, and recent former NFL head coaches. Strong special teams coordinators can compete. A direct college hire must be a current college head coach with at least three NFL seasons, three college head coaching seasons and NFL experience within ten years. College coordinators enter through assistant jobs. Interim replacements come from the staff when possible. Head coaches have more job security in their first year, after strong seasons and in the playoffs.

The scoring model uses regular-season offensive and defensive points with adjustments for return scores. Special teams uses field goals relative to attempts, punts inside the 20 and return touchdowns. Those rankings, career length, staff connections and interview variation are approximations. The model does not know contract terms or actual coaching interest. The game labels fictional assistant coaches when it needs additional staff.

The profile builder combines the site's Staff Builder histories with [nflverse opening-game coaching data](https://github.com/nflverse/nfldata/blob/master/data/games.csv). Run `python scripts/build_coach_profiles.py /path/to/games.csv` from the repository root to regenerate profiles for a future model release. Names and source coverage can be incomplete. Preserve this release's frozen profiles for replays.

Run `node nfl-multiverse/coaching.test.mjs` to verify hiring sources, staff uniqueness, manual overrides, interim replacement, deterministic replay and staffing across 290 offseason scenarios. The stress test rotates a completed schedule between teams for five 50-year runs. The separate multiyear test plays full seasons. Run `python scripts/test_multiverse_hiring.py` against the local server to check the hiring report and persistence on mobile and desktop.

## Model 10 · Coordinator game plans

The team page lists coordinator tendencies from [nflverse 2026 play-by-play](https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_2026.csv.gz) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Rebuild with `python scripts/build_playbooks.py play_by_play_2026.csv.gz` from the repository root. The builder uses regular season weeks 1–14 and the game's opening staff. Changes to the upstream file can change these estimates.

Pass over expectation, sacks per opposing dropback and kicks versus punts from the opposing 35–45 outside the final two minutes of each half are team proxies. Personnel, game circumstances and other coaches also influence them. Each sample is shrunk toward the league mean. Coaches without a sample get a stable simulated style for each role. These are gameplay assumptions, not measured individual effects.

During 2026 only changes from the initial staff adjust team form. From 2027 onward the coordinator's own style applies. The offensive shift is capped at three percentage points per play. Defensive pressure trades off against coverage. Discretionary kick range can shift up to two yards. Older timelines retain previous outcomes on replay and use these rules for new play-by-play commands.

Run `node nfl-multiverse/playbook.test.mjs` to isolate each role with 1,200 pairs of games per coordinator comparison.

## Model 11 · Coach development and scheme fit

Open Teams and select a club to see each head coach and coordinator's simulated rating, most recent review, roster fit and position teaching strengths. The game starts coaches at 70 and caps ratings at 55–85. Their ratings follow them across clubs and roles. These are game assumptions, not real NFL grades.

The offseason reviews regular-season games before the carousel. Wins and losses drive head coach changes. Scoring production or prevention drives offense and defense, excluding defensive and return touchdowns and safeties. Kicks, punts inside the 20 and return touchdowns drive special teams. Each review moves the rating up to four points with a pull toward 70. A short stint has less weight. Opening imported results use the snapshot staff. Later simulated games track who coached each team. Older saves with missing game assignments fall back to the staff on file.

Players receive a bounded development adjustment based on appearances with each coach, prior ratings and stable simulated coordinator teaching traits by position. It is capped at 0.85 overall points before rounding and scaled to 45% from year five on. Existing player potential, workload, injury, breakout and age effects still apply.

Fit compares likely starters in passing vs. rushing, pressure vs. coverage and kicking vs. punting. It affects coordinator selection among eligible candidates and has a limited effect on offensive efficiency, defensive resistance and field goals. The unchanged 2026 staff uses existing opening form. Older commands replay with their original rules. New commands enable development, with game effects for play-by-play saves.

Run `node nfl-multiverse/coaching-growth.test.mjs` to check midseason staff changes, progression limits, mentoring, mixed-version replay, hiring and 1,500 matched game pairs isolating offensive fit. Run `python scripts/test_multiverse_ui.py` against a local server using MULTIVERSE_URL to test team pages and multi-season play.

## Model 12 · Late-game tactics and the ratings ceiling

New universes play the fourth quarter by score and clock. Trailing teams throw more, hurry and go for it more often. Leading teams run, gain less and drain the clock, while the defense spends timeouts. A tied or narrowly trailing team already in range runs the clock down and kicks. Some coaches go for two when down 14 or for the win in the last two minutes. The tendencies come from nflverse play-by-play for 2023–25. The size of each effect was then tuned to final margins. Onside kicks are not modeled.

This model also corrects possession after a defensive touchdown. Earlier models gave the ball back to the team that had just scored. Form varies more by day, for each team and for both teams together. From 2027 on, each club also has a season-long swing for effects that ratings miss, and elite receivers draw more targets.

Player gains shrink near the top of the scale. Under model 11 the number of active players rated 90 or higher grew from 43 to about 175 within eight years. It now stays between roughly 45 and 70.

Older timelines replay with their original rules. New commands in them use model 12.

| Regular season                | 2021–25 | Model 11 | Model 12 |
| ----------------------------- | ------: | -------: | -------: |
| Decided by 3 or fewer         |   25.2% |    19.9% |    24.4% |
| Decided by 8 or fewer         |   53.5% |    46.4% |    53.4% |
| Decided by 17 or more         |   26.1% |    26.5% |    24.4% |
| Overtime                      |    6.1% |     5.3% |     6.5% |
| Ties                          |   0.29% |    0.66% |    0.45% |
| Correlation of the two scores |   −0.04 |    −0.17 |    −0.08 |

Both simulation columns use 200 replays of the 2026 schedule from the Week 15 snapshot. The model was tuned to these figures, so they show realism and not forecasting skill. Its average margins spread slightly wider than betting lines, so favorites remain a little too strong.

Run `node nfl-multiverse/realism.test.mjs` to replay a frozen model 11 universe through an offseason and check game shapes and the ratings ceiling.

## Model 13 · Coordinator career paths

Offensive coordinators now come mainly from quarterbacks coaches, pass game coordinators, receivers and tight ends coaches, and former coordinators. Defensive coordinators come mainly from pass game coordinators, defensive backs and linebackers coaches, and former coordinators. Defensive assistants with a shared title such as Pass Game Coordinator no longer become offensive coordinators. Coaches with eight or more seasons as a head coach do not return as coordinators.

Earlier models filled about four in five open assistant jobs from college staffs. Most now go to NFL coaches who are out of work, and about one in six goes to a college coach. Direct college head coaching hires were already rare, at about 1 to 2 percent of openings, and that rule is unchanged. The hiring weights are assumptions, not fitted to a dataset of real hires.

This model also refreshes ratings every week. Before, a serious injury could make a long jump differ slightly from playing the same weeks one at a time. Older timelines replay with their original rules, and new commands in them use model 13.
