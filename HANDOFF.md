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

### T-012 Sibley Bay shoreline material preview

- Status: **complete** · level: intermediate · owner: codex · branch: `task/T-012`
- Files: `billionaire-list/bay-shore-preview/**`
- Checks: 06d6124f3c5a · 2026-12-29T23:20Z · file check passed (2 files)
- Review: none

**Last entry: 2026-12-29T23:22Z · codex · complete**

- Done: Added separate shoreline preview and toggle. Focused WebGL comparisons passed at 850 and 390 px including reduced motion. Real scene construction test found 13 bank meshes and 17423 rocks with unchanged transforms and collision probes.
- Still open: Full interactive gameplay and live performance unverified. T-011 owns core files. Source index and game entry hooks lag the published bundle. Do not rebuild until reconciled.
- Test results: 06d6124f3c5a · 2026-12-29T23:20Z · file check passed (2 files)
- Files changed: billionaire-list/bay-shore-preview/index.html, billionaire-list/bay-shore-preview/shore.js
- Next step: Review the isolated preview and coordinate main scene integration after T-011.

### T-010 Sibley Bay: one block at film quality

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-010`
- Files: `scripts/billionaire-places/**`, `billionaire-list/bay2/**`
- Checks: 230822c0d3d2 · 2026-12-28T21:22Z · file check passed (14 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-28T21:22Z · claude · complete**

- Done: Bounced light, wear, live reflections, haze and film color in one block
- Still open: nothing
- Test results: 230822c0d3d2 · 2026-12-28T21:22Z · file check passed (14 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/LICENSES.md, billionaire-list/bay2/real/block.webp, scripts/billionaire-places/REMASTER.md, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/look/block.c, scripts/billionaire-places/bay2/look/block.js, scripts/billionaire-places/bay2/look/block.py, scripts/billionaire-places/bay2/look/block_export.py, scripts/billionaire-places/bay2/look/look.js, scripts/billionaire-places/bay2/look/people.js, scripts/billionaire-places/bay2/look/roomlight.js, scripts/billionaire-places/gun/models.js
- Next step: publish, Seth said push live

### T-009 Sibley Bay gun game: guns that look and feel powerful

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-009`
- Files: `scripts/billionaire-places/**`, `billionaire-list/bay2/**`
- Checks: 981c8cc20a8f · 2026-12-28T20:31Z · file check passed (23 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-28T20:31Z · claude · complete**

- Done: New gun models, hands, recoil, effects, sound, fleeing people, faster shots
- Still open: nothing
- Test results: 981c8cc20a8f · 2026-12-28T20:31Z · file check passed (23 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, billionaire-list/bay2/real/LICENSES.md, billionaire-list/bay2/real/guns.bin, billionaire-list/bay2/real/hands.bin, scripts/billionaire-places/REMASTER.md, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/look/actor.js, scripts/billionaire-places/gun/ARCHITECTURE.md, scripts/billionaire-places/gun/GAME.md, scripts/billionaire-places/gun/NOTES.md, scripts/billionaire-places/gun/blender/guns.py, scripts/billionaire-places/gun/blender/hands.py, scripts/billionaire-places/gun/fx.js, scripts/billionaire-places/gun/hold.js, scripts/billionaire-places/gun/models.js, scripts/billionaire-places/gun/panic.js, scripts/billionaire-places/gun/ray.js, scripts/billionaire-places/gun/sound.js, scripts/billionaire-places/hero.js, scripts/billionaire-places/shoot.js, scripts/billionaire-places/walk.js
- Next step: publish, Seth said push live
