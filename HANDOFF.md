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

### T-012 Sibley Bay shoreline and outdoor lighting

- Status: **complete** · level: intermediate · owner: codex · branch: `task/T-012`
- Files: `billionaire-list/bay-shore-preview/**`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/riprap.js`, `scripts/billionaire-places/bay2/index.html`, `scripts/billionaire-places/bay2/scene.js`, `scripts/billionaire-places/bay2/main.js`, `scripts/billionaire-places/bay2/lod.js`, `scripts/billionaire-places/bay2/look/look.js`, `scripts/billionaire-places/REMASTER.md`, `billionaire-list/bay2/real/LICENSES.md`
- Checks: 4733338893fc · 2026-12-29T23:28Z · file check passed (12 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-29T23:28Z · codex · complete**

- Done: Reconciled four v99 source gaps and both entry pages. Matched 2299420 collision and height samples. Tested walking, car, boat, buying minnows and casting at desktop and reduced-motion phone widths. Passed isolated WebGL and 2048/4096 daylight transitions.
- Still open: Hardware performance not benchmarked. T-011 must sync before touching the shared scene.
- Test results: 4733338893fc · 2026-12-29T23:28Z · file check passed (12 files), sibley bay build passed
- Files changed: billionaire-list/bay-shore-preview/index.html, billionaire-list/bay-shore-preview/shore.js, billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/LICENSES.md, billionaire-list/bay2/riprap.js, scripts/billionaire-places/REMASTER.md, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/look/look.js, scripts/billionaire-places/bay2/main.js, scripts/billionaire-places/bay2/scene.js
- Next step: Verify the deployed version and asset hashes.
