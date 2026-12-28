// Two pretend agents share a throwaway "GitHub" (a bare repo). Run: bun run agent:test
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import * as L from "./lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const made = [];
after(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

let box, a, b, env;
const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", env, stdio: ["ignore", "pipe", "pipe"] }).trim();
const run = (cwd, ...args) => {
  const r = spawnSync(process.execPath, ["scripts/agent/agent.mjs", ...args], { cwd, encoding: "utf8", env });
  return { ok: r.status === 0, out: r.stdout + r.stderr };
};
const good = (cwd, ...args) => {
  const r = run(cwd, ...args);
  assert.ok(r.ok, `${args.join(" ")}\n${r.out}`);
  return r.out;
};
const bad = (re, cwd, ...args) => {
  const r = run(cwd, ...args);
  assert.ok(!r.ok, `${args.join(" ")} should have failed\n${r.out}`);
  assert.match(r.out, re);
};
const put = (cwd, f, text) => {
  mkdirSync(path.dirname(path.join(cwd, f)), { recursive: true });
  writeFileSync(path.join(cwd, f), text);
};
const commit = (cwd, f, text, msg = "work") => {
  put(cwd, f, text);
  git(cwd, "add", f);
  git(cwd, "commit", "-qm", msg);
};
const task = (id, level, files, extra = {}) =>
  L.formatTask({ id, title: `Task ${id}`, level, status: "ready", owner: "", builders: [], needs: [], files, body: "\n## Goal\n\nx\n\n## Done when\n\n- y\n", ...extra });
const wt = (root, id) => path.join(path.dirname(root), `${path.basename(root)}-worktrees`, id);
const CONFIG = { name: "Test", checks: [{ name: "Tests", run: "bun run test" }], sensitive: [["tax math", ["src/lib/tax/**"]]], automated: ["feed.json"] };
const HAND = ["--did", "part one", "--left", "part two", "--next", "write part two"];

beforeEach(() => {
  box = realpathSync(mkdtempSync(path.join(os.tmpdir(), "agent-")));
  made.push(box);
  // A stand-in for bun: `bun run test` fails when src/broken exists.
  put(box, "bin/bun", '#!/bin/sh\n[ "$2" = test ] && [ -f src/broken ] && { echo "FAIL src/broken"; exit 1; }\n[ "$2" = test ] && echo " Tests  7 passed (7)"\nexit 0\n');
  chmodSync(path.join(box, "bin/bun"), 0o755);
  env = { ...process.env, PATH: `${box}/bin:${process.env.PATH}`, GIT_CONFIG_GLOBAL: path.join(box, "gitconfig"), GIT_CONFIG_NOSYSTEM: "1" };
  for (const k of Object.keys(env)) if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|CONFIG_(COUNT|KEY|VALUE|PARAMETERS))/.test(k)) delete env[k];
  put(box, "gitconfig", "[user]\n name = t\n email = t@example.com\n[init]\n defaultBranch = main\n");
  git(box, "init", "-q", "--bare", "hub.git");
  a = path.join(box, "a");
  b = path.join(box, "b");
  git(box, "clone", "-q", "hub.git", "a");
  cpSync(here, path.join(a, "scripts/agent"), { recursive: true });
  cpSync(path.join(repo, ".githooks"), path.join(a, ".githooks"), { recursive: true });
  put(a, ".gitignore", ".agent/\nnode_modules\n");
  put(a, "agent.config.json", JSON.stringify(CONFIG));
  put(a, "feed.json", "{}");
  put(a, "src/ui/button.ts", "1\n");
  put(a, "src/lib/tax/rate.ts", "1\n");
  put(a, "tasks/T-001.md", task("T-001", "routine", ["src/ui/**"]));
  put(a, "tasks/T-002.md", task("T-002", "intermediate", ["src/ui/button.ts"]));
  put(a, "tasks/T-003.md", task("T-003", "advanced", ["src/lib/tax/**"]));
  put(a, "tasks/T-004.md", task("T-004", "routine", ["docs/a.md"], { needs: ["T-001"] }));
  good(a, "refresh");
  git(a, "add", "-A");
  git(a, "commit", "-qm", "start");
  git(a, "push", "-q", "origin", "HEAD:main");
  git(box, "clone", "-q", "hub.git", "b");
});

test("one task, one owner; overlapping files and waiting tasks can't be claimed", () => {
  good(a, "claim", "T-001", "--as", "codex");
  bad(/already belongs to codex/, b, "claim", "T-001", "--as", "claude");
  bad(/T-001 \(codex\) is already changing src\/ui\/button.ts/, b, "claim", "T-002", "--as", "claude");
  bad(/needs T-001 merged first/, b, "claim", "T-004", "--as", "claude");
  bad(/routine tasks only/, b, "claim", "T-003", "--as", "ollama");
  good(b, "claim", "T-003", "--as", "claude");
  const s = good(b, "status");
  assert.match(s, /T-001 +active +routine +codex/);
  assert.match(s, /T-003 +active +advanced +claude/);
});

test("a request made in chat becomes a claimed task in one step", () => {
  bad(/--goal and --done/, a, "new", "Bigger button", "--level", "routine", "--files", "src/ui/button.ts", "--as", "claude");
  good(a, "new", "Bigger button", "--level", "routine", "--files", "src/ui/button.ts", "--as", "claude", "--goal", "g", "--done", "d");
  assert.match(good(b, "status"), /T-005 +active +routine +claude +Bigger button/);
  bad(/T-005 \(claude\) is already changing/, b, "claim", "T-001", "--as", "codex");
  bad(/T-005 \(claude\) is already changing/, b, "new", "Other", "--level", "routine", "--files", "src/ui/**", "--as", "codex", "--goal", "g", "--done", "d");
});

test("two claims at the same moment: the second is refused and the first is untouched", () => {
  // b looked before a pushed: hide a's branch from b by claiming between b's fetch and its push.
  put(b, ".git/hooks/pre-push", `#!/bin/sh\ncd ${a} && env -u GIT_DIR -u GIT_WORK_TREE -u GIT_INDEX_FILE node scripts/agent/agent.mjs claim T-001 --as codex >/dev/null 2>&1\nexit 0\n`);
  chmodSync(path.join(b, ".git/hooks/pre-push"), 0o755);
  // Keep b on its own hooks folder so the race runs.
  const src = readFileSync(path.join(b, "scripts/agent/agent.mjs"), "utf8").replace('"core.hooksPath", ".githooks"', `"core.hooksPath", "${b}/.git/hooks"`);
  writeFileSync(path.join(box, "raced.mjs"), src.replace("./lib.mjs", `${b}/scripts/agent/lib.mjs`).replace("./init.mjs", `${b}/scripts/agent/init.mjs`));
  const r = spawnSync(process.execPath, [path.join(box, "raced.mjs"), "claim", "T-001", "--as", "claude"], { cwd: b, encoding: "utf8", env });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /didn't accept the claim/);
  assert.match(git(box, "--git-dir=hub.git", "show", "task/T-001:tasks/T-001.md"), /owner: codex/);
});

test("a stopped agent's work is picked up by another, with its handoff", () => {
  good(a, "claim", "T-001", "--as", "codex");
  const w = wt(a, "T-001");
  put(w, "src/ui/button.ts", "half\n");
  bad(/Commit your work first/, w, "handoff", ...HAND);
  git(w, "commit", "-qam", "half");
  good(w, "handoff", ...HAND, "--status", "active");
  bad(/codex still has T-001/, b, "resume", "T-001", "--as", "claude");
  const out = good(b, "resume", "T-001", "--as", "claude", "--take");
  assert.match(out, /Next step: write part two/);
  assert.match(out, /Test results: not run/);
  const w2 = wt(b, "T-001");
  assert.equal(readFileSync(path.join(w2, "src/ui/button.ts"), "utf8"), "half\n");
  assert.match(readFileSync(path.join(w2, "HANDOFF.md"), "utf8"), /T-001[\s\S]*owner: claude/);
  // The first agent wakes up and tries to carry on: GitHub refuses, nothing is overwritten.
  commit(w, "src/ui/button.ts", "late\n");
  assert.ok(!run(w, "handoff", ...HAND).ok);
  assert.equal(git(box, "--git-dir=hub.git", "show", "task/T-001:src/ui/button.ts"), "half");
});

test("the gate needs passing checks on the exact code, files in scope and current main", () => {
  good(a, "claim", "T-001", "--as", "codex");
  const w = wt(a, "T-001");
  commit(w, "src/broken", "x");
  bad(/Tests failed[\s\S]*FAIL src\/broken/, w, "verify");
  bad(/haven't passed on this exact code/, w, "handoff", ...HAND, "--status", "complete");
  git(w, "rm", "-q", "src/broken");
  commit(w, "src/ui/button.ts", "2\n");
  assert.match(good(w, "verify"), /tests 7 passed/);
  good(w, "handoff", ...HAND, "--status", "complete");
  good(w, "gate");
  commit(w, "src/other.ts", "x");
  git(w, "push", "-q");
  bad(/haven't passed on this exact code[\s\S]*outside the task: src\/other.ts/, w, "gate");
  git(w, "rm", "-q", "src/other.ts");
  git(w, "commit", "-qm", "undo");
  // Main moves on, and its own handoff files change too.
  commit(b, "docs/x.md", "x");
  put(b, "HANDOFF.md", "different\n");
  git(b, "commit", "-qam", "main moves");
  git(b, "push", "-q", "origin", "HEAD:main");
  git(w, "push", "-q");
  bad(/main has moved on/, w, "gate");
  good(w, "sync");
  good(w, "verify");
  good(w, "handoff", ...HAND, "--status", "complete");
  good(w, "gate");
  good(w, "check");
});

test("tax changes need another tool's review, and it lapses only when the change does", () => {
  good(a, "claim", "T-003", "--as", "claude");
  const w = wt(a, "T-003");
  commit(w, "src/lib/tax/rate.ts", "2\n");
  good(w, "verify");
  good(w, "handoff", ...HAND, "--status", "complete");
  bad(/needs a review by another tool or Seth \(tax math/, w, "gate");
  bad(/claude worked on T-003/, w, "review", "--as", "claude", "--verdict", "approve", "--note", "ok");
  bad(/Reviews come from/, w, "review", "--as", "ollama", "--verdict", "approve", "--note", "ok");
  good(w, "review", "--as", "codex", "--verdict", "changes", "--note", "wrong");
  bad(/needs a review/, w, "gate");
  good(w, "review", "--as", "codex", "--verdict", "approve", "--note", "checked by hand");
  good(w, "gate");
  commit(b, "docs/x.md", "x");
  git(b, "push", "-q", "origin", "HEAD:main");
  good(w, "sync");
  good(w, "verify");
  good(w, "handoff", ...HAND, "--status", "complete");
  good(w, "gate");
  commit(w, "src/lib/tax/rate.ts", "3\n");
  good(w, "verify");
  good(w, "handoff", ...HAND, "--status", "complete");
  bad(/changed after it was reviewed/, w, "gate");
});

test("hooks stop secrets, taxpayer files, pushes to main and erased history", () => {
  good(a, "claim", "T-001", "--as", "codex");
  const w = wt(a, "T-001");
  const key = "sk-" + "a1B2".repeat(8);
  put(w, "src/ui/k.ts", `const k = "${key}";\n`);
  git(w, "add", "-A");
  const r = spawnSync("git", ["commit", "-qm", "x"], { cwd: w, encoding: "utf8", env });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /src\/ui\/k.ts:1 looks like a secret \(AI provider key\)/);
  assert.ok(!r.stderr.includes(key), "the secret itself is never printed");
  git(w, "rm", "-qf", "src/ui/k.ts");
  put(w, "Smith invoices.pdf", "x");
  git(w, "add", "-A");
  assert.match(spawnSync("git", ["commit", "-qm", "x"], { cwd: w, encoding: "utf8", env }).stderr, /private record/);
  git(w, "rm", "-qf", "Smith invoices.pdf");
  commit(w, "src/ui/button.ts", "2\n");
  assert.match(spawnSync("git", ["push", "origin", "HEAD:main"], { cwd: w, encoding: "utf8", env }).stderr, /main only changes through a pull request/);
  git(w, "push", "-q");
  git(w, "commit", "-q", "--amend", "-m", "rewritten");
  assert.match(spawnSync("git", ["push", "--force"], { cwd: w, encoding: "utf8", env }).stderr, /would erase commits/);
});

test("a branch nobody can reach GitHub from doesn't guess", () => {
  git(a, "remote", "set-url", "origin", path.join(box, "gone.git"));
  bad(/Couldn't reach GitHub/, a, "claim", "T-001", "--as", "codex");
  assert.ok(!existsSync(wt(a, "T-001")));
});

test("robots refreshing data don't hold up a merge; overlap mode only minds your own files", () => {
  good(a, "claim", "T-001", "--as", "codex");
  const w = wt(a, "T-001");
  commit(w, "src/ui/button.ts", "2\n");
  good(w, "verify");
  good(w, "handoff", ...HAND, "--status", "complete");
  commit(b, "feed.json", '{"new":1}');
  git(b, "push", "-q", "origin", "HEAD:main");
  good(w, "gate");
  commit(b, "src/other.ts", "x");
  git(b, "push", "-q", "origin", "HEAD:main");
  bad(/main has moved on \(src\/other.ts\)/, w, "gate");
  const overlap = JSON.stringify({ ...CONFIG, sync: "overlap" });
  const env0 = readFileSync(path.join(w, "agent.config.json"), "utf8");
  writeFileSync(path.join(w, "agent.config.json"), overlap);
  assert.doesNotMatch(run(w, "gate").out, /has moved on/);
  commit(b, "src/ui/link.ts", "x");
  git(b, "push", "-q", "origin", "HEAD:main");
  assert.match(run(w, "gate").out, /has moved on \(src\/ui\/link.ts\)/);
  writeFileSync(path.join(w, "agent.config.json"), env0);
});

test("checks run only for the files they cover, and broken files are caught before any of them", () => {
  const checks = [{ name: "Casino", run: "false", when: ["casino/**"] }, { name: "Tests", run: "bun run test" }];
  commit(a, "agent.config.json", JSON.stringify({ ...CONFIG, checks, pages: true }));
  git(a, "push", "-q", "origin", "HEAD:main");
  good(a, "claim", "T-001", "--as", "codex");
  const w = wt(a, "T-001");
  commit(w, "src/ui/x.js", "const a = ;\n");
  bad(/src\/ui\/x.js: SyntaxError/, w, "verify");
  commit(w, "src/ui/x.js", "import a from './a.js';\nexport const b = a;\n");
  commit(w, "src/ui/x.html", '<script src="x.js?v=2"></script><img src="gone.png"><a href="nowhere">x</a>');
  bad(/x.html points at gone.png/, w, "verify");
  commit(w, "src/ui/x.html", '<script src="x.js?v=2"></script><script>s=\'<img src="made-up.png">\'</script>');
  assert.doesNotMatch(good(w, "verify"), /casino/);
  commit(w, "casino/a.js", "1;\n");
  bad(/Casino failed/, w, "verify");
});

test("two tools can change the source of one built file: sync rebuilds it", () => {
  const generated = [{ files: ["out.js"], build: "cat src/ui/*.ts > out.js" }];
  put(a, "src/ui/one.ts", "1\n");
  put(a, "src/ui/two.ts", "2\n");
  put(a, "out.js", "1\n1\n2\n");
  put(a, "tasks/T-001.md", task("T-001", "routine", ["src/ui/one.ts"]));
  put(a, "tasks/T-002.md", task("T-002", "routine", ["src/ui/two.ts"]));
  put(a, "agent.config.json", JSON.stringify({ ...CONFIG, generated }));
  good(a, "refresh");
  git(a, "add", "-A");
  git(a, "commit", "-qm", "built file");
  git(a, "push", "-q", "origin", "HEAD:main");
  good(a, "claim", "T-001", "--as", "codex");
  good(b, "claim", "T-002", "--as", "claude");
  const [w1, w2] = [wt(a, "T-001"), wt(b, "T-002")];
  commit(w1, "src/ui/one.ts", "10\n");
  commit(w1, "out.js", "1\n10\n2\n");
  git(w1, "push", "-q");
  // What GitHub's merge button does.
  git(a, "merge", "-q", "task/T-001");
  git(a, "push", "-q", "--no-verify", "origin", "HEAD:main");
  commit(w2, "src/ui/two.ts", "20\n");
  commit(w2, "out.js", "1\n1\n20\n");
  assert.match(good(w2, "sync"), /Rebuilt out.js/);
  assert.equal(readFileSync(path.join(w2, "out.js"), "utf8"), "1\n10\n20\n");
});

test("init sets up a new project, keeps what's there, and can be run again", () => {
  git(box, "init", "-q", "fresh");
  const f = path.join(box, "fresh");
  put(f, "AGENTS.md", "# Mine\n\nKeep this line.\n");
  put(f, "TESTING.md", "my testing page\n");
  put(f, "real/a.md", "a\n");
  symlinkSync("real", path.join(f, "link"));
  const go = () => execFileSync(process.execPath, [path.join(repo, "scripts/agent/agent.mjs"), "init", "--name", "Fresh"], { cwd: f, env, encoding: "utf8", stdio: "pipe" });
  go();
  const first = readFileSync(path.join(f, "AGENTS.md"), "utf8");
  assert.match(first, /Keep this line\.[\s\S]*AGENT-WORKFLOW:START[\s\S]*Seth decides/);
  assert.equal(readFileSync(path.join(f, "TESTING.md"), "utf8"), "my testing page\n");
  go();
  assert.equal(readFileSync(path.join(f, "AGENTS.md"), "utf8"), first);
  git(f, "add", "-A");
  good(f, "check");
});

test("file patterns, header parsing and token roles", () => {
  assert.ok(L.matchesAny("src/lib/tax/a/b.ts", ["src/lib/tax/**"]));
  assert.ok(!L.matchesAny("src/lib/tax/a/b.ts", ["src/lib/tax/*"]));
  assert.ok(L.matchesAny("src/routes/_authenticated/audits.$id.run.tsx", ["src/routes/_authenticated/audits.$id.run.tsx"]));
  assert.deepEqual(L.overlap(["src/new.ts"], ["src/**"], []), ["src/new.ts"]);
  const t = L.parseTask(task("T-009", "routine", ["a", "b/**"]));
  assert.deepEqual(L.parseTask(L.formatTask(t)), t);
  assert.throws(() => L.parseTask("no header"));
  const jwt = (role) => ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify({ role })).toString("base64url"), "sig"].join(".");
  assert.equal(L.findSecrets(jwt("anon")).length, 0);
  assert.equal(L.findSecrets(jwt("service_role")).length, 1);
  assert.equal(L.findSecrets("postgres://u:[PASSWORD]@h postgresql://u:your-password@h").length, 0);
  assert.equal(L.findSecrets("postgres://u:" + "hunter2x@h").length, 1);
  assert.equal(L.plain("{{a}} {% b %} {c}"), "{ {a}} { % b %} {c}");
  assert.ok(L.looksLikeRecord("bank.xlsx") && !L.looksLikeRecord("src/x/fixtures/bank.xlsx"));
});
