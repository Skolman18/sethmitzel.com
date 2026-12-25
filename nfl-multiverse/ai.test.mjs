// The Edge Function with a stand-in for the database and the AI service.
import assert from "node:assert/strict";
let handler,
  open = true,
  answer,
  calls = [];
const env = {
  SUPABASE_URL: "https://db.test",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  ANTHROPIC_API_KEY: "key",
  MV_MODEL: "test-model",
};
globalThis.Deno = {
  env: { get: (k) => env[k] },
  serve: (f) => (handler = f),
};
globalThis.fetch = async (url, init) => {
  calls.push([url, JSON.parse(init.body)]);
  if (url.startsWith("https://db.test")) return Response.json(open);
  return Response.json(answer);
};
const log = console.log;
console.log = () => {};
await import("../supabase/functions/nfl-multiverse-ai/index.ts");
const send = (body, origin = "https://sethmitzel.com", method = "POST") =>
  handler(
    new Request("https://fn.test", {
      method,
      headers: { origin, "x-forwarded-for": "203.0.113.9" },
      ...(method === "POST"
        ? { body: typeof body === "string" ? body : JSON.stringify(body) }
        : {}),
    }),
  );
const says = (steps, stop_reason = "end_turn") => ({
  stop_reason,
  content: [
    { type: "thinking", thinking: "" },
    { type: "text", text: JSON.stringify({ steps }) },
  ],
});
const ask = {
  text: "puka in silver and black",
  year: 2026,
  week: 16,
  prospects: ["Charlie Becker"],
};
answer = says(["Puka Nacua signs with the Raiders", 7, "x".repeat(200)]);
let r = await send(ask);
assert.equal(r.status, 200);
assert.deepEqual(await r.json(), {
  steps: ["Puka Nacua signs with the Raiders"],
});
const [gate, model] = calls;
assert.match(gate[1].p_who, /^[0-9a-f]{24}$/);
assert(!JSON.stringify(calls).includes("203.0.113.9"), "No address is stored");
assert.equal(model[1].model, "test-model");
assert(model[1].messages[0].content.includes("Charlie Becker"));
// Refused before the AI is called.
for (const [body, origin, method, status] of [
  [ask, "https://evil.test", "POST", 403],
  [null, "https://sethmitzel.com", "GET", 405],
  ["{", "https://sethmitzel.com", "POST", 400],
  [{ text: "x".repeat(701) }, "https://sethmitzel.com", "POST", 400],
]) {
  calls = [];
  assert.equal((await send(body, origin, method)).status, status);
  assert.equal(calls.length, 0);
}
open = false;
calls = [];
assert.equal((await send(ask)).status, 429);
assert.equal(calls.length, 1);
open = true;
for (const stop of ["refusal", "max_tokens"]) {
  answer = says(["x"], stop);
  assert.equal((await send(ask)).status, 502);
}
console.log = log;
console.log("AI box function limits, validation and failures OK");
