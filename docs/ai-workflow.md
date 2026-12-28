# Working with several AI tools

How Codex, Claude Code, Antigravity, OpenCode and local Ollama models share this repo. The rules are in `AGENTS.md`; this page has the commands and how to choose a model. Every one of Seth's projects uses the same workflow.

`agent` below means `node scripts/agent/agent.mjs`. It needs only Node and git, calls no AI, and never merges or publishes. This project's checks and sensitive areas are in `agent.config.json`.

## A task from start to finish

```sh
agent status                            # what's open, who has it, what's next
agent claim T-012 --as codex            # own branch (task/T-012) and own folder
#   …work in small commits…
agent handoff --status active --did ".." --left ".." --next ".."   # after each finished step
agent verify                            # this project's checks
agent handoff --status complete --did ".." --left "nothing" --next "review"
agent review --as claude --verdict approve --note "what was checked"   # another tool, when needed
agent gate                              # ready to merge?
```

Then open a pull request and wait for Seth. `main` changes all day here, so `gate` asks for `sync` only when someone changed files your task covers. A review stays good after `sync` as long as the change itself is the same.

**Someone stopped partway?** `agent resume T-012 --as claude`. If they never handed off, add `--take`. Everything they pushed is there. Work they didn't push is still in their folder, on their computer.

**Asked in chat, no task yet?** `agent new "Title" --level routine --files "path/a" --goal ".." --done ".." --as codex` creates and claims it in one step.

## What stops agents overwriting each other

- The first tool to push `task/T-012` owns it. GitHub refuses the second push.
- A task can't be claimed while an active task covers any of the same files.
- Each task gets its own folder, so two tools on one computer never share files.
- Git hooks stop pushes to `main`, pushes that erase commits, secrets. `claim` turns them on.

This only knows about `task/` branches. Older pull requests, and changes made on a website builder, don't show up in `status`.

## Choosing a level and a model

Use the lowest level that fits. Go up one level after two failed tries, not before.

| Level | What it is | Who should do it |
| --- | --- | --- |
| routine | Wording, small layout fixes, docs, a test for existing behavior, removing dead files. One or two files, easy to check. | Local Ollama model, or a provider's smallest model |
| intermediate | A feature or fix inside one area, following a pattern that's already there. | A provider's standard model |
| advanced | Several areas at once, a hard bug, speed, a new calculation following a settled rule. | A provider's strongest model, normal effort |
| critical | Money, tax or law, sign-in, the database, private data. | A strongest model with high effort, then a review by another provider |

A task's level sets who builds it. What it *changes* decides whether it needs a review: `gate` asks for one whenever a sensitive area in `agent.config.json` changes, even on a routine task. OpenCode and Ollama can build but can't give that review, because they may be running a small model.

## Keeping it cheap

- Start a new chat for each task. Paste the output of `brief`, not the history.
- Read the task's files, the rule files named in the brief, and `ARCHITECTURE.md`. Nothing else until you need it.
- Test what you changed while working. Run `verify` once, at the end.
- Review the diff, not the repo.
- One tool per task. Two tools on the same problem costs double.
- Keep three or fewer finished tasks waiting for Seth. Past that, review or fix before building more.
- Turn off usage overages and automatic credit purchases in each provider's own settings. Nothing in this repo can do that for you.

## Setting up each tool

| Tool | What it reads by itself | Setup |
| --- | --- | --- |
| Codex | `AGENTS.md` | None. It stops reading project instructions at 32 KiB by default, so keep `AGENTS.md` short. |
| Claude Code | `CLAUDE.md`, which brings in `AGENTS.md` | None |
| Antigravity | `AGENTS.md` and `GEMINI.md` | None |
| OpenCode | `AGENTS.md` | Pick a model |
| Ollama | Nothing; it only runs models | Run it through OpenCode: `ollama launch opencode --config`, then choose a model on your own computer |

Ollama models with `:cloud` in the name run on Ollama's servers, not on your computer, and have their own limits. Use one only as you would any other outside provider.

Local models take routine tasks only. Give them the `brief`, one task at a time.

## Adding this to another project

In the other project's folder: `node <this repo>/scripts/agent/agent.mjs init --name "Project name"`. It copies the tool and the shared pages, and leaves that project's own documents alone. Then fill in `agent.config.json`. Run the same command again later to update the shared parts.

## What this can't do

- **It isn't a lock on GitHub.** A person or tool can still merge from the website without `gate`. Seth's approval is the real gate.
- **It takes an agent's word on who it is.** `--as` isn't checked, so a review is only as independent as the tool that ran it.
- **A sudden cutoff can lose the last step.** That's why agents push after each one.
