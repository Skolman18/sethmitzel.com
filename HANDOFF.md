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

### T-017 Sibley Bay water and vessel realism

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-017`
- Files: `scripts/bay-marine/**`, `scripts/billionaire-places/boat.js`, `scripts/billionaire-places/walk.js`, `scripts/billionaire-places/bay2/docks.js`, `scripts/billionaire-places/bay2/scene.js`, `scripts/billionaire-places/bay2/lod.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`
- Checks: 35a771be1b1b · 2026-12-30T04:35Z · file check passed (12 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-30T04:36Z · codex · complete**

- Done: Added model-specific handling, helm views, water and wake detail. Rendered all six helms and waterfront in WebGL. Wide and phone-width gameplay checks covered walking, driving, all six craft, exit, buying and fishing. Same height and collision checksum. Twenty motion tests passed.
- Still open: No physical device benchmark or Google ground locally. T-011 must sync.
- Test results: 35a771be1b1b · 2026-12-30T04:35Z · file check passed (12 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/bay-marine/handling.mjs, scripts/bay-marine/handling.test.mjs, scripts/bay-marine/helm.js, scripts/bay-marine/surface.js, scripts/billionaire-places/bay2/docks.js, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/scene.js, scripts/billionaire-places/boat.js, scripts/billionaire-places/walk.js
- Next step: Confirm public v104 deployment.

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
