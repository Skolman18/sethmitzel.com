// A local shortcut into the same review form. Never execute a partial sentence.
import { ABBRS, T } from "./standings.mjs";
import { yearOf } from "./finance.mjs";
const clean = (s) =>
  s
    .toLowerCase()
    .replace(/[.’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function readCommand(d, sentence) {
  const s = clean(sentence),
    has = (part) => (" " + s + " ").includes(" " + clean(part) + " ");
  const fail = (why) => {
    throw Error(why + " Use the guided form to specify the details.");
  };
  if (/\b(and|then|or|except|never|not|dont|no)\b/.test(s))
    fail("Enter one positive event at a time.");
  const year = yearOf(d),
    explicit = s.match(/\b(20\d\d)\b/),
    relative = s.match(/\byear (\d{1,2})\b/);
  const offseason = has("offseason"),
    week = s.match(/\b(?:week|wk) (\d+)\b/);
  const e = {
    year: explicit
      ? +explicit[1]
      : relative
        ? year + Number(relative[1]) - 1
        : year +
          Number(
            has("next year") || has("next season") || (offseason && !d.off),
          ),
    kind: "",
  };
  e.now = e.year === year && !week && !offseason;
  e.week = week ? Number(week[1]) : offseason ? 0 : 1;
  const findClub = () => {
    const options = ABBRS.filter(
      (t) =>
        has(T[t].name) ||
        has(T[t].city) ||
        (has(t) && !["NO", "NE", "LA"].includes(t)) ||
        (t === "MIN" && has("vikes")),
    );
    const exact = options.filter((t) => has(T[t].name));
    if (exact.length === 1) return exact[0];
    if (options.length !== 1) fail("Choose one team using its nickname.");
    return options[0];
  };
  if (has("super bowl") && !has("mvp") && !has("trade"))
    return { ...e, kind: "champ", t: findClub() };
  const all = Object.values(d.players);
  const full = all.filter((p) => has(p.name));
  const options = full.length
    ? full
    : all.filter((p) => {
        const name = clean(p.name)
          .split(" ")
          .filter((w) => !["jr", "sr", "ii", "iii", "iv"].includes(w))
          .at(-1);
        return name?.length >= 4 && has(name);
      });
  if (options.length !== 1) fail("I need one unambiguous player name.");
  const p = options[0];
  e.id = p.id;
  e.t =
    d.locks?.findLast(
      (x) => x.kind === "trade" && x.id === p.id && x.year <= e.year,
    )?.to || p.t;
  if (has("mvp")) {
    e.kind = "award";
    e.prize = has("super bowl") ? "Super Bowl MVP" : "MVP";
  } else if (has("pro bowl") || has("pro bowler")) e.kind = "pro";
  else if (has("all pro")) e.kind = "ap";
  else if (has("trade") || has("traded")) {
    e.kind = "trade";
    e.to = findClub();
    e.force = true;
    const terms = s.match(/\bfor (a|one|two|three|[1-4]) (?:1st|first)s?\b/);
    if (!terms) fail("Specify the return picks.");
    const count =
      { a: 1, one: 1, two: 2, three: 3 }[terms[1]] || Number(terms[1]);
    e.picks = Array.from(
      { length: count },
      (_, i) =>
        Math.max(e.year + (e.week ? 1 : 0), d.year + 1) + i + "-1-" + e.to,
    );
  } else if (has("retires") || has("retire")) {
    e.kind = "retire";
    if (has("after")) {
      e.year++;
      e.week = 0;
      e.now = false;
    }
  } else if (has("acl")) {
    e.kind = "injury";
    e.injury = "ACL tear";
    e.weeks = 42;
  } else if (has("starter") || has("starts") || has("start")) {
    e.kind = "starter";
    e.duration = Number(s.match(/for (\d+) (?:years?|seasons?)/)?.[1] || 1);
  } else if (has("elite")) e.kind = "elite";
  else if (has("record")) {
    e.kind = "record";
    e.stat = has("receiving")
      ? "yards"
      : has("passing")
        ? "pass"
        : has("rushing")
          ? "ry"
          : has("sack")
            ? "sack"
            : "";
    if (!e.stat) fail("Specify a season record.");
  } else fail("I couldn't identify that event.");
  return e;
}
