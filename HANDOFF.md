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

### T-054 Sibley Bay: still days, windy days and wakes you can ride back over

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-054`
- Files: `scripts/bay-marine/**`, `scripts/billionaire-places/boat.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `billionaire-list/bay2/work.js`
- Checks: f6233af470c1 · 2026-12-31T18:27Z · file check passed (10 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T18:23Z · claude · complete**

- Done: Wind comes and goes: still water, then a breeze, each a minute or two. Fast boats throw a wake kept on a 187 m square that runs outward for 10+ seconds; hulls and moored boats rise and fall on it. Low keeps flat water. The files line grew to boat.js and index.html, which T-011 also claims; T-011 has no code and needs sync.
- Still open: Real frame rate on the Mac and ThinkPad not measured. Shopping, fishing, cars and Reduce Motion not re-tested.
- Test results: 9493ea72a2f0 · 2026-12-31T18:23Z · file check passed (10 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/bay-marine/sea.js, scripts/bay-marine/surface.js, scripts/bay-marine/swell.mjs, scripts/bay-marine/swell.test.mjs, scripts/bay-marine/wake.mjs, scripts/bay-marine/wake.test.mjs, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/boat.js
- Next step: Seth looks at it, then push live.

### T-053 Sibley Bay: water that really rises and falls

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-053`
- Files: `scripts/bay-marine/**`, `scripts/billionaire-places/boat.js`, `scripts/billionaire-places/walk.js`, `scripts/billionaire-places/bay2/index.html`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/bay2.js`, `billionaire-list/bay2/work.js`
- Checks: 3c0025096d96 · 2026-12-31T17:45Z · file check passed (9 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T17:45Z · claude · complete**

- Done: Water within 22 m of the player is a fine sheet that rises and falls with the boat and swim ripples plus a 5 cm wind swell; hulls ride it; foam lingers behind boats; more bow spray. Low graphics keeps the flat water. The files line grew to boat.js, walk.js and index.html, which T-011 also claims with folder-wide globs; T-011 has no code on its branch and needs sync.
- Still open: Frame rate on a real Mac and ThinkPad not measured. Software-rendered checks only: boat, dock, swim, High, Medium, Low, phone width. Shopping, fishing, cars and Reduce Motion not re-tested. No planar reflections yet.
- Test results: 3c0025096d96 · 2026-12-31T17:45Z · file check passed (9 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/bay-marine/sea.js, scripts/bay-marine/surface.js, scripts/bay-marine/swell.mjs, scripts/bay-marine/swell.test.mjs, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/boat.js, scripts/billionaire-places/walk.js
- Next step: Seth looks at it, then push live.

### T-052 Sibley Bay gun mode hits and Honey Badger game model

- Status: **complete** · level: advanced · owner: codex · branch: `task/T-052`
- Files: `scripts/billionaire-places/gun/**`, `scripts/billionaire-places/shoot.js`, `scripts/billionaire-places/bay2/index.html`, `scripts/billionaire-places/bay2/lod.js`, `billionaire-list/bay2/index.html`, `billionaire-list/bay2/real/badger.glb`
- Checks: f17d0b3d116d · 2026-12-31T16:56Z · file check passed (14 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-31T16:57Z · codex · complete**

- Done: Fixed reversed map bounds and close-range actor hits, limited new reactions and effects to the shootout, added original Blender Honey Badger visual asset and hold-to-fire. 52 tests passed. All three guns registered on walking characters on desktop and phone, desktop reset, heist isolation and burst tests passed.
- Still open: The model is a visual interpretation. Impact volumes approximate the animated silhouettes.
- Test results: f17d0b3d116d · 2026-12-31T16:56Z · file check passed (14 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/badger.glb, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/gun/GAME.md, scripts/billionaire-places/gun/blender/badger.py, scripts/billionaire-places/gun/fx.js, scripts/billionaire-places/gun/hit.mjs, scripts/billionaire-places/gun/hit.test.mjs, scripts/billionaire-places/gun/hold.js, scripts/billionaire-places/gun/panic.js, scripts/billionaire-places/gun/sound.js, scripts/billionaire-places/shoot.js
- Next step: Publish as requested and check live game.
Claimed by codex.
