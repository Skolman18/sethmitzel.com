import { ABBRS, T } from "./standings.mjs";
import { yearOf, market } from "./finance.mjs";
import { random } from "./stats.mjs";
import { templates, titles, injuries } from "./templates.mjs";
import { matches, names, normalize } from "./names.mjs";
import { records } from "./control.mjs";
import {
  chatter,
  excuse,
  filler,
  findStats,
  findWins,
  onlyFiller,
  statWords,
  tidy,
} from "./phrases.mjs";
import { goalIssue, statKeys, teamOutlook, winsIssue } from "./stat-goals.mjs";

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
  const parts = tidy(sentence)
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
    .filter((s) => s && !chatter(s));
  const result = [];
  for (const s of parts) {
    if (
      result.length &&
      /^(?:in )?(?:year \d+|20\d\d|(?:this|next) (?:offseason|season|year)|week \d+)$/i.test(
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
  // A shared name such as Allen or Justin Jefferson means the best-known one.
  // The other matches stay available on the card.
  let choice = null;
  const pickPlayer = (list) => {
    const rank = (x) => d.players[x.value].ovr - (x.team ? 0 : 15);
    const a = list.slice().sort((x, y) => rank(y) - rank(x));
    const last = (x) =>
      normalize(x.name)
        .replace(/ (jr|sr|ii|iii|iv|v)$/, "")
        .split(" ")
        .at(-1);
    const key = i + "-player",
      chosen = a.find((x) => x.value === answers[key]);
    const same = a.every((x) => last(x) === last(a[0]));
    if (chosen || (a.length > 1 && same && rank(a[0]) - rank(a[1]) >= 8)) {
      choice = { key, options: a.slice(0, 12) };
      return chosen || a[0];
    }
    return pick("player", a.slice(0, 12), "Which player did you mean?");
  };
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
  const dated = dateOf(s);
  const wins = findWins(raw, s);
  if (wins) {
    const t =
      /^(?:they|the team)\b/.test(s) || onlyFiller(wins.rest)
        ? prev?.to || prev?.t
        : findTeam(wins.rest);
    if (!t) fail("Which team? Try “The Vikings go 14-3”.");
    const e = { kind: "wins", t, n: wins.n, dated: dateOf(wins.rest) };
    Object.assign(e, seasonFor(d, wins.rest, prev));
    return [e];
  }
  const stats = findStats(s);
  if (stats) {
    const rest = stats.rest;
    const allowed = (x) =>
      stats.goals.every((g) => !g.k || statKeys[g.k][1].includes(x.position)) &&
      Object.keys(statKeys).some((k) => statKeys[k][1].includes(x.position));
    const words = rest.replace(statWords, " ").replace(filler, " ");
    const full = matches(d, "player", rest).filter((x) =>
      (" " + rest + " ").includes(" " + normalize(x.name) + " "),
    );
    let found = full.length ? full : matches(d, "player", words);
    if (!found.length) found = byFirstName(d, words);
    const last = previous.findLast((x) => x.id);
    let p;
    if (!found.length && (last || /\b(?:he|him)\b/.test(words))) {
      const extra = leftover(d, words);
      if (extra || !last) fail(unknown(extra || raw));
      p = d.players[last.id];
      if (!p) fail("Set stat totals once this rookie is on the roster.");
    } else {
      if (!found.length) fail(unknown(leftover(d, words) || raw));
      const club = findTeam(rest, true);
      if (club && found.some((x) => x.team === club))
        found = found.filter((x) => x.team === club);
      const fits = found.filter(allowed);
      if (!fits.length)
        fail(
          found[0].name +
            " is a " +
            found[0].position +
            ", so that stat doesn’t fit. Check the player and the stat.",
        );
      p = d.players[pickPlayer(fits).value];
    }
    const before = previous.findLast(
      (x) => x.id === p.id && x.kind === "stats",
    );
    const goals = stats.goals.map((g) => ({
      k: g.k || defaultStat(p.pos, g, before),
      n: g.n,
      ...(g.min ? { min: true } : {}),
    }));
    for (const g of goals)
      if (!g.k || !statKeys[g.k][1].includes(p.pos))
        fail(p.name + " is a " + p.pos + ", so that stat doesn’t fit.");
    const t =
      [...(d.locks || []), ...previous].findLast(
        (x) => ["trade", "sign"].includes(x.kind) && x.id === p.id,
      )?.to || p.t;
    if (!t)
      fail(
        p.name +
          " isn’t on a team. Try “" +
          p.name +
          " signs with the Vikings and …”.",
      );
    const years = s.match(
      /\bfor (\w+) (?:straight |consecutive )?(?:seasons?|years?)\b/,
    );
    const e = {
      kind: "stats",
      id: p.id,
      t,
      goals,
      ...seasonFor(d, rest, prev),
      ...(years && num(years[1]) > 1 ? { duration: num(years[1]) } : {}),
    };
    const out = [{ ...e, dated: dateOf(rest), choice }];
    // “wins MVP with 45 touchdowns” holds two outcomes for the same player.
    const other = rest.replace(statWords, " ");
    if (
      titles.some(([, re]) => re.test(other)) ||
      /\b(?:all pro|pro bowl)\b/.test(other)
    )
      out.push(
        ...resolve(
          d,
          "he wins " + other.replace(/\b(?:20\d\d)\b/g, ""),
          i,
          answers,
          [...previous, e],
        ),
      );
    return out;
  }
  const score = raw.match(
    /^(.+?)\s+(?:beat[s]?|defeat[s]?|over|top[s]?)\s+(.+?)\s+(\d{1,3})\s*[-–]\s*(\d{1,3})(?:\s+(?:in )?(?:week|wk) (\d+))?[.!]?$/i,
  );
  if (score) {
    const winner = findTeam(score[1]),
      loser = findTeam(score[2]);
    let games = d.games.filter(
      (g) =>
        [g.home, g.away].includes(winner) &&
        [g.home, g.away].includes(loser) &&
        (!score[5] || g.week === +score[5]),
    );
    const ahead = games.filter((g) => g.hs == null);
    if (games.length > 1 && ahead.length === 1) games = ahead;
    if (!games.length || winner === loser)
      fail(
        "Those teams don’t meet then this season. Check Scores for the week.",
      );
    if (games.length > 1)
      fail(
        "They meet more than once. Add the week: " +
          games.map((g) => "week " + g.week).join(" or ") +
          ".",
      );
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
  const hurt =
    !injury &&
    /\b(?:injured|injury|gets? hurt|misses \w+ (?:weeks|games)|(?:is )?out for (?:the )?\w+)\b/.test(
      s,
    );
  const draft = s.match(
    /\bdrafts? (?:a |an )?(qb|quarterback|wr|rb|te|dl|ol|lb|db|k|p) (?:in )?(?:round|rd) ([1-7]|first|second|third|fourth|fifth|sixth|seventh)\b/,
  );
  const kind = draft
    ? "draft"
    : injury || (hurt && !prize)
      ? "injury"
      : prize
        ? "award"
        : templates.find(([, re]) => re.test(s))?.[0];
  if (!kind)
    fail(excuse(s) || "I didn’t catch what should happen in “" + raw + "”.");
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
    const same =
      kind === "champ" && !findTeam(s, true) && onlyFiller(s) && prev?.t;
    return [{ ...e, t: implied || same || findTeam(s), dated }];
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
  if (!options.length) options = byFirstName(d, subject);
  if (e.stat)
    options = options.filter((x) =>
      records[e.stat].slice(2).includes(x.position),
    );
  const previousPlayer = previous.findLast((x) => x.id);
  let p;
  if (
    (/\b(him|he|that rookie)\b/.test(subject) && previousPlayer) ||
    (previousPlayer && onlyFiller(subject)) ||
    (!options.length &&
      previousPlayer &&
      (onlyFiller(subject) ||
        /^(?:wins|makes|becomes|retires|starts|signs|gets|plays|breaks)\b/.test(
          s,
        )))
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
    if (!options.length) fail(unknown(leftover(d, subject) || raw));
    const selected = pickPlayer(options);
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
    e.weeks = weeks ? num(weeks[1]) : injury?.[1] || (hurt ? 4 : 1);
    if (hurt && /\b(?:season|year)\b/.test(s)) e.weeks = 22;
    if (hurt) e.injury = "Undisclosed";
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
  if (["award", "pro", "ap", "record"].includes(kind)) e.dated = dated;
  if (choice) e.choice = choice;
  return [e];
}
const dateOf = (s) =>
  /\b(?:20\d\d|(?:this|next) (?:year|season|week)|year \d+|week \d+|offseason)\b/.test(
    s,
  );
const unknown = (name) =>
  "I couldn’t find anyone called “" + name.trim() + "”. Check the spelling.";
const leftover = (d, s) =>
  s
    .replace(filler, " ")
    .replace(/\b\d+\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
function byFirstName(d, text) {
  const words = leftover(d, text).split(" ");
  return names(d).player.filter((p) =>
    words.some((w) => w.length > 3 && w === normalize(p.name).split(" ")[0]),
  );
}
function defaultStat(pos, g, before) {
  const type = before?.goals.at(-1)?.k;
  if (g.what === "td") {
    const paired = { pass: "ptd", ry: "rtd", yards: "td", rec: "td" }[type];
    if (pos === "QB" && paired && !g.total) return paired;
    if (pos === "RB" && type !== "ry" && paired && !g.total) return paired;
    return { QB: "ptd", RB: "rtd", WR: "td", TE: "td" }[pos];
  }
  if (g.what === "yd")
    return { QB: "pass", RB: "ry", WR: "yards", TE: "yards" }[pos];
  if (g.what === "int") return pos === "QB" ? "int" : "pick";
}
// Season outcomes start in Week 1, or right away in the season being played.
function seasonFor(d, s, prev) {
  const at = when(d, s, prev?.dated ? prev : null);
  if (at.year === d.year && !d.off)
    return { year: at.year, week: d.current, now: true };
  return { year: at.year, week: 1, now: false };
}
// Give each player one set of totals and choose the season when none was named.
function settle(d, list, ordered) {
  const out = [];
  const results = ["stats", "wins", "award", "pro", "ap", "champ"];
  // A date at the end covers the whole sentence unless the events are ordered.
  const last = list.at(-1),
    years = new Set(list.filter((e) => e.dated).map((e) => e.year));
  if (last?.dated && years.size === 1 && !ordered)
    for (const e of list)
      if (
        !e.dated &&
        results.includes(e.kind) &&
        results.includes(last.kind) &&
        (e.kind !== last.kind || (e.prize ?? e.id) !== (last.prize ?? last.id))
      )
        Object.assign(e, {
          year: last.year,
          week: last.week,
          now: last.now,
          dated: true,
        });
  for (const e of list) {
    const hurt = out.at(-1);
    if (e.kind === "injury" && hurt?.kind === "injury" && hurt.id === e.id) {
      if (e.injury === "Undisclosed") e.injury = hurt.injury;
      out[out.length - 1] = e;
      continue;
    }
    const old =
      e.kind === "stats" &&
      out.find(
        (x) =>
          x.kind === "stats" &&
          x.id === e.id &&
          (x.year === e.year || !x.dated || !e.dated),
      );
    if (!old) {
      out.push(e);
      continue;
    }
    for (const g of e.goals) {
      old.goals = old.goals.filter((x) => x.k !== g.k);
      old.goals.push(g);
    }
    if (e.dated && !old.dated)
      Object.assign(old, {
        year: e.year,
        week: e.week,
        now: e.now,
        dated: true,
      });
    old.sentence += " and " + e.sentence;
    if (e.duration) old.duration = e.duration;
  }
  for (const e of out) {
    if (!["stats", "wins"].includes(e.kind)) continue;
    const group = out.filter(
      (x) =>
        results.includes(x.kind) &&
        (e.id ? x.id === e.id : !x.id && x.t === e.t),
    );
    const named = group.find((x) => x.dated);
    if (!e.dated && named)
      Object.assign(e, { year: named.year, week: named.week, now: named.now });
    else if (!e.dated && e.now) {
      // Three games can’t hold 4,000 yards, so use the next full season.
      const short = e.kind === "stats" ? goalIssue(d, e, 0.6) : winsIssue(d, e);
      if (short || d.current >= 18) {
        Object.assign(e, { year: d.year + 1, week: 1, now: false });
        e.moved = true;
      }
    }
    for (const x of group)
      if (!x.dated && x !== e)
        Object.assign(x, { year: e.year, week: e.week, now: e.now });
  }
  // One sentence means one season unless it says otherwise.
  const later = out.find((e) => e.moved);
  if (later && !ordered)
    for (const e of out)
      if (!e.dated && e.now && results.includes(e.kind))
        Object.assign(e, { year: later.year, week: 1, now: false });
  // Keep a signing long enough to cover the totals that follow it.
  for (const e of out)
    if (e.kind === "sign" && !/\b(?:years?|seasons?)\b/i.test(e.sentence))
      e.length = Math.max(
        e.length,
        ...out
          .filter((x) => x.kind === "stats" && x.id === e.id)
          .map((x) => x.year - e.year + (x.duration || 1)),
      );
  return out;
}
export function parseCommands(d, text, answers = {}) {
  const list = [];
  for (const [i, part] of clauses(text).entries()) {
    const resolved = resolve(d, part, i, answers, list);
    for (const e of resolved) list.push({ ...e, sentence: part });
  }
  // Notes for the screen stay out of the saved command.
  return settle(d, list, /\bthen\b/i.test(text)).map(
    ({ dated, choice, moved, ...e }) => {
      Object.defineProperty(e, "hint", { value: { choice, moved } });
      return e;
    },
  );
}
export function readCommand(d, text) {
  const a = parseCommands(d, text);
  if (a.length !== 1) fail("This sentence contains more than one event.");
  return a[0];
}
