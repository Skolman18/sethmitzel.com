# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-020 Missouri river depth, foam, underwater light and sand continuity

- Status: **active** · level: advanced · owner: codex · branch: `task/T-020`
- Files: `scripts/bay-marine/surface.js`, `scripts/bay-marine/wash.js`
- Checks: not run on this work yet
- Review: none

**Last entry: 2026-12-30T19:21Z · codex · active**

Claimed.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

### T-019 Integrate club waterfront pilot with Sand 03 and existing store

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-019`
- Files: `scripts/bay-marine/surface.js`, `scripts/bay-marine/wash.js`, `scripts/billionaire-places/bay2/club-dock.js`, `scripts/billionaire-places/bay2/bank-stone.json`, `scripts/billionaire-places/bay2/docks.js`, `scripts/billionaire-places/bay2/index.html`, `scripts/billionaire-places/bay2/lod.js`, `scripts/billionaire-places/bay2/look/look.js`, `scripts/billionaire-places/bay2/main.js`, `scripts/billionaire-places/bay2/scene.js`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/riprap.js`, `billionaire-list/bay2/real/LICENSES.md`
- Checks: 7cff6fad67c6 · 2026-12-30T19:10Z · file check passed (14 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-30T19:13Z · codex · complete**

- Done: Integrated club beach, shallows, Blender rock fill and dock details with Sand 03. Tested both widths and 23 unit tests.
- Still open: No physical phone test. T-011 needs sync.
- Test results: 7cff6fad67c6 · 2026-12-30T19:10Z · file check passed (14 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/LICENSES.md, billionaire-list/bay2/riprap.js, scripts/bay-marine/surface.js, scripts/bay-marine/wash.js, scripts/billionaire-places/bay2/bank-stone.json, scripts/billionaire-places/bay2/club-dock.js, scripts/billionaire-places/bay2/docks.js, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/look/look.js, scripts/billionaire-places/bay2/main.js, scripts/billionaire-places/bay2/scene.js
- Next step: Verify live v108.

### T-018 Sibley Bay Sand 03 and On the Run remodel

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-018`
- Files: `scripts/bay-shop/**`, `scripts/billionaire-places/bay2/inside.js`, `scripts/billionaire-places/bay2/market.js`, `scripts/billionaire-places/bay2/look/look.js`, `scripts/billionaire-places/bay2/lod.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/real/tex/sand03-Diffuse.webp`, `billionaire-list/bay2/real/tex/sand03-nor_gl.webp`, `billionaire-list/bay2/real/tex/sand03-Rough.webp`, `billionaire-list/bay2/real/LICENSES.md`, `billionaire-list/bay2/gas.js`
- Checks: 51002d3f4622 · 2026-12-30T13:14Z · file check passed (15 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-30T13:18Z · codex · complete**

- Done: Added Sand 03 and On the Run island, signage, tile, hooks, stock and checkout. Verified walking, driving, boating, purchase, bait, fishing, collision and 20 motion tests.
- Still open: No physical device or Google terrain benchmark. T-011 should sync.
- Test results: 51002d3f4622 · 2026-12-30T13:14Z · file check passed (15 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/gas.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/LICENSES.md, billionaire-list/bay2/real/tex/sand03-Diffuse.webp, billionaire-list/bay2/real/tex/sand03-Rough.webp, billionaire-list/bay2/real/tex/sand03-nor_gl.webp, scripts/bay-shop/fixtures.js, scripts/bay-shop/letters.json, scripts/bay-shop/store.js, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/inside.js, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/look/look.js, scripts/billionaire-places/bay2/market.js
- Next step: Confirm public v106 deployment.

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
