import { ABBRS } from "./standings.mjs";
const team = (t) => ABBRS.includes(t);
const valid = (n) => Number.isInteger(n) && n >= 0 && n <= 100 && n !== 1;
export function forecast(encoded, schedule, next, d, local27) {
  const picks = [],
    params = new URLSearchParams(encoded),
    ignored = [];
  function add(year, g, result, scores, week) {
    if (!team(g?.home) || !team(g?.away) || g.home === g.away) return;
    const { away, home } = g;
    const [as, hs] = scores || [];
    if (year === 2026 && !week) {
      const live = d.games.find((x) => x.away === away && x.home === home);
      if (!live || live.hs != null) {
        ignored.push(away + " at " + home);
        return;
      }
    }
    const win =
      result === "a"
        ? away
        : result === "h"
          ? home
          : result === "t"
            ? "Tie"
            : null;
    if (!win) return;
    const pick = { year, away, home, win, week: week || 0 };
    if (
      valid(as) &&
      valid(hs) &&
      (as === hs ? "Tie" : as > hs ? away : home) === win
    )
      Object.assign(pick, { as, hs });
    picks.push(pick);
  }
  function postseason(year, k, w, a) {
    const week = "wdcs".indexOf(k) + 19;
    if (week >= 19) add(year, { away: a, home: w }, "h", null, week);
  }
  function decode(y, key, games) {
    const sc = {};
    for (const s of (params.get(key === "p" ? "sc" : "qc") || "").split(",")) {
      const m = s.match(/^(\d+)\.(\d+)\.(\d+)$/);
      if (m) sc[m[1]] = [+m[2], +m[3]];
    }
    let i = 0;
    for (const [, r, n] of (params.get(key) || "").matchAll(/([.hat])(\d*)/g)) {
      const end = i + Number(n || 1);
      if (end > 272) throw Error("Invalid Predictor schedule.");
      while (i < end) {
        if (r !== ".") add(y, games[i], r, sc[i]);
        i++;
      }
    }
    for (const p of (params.get(key + "o") || "").split(",")) {
      const m = p.match(/^([wdcs])([A-Z]+)\.([A-Z]+)$/);
      if (m) postseason(y, ...m.slice(1));
    }
  }
  decode(
    2026,
    "p",
    schedule.games.filter((g) => g.type === "REG"),
  );
  if (params.has("q")) {
    const slots = {};
    const divs = (params.get("qs") || "").split("|");
    ["AE", "AN", "AS", "AW", "NE", "NN", "NS", "NW"].forEach((k, i) =>
      divs[i]?.split(".").forEach((t, j) => (slots[k + (j + 1)] = t)),
    );
    decode(
      2027,
      "q",
      next.games.map((g) => {
        let home = slots[g.a],
          away = slots[g.b];
        if (
          (g.k === "div" && g.leg) ||
          (["conf", "inter"].includes(g.k) &&
            next.venue[[home, away].sort().join("-")] === away)
        )
          [home, away] = [away, home];
        return { home, away };
      }),
    );
  } else if (local27) {
    for (const [i, r] of Object.entries(local27.picks || {})) {
      const [away, home] = (local27.sig?.[i] || "").split("@");
      add(2027, { home, away }, r, local27.scores?.[i]);
    }
    for (const [k, w] of Object.entries(local27.ppicks || {})) {
      const [round, pair] = k.split("|");
      if (pair)
        postseason(
          2027,
          round,
          w,
          pair.split("-").find((a) => a !== w),
        );
    }
  }
  return { picks, ignored };
}
export function prediction(d, g) {
  return d.forecast?.find(
    (p) =>
      p.year === d.year &&
      (p.week
        ? p.week === g.week &&
          [g.home, g.away].includes(p.home) &&
          [g.home, g.away].includes(p.away)
        : g.week <= 18 && p.home === g.home && p.away === g.away),
  );
}
export function toPredictor(d) {
  return {
    year: d.year,
    games: d.games.map(({ week, home, away, as, hs }) => ({
      week,
      home,
      away,
      as,
      hs,
    })),
  };
}
const top = ["HC", "OC", "DC", "STC"];
export function hires(staff, roles) {
  const list = [];
  for (const [role, x] of [
    ...top.map((r) => [r, staff[r]]),
    ...(staff.slots || []).map((x) => [x.role, x]),
  ]) {
    if (!x) continue;
    const name = x.c?.n || x.id?.split(":").at(-1);
    if (!name || !role) throw Error("Choose a staff with named coaches.");
    const title = [role, x.also]
      .filter(Boolean)
      .map((r) => roles.find((a) => a.k === r)?.n || r)
      .join(" / ");
    list.push([name, title, role]);
  }
  return list;
}
export function install(d, { t, rows }, replace, note) {
  if (
    !team(t) ||
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 300 ||
    rows.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== 3 ||
        row.some((v) => typeof v !== "string" || !v.trim() || v.length > 150),
    )
  )
    throw Error("Invalid staff.");
  const names = new Set(rows.map((r) => r[0]));
  if (names.size !== rows.length)
    throw Error("A coach can only hold one staff slot.");
  const assistants = rows.filter((row) => !top.includes(row[2]));
  // Replace the assistant group only for a board with assistant hires.
  // Open coordinator slots retain the existing coach unless reassigned.
  if (assistants.length) {
    for (const [name, , role] of d.staff[t])
      if (!top.includes(role))
        d.bank.push([name, t + " through " + d.year, role]);
    d.staff[t] = d.staff[t].filter((r) => top.includes(r[2]));
  }
  for (const [coach, title, role] of rows) {
    if (top.includes(role)) {
      replace(d, { kind: "coach", t, coach, role });
      d.staff[t].find((row) => row[2] === role)[1] = title;
    } else {
      for (const club of ABBRS) {
        const old = d.staff[club].find((row) => row[0] === coach);
        if (!old) continue;
        if (top.includes(old[2]))
          replace(d, { kind: "fire", t: club, role: old[2], coach });
        else {
          d.bank.push([coach, club + " through " + d.year, old[2]]);
          d.staff[club] = d.staff[club].filter((x) => x !== old);
        }
      }
      d.staff[t].push([coach, title, role]);
    }
    note(
      d,
      "Coaching",
      t,
      coach + " hired as " + title + " from your Staff Builder board.",
    );
  }
}
