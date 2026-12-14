// One local checkpoint until account-backed universes arrive. Preserve the complete
// base so a subsequent scheduled update can't change a season already in progress.
let db;
export async function checkpoint(state) {
  if (!db)
    db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("sethmitzel-multiverse", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("seasons");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  return new Promise((resolve, reject) => {
    const tx = db.transaction("seasons", state ? "readwrite" : "readonly");
    const table = tx.objectStore("seasons");
    const req = state ? table.put(state, "current") : table.get("current");
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
