import { ABBRS, T } from "./standings.mjs";
import { yearOf } from "./finance.mjs";
import { random } from "./stats.mjs";
import { templates, titles, injuries } from "./templates.mjs";
import {
  clubsIn,
  findProspect,
  matches,
  nameOnly,
  names,
  normalize,
} from "./names.mjs";
import {
  benched,
  clubName,
  draftNeed,
  draftPick,
  fairPicks,
  lastPerson,
  offer,
  rookieIn,
  setup,
  stranger,
  transfer,
} from "./moves.mjs";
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
    relative = s.match(
      /(?<!\w )\byear (\d{1,2})\b(?! ?m)|\b(?:in|by|of) year (\d{1,2})\b/,
    );
  const off = /\boff ?season\b/.test(s),
    wk = s.match(/\b(?:week|wk) (\d+)\b/);
  let year = explicit
    ? +explicit[1]
    : relative
      ? yr + Number(relative[1] || relative[2]) - 1
      : /\bnext (?:year|season)\b/.test(s)
        ? yr + 1
        : off
          ? yr + Number(!d.off)
          : // An assumed offseason date does not spread to the next event.
            ((prev?.auto ? null : prev?.year) ?? yr);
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
// Openers such as "can you make it so that" and "I want" carry no meaning.
const lead =
  /^(?:(?:hey|hi|ok|okay|so|and|also|please|now|basically|maybe|just|what if|how about|imagine(?: if)?|suppose|pretend|i think|i(?:['’]d)? prefer|both)\b[, ]*|(?:can|could|would|will) you\b[, ]*|(?:i(?:['’]d| would| want| wanna)?|we|let['’]?s)\b ?(?:want|wanna|would|like|love|need|to|see|say|have|make)*\b ?(?=(?:the |a )?\S)|(?:make|makes) (?:it (?:so|happen)(?: that)?|sure(?: that)?)\b ?|(?:have|let|let['’]?s have|make) (?=(?:the|\p{Lu})\b ?\S+ ))+/iu;
// The first person named in a clause.
function personIn(d, text) {
  const words = [...text.matchAll(/[\p{L}\d.’'-]+/gu)];
  for (const n of [3, 2, 1])
    for (let i = 0; i + n <= words.length; i++) {
      const last = words[i + n - 1],
        bit = text.slice(words[i].index, last.index + last[0].length);
      if (n === 1 && (onlyFiller(bit) || !/^\p{Lu}/u.test(bit))) continue;
      if (n === 1 && clubsIn(d, bit).list.length) continue;
      const hit = nameOnly(d, bit);
      if (hit) return hit;
    }
  return null;
}
// "Nacua and Adams sign with the Raiders" holds two events. So does "the
// Raiders sign Nacua and Adams". Give each name its own copy of the sentence.
function spread(d, parts) {
  const out = [];
  let waiting = [];
  const swap = (text, from, to) => {
    const words = [...text.matchAll(/[\p{L}\d.’'-]+/gu)];
    const keys = from.keys.map((k) => k.split(" ").length);
    for (let n = Math.max(...keys, 2); n >= 1; n--)
      for (let i = 0; i + n <= words.length; i++) {
        const last = words[i + n - 1],
          at = words[i].index,
          end = last.index + last[0].length;
        if (nameOnly(d, text.slice(at, end))?.value === from.value)
          return { text: text.slice(0, at) + to + text.slice(end), at };
      }
    return null;
  };
  parts.forEach((part) => {
    const alone = onlyFiller(part) ? null : nameOnly(d, part);
    if (alone && !clubsIn(d, part).list.length) {
      const prev = out.at(-1),
        who = prev && personIn(d, prev);
      const copy = who && swap(prev, who, part);
      // The name follows the verb, so the earlier sentence covers this one.
      if (copy && copy.at > 0) out.push(copy.text);
      else waiting.push(part);
      return;
    }
    const who = waiting.length ? personIn(d, part) : null;
    const { list } = clubsIn(d, part);
    for (const name of waiting) {
      // "Jackson and the Ravens win it all" is about the team he plays for.
      const mate = d.players[nameOnly(d, name)?.value];
      if (!who && mate && list.includes(mate.t)) continue;
      const copy = who && swap(part, who, name);
      out.push(copy ? copy.text : name);
    }
    waiting = [];
    out.push(part);
  });
  return [...out, ...waiting];
}
const ordinal =
  /\b(?:first|second|third|fourth|fifth|1st|2nd|3rd|[4-7]th)(?: round)?(?:er| picks?)?$/i;
const asset =
  /^(?:(?:a|an|one|two|three|[1-4]|their|the) )?(?:20\d\d )?(?:first|second|third|fourth|fifth|sixth|seventh|[1-7](?:st|nd|rd|th))s?(?: round)?(?:ers?| picks?)?\b/i;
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
    .map((s) => s.trim().replace(lead, ""))
    .filter((s) => s && (!chatter(s) || /^20\d\d$/.test(s)));
  const result = [];
  for (const s of parts) {
    const before = result.at(-1) || "";
    // "their first and second round picks", "for a first, a second and Nabers"
    if (
      /\b(?:trad|send|sent|for)\w*\b/i.test(before) &&
      ((asset.test(s) && ordinal.test(before)) ||
        (/ for .*\b(?:first|second|third|fourth|1st|2nd|3rd|[4-7]th|picks?|rounders?)\b/i.test(
          before,
        ) &&
          /^(?:\p{Lu}[\p{L}.’'-]+ ?){2,3}$/u.test(s)))
    ) {
      result[result.length - 1] += " and " + s;
      continue;
    }
    // "in 2027 and 2028" asks for the same thing twice.
    if (/^(?:in )?20\d\d$/.test(s) && /\b20\d\d\b/.test(before)) {
      result.push(before.replace(/\b20\d\d\b/, s.match(/20\d\d/)[0]));
      continue;
    }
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
    const other = stranger(d, raw, list);
    const spoken = " " + normalize(raw) + " ";
    const full = (x) => normalize(x.name).replace(/ (jr|sr|ii|iii|iv|v)$/, "");
    if (!list.some((x) => spoken.includes(" " + full(x) + " ")))
      college(d, raw);
    if (other) fail(unknown(other));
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
    const words = clubsIn(d, raw, rest)
      .rest.replace(statWords, " ")
      .replace(filler, " ");
    const full = matches(d, "player", rest).filter((x) =>
      (" " + rest + " ").includes(" " + normalize(x.name) + " "),
    );
    let found = full.length ? full : matches(d, "player", words);
    if (!found.length) found = byFirstName(d, words);
    const last = lastPerson(previous);
    const rookie = full.length ? null : rookieIn(d, words, previous);
    let p;
    if (rookie) p = rookie;
    else if (!found.length && (last || /\b(?:he|him)\b/.test(words))) {
      const extra = leftover(d, words);
      if (extra || !last) fail(unknown(extra || raw));
      p = d.players[last.id] || (last.name && last);
      if (!p) fail("Set stat totals once this rookie is on the roster.");
    } else {
      if (!found.length) {
        college(d, words);
        fail(unknown(leftover(d, words) || raw));
      }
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
      ...(p.ref ? { ref: p.ref, name: p.name } : {}),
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
  const newcomer = /\b(?:rookie of the year|roty)\b/.test(s);
  const prize =
      titles.find(([, re]) => re.test(s))?.[0] ||
      (newcomer ? "Offensive Rookie of the Year" : undefined),
    injury = injuries.find(([, n, re]) => re.test(s));
  const hurt =
    !injury &&
    /\b(?:injured|injury|gets? hurt|misses (?:\w+ (?:weeks|games)|(?:the )?(?:rest|remainder|entire|whole|next|season|year))|(?:is )?out for (?:the )?\w+)\b/.test(
      s,
    );
  // "tears his ACL and misses next season" is one injury.
  if (
    hurt &&
    prev?.kind === "injury" &&
    /\b(?:season|year)\b/.test(s) &&
    onlyFiller(s.replace(/\bmisses|rest|remainder|entire|whole\b/g, " "))
  ) {
    prev.weeks = Math.max(prev.weeks, /\bnext\b/.test(s) ? 42 : 22);
    return [];
  }
  const award = prize || /\b(?:all pro|pro bowl)\b/.test(s);
  if (!award && !injury) {
    const chosen = draftPick(d, raw, s, previous);
    if (chosen) return [chosen];
  }
  const draft =
    !award && !injury
      ? draftNeed(d, s, () => clubsIn(d, raw).list[0] || prev?.to || prev?.t)
      : null;
  let kind = draft
    ? "draft"
    : injury || (hurt && !prize)
      ? "injury"
      : prize
        ? "award"
        : templates.find(([, re]) => re.test(s))?.[0];
  const bench = !kind && benched(d, raw, s, pickPlayer);
  if (bench)
    return [
      {
        kind: "starter",
        ...when(d, s, prev),
        id: bench.p.id,
        t: bench.p.t,
        duration: 1,
        note: bench.note,
      },
    ];
  const extended = /\bextend(?:s|ed)?\b/.test(s);
  const move =
    !kind || extended || ["sign", "trade"].includes(kind)
      ? transfer(d, raw, s, previous, pickPlayer)
      : null;
  if (move) kind = move.kind;
  const finish = !kind && placeInStandings(s);
  if (finish) {
    const t = clubsIn(d, raw).list[0] || prev?.to || prev?.t;
    if (t && previous.some((x) => x.kind === "wins" && x.t === t && x.n >= 9))
      return [];
    if (t)
      return [
        {
          kind: "wins",
          t,
          n: finish.n,
          dated,
          ...seasonFor(d, s, prev),
          note: finish.note,
        },
      ];
  }
  if (!kind)
    fail(excuse(s) || "I didn’t catch what should happen in “" + raw + "”.");
  if (move) {
    const spent = [...(d.locks || []), ...previous].flatMap(
      (x) => x.picks || [],
    );
    return [moved(d, raw, s, prev, move, choice, spent)];
  }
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
      !/\b(?:wins?|winning|won|champions?|takes?|lifts?|gets?|give|hoists?|leads?|brings?|beats?|defeats?)\b/.test(
        s,
      )
    )
      fail("Specify which team wins the Super Bowl.");
    // "beat the Packers in the Super Bowl" names the winner first.
    const [first, second] = clubsIn(d, raw).list;
    if (second && /\b(?:beats?|defeats?|over)\b/.test(s))
      return [{ ...e, t: first, dated }];
    const implied = /^(they|the team)\b/.test(s) && (prev?.to || prev?.t);
    const same =
      kind === "champ" && !findTeam(s, true) && onlyFiller(s) && prev?.t;
    return [{ ...e, t: implied || same || findTeam(s), dated }];
  }
  if (kind === "draft") {
    const { pos, round } = draft,
      t = findTeam(s, true) || prev?.to || prev?.t || findTeam(s);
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
      /coach|coordinator|\bhc\b/.test(s)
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
  // Take out the verb first, or "falls off" can look like a misspelled name.
  const verb = templates.find(([k]) => k === kind)?.[1];
  const person = verb ? subject.replace(verb, " ") : subject;
  let options = matches(d, "player", person);
  if (!options.length) options = byFirstName(d, person);
  if (e.stat)
    options = options.filter((x) =>
      records[e.stat].slice(2).includes(x.position),
    );
  const previousPlayer = lastPerson(previous);
  const named = options.some((x) =>
    (" " + s + " ").includes(" " + normalize(x.name) + " "),
  );
  const rookie = named ? null : rookieIn(d, subject, previous);
  let p;
  if (rookie) {
    p = rookie;
    e.ref = rookie.ref;
    e.name = rookie.name;
  } else if (
    (/\b(him|he|that rookie)\b/.test(subject) && previousPlayer) ||
    (previousPlayer && onlyFiller(person)) ||
    (!options.length &&
      previousPlayer &&
      (onlyFiller(person) ||
        /^(?:wins|makes|becomes|retires|starts|signs|gets|plays|breaks)\b/.test(
          s,
        )))
  ) {
    p = d.players[previousPlayer.id] || {
      id: previousPlayer.id,
      t: previousPlayer.t,
    };
    if (previousPlayer.ref) e.ref = previousPlayer.ref;
    if (previousPlayer.name) e.name = previousPlayer.name;
  } else {
    const team = findTeam(subject, true);
    if (team && options.some((x) => x.team === team))
      options = options.filter((x) => x.team === team);
    if (!options.length) {
      college(d, subject);
      fail(unknown(leftover(d, subject) || raw));
    }
    const selected = pickPlayer(options);
    p = d.players[selected.value];
  }
  if (
    newcomer &&
    !/\boffensive\b/.test(s) &&
    ["DL", "LB", "DB"].includes(p.pos)
  )
    e.prize = "Defensive Rookie of the Year";
  const claimed = clubsIn(d, raw).list;
  if (kind === "cut" && claimed.length && !claimed.includes(p.t))
    fail(
      p.name +
        (p.t
          ? " is on the " +
            clubName(p.t) +
            ", so they’d be the ones to cut him."
          : " isn’t on a team right now."),
    );
  e.id = p.id;
  e.t =
    [...(d.locks || []), ...previous].findLast(
      (x) =>
        ["trade", "sign"].includes(x.kind) && x.id === e.id && x.year <= e.year,
    )?.to || p.t;
  const duration = s.match(/\bfor (\w+) (?:seasons?|years?)\b/);
  if (["starter", "stay", "elite"].includes(kind))
    e.duration = duration ? num(duration[1]) : 1;
  if (kind === "starter") {
    const club = clubsIn(d, raw).list[0];
    // Starting for another club means getting there first.
    if (club && club !== e.t && d.players[p.id]) {
      const how = p.t && p.deal?.end > yearOf(d) ? "trade" : "sign";
      const go = moved(d, "", "", null, { kind: how, p, to: club, picks: [] });
      const at =
        go.now || go.week ? go : { year: go.year, week: 1, now: false };
      const { year, week, now } = dated ? e : at;
      return [go, { ...e, t: club, year, week, now }];
    }
    e.t = club || e.t;
  }
  if (kind === "stay") {
    const age = s.match(/until (?:hes |age |he is )?(\d+)/);
    if (age) e.duration = +age[1] - p.age + 1;
    if (!duration && !age) fail("Specify an age or number of seasons.");
  }
  if (kind === "retire" && /\b(?:after|following|end of)\b/.test(s)) {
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
      Object.assign(e, terms(d, raw, s, p, e.year));
    }
  }
  if (["award", "pro", "ap", "record"].includes(kind)) e.dated = dated;
  if (choice) e.choice = choice;
  return [e];
}
// A date from the sentence, or the moment a move like this really happens.
function moveDate(d, s, prev, move) {
  const at = when(d, s, prev);
  if (
    /\b(?:free agency|(?:after|following) (?:this|the) season|when his (?:contract|deal))\b/.test(
      s,
    ) &&
    at.now &&
    !d.off
  )
    return { year: d.year + 1, week: 0, now: false };
  if (!at.now || d.off || dateOf(s) || /\b(?:now|today|immediately)\b/.test(s))
    return at;
  const { kind, p, to } = move;
  const owned = p.t && p.t !== to;
  if (!owned || (kind === "trade" && d.current < 10)) return at;
  return {
    year: d.year + 1,
    week: 0,
    now: false,
    auto: true,
    note:
      kind === "trade"
        ? "The trade deadline has passed, so this happens in the offseason. Add “right now” to do it today."
        : "He’s with the " +
          clubName(p.t) +
          " through the season, so this happens in free agency. Add “right now” to do it today.",
  };
}
function moved(d, raw, s, prev, move, choice, spent) {
  const { kind, p, to } = move;
  const e = { kind, ...moveDate(d, s, prev, move), id: p.id, t: p.t, to };
  if (choice) e.choice = choice;
  if (kind === "sign") return Object.assign(e, terms(d, raw, s, p, e.year));
  const first = Math.max(e.year + Number(e.week > 0), d.year + 1);
  e.force = true;
  e.picks = [];
  if (move.other) e.other = move.other;
  for (const asset of move.picks) {
    let year = asset.year || first;
    const gone = () =>
      !asset.year &&
      year < first + 3 &&
      (d.picks[[year, asset.round, to].join("-")] || to) !== to;
    for (let i = 0; i < asset.count; i++) {
      while (gone()) year++;
      while (e.picks.includes([year, asset.round, to].join("-"))) year++;
      e.picks.push([year++, asset.round, to].join("-"));
    }
  }
  if (move.note) e.note = [e.note, move.note].filter(Boolean).join(" ");
  if (!e.picks.length && !e.other) {
    e.picks = fairPicks(d, p, to, first, spent);
    e.note = [e.note, "You didn’t name a price, so I used a fair one."]
      .filter(Boolean)
      .join(" ");
  }
  return e;
}
// Contract terms from the sentence. Anything left out gets a realistic value.
function terms(d, raw, s, p, year) {
  const usual = offer(d, p, year);
  const span =
    s.match(/\bfor (\w+) (?:more )?(?:seasons?|years?)\b/) ||
    s.match(/\b(\w+) years? (?:\S+ ){0,5}?(?:deal|contract|extension)\b/) ||
    s.match(/\b(\d+) years?\b/);
  const named = span && num(span[1]) >= 1 && num(span[1]) <= 10;
  const amounts = [
    ...raw.matchAll(
      /(?:\$\s*(\d+(?:\.\d+)?)\s*(m(?:il(?:lion)?)?\b)?|\b(\d+(?:\.\d+)?)\s*(m(?:il(?:lion)?)?\b))/gi,
    ),
  ].map((m) => {
    const n = +(m[1] || m[3]);
    // "$140" in a sentence about an NFL contract means millions.
    return Math.round(n * (m[2] || m[4] || n < 1000 ? 1e6 : 1));
  });
  const guaranteed = /\bguaranteed\b/.test(s),
    full = /\bfully guaranteed\b/.test(s);
  if (
    (/\$/.test(raw) && !amounts.length) ||
    amounts.length > 2 ||
    (amounts.length === 2 && (!guaranteed || full)) ||
    (guaranteed && (!amounts.length || (!full && amounts.length !== 2)))
  )
    fail("Give the total contract value followed by the guaranteed amount.");
  const length = named ? num(span[1]) : amounts.length ? 1 : usual.length;
  const pay = amounts.length
    ? Math.round(
        amounts[0] /
          (/per (?:year|season)|annually|a (?:year|season)$/.test(s)
            ? 1
            : length),
      )
    : usual.pay;
  const guarantee = full
    ? pay * length
    : amounts[1] ||
      (amounts.length ? 0 : Math.round(pay * length * usual.guarantee));
  if (guarantee > pay * length)
    fail("The guarantee exceeds the contract value.");
  return { length, pay, guarantee };
}
// The sim can lock a record but not a bracket spot, so use one that fits.
function placeInStandings(s) {
  if (/\b(?:good|great|better|dominant|contenders?|amazing)$/.test(s))
    return { n: 12, note: "I read that as a 12–5 season." };
  if (/\b(?:bad|terrible|awful|worse|sucks?|tanks?|horrible)$/.test(s))
    return { n: 4, note: "I read that as a 4–13 season." };
  if (/\bmiss(?:es)?\b.*\b(?:playoffs?|postseason)\b/.test(s))
    return {
      n: 5,
      note: "I can lock a record but not a playoff spot. 5–12 keeps them out.",
    };
  if (/\b(?:playoffs?|postseason)\b/.test(s))
    return {
      n: 12,
      note: "I can lock a record but not a playoff spot. 12–5 nearly always gets in.",
    };
  if (/\b(?:division|afc|nfc) (?:\w+ )?(?:title|crown)?|\bdivision\b/.test(s))
    return /\bwins?|winning|takes?\b/.test(s) && !/\bconference\b/.test(s)
      ? {
          n: 13,
          note: "I can lock a record but not a division title. 13–4 nearly always wins one.",
        }
      : null;
  return null;
}
const college = (d, text) => {
  const x = findProspect(d, text, false);
  if (x)
    fail(
      x.name +
        " is still in college. Say who drafts him first, like “The Raiders draft " +
        x.name +
        "”.",
    );
};
const dateOf = (s) =>
  /\b(?:20\d\d|(?:this|next) (?:year|season|week)|(?:in|by|of) year \d{1,2}|week \d+|offseason)\b|^year \d{1,2}\b/.test(
    s,
  );
const unknown = (name) =>
  "I couldn’t find anyone called “" +
  name.trim() +
  "”. Check the spelling. They may not be on a roster right now.";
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
    // "gets old and falls off" is one thing said twice.
    if (
      ["decline", "elite", "retire", "cut"].includes(e.kind) &&
      out.some((x) => x.kind === e.kind && x.id === e.id && x.year === e.year)
    )
      continue;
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
const outcomes = ["stats", "wins", "award", "pro", "ap", "champ", "record"];
// An undated outcome for someone who changes clubs belongs to the new club.
function follow(list, e) {
  const rookie = list.some((x) => x.prospect && x.prospect === e.id);
  if ((!outcomes.includes(e.kind) && !rookie) || e.dated) return e;
  if (["sign", "trade", "retire"].includes(e.kind)) return e;
  const move = list.findLast(
    (x) =>
      ["sign", "trade", "draft"].includes(x.kind) &&
      (e.id ? (x.id || x.prospect) === e.id : x.auto && (x.to || x.t) === e.t),
  );
  if (!move || move.now || (move.year < e.year && !e.now)) return e;
  return {
    ...e,
    year: move.year + Number(move.week > 1),
    week: 1,
    now: false,
    ...(e.id ? { t: move.to || move.t } : {}),
  };
}
// "The Raiders draft Becker, sign Nacua and hire Flores" names the club once.
// Repeat it for each later action that has no subject of its own.
function carry(d, parts) {
  const act =
    /^(?:finally |also |even )?(?:sign|signs|draft|drafts|trade|trades|hire|hires|fire|fires|cut|cuts|release|releases|add|adds|acquire|acquires|land|lands|get|gets|bring|brings|take|takes|pick|picks|select|selects|extend|extends|win|wins|beat|beats|make|makes|go|goes|finish|finishes|bench|benches)\b/i;
  let club = "";
  return parts.map((part) => {
    const first =
      part.match(/^(?:the )?((?:[\p{L}\d.’'-]+ ?){1,3})/iu)?.[1] || "";
    if (act.test(part)) {
      // A place name later in the clause is not the subject.
      return club &&
        !/^(?:win|wins|make|makes|go|goes|finish|finishes|gets?)\b/i.test(part)
        ? "The " + club + " " + part
        : part;
    }
    const words = first.trim().split(/\s+/);
    club = "";
    for (let n = 1; n <= words.length; n++) {
      const bit = words.slice(0, n).join(" ").replace(/:$/, "");
      const { list, rest } = clubsIn(d, bit);
      if (list.length === 1 && !rest) club = T[list[0]].name;
    }
    return part;
  });
}
function build(d, text, answers, problem) {
  const list = [];
  let parts;
  try {
    parts = spread(d, clauses(text));
  } catch (err) {
    problem(err, text);
    return [];
  }
  parts = carry(d, parts);
  let lost = null;
  for (let [i, part] of parts.entries()) {
    // "he signs with…" still means the person from a part that failed.
    if (setup(part) && i < parts.length - 1) {
      lost = personIn(d, part) || lost;
      continue;
    }
    if (
      lost &&
      !personIn(d, part) &&
      (/\b(?:he|she|him)\b/i.test(part) || !/^(?:the|they)\b/i.test(part))
    )
      part = /\b(?:he|she|him|her)\b/i.test(part)
        ? part.replace(/\b(?:he|she|him|her)\b/i, lost.name)
        : lost.name + " " + part;
    try {
      const resolved = resolve(d, part, i, answers, list);
      for (const e of resolved)
        list.push({ ...follow(list, e), sentence: part });
      lost = null;
    } catch (err) {
      lost = personIn(d, part);
      problem(err, part);
    }
  }
  // Notes for the screen stay out of the saved command.
  return settle(d, list, /\bthen\b/i.test(text)).map(
    ({ dated, choice, moved, note, auto, ...e }) => {
      Object.defineProperty(e, "hint", { value: { choice, moved, note } });
      return e;
    },
  );
}
export function parseCommands(d, text, answers = {}) {
  return build(d, text, answers, (err) => {
    throw err;
  });
}
// Keeps every part that makes sense and says which parts did not.
export function understand(d, text, answers = {}) {
  const misses = [];
  let ask = null,
    list = [];
  try {
    list = build(d, text, answers, (err, part) => {
      if (err instanceof Clarify) ask ??= err;
      else misses.push({ text: part, message: err.message });
    });
  } catch (err) {
    misses.push({ text, message: err.message });
  }
  return { list, misses, ask };
}
export function readCommand(d, text) {
  const a = parseCommands(d, text);
  if (a.length !== 1) fail("This sentence contains more than one event.");
  return a[0];
}
