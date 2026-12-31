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

### T-033 Sibley Bay prompts sit on the exact thing they act on

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-033`
- Files: `scripts/billionaire-places/bay2/hud.js`, `scripts/billionaire-places/bay2/seating.js`, `scripts/billionaire-places/bay2/market.js`, `scripts/billionaire-places/boat.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: 0e28286fc742 · 2026-12-31T03:46Z · file check passed (7 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-30 · claude · complete**

- Done: hud.js now builds one entry for each object in reach, picks the one he faces, and acts on that object after checking it is still the one he faces. Seats, tills, counters, the pole rack, a dropped pole and the backpack have their own places. Prompts fade, or cut with Reduce Motion.
- Kept: key letters, key look, prices, Tab lists, Esc, touch, and E still turns when nothing is in view.
- Tests (software-rendered Chromium): two cars side by side, two boats side by side, a moving boat, wall between, back turned, quick turn, shelf, till, deli, cafe counter beside a seat, seat, pole, bait, backpack, open menu; full play check at 800 and 390 wide; 38 home views; 28 unit tests; build check. No errors.
- Still open: The bank teller panel still opens by itself as before.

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
