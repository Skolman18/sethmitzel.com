// Everyday wording for season stats and team records. Everything here only
// reads text. commands.mjs turns the result into events.
const small =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const value = Object.fromEntries([
  ...small.map((w, i) => [w, i]),
  ...tens.map((w, i) => [w, 20 + i * 10]),
]);
const word = [...small, ...tens, "hundred", "thousand"].join("|");
const spelled = new RegExp(
  "\\b(?:(?:a|" +
    word +
    ")(?:[ -](?:and )?(?:" +
    word +
    "))*)(?=\\s+(?:or more |plus )?(?:passing|rushing|receiving|total|yards?|yds?|touchdowns?|tds?|sacks?|catches|receptions|interceptions?|ints|picks|tackles|wins|games)\\b)",
  "gi",
);
function toNumber(text) {
  let total = 0,
    part = 0;
  for (const w of text.toLowerCase().split(/[ -]+/)) {
    if (w === "and") continue;
    if (w === "a") part = 1;
    else if (w === "hundred") part = (part || 1) * 100;
    else if (w === "thousand") {
      total += (part || 1) * 1000;
      part = 0;
    } else part += value[w];
  }
  return total + part;
}
export const tidy = (s) =>
  s
    .replace(/\b(jr|sr|st)\./gi, "$1")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:k|thousand)\b/gi, (_, n) =>
      Math.round(n * 1000),
    )
    .replace(/(\d+)\.(\d+)(?=\s*sacks?\b)/gi, (_, a, b) =>
      Math.round(+(a + "." + b)),
    )
    .replace(/(\d)\+/g, "$1 or more")
    .replace(spelled, (m) => (/^a$/i.test(m) ? m : toNumber(m)))
    .replace(
      /\b(go|goes|going|finish(?:es)?|ends?|end up|are|is)\s+(\d{1,2})\s+and\s+(\d{1,2})\b/gi,
      "$1 $2-$3",
    )
    .replace(/&/g, " and ")
    .replace(
      /\b(years?)(?:,| and|, and)\s+(?=\$?\s*\d+(?:\.\d+)?\s*(?:m\b|mil|dollars))/gi,
      "$1 ",
    )
    // "trade up to number 1 and take X" is a draft pick at that spot.
    .replace(
      /\btrad(?:e|es|ing) up(?: (?:to|for))?(?: (?:the )?(?:number |no\.? |#)?(\d{1,3}|first|second|third)(?:st|nd|rd|th)?(?: overall)?(?: pick)?)?,? (?:and|to) (?:take|draft|select|get|grab)s? ([^,;]+?)(?=$|[,;]| and )/gi,
      (_, n, who) => "draft " + who + (n ? " number " + n + " overall" : ""),
    )
    .replace(
      /\b(wins?(?: the)? super bowl(?: (?:this|next) (?:year|season)| in 20\d\d)?),? with ([\p{L}.’' -]+?) (?:as|winning|being|named)(?: the)?(?: super bowl)? mvp\b/giu,
      "$1; $2 wins Super Bowl MVP",
    )
    .replace(
      /^(.*?)([^,;]+?) los(?:e|es|ing)(?: in)? the super bowl to ([^,;]+)/i,
      "$1$3 win the Super Bowl over $2",
    )
    .replace(/(^|\s)\d{1,2}[.)]\s+(?=\p{Lu})/gu, "$1; ")
    .replace(
      /\b(ha(?:s|ve|ving)) (?:a|the best) (?:career|monster|huge|big|great) (?:year|season)\s*(?:,|with|and)\s*/gi,
      "$1 ",
    )
    .replace(
      /\b(?:wants? out|is unhappy|is frustrated)(?: (?:of|in|with) (?:the )?\S+)?\s*(?:,|and|so)+\s*/gi,
      "",
    )
    .replace(/\blos(?:es?|ing) (?:every|all)(?: \w+)? games?\b/gi, "go winless")
    .replace(
      /\bwin(?:s|ning)? (?:every(?: single)?|all)(?: \w+)? games?\b/gi,
      "go undefeated",
    )
    // "demands a trade and goes to" is one move, and so is a price after a comma.
    .replace(
      /\b(?:demands?|requests?|asks? for|wants) (?:a |to be )?trade[d]?(?: and|,)? (?:then )?(?:goes|gets sent|is sent|heads|ends up|lands)(?: (?:to|with|in|on))?\b/gi,
      "gets traded to",
    )
    .replace(
      /,\s*(?=(?:\$\s*[\d.]+|[\d.]+\s*m(?:il(?:lion)?)?\b)(?!.*guaranteed.*guaranteed))/gi,
      " ",
    )
    .replace(/\bas well as\b/gi, "and");

// Words that carry no name. Whatever is left over should be a player or team.
export const filler =
  /\b(?:a|an|as|the|only|oh|ok|okay|hey|um|uh|so|like|say|just|please|well|now|then|also|plus|and|with|to|in|on|of|for|at|by|his|her|their|its|he|she|him|they|them|this|that|next|last|season|seasons|year|years|yearly|week|every|each|straight|consecutive|total|totals|i|id|we|you|want|wants|wanna|would|will|should|can|could|let|lets|make|makes|making|have|has|having|had|get|gets|getting|got|be|is|are|being|becomes?|go|goes|going|up|out|win|wins|winning|won|earn|earns|take|takes|home|named|receives?|award|awards|trophy|mvp|opoy|dpoy|oroy|droy|cpoy|most|valuable|player|offensive|defensive|rookie|comeback|pro|bowl|bowler|bowls|all|first|second|team|super|sb|ring|title|championship|lombardi|career|nfl|league|leads?|leading|when|while|where|he|end|ends|finish|finishes|finishing|record|records|recording|put|puts|post|posts|hit|hits|reach|reaches|over|around|about|exactly|least|more|than|big|huge|great|too|happen|happens|qb|rb|wr|te|quarterback|receiver|running|back|really|actually|basically|maybe|probably|again|offseason|misses|miss|games?|weeks|injured|injury|hurt)\b/g;
// Clauses such as “oh,” or “let’s say,” add nothing on their own.
export const chatter = (s) =>
  /^(?:oh|ok|okay|hey|um|uh|so|like|say|just|please|well|now|also|plus|yeah|lets|i|want|you know|can you|make it|to|have|and|\s)*$/.test(
    s.toLowerCase().replace(/[^a-z ]/g, ""),
  );
export const onlyFiller = (s) =>
  !s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(filler, " ")
    .replace(/\d+/g, " ")
    .trim();
export const statWords =
  /\b(?:throw|throws|throwing|threw|pass|passes|passing|rush|rushes|rushing|run|runs|running|ran|catch|catches|catching|caught|receive|receives|receiving|score|scores|scoring|tally|tallies|racks?|yards?|yds?|touchdowns?|tds?|sacks?|interceptions?|ints?|tackles?|average|averages|averaging|per|game|air|ground|through|have|has|having|lead|leads|get|gets|finish|finishes|end|ends|record|records|do|does|need|needs)\b/g;

const lead = {
  pass: "p",
  throw: "p",
  rush: "r",
  run: "r",
  ran: "r",
  catch: "c",
  caught: "c",
  receiv: "c",
  rec: "c",
  air: "p",
  ground: "r",
  threw: "p",
};
const typeOf = (s = "") => {
  const m = s.match(
    /\b(pass|throw|threw|rush|run|ran|catch|caught|receiv|rec\b|air|ground)/g,
  );
  return m ? lead[m.at(-1).trim()] : null;
};
const pattern =
  /\b(?:(at least|over|more than|minimum|minimum of) )?(\d{1,5}) (?:(or more|plus) )?((?:(?:passing|pass|thrown|rushing|rush|receiving|rec|total|season) )*)(yards?|yds?|yarder|touchdowns?|tds?|tuddies|receptions?|catches|grabs|balls|passes|sacks?|interceptions?|ints?|picks|tackles?)(?: (or more|plus))?(?: (receiving|rushing|passing|through the air|on the ground|passes|catches|runs|thrown))?\b/g;
const bare =
  /\b((?:throw|pass|rush|run|catch|receive)(?:s|es|ing)?|threw|ran|caught)(?: for)?(?: (at least|over|more than))? (\d{1,5})(?: (or more))?(?: (passing|rushing|receiving))?\b/g;
const typed =
  /\b(?:(at least|over|more than) )?(\d{3,5}) (?:(or more) )?(passing|rushing|receiving)\b/g;

export function findStats(s) {
  if (
    /\b(?:trade[ds]?|traded|drafts?|drafted)\b/.test(s) ||
    /\bbreaks?\b.*\brecord\b/.test(s)
  )
    return null;
  const goals = [];
  let rest = s;
  const verb = (at) =>
    typeOf(s.slice(0, at).replace(/\d+ (?:\w+ )?(?:passes|catches)\b/g, ""));
  const add = (type, what, n, min, total) =>
    goals.push({
      total,
      what,
      n,
      min: !!min,
      k:
        what === "yd"
          ? { p: "pass", r: "ry", c: "yards" }[type]
          : what === "td"
            ? { p: "ptd", r: "rtd", c: "td" }[type]
            : { rec: "rec", sack: "sack", tkl: "tkl" }[what],
    });
  rest = rest.replace(pattern, (m, min, n, more, pre, noun, plus, post, at) => {
    let what = /^y/.test(noun)
      ? "yd"
      : /^t(?:o|d|u)/.test(noun)
        ? "td"
        : /^sack/.test(noun)
          ? "sack"
          : /^tack/.test(noun)
            ? "tkl"
            : /^(?:int|pick)/.test(noun)
              ? "int"
              : "rec";
    // Touchdown catches, passes and runs name the type after the noun.
    const after = /air|passes|thrown/.test(post || "")
      ? "p"
      : /ground|runs/.test(post || "")
        ? "r"
        : /catches/.test(post || "")
          ? "c"
          : typeOf(post);
    if (noun === "passes" && verb(at) !== "c") what = "";
    if (what)
      add(
        /total/.test(pre) ? null : typeOf(pre) || after || verb(at),
        what,
        +n,
        min || more || plus,
        /total/.test(pre),
      );
    return " ";
  });
  rest = rest.replace(typed, (m, min, n, more, type) => {
    if (/^20\d\d$/.test(n) && !goals.length) return m;
    add(typeOf(type), "yd", +n, min || more);
    return " ";
  });
  rest = rest.replace(bare, (m, v, min, n, more, type) => {
    if (/ in \d/.test(m)) return m;
    const t = typeOf(type) || typeOf(v);
    add(
      t,
      t === "c" && +n >= 40 && +n < 200 ? "rec" : +n >= 100 ? "yd" : "td",
      +n,
      min || more,
    );
    if (goals.at(-1).what === "rec") goals.at(-1).k = "rec";
    return " ";
  });
  const known = goals.filter((g) => g.what);
  if (!known.length) return null;
  if (/\bcareer\b/.test(s))
    throw Error("I can set season totals, but not career totals yet.");
  if (/\b(?:scrimmage|all purpose)\b/.test(s))
    throw Error("Split that into rushing and receiving yards.");
  if (/\b(?:per|a|each|every) game\b/.test(s)) {
    if (!/\b(?:averag\w+|per|each|every)\b/.test(s)) throw Error(oneGame);
    for (const g of known) g.n = Math.round(g.n * 17);
    rest = rest.replace(/\b(?:per|a|each|every) game\b/g, " ");
  } else if (
    /\b(?:against|vs|versus|week \d+|in (?:one|a|a single|the) game|single game)\b/.test(
      s,
    )
  )
    throw Error(oneGame);
  return { goals: known, rest: rest.replace(/\s+/g, " ").trim() };
}
const oneGame =
  "I can set season totals here. For one game, open it under Scores once it’s played and choose Edit score & box score.";
export function findWins(raw, s) {
  if (/\b(?:beats?|defeats?|tops?|over)\b/.test(s)) return null;
  const pair = raw.match(/\b(\d{1,2})\s*[-–]\s*(\d{1,2})\b/);
  let n = null,
    rest = s;
  if (pair) {
    if (+pair[1] + +pair[2] !== 17)
      throw Error("A regular season is 17 games, such as 12-5.");
    n = +pair[1];
    rest = s.replace(+pair[1] + " " + +pair[2], " ");
  } else if (/\b(?:undefeated|perfect season)\b/.test(s)) n = 17;
  else if (/\bwinless\b/.test(s)) n = 0;
  else {
    const m =
      s.match(/\bwins? (\d{1,2})(?: (?:regular season )?games)?(?= |$)/) ||
      s.match(/\b(\d{1,2}) (?:wins|games)\b/);
    if (m && /\bwins?\b/.test(m[0]) && +m[1] <= 17) {
      n = +m[1];
      rest = s.replace(m[0], " ");
    }
  }
  return n == null
    ? null
    : {
        n,
        rest: rest
          .replace(
            /\b(?:undefeated|perfect season|winless|games?|wins?|record|regular)\b/g,
            " ",
          )
          .replace(/\s+/g, " ")
          .trim(),
      };
}
// Point to something close when a request is outside what the sim can force.
export function excuse(s) {
  if (/\bplayoffs?\b/.test(s))
    return "I can’t lock a playoff spot by itself. Try a record, such as “The Vikings go 13-4”, or “win the Super Bowl”.";
  if (/\b(?:division|conference|seed)\b/.test(s))
    return "I can’t lock a division or seed by itself. Try a record, such as “The Vikings go 13-4”.";
  if (/\bleads? the (?:league|nfl)\b/.test(s))
    return "Give me a number to aim for, such as “1,900 receiving yards”.";
  return "";
}
