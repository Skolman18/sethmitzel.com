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
  ["High ankle sprain", 5, /\b(?:ankle|high ankle sprain)\b/],
  ["Hamstring", 3, /\bhamstring\b/],
  ["Concussion", 2, /\bconcussion\b/],
  ["Knee", 4, /\bknee injury\b/],
  ["Shoulder", 4, /\bshoulder injury\b/],
  ["Back", 4, /\bback injury\b/],
];
export const templates = [
  ["sign", /\b(?:signs?|signed|joins?|re signs?)\b/],
  ["trade", /\b(?:trades?|traded|dealt|send|sends|sent|deal)\b/],
  [
    "return",
    /\b(?:unretires?|comes? out of retirement|returns? from retirement)\b/,
  ],
  [
    "stay",
    /\b(?:plays? until|keeps? playing|block retirement|stays? active)\b/,
  ],
  ["retire", /\b(?:retires?|retiring|hangs up (?:his |the )?cleats)\b/],
  ["suspend", /\b(?:suspend(?:ed)?|suspension)\b/],
  ["heal", /\b(?:heal(?:s|ed)?|cleared to play|gets healthy)\b/],
  ["cut", /\b(?:cut|cuts|release[sd]?|waive[sd]?)\b/],
  ["fire", /\b(?:fire[ds]?|dismiss(?:es|ed)?)\b/],
  ["coach", /\b(?:hire[ds]?|hiring|named head coach)\b/],
  ["record", /\b(?:record|all time leader)\b/],
  ["ap", /\ball pro\b/],
  ["pro", /\bpro bowl(?:er)?\b/],
  ["champ", /\b(?:super bowl|lombardi|sb|championship)\b/],
  ["starter", /\b(?:starter|starts?|starting|qb1|rb1|wr1)\b/],
  ["decline", /\b(?:falls? off|busts?|declines?|regresses?)\b/],
  ["elite", /\b(?:elite|breaks? out|breakout|superstar|plays? great)\b/],
  ["rating", /\b(?:ovr|overall|rating)\b/],
];
export const nicknames = {
  MIN: ["vikes", "skol"],
  NE: ["pats"],
  TB: ["bucs"],
  SF: ["niners"],
  KC: ["kc chiefs"],
  PHI: ["birds"],
  WAS: ["wsh", "washington commanders"],
  LA: ["lar", "la rams"],
  LAC: ["la chargers"],
  JAX: ["jags"],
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
};
export const examples = [
  "Jordan Addison has 1,300 receiving yards, 15 touchdowns and wins Offensive Player of the Year",
  "Saquon Barkley rushes for 2,000 yards next season",
  "The Vikings go 14-3 and win the Super Bowl",
  "Joe Burrow wins MVP in 2028 and JJ McCarthy wins MVP in 2029",
  "Burrow gets traded to the Vikings for 3 firsts this offseason",
  "Justin Jefferson breaks the receiving yards record in 2028",
];
