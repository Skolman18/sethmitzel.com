# AGENTS.md — sethmitzel.com (Codex + all agents)

Static site, GitHub Pages from `main`, no build step for most pages, noindex.
Free only — no paid APIs/keys/services. Never publish the navy "SCM" logo.
Nothing personal / no About content beyond what Seth approves.

## Working rules
- Branch + PR for changes; merge only when Seth says "push it live".
  (He occasionally authorizes a direct publish for a specific feature —
  that authorization covers that feature only.)
- One feature per PR. Don't touch unrelated pages (mortgage, congress,
  polls, sports-book, etc.) in someone else's PR.
- Verify the live render after merge — Pages deploys lag merges.
- Bump `?v=` cache-busters on changed CSS/JS links.

## Sections
- `recruiting/` — College Football Recruiting Database. Read
  `recruiting/AGENTS.md` before touching it; it is the source of truth there.
- `billionaire-list/bay2/` and `scripts/billionaire-places/` — Sibley Bay. Read
  `docs/rules/sibley-bay.md` before touching it.
- Other sections: follow any README/AGENTS/CLAUDE file in their folder.

<!-- AGENT-WORKFLOW:START (shared by every project; `agent.mjs init` rewrites this part) -->

## Start here

Several AI tools take turns on this repo: Codex, Claude Code, Antigravity, OpenCode and local Ollama models. GitHub is the only shared memory, so work that isn't pushed doesn't exist for the next tool.

1. `node scripts/agent/agent.mjs status` shows every task, who has it and what's next.
2. `node scripts/agent/agent.mjs claim T-012 --as codex` takes a task in its own branch and folder, and prints its brief. To continue someone else's, use `resume`. Both tell you which `docs/rules/` files to read, if any.
3. Read the brief, the rule files it names and the files the task lists. Use `ARCHITECTURE.md` to find anything else. Don't scan the whole repo.
4. Work in small commits. After each finished step, run `handoff --status active` so nothing is lost if you're cut off.
5. `verify`, then `handoff`. When you're close to your usage limit, hand off first, as `paused`.

Commands and model choice: `docs/ai-workflow.md`. Tests: `TESTING.md`.

**Asked for something in chat with no task?** Make one and start it in one step: `new "Title" --level intermediate --files "path/a, folder/**" --goal ".." --done ".." --as codex`.

## Rules for every tool

- **Seth decides.** Only Seth approves merging to `main`, publishing, and anything that costs money. "Push live" means merge and publish; until he says it, stop at a draft pull request. This site goes live the moment something is merged to `main`.
- **Keep what works.** Don't change features, looks, data or structure the task didn't ask for. If you spot something else, add a task for it.
- **Stay in your files.** Change only what the task's `files` line covers. If it must grow, edit the line and check `status` for overlap.
- **Never erase others' work.** No force pushes, no rewriting pushed commits, no deleting another tool's branch or folder, no pushing to `main`.
- **Passing checks only.** `gate` must pass before a pull request is called ready. Report failures as they are; never skip, delete or loosen a test to get a pass.
- **A second opinion on anything that matters.** Changes to accounts and the database, polls and the petition, sales tax answers, the family tree and privacy pages, dependencies and settings, checks and these rules need a review by a different provider, or by Seth. The builder never reviews its own work.
- **Nothing that costs money.** No paid APIs, paid packages, new subscriptions, credit top-ups or usage-based overflow. At a limit, hand off instead.
- **No private data, no secrets.** Never put passwords, keys, landowners' names, parcel numbers, street addresses, or details about living relatives in code, tests, tasks, commits, pull requests or an AI chat. Use made-up data only.

<!-- AGENT-WORKFLOW:END -->
