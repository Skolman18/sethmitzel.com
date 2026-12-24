import {
  startIndex,
  append,
  inflate,
  query,
  withGames,
  withHonors,
} from "./history.mjs";
// Cache completed seasons off the UI thread. A rewind, branch or correction
// that changes even one archived box invalidates the dependent history.
let data,
  played,
  honors,
  index,
  completed,
  seed,
  hashes = [],
  queue = Promise.resolve();
async function build(d) {
  if (!data) {
    const response = await fetch("history.gz");
    if (!response.ok) throw Error("History data unavailable.");
    data = await inflate(await response.arrayBuffer());
  }
  const archives = d.archive.filter((a) => a.year <= d.year);
  const digests = await Promise.all(
    archives.map(async (a) =>
      Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", a.bytes)),
      ).join("."),
    ),
  );
  if (
    !completed ||
    seed !== d.seed ||
    hashes.some((h, i) => h !== digests[i])
  ) {
    completed = startIndex(data, d.seed);
    hashes = [];
    seed = d.seed;
  }
  for (let i = hashes.length; i < archives.length; i++) {
    const snapshot = await inflate(archives[i].bytes);
    append(completed, { ...snapshot, current: 22 });
    hashes.push(digests[i]);
  }
  // Keep the unarchived season disposable so a new week never double-counts.
  if (archives.at(-1)?.year === d.year) return completed;
  const ctx = structuredClone(completed);
  return append(ctx, d);
}
self.onmessage = ({ data: { d, id, page, arg, scope } }) => {
  queue = queue
    .then(async () => {
      if (d) {
        index = null;
        index = await build(d);
      }
      if (!index) throw Error("Reload to retrieve history.");
      let result = query(index, page, arg, scope);
      if (page === "player") {
        // A profile still opens without games played if this file is unavailable.
        played ??= await fetch("appearances.gz")
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
          .then(inflate)
          .catch(() => null);
        honors ??= await fetch("honors.json")
          .then((r) => (r.ok ? r.json() : Promise.reject()))
          .catch(() => null);
        result = withHonors(result, scope, honors?.[arg]);
        if (played) result.rows = withGames(result.rows, played[arg]);
      }
      self.postMessage({ id, result });
    })
    .catch((e) => {
      completed = index = null;
      self.postMessage({ id, error: e.message });
    });
};
