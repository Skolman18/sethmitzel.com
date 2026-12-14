// The model can only propose football events using the supplied shortlist.
// Identifiers p0, c1, etc. are temporary, local to this one request.
export const resting =
  "AI helper is resting — try again later or use the guided form";
export const actions = [
  "award",
  "champ",
  "starter",
  "pro",
  "ap",
  "injury",
  "suspend",
  "heal",
  "trade",
  "sign",
  "retire",
  "return",
  "cut",
  "record",
  "elite",
  "decline",
  "fire",
  "coach",
  "stay",
];
const descriptor = (type, values) => ({
  type,
  ...(values ? { enum: values } : {}),
});
export function schema(context) {
  const keys = ["", ...context.names.map((n) => n.key)];
  return {
    type: "object",
    additionalProperties: false,
    required: ["events"],
    properties: {
      events: {
        type: "array",
        maxItems: 12,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["kind", "who", "team", "year", "week"],
          properties: {
            kind: descriptor("string", actions),
            who: descriptor("string", keys),
            team: descriptor("string", keys),
            year: {
              type: "integer",
              minimum: context.year,
              maximum: context.year + 50,
            },
            week: { type: "integer", minimum: -1, maximum: 22 },
            weeks: { type: "integer", minimum: 1, maximum: 104 },
            duration: { type: "integer", minimum: 1, maximum: 50 },
            award: descriptor("string", [
              "MVP",
              "Super Bowl MVP",
              "Offensive Player of the Year",
              "Defensive Player of the Year",
              "Offensive Rookie of the Year",
              "Defensive Rookie of the Year",
              "Comeback Player of the Year",
              "Walter Payton Man of the Year",
            ]),
            injury: descriptor("string", [
              "ACL tear",
              "Achilles tear",
              "High ankle sprain",
              "Hamstring",
              "Concussion",
              "Shoulder",
              "Knee",
              "Back",
            ]),
            stat: descriptor("string", ["pass", "ry", "yards", "sack"]),
            role: descriptor("string", ["HC", "OC", "DC", "STC"]),
            round: { type: "integer", minimum: 1, maximum: 7 },
            count: { type: "integer", minimum: 1, maximum: 4 },
          },
        },
      },
    },
  };
}
export function verify(context, result) {
  const def = schema(context).properties.events;
  const reject = () => {
    throw Error(
      "The helper could not identify a complete scenario. Use the guided form.",
    );
  };
  if (
    !result ||
    Object.keys(result).length !== 1 ||
    !Array.isArray(result.events) ||
    !result.events.length ||
    result.events.length > def.maxItems
  )
    reject();
  for (const e of result.events) {
    if (!e || def.items.required.some((k) => !Object.hasOwn(e, k))) reject();
    for (const [key, v] of Object.entries(e)) {
      const field = def.items.properties[key];
      if (
        !Object.hasOwn(def.items.properties, key) ||
        (field.enum
          ? !field.enum.includes(v)
          : !Number.isInteger(v) || v < field.minimum || v > field.maximum)
      )
        reject();
    }
    const expect =
      {
        award: ["award"],
        record: ["stat"],
        injury: ["weeks", "injury"],
        suspend: ["weeks"],
        trade: ["round", "count"],
        coach: ["role"],
        fire: ["role"],
        starter: ["duration"],
        stay: ["duration"],
      }[e.kind] || [];
    if (
      expect.some((k) => e[k] == null) ||
      Object.keys(e).some(
        (k) => !def.items.required.includes(k) && !expect.includes(k),
      )
    )
      reject();
    if (
      e.kind !== "champ" &&
      !e.who.startsWith(["coach", "fire"].includes(e.kind) ? "c" : "p")
    )
      reject();
    if (
      (e.team ||
        ["champ", "trade", "sign", "coach", "fire"].includes(e.kind)) &&
      !e.team.startsWith("t")
    )
      reject();
    if (e.week === -1 && e.year !== context.year) reject();
  }
  return result.events;
}
// Only football vocabulary, matching public names and timeline numbers can
// leave the browser. Never interpolate a save, username or account token.
export function safeContext(c) {
  if (
    !c ||
    !Number.isInteger(c.year) ||
    c.year < 2026 ||
    c.year > 2600 ||
    !Number.isInteger(c.week) ||
    c.week < 0 ||
    c.week > 22 ||
    !Array.isArray(c.names) ||
    c.names.length > 14 ||
    typeof c.sentence !== "string" ||
    c.sentence.length > 480 ||
    !c.sentence.length ||
    Object.keys(c).sort().join() !== "names,sentence,week,year"
  )
    return false;
  const personal =
    /@|https?|www\.|[\/\\@<>:_=+]|\d{5}|\b(?:password|passcode|email|username|phone|address|token|key|account|school|birthday|social|login|live at|my name|call me)\b/i;
  if (
    personal.test(c.sentence) ||
    c.sentence.replace(/\b(?:20\d\d|21\d\d)\b/g, "").replace(/\D/g, "").length >
      6
  )
    return false;
  return c.names.every(
    (x) =>
      x &&
      /^[pct]\d{1,2}$/.test(x.key) &&
      typeof x.name === "string" &&
      /^[\p{L}0-9 .’'\-]{2,60}$/u.test(x.name) &&
      !personal.test(x.name) &&
      Object.keys(x).sort().join() === "key,name",
  );
}
