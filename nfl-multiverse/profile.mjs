// Player profile: season line, recent games, career tables and game logs.
import { count } from "./format.mjs";
import { T } from "./standings.mjs";

const per = (a, b, digits = 1) => (b ? (a / b).toFixed(digits) : null);
const v = (l, k) => l[k] || 0;
// NFL passer rating.
export function rating(l) {
  const att = v(l, "att");
  if (!att) return null;
  const cap = (n) => Math.max(0, Math.min(2.375, n));
  const a = cap((v(l, "cmp") / att - 0.3) * 5),
    b = cap((v(l, "pass") / att - 3) * 0.25),
    c = cap((v(l, "ptd") / att) * 20),
    d = cap(2.375 - (v(l, "int") / att) * 25);
  return (((a + b + c + d) / 6) * 100).toFixed(1);
}
// A string is a counted statistic. A function is a rate, the same per game.
const books = {
  Passing: {
    cols: {
      CMP: "cmp",
      ATT: "att",
      "CMP%": (l) => per(100 * v(l, "cmp"), l.att),
      YDS: "pass",
      AVG: (l) => per(v(l, "pass"), l.att),
      TD: "ptd",
      INT: "int",
      SCK: "taken",
      RTG: rating,
    },
  },
  Rushing: {
    cols: {
      CAR: "rush",
      YDS: "ry",
      AVG: (l) => per(v(l, "ry"), l.rush),
      TD: "rtd",
    },
  },
  Receiving: {
    cols: {
      REC: "rec",
      TGT: "tgt",
      YDS: "yards",
      AVG: (l) => per(v(l, "yards"), l.rec),
      TD: "td",
    },
  },
  Defense: {
    cols: {
      TOT: "tkl",
      SOLO: "solo",
      AST: "ast",
      SACK: "sack",
      TFL: "tfl",
      HITS: "hit",
      INT: "pick",
      PD: "pd",
      FF: "ff",
      FR: "fr",
      TD: "dtd",
    },
  },
  Kicking: {
    cols: {
      FGM: "fg",
      FGA: "fga",
      "FG%": (l) => per(100 * v(l, "fg"), l.fga),
      XPM: "xp",
      XPA: "xpa",
      PTS: (l, g) => {
        const n = 3 * v(l, "fg") + v(l, "xp");
        return g ? per(n, g) : count(n);
      },
    },
  },
  Punting: {
    cols: {
      PUNTS: "punt",
      YDS: "puntY",
      AVG: (l) => per(v(l, "puntY"), l.punt),
      IN20: "inside",
    },
  },
  Returns: {
    cols: {
      KR: "kr",
      "KR YDS": "ky",
      "KR AVG": (l) => per(v(l, "ky"), l.kr),
      PR: "pr",
      "PR YDS": "py",
      "PR AVG": (l) => per(v(l, "py"), l.pr),
      TD: "sttd",
    },
  },
  "Fumbles & penalties": {
    cols: { "FUM LOST": "fum", PEN: "pen", "PEN YDS": "penalty" },
  },
  "Two-point conversions": { cols: { "2PT": "two" } },
};
const full = {
  CMP: "Completions",
  ATT: "Pass attempts",
  "CMP%": "Completion percentage",
  YDS: "Yards",
  AVG: "Yards per play",
  TD: "Touchdowns",
  INT: "Interceptions",
  SCK: "Times sacked",
  RTG: "Passer rating",
  CAR: "Carries",
  REC: "Receptions",
  TGT: "Targets",
  TOT: "Total tackles",
  SOLO: "Solo tackles",
  AST: "Assisted tackles",
  SACK: "Sacks",
  TFL: "Tackles for loss",
  HITS: "Quarterback hits",
  PD: "Passes defended",
  FF: "Forced fumbles",
  FR: "Fumble recoveries",
  FGM: "Field goals made",
  FGA: "Field goals attempted",
  "FG%": "Field goal percentage",
  XPM: "Extra points made",
  XPA: "Extra points attempted",
  PTS: "Points",
  IN20: "Punts inside the 20",
  GP: "Games played",
};
const games = '<abbr title="Games played">GP</abbr>';
const offense = ["OL", "T", "G", "C", "OT"];
export function specialty(role) {
  if (role === "QB") return ["Passing", "Rushing"];
  if (["RB", "FB"].includes(role)) return ["Rushing", "Receiving"];
  if (["WR", "TE"].includes(role)) return ["Receiving", "Rushing"];
  if (role === "K") return ["Kicking"];
  if (role === "P") return ["Punting"];
  if (role === "LS" || offense.includes(role)) return ["Fumbles & penalties"];
  return ["Defense"];
}
const recorded = (name, l) =>
  Object.values(books[name].cols).some((k) => typeof k === "string" && l[k]);
const headings = (names) =>
  names.flatMap((name) =>
    Object.keys(books[name].cols).map(
      (k) => `<abbr title="${full[k] || k}">${k}</abbr>`,
    ),
  );
function cells(name, l, games) {
  return Object.values(books[name].cols).map((k) =>
    typeof k === "function"
      ? k(l, games)
      : games
        ? (v(l, k) / games).toFixed(1)
        : count(v(l, k)),
  );
}
const add = (rows) => {
  const line = {};
  for (const r of rows)
    for (const [k, n] of Object.entries(r.line))
      if (typeof n === "number") line[k] = (line[k] || 0) + n;
  return line;
};
const gp = (rows) => rows.reduce((n, r) => n + (r.gp || 0), 0);

// Career tables. Seasons run oldest to newest above the career line.
export function careerTables(p, rows, post, { table, mode, label, only }) {
  const selected = rows
    .filter((r) => r.post === post)
    .sort((a, b) => a.y - b.y);
  const main = specialty(p.role),
    each = mode === "game";
  const order = [...new Set([...main, ...Object.keys(books)])].filter(
    (name) =>
      (only ? main.includes(name) : true) &&
      selected.some((r) => recorded(name, r.line)),
  );
  // Linemen can go years without a statistic, but games played still count.
  if (!order.length && selected.some((r) => r.gp)) order.push(main[0]);
  return order
    .map((name) => {
      const list = selected.filter(
        (r) =>
          recorded(name, r.line) ||
          (main[0] === name && (r.gp || r.gp == null)),
      );
      const row = (title, line, games) => [
        title,
        games == null ? null : count(games),
        ...(each && !games
          ? Object.keys(books[name].cols).map(() => null)
          : cells(name, line, each ? games : 0)),
      ];
      const total = (name) => {
        const counted = selected.filter((r) => r.gp != null);
        const out = row("Career", add(each ? counted : list), gp(counted));
        if (counted.length < selected.length)
          out[1] = counted.length ? out[1] + "+" : null;
        return out;
      };
      return (
        `<h3>${name}${post ? " · Playoffs" : ""}</h3>` +
        table(
          ["Season", games, ...headings([name])],
          [...list.map((r) => row(label(r), r.line, r.gp)), total(name)],
        )
      );
    })
    .join("");
}

// The season line, with league ranks for counting statistics.
const tiles = {
  QB: { "Pass yards": "pass", "Pass TD": "ptd", INT: "int", Rating: rating },
  RB: {
    Carries: "rush",
    "Rush yards": "ry",
    Average: books.Rushing.cols.AVG,
    "Rush TD": "rtd",
  },
  WR: {
    Receptions: "rec",
    "Rec yards": "yards",
    Average: books.Receiving.cols.AVG,
    "Rec TD": "td",
  },
  K: {
    "FG made": "fg",
    "FG %": books.Kicking.cols["FG%"],
    "XP made": "xp",
    Points: books.Kicking.cols.PTS,
  },
  P: { Punts: "punt", Average: books.Punting.cols.AVG, "Inside 20": "inside" },
  D: { Tackles: "tkl", Sacks: "sack", INT: "pick", "Passes def.": "pd" },
};
const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"],
    m = n % 100;
  return n + (s[(m - 20) % 10] || s[m] || s[0]);
};
export function seasonLine(p, year, stats, games) {
  const line = stats[p.id] || {};
  const set =
    tiles[{ FB: "RB", TE: "WR" }[p.role] || p.role] ||
    (offense.includes(p.role) || p.role === "LS"
      ? { Penalties: "pen", "Penalty yards": "penalty" }
      : tiles.D);
  const rank = (k) => {
    if (
      typeof k !== "string" ||
      !line[k] ||
      ["int", "pen", "penalty"].includes(k)
    )
      return "";
    const n = 1 + Object.values(stats).filter((x) => x[k] > line[k]).length;
    const tied =
      Object.values(stats).filter((x) => x[k] === line[k]).length > 1;
    return n > 100 ? "" : (tied ? "T-" : "") + ordinal(n);
  };
  const box = (k, value, note = "") =>
    `<div class="stat"><small>${k}</small><b>${value ?? "—"}</b><small>${note}</small></div>`;
  return `<section class="panel season"><h2>${year} regular season</h2>${
    games
      ? `<div class="tile">${box("Games", games)}${Object.entries(set)
          .map(([title, k]) =>
            box(
              title,
              typeof k === "function" ? k(line) : count(v(line, k)),
              rank(k),
            ),
          )
          .join("")}</div>`
      : `<p class="pad muted">No ${year} regular-season games yet.</p>`
  }</section>`;
}

export function honors(c, esc) {
  const list = Object.entries(c.awards).flatMap(([y, titles]) =>
    titles.map((title) => [y, title]),
  );
  const other = {};
  for (const [, title] of list)
    if (!/Pro Bowl|All-Pro|^MVP$/.test(title))
      other[title] = (other[title] || 0) + 1;
  const more = (kind) =>
    list.filter(([, title]) => title.startsWith(kind + " Team")).length;
  return [
    [c.mvp, "MVP"],
    [c.rings.length, "Super Bowl champion"],
    [c.ap, "First-team All-Pro"],
    [more("Second"), "Second-team All-Pro"],
    [c.pb, "Pro Bowl"],
    ...Object.entries(other).map(([title, n]) => [n, title]),
    [c.inducted ? 1 : 0, "Hall of Fame"],
  ]
    .filter(([n]) => n)
    .map(([n, title]) => `<li><b>${n}×</b> ${esc(title)}</li>`)
    .join("");
}

const rounds = {
  WC: "Wild Card",
  DIV: "Divisional",
  CON: "Conference",
  SB: "Super Bowl",
};
const day = (s) => {
  const [, m, d] = /^\d+-(\d+)-(\d+)/.exec(s || "") || [];
  return m ? +m + "/" + +d : "";
};
export function gameTable(
  p,
  rows,
  { table, logo, mark, period, esc, open, recent },
) {
  const main = specialty(p.role);
  // A receiver's stray tackle does not need eleven columns.
  const tackles = rows.reduce((n, r) => n + v(r.line, "tkl"), 0);
  const names = [...new Set([...main, ...Object.keys(books)])].filter(
    (name) =>
      main[0] === name ||
      (rows.some((r) => recorded(name, r.line)) &&
        (!recent || main.includes(name)) &&
        (name !== "Defense" || tackles >= 10)),
  );
  const blank = (name, l) => !recorded(name, l) && name !== main[0];
  const body = (l, games) =>
    names.flatMap((name) =>
      blank(name, l)
        ? Object.keys(books[name].cols).map(() => "–")
        : cells(name, l, games),
    );
  const cols = ["Week", "Opponent", "Result", ...headings(names)];
  const top =
    names.length > 1
      ? `<tr class="over"><th colspan="3"></th>${names
          .map(
            (n) =>
              `<th colspan="${Object.keys(books[n].cols).length}">${n}</th>`,
          )
          .join("")}</tr>`
      : "";
  const section = (title, list) => {
    if (!list.length) return "";
    const out = list.map(({ g, t, line }) => {
      const home = g.home === t,
        rival = home ? g.away : g.home,
        a = home ? g.hs : g.as,
        b = home ? g.as : g.hs;
      const name =
        rounds[g.stage] ||
        (g.stage === "REG" ? "Week " + g.week : period(g.week));
      const result = `<b class="${a > b ? "won" : a < b ? "lost" : ""}">${a > b ? "W" : a < b ? "L" : "T"}</b> ${a}–${b}`;
      return [
        `${name} <small>${day(g.date)}</small>`,
        `<span class="team">${home ? "vs" : "@"} ${T[rival] ? logo(rival) : ""} ${esc(rival)}</span>`,
        (g.id ? open(g, result) : result) +
          (g.real && !g.edited ? "" : " " + mark(g)),
        ...body(line, 0),
      ];
    });
    if (!recent) {
      const line = add(list);
      out.push(
        [
          "Total",
          list.length + (list.length === 1 ? " game" : " games"),
          "",
          ...body(line, 0),
        ],
        ["Per game", "", "", ...body(line, list.length)],
      );
    }
    return (
      (recent ? "" : `<h3>${title}</h3>`) +
      table(cols, out).replace("<thead>", "<thead>" + top)
    );
  };
  const late = (r) => (r.g.stage ? r.g.stage !== "REG" : r.g.week > 18);
  rows = rows.slice().sort((a, b) => a.g.week - b.g.week);
  if (recent) return section("", rows.slice(-5).reverse());
  return (
    section(
      "Regular season",
      rows.filter((r) => !late(r)),
    ) + section("Playoffs", rows.filter(late))
  );
}
