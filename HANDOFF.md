# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-057 Sibley Bay Boathouse practice gaming room and photo-referenced dealer

- Status: **paused** · level: advanced · owner: codex · branch: `task/T-057`
- Files: `scripts/bay-boathouse/**`, `scripts/billionaire-places/bay2/inside.js`, `scripts/billionaire-places/bay2/seating.js`, `scripts/billionaire-places/bay2/hud.js`, `billionaire-list/bay2/real/boathouse/**`, `billionaire-list/bay2/real/LICENSES.md`
- Checks: not run on this work yet
- Review: none

**Last entry: 2026-12-31T19:34Z · codex · paused**

- Done: Created photo-projected Blender dealer from supplied views, detailed blackjack table, three original slot cabinets and stools. Integrated gaming seats, collision footprints, independent memory-only practice chips, dealing animation and game panels. 18 unit/placement tests passed; Three.js parsed all four GLBs and played dealer clips; official bundler compiled.
- Still open: No publish: Claude T-056 actively owns shared index/build manifest; paused cottonwood and draft boat-wake changes also remain untouched. Full paired-index bump, gate, desktop/mobile/Reduce Motion walkthrough and measured FPS pending. Dealer photo-projected and articulated, not exact 3D scan.
- Test results: not run
- Files changed: billionaire-list/bay2/real/LICENSES.md, billionaire-list/bay2/real/boathouse/blackjack-dealer.glb, billionaire-list/bay2/real/boathouse/blackjack-table.glb, billionaire-list/bay2/real/boathouse/gaming-stool.glb, billionaire-list/bay2/real/boathouse/slot-cabinet.glb, scripts/bay-boathouse/batch.mjs, scripts/bay-boathouse/games.mjs, scripts/bay-boathouse/layout.mjs, scripts/bay-boathouse/panel.js, scripts/bay-boathouse/rng.mjs, scripts/bay-boathouse/room.js, scripts/bay-boathouse/tests/asset-load.mjs, scripts/bay-boathouse/tests/games.test.mjs, scripts/bay-boathouse/tests/layout.test.mjs, scripts/bay-boathouse/wallet.mjs, scripts/billionaire-places/bay2/hud.js, scripts/billionaire-places/bay2/inside.js, scripts/billionaire-places/bay2/seating.js
- Next step: Once shared files are free, run sync against fresh main, claim paired indexes/build outputs, rebuild and bump cache version, gate and run actual browser regression including all base gameplay. Publish only after checks pass.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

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

### T-052 Sibley Bay gun mode hits and Honey Badger game model

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-052`
- Files: `scripts/billionaire-places/gun/**`, `scripts/billionaire-places/shoot.js`, `scripts/billionaire-places/bay2/index.html`, `scripts/billionaire-places/bay2/lod.js`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/real/badger.glb`
- Checks: f17d0b3d116d · 2026-12-31T16:56Z · file check passed (14 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T16:57Z · codex · complete**

- Done: Fixed reversed map bounds and close-range actor hits, limited new reactions and effects to the shootout, added original Blender Honey Badger visual asset and hold-to-fire. 52 tests passed. All three guns registered on walking characters on desktop and phone, desktop reset, heist isolation and burst tests passed.
- Still open: The model is a visual interpretation. Impact volumes approximate the animated silhouettes.
- Test results: f17d0b3d116d · 2026-12-31T16:56Z · file check passed (14 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/badger.glb, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/gun/GAME.md, scripts/billionaire-places/gun/blender/badger.py, scripts/billionaire-places/gun/fx.js, scripts/billionaire-places/gun/hit.mjs, scripts/billionaire-places/gun/hit.test.mjs, scripts/billionaire-places/gun/hold.js, scripts/billionaire-places/gun/panic.js, scripts/billionaire-places/gun/sound.js, scripts/billionaire-places/shoot.js
- Next step: Publish as requested and check live game.
Claimed by codex.

### T-040 48th and South Washington junction and roadside trees

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-040`
- Files: `scripts/bay-junction/**`, `scripts/billionaire-places/bay2/around.js`, `scripts/billionaire-places/bay2/main.js`, `scripts/billionaire-places/bay2/trail.js`, `scripts/billionaire-places/bay2/cfg.js`, `scripts/billionaire-places/bay2/index.html`, `scripts/billionaire-places/bay2/lod.js`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/real/LICENSES.md`, `scripts/billionaire-places/bay2/meadows.js`, `scripts/billionaire-places/traffic.js`
- Checks: 4c1e71f2483e · 2026-12-31T14:08Z · file check passed (13 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T14:08Z · codex · complete**

- Done: Merged v134 into v135. Rebuilt 48th across four-lane Washington, added stop controls and 89 lidar-derived trees. All 45 automated tests and four isolated drives passed.
- Still open: Canopy peaks estimate tree positions. The widened road requires some offsets.
- Test results: 4c1e71f2483e · 2026-12-31T14:08Z · file check passed (13 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/LICENSES.md, scripts/bay-junction/crossing.js, scripts/bay-junction/model.json, scripts/billionaire-places/bay2/around.js, scripts/billionaire-places/bay2/cfg.js, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/main.js, scripts/billionaire-places/bay2/meadows.js, scripts/billionaire-places/bay2/trail.js, scripts/billionaire-places/traffic.js
- Next step: Publish and verify the public build.
