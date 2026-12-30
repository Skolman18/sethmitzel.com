# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

Nothing is in progress on this branch.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

### T-015 Sibley Bay natural human movement

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-015`
- Files: `scripts/bay-motion/**`, `scripts/billionaire-places/bay2/look/actor.js`, `scripts/billionaire-places/bay2/look/people.js`, `scripts/billionaire-places/bay2/look/strollers.js`, `scripts/billionaire-places/bay2/lod.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`
- Checks: 8f2416a5e305 · 2026-12-30T04:16Z · file check passed (9 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-30T04:17Z · codex · complete**

- Done: Aligned gait to shipped motion capture, eased pedestrian turns, refined skin, clothing and blinks. Seven motion tests and WebGL character render passed. Height and collision samples match v101.
- Still open: No physical device benchmark. T-011 should sync before further Bay edits.
- Test results: 8f2416a5e305 · 2026-12-30T04:16Z · file check passed (9 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/bay-motion/gait.mjs, scripts/bay-motion/gait.test.mjs, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/look/actor.js, scripts/billionaire-places/bay2/look/people.js, scripts/billionaire-places/bay2/look/strollers.js
- Next step: Confirm public v102 deployment after review.

### T-014 Sibley Bay station materials

- Status: **complete** · level: intermediate · owner: codex · branch: `task/T-014`
- Files: `scripts/bay-materials/station.test.mjs`, `billionaire-list/bay2/gas.js`, `billionaire-list/bay2/index.html`, `scripts/billionaire-places/bay2/index.html`
- Checks: 6786fa148be1 · 2026-12-30T00:08Z · file check passed (4 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-30T00:09Z · codex · complete**

- Done: Separated hardware, cooler rim, foil and bottle finishes. Matched floor reflections to tile joints. Passed three regression tests, focused Chromium WebGL renders and an eight-mesh comparison with v101.
- Still open: No hardware performance benchmark or full checkout walkthrough. Do not merge until Seth authorizes publishing this phase.
- Test results: 6786fa148be1 · 2026-12-30T00:08Z · file check passed (4 files), sibley bay build passed
- Files changed: billionaire-list/bay2/gas.js, billionaire-list/bay2/index.html, scripts/bay-materials/station.test.mjs, scripts/billionaire-places/bay2/index.html
- Next step: Review the station in the gas room. T-011 needs sync after this merges.

### T-013 Sibley Bay exterior materials

- Status: **complete** · level: intermediate · owner: codex · branch: `task/T-013`
- Files: `scripts/bay-materials/**`, `scripts/billionaire-places/bay2/look/look.js`, `scripts/billionaire-places/bay2/index.html`, `scripts/billionaire-places/bay2/lod.js`, `billionaire-list/bay2/index.html`
- Checks: c7838c3106fc · 2026-12-29T23:40Z · file check passed (6 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-29T23:41Z · codex · complete**

- Done: Added finishes for siding, masonry, shingles, wood, concrete, asphalt, lawns and trees. WebGL rendered 12 comparison swatches at the same 12 calls, 24 triangles, 23 textures and 5 programs as v100. Separate horizontal ground comparison passed.
- Still open: No real device performance benchmark. T-011 should sync before integration.
- Test results: c7838c3106fc · 2026-12-29T23:40Z · file check passed (6 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/bay-materials/surfaces.js, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/look/look.js
- Next step: Verify gameplay, public assets and the rendered residential camera on v101.
