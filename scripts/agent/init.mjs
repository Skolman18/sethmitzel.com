// Adds the shared workflow to a project, or brings its shared parts up to date. To set up another
// repo: cd into it, then run `node <path to this folder>/agent.mjs init --name "Project name"`.
// Writes only between the marks below in AGENTS.md, and never replaces a project's own documents.
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const START = "<!-- AGENT-WORKFLOW:START (shared by every project; `agent.mjs init` rewrites this part) -->";
const END = "<!-- AGENT-WORKFLOW:END -->";
const BUILT_IN = ["dependencies and settings", "checks", "these rules"];
const sentence = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : (list[0] ?? ""));

export function rules(c) {
  return `${START}

## Start here

Several AI tools take turns on this repo: Codex, Claude Code, Antigravity, OpenCode and local Ollama models. GitHub is the only shared memory, so work that isn't pushed doesn't exist for the next tool.

1. \`node scripts/agent/agent.mjs status\` shows every task, who has it and what's next.
2. \`node scripts/agent/agent.mjs claim T-012 --as codex\` takes a task in its own branch and folder, and prints its brief. To continue someone else's, use \`resume\`. Both tell you which \`docs/rules/\` files to read, if any.
3. Read the brief, the rule files it names and the files the task lists. Use \`ARCHITECTURE.md\` to find anything else. Don't scan the whole repo.
4. Work in small commits. After each finished step, run \`handoff --status active\` so nothing is lost if you're cut off.
5. \`verify\`, then \`handoff\`. When you're close to your usage limit, hand off first, as \`paused\`.

Commands and model choice: \`docs/ai-workflow.md\`. Tests: \`TESTING.md\`.

**Asked for something in chat with no task?** Make one and start it in one step: \`new "Title" --level intermediate --files "path/a, folder/**" --goal ".." --done ".." --as codex\`.

## Rules for every tool

- **Seth decides.** Only Seth approves merging to \`${c.base}\`, publishing, and anything that costs money. "Push live" means merge and publish; until he says it, stop at a draft pull request.${c.publish ? ` ${c.publish}` : ""}
- **Keep what works.** Don't change features, looks, data or structure the task didn't ask for. If you spot something else, add a task for it.
- **Stay in your files.** Change only what the task's \`files\` line covers. If it must grow, edit the line and check \`status\` for overlap.
- **Never erase others' work.** No force pushes, no rewriting pushed commits, no deleting another tool's branch or folder, no pushing to \`${c.base}\`.
- **Passing checks only.** \`gate\` must pass before a pull request is called ready. Report failures as they are; never skip, delete or loosen a test to get a pass.
- **A second opinion on anything that matters.** Changes to ${sentence([...c.sensitive.map(([why]) => why), ...BUILT_IN])} need a review by a different provider, or by Seth. The builder never reviews its own work.
- **Nothing that costs money.** No paid APIs, paid packages, new subscriptions, credit top-ups or usage-based overflow. At a limit, hand off instead.
- **No private data, no secrets.** Never put ${c.private || "passwords, keys or anyone's private information"} in code, tests, tasks, commits, pull requests or an AI chat. Use made-up data only.

${END}`;
}

const claude = `@AGENTS.md

## Claude Code only

- Your name in task commands is \`claude\`.
- \`docs/rules/\` files load only when you read them. Read the ones the brief names; don't import them here.
- In a cloud session with one checkout, use \`claim T-012 --as claude --here\`.
- Subagents each start cold and cost the most. Use one only when Seth asks for it.
- To read another tool's work, review the diff (\`git diff origin/main...HEAD\`), not the whole repo.
`;
const gemini = `# Google Antigravity

Antigravity loads \`AGENTS.md\` by itself. Everything there applies; this file only adds what's specific to Antigravity.

- Your name in task commands is \`antigravity\`.
- Give each parallel agent its own claimed task. Two agents never share a folder.
- Read the \`docs/rules/\` files the brief names. Don't load them all.
- Don't let the browser agent sign in to a live app or change live data.
- Leave credit overages off. At the limit, run \`handoff\` and stop.
`;

const workflow = (c) => `# Working with several AI tools

How Codex, Claude Code, Antigravity, OpenCode and local Ollama models share this repo. The rules are in \`AGENTS.md\`; this page has the commands and how to choose a model. Every one of Seth's projects uses the same workflow.

\`agent\` below means \`node scripts/agent/agent.mjs\`. It needs only Node and git, calls no AI, and never merges or publishes. This project's checks and sensitive areas are in \`agent.config.json\`.

## A task from start to finish

\`\`\`sh
agent status                            # what's open, who has it, what's next
agent claim T-012 --as codex            # own branch (task/T-012) and own folder
#   …work in small commits…
agent handoff --status active --did ".." --left ".." --next ".."   # after each finished step
agent verify                            # this project's checks
agent handoff --status complete --did ".." --left "nothing" --next "review"
agent review --as claude --verdict approve --note "what was checked"   # another tool, when needed
agent gate                              # ready to merge?
\`\`\`

Then open a pull request and wait for Seth. ${c.sync === "overlap" ? `\`${c.base}\` changes all day here, so \`gate\` asks for \`sync\` only when someone changed files your task covers.` : `If \`${c.base}\` has moved, run \`sync\`, then \`verify\` and \`handoff\` again.`} A review stays good after \`sync\` as long as the change itself is the same.

**Someone stopped partway?** \`agent resume T-012 --as claude\`. If they never handed off, add \`--take\`. Everything they pushed is there. Work they didn't push is still in their folder, on their computer.

**Asked in chat, no task yet?** \`agent new "Title" --level routine --files "path/a" --goal ".." --done ".." --as codex\` creates and claims it in one step.

## What stops agents overwriting each other

- The first tool to push \`task/T-012\` owns it. GitHub refuses the second push.
- A task can't be claimed while an active task covers any of the same files.
- Each task gets its own folder, so two tools on one computer never share files.
- Git hooks stop pushes to \`${c.base}\`, pushes that erase commits, secrets${c.records ? ", and files that look like private records" : ""}. \`claim\` turns them on.

This only knows about \`task/\` branches. Older pull requests, and changes made on a website builder, don't show up in \`status\`.

## Choosing a level and a model

Use the lowest level that fits. Go up one level after two failed tries, not before.

| Level | What it is | Who should do it |
| --- | --- | --- |
| routine | Wording, small layout fixes, docs, a test for existing behavior, removing dead files. One or two files, easy to check. | Local Ollama model, or a provider's smallest model |
| intermediate | A feature or fix inside one area, following a pattern that's already there. | A provider's standard model |
| advanced | Several areas at once, a hard bug, speed, a new calculation following a settled rule. | A provider's strongest model, normal effort |
| critical | Money, tax or law, sign-in, the database, private data. | A strongest model with high effort, then a review by another provider |

A task's level sets who builds it. What it *changes* decides whether it needs a review: \`gate\` asks for one whenever a sensitive area in \`agent.config.json\` changes, even on a routine task. OpenCode and Ollama can build but can't give that review, because they may be running a small model.

## Keeping it cheap

- Start a new chat for each task. Paste the output of \`brief\`, not the history.
- Read the task's files, the rule files named in the brief, and \`ARCHITECTURE.md\`. Nothing else until you need it.
- Test what you changed while working. Run \`verify\` once, at the end.
- Review the diff, not the repo.
- One tool per task. Two tools on the same problem costs double.
- Keep three or fewer finished tasks waiting for Seth. Past that, review or fix before building more.
- Turn off usage overages and automatic credit purchases in each provider's own settings. Nothing in this repo can do that for you.

## Setting up each tool

| Tool | What it reads by itself | Setup |
| --- | --- | --- |
| Codex | \`AGENTS.md\` | None. It stops reading project instructions at 32 KiB by default, so keep \`AGENTS.md\` short. |
| Claude Code | \`CLAUDE.md\`, which brings in \`AGENTS.md\` | None |
| Antigravity | \`AGENTS.md\` and \`GEMINI.md\` | None |
| OpenCode | \`AGENTS.md\` | Pick a model |
| Ollama | Nothing; it only runs models | Run it through OpenCode: \`ollama launch opencode --config\`, then choose a model on your own computer |

Ollama models with \`:cloud\` in the name run on Ollama's servers, not on your computer, and have their own limits. Use one only as you would any other outside provider.

Local models take routine tasks only. Give them the \`brief\`, one task at a time.

## Adding this to another project

In the other project's folder: \`node <this repo>/scripts/agent/agent.mjs init --name "Project name"\`. It copies the tool and the shared pages, and leaves that project's own documents alone. Then fill in \`agent.config.json\`. Run the same command again later to update the shared parts.

## What this can't do

- **It isn't a lock on GitHub.** A person or tool can still merge from the website without \`gate\`. Seth's approval is the real gate.
- **It takes an agent's word on who it is.** \`--as\` isn't checked, so a review is only as independent as the tool that ran it.
- **A sudden cutoff can lose the last step.** That's why agents push after each one.
`;

const tasksPage = `# Tasks

One file per task, so two tools never edit the same list. The commands in \`docs/ai-workflow.md\` keep the header up to date.

- **level:** routine, intermediate, advanced or critical
- **status:** ready, blocked, active, paused or complete
- **files:** everything the task may change (\`dir/**\` for a whole folder). This is what stops two tools colliding, so keep it narrow.
- **needs:** tasks that must be merged first
- **verified, review:** filled in by \`verify\` and \`review\`

A good task fits in one sitting, can be tested by itself, and says exactly what "done" means. Split anything bigger.
`;
const pullRequest = `**Task:** T-

**What changed and why**

**Checks** (from \`agent verify\`)

**Reviewed by** (another tool or Seth; needed for the sensitive areas in \`agent.config.json\`)

- [ ] \`node scripts/agent/agent.mjs gate\` passes
- [ ] No private data
- [ ] Seth has said to merge
`;

export function init({ root, from, config, name }) {
  const at = (p) => path.join(root, p);
  const put = (p, text, keep) => {
    if (keep && existsSync(at(p))) return;
    mkdirSync(path.dirname(at(p)), { recursive: true });
    writeFileSync(at(p), text);
  };
  const to = at("scripts/agent");
  if (path.resolve(from) !== path.resolve(to)) {
    cpSync(from, to, { recursive: true });
    cpSync(path.resolve(from, "../../.githooks"), at(".githooks"), { recursive: true });
  }
  for (const h of ["pre-commit", "pre-push"]) chmodSync(at(`.githooks/${h}`), 0o755);
  put("agent.config.json", `${JSON.stringify({ name: name ?? path.basename(root), checks: [], sensitive: [] }, null, 2)}\n`, true);

  // The shared rules sit between two marks; everything else in AGENTS.md is the project's own.
  const old = existsSync(at("AGENTS.md")) ? readFileSync(at("AGENTS.md"), "utf8") : `# ${name ?? config.name}\n`;
  const a = old.indexOf("<!-- AGENT-WORKFLOW:START");
  const b = old.indexOf(END);
  const block = rules(config);
  put("AGENTS.md", a >= 0 && b > a ? old.slice(0, a) + block + old.slice(b + END.length) : `${old.trimEnd()}\n\n${block}\n`);

  put("CLAUDE.md", claude.replaceAll("origin/main", `origin/${config.base}`), true);
  put("GEMINI.md", gemini, true);
  put("docs/ai-workflow.md", workflow(config));
  put(`${config.tasks}/README.md`, tasksPage);
  put(".github/pull_request_template.md", pullRequest, true);
  put("ROADMAP.md", `# Roadmap\n\nWhere this project is going. The work itself is split into small tasks in \`${config.tasks}/\`; \`PROGRESS.md\` lists them, and \`HANDOFF.md\` says what to do next.\n`, true);
  put("ARCHITECTURE.md", "# Architecture\n\nTODO: a short map of where things are, so nobody has to scan the repo.\n", true);
  put("TESTING.md", "# Testing\n\n`node scripts/agent/agent.mjs verify` runs the checks listed in `agent.config.json`.\n", true);
  const ignore = existsSync(at(".gitignore")) ? readFileSync(at(".gitignore"), "utf8") : "";
  if (!/^\.agent\/$/m.test(ignore)) put(".gitignore", `${ignore.trimEnd()}${ignore.trim() ? "\n\n" : ""}# Local check results from scripts/agent\n.agent/\n`);
}
