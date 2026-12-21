import teams from "./tendencies.mjs";
import { random } from "./stats.mjs";

const roles = ["OC", "DC", "STC"];
const profiles = new Map();
for (const [team, staff] of Object.entries(teams))
  for (const role of roles) {
    const [name, score, plays] = staff[role];
    if (name && plays) profiles.set(role + "/" + name, { team, score, plays });
  }

export function gamePlan(d, t) {
  const plan = {};
  for (const role of roles) {
    const name = d.staff?.[t]?.find((c) => c[2] === role)?.[0];
    const key = role + "/" + name;
    const source = profiles.get(key);
    // Keep a coach's estimated style stable across clubs, saves and seasons.
    const score = source?.score ?? (name ? (random(key)() - 0.5) * 1.4 : 0);
    // Week 14 form is already baked into the opening season. Apply changes only.
    const baseline = (d.year ?? 2026) === 2026 ? teams[t][role][1] : 0;
    plan[role] = {
      name,
      source,
      score,
      shift: name ? Math.max(-1, Math.min(1, score - baseline)) : 0,
    };
  }
  return plan;
}
