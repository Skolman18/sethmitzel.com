#!/usr/bin/env node
// Lets several AI tools take turns on this repo without redoing or overwriting each other's work.
// GitHub holds all the state: a task is claimed by being first to push its branch, task/<id>.
// Uses only Node and git. Calls no AI and no paid service, and never merges or publishes.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { init } from "./init.mjs";
import * as L from "./lib.mjs";

const HELP = `node scripts/agent/agent.mjs <command>

  status                      every task on every branch, and what to do next
  next [--level routine]      the next task nobody has taken
  brief T-012                 only what's needed to start: the task, its rules, its last handoff
  new "Title" --level intermediate --files "src/a.ts, src/b/**" --goal ".." --done ".."
                              add a task (with --as codex: add it and claim it in one step)
  claim T-012 --as codex      take it, in its own folder and branch (--here: use this folder)
  resume T-012 --as claude    pick up where another tool stopped (--take: it stopped without a handoff)
  verify                      type check, tests and build; saves the result on the task
  handoff --did ".." --left ".." --next ".." [--status active|paused|blocked|complete]
  review --as codex --verdict approve|changes --note ".."
  sync                        bring in the main branch
  gate                        is this branch ready to merge? (never merges)
  check                       task files, generated files and secrets
  setup                       turn on the git hooks
  init                        add this workflow to the project you're in, or update its shared parts

Agents: ${L.AGENTS.join(", ")}`;

const fail = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};
let root = process.cwd();
const git = (args, opts = {}) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"], ...opts }).replace(/\n$/, "");
const tryGit = (args) => {
  try {
    return git(args);
  } catch {
    return null;
  }
};
const why = (e) => String(e.stderr || e.message).trim().split("\n").slice(-3).join(" ");
const now = () => new Date().toISOString().slice(0, 16) + "Z";
const at = (p) => path.join(root, p);
let C = L.readConfig();
const BASE = () => `origin/${C.base}`;
const taskFile = (id) => `${C.tasks}/${id}.md`;
const books = (f) => L.isBookkeeping(f, C.tasks);
/** Files made by a build command from other files in the repo: { files, build }. */
const built = (f) => C.generated.find((g) => L.matchesAny(f, g.files));
/** Bookkeeping, plus data files that scheduled jobs rewrite on their own. */
const ignored = (f) => books(f) || L.matchesAny(f, C.automated);

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) pos.push(argv[i]);
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) opt[argv[i].slice(2)] = argv[++i];
    else opt[argv[i].slice(2)] = true;
  }
  return { pos, opt };
}

const readTask = (id) => {
  if (!/^T-\d{3,}$/.test(id ?? "")) fail("Give a task number, like T-012.");
  if (!existsSync(at(taskFile(id)))) fail(`There's no ${taskFile(id)} here.`);
  return L.parseTask(readFileSync(at(taskFile(id)), "utf8"));
};
const localTasks = () =>
  existsSync(at(C.tasks))
    ? readdirSync(at(C.tasks)).filter((f) => /^T-\d+\.md$/.test(f)).sort().map((f) => {
        try {
          return L.parseTask(readFileSync(at(`${C.tasks}/${f}`), "utf8"));
        } catch (e) {
          return fail(`${C.tasks}/${f}: ${e.message}`);
        }
      })
    : [];
const tasksAt = (ref) =>
  (tryGit(["ls-tree", "--name-only", ref, `${C.tasks}/`]) ?? "").split("\n").filter((f) => /\/T-\d+\.md$/.test(f))
    .map((f) => L.parseTask(git(["show", `${ref}:${f}`])));

function fetch() {
  try {
    git(["fetch", "-q", "--prune", "origin", `+refs/heads/${C.base}:refs/remotes/origin/${C.base}`, "+refs/heads/task/*:refs/remotes/origin/task/*"]);
  } catch (e) {
    fail(`Couldn't reach GitHub, so I can't tell who is working on what. ${why(e)}`);
  }
}
/** Main's tasks, with each unfinished task replaced by the version on its own branch. */
function allTasks() {
  const map = new Map(tasksAt(BASE()).map((t) => [t.id, t]));
  const refs = (tryGit(["for-each-ref", "--format=%(refname:short) %(committerdate:unix)", "refs/remotes/origin/task/"]) ?? "").split("\n").filter(Boolean);
  for (const line of refs) {
    const [ref, when] = line.split(" ");
    const id = ref.split("/").pop();
    if (map.get(id)?.status === "complete") continue;
    const text = tryGit(["show", `${ref}:${taskFile(id)}`]);
    if (text) map.set(id, { ...L.parseTask(text), branch: ref, when: Number(when), merged: false });
  }
  return [...map.values()].sort((a, b) => a.id.localeCompare(b.id));
}
const taken = (tasks) => tasks.filter((t) => t.branch);
/** A finished branch that isn't merged doesn't count as done for the tasks that need it. */
const readyNow = (tasks, level) =>
  L.readyTasks(tasks.map((t) => (t.branch ? { ...t, status: "active" } : t)), level);

const before = () =>
  existsSync(at("docs/development-progress.md")) ? "What was built before this list existed is in [docs/development-progress.md](docs/development-progress.md)." : "";
function writeGenerated() {
  const tasks = localTasks();
  writeFileSync(at("HANDOFF.md"), L.renderHandoff(tasks, C.tasks));
  writeFileSync(at("PROGRESS.md"), L.renderProgress(tasks, C.tasks, before()));
}
const saveTask = (t) => {
  writeFileSync(at(taskFile(t.id)), L.plain(L.formatTask(t)));
  writeGenerated();
};
const BOOKS = () => [C.tasks, "HANDOFF.md", "PROGRESS.md"];
function commitBooks(message) {
  git(["add", ...BOOKS()]);
  if (spawnSync("git", ["diff", "--cached", "--quiet", "--", ...BOOKS()], { cwd: root }).status !== 0)
    git(["commit", "-q", "-m", message, "--", ...BOOKS()]);
}
const currentId = () => {
  const m = /^task\/(T-\d+)$/.exec(git(["branch", "--show-current"]));
  return m ? m[1] : fail("This isn't a task branch. Claim or resume a task first.");
};
const dirty = () =>
  git(["status", "--porcelain", "-uall"]).split("\n").filter(Boolean).map((l) => l.slice(3)).filter((f) => !books(f));
const agentName = (opt) => {
  if (!L.AGENTS.includes(opt.as)) fail(`Say who you are: --as ${L.AGENTS.join("|")}`);
  return opt.as;
};
/** The checks passed on exactly the code that's here now. */
const passed = (t) => Boolean(t.verified?.startsWith(print()) && !t.verified.includes("FAILED"));
const print = () => L.fingerprint(git(["ls-tree", "-r", "HEAD"]), ignored);
function base() {
  return tryGit(["merge-base", BASE(), "HEAD"]) ?? fail(`This copy's history is too short to compare with ${C.base}. Run: git fetch --unshallow origin`);
}
const changed = () =>
  git(["diff", "--name-only", "--no-renames", base(), "HEAD"]).split("\n").filter((f) => f && !books(f));
/** Identifies this branch's own change, so bringing in main doesn't cancel a review of it. */
function changeId() {
  const files = changed();
  if (!files.length) return "none";
  const diff = git(["diff", "--binary", "--full-index", "--no-renames", base(), "HEAD", "--", ...files]);
  const r = spawnSync("git", ["patch-id", "--stable"], { cwd: root, input: diff + "\n", encoding: "utf8" });
  return r.stdout.slice(0, 12) || "none";
}
const push = () => git(["push", "-q", "-u", "origin", "HEAD"]);
const worktree = (id) => path.join(path.dirname(mainRoot()), `${path.basename(mainRoot())}-worktrees`, id);
const mainRoot = () => path.dirname(path.resolve(root, git(["rev-parse", "--git-common-dir"])));

/** Null for a deleted file, or a link to a folder. */
const readText = (f) => {
  try {
    return readFileSync(at(f), "latin1");
  } catch {
    return null;
  }
};
/** Text files that hold a secret, and added files that look like taxpayer records. */
function secretProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (/\.(png|jpe?g|webp|gif|ico|woff2?|ttf|bin|glb|exr|pdf|wasm|zip|gz|mp4|mp3)$/i.test(f)) continue;
    const text = read(f);
    if (text == null || text.includes("\0")) continue;
    for (const s of L.findSecrets(text)) if (!C.allow.some((a) => a.kind === s.kind && L.matchesAny(f, a.files))) out.push(`${f}:${s.line} looks like a secret (${s.kind})`);
  }
  return out;
}

function brief(t) {
  const areas = existsSync(at("docs/rules")) ? readdirSync(at("docs/rules")).filter((f) => f.endsWith(".md")) : [];
  const tracked = git(["ls-files"]).split("\n");
  const rules = areas.filter((f) => {
    const covers = /^Covers: (.*)$/m.exec(readFileSync(at(`docs/rules/${f}`), "utf8"))?.[1];
    return covers && L.overlap(covers.split(",").map((s) => s.trim().replace(/`/g, "")), t.files, tracked).length;
  });
  const log = L.logEntries(t)[0];
  const body = t.body.split(/^## Log\s*$/m)[0].trim();
  console.log(`# ${t.id} ${t.title}
level ${t.level} · status ${t.status} · owner ${t.owner || "nobody"}
May change: ${t.files.join(", ")}
Read first: ${rules.length ? rules.map((r) => `docs/rules/${r}`).join(", ") : "nothing beyond AGENTS.md"}
Checks: ${t.verified || "not run yet"}
Review: ${t.review || "none"}

${body}
${log ? `\n## Last handoff\n\n### ${log}` : ""}`);
}

/** Runs the project's checks that apply to these files. Prints a line each; full output goes to .agent/. */
function runChecks(files) {
  mkdirSync(at(".agent"), { recursive: true });
  const env = { ...process.env, NO_COLOR: "1", NEXT_TELEMETRY_DISABLED: "1" };
  const sh = (cmd) => spawnSync("sh", ["-c", cmd], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, env });
  const wanted = C.checks.filter((c) => !c.when || files.some((f) => L.matchesAny(f, c.when)));
  if (files.some((f) => f.startsWith("scripts/agent/"))) wanted.push({ name: "Workflow tests", run: "node --test scripts/agent/agent.test.mjs" });
  if (C.install && wanted.some((c) => c.install !== false) && !existsSync(at("node_modules"))) {
    const r = sh(C.install);
    if (r.status !== 0) fail(`Couldn't install packages with "${C.install}".\n${`${r.stdout}${r.stderr}`.trim().split("\n").slice(-5).join("\n")}`);
  }
  const done = [];
  const clash = staticCheck(files, true);
  if (clash.length) return { done, failed: { name: "File check", text: `File check failed:\n  - ${clash.join("\n  - ")}` } };
  done.push(`file check passed (${files.length} files)`);
  console.log(`✓ ${done[0]}`);
  for (const c of wanted) {
    const r = sh(c.run);
    const out = `${r.stdout ?? ""}${r.stderr ?? ""}`.replace(/\x1b\[[0-9;]*m/g, "");
    const log = `.agent/${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.log`;
    writeFileSync(at(log), out);
    if (r.status !== 0) {
      // Only the lines that matter, so a failure doesn't fill an agent's context.
      const lines = out.split("\n").filter((l) => /error|FAIL|✗|×|AssertionError|Expected|Received|not ok/i.test(l)).slice(0, 25);
      return { done, failed: { name: c.name, text: `${c.name} failed. Full output: ${log}\n${(lines.length ? lines : out.split("\n").slice(-15)).join("\n")}` } };
    }
    const count = /Tests\s+(\d+ passed.*)/.exec(out)?.[1] ?? /^\S+ pass (\d+)$/m.exec(out)?.[1] ?? /(\d+)(?: tests?:.*?)? passed, 0 failed/.exec(out)?.[1];
    done.push(`${c.name.toLowerCase()} ${count ? count.replace(/^(\d+)$/, "$1 passed") : "passed"}`);
    console.log(`✓ ${done.at(-1)}`);
  }
  return { done };
}

/** Changed files that can't work: broken JavaScript or JSON, leftover merge marks, pages that point at missing files. */
function staticCheck(files, quiet) {
  const out = [];
  for (const f of files.filter((x) => existsSync(at(x)))) {
    if (!/\.(m?js|cjs|json|html?|css|md|ya?ml|tsx?|jsx|py|sql)$/.test(f)) continue;
    const text = readFileSync(at(f), "utf8");
    if (/^(<{7} |>{7} )/m.test(text)) out.push(`${f} still has merge conflict marks`);
    if (/\.(m?js|cjs)$/.test(f)) {
      const r = spawnSync(process.execPath, ["--check", at(f)], { encoding: "utf8" });
      if (r.status !== 0) out.push(`${f}: ${/^\w*Error.*$/m.exec(r.stderr)?.[0] ?? "can't be read as JavaScript"}`);
    }
    if (/\.json$/.test(f) && !/(^|\/)(tsconfig[^/]*|\.vscode\/.*)\.json$/.test(f)) {
      try {
        JSON.parse(text);
      } catch (e) {
        out.push(`${f}: ${e.message}`);
      }
    }
    if (C.pages && /\.html?$/.test(f))
      for (const [, url] of text.replace(/<script(?![^>]*\bsrc=)[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, "").matchAll(/<(?:script|img|link|source)\b[^>]*?\s(?:src|href)="([^"#?]+)[^"]*"/g)) {
        if (/^([a-z]+:|\/\/|\$|\{)/i.test(url)) continue;
        const target = url.startsWith("/") ? url.slice(1) : path.posix.join(path.posix.dirname(f), url);
        if (!existsSync(at(decodeURI(target)))) out.push(`${f} points at ${url}, which isn't there`);
      }
    if (C.pages && /\.md$/.test(f) && /\{[{%]/.test(text)) out.push(`${f} has "{" followed by "{" or "%", which can stop the site from publishing`);
  }
  if (!quiet) console.log(out.length ? `✗ ${out.join("\n✗ ")}` : `✓ ${files.length} changed files look fine`);
  if (!quiet && out.length) process.exit(1);
  return out;
}

/** Starts a task: checks nobody is in its files, then claims it by pushing its branch first. */
function take(t, opt) {
  const who = agentName(opt);
  const id = t.id;
  const tasks = allTasks();
  if (t.branch) fail(`${id} already belongs to ${t.owner}. Use resume to pick it up.`);
  if (t.status !== "ready") fail(`${id} is ${t.status}, so it can't be started.`);
  const waits = t.needs.filter((n) => !tasks.some((x) => x.id === n && x.status === "complete" && !x.branch));
  if (waits.length) fail(`${id} needs ${waits.join(", ")} merged first.`);
  if (who === "ollama" && t.level !== "routine") fail(`Local models take routine tasks only; ${id} is ${t.level}.`);
  const tracked = git(["ls-tree", "-r", "--name-only", BASE()]).split("\n");
  for (const o of taken(tasks)) {
    const both = L.overlap(t.files, o.files, tracked).filter((f) => !built(f));
    if (both.length) fail(`${o.id} (${o.owner}) is already changing ${both.slice(0, 3).join(", ")}${both.length > 3 ? "…" : ""}. Take another task or wait.`);
  }
  const branch = `task/${id}`;
  const home = root;
  if (opt.here) {
    if (dirty().length) fail("Commit or set aside the changes in this folder first.");
    git(["switch", "-q", "-c", branch, BASE()]);
  } else {
    const dir = worktree(id);
    mkdirSync(path.dirname(dir), { recursive: true });
    git(["worktree", "add", "-q", "-b", branch, dir, BASE()]);
    root = dir;
  }
  commands.setup();
  // A task made just now isn't on main yet, so its file is written here.
  const mine = existsSync(at(taskFile(id))) ? readTask(id) : t;
  saveTask(L.addLog({ ...mine, status: "active", owner: who, builders: [...new Set([...mine.builders, who])] }, `${now()} · ${who} · active\n\nClaimed.`));
  commitBooks(`${id}: claimed by ${who} (${process.pid}-${Date.now()})`);
  try {
    push();
  } catch (e) {
    const dir = root;
    root = home;
    fail(`GitHub didn't accept the claim, most likely because another tool claimed ${id} first. Nothing of theirs was changed. Your unused copy is ${opt.here ? `branch ${branch}` : dir}. ${why(e)}`);
  }
  console.log(`✓ ${id} is yours. Work in ${root}\n`);
  brief(readTask(id));
}

const commands = {
  help: () => console.log(HELP),

  setup() {
    git(["config", "core.hooksPath", ".githooks"]);
    console.log("✓ Git hooks are on for this copy.");
  },

  status() {
    fetch();
    const tasks = allTasks();
    for (const t of tasks.filter((x) => x.status !== "complete" || x.branch)) {
      const age = t.when ? ` · ${Math.round((Date.now() / 1000 - t.when) / 3600)}h ago` : "";
      const state = t.branch && t.status === "complete" ? "complete, not merged" : t.status;
      console.log(`${t.id}  ${state.padEnd(9)} ${t.level.padEnd(12)} ${(t.owner || "-").padEnd(11)} ${t.title}${age}`);
    }
    const [next] = readyNow(tasks);
    console.log(next ? `\nNext: ${next.id} (${next.level}) ${next.title}` : "\nNothing is ready to start.");
  },

  next(_, opt) {
    fetch();
    const [t] = readyNow(allTasks(), opt.level);
    console.log(t ? `${t.id} (${t.level}) ${t.title}\nclaim ${t.id} --as <you>` : "Nothing is ready at that level.");
  },

  brief: ([id]) => brief(readTask(id ?? currentId())),

  new([title], opt) {
    if (!title || !opt.level || !opt.files) fail('new "Title" --level <level> --files "a, b"');
    fetch();
    const nums = [...localTasks(), ...allTasks()].map((t) => Number(t.id.slice(2)));
    const id = `T-${String(Math.max(0, ...nums) + 1).padStart(3, "0")}`;
    const t = {
      id, title, level: opt.level, status: "ready", owner: "", builders: [], needs: opt.needs ? String(opt.needs).split(",").map((s) => s.trim()) : [],
      files: String(opt.files).split(",").map((s) => s.trim()).filter(Boolean),
      body: `\n## Goal\n\n${opt.goal ?? "TODO"}\n\n## Done when\n\n- ${opt.done ?? "TODO"}\n\n## Log\n`,
    };
    const bad = L.taskProblems(t);
    if (bad.length) fail(bad.join("; "));
    if (opt.as) {
      if (!opt.goal || !opt.done) fail("To start right away, give --goal and --done too.");
      return take(t, opt);
    }
    saveTask(t);
    console.log(`✓ ${taskFile(id)}. Fill in the goal and "Done when", then get it onto ${C.base} so others can see it.`);
  },

  claim([id], opt) {
    agentName(opt);
    fetch();
    take(allTasks().find((x) => x.id === id) ?? fail(`${id} isn't on ${C.base} yet.`), opt);
  },

  resume([id], opt) {
    const who = agentName(opt);
    fetch();
    const t = allTasks().find((x) => x.id === id);
    if (!t?.branch) fail(`${id} hasn't been started. Use claim.`);
    if (who === "ollama" && t.level !== "routine") fail(`Local models take routine tasks only; ${id} is ${t.level}.`);
    if (t.status === "active" && t.owner !== who && !opt.take)
      fail(`${t.owner} still has ${id}. If it has stopped (say, it hit its usage limit), run this again with --take.`);
    const branch = `task/${id}`;
    const trees = git(["worktree", "list", "--porcelain"]).split("\n\n");
    const open = trees.find((x) => x.includes(`branch refs/heads/${branch}`));
    if (open) root = /^worktree (.*)$/m.exec(open)[1];
    else {
      const has = tryGit(["rev-parse", "-q", "--verify", `refs/heads/${branch}`]);
      if (opt.here) {
        if (dirty().length) fail("Commit or set aside the changes in this folder first.");
        git(has ? ["switch", "-q", branch] : ["switch", "-q", "-c", branch, "--track", `origin/${branch}`]);
      } else {
        const dir = worktree(id);
        mkdirSync(path.dirname(dir), { recursive: true });
        git(has ? ["worktree", "add", "-q", dir, branch] : ["worktree", "add", "-q", "--track", "-b", branch, dir, `origin/${branch}`]);
        root = dir;
      }
    }
    const left = dirty();
    try {
      git(["merge", "-q", "--ff-only", `origin/${branch}`]);
    } catch (e) {
      fail(`The copy in ${root} doesn't match GitHub's. Sort that out by hand; nothing was changed. ${why(e)}`);
    }
    commands.setup();
    const mine = readTask(id);
    saveTask(L.addLog({ ...mine, status: "active", owner: who, builders: [...new Set([...mine.builders, who])] }, `${now()} · ${who} · active\n\nPicked up from ${mine.owner || "nobody"}.`));
    commitBooks(`${id}: resumed by ${who}`);
    push();
    console.log(`✓ ${id} is yours. Work in ${root}`);
    if (left.length) console.log(`! Unsaved work was left here: ${left.join(", ")}. Look at it before changing anything.`);
    const all = L.logEntries(mine);
    console.log("");
    brief({ ...mine, status: "active", owner: who, body: `${mine.body.split(/^## Log\s*$/m)[0]}\n## Log\n\n${all[0] ? `### ${all[0]}` : ""}` });
  },

  verify() {
    const id = currentId();
    if (dirty().length) fail(`Commit first, so the result belongs to a saved version: ${dirty().join(", ")}`);
    const start = print();
    if (tryGit(["merge-base", BASE(), "HEAD"]) === null) fetch();
    const { done, failed } = runChecks(changed());
    if (failed) {
      saveTask({ ...readTask(id), verified: `${start} · ${now()} · FAILED at ${failed.name.toLowerCase()}` });
      fail(failed.text);
    }
    if (dirty().length || print() !== start) fail(`The checks changed files: ${dirty().join(", ")}. Commit or fix that, then run again.`);
    saveTask({ ...readTask(id), verified: `${start} · ${now()} · ${done.join(", ")}` });
    commitBooks(`${id}: checks passed`);
    console.log("Saved on the task. Run handoff to push it.");
  },

  // The same checks on GitHub, for a pull request. Changes nothing.
  ci() {
    commands.check();
    const { failed } = runChecks(changed());
    if (failed) fail(failed.text);
  },

  static: () => staticCheck(changed()),

  handoff(_, opt) {
    const id = currentId();
    const status = opt.status ?? "paused";
    if (!["active", "paused", "blocked", "complete"].includes(status)) fail("--status is active, paused, blocked or complete");
    for (const k of ["did", "left", "next"]) if (typeof opt[k] !== "string") fail(`Say --${k} "..."  (use "nothing" if so)`);
    if (dirty().length) fail(`Commit your work first, even if it's unfinished: ${dirty().join(", ")}`);
    const t = readTask(id);
    if (status === "complete" && !passed(t)) fail("The checks haven't passed on this exact code. Run verify first.");
    const files = tryGit(["merge-base", BASE(), "HEAD"]) ? changed() : [];
    const result = !t.verified ? "not run" : t.verified.startsWith(print()) ? t.verified : `${t.verified} (older code; run verify again)`;
    const entry = `${now()} · ${t.owner} · ${status}

- Done: ${opt.did}
- Still open: ${opt.left}
- Test results: ${result}
- Files changed: ${files.length ? files.slice(0, 40).join(", ") + (files.length > 40 ? ` and ${files.length - 40} more` : "") : "none"}
- Next step: ${opt.next}`;
    if (L.findSecrets(entry).length) fail("The handoff looks like it holds a secret. Take it out.");
    saveTask(L.addLog({ ...t, status }, entry));
    commitBooks(`${id}: handoff (${status})`);
    push();
    console.log(`✓ ${id} saved to GitHub as ${status}. Any tool can now run: resume ${id} --as <name>`);
  },

  review(_, opt) {
    const who = agentName(opt);
    const id = currentId();
    if (!["approve", "changes"].includes(opt.verdict) || typeof opt.note !== "string") fail('review --as <name> --verdict approve|changes --note "what you checked"');
    if (dirty().length) fail("Review the saved version: this folder has changes that aren't committed.");
    fetch();
    const t = readTask(id);
    if (t.builders.includes(who)) fail(`${who} worked on ${id}, so the review has to come from another tool or Seth.`);
    if (!L.REVIEWERS.includes(who)) fail(`Reviews come from ${L.REVIEWERS.join(", ")}.`);
    saveTask(L.addLog({ ...t, review: `${opt.verdict} · ${who} · ${changeId()} · ${now()}` }, `${now()} · ${who} · review: ${opt.verdict}\n\n${opt.note}`));
    commitBooks(`${id}: reviewed by ${who} (${opt.verdict})`);
    push();
    console.log(`✓ Review saved: ${opt.verdict}`);
  },

  sync() {
    const id = currentId();
    if (dirty().length) fail("Commit your work first.");
    fetch();
    base();
    const r = spawnSync("git", ["merge", "--no-edit", BASE()], { cwd: root, encoding: "utf8" });
    if (r.status !== 0) {
      const stuck = git(["diff", "--name-only", "--diff-filter=U"]).split("\n").filter(Boolean);
      const real = stuck.filter((f) => f !== "HANDOFF.md" && f !== "PROGRESS.md" && !built(f));
      if (!stuck.length || real.length) {
        tryGit(["merge", "--abort"]);
        fail(`${C.base} and ${id} both changed ${real.join(", ") || "something"}. The merge was undone. Merge by hand, keeping both sides' intent.`);
      }
      // Both sides rebuilt the same file: build it again from the merged source.
      const again = new Set(stuck.map(built).filter(Boolean));
      for (const g of again) {
        const b = spawnSync("sh", ["-c", g.build], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
        if (b.status !== 0) {
          tryGit(["merge", "--abort"]);
          fail(`Rebuilding ${g.files.join(", ")} failed, so the merge was undone.\n${`${b.stdout}${b.stderr}`.trim().split("\n").slice(-8).join("\n")}`);
        }
      }
      writeGenerated();
      git(["add", "HANDOFF.md", "PROGRESS.md", ...stuck.filter(built)]);
      git(["commit", "-q", "--no-edit"]);
      if (again.size) console.log(`✓ Rebuilt ${stuck.filter(built).join(", ")} from the merged source`);
    }
    writeGenerated();
    commitBooks(`${id}: refresh handoff after bringing in ${C.base}`);
    console.log(`✓ ${id} is up to date with ${C.base}. Run verify again.`);
  },

  check() {
    const problems = [];
    const tasks = localTasks();
    const ids = new Set(tasks.map((t) => t.id));
    for (const t of tasks) {
      for (const p of L.taskProblems(t)) problems.push(`${taskFile(t.id)}: ${p}`);
      for (const n of t.needs) if (!ids.has(n)) problems.push(`${taskFile(t.id)}: needs ${n}, which doesn't exist`);
    }
    const files = git(["ls-files"]).split("\n");
    for (const f of files.filter((x) => x.startsWith(`${C.tasks}/T-`))) if (!ids.has(path.basename(f, ".md"))) problems.push(`${f}: the id inside doesn't match the file name`);
    if (tasks.length)
      for (const [f, want] of [["HANDOFF.md", L.renderHandoff(tasks, C.tasks)], ["PROGRESS.md", L.renderProgress(tasks, C.tasks, before())]])
        if (!existsSync(at(f)) || readFileSync(at(f), "utf8") !== want) problems.push(`${f} is out of date: run refresh`);
    if (C.pages) for (const f of files.filter((x) => x.endsWith(".md") && !x.includes("/."))) if (/\{[{%]/.test(readText(f) ?? "")) problems.push(`${f} has "{" followed by "{" or "%", which can stop the site from publishing`);
    problems.push(...secretProblems(files, readText));
    if (problems.length) fail(problems.join("\n✗ "));
    console.log(`✓ ${tasks.length} tasks, handoff files current, no secrets found in ${files.length} files`);
  },

  refresh: () => writeGenerated(),

  init(_, opt) {
    init({ root, from: path.dirname(fileURLToPath(import.meta.url)), config: C, name: opt.name });
    writeGenerated();
    commands.setup();
    console.log("✓ The shared parts are in place. Next: fill in agent.config.json, ARCHITECTURE.md and TESTING.md for this project.");
  },

  gate() {
    const id = currentId();
    fetch();
    const problems = [];
    const t = readTask(id);
    const files = changed();
    if (dirty().length) problems.push(`changes that aren't committed: ${dirty().join(", ")}`);
    if (git(["rev-parse", "HEAD"]) !== tryGit(["rev-parse", `origin/task/${id}`])) problems.push("this copy and GitHub's differ: push first");
    if (base() !== git(["rev-parse", BASE()])) {
      const theirs = git(["diff", "--name-only", "--no-renames", base(), BASE()]).split("\n").filter((f) => f && !ignored(f));
      const both = C.sync === "overlap" ? theirs.filter((f) => files.includes(f) || built(f) || L.matchesAny(f, t.files)) : theirs;
      if (both.length) problems.push(`${C.base} has moved on (${both.slice(0, 3).join(", ")}${both.length > 3 ? "…" : ""}): run sync, then verify`);
    }
    if (t.status !== "complete") problems.push(`the task is ${t.status}: finish it and hand off as complete`);
    if (!passed(t)) problems.push("the checks haven't passed on this exact code: run verify");
    const outside = files.filter((f) => !L.matchesAny(f, t.files) && !built(f));
    if (outside.length) problems.push(`files outside the task: ${outside.join(", ")}. Undo them, or add them to the task's files line if they belong`);
    const tracked = git(["ls-files"]).split("\n");
    for (const o of taken(allTasks())) {
      if (o.id === id) continue;
      const both = L.overlap(files, o.files, tracked);
      if (both.length) console.log(`! ${o.id} (${o.owner}) also covers ${both.slice(0, 3).join(", ")}. It will need sync after this merges.`);
    }
    const reasons = L.sensitiveReasons(files, C.sensitive);
    if (t.level === "critical") reasons.push("critical task");
    if (reasons.length) {
      const [verdict, who, change] = (t.review ?? "").split(" · ");
      if (verdict !== "approve") problems.push(`needs a review by another tool or Seth (${reasons.join(", ")})`);
      else if (t.builders.includes(who) || !L.REVIEWERS.includes(who)) problems.push(`${who} can't review this one`);
      else if (change !== changeId()) problems.push("the code changed after it was reviewed: review it again");
    }
    const added = git(["diff", "--name-only", "--no-renames", "--diff-filter=A", base(), "HEAD"]).split("\n");
    if (C.records) for (const f of added.filter(L.looksLikeRecord)) problems.push(`${f} could be a private record. Made-up samples go in a fixtures folder`);
    problems.push(...secretProblems(files, readText));
    if (problems.length) fail(`${id} isn't ready to merge:\n  - ${problems.join("\n  - ")}`);
    console.log(`✓ ${id} passes every check. Merging and publishing still need Seth's go-ahead.`);
  },

  // Called by .githooks.
  "hook-pre-commit"() {
    const list = (f) => git(["diff", "--cached", "--name-only", `--diff-filter=${f}`]).split("\n").filter(Boolean);
    const problems = secretProblems(list("ACMR"), (f) => tryGit(["show", `:${f}`]));
    if (C.records) for (const f of list("A").filter(L.looksLikeRecord)) problems.push(`${f} could be a private record. Made-up samples go in a fixtures folder`);
    if (problems.length) fail(`Not committed:\n  - ${problems.join("\n  - ")}`);
  },
  "hook-pre-push"() {
    for (const line of readFileSync(0, "utf8").split("\n").filter(Boolean)) {
      const [, local, ref, remote] = line.split(" ");
      const none = /^0+$/;
      if (["refs/heads/main", `refs/heads/${C.base}`].includes(ref)) fail(`Not pushed: ${ref.slice(11)} only changes through a pull request that Seth approves.`);
      if (none.test(remote) || none.test(local)) continue;
      if (spawnSync("git", ["merge-base", "--is-ancestor", remote, local], { cwd: root }).status !== 0)
        fail(`Not pushed: this would erase commits already on GitHub (${ref}). Fetch and merge them first.`);
    }
  },
};

root = tryGit(["rev-parse", "--show-toplevel"]) ?? fail("Run this inside the repo.");
const [cmd = "help", ...rest] = process.argv.slice(2);
const { pos, opt } = parseArgs(rest);
try {
  C = L.readConfig(existsSync(at("agent.config.json")) ? readFileSync(at("agent.config.json"), "utf8") : "");
} catch (e) {
  fail(`agent.config.json can't be read: ${e.message}`);
}
if (!Object.hasOwn(commands, cmd)) fail(`Unknown command "${cmd}".\n\n${HELP}`);
try {
  commands[cmd](pos, opt);
} catch (e) {
  fail(why(e));
}
