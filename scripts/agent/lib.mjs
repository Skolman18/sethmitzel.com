// Pure helpers for the agent workflow (scripts/agent/agent.mjs). No I/O, no dependencies.
import { createHash } from "node:crypto";

export const LEVELS = ["routine", "intermediate", "advanced", "critical"];
export const AGENTS = ["claude", "codex", "antigravity", "opencode", "ollama", "lovable", "seth"];
/** Who may sign off a sensitive change. OpenCode and Ollama may be running a small model. */
export const REVIEWERS = ["claude", "codex", "antigravity", "seth"];
export const STATUSES = ["ready", "blocked", "active", "paused", "complete"];

/** Settings for one project, from agent.config.json. Everything has a safe default. */
export function readConfig(text) {
  const c = text ? JSON.parse(text) : {};
  return {
    name: c.name ?? "this project",
    base: c.base ?? "main",
    tasks: c.tasks ?? "tasks",
    install: c.install ?? "",
    checks: c.checks ?? [],
    sensitive: c.sensitive ?? [],
    automated: c.automated ?? [],
    generated: c.generated ?? [],
    sync: c.sync ?? "always",
    pages: c.pages ?? false,
    records: c.records ?? true,
    allow: c.allow ?? [],
    publish: c.publish ?? "",
    private: c.private ?? "",
  };
}

/** Written by the workflow itself, so they never count as a change to the app. */
export const isBookkeeping = (path, tasksDir = "tasks") =>
  path.startsWith(`${tasksDir}/`) || path === "HANDOFF.md" || path === "PROGRESS.md";

/** Always need a second provider's (or Seth's) review; each project adds its own in its settings. */
const SENSITIVE = [
  ["checks and merge rules", [".github/**", ".githooks/**", "scripts/agent/**", "agent.config.json"]],
  ["agent rules", ["**/AGENTS.md", "**/CLAUDE.md", "**/GEMINI.md", "docs/rules/**"]],
  ["settings and dependencies", ["**/.env*", "**/package.json", "**/package-lock.json", "bun.lock", "bunfig.toml"]],
];

export function sensitiveReasons(files, extra = []) {
  return [...SENSITIVE, ...extra].filter(([, globs]) => files.some((f) => matchesAny(f, globs))).map(([why]) => why);
}

/** `dir/**`, `dir/*.ts`, a plain path, or `dir/` for everything below it. */
export function globToRegExp(glob) {
  let g = glob.trim();
  if (g.endsWith("/")) g += "**";
  let re = "";
  for (let i = 0; i < g.length; i++) {
    if (g.startsWith("**/", i)) (re += "(?:.*/)?"), (i += 2);
    else if (g.startsWith("**", i)) (re += ".*"), (i += 1);
    else if (g[i] === "*") re += "[^/]*";
    else re += g[i].replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}
export const matchesAny = (path, globs) => globs.some((g) => globToRegExp(g).test(path));

/** Files two tasks could both change. Plain paths count even when the file doesn't exist yet. */
export function overlap(a, b, tracked) {
  const plain = [...a, ...b].filter((g) => !g.includes("*") && !g.endsWith("/"));
  const hits = [...new Set([...tracked, ...plain])].filter((f) => matchesAny(f, a) && matchesAny(f, b));
  // Two patterns for the same new, still empty folder.
  if (!hits.length) for (const g of a) if (b.includes(g)) hits.push(g);
  return hits;
}

/** Task file: `key: value` lines between --- marks, then Markdown. */
export function parseTask(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) throw new Error("no --- header");
  const head = {};
  for (const line of m[1].split(/\r?\n/)) {
    const k = /^([a-z]+):\s*(.*)$/.exec(line);
    if (k) head[k[1]] = k[2].trim();
    else if (line.trim()) throw new Error(`can't read header line: ${line}`);
  }
  const list = (s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);
  return { ...head, files: list(head.files), needs: list(head.needs), builders: list(head.builders), body: m[2] };
}

const ORDER = ["id", "title", "level", "status", "owner", "builders", "needs", "files", "verified", "review"];
export function formatTask(t) {
  const val = (v) => String(Array.isArray(v) ? v.join(", ") : (v ?? "")).replace(/\s*\r?\n\s*/g, " ");
  return `---\n${ORDER.map((k) => `${k}: ${val(t[k])}`.trimEnd()).join("\n")}\n---\n${t.body}`;
}

export function taskProblems(t) {
  const out = [];
  if (!/^T-\d{3,}$/.test(t.id ?? "")) out.push("id must look like T-012");
  if (!t.title) out.push("title is empty");
  if (!LEVELS.includes(t.level)) out.push(`level must be one of ${LEVELS.join(", ")}`);
  if (!STATUSES.includes(t.status)) out.push(`status must be one of ${STATUSES.join(", ")}`);
  if (!t.files.length && t.status !== "blocked") out.push("files is empty: list what the task may change");
  if (!/^## Done when/m.test(t.body)) out.push('needs a "## Done when" section');
  return out;
}

/** Log entries, newest first: "### <time> · <agent> · <status>" under "## Log". */
export function logEntries(t) {
  const at = t.body.search(/^## Log\s*$/m);
  if (at < 0) return [];
  return t.body.slice(at).split(/^### /m).slice(1).map((s) => s.trim());
}
export function addLog(t, entry) {
  const body = /^## Log\s*$/m.test(t.body) ? t.body : `${t.body.trimEnd()}\n\n## Log\n`;
  return { ...t, body: body.replace(/^## Log\s*$/m, () => `## Log\n\n### ${entry.trim()}`).trimEnd() + "\n" };
}

/** Ready, everything it needs is complete; cheapest level first so frontier models stay free. */
export function readyTasks(tasks, level) {
  const done = new Set(tasks.filter((t) => t.status === "complete").map((t) => t.id));
  return tasks
    .filter((t) => t.status === "ready" && t.needs.every((n) => done.has(n)) && (!level || t.level === level))
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.id.localeCompare(b.id));
}

const GENERATED = "<!-- Generated from the task files by `node scripts/agent/agent.mjs`. Don't edit by hand. -->";
/** GitHub Pages reads doubled braces in Markdown as code to run, which can stop a site from publishing. */
export const plain = (text) => text.replace(/\{(?=[{%])/g, "{ ");

export function renderHandoff(tasks, dir = "tasks") {
  const open = tasks.filter((t) => ["active", "paused"].includes(t.status));
  const recent = tasks.filter((t) => t.status === "complete" && logEntries(t).length).slice(-3).reverse();
  const waiting = tasks.filter((t) => t.status === "blocked");
  const [next] = readyTasks(tasks);
  const block = (t) => {
    const latest = logEntries(t)[0];
    return [
      `### ${t.id} ${t.title}`,
      "",
      `- Status: **${t.status}** · level: ${t.level} · owner: ${t.owner || "nobody"} · branch: \`task/${t.id}\``,
      `- Files: ${t.files.map((f) => `\`${f}\``).join(", ")}`,
      `- Checks: ${t.verified || "not run on this work yet"}`,
      `- Review: ${t.review || "none"}`,
      "",
      latest ? latest.replace(/^(.*)/, "**Last entry: $1**") : "No log entry yet.",
      "",
    ].join("\n");
  };
  return plain([
    "# Handoff",
    "",
    GENERATED,
    "",
    "Work on other branches isn't shown here. `node scripts/agent/agent.mjs status` shows every branch.",
    "",
    "## In progress",
    "",
    open.length ? open.map(block).join("\n") : "Nothing is in progress on this branch.\n",
    "## Next actionable task",
    "",
    next
      ? `**${next.id} ${next.title}** (${next.level}). Read \`${dir}/${next.id}.md\`, then \`node scripts/agent/agent.mjs claim ${next.id} --as <you>\`.`
      : "No task is ready. See what's waiting below, or ask Seth.",
    "",
    "## Waiting on someone",
    "",
    waiting.length ? waiting.map((t) => `- ${t.id} ${t.title}: see \`${dir}/${t.id}.md\``).join("\n") : "Nothing.",
    "",
    "## Recently completed",
    "",
    recent.length ? recent.map(block).join("\n") : "Nothing yet.\n",
  ].join("\n").trimEnd() + "\n");
}

export function renderProgress(tasks, dir = "tasks", before = "") {
  const rows = (s) => {
    const list = tasks.filter((t) => s.includes(t.status));
    if (!list.length) return "None.\n";
    const cell = (v) => (v || "").replace(/\|/g, "\\|");
    return `| Task | Title | Level | Checks |\n| --- | --- | --- | --- |\n${list
      .map((t) => `| [${t.id}](${dir}/${t.id}.md) | ${cell(t.title)} | ${t.level} | ${cell(t.verified)} |`)
      .join("\n")}\n`;
  };
  return plain([
    "# Progress",
    "",
    GENERATED,
    "",
    ...(before ? [before, ""] : []),
    "## Completed",
    "",
    rows(["complete"]),
    "## In progress",
    "",
    rows(["active", "paused"]),
    "## Ready",
    "",
    rows(["ready"]),
    "## Blocked",
    "",
    rows(["blocked"]),
  ].join("\n").trimEnd() + "\n");
}

/** Identifies the project's code. `skip` leaves out bookkeeping and data that robots refresh. */
export function fingerprint(lsTree, skip = isBookkeeping) {
  const lines = lsTree.split("\n").filter((l) => l && !skip(l.split("\t")[1] ?? ""));
  return createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 12);
}

const SECRETS = [
  [/-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/, "private key"],
  [/\bsk-[A-Za-z0-9_-]{20,}/, "AI provider key"],
  [/\b(?:ghp|gho|ghs|ghu)_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{30,}/, "GitHub token"],
  [/\bsb_secret_[A-Za-z0-9_-]{10,}|\bsbp_[a-f0-9]{30,}/, "Supabase secret"],
  [/\bAKIA[0-9A-Z]{16}\b/, "AWS key"],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, "Google API key"],
  [/\b[sr]k_live_[A-Za-z0-9]{16,}/, "live payment key"],
  [/postgres(?:ql)?:\/\/[^\s:/@"'`$<{]+:(?!\[|[^@\s]*(?:password|your|xxx))[^\s@"'`$<{]+@/i, "database password"],
  [/\b(?:LOVABLE_API_KEY|SUPABASE_SERVICE_ROLE_KEY)\s*[=:]\s*["']?[A-Za-z0-9_.-]{16,}/, "server key"],
];
/** Names the kind of secret only; the value itself is never returned or printed. */
export function findSecrets(text) {
  const out = [];
  text.split("\n").forEach((line, i) => {
    for (const [re, kind] of SECRETS) if (re.test(line)) out.push({ line: i + 1, kind });
    for (const [jwt] of line.matchAll(/\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g)) {
      try {
        const role = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString()).role;
        if (role && role !== "anon") out.push({ line: i + 1, kind: `sign-in token (${role})` });
      } catch {
        /* not a token */
      }
    }
  });
  return out;
}
/** Taxpayer records arrive as these. Made-up ones belong in a fixtures folder. */
export const looksLikeRecord = (path) =>
  /\.(pdf|xlsx?|xlsm|csv|docx?|tiff?|heic|eml|msg|qbw|qbo|ofx)$/i.test(path) && !/(^|\/)fixtures\//.test(path);
