// Patterns are ordered from specific to general. Add phrasing here without
// changing how simulation events are applied.
import { awards } from "./control.mjs";
export const titles = [
  [9, /\b(?:assistant coach of the year|acoy)\b/],
  [8, /\b(?:coach of the year|coty)\b/],
  [7, /\b(?:super bowl mvp|sbmvp|sb mvp)\b/],
  [6, /\b(?:walter payton|man of the year|wpmoy)\b/],
  [5, /\b(?:comeback player of the year|cpoy)\b/],
  [4, /\b(?:defensive rookie of the year|droy)\b/],
  [3, /\b(?:offensive rookie of the year|oroy)\b/],
  [2, /\b(?:defensive player of the year|dpoy)\b/],
  [1, /\b(?:offensive player of the year|opoy)\b/],
  [0, /\b(?:mvp|most valuable player)\b/],
].map(([i, re]) => [awards[i], re]);
export const injuries = [
  ["ACL tear", 42, /\bacl\b/],
  ["Achilles tear", 44, /\bachilles\b/],
  ["Hamstring", 3, /\bhamstring\b/],
  ["Concussion", 2, /\bconcussion\b/],
  [
    "Broken leg",
    16,
    /\b(?:(?:breaks?|broken|fractures?) (?:his |a )?(?:leg|foot|ankle|fibula))\b/,
  ],
  [
    "Broken hand",
    5,
    /\b(?:(?:breaks?|broken|fractures?) (?:his |a )?(?:hand|thumb|wrist|finger|arm|collarbone|ribs?))\b/,
  ],
  ["High ankle sprain", 5, /\b(?:ankle|high ankle sprain)\b/],
  ["Knee", 4, /\b(?:knee injury|(?:hurts?|injures?) his knee)\b/],
  ["Shoulder", 4, /\b(?:shoulder injury|(?:hurts?|injures?) his shoulder)\b/],
  ["Back", 4, /\bback injury\b/],
];
export const templates = [
  [
    "sign",
    /\b(?:signs?|signed|signing|joins?|joining|re signs?|resign(?:s|ed)?)\b/,
  ],
  ["trade", /\b(?:trades?|traded|dealt|send|sends|sent|deal)\b/],
  [
    "return",
    /\b(?:unretires?|(?:comes?|coming) (?:back )?(?:out of|from) retirement|returns? from retirement)\b/,
  ],
  [
    "stay",
    /\b(?:plays? until|keeps? playing|block retirement|stays? active)\b/,
  ],
  [
    "retire",
    /\b(?:retires?|retiring|hangs? (?:up (?:his |the )?cleats|it up|them up)|calls? it (?:quits|a career)|walks? away from (?:football|the game))\b/,
  ],
  ["suspend", /\b(?:suspend(?:ed)?|suspension)\b/],
  ["heal", /\b(?:heal(?:s|ed)?|cleared to play|gets healthy)\b/],
  [
    "cut",
    /\b(?:cut|cuts|release[sd]?|waive[sd]?|gets? rid of|parts? ways with|dumps?)\b/,
  ],
  ["fire", /\b(?:fire[ds]?|firing|dismiss(?:es|ed)?|sacked)\b/],
  [
    "coach",
    /\b(?:hire[ds]?|hiring|named head coach|takes? (?:over )?the \w+(?: \w+)? job|(?:becomes?|named|make|makes|takes? over|appoints?|new|as|is|be) (?:\w+ ){0,4}(?:(?:head )?coach|coordinator|hc|oc|dc))\b/,
  ],
  ["record", /\b(?:record|all time leader)\b/],
  ["ap", /\ball pro\b/],
  ["pro", /\bpro bowl(?:er)?\b/],
  ["champ", /\b(?:super bowl|lombardi|sb|championship|wins? it all)\b/],
  ["starter", /\b(?:starter|starts?|starting|qb1|rb1|wr1)\b/],
  [
    "decline",
    /\b(?:falls? off|busts?|declines?|regresses?|washed|(?:gets?|looks?) old|(?:gets?|plays?) (?:worse|bad|badly|terrible)|struggles?|falls? apart)\b/,
  ],
  [
    "elite",
    /\b(?:elite|breaks? out|breakout|superstar|star|stud|beast|plays? (?:great|amazing)|the best (?:qb|quarterback|receiver|player|rb|running back|wr))\b/,
  ],
  ["rating", /\b(?:ovr|overall|rating)\b/],
];
export const nicknames = {
  MIN: ["vikes", "skol"],
  LV: ["vegas", "oakland"],
  NE: ["pats"],
  TB: ["bucs"],
  SF: ["niners"],
  KC: ["kc chiefs"],
  PHI: ["birds", "philly"],
  LA: ["lar", "la rams"],
  LAC: ["la chargers"],
  JAX: ["jags"],
  WAS: ["wsh", "washington commanders", "commies"],
  NO: ["nola"],
  IND: ["indy"],
  DAL: ["big d"],
  ARI: ["cards"],
  NYG: ["ny giants"],
  NYJ: ["ny jets"],
  GB: ["pack"],
  CIN: ["bengals"],
  BAL: ["ravens"],
};
export const aliases = {
  "justin jefferson": ["jj", "jjettas", "jets jefferson"],
  "jj mccarthy": ["jj"],
  "patrick mahomes": ["mahomes", "pat mahomes"],
  "josh allen": ["josh allen"],
  "joe burrow": ["joe cool", "joe shiesty"],
  "lamar jackson": ["lamar"],
  "christian mccaffrey": ["cmc"],
  "travis kelce": ["kelce"],
  "dak prescott": ["dak"],
  "jaxon smith njigba": ["jsn"],
  "amon ra st brown": ["amon ra", "arsb", "st brown"],
  "cj stroud": ["stroud", "c j stroud"],
  "aj brown": ["a j brown"],
  "ceedee lamb": ["cee dee lamb", "ceedee"],
  "jamarr chase": ["ja marr chase", "jamar chase"],
  "tj watt": ["t j watt"],
};
export const examples = [
  "Puka Nacua signs with the Raiders and the Raiders draft Charlie Becker",
  "Jordan Addison has 1,300 receiving yards, 15 touchdowns and wins Offensive Player of the Year",
  "Saquon Barkley rushes for 2,000 yards next season",
  "The Vikings go 14-3 and win the Super Bowl",
  "Joe Burrow wins MVP in 2028 and JJ McCarthy wins MVP in 2029",
  "Burrow gets traded to the Vikings for 3 firsts this offseason",
  "Justin Jefferson breaks the receiving yards record in 2028",
];
