# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-076 Open-world Bismarck: gray mile at Southport and the river, behind ?city=1

- Status: **paused** · level: advanced · owner: claude · branch: `task/T-076`
- Files: `scripts/bay-city/**`, `billionaire-list/bay2/city/**`, `billionaire-list/bay2/bay2.js`, `billionaire-list/bay2/index.html`, `scripts/billionaire-places/bay2/main.js`, `scripts/billionaire-places/bay2/cfg.js`, `scripts/billionaire-places/bay2/index.html`, `scripts/billionaire-places/boat.js`, `scripts/billionaire-places/check-build.mjs`
- Checks: 36eabde7b23f · 2027-01-02T11:23Z · file check passed (173 files), sibley bay build passed
- Review: none

**Last entry: 2027-01-02T11:27Z · claude · paused**

- Done: Gray mile at Southport, the river from the footbridge, streaming, and the bay leaving and returning, all behind ?city=1. 151 game tests pass, every list of bay shapes came back identical. Mac, High: car 5.5 ms typical and 8.7 slowest 5 percent, boat 6.4 and 9.2, page memory about 1.75 GB at the bay and 0.95 GB at Southport
- Still open: Freezes over 50 ms. Memory clean-ups stopped the picture 2 to 17 s on the way back, measured in a hidden browser pane. The live game does it too, 0.6 and 2.5 s there. Measure with the page in front. One page crash on a return while two test scripts overlapped, not seen in two clean round trips
- Test results: 36eabde7b23f · 2027-01-02T11:23Z · file check passed (173 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/city/-10_-10.bin, billionaire-list/bay2/city/-10_-11.bin, billionaire-list/bay2/city/-10_-12.bin, billionaire-list/bay2/city/-10_-13.bin, billionaire-list/bay2/city/-10_-4.bin, billionaire-list/bay2/city/-10_-5.bin, billionaire-list/bay2/city/-10_-6.bin, billionaire-list/bay2/city/-10_-7.bin, billionaire-list/bay2/city/-10_-8.bin, billionaire-list/bay2/city/-10_-9.bin, billionaire-list/bay2/city/-11_-10.bin, billionaire-list/bay2/city/-11_-11.bin, billionaire-list/bay2/city/-11_-12.bin, billionaire-list/bay2/city/-11_-8.bin, billionaire-list/bay2/city/-11_-9.bin, billionaire-list/bay2/city/-1_-15.bin, billionaire-list/bay2/city/-1_-16.bin, billionaire-list/bay2/city/-1_-17.bin, billionaire-list/bay2/city/-1_-18.bin, billionaire-list/bay2/city/-1_-19.bin, billionaire-list/bay2/city/-1_-20.bin, billionaire-list/bay2/city/-1_-21.bin, billionaire-list/bay2/city/-1_0.bin, billionaire-list/bay2/city/-1_1.bin, billionaire-list/bay2/city/-1_2.bin, billionaire-list/bay2/city/-2_-14.bin, billionaire-list/bay2/city/-2_-15.bin, billionaire-list/bay2/city/-2_-16.bin, billionaire-list/bay2/city/-2_-17.bin, billionaire-list/bay2/city/-2_-18.bin, billionaire-list/bay2/city/-2_-19.bin, billionaire-list/bay2/city/-2_-20.bin, billionaire-list/bay2/city/-2_-21.bin, billionaire-list/bay2/city/-2_0.bin, billionaire-list/bay2/city/-2_1.bin, billionaire-list/bay2/city/-2_2.bin, billionaire-list/bay2/city/-3_-1.bin, billionaire-list/bay2/city/-3_-14.bin, billionaire-list/bay2/city/-3_-15.bin and 133 more
- Next step: Seth drives it and decides. Then measure the return with the page visible

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

### T-061 Sibley Bay: blackjack is played on the table with real cards

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-061`
- Files: `scripts/bay-boathouse/den.js`, `scripts/bay-boathouse/felt.js`, `scripts/bay-boathouse/cards.js`, `scripts/bay-boathouse/panel.js`, `scripts/bay-boathouse/cards/**`, `scripts/billionaire-places/bay2/seating.js`, `scripts/billionaire-places/bay2/hud.js`, `scripts/bay-boathouse/denlight.js`, `scripts/bay-boathouse/tests/**`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `billionaire-list/bay2/real/boathouse/deck.webp`, `billionaire-list/bay2/real/LICENSES.md`
- Checks: 6c2b2f0a2003 · 2026-12-31T21:13Z · file check passed (16 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T21:13Z · claude · complete**

- Done: Blackjack is played looking down at a printed felt: 52 detailed faces, cards slide from the shoe and turn over, chips in the circle, counts beside each hand, one slim row of buttons with keys. The corner box is gone. The table is drawn sharper while seated and put back on leaving. Played at desktop and phone size, all seats, split, double, bust, on low graphics in the real map.
- Still open: showCards in room.js is no longer used for drawing (T-060 holds that file); it can be trimmed later. Frame rate on Seth's ThinkPad not measured.
- Test results: 6c2b2f0a2003 · 2026-12-31T21:13Z · file check passed (16 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/LICENSES.md, billionaire-list/bay2/real/boathouse/deck.webp, scripts/bay-boathouse/cards.js, scripts/bay-boathouse/cards/faces.mjs, scripts/bay-boathouse/cards/sheet.py, scripts/bay-boathouse/den.js, scripts/bay-boathouse/denlight.js, scripts/bay-boathouse/felt.js, scripts/bay-boathouse/panel.js, scripts/bay-boathouse/tests/cards.test.mjs, scripts/bay-boathouse/tests/runtime.test.mjs, scripts/billionaire-places/bay2/hud.js, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/seating.js
- Next step: Merge (Seth said push live) and check the live page

### T-059 Sibley Bay: a separate gambling room behind the Boathouse

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-059`
- Files: `scripts/bay-boathouse/**`, `scripts/billionaire-places/hero.js`, `scripts/billionaire-places/bay2/boathouse.js`, `scripts/billionaire-places/bay2/scene.js`, `scripts/billionaire-places/bay2/inside.js`, `scripts/billionaire-places/bay2/seating.js`, `scripts/billionaire-places/bay2/look/rooms.py`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`
- Checks: 091f311ccd49 · 2026-12-31T20:43Z · file check passed (16 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T20:43Z · claude · complete**

- Done: Listed the page and build files on the task; no code change.
- Still open: nothing
- Test results: 091f311ccd49 · 2026-12-31T20:43Z · file check passed (16 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/bay-boathouse/den.js, scripts/bay-boathouse/denlight.js, scripts/bay-boathouse/layout.mjs, scripts/bay-boathouse/panel.js, scripts/bay-boathouse/room.js, scripts/bay-boathouse/tests/layout.test.mjs, scripts/bay-boathouse/tests/runtime.test.mjs, scripts/billionaire-places/bay2/boathouse.js, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/inside.js, scripts/billionaire-places/bay2/look/rooms.py, scripts/billionaire-places/bay2/scene.js, scripts/billionaire-places/bay2/seating.js, scripts/billionaire-places/hero.js
- Next step: Merge (Seth said push live) and check the live page

### T-057 Sibley Bay Boathouse practice gaming room and photo-referenced dealer

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-057`
- Files: `scripts/bay-boathouse/**`, `scripts/billionaire-places/bay2/inside.js`, `scripts/billionaire-places/bay2/seating.js`, `scripts/billionaire-places/bay2/hud.js`, `billionaire-list/bay2/real/boathouse/**`, `billionaire-list/bay2/real/LICENSES.md`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `.tasks/T-031.md`
- Checks: 14883979d3a1 · 2026-12-31T19:46Z · file check passed (23 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T19:46Z · codex · complete**

- Done: Corrected only the invalid legacy task level basic to routine on completed T-031; no change to Claude's code, ownership, completion status or logs. Repository-wide metadata check passes, file and bundle checks pass, 19 gameplay/placement/runtime tests and five model imports previously passed on identical game code.
- Still open: Full visual walkthrough and measured FPS were not possible; source and game code unchanged from verified v145. Claude's unmerged branches remain intact.
- Test results: 14883979d3a1 · 2026-12-31T19:46Z · file check passed (23 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/LICENSES.md, billionaire-list/bay2/real/boathouse/bartender.glb, billionaire-list/bay2/real/boathouse/blackjack-dealer.glb, billionaire-list/bay2/real/boathouse/blackjack-table.glb, billionaire-list/bay2/real/boathouse/gaming-stool.glb, billionaire-list/bay2/real/boathouse/slot-cabinet.glb, scripts/bay-boathouse/batch.mjs, scripts/bay-boathouse/games.mjs, scripts/bay-boathouse/layout.mjs, scripts/bay-boathouse/panel.js, scripts/bay-boathouse/rng.mjs, scripts/bay-boathouse/room.js, scripts/bay-boathouse/tests/asset-load.mjs, scripts/bay-boathouse/tests/games.test.mjs, scripts/bay-boathouse/tests/layout.test.mjs, scripts/bay-boathouse/tests/runtime.test.mjs, scripts/bay-boathouse/wallet.mjs, scripts/billionaire-places/bay2/hud.js, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/inside.js, scripts/billionaire-places/bay2/seating.js
- Next step: Merge after GitHub CI is green; verify release.
