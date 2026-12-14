import { T, ABBRS } from "./standings.mjs";
import { awards } from "./control.mjs";
import { aliases, nicknames } from "./templates.mjs";
import { yearOf } from "./finance.mjs";

export const normalize = (s) =>
  String(s)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const cache = new WeakMap();
export function names(d) {
  if (cache.has(d)) return cache.get(d);
  const players = Object.values(d.players).map((p) => {
    const full = normalize(p.name),
      short = full.replace(/ (jr|sr|ii|iii|iv|v)$/, "");
    return {
      type: "player",
      value: p.id,
      name: p.name,
      label: p.name + " · " + (p.t || p.status) + " " + p.role,
      team: p.t,
      position: p.pos,
      keys: [
        ...new Set([
          full,
          short,
          ...(aliases[short] || []),
          short.split(" ").at(-1),
        ]),
      ],
    };
  });
  const coaches = new Map();
  function coach([name, title, role], team) {
    if (!name || coaches.has(name)) return;
    const full = normalize(name);
    coaches.set(name, {
      type: "coach",
      value: name,
      name,
      role,
      team,
      label: name + " · " + (team || title),
      keys: [full, full.split(" ").at(-1)],
    });
  }
  for (const team of ABBRS) for (const c of d.staff[team]) coach(c, team);
  for (const c of d.bank || []) coach(c);
  for (const [, staff] of d.league?.collegeStaff || [])
    for (const c of staff) coach(c);
  const teams = ABBRS.map((t) => ({
    name: T[t].name,
    value: t,
    label: T[t].city + " " + T[t].name,
    type: "team",
    keys: [
      T[t].city + " " + T[t].name,
      T[t].name,
      T[t].city,
      t,
      ...(nicknames[t] || []),
    ].map(normalize),
  }));
  const index = { player: players, coach: [...coaches.values()], team: teams };
  cache.set(d, index);
  return index;
}
// Bounded edit distance including adjacent letter swaps. Do not guess on
// short initials or allow an approximate name to outrank an exact match.
function near(a, b) {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) return near(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}
export function matches(d, type, text) {
  const s = " " + normalize(text) + " ",
    words = s.trim().split(" ");
  let best = 0,
    out = [];
  const fragments = words.flatMap((w, i) => [
    w,
    words.slice(i, i + 2).join(" "),
  ]);
  for (const item of names(d)[type]) {
    let score = 0;
    for (const k of item.keys) {
      if (!k) continue;
      if (s.includes(" " + k + " ")) score = Math.max(score, 100 + k.length);
      else if (best < 100 && k.length >= 5 && fragments.some((w) => near(k, w)))
        score = Math.max(score, k.length);
    }
    if (score > best) {
      best = score;
      out = [];
    }
    if (score && score === best) out.push(item);
  }
  return out;
}
export function suggest(d, value) {
  const input = value.split(/[,;\n]|\band\b|\bthen\b/i).at(-1);
  const part =
    input.trimEnd().match(/[\p{L}\d.’'-]+(?: +[\p{L}\d.’'-]+)?$/u)?.[0] || "";
  const words = part.split(/ +/);
  const index = names(d);
  const options = [
    ...awards,
    "Pro Bowl",
    "All-Pro",
    "Super Bowl",
    "this offseason",
    "next year",
    ...Array.from({ length: 25 }, (_, i) => String(yearOf(d) + i)),
  ];
  if (/\b(in|after|season) $/i.test(input))
    return options
      .slice(-25, -19)
      .map((name) => ({ name, label: name, replace: 0 }));
  if (!part || /\s$/.test(input)) return [];
  for (const raw of [part, words.at(-1)]) {
    const key = normalize(raw);
    if (!key) continue;
    const out = options
      .filter((a) => normalize(a).startsWith(key))
      .map((name) => ({ name, label: name }));
    for (const list of [index.team, index.player, index.coach]) {
      for (const item of list) {
        if (item.keys.some((k) => k.startsWith(key))) out.push(item);
      }
    }
    if (out.length)
      return out
        .sort(
          (a, b) =>
            Number(b.keys?.includes(key) || false) -
            Number(a.keys?.includes(key) || false),
        )
        .slice(0, 7)
        .map((item) => ({ ...item, replace: raw.length }));
  }
  return [];
}
