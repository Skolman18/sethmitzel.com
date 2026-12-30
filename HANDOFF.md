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

### T-016 Sibley Bay vehicle dynamics and cabin detail

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-016`
- Files: `scripts/bay-vehicles/**`, `scripts/billionaire-places/drive.js`, `scripts/billionaire-places/crash.js`, `scripts/billionaire-places/traffic.js`, `scripts/billionaire-places/walk.js`, `scripts/billionaire-places/cockpit.js`, `scripts/billionaire-places/bay2/look/models.js`, `scripts/billionaire-places/bay2/lod.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`
- Checks: 9cb91bf8d351 · 2026-12-30T04:25Z · file check passed (12 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-30T04:25Z · codex · complete**

- Done: Improved vehicle finishes, steering, suspension and instruments. Rendered all 30 cabins and exteriors, exercised impact damage and ran 12 motion tests. Local wide and phone checks covered walking, driving, cabin switching, boating, buying and fishing.
- Still open: No real device benchmark or Google ground on local server. T-011 must sync before merging.
- Test results: 9cb91bf8d351 · 2026-12-30T04:25Z · file check passed (12 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/bay-vehicles/dynamics.mjs, scripts/bay-vehicles/dynamics.test.mjs, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/look/models.js, scripts/billionaire-places/cockpit.js, scripts/billionaire-places/crash.js, scripts/billionaire-places/drive.js, scripts/billionaire-places/traffic.js, scripts/billionaire-places/walk.js
- Next step: Verify public v103 after merge.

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
