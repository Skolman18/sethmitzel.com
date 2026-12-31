# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-060 Boathouse bartender rebuilt on the shared skeleton

- Status: **active** · level: intermediate · owner: claude · branch: `task/T-060`
- Files: `scripts/bay-boathouse/room.js`, `scripts/bay-boathouse/tests/**`, `scripts/billionaire-places/bay2/inside.js`, `scripts/billionaire-places/bay2/look/people.js`, `scripts/billionaire-places/bay2/look/bartender.js`, `scripts/billionaire-places/bay2/look/bartender/**`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: 0a20ca9e79b9 · 2026-12-31T20:52Z · file check passed (23 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T20:52Z · claude · active**

- Done: Bartender rebuilt on the shared skeleton, waves and hairline done, merged with v149
- Still open: Frame rate on the Mac and ThinkPad; Seth's push live
- Test results: 0a20ca9e79b9 · 2026-12-31T20:52Z · file check passed (23 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/LICENSES.md, billionaire-list/bay2/real/boathouse/bartender.glb, billionaire-list/bay2/real/people/bartender.bin, billionaire-list/bay2/real/people/bartender.webp, billionaire-list/bay2/real/people/bartender_n.webp, scripts/bay-boathouse/room.js, scripts/bay-boathouse/tests/asset-load.mjs, scripts/bay-boathouse/tests/bartender.test.mjs, scripts/bay-boathouse/tests/runtime.test.mjs, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/inside.js, scripts/billionaire-places/bay2/look/bartender.js, scripts/billionaire-places/bay2/look/bartender/README.md, scripts/billionaire-places/bay2/look/bartender/export.py, scripts/billionaire-places/bay2/look/bartender/fit.py, scripts/billionaire-places/bay2/look/bartender/hero.py, scripts/billionaire-places/bay2/look/bartender/lmrun.py, scripts/billionaire-places/bay2/look/bartender/longhair.py, scripts/billionaire-places/bay2/look/bartender/paint.py, scripts/billionaire-places/bay2/look/bartender/skin.py, scripts/billionaire-places/bay2/look/people.js
- Next step: Seth looks at the pictures and says push live

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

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
