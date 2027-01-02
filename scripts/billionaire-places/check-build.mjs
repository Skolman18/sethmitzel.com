// Sibley Bay's live files are built from the source here. This checks that they match, so an edit
// made straight to a built file (which the next build would erase) is caught before it goes live.
//   node scripts/billionaire-places/check-build.mjs          check
//   node scripts/billionaire-places/check-build.mjs --write  build the live files
// The build tools are free and pinned, and are kept in .agent/, outside git.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const src = path.join(root, "scripts/billionaire-places/bay2");
const live = path.join(root, "billionaire-list/bay2");
const tools = path.join(root, ".agent/bay-tools");
const PINNED = { three: "0.170.0", "3d-tiles-renderer": "0.4.12", esbuild: "0.24.0", meshoptimizer: "1.3.0" };

const want = JSON.stringify({ private: true, dependencies: PINNED });
if (!existsSync(path.join(tools, "node_modules/esbuild")) || readFileSync(path.join(tools, "package.json"), "utf8") !== want) {
  mkdirSync(tools, { recursive: true });
  writeFileSync(path.join(tools, "package.json"), want);
  execFileSync("npm", ["install", "--no-audit", "--no-fund", "--no-package-lock"], { cwd: tools, stdio: "pipe" });
}
const esbuild = (await import(pathToFileURL(path.join(tools, "node_modules/esbuild/lib/main.js")))).default;

const write = process.argv.includes("--write");
const problems = [];
const old = (file) => {
  try {
    return execFileSync("git", ["show", `origin/main:${file}`], { cwd: root, maxBuffer: 1 << 28, stdio: "pipe" });
  } catch {
    return null;
  }
};
const page = readFileSync(path.join(live, "index.html"), "utf8");
const lod = readFileSync(path.join(src, "lod.js"), "utf8");

for (const [from, to, number, where, format = "iife"] of [
  ["main.js", "bay2.js", /bay2\.js\?v=(\d+)/, ["billionaire-list/bay2/index.html", page]],
  ["../../bay-city/city.js", "city/city.js", /city\.js\?v=(\d+)/, ["scripts/billionaire-places/bay2/main.js", readFileSync(path.join(src, "main.js"), "utf8")], "esm"],
  ["worker.js", "work.js", /work\.js\?v=(\d+)/, ["scripts/billionaire-places/bay2/lod.js", lod]],
]) {
  const r = await esbuild.build({
    entryPoints: [path.join(src, from)], bundle: true, minify: true, format, write: false, logLevel: "error",
    loader: { ".json": "json" }, nodePaths: [path.join(tools, "node_modules")], outfile: path.join(live, to),
  });
  const made = Buffer.from(r.outputFiles[0].contents);
  if (write) writeFileSync(path.join(live, to), made);
  else if (!made.equals(readFileSync(path.join(live, to))))
    problems.push(`billionaire-list/bay2/${to} doesn't match its source. Make the change in scripts/billionaire-places/, then run this with --write`);
  // Visitors keep the old file until its ?v= number goes up.
  const before = old(`billionaire-list/bay2/${to}`);
  const [file, text] = where;
  const was = number.exec(old(file)?.toString() ?? "")?.[1];
  const is = number.exec(text)?.[1];
  if (before && !before.equals(made) && was && !(Number(is) > Number(was))) problems.push(`${to} changed, so raise its ?v= number above ${was} in ${file}`);
}
if (page !== readFileSync(path.join(src, "index.html"), "utf8")) problems.push("billionaire-list/bay2/index.html and its copy in scripts/billionaire-places/bay2/ differ. Keep them the same");

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join("\n"));
  // A build has still been written; the check that runs before a merge is what fails.
  if (!write) process.exit(1);
}
console.log(write ? "✓ Built bay2.js, work.js and city.js" : "✓ Sibley Bay's live files match their source");
