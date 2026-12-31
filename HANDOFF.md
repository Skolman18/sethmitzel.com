# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-033 Sibley Bay prompts sit on the exact thing they act on

- Status: **active** · level: advanced · owner: claude · branch: `task/T-033`
- Files: `scripts/billionaire-places/bay2/hud.js`, `scripts/billionaire-places/bay2/seating.js`, `scripts/billionaire-places/bay2/market.js`, `scripts/billionaire-places/boat.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: 0e28286fc742 · 2026-12-31T03:33Z · file check passed (7 files), sibley bay build passed
- Review: none

No log entry yet.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

### T-032 Sibley Bay Lakewood shoreline and grass

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-032`
- Files: `scripts/billionaire-places/bay2/scene.js`, `scripts/billionaire-places/bay2/docks.js`, `scripts/billionaire-places/bay2/main.js`, `scripts/billionaire-places/bay2/look/look.js`, `scripts/bay-marine/surface.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: not run on this work yet
- Review: none

**Last entry: 2026-12-30 · claude · complete**

- Done: The spec's curve, edging (16 cm wide, 4.5 cm proud, joints every 85 cm), 2.7 m openings with ends that dip, wet band, wash line pebbles, slow shelving bed. Gangways now start part of the way down the sand. Grass near your feet is single bent blades, each with its own height, width, color and light.
- Differs from the spec: Lawns here are 5.0 m above the water, not 2.4, because the site was set above the flood level. The beach is 17.2 m wide instead of 12.2 and its steepest part is about 24 degrees instead of 17.2. Matching both needs the whole neighborhood lowered 2.6 m, which is Seth's call.
- Tests: Path from lawn to dock checked at all 513 waterfront homes, 28 unit tests, build check, full play check at desktop and phone width, view from above, in software-rendered Chromium. No errors.
- Still open: Frame rate on real hardware.

### T-031 Sibley Bay home view stopped drawing

- Status: **complete** · level: basic · owner: claude · branch: `task/T-031`
- Files: `scripts/billionaire-places/bay2/pool.js`, `scripts/billionaire-places/bay2/scene.js`, `scripts/bay-marine/surface.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: not run on this work yet
- Review: none

**Last entry: 2026-12-30 · claude · complete**

- Done: pool.js still used a name removed in v114, which stopped the drawing loop when flying. The river strip was upside down and glowed at dusk.
- Tests: All 38 places flown to with the frame counter checked, desktop, and the last five at phone width. Undefined names scanned for in all bay code. 28 unit tests, build check.

### T-030 Sibley Bay natural gravel shoreline

- Status: **complete** · level: intermediate · owner: claude · branch: `task/T-030`
- Files: `scripts/billionaire-places/bay2/look/look.js`, `scripts/billionaire-places/bay2/scene.js`, `scripts/bay-marine/surface.js`, `scripts/bay-shore/**`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: not run on this work yet
- Review: none

**Last entry: 2026-12-30 · claude · review**

- Done: Gravel and coarse sand modelled in Blender and baked (scripts/bay-shore/gravel.py). True depth at home banks, uneven waterline, the same gravel carried on under the water, damp band, no glitter, greener water. Swimming beaches stay sand.
- Tests: 28 unit tests, build check, pictures of the bank, beaches and rock, phone width too, full play check at both widths, in software-rendered Chromium.
- Next: Seth said push live on December 30, 2026. T-029 (time of day) is paused on its own branch and will need this merged into it and a higher version number.
