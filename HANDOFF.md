# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-058 Sibley Bay: the real country northwest of 48th and Washington, with its ditches

- Status: **active** · level: advanced · owner: claude · branch: `task/T-058`
- Files: `scripts/bay-northwest/**`, `scripts/bay-glenwood/build.js`, `scripts/bay-wild/**`, `scripts/bay-street/**`, `scripts/billionaire-places/bay2/meadows.js`, `scripts/billionaire-places/bay2/trail.js`, `scripts/billionaire-places/bay2/around.js`, `scripts/billionaire-places/bay2/cfg.js`, `scripts/billionaire-places/bay2/main.js`, `scripts/billionaire-places/bay2/split.js`, `scripts/billionaire-places/bay2/look/look.js`, `scripts/billionaire-places/bay2/look/block.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `billionaire-list/bay2/work.js`, `.tasks/T-056.md`, `.tasks/T-058.md`
- Checks: 3ca8c9fa9dbe · 2026-12-31T20:22Z · file check passed (19 files), sibley bay build passed
- Review: none

No log entry yet.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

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

### T-054 Sibley Bay: still days, windy days and wakes you can ride back over

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-054`
- Files: `scripts/bay-marine/**`, `scripts/billionaire-places/boat.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `billionaire-list/bay2/work.js`
- Checks: cf0fc8e01b50 · 2026-12-31T20:10Z · file check passed (10 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T18:27Z · claude · complete**

- Done: Merged main (v141 and v142) and rebuilt as v143; calm, wind and wake crossing re-tested on the combined build.
- Still open: Real frame rate not measured. Shopping, fishing, cars and Reduce Motion not re-tested.
- Test results: f6233af470c1 · 2026-12-31T18:27Z · file check passed (10 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/bay-marine/sea.js, scripts/bay-marine/surface.js, scripts/bay-marine/swell.mjs, scripts/bay-marine/swell.test.mjs, scripts/bay-marine/wake.mjs, scripts/bay-marine/wake.test.mjs, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/boat.js
- Next step: Seth looks at it, then push live.

### T-053 Sibley Bay: water that really rises and falls

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-053`
- Files: `scripts/bay-marine/**`, `scripts/billionaire-places/boat.js`, `scripts/billionaire-places/walk.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `billionaire-list/bay2/work.js`
- Checks: 3c0025096d96 · 2026-12-31T17:45Z · file check passed (9 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T17:45Z · claude · complete**

- Done: Water within 22 m of the player is a fine sheet that rises and falls with the boat and swim ripples plus a 5 cm wind swell; hulls ride it; foam lingers behind boats; more bow spray. Low graphics keeps the flat water. The files line grew to boat.js, walk.js and index.html, which T-011 also claims with folder-wide globs; T-011 has no code on its branch and needs sync.
- Still open: Frame rate on a real Mac and ThinkPad not measured. Software-rendered checks only: boat, dock, swim, High, Medium, Low, phone width. Shopping, fishing, cars and Reduce Motion not re-tested. No planar reflections yet.
- Test results: 3c0025096d96 · 2026-12-31T17:45Z · file check passed (9 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/bay-marine/sea.js, scripts/bay-marine/surface.js, scripts/bay-marine/swell.mjs, scripts/bay-marine/swell.test.mjs, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/boat.js, scripts/billionaire-places/walk.js
- Next step: Seth looks at it, then push live.
