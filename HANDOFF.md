# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-036 Sibley Bay cottonwood trial beside one waterfront home

- Status: **paused** · level: advanced · owner: claude · branch: `task/T-036`
- Files: `scripts/billionaire-places/bay2/look/plants.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `docs/trials/**`
- Checks: not run on this work yet
- Review: none

**Last entry: 2026-12-31T19:26Z · codex · paused (Seth-authorized lock coordination)**

- Keep the entire two-tree draft and PR #143 intact. Narrow the broad live-folder reservation to the actual changed files (including its cache-version manifest and generated bundle). No code, images or existing commits changed; not approved for release.
- On resuming, sync/rebuild against current main and check status before changing files.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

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
