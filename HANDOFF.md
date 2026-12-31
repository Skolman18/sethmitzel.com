# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-038 Blender On the Run interior, fountains and accessible rear hallway

- Status: **paused** · level: advanced · owner: codex · branch: `task/T-038`
- Files: `scripts/bay-shop/station.js`, `scripts/bay-shop/station.json`, `scripts/billionaire-places/bay2/inside.js`, `scripts/billionaire-places/bay2/scene.js`, `scripts/billionaire-places/bay2/index.html`, `scripts/billionaire-places/bay2/lod.js`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/interiors.js`
- Checks: 40a0b0b655d7 · 2026-12-31T07:03Z · file check passed (9 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T07:04Z · codex · paused**

- Done: Built v125 shop fittings, named soda fountain, short hall, supply room, office and both restrooms from Blender. Checked both viewport widths, cart payment, walking, 13 destinations and 18 obstruction probes, build and 30 unit tests.
- Still open: Awaiting review and explicit approval for this station expansion. Fountain is visual only. No physical phone or sustained FPS test.
- Test results: 40a0b0b655d7 · 2026-12-31T07:03Z · file check passed (9 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/interiors.js, scripts/bay-shop/station.js, scripts/bay-shop/station.json, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/inside.js, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/scene.js
- Next step: Review T-038 before publishing. Rebuild if the main branch changes.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

### T-037 Sibley Bay old cottonwoods everywhere they grow

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-037`
- Files: `scripts/bay-trees/**`, `scripts/billionaire-places/bay2/look/plants.js`, `scripts/billionaire-places/bay2/look/look.js`, `scripts/billionaire-places/bay2/trail.js`, `scripts/billionaire-places/bay2/split.js`, `scripts/billionaire-places/bay2/main.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: 13e2188ec8b2 · 2026-12-31T06:45Z · file check passed (19 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31 · claude · complete**

- Done: scripts/bay-trees grows four cottonwoods (low V, tall upright, leaning, three stems) and all four older sets of cottonwoods now use them, at the same places and heights. Close to a walker there is a second layer: raised bark, twigs, and on wild ground bare dirt with leaves, sticks and tufts. Trees on mown lawns keep their lawn. T-036 was the trial and is replaced by this.
- Speed on a MacBook M3 Max, High, 1024 by 768, full frames timed directly, 95th percentile in ms, four runs each: yard 13.6 to 13.9, Washington Street 12.7 to 13.4, harbor 15.0 to 15.5, west bank 13.4 to 14.0. The slowest single frame is longer: 16 to 63 before, 30 to 80 after.
- Download: about 850 KB of new pictures.
- Tests: 30 unit tests, build, 5 home views, full play check at 390 wide in software-rendered Chromium. High, Medium, Low and back without reloading, and midday and dusk.
- Kept out: the reference photos are private and are not in the repo or the game.

### T-035 Sibley Bay close the bank gap by the west footbridge

- Status: **complete** · level: intermediate · owner: claude · branch: `task/T-035`
- Files: `scripts/billionaire-places/bay2/scene.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: 99d35efbb89d · 2026-12-31T04:27Z · file check passed (4 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-30 · claude · complete**

- Cause: the lawn's edge and the water's edge run so close together there that both bank builders skipped the same 15 m.
- Done: the same rock face and stones fill that stretch. It has its own random numbers, so nothing placed later moves. No height was changed.
- Tests (software-rendered Chromium): seen from the water, above, the lawn and the path; 0 holes along the whole shoreline; 513 of 513 homes clear from lawn to dock; walking limits there the same as before; 5 home views; 28 unit tests; build check.

### T-034 Sibley Bay prompts favor the nearest thing ahead

- Status: **complete** · level: intermediate · owner: claude · branch: `task/T-034`
- Files: `scripts/billionaire-places/bay2/hud.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/**`
- Checks: ce0a41cff2de · 2026-12-31T04:13Z · file check passed (4 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-30 · claude · complete**

- Done: Left and right count in full when choosing what he faces, up and down count a quarter.
- Tests: The prompt checks from T-033 plus a row of stools, at 960 and 390 wide, in software-rendered Chromium. 28 unit tests, build check.
