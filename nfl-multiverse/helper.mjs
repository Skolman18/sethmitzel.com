import { verify, safeContext, resting } from "./helper-schema.mjs";
import { matches, normalize } from "./names.mjs";
import { yearOf, market } from "./finance.mjs";
// Configure only after deploying the free-only Worker. No external requests by default.
export const endpoint = "";
export function candidates(d, text) {
  const names = [],
    lookup = new Map();
  for (const part of text.split(/[,;\n]|\band\b|\bthen\b/i)) {
    for (const type of ["team", "player", "coach"]) {
      for (const item of matches(d, type, part)) {
        if (
          names.length >= 14 ||
          [...lookup.values()].some((n) => n.value === item.value)
        )
          continue;
        if (
          type === "coach" &&
          !/coach|hire|fire|promote|replace|staff|coordinator/i.test(text)
        )
          continue;
        const key = type[0] + names.length;
        names.push({ key, name: item.name });
        lookup.set(key, item);
      }
    }
  }
  const context = {
    sentence: text,
    names,
    year: yearOf(d),
    week: d.off ? 0 : d.current,
  };
  const allowed = new Set(
    normalize(
      "the a an to with from for he they him i want would like let make be his my please should will can could in of on at after before this that year years week weeks season seasons offseason draft and then gives give takes take sends send lands land shipped ship pick picks trade traded swap moves move goes go gets get ends up joins signs a lands under center starts starter starting job full time quarterback qb rb wr te defense offensive defensive wins win earns award awards trophy named gets takes home league nfl pro bowl all first most valuable player mvp super champion championship best top leads passing receiving rushing yards record retire retires come comes out back retirement missed misses sits sidelined injured injury hurts knee acl tear tears achilles ankle sprain hamstring concussion months games broken breaks breakout elite superstar fired hired hire fire coach staff coordinator head replace promoted let go released cut suspended suspension next now firsts seconds thirds one two three four five six seven eight nine ten round rounds",
    ).split(" "),
  );
  for (const n of names)
    for (const w of normalize(n.name).split(" ")) allowed.add(w);
  const safe =
    safeContext(context) &&
    names.length > 0 &&
    normalize(text)
      .split(" ")
      .every(
        (w) =>
          allowed.has(w) || /^\d{1,4}(st|nd|rd|th|sts|nds|rds|ths)?$/.test(w),
      );
  return { context, lookup, safe };
}
export async function requestHelper(d, input, send = fetch) {
  const { context, lookup, safe } = input;
  if (!safe)
    throw Error(
      "Use only NFL names and football terms or use the guided form.",
    );
  if (!endpoint && send === fetch) throw Error(resting);
  let body;
  try {
    const r = await send(endpoint, {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(context),
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) throw Error(resting);
    body = await r.json();
  } catch {
    throw Error(resting);
  }
  return verify(context, body).map((a) => {
    const who = lookup.get(a.who),
      dest = lookup.get(a.team)?.value;
    const e = {
      kind: a.kind,
      year: a.year,
      week: a.week === -1 ? context.week : a.week,
      now: a.week === -1,
      sentence: context.sentence,
    };
    if (who?.type === "player") {
      e.id = who.value;
      e.t = who.team;
    }
    if (a.kind === "champ") e.t = dest;
    if (who?.type === "coach") {
      e.coach = who.name;
      e.t = dest;
      e.role = a.role;
    }
    for (const k of ["stat", "duration", "injury", "weeks"])
      if (a[k]) e[k] = a[k];
    if (a.award) e.prize = a.award;
    if (a.kind === "trade") {
      e.to = dest;
      e.force = true;
      e.picks = Array.from({ length: a.count }, (_, i) =>
        [
          Math.max(d.year + 1, e.year + Number(e.week > 0)) + i,
          a.round,
          e.to,
        ].join("-"),
      );
    } else if (a.kind === "sign") {
      e.to = dest;
      e.pay = market(d.players[e.id], d.cap, e.year);
      e.length = 1;
      e.guarantee = 0;
    } else if (dest && who?.type === "player") e.t = dest;
    return e;
  });
}
