import { ABBRS, T } from "./standings.mjs";
import { yearOf, market } from "./finance.mjs";
import { random } from "./stats.mjs";
import { templates, titles, injuries } from "./templates.mjs";
import { matches, normalize } from "./names.mjs";
import { records } from "./control.mjs";

const fail = (message) => {
  throw Error(message);
};
const digits = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};
const rounds = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
};
const num = (x) => digits[x] || rounds[x] || parseInt(x, 10);

export class Clarify extends Error {
  constructor(message, key, options) {
    super(message);
    this.key = key;
    this.options = options;
  }
}
function assets(text) {
  const raw = text
    .split(/\bfor\b/)
    .at(-1)
    .replace(
      /\b(?:in |this |next )?(?:20\d\d )?offseason\b.*|\b(?:in|next|this) (?:20\d\d|season|year).*$/g,
      "",
    )
    .trim();
  if (raw === text || !raw)
    fail("Specify the draft picks or a return player for the trade.");
  return raw.split(/\s+(?:and|plus)\s+|,\s*/).map((term) => {
    const m = term.match(
      /^(?:(a|an|one|two|three|four|[1-4]) )?(?:(20\d\d) )?(first|second|third|fourth|fifth|sixth|seventh|[1-7](?:st|nd|rd|th))s?(?: round)?(?:ers?| picks?| selections?)?$/,
    );
    if (!m) return { player: term };
    return {
      count: num(m[1] || 1),
      year: m[2] ? +m[2] : null,
      round: num(m[3]),
    };
  });
}
export function when(d, s, prev) {
  const yr = yearOf(d),
    explicit = s.match(/\b(20\d\d)\b/),
    relative = s.match(/\byear (\d{1,2})\b/);
  const off = /\boff ?season\b/.test(s),
    wk = s.match(/\b(?:week|wk) (\d+)\b/);
  let year = explicit
    ? +explicit[1]
    : relative
      ? yr + Number(relative[1]) - 1
      : /\bnext (?:year|season)\b/.test(s)
        ? yr + 1
        : off
          ? yr + Number(!d.off)
          : (prev?.year ?? yr);
  if (/\b(?:this season|this year|now)\b/.test(s)) year = yr;
  if (/\b(?:next offseason|following offseason)\b/.test(s) && prev)
    year = prev.year + 1;
  if (/\bnext week\b/.test(s))
    return { now: false, year: yr, week: d.off ? 1 : d.current + 1 };
  const now = year === yr && !wk && (!off || !!d.off);
  return {
    year,
    week: now ? (d.off ? 0 : d.current) : wk ? +wk[1] : off ? 0 : 1,
    now,
  };
}
function clauses(sentence) {
  if (!sentence.trim() || sentence.length > 700)
    fail("Enter a scenario of up to 700 characters.");
  const parts = sentence
    .replace(/\b([a-z])\.([a-z])\./gi, "$1$2")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(
      /(?:,|\band)\s+(?=\$?[\d.]+\s*(?:m(?:illion)?)?\s*guaranteed\b)/gi,
      " with ",
    )
    .replace(/\band then\b/gi, "then")
    .split(
      /\s*(?:[;\n]+|\.(?=\s+[A-Z][a-z])|,?\s*\bthen\b|\s+and\s+(?![a-z0-9]+ (?:first|second|third|fourth|fifth|sixth|seventh|[1-7](?:st|nd|rd|th)))|,\s*(?!(?:in|for|after|week|wk)\b))\s*/i,
    )
    .map((s) => s.trim())
    .filter(Boolean);
  const result = [];
  for (const s of parts) {
    if (
      result.length &&
      /^(?:in )?(?:year \d+|20\d\d|this offseason|next year|week \d+)$/i.test(
        result.at(-1),
      )
    )
      result[result.length - 1] += " " + s;
    else result.push(s);
  }
  if (!result.length || result.length > 20)
    fail("Review up to 20 events at a time.");
  return result;
}
const option = (t) => ({ value: t, label: T[t].city + " " + T[t].name });
function resolve(d, raw, i, answers, previous) {
  const s = normalize(raw),
    prev = previous.at(-1);
  const ask = (type, options, prompt) => {
    const key = i + "-" + type,
      choice = options.find((x) => x.value === answers[key]);
    if (choice) return choice;
    throw new Clarify(prompt, key, options);
  };
  const pick = (type, a, msg) =>
    a.length === 1 ? a[0] : a.length ? ask(type, a, msg) : fail(msg);
  const findTeam = (text, optional = false) => {
    const a = matches(d, "team", text);
    if (!a.length && optional) return null;
    return pick("team", a, "Which team did you mean?").value;
  };
  if (
    /\b(?:or|except|never|not|dont|doesnt|cant|wont|without|unless|if|instead|loses?)\b/.test(
      s,
    )
  )
    fail("Please describe one definite outcome per event.");
  const score = raw.match(
    /^(.+?)\s+(?:beat[s]?|defeat[s]?|over|top[s]?)\s+(.+?)\s+(\d{1,3})\s*[-–]\s*(\d{1,3})(?:\s+(?:in )?(?:week|wk) (\d+))?[.!]?$/i,
  );
  if (score) {
    const winner = findTeam(score[1]),
      loser = findTeam(score[2]);
    const games = d.games.filter(
      (g) =>
        [g.home, g.away].includes(winner) &&
        [g.home, g.away].includes(loser) &&
        (!score[5] || g.week === +score[5]),
    );
    if (games.length !== 1 || winner === loser)
      fail("Give both opponents and the week on this season’s schedule.");
    const g = games[0];
    if (+score[3] <= +score[4])
      fail("The winning team needs the higher score.");
    return [
      {
        kind: "score",
        t: g.home,
        away: g.away,
        year: d.year,
        week: g.week,
        game: g.id,
        now: false,
        hs: +score[g.home === winner ? 3 : 4],
        as: +score[g.away === winner ? 3 : 4],
      },
    ];
  }
  const prize = titles.find(([, re]) => re.test(s))?.[0],
    injury = injuries.find(([, n, re]) => re.test(s));
  const draft = s.match(
    /\bdrafts? (?:a |an )?(qb|quarterback|wr|rb|te|dl|ol|lb|db|k|p) (?:in )?(?:round|rd) ([1-7]|first|second|third|fourth|fifth|sixth|seventh)\b/,
  );
  const kind = draft
    ? "draft"
    : injury
      ? "injury"
      : prize
        ? "award"
        : templates.find(([, re]) => re.test(s))?.[0];
  if (!kind) fail("I couldn’t identify the event in “" + raw + "”.");
  if (
    /\b(?:trade[ds]?|signs?|retire[sd]?)\b/.test(s) &&
    ["award", "pro", "ap", "champ"].includes(kind)
  )
    fail("Separate each move and outcome with “then”.");
  const e = { kind, ...when(d, s, prev) };
  if (prize) e.prize = prize;
  if (kind === "champ" || prize?.includes("Coach")) {
    if (
      kind === "champ" &&
      !/\b(?:wins?|winning|champions?|takes?|lifts?|gets?|give|hoists?)\b/.test(
        s,
      )
    )
      fail("Specify which team wins the Super Bowl.");
    const implied = /^(they|the team)\b/.test(s) && (prev?.to || prev?.t);
    return [{ ...e, t: implied || findTeam(s) }];
  }
  if (kind === "draft") {
    const pos = draft[1] === "quarterback" ? "QB" : draft[1].toUpperCase(),
      round = num(draft[2]),
      t = findTeam(s);
    const year = Math.max(e.year, d.year + 1),
      ref = [year, t, round, pos].join("/");
    const selection = { kind, year, week: 0, now: false, t, pos, round, ref };
    if (!/\b(?:plays? great|breaks? out|starts?)\b/.test(s)) return [selection];
    const start = {
      year,
      week: prev?.kind === "injury" && prev.year === year ? prev.week : 1,
      now: false,
      t,
      ref,
      id: ref,
    };
    return [
      selection,
      { ...start, kind: "starter", duration: 1 },
      { ...start, kind: "elite" },
    ];
  }
  if (kind === "coach" || kind === "fire") {
    const target = s.split(/\b(?:by|for|to)\b/).at(-1);
    const t = findTeam(target, true) || findTeam(s, true);
    const pool = matches(d, "coach", s).filter(
      (c) => kind !== "fire" || !t || c.team === t,
    );
    const title = /offensive coordinator|\boc\b/.test(s)
      ? "OC"
      : /defensive coordinator|\bdc\b/.test(s)
        ? "DC"
        : /special teams/.test(s)
          ? "STC"
          : null;
    if (
      kind === "fire" &&
      t &&
      !pool.length &&
      /head coach|coordinator|\bhc\b/.test(s)
    )
      return [{ ...e, t, role: title || "HC" }];
    const c = pick("coach", pool, "Which coach did you mean?");
    if (kind === "fire" && !c.team) fail("That coach has no current NFL job.");
    if (kind === "fire" && !["HC", "OC", "DC", "STC"].includes(c.role))
      fail("Choose a head coach or coordinator.");
    if (kind === "coach" && !t) fail("Specify the team hiring this coach.");
    return [
      {
        ...e,
        t: t || c.team,
        role: title || (kind === "fire" ? c.role : "HC"),
        coach: c.name,
      },
    ];
  }
  if (kind === "record") {
    e.stat = /receiv/.test(s)
      ? "yards"
      : /pass/.test(s)
        ? "pass"
        : /rush/.test(s)
          ? "ry"
          : /sack/.test(s)
            ? "sack"
            : null;
    if (!e.stat || /touchdown|career|\btds?\b|single game/.test(s))
      fail("Choose passing, rushing or receiving yards, or sacks in a season.");
  }
  const subject = (kind === "trade" ? s.split(/\bfor\b/)[0] : s).replace(
    /\b(trade[sd]?|send|sign[sd]?|retire[sd]?|starting|starts?|wins?|award|season|year|player|week|record|injury|first|second|champion|breaks?|becomes?)\b/g,
    " ",
  );
  let options = matches(d, "player", subject);
  if (e.stat)
    options = options.filter((x) =>
      records[e.stat].slice(2).includes(x.position),
    );
  const previousPlayer = previous.findLast((x) => x.id);
  let p;
  if (
    (/\b(him|he|that rookie)\b/.test(subject) && previousPlayer) ||
    (!options.length &&
      previousPlayer &&
      /^(?:wins|makes|becomes|retires|starts|signs|gets|plays|breaks)\b/.test(
        s,
      ))
  ) {
    p = d.players[previousPlayer.id] || {
      id: previousPlayer.id,
      t: previousPlayer.t,
    };
    if (previousPlayer.ref) e.ref = previousPlayer.ref;
  } else {
    const team = findTeam(subject, true);
    if (team && options.some((x) => x.team === team))
      options = options.filter((x) => x.team === team);
    const selected = pick("player", options, "Which player did you mean?");
    p = d.players[selected.value];
  }
  e.id = p.id;
  e.t =
    [...(d.locks || []), ...previous].findLast(
      (x) =>
        ["trade", "sign"].includes(x.kind) && x.id === e.id && x.year <= e.year,
    )?.to || p.t;
  const duration = s.match(/\bfor (\w+) (?:seasons?|years?)\b/);
  if (["starter", "stay", "elite"].includes(kind))
    e.duration = duration ? num(duration[1]) : 1;
  if (kind === "starter") e.t = findTeam(s, true) || e.t;
  if (kind === "stay") {
    const age = s.match(/until (?:hes |age |he is )?(\d+)/);
    if (age) e.duration = +age[1] - p.age + 1;
    if (!duration && !age) fail("Specify an age or number of seasons.");
  }
  if (kind === "retire" && /\bafter\b/.test(s)) {
    e.year++;
    e.week = 0;
    e.now = false;
  }
  if (kind === "injury" || kind === "suspend") {
    const weeks =
      s.match(/\b(?:for |out )?(\w+) (?:weeks|games)\b/) ||
      s.match(/\bfor (\w+) (?:week|game)\b/);
    e.weeks = weeks ? num(weeks[1]) : injury?.[1] || 1;
    if (injury) e.injury = injury[0];
  }
  if (kind === "rating") {
    const n = s.match(/\b(\d{1,2})\b/);
    if (!n) fail("Give an overall from 0 to 99.");
    e.fields = { ovr: +n[1] };
  }
  if (kind === "trade" || kind === "sign" || kind === "return") {
    const destination = (kind === "sign" ? s.split(/\bfor\b/)[0] : s)
      .split(/\b(?:to|with|joins?|by)\b/)
      .at(-1)
      .split(/\bfor\b/)[0];
    e.to = findTeam(destination, true);
    if (kind !== "return" && !e.to) {
      const pool = ABBRS.filter((t) => t !== e.t);
      const choice = ask(
        "destination",
        [{ label: "Let the sim pick", value: "sim" }, ...pool.map(option)],
        "Which team should acquire " + (p.name || "the rookie") + "?",
      );
      e.to =
        choice.value === "sim"
          ? pool[Math.floor(random(d.seed + raw)() * pool.length)]
          : choice.value;
    }
    if (kind === "trade") {
      if (
        /\bthis off ?season\b/.test(normalize(raw)) &&
        !/\b20\d\d\b/.test(s)
      ) {
        e.year = yearOf(d) + Number(!d.off);
        e.week = 0;
        e.now = !!d.off;
      }
      if (e.ref && !/\b20\d\d\b/.test(s)) {
        e.year = previousPlayer.year + 1;
        e.week = 0;
        e.now = false;
      }
      e.force = true;
      e.picks = [];
      for (const asset of assets(s)) {
        if (asset.player) {
          const q = pick(
            "return",
            matches(d, "player", asset.player).filter((x) => x.team === e.to),
            "Specify the return player or picks.",
          );
          if (e.other) fail("Only one return player fits this trade.");
          e.other = q.value;
          continue;
        }
        let year =
          asset.year || Math.max(e.year + Number(e.week > 0), d.year + 1);
        for (let i = 0; i < asset.count; i++) {
          while (e.picks.includes([year, asset.round, e.to].join("-"))) year++;
          e.picks.push([year++, asset.round, e.to].join("-"));
        }
      }
    } else if (kind === "sign") {
      e.length = duration
        ? num(duration[1])
        : num(s.match(/(\w+) year deal/)?.[1] || 1);
      const amounts = [
        ...raw.matchAll(
          /(?:\$\s*(\d+(?:\.\d+)?)\s*(m(?:illion)?\b)?|\b(\d+(?:\.\d+)?)\s*(m(?:illion)?\b))/gi,
        ),
      ].map((m) => Math.round(+(m[1] || m[3]) * (m[2] || m[4] ? 1e6 : 1)));
      const guaranteed = /\bguaranteed\b/.test(s);
      const full = /\bfully guaranteed\b/.test(s);
      if (
        (/\$/.test(raw) && !amounts.length) ||
        amounts.length > 2 ||
        (amounts.length === 2 && (!guaranteed || full)) ||
        (guaranteed && (!amounts.length || (!full && amounts.length !== 2)))
      )
        fail(
          "Give the total contract value followed by the guaranteed amount.",
        );
      const total = amounts[0];
      e.pay = total
        ? Math.round(
            total / (/per year|annually|a year/.test(s) ? 1 : e.length),
          )
        : market(p, d.cap, e.year);
      e.guarantee = full ? e.pay * e.length : amounts[1] || 0;
      if (e.guarantee > e.pay * e.length)
        fail("The guarantee exceeds the contract value.");
    }
  }
  return [e];
}
export function parseCommands(d, text, answers = {}) {
  const list = [];
  for (const [i, part] of clauses(text).entries()) {
    const resolved = resolve(d, part, i, answers, list);
    for (const e of resolved) list.push({ ...e, sentence: part });
  }
  return list;
}
export function readCommand(d, text) {
  const a = parseCommands(d, text);
  if (a.length !== 1) fail("This sentence contains more than one event.");
  return a[0];
}
