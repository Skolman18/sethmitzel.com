# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-049 Sibley Bay — the farm pond and the ground east of the fence

- Status: **active** · level: advanced · owner: claude · branch: `task/T-049`
- Files: `scripts/bay-glenwood/**`, `scripts/billionaire-places/bay2/around.js`, `scripts/billionaire-places/bay2/cfg.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `billionaire-list/bay2/work.js`, `billionaire-list/bay2/real/LICENSES.md`, `.tasks/T-049.md`
- Checks: d4a3cf6fa636 · 2026-12-31T16:08Z · file check passed (11 files), sibley bay build passed
- Review: none

No log entry yet.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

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

### T-038 Blender On the Run interior, fountains and accessible rear hallway

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-038`
- Files: `scripts/bay-shop/station.js`, `scripts/bay-shop/station.json`, `scripts/billionaire-places/bay2/inside.js`, `scripts/billionaire-places/bay2/scene.js`, `scripts/billionaire-places/bay2/index.html`, `scripts/billionaire-places/bay2/lod.js`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/interiors.js`, `scripts/billionaire-places/bay2/market.js`, `scripts/billionaire-places/bay2/hud.js`, `scripts/billionaire-places/bay2/packaging.js`, `scripts/billionaire-places/bay2/hand.js`, `scripts/bay-shop/service.js`
- Checks: f32f2ccd23a4 · 2026-12-31T07:14Z · file check passed (14 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T07:15Z · codex · complete**

- Done: v127 includes the completed station, working fountain and paid consumable drinks, animated doors with obstruction checks, and material and lighting changes. Merged gait v126. Verified 38 unit tests, all door transitions, checkout and drinking, menu and free water, route and build.
- Still open: No known release blockers. Browser phone viewport, no hardware FPS measurement.
- Test results: f32f2ccd23a4 · 2026-12-31T07:14Z · file check passed (14 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/interiors.js, scripts/bay-shop/service.js, scripts/bay-shop/station.js, scripts/bay-shop/station.json, scripts/billionaire-places/bay2/hand.js, scripts/billionaire-places/bay2/hud.js, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/inside.js, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/market.js, scripts/billionaire-places/bay2/packaging.js, scripts/billionaire-places/bay2/scene.js
- Next step: Publish PR 146 as requested and check public v127.
