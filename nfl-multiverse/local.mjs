// Scope local snapshots to this browser session when signed in. Tokens never
// go into a timeline, replay log, share URL or IndexedDB record.
const storage = (key) => {
  try {
    return localStorage.getItem("pp-" + key);
  } catch {
    return null;
  }
};
export const token = storage("token"),
  user = token && storage("user");
export async function digest(bytes) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
const scope = token ? await digest(new TextEncoder().encode(token)) : "guest";
const open = new Promise((resolve, reject) => {
  const req = indexedDB.open("sethmitzel-multiverse", 2);
  req.onupgradeneeded = () => {
    for (const s of ["seasons", "saves", "info", "base"])
      if (!req.result.objectStoreNames.contains(s))
        req.result.createObjectStore(s);
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function transaction(stores, fn, mode = "readonly") {
  const db = await open;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const r = fn(...stores.map((s) => tx.objectStore(s)));
    tx.oncomplete = () => resolve(r?.result);
    tx.onabort = () => reject(tx.error);
  });
}
const key = (id) => scope + "/" + id;
export async function checkpoint(d) {
  if (!d) {
    const uid = await transaction(["seasons"], (s) => s.get(scope));
    if (uid) return getSave(uid);
    return !token && transaction(["seasons"], (s) => s.get("current"));
  }
  const u = d.universe,
    id = key(u.uid);
  u.updated = Date.now();
  const { commands, redo, ...info } = u;
  return transaction(
    ["seasons", "saves", "info"],
    (s, a, b) => {
      s.put(u.uid, scope);
      a.put(d, id);
      b.put(
        { ...info, year: d.year, current: d.current, phase: d.off?.phase },
        id,
      );
    },
    "readwrite",
  );
}
export const getSave = (id) => transaction(["saves"], (s) => s.get(key(id)));
export const listSaves = () =>
  transaction(["info"], (s) => s.getAll(IDBKeyRange.bound(key(""), key("~"))));
export const removeSave = (id) =>
  transaction(
    ["info", "saves"],
    (s, a) => {
      s.delete(key(id));
      a.delete(key(id));
    },
    "readwrite",
  );
export const legacyBase = (id, d) =>
  transaction(
    ["base"],
    (s) => (d ? s.put(d, key(id)) : s.get(key(id))),
    d ? "readwrite" : "readonly",
  );

// Use the same public client key and session-checked RPCs as Playoff Predictor.
// Only the small deterministic replay recipe crosses devices.
const prefix = "[NFL MV] ";
async function rpc(method, args = {}) {
  if (token !== storage("token"))
    throw Error("Your session changed. Reload and sign in again.");
  const r = await fetch(
    "https://yrkwfjhmlueelbqxveqo.supabase.co/rest/v1/rpc/" +
      (method === "csb_list" ? method : "pp_" + method),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: "sb_publishable_Jx1K4mdzIDw4Wn8odLGXLw_caAsZb3f",
      },
      body: JSON.stringify(token ? { ...args, p_token: token } : args),
    },
  );
  const body = await r.json();
  if (!r.ok || body?.error)
    throw Error(body?.error || body?.message || "Cloud save failed.");
  return body;
}
export async function account(mode, form) {
  if (mode === "logout") {
    try {
      await rpc("logout");
    } finally {
      localStorage.removeItem("pp-token");
      localStorage.removeItem("pp-user");
      location.reload();
    }
  } else {
    const session = await rpc(mode === "signup" ? "signup" : "login", {
      p_username: form.u.trim(),
      p_password: form.p,
    });
    if (!session?.token) throw Error("Sign-in failed.");
    localStorage.setItem("pp-user", session.username);
    localStorage.setItem("pp-token", session.token);
    location.reload();
  }
}
export const listCloud = async () =>
  ((await rpc("list")) || []).filter(
    (s) => s.name.startsWith(prefix) && !s.auto,
  );
export async function pull(id) {
  const { data } = await rpc("get", { p_id: id });
  if (data?.tool !== "multiverse" || data.version !== 4)
    throw Error("Incompatible save.");
  return { ...data, cloud: { id, revision: data.revision } };
}
export async function push(universe) {
  if (universe.legacy)
    throw Error(
      "This older local checkpoint cannot sync. Start a new universe for cloud saves.",
    );
  const { cloud, ...u } = structuredClone(universe);
  if (cloud?.id) {
    const remote = await pull(cloud.id);
    if (remote.revision !== cloud.revision)
      throw Error(
        "Another device saved changes. Duplicate your local timeline before loading the cloud version.",
      );
  }
  const revision = crypto.randomUUID();
  const id = await rpc("save", {
    p_id: cloud?.id || null,
    p_auto: false,
    p_name: prefix + u.name.slice(0, 48),
    p_data: { ...u, tool: "multiverse", revision },
  });
  const result = { id: cloud?.id || id, revision };
  if (!result.id) throw Error("The server did not confirm this save.");
  return result;
}
export async function removeCloud(id) {
  await pull(id);
  await rpc("delete", { p_id: id });
}

export async function importSources(staff) {
  if (!token) return [];
  const list = (await rpc(staff ? "csb_list" : "list")) || [];
  return list.filter((x) =>
    staff ? !String(x.team).startsWith("CFB:") : !x.name.startsWith(prefix),
  );
}
export async function readScenario(id) {
  const { data } = await rpc("get", { p_id: id });
  if (typeof data?.enc !== "string")
    throw Error("Choose a Playoff Predictor save.");
  return data.enc;
}
