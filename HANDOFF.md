# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-053 Sibley Bay: water that really rises and falls

- Status: **active** · level: advanced · owner: claude · branch: `task/T-053`
- Files: `scripts/bay-marine/**`, `scripts/billionaire-places/boat.js`, `scripts/billionaire-places/walk.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `billionaire-list/bay2/work.js`
- Checks: 3c0025096d96 · 2026-12-31T17:45Z · file check passed (9 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T17:26Z · claude · active**

Claimed.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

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

### T-039 Sibley Bay feet that stay where they are put

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-039`
- Files: `scripts/bay-motion/**`, `scripts/billionaire-places/bay2/look/actor.js`, `scripts/billionaire-places/bay2/look/strollers.js`, `scripts/billionaire-places/bay2/main.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: 8507d8df2e61 · 2026-12-31T07:13Z · file check passed (10 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31 · claude · complete**

- Done: a foot that is down keeps its ground when he stops, stands or turns, not only while he walks. Stopped in mid stride or turned too far over it, he takes small steps until his feet are under him. The people who walk the harbor and the Washington Street path get the same joint by joint body within 22 m (4 at most), and take 1.25 s to turn around, not 0.72.
- Sole drift on the drawn shoe, planted part of the step, 7 bodies, 30 and 60 fps: heel 0.00 mm median in level walking. Ball of the foot 0.0 to 1.5 mm median, 2.0 worst. Before, a stop slid a sole up to 371 mm and a turn on the spot up to 189 mm. Now 3.4 worst, counting the roll of the toes.
- Cost on a MacBook M3 Max: under 0.1 ms a body.
- Not done: feet do not tilt to a slope (the walks are level). Standing crowds were left as they are: they already breathe and shift their weight. Two bodies (p3, p5) dip a heel 6 to 7 mm into the ground for a moment in a stop or turn.
- Tests: 38 unit tests (8 new for planted feet), build, play check at 390 wide, two walkers followed through a turn, none vanish or double.
- For Codex: this is v126. T-038 is v125 and unreleased, so it needs v127 or higher after a sync. This work was first called T-038 on my side and never pushed under that name.
