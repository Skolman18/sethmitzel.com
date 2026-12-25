// Loose wording goes to an AI model that answers with short plain steps, such
// as "Puka Nacua signs with the Raiders". commands.mjs reads those steps with
// the same rules as typed text. Leave the address empty to turn this off.
import { yearOf } from "./finance.mjs";
import { prospects } from "./names.mjs";

const address = "";
export const connected = !!address;
export function request(d, text) {
  return {
    text: text.slice(0, 700),
    year: yearOf(d),
    week: d.off ? 0 : d.current,
    prospects: prospects(d)
      .slice(0, 120)
      .map((x) => x.name),
  };
}
export async function rephrase(d, text, send = fetch, url = address) {
  const r = await send(url, {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "strict-origin-when-cross-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request(d, text)),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error("The AI is unavailable.");
  const { steps } = await r.json();
  if (
    !Array.isArray(steps) ||
    !steps.length ||
    steps.length > 12 ||
    steps.some((s) => typeof s !== "string" || !s.trim() || s.length > 160)
  )
    throw Error("The AI reply was not usable.");
  return steps.map((s) => s.replace(/[;\n]+/g, " ").trim());
}
