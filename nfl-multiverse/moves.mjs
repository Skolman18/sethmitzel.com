// Who goes where, in everyday words. The wording varies endlessly, so this
// looks for the people and clubs in a clause first and the verb second.
import { ABBRS, T } from "./standings.mjs";
import { market, yearOf } from "./finance.mjs";
import {
  alike,
  clubsIn,
  findProspect,
  matches,
  names,
  normalize,
  prospects,
} from "./names.mjs";
import { filler } from "./phrases.mjs";

const fail = (message) => {
  throw Error(message);
};
const ordinals = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
};
const counts = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
const ord =
  "first|second|third|fourth|fifth|sixth|seventh|[1-7](?:st|nd|rd|th)";
const toRound = (x) => ordinals[x] || parseInt(x, 10);

const draftWords = new RegExp(
  "\\b(?:draft(?:s|ed|ing)?|overall|(?:" +
    ord +
    ") round|(?:round|rd) (?:[1-7]|" +
    ord +
    ")|first pick|top pick)\\b",
);
const grabs =
  /\b(?:takes?|taking|taken|picks?|picked|selects?|selected|grabs?|chooses?|gets?|lands?|adds?)\b/;
const trading =
  /\b(?:trad(?:e|es|ed|ing)|dealt|swaps?|swapped|ships?|shipped|sends?|sent)\b/;
const signing =
  /\b(?:signs?|signed|signing|joins?|joining|free agency|free agent|contract|extension|extends?|extended|re signs?|resign(?:s|ed)?|(?:years?|\d+) (?:\w+ ){0,4}deal)\b/;
const moving =
  /\b(?:goes|go|going|heads?|heading|lands?|landing|moves?|moved|leaves?|put|puts|gets?|got|acquires?|acquired|adds?|added|brings?|picks? up|ends? up|plays? for|uniform|jersey|on|gives?|switch(?:es)?|comes? to|steals?|poach(?:es)?|grabs?|takes?|reunites?|returns? to|becomes? a|(?:is|be) (?:a|an|with)|belongs? to)\b/;
const verbs = new RegExp(
  [draftWords, grabs, trading, signing, moving]
    .map((re) => re.source)
    .join("|") +
    "|\\b(?:bench(?:es|ed)?|start(?:s|ed|ing)?|cuts?|releases?|fires?|hires?|retires?|swap(?:s|ped)?|uniform|jersey|see|leaving|roster|squad|agrees?|agreed|deal|million|dollars?|fully|guaranteed|worth|per|straight|picks?|rounders?|firsts|seconds|thirds|out|from|into|away|off)\\b",
  "g",
);
const positions = [
  ["QB", /\b(?:qb|quarterback)\b/],
  ["RB", /\b(?:rb|running back|halfback)\b/],
  ["WR", /\b(?:wr|(?:wide )?receiver|wideout)\b/],
  ["TE", /\b(?:te|tight end)\b/],
  [
    "OL",
    /\b(?:ol|offensive (?:line|lineman|tackle|guard)|left tackle|right tackle|guard|center)\b/,
  ],
  [
    "DL",
    /\b(?:dl|defensive (?:line|lineman|tackle|end)|edge(?: rusher)?|pass rusher|nose tackle)\b/,
  ],
  ["LB", /\b(?:lb|linebacker)\b/],
  [
    "DB",
    /\b(?:db|cb|cornerback|corner|safety|defensive back|free safety|strong safety)\b/,
  ],
  ["K", /\b(?:kicker)\b/],
  ["P", /\b(?:punter)\b/],
];

// Round or overall pick, when the sentence names one.
export function spot(s) {
  const n = (x) =>
    ({ one: 1, two: 2, three: 3, top: 1 })[x] || ordinals[x] || parseInt(x, 10);
  const overall =
    s.match(
      /\b(\d{1,3}|first|second|third|fourth|fifth|one|two|three)(?:st|nd|rd|th)? overall\b/,
    ) ||
    s.match(
      /\b(?:number|no|pick|goes|at) (?:number |no |pick )?(one|\d{1,3})(?:st|nd|rd|th)?(?: overall| pick)?(?: to\b| in the\b| by\b|$)/,
    ) ||
    s.match(
      /\b(?:with|at|has|have) the (first|1st|top|second|2nd|third|3rd) (?:overall )?pick\b/,
    );
  if (overall && !/\b(?:round|rd) \d+$/.test(s)) {
    const pick = n(overall[1]);
    if (pick >= 1 && pick <= 260) return { overall: pick };
  }
  const round =
    s.match(new RegExp("\\b(" + ord + ") (?:round|rounder|rd)\\b")) ||
    s.match(new RegExp("\\b(?:round|rd) ([1-7]|" + ord + "|one|two|three)\\b"));
  return round ? { round: n(round[1]) } : {};
}
// "a quarterback in the first round", or no round at all.
export function draftNeed(d, s, t) {
  if (!/\bdraft(?:s|ed|ing)?\b/.test(s) && !draftWords.test(s)) return null;
  if (trading.test(s)) return null;
  const pos = positions.find(([, re]) => re.test(s))?.[0];
  if (!pos) return null;
  const owns = (r) =>
    ABBRS.some((x) => (d.picks[[d.year + 1, r, x].join("-")] || x) === t());
  return {
    pos,
    round: spot(s).round || [1, 2, 3, 4, 5, 6, 7].find(owns) || 1,
  };
}

// A fair package: the fewest picks worth about what the player is worth. Pay
// says more about a star's trade value than one season's rating does.
const worth = [0, 1050, 490, 240, 105, 55, 25, 10];
export function fairPicks(d, p, to, year, spent = []) {
  const pay = offer(d, p, year).pay / 1e6,
    young = p.age <= 25 ? 1.35 : 1,
    age = Math.min(1, Math.max(0.35, 1 - (p.age - 29) * 0.12));
  const out = [];
  // A young starter on a cheap deal is worth more than his pay says.
  const skill =
    Math.max(0, p.ovr - 61) ** 2 * (p.pos === "QB" ? 2.4 : 0.6) * age * young;
  let left = Math.min(
    3200,
    Math.max(
      25,
      skill,
      pay ** 2 * (p.pos === "QB" ? 0.95 : 1.45) * age * young,
    ),
  );
  for (let r = 1; r <= 7 && left > 20; r++)
    for (let y = year; y < year + 3 && left > 20; y++) {
      const w = worth[r] * 0.95 ** (y - year),
        key = [y, r, to].join("-");
      if (out.length >= 4) return out;
      if (spent.includes(key) || (d.picks[key] || to) !== to || w > left * 1.25)
        continue;
      out.push(key);
      left -= w;
    }
  return out;
}
// Pay a player for his role as well as his rating. A lead receiver on an
// expiring rookie deal does not sign for the minimum.
const volume = {
  QB: "att",
  RB: "rush",
  WR: "tgt",
  TE: "tgt",
  DL: "sack",
  LB: "tkl",
};
export function offer(d, p, year) {
  const key = volume[p.pos],
    mine = p.use?.[key] || 0;
  let level = p.ovr;
  if (key && mine) {
    const ahead = Object.values(d.players).filter(
      (x) => x.t && x.pos === p.pos && (x.use?.[key] || 0) > mine,
    ).length;
    if (p.ovr >= 70)
      level = Math.max(level, ahead < 8 ? 90 : ahead < 20 ? 87 : 0);
  }
  const last = p.age <= 31 && p.experience > 3 ? p.deal?.apy || 0 : 0;
  const pay = Math.max(
    market({ ...p, ovr: level }, d.cap, year),
    Math.round((last * 0.95) / 50000) * 50000,
  );
  // Someone who is out of the league comes back on a short prove-it deal.
  if (p.status === "Former" || p.status === "Retired")
    return { pay: Math.min(pay, 15e6), length: 1, guarantee: 0.5 };
  const rich = pay >= 5e6;
  const length = !rich ? 1 : p.age <= 27 ? 4 : p.age <= 30 ? 3 : 2;
  return {
    pay,
    length: p.age >= 35 ? 1 : length,
    guarantee: rich ? 0.5 : 0,
  };
}

const planned = (d, previous) =>
  [...(d.locks || []), ...previous].filter(
    (e) => e.kind === "draft" && e.prospect && !d.players[e.prospect],
  );
const asRookie = (e) => ({
  id: e.prospect,
  ref: e.prospect,
  t: e.t,
  pos: e.pos,
  name: e.name,
  year: e.year,
});
// A prospect this plan already sends to a club, named again later.
export function rookieIn(d, text, previous) {
  const plans = planned(d, previous);
  if (!plans.length) return null;
  const x = findProspect(d, text, true),
    s = " " + normalize(text) + " ";
  const e = plans.findLast(
    (e) =>
      e.prospect === x?.value ||
      s.includes(" " + normalize(e.name).split(" ").at(-1) + " "),
  );
  return e ? asRookie(e) : null;
}
// Whoever "he" is.
export function lastPerson(previous) {
  let e = previous.findLast((x) => x.id || x.prospect);
  if (e?.id && e.ref) e = previous.findLast((x) => x.prospect === e.id) || e;
  return e && e.prospect ? { ...asRookie(e), kind: "draft" } : e;
}

const fullName = (d, s) =>
  names(d).player.filter((p) =>
    p.keys.some(
      (k) => k.includes(" ") && (" " + s + " ").includes(" " + k + " "),
    ),
  );
const lead = {
  t: (previous) => previous.at(-1)?.to || previous.at(-1)?.t,
};
export function draftPick(d, raw, s, previous) {
  const about = draftWords.test(s),
    named = fullName(d, s);
  // "for three first round picks" is a price when the name is an NFL player's.
  if (named.length && !/\b(?:draft(?:s|ed|ing)?|overall)\b/.test(s))
    return null;
  if (trading.test(s) && !/\btrades? up\b/.test(s)) return null;
  const loose =
    about || (grabs.test(s) && !matches(d, "player", bare(d, raw)).length);
  const x = findProspect(d, raw, loose);
  if (!x) {
    if (!/\bdraft(?:s|ed)?\b/.test(s) || positions.some(([, re]) => re.test(s)))
      return null;
    const p = named[0] || matches(d, "player", bare(d, raw))[0];
    if (p)
      fail(
        p.name +
          " is already in the NFL. Try “" +
          p.name +
          " signs with…” or “gets traded to…”.",
      );
    fail(
      "I couldn’t find “" +
        (bare(d, raw) || raw) +
        "” in the next draft classes. Check the spelling.",
    );
  }
  const plan = planned(d, previous).find((e) => e.prospect === x.value);
  if (plan && !about) return null;
  const without = s.replace(x.full, " ").replace(x.last, " ");
  const { list } = clubsIn(d, raw, without);
  const t =
    list[0] ||
    (!/^(?:he|she)\b/.test(s) && (about || grabs.test(s))
      ? lead.t(previous)
      : null);
  if (!t)
    fail(
      x.name +
        " is still in college. Say who drafts him first, like “The Raiders draft " +
        x.name +
        "”.",
    );
  const year = s.match(/\b(20\d\d)\b/);
  if (year && +year[1] !== x.year)
    fail(x.name + " is in the " + x.year + " draft class.");
  return {
    kind: "draft",
    year: x.year,
    week: 0,
    now: false,
    t,
    prospect: x.value,
    name: x.name,
    pos: x.position,
    ...spot(s.replace(/\b20\d\d\b/g, " ")),
    ref: x.value,
    auto: true,
  };
}
// The clause without club names, verbs and small words. What is left is a name.
export function bare(d, raw, s = normalize(raw)) {
  return clubsIn(d, raw, s)
    .rest.replace(verbs, " ")
    .replace(filler, " ")
    .replace(/\b(?:20\d\d|\d+)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
// Someone changing clubs. Returns the move and leaves contract terms and dates
// to the caller, or null when the clause is about something else.
export function transfer(d, raw, s, previous, pickPlayer) {
  const trade =
    trading.test(s) ||
    (/\b(?:acquires?|gets?|lands?|for)\b/.test(s) &&
      new RegExp(
        "\\bfor (?:\\w+ ){0,3}(?:" + ord + "|firsts|seconds|picks?)\\b",
      ).test(s));
  const sign = !trade && signing.test(s);
  const direct = /^(?:\w+ ){1,3}(?:back )?to (?:the )?\w+(?: \w+){0,2}$/.test(
    s,
  );
  if (!trade && !sign && !moving.test(s) && !direct) return null;
  const exact = fullName(d, s);
  let text = s;
  for (const p of exact)
    for (const k of p.keys) if (k.includes(" ")) text = text.replace(k, " ");
  const { list: clubs } = clubsIn(d, raw, text);
  const person = (part) => {
    if (!part) return null;
    let found = fullName(d, part);
    const name = bare(d, raw, part);
    if (!found.length && name) found = matches(d, "player", name);
    if (!found.length && name)
      found = names(d).player.filter((p) =>
        name
          .split(" ")
          .some((w) => w.length > 3 && w === normalize(p.name).split(" ")[0]),
      );
    if (!found.length) return null;
    const own = found.filter((x) => clubs.includes(x.team));
    return own.length ? own : found;
  };
  // "trade X for Y" moves X. "trade for X" and "trade a first for X" move X too.
  const at = trade ? s.search(/\bfor\b/) : -1;
  const before = at < 0 ? s : s.slice(0, at),
    after = at < 0 ? "" : s.slice(at + 3);
  let found = person(before),
    swapped = false;
  if (!found && after) {
    found = person(after);
    swapped = true;
  }
  // "Trade X and a first to the Bengals for Y" is Y for X and the first.
  let give = null;
  const rounds = new RegExp("\\b(?:" + ord + "|firsts|seconds|thirds)\\b");
  if (trade && found && after && !swapped && rounds.test(before)) {
    const target = person(after);
    if (target) {
      give = pickPlayer(found);
      found = target;
      swapped = true;
    }
  }
  let p = found && d.players[pickPlayer(found).value];
  if (!p) {
    const he = /\b(?:he|him)\b/.test(s) && lastPerson(previous);
    p = he && d.players[he.id];
    if (!p || trade) return null;
  }
  // The club named as the seller has to be the one he plays for.
  const seller =
    trade && !swapped && clubs.length > 1 && clubs[0] !== p.t ? clubs[0] : null;
  if (give) {
    const mine = d.players[give.value];
    if (clubs[0] && clubs[0] !== mine.t && clubs[0] !== p.t)
      fail(
        mine.name +
          " plays for the " +
          clubName(mine.t) +
          ", so the " +
          clubName(clubs[0]) +
          " can’t trade him.",
      );
  }
  // "The Dolphins trade Tagovailoa" gives him up and leaves the buyer open.
  const gives =
    trade &&
    !give &&
    !swapped &&
    /\b(?:trades?|ships?|sends?)\b/.test(s) &&
    !/\b(?:to|for|from|by)\b/.test(s);
  if (gives && clubs.length === 1 && clubs[0] !== p.t)
    fail(
      p.name +
        " isn’t on the " +
        clubName(clubs[0]) +
        ". " +
        (p.t
          ? "He plays for the " + clubName(p.t) + "."
          : "He’s a free agent."),
    );
  const others = clubs.filter((t) => t !== p.t);
  let to = give ? d.players[give.value].t : others[0];
  if (!give && others.length > 1) {
    const tail = clubsIn(
      d,
      raw,
      text.split(/\b(?:to|with|joins?|by)\b/).at(-1),
    ).list.filter((t) => t !== p.t);
    to = tail[0] || to;
  }
  // "Swap X for Y" names no club, so the players' clubs settle it.
  const back = !to && trade && !swapped && after && person(after);
  if (back) to = d.players[pickPlayer(back).value].t;
  if (!to) {
    const prior = lead.t(previous);
    const theirs =
      /\b(?:they|them|their|there)\b/.test(s) ||
      /^(?:and |also |then )?(?:sign|signs|add|adds|get|gets|acquire|acquires|land|lands|bring|brings|trade for|trades for|grab|grabs)\b/.test(
        s,
      );
    if (theirs && prior && prior !== p.t) to = prior;
    else if (
      p.t &&
      !trade &&
      (/\b(?:re signs?|resign(?:s|ed)?|exten\w+|stays?|contract|deal)\b/.test(
        s,
      ) ||
        clubs.includes(p.t))
    )
      to = p.t;
    else if (clubs.includes(p.t) && !gives)
      fail(p.name + " already plays for the " + clubName(p.t) + ".");
    else return null;
  }
  const already = [...previous].findLast(
    (e) => ["sign", "trade"].includes(e.kind) && e.id === p.id,
  );
  if (already?.to === to && !trade && !sign) return null;
  if (sign || (!trade && !(p.t && p.deal?.end > yearOf(d))))
    return { kind: "sign", p, to };
  const picks = [];
  const price = trade ? (swapped ? before : after) : "";
  const list = price.matchAll(
    new RegExp(
      "\\b(?:(a|an|one|two|three|four|[1-4]) )?(?:(20\\d\\d) )?(" +
        ord +
        ")s?(?: round)?(?:ers?| picks?| selections?)?\\b",
      "g",
    ),
  );
  for (const m of list)
    picks.push({
      count: counts[m[1]] || parseInt(m[1], 10) || 1,
      year: m[2] ? +m[2] : null,
      round: toRound(m[3]),
    });
  let other = give?.value || null;
  if (price && !give) {
    const back = (person(price) || []).filter((x) => x.team === to);
    if (back.length) other = pickPlayer(back).value;
  }
  return {
    kind: "trade",
    p,
    to,
    picks,
    other,
    note:
      seller && seller !== to && p.t
        ? "He’s on the " + clubName(p.t) + " now, so they make the trade."
        : "",
  };
}
export function benched(d, raw, s, pickPlayer) {
  if (!/\bbench(?:es|ed)?\b/.test(s)) return null;
  const found = matches(d, "player", bare(d, raw).replace(/\bbench\w*\b/g, ""));
  if (!found.length) return null;
  const p = d.players[pickPlayer(found).value];
  const next = Object.values(d.players)
    .filter((x) => x.t === p.t && x.pos === p.pos && x.id !== p.id && !x.weeks)
    .sort((a, b) => b.ovr - a.ovr)[0];
  if (p.pos !== "QB" || !next)
    fail("I can bench a quarterback. For anyone else, name the new starter.");
  return {
    p: next,
    note: next.name + " is next in line, so he takes over for " + p.name + ".",
  };
}
// Scene-setting that leads into the move itself, such as "requests a trade".
export const setup = (part) =>
  /\b(?:(?:requests?|demands?|wants?|asks? for) (?:a |to be |to get )?traded?|(?:doesn['’]?t|does not|won['’]?t|refuses to|decides not to|declines to) (?:re-?\s?sign|stay|return|extend)\b.*|(?:hits|enters|tests|reaches) (?:the )?(?:free agency|open market)|becomes a free agent|(?:is|gets) (?:unhappy|frustrated)|wants out\b.*|leaves (?:the )?[\w ]+|let(?:s|ting)? .+ (?:walk|go|leave))$/i.test(
    part.trim(),
  );
export const jobNames = {
  QB: "quarterback",
  RB: "running back",
  WR: "receiver",
  TE: "tight end",
  OL: "offensive lineman",
  DL: "defensive lineman",
  LB: "linebacker",
  DB: "defensive back",
  K: "kicker",
  P: "punter",
};
export const clubName = (t) => (T[t] ? T[t].name : t);
// "Tom Brady" is not Brady Christensen, and not Beau Brade either. Two
// capitalized words that share too little with every match are someone else.
export function stranger(d, raw, options) {
  const words = raw.match(/[\p{L}.’'-]+/gu) || [];
  const parts = options.map((x) => normalize(x.name).split(" "));
  const known = (w) => parts.some((p) => p.includes(w));
  if (
    options.some(
      (x) =>
        x.keys?.some((k) =>
          (" " + normalize(raw) + " ").includes(" " + k + " "),
        ) && !words.some((w, i) => i && known(normalize(w))),
    )
  )
    return null;
  for (let i = 1; i < words.length; i++) {
    const pair = [words[i - 1], words[i]],
      [a, b] = pair.map((w) => normalize(w));
    if (pair.some((w) => !/^\p{Lu}/u.test(w))) continue;
    if (a.length < 3) continue;
    // Same first name, clearly different last name: Kyle Shanahan is not Kyle
    // Juszczyk. A near miss such as Nakua is still Nacua.
    if (known(a)) {
      if (
        b.length > 3 &&
        parts.every((p) => !p.some((w) => alike(b, w) || alike(w, b))) &&
        parts.some((p) => p[0] === a) &&
        bare(d, pair[1], b) &&
        !clubsIn(d, pair[1]).list.length
      )
        return pair.join(" ");
      continue;
    }
    if (pair.some((w) => clubsIn(d, w).list.length)) continue;
    if (!bare(d, pair[0], a) || !bare(d, pair[1], b)) continue;
    // A shared last name, or no exact word at all, points to another person.
    if (known(b) || !words.some((w) => known(normalize(w))))
      return pair.join(" ");
  }
  return null;
}
