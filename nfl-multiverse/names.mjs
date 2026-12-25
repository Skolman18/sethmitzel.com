import { T, ABBRS } from "./standings.mjs";
import { awards } from "./control.mjs";
import { aliases, nicknames } from "./templates.mjs";
import { yearOf } from "./finance.mjs";
import { buildBoard } from "./draft.mjs";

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
// College players who can still be drafted, best-known first.
const classes = new WeakMap();
export function prospects(d) {
  if (classes.has(d)) return classes.get(d);
  const list = [];
  if (d.league?.prospects) {
    const next = d.year + 1;
    for (let year = next; year <= Math.max(next, 2030); year++) {
      const board =
        d.off?.year === year && d.off.board
          ? d.off.board
          : buildBoard(d, d.league, year);
      for (const x of board) {
        if (d.players[x.id]) continue;
        const full = normalize(x.name).replace(/ (jr|sr|ii|iii|iv|v)$/, "");
        list.push({
          type: "prospect",
          value: x.id,
          name: x.name,
          label:
            x.name +
            " · " +
            x.role +
            ", " +
            x.college +
            " · " +
            year +
            " draft",
          position: x.pos,
          year,
          rank: x.consensus || 1000 + x.rank,
          full,
          last: full.split(" ").at(-1),
          keys: [full, full.split(" ").at(-1)],
        });
      }
    }
  }
  list.sort((a, b) => a.rank - b.rank || a.year - b.year);
  classes.set(d, list);
  return list;
}
function distance(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        row[j] + 1,
        next[j - 1] + 1,
        row[j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
    row = next;
  }
  return row.at(-1);
}
export const alike = (typed, name) =>
  typed === name ||
  (typed.length >= 5 && distance(typed, name, 2) <= (name.length >= 8 ? 2 : 1));
// A first and last name in the text, allowing for a misspelling.
export function findProspect(d, text, drafting) {
  const words = normalize(text).split(" "),
    s = " " + words.join(" ") + " ",
    list = prospects(d);
  const exact = list.find((x) => s.includes(" " + x.full + " "));
  if (exact) return exact;
  const loose = list.find((x) => {
    const [first] = x.full.split(" ");
    return words.some(
      (w, i) =>
        w === first &&
        words[i + 1] !== undefined &&
        alike(words[i + 1], x.last),
    );
  });
  // Two people can sound alike. An NFL player's exact name comes first.
  if (
    loose &&
    (drafting ||
      !names(d).player.some(
        (p) => p.keys[0].includes(" ") && s.includes(" " + p.keys[0] + " "),
      ))
  )
    return loose;
  if (!drafting) return null;
  // Last name alone only means a prospect when the sentence is about a draft.
  // Club names come out first, or the Browns would match a player named Brown.
  const others = clubsIn(d, text).rest.split(" ");
  return (
    list.find(
      (x) =>
        x.rank <= 400 &&
        x.last.length > 3 &&
        others.some((w) => w === x.last || (x.rank <= 100 && near(x.last, w))),
    ) || null
  );
}
// Every club named in the text, in order. Short codes count only in capitals,
// because "no", "was" and "den" are ordinary words.
export function clubsIn(d, raw, text = normalize(raw)) {
  let s = " " + text + " ";
  // "becomes a Raider" means the Raiders.
  s = s.replace(/ (an?) (\w+)(?= )/g, (m, a, w) =>
    names(d).team.some((t) => t.keys.includes(w + "s")) ? " " + w + "s" : m,
  );
  const keys = names(d)
    .team.flatMap((t) =>
      t.keys.map((k) => ({
        k,
        t: t.value,
        code: k.length <= 3 && k === normalize(t.value),
      })),
    )
    .sort((a, b) => b.k.length - a.k.length);
  const out = [];
  for (const { k, t, code } of keys) {
    if (code && !new RegExp("\\b" + t + "\\b").test(raw)) continue;
    const at = s.indexOf(" " + k + " ");
    if (at < 0) continue;
    // A shared city such as New York does not settle which club.
    if (keys.some((x) => x.k === k && x.t !== t)) continue;
    out.push({ t, at });
    s = s.replace(" " + k + " ", " " + "_".repeat(k.length) + " ");
  }
  return {
    list: [...new Set(out.sort((a, b) => a.at - b.at).map((x) => x.t))],
    rest: s.replace(/_+/g, " ").replace(/\s+/g, " ").trim(),
  };
}
// A clause that is only somebody's name, as in "Nacua and Adams sign with…".
export function nameOnly(d, text) {
  const s = normalize(text).replace(/^(?:both|and|also|plus) /, "");
  if (!s || s.split(" ").length > 4) return null;
  for (const list of [names(d).player, prospects(d), names(d).coach]) {
    const hit = list.find((p) => p.keys.includes(s));
    if (hit) return hit;
  }
  const close = matches(d, "player", s).filter((p) =>
    alike(s, p.keys[0].includes(" ") ? p.keys[0] : p.name),
  );
  return close[0] || (s.includes(" ") ? findProspect(d, s) : null);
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
    const ranked =
      key.length > 2 ? prospects(d).filter((x) => x.rank <= 400) : [];
    for (const list of [index.team, index.player, ranked, index.coach]) {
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
