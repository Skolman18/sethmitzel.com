# Handoff

<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->

Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.

## In progress

### T-009 Sibley Bay gun game: guns that look and feel powerful

- Status: **active** · level: advanced · owner: claude · branch: `task/T-009`
- Files: `scripts/billionaire-places/**`, `billionaire-list/bay2/**`
- Checks: 981c8cc20a8f · 2026-12-28T20:31Z · file check passed (23 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-28T20:09Z · claude · active**

Claimed.

## Next actionable task

**T-002 Decide what to do with the four open pull requests** (intermediate). Read `.tasks/T-002.md`, then `node scripts/agent/agent.mjs claim T-002 --as <you>`.

## Waiting on someone

Nothing.

## Recently completed

### T-008 Sibley Bay: see inside broken windows, military scope, blood, people never black

- Status: **complete** · level: intermediate · owner: claude · branch: `task/T-008`
- Files: `scripts/billionaire-places/**`, `billionaire-list/bay2/**`
- Checks: efd7e2a608e5 · 2026-12-28T19:25Z · file check passed (10 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-28T19:25Z · claude · complete**

- Done: Windows, scope, blood, picture retries
- Still open: nothing
- Test results: efd7e2a608e5 · 2026-12-28T19:25Z · file check passed (10 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/billionaire-places/REMASTER.md, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/look/look.js, scripts/billionaire-places/bay2/look/people.js, scripts/billionaire-places/pics.js, scripts/billionaire-places/shoot.js, scripts/billionaire-places/walk.js
- Next step: publish, Seth said push live

### T-007 Sibley Bay: mini game menu and free roam shooting mode

- Status: **complete** · level: intermediate · owner: claude · branch: `task/T-007`
- Files: `scripts/billionaire-places/**`, `billionaire-list/bay2/**`
- Checks: c4c53e57a162 · 2026-12-28T19:05Z · file check passed (16 files), sibley bay build passed
- Review: none

**Last entry: 2026-12-28T19:05Z · claude · complete**

- Done: Mini games menu, handgun and scoped rifle at the gas station, breaking windows, dents, tires, falling people
- Still open: nothing
- Test results: c4c53e57a162 · 2026-12-28T19:05Z · file check passed (16 files), sibley bay build passed
- Files changed: billionaire-list/bay2/bay2.js, billionaire-list/bay2/index.html, scripts/billionaire-places/REMASTER.md, scripts/billionaire-places/bay2/index.html, scripts/billionaire-places/bay2/lod.js, scripts/billionaire-places/bay2/look/actor.js, scripts/billionaire-places/bay2/look/people.js, scripts/billionaire-places/bay2/look/strollers.js, scripts/billionaire-places/bay2/pool.js, scripts/billionaire-places/bay2/split.js, scripts/billionaire-places/crash.js, scripts/billionaire-places/hero.js, scripts/billionaire-places/lite.js, scripts/billionaire-places/shoot.js, scripts/billionaire-places/viewer.js, scripts/billionaire-places/walk.js
- Next step: publish, Seth said push live

### T-001 Shared workflow for several AI tools

- Status: **complete** · level: advanced · owner: claude · branch: `task/T-001`
- Files: `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `TESTING.md`, `agent.config.json`, `docs/ai-workflow.md`, `docs/rules/**`, `scripts/agent/**`, `.githooks/**`, `.github/**`, `.gitignore`, `scripts/billionaire-places/check-build.mjs`
- Checks: 100338f07553 · 2026-12-28T17:24Z · file check passed (19 files), sibley bay build passed, workflow tests 13 passed
- Review: none

**Last entry: 2026-12-28T17:31Z · claude · complete**

- Done: Added the shared workflow used by all of Seth's projects, plus a build check for Sibley Bay
- Still open: A review by another provider or Seth, then Seth's decision to merge
- Test results: 100338f07553 · 2026-12-28T17:24Z · file check passed (19 files), sibley bay build passed, workflow tests 13 passed
- Files changed: .githooks/pre-commit, .githooks/pre-push, .github/pull_request_template.md, .github/workflows/agent-checks.yml, .gitignore, AGENTS.md, ARCHITECTURE.md, CLAUDE.md, GEMINI.md, ROADMAP.md, TESTING.md, agent.config.json, docs/ai-workflow.md, docs/rules/sibley-bay.md, scripts/agent/agent.mjs, scripts/agent/agent.test.mjs, scripts/agent/init.mjs, scripts/agent/lib.mjs, scripts/billionaire-places/check-build.mjs
- Next step: Another provider: check out task/T-001, read git diff origin/main...HEAD, run review --as <name>, then gate
