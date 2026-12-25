/* NFL Playoff Predictor — sethmitzel.com
   Pick games Week 1–18, then the playoffs. Standings, seeds, NFL tiebreakers,
   and the draft order all update live. Final scores come from nfl-2026.json,
   which a GitHub Action refreshes every few hours. */
(() => {
  'use strict';

  // ---------- Teams ----------
  const TEAMS = [
    ['BUF', 'Buffalo', 'Bills', 'AFC', 'East', '#00338D', '#fff'],
    ['MIA', 'Miami', 'Dolphins', 'AFC', 'East', '#008E97', '#fff'],
    ['NE', 'New England', 'Patriots', 'AFC', 'East', '#002244', '#fff'],
    ['NYJ', 'New York', 'Jets', 'AFC', 'East', '#125740', '#fff'],
    ['BAL', 'Baltimore', 'Ravens', 'AFC', 'North', '#241773', '#fff'],
    ['CIN', 'Cincinnati', 'Bengals', 'AFC', 'North', '#FB4F14', '#fff'],
    ['CLE', 'Cleveland', 'Browns', 'AFC', 'North', '#311D00', '#FF8A3D'],
    ['PIT', 'Pittsburgh', 'Steelers', 'AFC', 'North', '#FFB612', '#101820'],
    ['HOU', 'Houston', 'Texans', 'AFC', 'South', '#03202F', '#fff'],
    ['IND', 'Indianapolis', 'Colts', 'AFC', 'South', '#002C5F', '#fff'],
    ['JAX', 'Jacksonville', 'Jaguars', 'AFC', 'South', '#006778', '#fff'],
    ['TEN', 'Tennessee', 'Titans', 'AFC', 'South', '#0C2340', '#8FC2F0'],
    ['DEN', 'Denver', 'Broncos', 'AFC', 'West', '#FB4F14', '#fff'],
    ['KC', 'Kansas City', 'Chiefs', 'AFC', 'West', '#E31837', '#fff'],
    ['LV', 'Las Vegas', 'Raiders', 'AFC', 'West', '#000000', '#C4C8CB'],
    ['LAC', 'Los Angeles', 'Chargers', 'AFC', 'West', '#0080C6', '#fff'],
    ['DAL', 'Dallas', 'Cowboys', 'NFC', 'East', '#003594', '#fff'],
    ['NYG', 'New York', 'Giants', 'NFC', 'East', '#0B2265', '#fff'],
    ['PHI', 'Philadelphia', 'Eagles', 'NFC', 'East', '#004C54', '#fff'],
    ['WAS', 'Washington', 'Commanders', 'NFC', 'East', '#5A1414', '#FFB612'],
    ['CHI', 'Chicago', 'Bears', 'NFC', 'North', '#0B162A', '#F58A3B'],
    ['DET', 'Detroit', 'Lions', 'NFC', 'North', '#0076B6', '#fff'],
    ['GB', 'Green Bay', 'Packers', 'NFC', 'North', '#203731', '#FFB612'],
    ['MIN', 'Minnesota', 'Vikings', 'NFC', 'North', '#4F2683', '#FFC62F'],
    ['ATL', 'Atlanta', 'Falcons', 'NFC', 'South', '#A71930', '#fff'],
    ['CAR', 'Carolina', 'Panthers', 'NFC', 'South', '#0085CA', '#fff'],
    ['NO', 'New Orleans', 'Saints', 'NFC', 'South', '#D3BC8D', '#101820'],
    ['TB', 'Tampa Bay', 'Buccaneers', 'NFC', 'South', '#D50A0A', '#fff'],
    ['ARI', 'Arizona', 'Cardinals', 'NFC', 'West', '#97233F', '#fff'],
    ['LA', 'Los Angeles', 'Rams', 'NFC', 'West', '#003594', '#FFD100'],
    ['SF', 'San Francisco', '49ers', 'NFC', 'West', '#AA0000', '#fff'],
    ['SEA', 'Seattle', 'Seahawks', 'NFC', 'West', '#002244', '#69BE28'],
  ];
  const T = {};
  TEAMS.forEach(([a, city, name, conf, div, bg, ink]) => {
    T[a] = { a, city, name, conf, div, dv: conf + ' ' + div, bg, ink };
  });
  const ABBRS = TEAMS.map(t => t[0]);
  const CONFS = ['AFC', 'NFC'];
  const DIVS = ['East', 'North', 'South', 'West'];
  const EPS = 1e-9;
  const ROUND_TYPE = { w: 'WC', d: 'DIV', c: 'CON', s: 'SB' };
  const ROUND_NAME = { w: 'Wild Card', d: 'Divisional', c: 'Conference', s: 'Super Bowl' };

  // ---------- State ----------
  // Each season keeps its own games and picks; the globals below point at the season on screen.
  const SEAS = {
    2026: { G: [], POST: [], picks: {}, ppicks: {}, scores: {}, sig: {}, box: {} },
    2027: { G: [], POST: [], picks: {}, ppicks: {}, scores: {}, sig: {}, raw: null, key: '' },
    R: { G: [], POST: [], picks: {}, ppicks: {}, scores: {}, sig: {}, year: null, start: 1, cities: {} },   // replay of a past season
  };
  let cur = 2026;
  let G = SEAS[2026].G, POST = SEAS[2026].POST, picks = SEAS[2026].picks, ppicks = SEAS[2026].ppicks, scores = SEAS[2026].scores;
  const sync = () => { SEAS[cur].picks = picks; SEAS[cur].ppicks = ppicks; SEAS[cur].scores = scores; };
  function use(season) {
    sync();
    cur = season;
    ({ G, POST, picks, ppicks, scores } = SEAS[season]);
  }
  function withSeason(season, fn) {
    const back = cur;
    if (back === season) return fn();
    use(season);
    try { return fn(); } finally { use(back); }
  }
  const view = { week: 1, conf: 'AFC', bottom: 'div', week26: 1, week27: 1, open: new Set(), leadPicks: true };
  const STORE = 'pp-nfl-2026';
  const yearOf = () => (cur === 'R' ? SEAS.R.year : cur);
  const roman = n => [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
  const sbName = () => 'Super Bowl ' + roman(yearOf() - 1965);
  const wildCards = () => (yearOf() >= 2020 ? 3 : 2);              // 7-team playoffs since 2020, 6 before
  const maxWeek = () => G.reduce((m, g) => Math.max(m, g.week), 0) || 18;
  const DIV_CODE = { 'AFC East': 'AE', 'AFC North': 'AN', 'AFC South': 'AS', 'AFC West': 'AW', 'NFC East': 'NE', 'NFC North': 'NN', 'NFC South': 'NS', 'NFC West': 'NW' };
  const KIND = { div: 'Division game', conf: 'Conference rotation', inter: 'Interconference rotation', place: 'Same-place game', x17: '17th game' };

  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const isFinal = g => g.as != null && g.hs != null;
  const result = g => {
    if (isFinal(g)) return g.hs > g.as ? 'h' : g.as > g.hs ? 'a' : 't';
    return picks[g.i] || null;
  };

  // ---------- Records ----------
  function recOf(list) {
    let w = 0, l = 0, t = 0;
    for (const x of list) { if (x.r === 1) w++; else if (x.r === 0) l++; else t++; }
    const n = w + l + t;
    return { w, l, t, n, pct: n ? (w + t / 2) / n : 0 };
  }
  const recStr = r => r.w + '-' + r.l + (r.t ? '-' + r.t : '');
  const pctStr = p => p >= 1 ? '1.000' : p.toFixed(3).replace(/^0/, '');

  function compute() {
    const S = {};
    for (const a of ABBRS) S[a] = { a, games: [], opps: [], pf: 0, pa: 0 };
    for (const g of G) {
      S[g.home].opps.push(g.away);
      S[g.away].opps.push(g.home);
      const r = result(g);
      if (!r) continue;
      const fin = isFinal(g);
      const us = !fin && scores[g.i] && scores[g.i][0] != null && scores[g.i][1] != null ? scores[g.i] : null;
      const hr = r === 'h' ? 1 : r === 'a' ? 0 : 0.5;
      const add = (team, opp, score, pf, pa) => {
        S[team].games.push({
          opp, r: score, pf, pa, fin,
          conf: T[team].conf === T[opp].conf, div: T[team].dv === T[opp].dv,
        });
        S[team].pf += pf; S[team].pa += pa;
      };
      const hp = fin ? g.hs : us ? us[1] : 0, ap = fin ? g.as : us ? us[0] : 0;
      add(g.home, g.away, hr, hp, ap);
      add(g.away, g.home, 1 - hr, ap, hp);
    }
    for (const a of ABBRS) {
      const s = S[a];
      s.rec = recOf(s.games);
      s.pct = s.rec.pct;
      s.divRec = recOf(s.games.filter(x => x.div));
      s.confRec = recOf(s.games.filter(x => x.conf));
    }
    const combined = list => {
      let w = 0, l = 0, t = 0;
      for (const o of list) { w += S[o].rec.w; l += S[o].rec.l; t += S[o].rec.t; }
      const n = w + l + t;
      return n ? (w + t / 2) / n : 0;
    };
    for (const a of ABBRS) {
      const s = S[a];
      s.sos = combined(s.opps);
      s.sov = combined(s.games.filter(x => x.r === 1).map(x => x.opp));
    }
    return S;
  }

  // ---------- NFL tiebreakers ----------
  function makeRanker(S) {
    const vs = (a, opps) => recOf(S[a].games.filter(x => opps.includes(x.opp)));
    const commonOpps = grp => {
      const sets = grp.map(a => new Set(S[a].opps));
      return [...sets[0]].filter(o => !grp.includes(o) && sets.every(s => s.has(o)));
    };
    const net = (a, f) => S[a].games.filter(f).reduce((n, x) => n + x.pf - x.pa, 0);
    const coin = (a, grp) => -[...grp].sort().indexOf(a);

    const h2h = (a, grp) => { const r = vs(a, grp.filter(x => x !== a)); return r.n ? r.pct : 0.5; };
    const common = (a, grp) => vs(a, commonOpps(grp)).pct;

    const DIV_STEPS = [
      { name: 'head-to-head', val: h2h },
      { name: 'division record', val: a => S[a].divRec.pct },
      { name: 'record in common games', val: common },
      { name: 'conference record', val: a => S[a].confRec.pct },
      { name: 'strength of victory', val: a => S[a].sov },
      { name: 'strength of schedule', val: a => S[a].sos },
      { name: 'net points in common games', val: (a, grp) => { const c = commonOpps(grp); return net(a, x => c.includes(x.opp)); } },
      { name: 'net points in all games', val: a => net(a, () => true) },
      { name: 'coin toss', val: coin },
    ];
    const WC_STEPS = [
      { name: 'head-to-head', when: g => g.length === 2, val: h2h },
      {
        name: 'head-to-head sweep', when: g => g.length > 2, special: grp => {
          const beatAll = grp.filter(a => grp.every(b => b === a || (() => { const r = vs(a, [b]); return r.n && r.w === r.n; })()));
          if (beatAll.length === 1) return beatAll;
          const lostAll = grp.filter(a => grp.every(b => b === a || (() => { const r = vs(a, [b]); return r.n && r.l === r.n; })()));
          if (lostAll.length && lostAll.length < grp.length) return grp.filter(a => !lostAll.includes(a));
          return null;
        },
      },
      { name: 'conference record', val: a => S[a].confRec.pct },
      {
        name: 'record in common games', when: grp => {
          const c = commonOpps(grp); return grp.every(a => vs(a, c).n >= 4);
        }, val: common,
      },
      { name: 'strength of victory', val: a => S[a].sov },
      { name: 'strength of schedule', val: a => S[a].sos },
      { name: 'net points in conference games', val: a => net(a, x => x.conf) },
      { name: 'net points in all games', val: a => net(a, () => true) },
      { name: 'coin toss', val: coin },
    ];

    // Find the single best team in a tied group, NFL style.
    function best(grp, mode) {
      if (grp.length === 1) return { team: grp[0], why: null };
      if (mode === 'wc') {
        const byDiv = {};
        grp.forEach(a => (byDiv[T[a].dv] = byDiv[T[a].dv] || []).push(a));
        const divs = Object.values(byDiv);
        if (divs.length === 1) return best(grp, 'div');
        const top = divs.map(l => l.length > 1 ? best(l, 'div').team : l[0]);
        if (top.length < grp.length) grp = top;
      }
      const steps = mode === 'div' ? DIV_STEPS : WC_STEPS;
      for (const st of steps) {
        if (st.when && !st.when(grp)) continue;
        let keep;
        if (st.special) {
          keep = st.special(grp);
          if (!keep) continue;
        } else {
          const vals = grp.map(a => st.val(a, grp));
          const mx = Math.max(...vals);
          keep = grp.filter((a, i) => vals[i] > mx - EPS);
        }
        if (keep.length < grp.length) {
          if (keep.length === 1) return { team: keep[0], why: st.name };
          const r = best(keep, mode); // fewer clubs: start over at step 1
          return { team: r.team, why: r.why || st.name };
        }
      }
      return { team: [...grp].sort()[0], why: 'coin toss' };
    }

    // Order a list of teams by win pct, breaking ties one team at a time.
    function rank(teams, mode, log) {
      const sorted = [...teams].sort((x, y) => S[y].pct - S[x].pct);
      const out = [];
      for (let i = 0; i < sorted.length;) {
        let j = i;
        while (j < sorted.length && Math.abs(S[sorted[j]].pct - S[sorted[i]].pct) < EPS) j++;
        let tier = sorted.slice(i, j);
        while (tier.length) {
          const r = best(tier, mode);
          if (tier.length > 1 && log && S[r.team].rec.n) log.push({ team: r.team, over: tier.filter(x => x !== r.team), why: r.why, mode });
          out.push(r.team);
          tier = tier.filter(x => x !== r.team);
        }
        i = j;
      }
      return out;
    }
    return { rank };
  }

  function standings() {
    const S = compute();
    const { rank } = makeRanker(S);
    const div = {}, seeds = {}, order = {}, logs = { AFC: [], NFC: [] };
    for (const c of CONFS) {
      for (const d of DIVS) div[c + ' ' + d] = rank(ABBRS.filter(a => T[a].dv === c + ' ' + d), 'div', logs[c]);
      const winners = DIVS.map(d => div[c + ' ' + d][0]);
      const top = rank(winners, 'wc', logs[c]);
      const rest = rank(ABBRS.filter(a => T[a].conf === c && !winners.includes(a)), 'wc', logs[c]);
      seeds[c] = [...top, ...rest.slice(0, wildCards())];
      order[c] = [...top, ...rest];
    }
    return { S, rank, div, seeds, order, logs, mark: marks(S, seeds) };
  }

  // Clinched / eliminated. A mark only shows when it's certain no matter how the
  // undecided games go (we assume the worst case for the team), so a mark is never wrong;
  // at worst it shows up a week later than the NFL's official one.
  //   z = clinched the #1 seed (bye + home field), y = clinched division, x = clinched a playoff spot, e = eliminated
  function marks(S, seeds) {
    const left = {};
    ABBRS.forEach(a => { left[a] = 0; });
    G.forEach(g => { if (!result(g)) { left[g.home]++; left[g.away]++; } });
    const total = a => S[a].rec.n + left[a];
    const lo = a => (S[a].rec.w + S[a].rec.t / 2) / (total(a) || 1);
    const hi = a => (S[a].rec.w + S[a].rec.t / 2 + left[a]) / (total(a) || 1);
    const out = {};
    const done = G.length && !G.some(g => !result(g));
    for (const c of CONFS) {
      const conf = ABBRS.filter(a => T[a].conf === c);
      if (done) {                                   // season over: the seeds are the answer
        conf.forEach(a => {
          const n = seeds[c].indexOf(a) + 1;
          out[a] = n === 1 ? 'z' : n >= 2 && n <= 4 ? 'y' : n ? 'x' : 'e';
        });
        continue;
      }
      for (const a of conf) {
        const others = conf.filter(b => b !== a);
        // clinching: every team that could still finish level with or ahead of us
        const threats = others.filter(b => hi(b) >= lo(a) - EPS);
        const divThreat = threats.some(b => T[b].dv === T[a].dv);
        const divs = new Set(threats.map(b => T[b].dv));
        let m = '';
        if (!divThreat) m = threats.length === 0 ? 'z' : 'y';
        else if (threats.length - divs.size <= wildCards() - 1) m = 'x';
        if (!m) {
          // elimination: teams that are sure to finish ahead of us even if we win out
          const ahead = others.filter(b => lo(b) > hi(a) + EPS);
          const blockedDiv = ahead.some(b => T[b].dv === T[a].dv);
          const byDiv = {};
          ahead.forEach(b => { byDiv[T[b].dv] = (byDiv[T[b].dv] || 0) + 1; });
          const wildcardsTaken = Object.values(byDiv).reduce((n, k) => n + Math.max(0, k - 1), 0);
          if (blockedDiv && wildcardsTaken >= wildCards()) m = 'e';
        }
        out[a] = m;
      }
    }
    return out;
  }
  const MARK = { z: 'Clinched #1 seed', y: 'Clinched division', x: 'Clinched playoff spot', e: 'Eliminated' };
  const markTag = (st, a) => st.mark && st.mark[a] ? `<span class="pp-mk pp-mk-${st.mark[a]}" title="${MARK[st.mark[a]]}">${st.mark[a]}</span>` : '';

  // ---------- Playoffs ----------
  const pairKey = (r, x, y) => r + '|' + [x, y].sort().join('-');

  function bracket(st) {
    const out = {};
    const mk = (r, conf, home, away) => {
      const g = { r, conf, home, away, winner: null, actual: null };
      if (home && away) {
        const act = POST.find(p => p.type === ROUND_TYPE[r] && [p.home, p.away].sort().join() === [home, away].sort().join());
        if (act && isFinal(act)) {
          g.actual = act;
          g.winner = act.hs > act.as ? act.home : act.away;
        } else {
          const w = ppicks[pairKey(r, home, away)];
          if (w === home || w === away) g.winner = w;
        }
      }
      g.loser = g.winner ? (g.winner === home ? away : home) : null;
      return g;
    };
    for (const c of CONFS) {
      const s = st.seeds[c];
      const seedOf = a => s.indexOf(a) + 1;
      const byes = wildCards() === 3 ? [s[0]] : [s[0], s[1]];
      const wc = (wildCards() === 3 ? [[2, 7], [3, 6], [4, 5]] : [[3, 6], [4, 5]]).map(([h, a]) => mk('w', c, s[h - 1], s[a - 1]));
      let dv;
      if (wc.every(g => g.winner)) {
        const rem = [...byes, ...wc.map(g => g.winner)].sort((x, y) => seedOf(x) - seedOf(y));
        dv = [mk('d', c, rem[0], rem[3]), mk('d', c, rem[1], rem[2])];
      } else {
        dv = byes.length === 2 ? [mk('d', c, s[0], null), mk('d', c, s[1], null)] : [mk('d', c, s[0], null), mk('d', c, null, null)];
      }
      let cg;
      if (dv.every(g => g.winner)) {
        const rem = dv.map(g => g.winner).sort((x, y) => seedOf(x) - seedOf(y));
        cg = mk('c', c, rem[0], rem[1]);
      } else cg = mk('c', c, null, null);
      out[c] = { wc, dv, cg, seedOf, byes };
    }
    out.sb = mk('s', null, out.AFC.cg.winner, out.NFC.cg.winner);
    return out;
  }

  // ---------- Draft order ----------
  function draftOrder(st, br) {
    const { S, rank } = st;
    const level = {}, label = {};
    const playoff = new Set([...st.seeds.AFC, ...st.seeds.NFC]);
    for (const a of ABBRS) { level[a] = 0; label[a] = 'Missed playoffs'; }
    const alive = (a, lv, txt) => { level[a] = lv; label[a] = txt; };
    for (const c of CONFS) {
      const b = br[c];
      b.wc.forEach(g => {
        [g.home, g.away].forEach(a => alive(a, 1.5, 'In Wild Card round'));
        if (g.loser) alive(g.loser, 1, 'Lost in Wild Card');
      });
      br[c].byes.forEach(a => alive(a, 2.5, 'In Divisional round'));
      b.wc.forEach(g => { if (g.winner) alive(g.winner, 2.5, 'In Divisional round'); });
      b.dv.forEach(g => { if (g.loser) alive(g.loser, 2, 'Lost in Divisional'); });
      b.dv.forEach(g => { if (g.winner) alive(g.winner, 3.5, 'In Conference title game'); });
      if (b.cg.loser) alive(b.cg.loser, 3, 'Lost ' + c + ' Championship');
      if (b.cg.winner) alive(b.cg.winner, 4.5, 'In Super Bowl');
    }
    if (br.sb.winner) { alive(br.sb.loser, 4, 'Lost Super Bowl'); alive(br.sb.winner, 5, 'Won Super Bowl'); }

    const sorted = [...ABBRS].sort((x, y) =>
      level[x] - level[y] || S[x].pct - S[y].pct || S[x].sos - S[y].sos || (x < y ? -1 : 1));
    // Same level, record, and SOS: fall back to division / conference tiebreakers.
    const out = [];
    for (let i = 0; i < sorted.length;) {
      let j = i + 1;
      const k = sorted[i];
      while (j < sorted.length && level[sorted[j]] === level[k] && Math.abs(S[sorted[j]].pct - S[k].pct) < EPS && Math.abs(S[sorted[j]].sos - S[k].sos) < EPS) j++;
      let grp = sorted.slice(i, j);
      if (grp.length > 1) {
        if (grp.every(a => T[a].dv === T[grp[0]].dv)) grp = rank(grp, 'div').reverse();
        else if (grp.every(a => T[a].conf === T[grp[0]].conf)) grp = rank(grp, 'wc').reverse();
      }
      out.push(...grp);
      i = j;
    }
    return out.map((a, n) => ({ pick: n + 1, a, label: label[a], playoff: playoff.has(a), level: level[a] }));
  }

  // ---------- Persistence + sharing ----------
  function encodeSeason() {
    let s = '';
    const chars = G.map(g => isFinal(g) ? '.' : (picks[g.i] || '.'));
    for (let i = 0; i < chars.length;) {
      let j = i; while (j < chars.length && chars[j] === chars[i]) j++;
      s += chars[i] + (j - i > 1 ? (j - i) : '');
      i = j;
    }
    const po = Object.entries(ppicks).map(([k, w]) => {
      const [r, pair] = k.split('|'); const [x, y] = pair.split('-');
      return r + w + '.' + (w === x ? y : x);
    }).join(',');
    const sc = Object.entries(scores).filter(([i, v]) => G[i] && !isFinal(G[i]) && v && (v[0] != null || v[1] != null))
      .map(([i, v]) => `${i}.${v[0] == null ? '' : v[0]}.${v[1] == null ? '' : v[1]}`).join(',');
    return [s, po, sc];
  }
  function encode() {
    const [a, b, sc] = withSeason(2026, encodeSeason);
    let out = 'p=' + a + (b ? '&po=' + b : '') + (sc ? '&sc=' + sc : '');
    if (SEAS[2027].G.length) {
      const [c, d, qc] = withSeason(2027, encodeSeason);
      if (/[aht]/.test(c) || d || qc) out += '&q=' + c + (d ? '&qo=' + d : '') + (qc ? '&qc=' + qc : '') + '&qs=' + SEAS[2027].key;
    }
    return out;
  }
  function decode(str) {
    const q = new URLSearchParams(str);
    if (!q.get('p')) return false;
    withSeason(2026, () => decodeSeason(q.get('p'), q.get('po'), q.get('sc')));
    SEAS[2027].pending = q.get('q') ? { p: q.get('q'), po: q.get('qo'), sc: q.get('qc'), key: q.get('qs') } : null;
    return true;
  }
  function decodeSeason(p, po, sc) {
    picks = {};
    scores = {};
    if (sc) sc.split(',').forEach(t => {
      const [i, x, y] = t.split('.');
      const n = v => v === '' || v == null || isNaN(+v) ? null : Math.max(0, Math.min(199, Math.round(+v)));
      if (G[+i] && !isFinal(G[+i])) scores[+i] = [n(x), n(y)];
    });
    let i = 0;
    for (const m of p.matchAll(/([.aht])(\d*)/g)) {
      const n = m[2] ? +m[2] : 1;
      for (let k = 0; k < n; k++, i++) if (m[1] !== '.' && G[i] && !isFinal(G[i])) picks[i] = m[1];
    }
    ppicks = {};
    if (po) po.split(',').forEach(t => {
      const m = t.match(/^([wdcs])([A-Z]+)\.([A-Z]+)$/);
      if (m && T[m[2]] && T[m[3]]) ppicks[pairKey(m[1], m[2], m[3])] = m[2];
    });
    sync();
  }
  function save() {
    sync();
    if (cur === 'R' && SEAS.R.mv) return;
    autoSave();
    const s27 = SEAS[2027];
    if (s27.G.length) {
      s27.sig = {};
      for (const i of new Set([...Object.keys(s27.picks), ...Object.keys(s27.scores)])) if (s27.G[i]) s27.sig[i] = s27.G[i].away + '@' + s27.G[i].home;
    }
    try {
      const [a, b, sc] = withSeason(2026, encodeSeason);
      localStorage.setItem(STORE, 'p=' + a + (b ? '&po=' + b : '') + (sc ? '&sc=' + sc : ''));
      localStorage.setItem(STORE + '-27', JSON.stringify({ picks: s27.picks, sig: s27.sig, ppicks: s27.ppicks, scores: s27.scores }));
      localStorage.setItem(STORE + '-box', JSON.stringify(SEAS[2026].box));
      localStorage.setItem(STORE + '-health', JSON.stringify(health()));
    } catch (e) { /* storage off */ }
  }
  function load() {
    try {
      const v27 = JSON.parse(localStorage.getItem(STORE + '-27') || 'null');
      if (v27) Object.assign(SEAS[2027], { picks: v27.picks || {}, sig: v27.sig || {}, ppicks: v27.ppicks || {}, scores: v27.scores || {} });
    } catch (e) { /* storage off */ }
    try { SEAS[2026].box = JSON.parse(localStorage.getItem(STORE + '-box') || '{}') || {}; } catch (e) { /* storage off */ }
    try { const h = JSON.parse(localStorage.getItem(STORE + '-health') || 'null'); if (h) SEAS[2026].health = h; } catch (e) { /* storage off */ }
    if (location.hash.length > 3 && decode(location.hash.slice(1))) {
      history.replaceState(null, '', location.pathname);
      return;
    }
    try { const v = localStorage.getItem(STORE); if (v) decode(v); } catch (e) { /* storage off */ }
  }

  // ---------- 2027: built from the 2026 final standings ----------
  const done2026 = () => withSeason(2026, () => G.length && !G.some(g => !result(g)));
  function ensure2027() {
    const s27 = SEAS[2027];
    if (!s27.raw || !done2026()) { s27.G = []; s27.key = ''; if (cur === 2027) G = s27.G; return false; }
    const st = withSeason(2026, standings);
    const key = Object.keys(DIV_CODE).map(k => st.div[k].join('.')).join('|');
    if (key === s27.key && s27.G.length) return true;
    const slot = {};
    for (const k in DIV_CODE) st.div[k].forEach((a, n) => { slot[DIV_CODE[k] + (n + 1)] = a; });
    const pct = a => st.S[a].pct;
    const games = s27.raw.games.map((x, i) => {
      const A = slot[x.a], B = slot[x.b];
      let home = A, away = B;
      if (x.k === 'div' && x.leg) { home = B; away = A; }
      if (x.k === 'conf' || x.k === 'inter') { home = s27.raw.venue[[A, B].sort().join('-')]; away = home === A ? B : A; }
      return { i, week: x.w, home, away, as: null, hs: null, spread: null, kind: x.k, edge: (pct(home) - pct(away)) * 14 + 1.5 };
    });
    const np = {}, ns = {};
    games.forEach(g => {
      if (s27.sig[g.i] !== g.away + '@' + g.home) return;
      if (s27.picks[g.i]) np[g.i] = s27.picks[g.i];
      if (s27.scores[g.i]) ns[g.i] = s27.scores[g.i];
    });
    s27.G = games; s27.picks = np; s27.scores = ns; s27.key = key;
    if (s27.pending) {
      if (s27.pending.key === key) withSeason(2027, () => decodeSeason(s27.pending.p, s27.pending.po, s27.pending.sc));
      s27.pending = null;
    }
    if (cur === 2027) ({ G, POST, picks, ppicks, scores } = s27);
    return true;
  }
  function switchSeason(season) {
    if (season === cur) return;
    view['week' + String(cur).slice(2)] = view.week;
    if (cur === 'R') setCities(false);
    use(season);
    if (season === 'R') setCities(true);
    view.week = view['week' + String(season).slice(2)] || 1;
  }
  // relocated teams show the city they played in that year (San Diego, St. Louis, Oakland)
  const HOME_CITY = {};
  function setCities(on) {
    for (const a in SEAS.R.cities) {
      if (!(a in HOME_CITY)) HOME_CITY[a] = T[a].city;
      T[a].city = on ? SEAS.R.cities[a] : HOME_CITY[a];
    }
  }

  // ---------- Replay a past season ----------
  async function loadReplay(year, start) {
    const d = await fetch(`nfl-history/${year}.json?v=1`).then(r => r.json());
    const R = SEAS.R;
    if (cur === 'R') setCities(false);
    R.mv = false; R.finals = {};
    R.year = year; R.start = start; R.cities = d.cities || {};
    R.G = d.games.filter(g => g.type === 'REG').map((g, i) => {
      const x = { ...g, i, ras: g.as, rhs: g.hs };
      if (g.week >= start) { x.as = null; x.hs = null; }          // games from the jump-in week on are yours to pick
      return x;
    });
    R.POST = start > 18 ? d.games.filter(g => g.type !== 'REG') : [];
    R.realPost = d.games.filter(g => g.type !== 'REG');
    R.picks = {}; R.ppicks = {}; R.scores = {};
    view.weekR = Math.min(start, R.G.reduce((m, g) => Math.max(m, g.week), 0));
    if (cur !== 'R') { view['week' + String(cur).slice(2)] = view.week; }
    use('R');
    setCities(true);
    view.week = view.weekR;
    acct.replayOpen = false;
    render();
    toast(`Replaying ${year}${start > 1 ? ` from Week ${start}` : ''}. Real results show after you pick each game.`);
  }
  function renderReplayPicker() {
    const box = $('#pp-replay');
    if (!acct.replayOpen) { box.hidden = true; return; }
    box.hidden = false;
    const years = []; for (let y = 2025; y >= 2006; y--) years.push(y);
    box.innerHTML = `<button type="button" class="pp-x" data-act="replay-close" aria-label="Close replay">×</button><form class="pp-replay-form" data-replay-form>
      <span class="pp-replay-title">Replay a past season</span>
      <label><span>Season</span><select name="y">${years.map(y => `<option value="${y}"${SEAS.R.year === y ? ' selected' : ''}>${y}</option>`).join('')}</select></label>
      <label><span>Jump in at</span><select name="w">${Array.from({ length: 18 }, (_, i) => `<option value="${i + 1}">Week ${i + 1}</option>`).join('')}</select></label>
      <button class="pp-btn pp-btn-sm" type="submit">Load season</button>
      <button class="pp-btn pp-btn-quiet pp-btn-sm" type="button" data-act="replay-close">Cancel</button>
      <small>Weeks before the one you jump in at keep their real results.</small>
    </form>`;
  }

  // ---------- Small render helpers ----------
  const ESPN = { LA: 'lar', WAS: 'wsh' };
  const logo = a => `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/${ESPN[a] || a.toLowerCase()}.png&h=96&w=96`;
  const badge = (a, cls = '') => a
    ? `<span class="pp-badge logo ${cls}" style="--bg:${T[a].bg};--ink:${T[a].ink}"><img src="${logo(a)}" alt="" loading="lazy" onerror="this.parentNode.classList.remove('logo');this.remove()"><i>${a}</i></span>`
    : `<span class="pp-badge pp-badge-tbd ${cls}"><i>?</i></span>`;
  const fmtTime = t => {
    if (!t) return '';
    let [h, m] = t.split(':').map(Number);
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${String(m).padStart(2, '0')} ${ap} ET`;
  };
  const fmtDate = (d, long) => {
    const dt = new Date(d + 'T12:00:00');
    return dt.toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric' } : { month: 'short', day: 'numeric' });
  };
  const spreadStr = g => {
    const v = g.spread != null ? g.spread : g.pspread;
    if (v == null) return '';
    const txt = v === 0 ? 'Pick ’em' : `${v > 0 ? g.home : g.away} −${Math.abs(v)}`;
    return g.spread == null ? `<i class="pp-proj" title="Projected line: the real line isn't out yet and shows here once books post it">~${txt}</i>` : txt;
  };
  const weekGames = w => G.filter(g => g.week === w);
  const unpicked = () => G.filter(g => !result(g));

  let toastTimer;
  function toast(msg, undo) {
    const t = $('#pp-toast');
    t.innerHTML = esc(msg) + (undo ? ` <button data-act="undo-update">${undo}</button>` : '');
    t.classList.add('show');
    t.classList.toggle('has-btn', !!undo);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show', 'has-btn'), undo ? 9000 : 2400);
  }

  // ---------- Render: week strip ----------
  function renderWeeks() {
    const ready = SEAS[2027].G.length > 0;
    $('#pp-seasons').innerHTML = [2026, 2027].map(y => `<button data-season="${y}" class="${cur === y ? 'on' : ''}" role="tab" aria-selected="${cur === y}">${y}${y === 2027 && !ready ? ' <span class="pp-lock" aria-label="locked">🔒</span>' : ''}</button>`).join('')
      + (cur === 'R' ? `<button class="on pp-replay-on" data-act="replay-pick" title="Replaying ${SEAS.R.year}. Click to pick another season.">${SEAS.R.year} ⟲</button>`
        : `<button class="pp-replay-btn" data-act="replay-pick" title="Replay a past season (2006–2025)" aria-label="Replay a past season">⟲</button>`);
    let h = '';
    for (let w = 1; w <= maxWeek(); w++) {
      const gs = weekGames(w);
      const done = gs.filter(g => result(g)).length;
      const pct = gs.length ? Math.round(100 * done / gs.length) : 0;
      h += `<button class="pp-wk${view.week === w ? ' on' : ''}${done === gs.length ? ' full' : ''}" data-week="${w}" role="tab" aria-selected="${view.week === w}" title="Week ${w}: ${done} of ${gs.length} decided">
        <span class="pp-wk-n">${w}</span><span class="pp-wk-bar"><i style="width:${pct}%"></i></span></button>`;
    }
    h += `<button class="pp-wk pp-wk-po${view.week === 'po' ? ' on' : ''}" data-week="po" role="tab" aria-selected="${view.week === 'po'}">Playoffs</button>`;
    $('#pp-weeks').innerHTML = h;
    const on = $('#pp-weeks .on');
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  // ---------- Render: a week of games ----------
  function teamBtn(g, side, st, r) {
    const a = side === 'h' ? g.home : g.away;
    const fin = isFinal(g);
    const won = r === side, lost = r && r !== side && r !== 't', tie = r === 't';
    const rec = st.S[a].rec;
    return `<button class="pp-team pp-${side === 'h' ? 'home' : 'away'}${won ? ' win' : ''}${lost ? ' lose' : ''}${tie ? ' tie' : ''}" style="--tc:${T[a].bg}"
      data-g="${g.i}" data-pick="${side}" tabindex="-1" ${fin ? 'disabled' : ''} aria-pressed="${won}" aria-label="${T[a].city} ${T[a].name}${won ? ', picked to win' : ''}" title="${esc(T[a].city + ' ' + T[a].name)}">
      ${badge(a, 'sm')}
      <span class="pp-tn"><b class="${T[a].name.length > 8 ? 'long' : ''}">${esc(T[a].name)}</b><span class="pp-rec">${recStr(rec)}</span></span>
    </button>`;
  }
  function scoreBox(g, side) {
    const k = side === 'a' ? 0 : 1;
    if (isFinal(g)) {
      const v = side === 'a' ? g.as : g.hs, o = side === 'a' ? g.hs : g.as;
      return `<span class="pp-sc final${v > o ? ' hi' : ''}">${v}</span>`;
    }
    const v = scores[g.i] ? scores[g.i][k] : null;
    const team = side === 'a' ? g.away : g.home;
    return `<input class="pp-sc" type="number" inputmode="numeric" min="0" max="199" placeholder="–" value="${v == null ? '' : v}"
      data-sk="${g.i}-${side}" aria-label="${esc(T[team].name)} score">`;
  }

  function renderWeek(st) {
    const w = view.week;
    const gs = weekGames(w);
    const done = gs.filter(g => result(g)).length;
    const finals = gs.filter(isFinal).length;
    const first = gs[0], last = gs[gs.length - 1];
    const playing = new Set(gs.flatMap(g => [g.home, g.away]));
    const byes = ABBRS.filter(a => !playing.has(a));
    const when = first.date ? `${fmtDate(first.date)} – ${fmtDate(last.date)} · ` : (w === 18 ? 'All division games · ' : '');
    let h = `<div class="pp-week-head">
      <div><h2>${yearOf()} · Week ${w}</h2><p>${when}${done} of ${gs.length} decided${finals ? ` · ${finals} final` : ''}${cur === 'R' ? replayTally() : ''}</p></div>
      <div class="pp-week-btns">
        <button class="pp-btn" data-act="fav-week" ${done === gs.length ? 'disabled' : ''}>Pick favorites</button>
        <button class="pp-btn pp-btn-quiet" data-act="clear-week" ${done === finals ? 'disabled' : ''}>Clear week</button>
      </div></div>
      ${byes.length ? `<p class="pp-byes"><span>Bye</span>${byes.map(a => `${badge(a, 'xs')}<b>${a}</b>`).join('')}</p>` : ''}`;
    let lastDate = '';
    for (const g of gs) {
      if (g.date && g.date !== lastDate) {
        h += `<h3 class="pp-day">${fmtDate(g.date, true)}</h3>`;
        lastDate = g.date;
      }
      const r = result(g);
      const fin = isFinal(g);
      const info = fin ? (r === 't' ? 'Final · Tie' : 'Final') : g.kind ? KIND[g.kind].replace(' rotation', '').replace(' game', '') : fmtTime(g.time).replace(' ET', '');
      h += `<div class="pp-game${fin ? ' final' : ''}${r ? ' decided' : ''}">
        ${teamBtn(g, 'a', st, r)}
        ${scoreBox(g, 'a')}
        <div class="pp-mid">
          <span class="pp-info">${cur === 'R' && r && g.ras != null && !fin ? realLine(g, r) : info + (g.site === 'Neutral' ? ' · N' : '')}</span>
          <span class="pp-row2">${g.spread != null || g.pspread != null ? `<span class="pp-line">${spreadStr(g)}</span>` : ''}${fin ? '' : `<button class="pp-tie${r === 't' ? ' on' : ''}" data-g="${g.i}" data-pick="t" tabindex="-1" aria-pressed="${r === 't'}">Tie</button>`}</span>
        </div>
        ${scoreBox(g, 'h')}
        ${teamBtn(g, 'h', st, r)}
        ${cur === 2026 ? `<button class="pp-boxbtn${view.open.has(g.i) ? ' on' : ''}" data-box="${g.i}" aria-expanded="${view.open.has(g.i)}" title="Box score">▾</button>` : '<span></span>'}
        ${cur === 2026 && view.open.has(g.i) ? renderBox(g) : ''}
      </div>`;
    }
    h += `<div class="pp-pager">
      ${w > 1 ? `<button class="pp-btn pp-btn-quiet" data-week="${w - 1}">← Week ${w - 1}</button>` : '<span></span>'}
      ${w < maxWeek() ? `<button class="pp-btn" data-week="${w + 1}">Week ${w + 1} →</button>` : `<button class="pp-btn" data-week="po">On to the ${yearOf()} playoffs →</button>`}
    </div>`;
    $('#pp-main').innerHTML = h;
  }

  // After you pick a replayed game, show what really happened
  function realLine(g, r) {
    const real = g.rhs > g.ras ? 'h' : g.ras > g.rhs ? 'a' : 't';
    const w = real === 'h' ? g.home : real === 'a' ? g.away : 'Tie';
    const sc = `${Math.max(g.ras, g.rhs)}-${Math.min(g.ras, g.rhs)}`;
    return `<span class="pp-real ${real === r ? 'hit' : 'miss'}" title="What really happened">${real === r ? '✓' : '✗'} ${w} ${sc}</span>`;
  }
  function replayTally() {
    const done = G.filter(g => g.ras != null && g.week >= SEAS.R.start && picks[g.i]);
    const hit = done.filter(g => (g.rhs > g.ras ? 'h' : g.ras > g.rhs ? 'a' : 't') === picks[g.i]).length;
    return done.length ? ` · You matched reality on ${hit} of ${done.length}` : '';
  }

  // ---------- Render: playoff picture sidebar ----------
  function renderSide(st) {
    const row = (a, n, tag) => {
      const s = st.S[a];
      return `<li class="pp-seed${n === 1 ? ' bye' : ''}${n > 7 ? ' out' : ''}${st.mark[a] === 'e' ? ' elim' : ''}" title="${esc(T[a].city + ' ' + T[a].name)} · ${tag}${st.mark[a] ? ' · ' + MARK[st.mark[a]] : ''}">
        <span class="pp-sn">${n}</span>${badge(a, 'xs')}
        <span class="pp-sname"><b class="${T[a].name.length > 8 ? 'long' : ''}">${esc(T[a].name)}</b>${markTag(st, a)}</span>
        <span class="pp-stag">${n === 1 ? 'Bye' : n <= 4 ? 'Div' : n <= 7 ? 'WC' : ''}</span>
        <span class="pp-srec">${recStr(s.rec)}</span></li>`;
    };
    const conf = c => {
      const seeds = st.seeds[c], hunt = st.order[c].slice(7, 11);
      return `<div class="pp-conf"><h3>${c}</h3>
        <ol class="pp-seeds">${seeds.map((a, i) => row(a, i + 1, i < 4 ? T[a].div + ' winner' : 'Wild card')).join('')}</ol>
        <p class="pp-hunt-title">In the hunt</p>
        <ol class="pp-seeds pp-hunt">${hunt.map((a, i) => row(a, i + 8, T[a].div)).join('')}</ol></div>`;
    };
    const log = CONFS.flatMap(c => st.logs[c].filter(l => [...st.order[c].slice(0, 11)].includes(l.team)));
    $('#pp-side').innerHTML = `<div class="pp-card">
      <div class="pp-side-head"><h2>Playoff picture</h2></div>
      <div class="pp-confs">${conf('AFC')}${conf('NFC')}</div>
      <p class="pp-legend"><span class="pp-mk pp-mk-z">z</span>#1 seed <span class="pp-mk pp-mk-y">y</span>Division <span class="pp-mk pp-mk-x">x</span>Playoff spot <span class="pp-mk pp-mk-e">e</span>Eliminated <span class="pp-legend-proj"><i class="pp-proj">~KC −3</i> projected line (real one not out yet)</span></p>
      ${log.length ? `<details class="pp-why"><summary>How ties were broken (${log.length})</summary><ul>
        ${log.map(l => `<li><b>${l.team}</b> ${l.mode === 'div' ? 'wins the division tie with' : 'ranks ahead of'} ${l.over.join(', ')} on <em>${esc(l.why)}</em></li>`).join('')}
      </ul></details>` : ''}
    </div>`;
  }

  // ---------- Render: playoffs bracket ----------
  function matchCard(g, b, label) {
    const seedOf = g.conf ? b[g.conf].seedOf : (a => b.AFC.seedOf(a) || b.NFC.seedOf(a));
    const line = (a, isHome) => {
      if (!a) return `<div class="pp-bt tbd"><span class="pp-bseed"></span>${badge(null, 'sm')}<span class="pp-bname">TBD</span></div>`;
      const won = g.winner === a, lost = g.winner && !won;
      const original = cur === 'R' && SEAS.R.mv && g.home && g.away && SEAS.R.finals[pairKey(g.r, g.home, g.away)];
      const final = g.actual || (original && g.winner === (original.hs > original.as ? original.home : original.away) && original);
      const score = final ? (final.home === a ? final.hs : final.as) : '';
      return `<button class="pp-bt${won ? ' win' : ''}${lost ? ' lose' : ''}" style="--tc:${T[a].bg}" data-po="${g.r}" data-a="${g.home}" data-b="${g.away}" data-w="${a}"
        ${!g.home || !g.away || g.actual ? 'disabled' : ''} aria-pressed="${won}">
        <span class="pp-bseed">${seedOf(a) || ''}</span>${badge(a, 'sm')}<span class="pp-bname${T[a].name.length > 8 ? ' long' : ''}">${esc(T[a].name)}</span>${score !== '' ? `<span class="pp-score">${score}</span>` : ''}</button>`;
    };
    return `<div class="pp-match">${label ? `<span class="pp-mlabel">${label}</span>` : ''}${line(g.away)}${line(g.home)}</div>`;
  }

  function renderPlayoffs(st) {
    const b = bracket(st);
    const left = unpicked().length;
    const col = (cls, title, inner) => `<div class="pp-col ${cls}"><h3>${title}</h3><div class="pp-col-body">${inner}</div></div>`;
    const confCols = c => {
      const x = b[c];
      const bye = x.byes.map((a, i) => `<div class="pp-match pp-bye"><span class="pp-mlabel">Bye</span><div class="pp-bt"><span class="pp-bseed">${i + 1}</span>${badge(a, 'sm')}<span class="pp-bname${T[a].name.length > 8 ? ' long' : ''}">${esc(T[a].name)}</span></div></div>`).join('');
      return {
        wc: col(`pp-${c.toLowerCase()}-wc`, `${c} Wild Card`, bye + x.wc.map(g => matchCard(g, b)).join('')),
        dv: col(`pp-${c.toLowerCase()}-dv`, `${c} Divisional`, x.dv.map(g => matchCard(g, b)).join('')),
        cg: col(`pp-${c.toLowerCase()}-cg`, `${c} Championship`, matchCard(x.cg, b)),
      };
    };
    const A = confCols('AFC'), N = confCols('NFC');
    const champ = b.sb.winner;
    const sb = col('pp-sb', sbName(), `${matchCard(b.sb, b)}
      <div class="pp-champ${champ ? ' on' : ''}">${champ ? `${badge(champ)}<span><small>Champion</small><b>${esc(T[champ].city)} ${esc(T[champ].name)}</b></span>` : '<span><small>Champion</small><b>Pick the bracket</b></span>'}</div>`);
    const rounds = [['wc', 'Wild Card', [...b.AFC.wc, ...b.NFC.wc]], ['dv', 'Divisional', [...b.AFC.dv, ...b.NFC.dv]], ['cg', 'Conference', [b.AFC.cg, b.NFC.cg]], ['sb', 'Super Bowl', [b.sb]]];
    if (!view.poRound) { const open = rounds.find(r => r[2].some(g => !g.winner)); view.poRound = open ? open[0] : 'sb'; }
    const roundTabs = `<div class="pp-rounds" role="tablist" aria-label="Playoff round">${rounds.map(([k, n, gs]) => `<button data-round="${k}" class="${view.poRound === k ? 'on' : ''}${gs.every(g => g.winner) ? ' done' : ''}" role="tab" aria-selected="${view.poRound === k}">${n}</button>`).join('')}</div>`;
    const nextIdx = rounds.findIndex(r => r[0] === view.poRound) + 1;
    const nextBtn = nextIdx < rounds.length && rounds[nextIdx - 1][2].every(g => g.winner) ? `<button class="pp-btn pp-round-next" data-round="${rounds[nextIdx][0]}">${rounds[nextIdx][1]} →</button>` : '';
    $('#pp-main').innerHTML = `<div class="pp-week-head">
      <div><h2>${yearOf()} Playoffs</h2><p>${left ? `Seeds use the current standings. ${left} regular-season game${left === 1 ? '' : 's'} still not picked.` : 'Regular season is fully decided. Click a team to send it on.'}</p></div>
      <div class="pp-week-btns">
        ${cur === 2026 && !left ? '<button class="pp-btn pp-btn-go" data-season="2027">Start the 2027 season →</button>' : ''}
        <button class="pp-btn" data-act="po-chalk">Pick higher seeds</button>
        <button class="pp-btn pp-btn-quiet" data-act="po-clear" ${Object.keys(ppicks).length ? '' : 'disabled'}>Clear bracket</button>
      </div></div>
      ${roundTabs}
      <div class="pp-bracket" data-round="${view.poRound}">${A.wc}${A.dv}${A.cg}${sb}${N.cg}${N.dv}${N.wc}</div>
      ${nextBtn}`;
  }

  // ---------- Render: bottom tabs ----------
  function renderBottom(st) {
    const tabs = [['div', 'Division standings'], ['conf', 'Conference standings'], ['draft', 'Draft order']];
    if (cur === 2026) tabs.push(['team', 'Team stats'], ['lead', 'League leaders'], ['inj', 'Injuries']);
    if (['lead', 'inj', 'team'].includes(view.bottom) && cur !== 2026) view.bottom = 'div';
    $('#pp-tabs').innerHTML = tabs.map(([k, n]) => `<button data-bottom="${k}" class="${view.bottom === k ? 'on' : ''}" role="tab" aria-selected="${view.bottom === k}">${n}</button>`).join('');
    const seedTag = a => {
      const c = T[a].conf, n = st.seeds[c].indexOf(a) + 1;
      return n ? `<sup class="pp-tag${n <= 4 ? ' div' : ''}">${n}</sup>` : '';
    };
    const teamCell = (a, long) => `<td class="pp-tcell${st.mark[a] === 'e' ? ' elim' : ''}">${badge(a, 'xs')}<span>${long ? esc(T[a].city) + ' ' : ''}${cur === 2026 && PS ? `<button class="pp-tlink" data-team-stats="${a}" title="See ${esc(T[a].name)} player stats">${esc(T[a].name)}</button>` : `<b>${esc(T[a].name)}</b>`}</span>${markTag(st, a)}${seedTag(a)}</td>`;
    let h = '';
    if (view.bottom === 'team') {
      h = renderTeamStats(st);
    } else if (view.bottom === 'inj') {
      h = renderInjuries();
    } else if (view.bottom === 'lead') {
      h = renderLeaders();
    } else if (view.bottom === 'div') {
      h = '<div class="pp-divgrid">';
      for (const c of CONFS) for (const d of DIVS) {
        h += `<div class="pp-tblcard"><h3>${c} ${d}</h3><div class="pp-scroll"><table class="pp-tbl">
          <thead><tr><th>Team</th><th>W</th><th>L</th><th>T</th><th>Pct</th><th>Div</th><th>Conf</th><th>PF</th><th>PA</th></tr></thead><tbody>
          ${st.div[c + ' ' + d].map(a => { const s = st.S[a]; return `<tr>${teamCell(a)}<td>${s.rec.w}</td><td>${s.rec.l}</td><td>${s.rec.t}</td><td>${pctStr(s.pct)}</td><td>${recStr(s.divRec)}</td><td>${recStr(s.confRec)}</td><td>${s.pf}</td><td>${s.pa}</td></tr>`; }).join('')}
          </tbody></table></div></div>`;
      }
      h += '</div><p class="pp-note">Points for and against count real final scores plus any scores you type in. Superscript numbers are current playoff seeds. Letters: z clinched #1 seed, y clinched division, x clinched playoff spot, e eliminated. They follow your picks and only show when they are certain.</p>';
    } else if (view.bottom === 'conf') {
      h = '<div class="pp-confgrid">';
      for (const c of CONFS) {
        h += `<div class="pp-tblcard"><h3>${c}</h3><div class="pp-scroll"><table class="pp-tbl">
          <thead><tr><th>#</th><th>Team</th><th>Record</th><th>Pct</th><th>Div</th><th>Conf</th><th>SOV</th><th>SOS</th></tr></thead><tbody>
          ${st.order[c].map((a, i) => { const s = st.S[a]; return `<tr class="${i === 6 ? 'pp-cut' : ''}${i < 7 ? ' pp-in' : ''}"><td class="pp-num">${i + 1}</td>${teamCell(a)}<td>${recStr(s.rec)}</td><td>${pctStr(s.pct)}</td><td>${recStr(s.divRec)}</td><td>${recStr(s.confRec)}</td><td>${pctStr(s.sov)}</td><td>${pctStr(s.sos)}</td></tr>`; }).join('')}
          </tbody></table></div></div>`;
      }
      h += '</div><p class="pp-note">Top seven in each conference make the playoffs; seeds 1–4 are division winners. SOV is strength of victory, SOS is strength of schedule.</p>';
    } else {
      const d = draftOrder(st, bracket(st));
      const half = [d.slice(0, 16), d.slice(16)];
      h = `<div class="pp-confgrid">${half.map((part, k) => `<div class="pp-tblcard"><h3>${k ? 'Picks 17–32' : 'Picks 1–16'}</h3><div class="pp-scroll"><table class="pp-tbl pp-draft">
        <thead><tr><th>Pick</th><th>Team</th><th>Record</th><th>SOS</th><th>Status</th></tr></thead><tbody>
        ${part.map(r => { const s = st.S[r.a]; return `<tr class="${r.pick === 19 ? 'pp-cut-top' : ''}"><td class="pp-num pp-pick">${r.pick}</td>${teamCell(r.a, true)}<td>${recStr(s.rec)}</td><td>${pctStr(s.sos)}</td><td class="pp-status${r.playoff ? ' po' : ''}">${r.label}</td></tr>`; }).join('')}
        </tbody></table></div></div>`).join('')}</div>
        <p class="pp-note">${yearOf() + 1} NFL Draft, first round. Picks 1–${32 - 2 * (wildCards() + 4)} go to non-playoff teams, worst record first; ties go to the team with the easier strength of schedule, then division or conference tiebreakers. Picks ${33 - 2 * (wildCards() + 4)}–32 go to playoff teams by the round they're knocked out. Trades and forfeited picks aren't shown.</p>`;
    }
    $('#pp-bottom-body').innerHTML = h;
  }

  function renderLocked() {
    const left = withSeason(2026, () => unpicked().length);
    document.querySelector('.pp').classList.add('locked');
    document.querySelector('.pp-layout').classList.add('po');
    $('#pp-main').innerHTML = `<div class="pp-lockcard">
      <h2>Finish 2026 to unlock 2027</h2>
      <p>The 2027 matchups depend on where every team finishes in 2026: three games on each schedule are against teams that finished in the same spot. ${left} regular-season game${left === 1 ? '' : 's'} in 2026 still need a pick.</p>
      <p>Every team's 2027 opponents follow the NFL formula. The week-by-week order is made up, since the real schedule isn't out yet, but Week 18 is all division games just like the real thing.</p>
      <div class="pp-week-btns">
        <button class="pp-btn" data-act="fill26-fav">Fill 2026 with favorites</button>
        <button class="pp-btn" data-act="fill26-sim">Simulate rest of 2026</button>
        <button class="pp-btn pp-btn-quiet" data-season="2026">Back to 2026</button>
      </div></div>`;
    $('#pp-tabs').innerHTML = '';
    $('#pp-bottom-body').innerHTML = '';
  }

  function render() {
    sync();
    ensure2027();
    const mv = cur === 'R' && SEAS.R.mv;
    const banner = $('#mv-replay');
    if (banner) {
      banner.hidden = !mv;
      if (mv) banner.innerHTML = '<b>Multiverse · ' + SEAS.R.year + '</b> · Editable replay. Changes stay in this tab. <a href="nfl-multiverse/#history">Return to Multiverse →</a>';
    }
    renderWeeks();
    if (cur === 2027 && !SEAS[2027].G.length) { renderLocked(); save(); return; }
    document.querySelector('.pp').classList.remove('locked');
    const st = standings();
    const po = view.week === 'po';
    document.querySelector('.pp-layout').classList.toggle('po', po);
    if (po) renderPlayoffs(st); else { renderWeek(st); renderSide(st); }
    renderBottom(st);
    save();
  }


  // ---------- Box scores + league leaders (2026 only) ----------
  // Stat order matches scripts/update_nfl_stats.py
  const SK = ['cmp', 'att', 'py', 'ptd', 'int', 'sk', 'car', 'ry', 'rtd', 'rec', 'tgt', 'wy', 'wtd', 'tkl', 'dsk', 'dint', 'pd'];
  const SI = Object.fromEntries(SK.map((k, i) => [k, i]));
  const NS = SK.length;
  let PS = null;                 // { players: [[name, pos, group]], games: { gameId: [[pidx, team, ...vals]] } }
  let PROF = null, ROLE = null, TAVG = null;
  const projCache = new Map();
  const vals = row => { const v = row.slice(2).map(Number); while (v.length < NS) v.push(0); return v; };
  const isDef = p => ['DL', 'LB', 'DB'].includes(PS.players[p][2]);

  function buildProfiles() {
    PROF = {}; ROLE = {}; TAVG = {};
    const teamGames = {};
    for (const [gid, rows] of Object.entries(PS.games)) {
      const wk = +gid.split('_')[1];
      const teams = new Set();
      for (const row of rows) {
        const [p, t] = row; const v = vals(row);
        const pr = PROF[p] || (PROF[p] = { g: 0, sum: Array(NS).fill(0), team: t, last: 0, rows: {} });
        pr.g++; v.forEach((x, i) => { pr.sum[i] += x; });
        if (wk >= pr.last) { pr.last = wk; pr.team = t; }
        pr.rows[gid] = v;
        teams.add(t);
        const ta = TAVG[t] || (TAVG[t] = { sum: Array(NS).fill(0), g: new Set() });
        v.forEach((x, i) => { ta.sum[i] += x; }); ta.g.add(gid);
      }
      teams.forEach(t => (teamGames[t] = teamGames[t] || []).push([wk, gid]));
    }
    for (const t in TAVG) {
      const n = TAVG[t].g.size || 1;
      TAVG[t] = Object.fromEntries(SK.map((k, i) => [k, TAVG[t].sum[i] / n]));
      TAVG[t].games = n;
      TAVG[t].ypc = TAVG[t].cmp ? TAVG[t].py / TAVG[t].cmp : 10.8;
      TAVG[t].ypr = TAVG[t].car ? TAVG[t].ry / TAVG[t].car : 4.3;
    }
    const teams = Object.values(TAVG);
    LEAGUE = Object.fromEntries(['att', 'cmp', 'car', 'ypc', 'ypr'].map(k => [k, teams.reduce((n, x) => n + x[k], 0) / teams.length]));
    // Current rosters: who is on each team now (trades, cuts and signings handled), with injury status and depth chart
    ROSTER = {}; RSP = {}; TEAMP = {};
    const ID2P = {};
    PS.players.forEach((pl, i) => { if (pl[3]) ID2P[pl[3]] = i; });
    const GROUP = pos => ({ QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', DE: 'DL', DT: 'DL', NT: 'DL', DL: 'DL', OLB: 'LB', ILB: 'LB', MLB: 'LB', LB: 'LB', CB: 'DB', S: 'DB', FS: 'DB', SS: 'DB', DB: 'DB', SAF: 'DB' }[pos] || 'OL');
    if (RS) {
      for (const [id, r] of Object.entries(RS.players)) {
        let p = ID2P[id];
        if (p == null) {                       // on a roster but no stats yet (backup, new signing)
          p = PS.players.length;
          PS.players.push([r[0], r[1], GROUP(r[1]), id]);
          ID2P[id] = p;
        }
        if (!PROF[p]) PROF[p] = { g: 0, sum: Array(NS).fill(0), team: r[2], last: 0, rows: {} };
        PROF[p].team = r[2];
        RSP[p] = { team: r[2], st: r[3], since: r[4], dpos: r[5], drank: r[6], injury: r[7] || '' };
        (TEAMP[r[2]] = TEAMP[r[2]] || []).push(p);
      }
    } else {
      for (const p in PROF) (TEAMP[PROF[p].team] = TEAMP[PROF[p].team] || []).push(+p);
    }
    // player ratings (scripts/update_player_ratings.py): overall 50-99 plus expected per-game stats from 3 seasons
    RT = {};
    if (RATE) {
      for (const [id, r] of Object.entries(RATE.players)) { const p = ID2P[id]; if (p != null) RT[p] = { ovr: r[0], grp: r[1], e: r[2] }; }
      const qbs = Object.values(RT).filter(r => r.grp === 'QB' && r.e[1] >= 15);
      const avg = f => qbs.reduce((n, r) => n + f(r.e), 0) / Math.max(1, qbs.length);
      QBLG = { cmp: avg(e => e[0] / e[1]), ypa: avg(e => e[2] / e[1]), int: avg(e => e[4] / e[1]) };
    }
    roleCache.clear();
    for (const k in recentCache) delete recentCache[k];
  }

  // ---------- Who can play: injury report, injured reserve, and (in a simulation) new injuries ----------
  let ROSTER = null, RSP = {}, TEAMP = {};
  const roleCache = new Map();
  const curWeek = () => { const g = SEAS[2026].G.find(x => !isFinal(x)); return g ? g.week : 19; };
  // health: { seed: null = most-likely outcome, or a random seed for a simulated world; sim: { p: [fromWeek, toWeek] }; v: version }
  const health = () => SEAS[2026].health || (SEAS[2026].health = { seed: null, sim: {}, v: 0 });
  const unif = (p, tag) => rngFor(health().seed + '|' + p + '|' + tag)();
  // Chance-based statuses resolve to one outcome per simulated world; with no simulation we use the most likely one.
  function avail(p, w) {
    const H = health();
    const sim = H.sim[p];
    if (sim && w >= sim[0] && w <= sim[1]) return false;
    const r = RSP[p];
    if (!r) return true;
    const IW = RS ? RS.injury_week : w;
    const rnd = H.seed != null;
    switch (r.st) {
      case 'Q': return w !== IW || (rnd ? unif(p, 'q') < 0.75 : true);
      case 'D': return w !== IW || (rnd ? unif(p, 'd') < 0.2 : false);
      case 'O':
        if (w <= IW) return false;
        if (w === IW + 1) return rnd ? unif(p, 'o') < 0.65 : true;
        return w > IW + 2 || (rnd ? unif(p, 'o') < 0.9 : true);
      case 'IR': case 'S': {
        const elig = r.since + 4;                    // reserve lists keep a player out at least 4 games
        const cw = curWeek();
        if (w < elig) return false;
        if (cw > elig + 2) {                         // eligible a while and still out: probably long-term
          if (!rnd) return false;
          let back = 99;
          for (let k = cw; k <= 18; k++) if (unif(p, 'irl' + k) < 0.12) { back = k; break; }
          return w >= back;
        }
        if (!rnd) return w >= elig + 1;
        if (unif(p, 'ir-season') < 0.25) return false;
        return w >= elig + Math.floor(-Math.log(1 - unif(p, 'ir')) / 0.6);
      }
      default: return true;
    }
  }
  const statusText = (p, w) => {
    const H = health(), sim = H.sim[p], r = RSP[p] || {};
    if (sim && w >= sim[0] && w <= sim[1]) return sim[1] >= 18 ? 'Hurt in sim (season)' : `Hurt in sim (back wk ${sim[1] + 1})`;
    return { Q: 'Questionable', D: 'Doubtful', O: 'Out', IR: 'Injured reserve', S: 'Reserve list' }[r.st] || 'Out';
  };

  // Lineup for a team in a given week: available players only, starters from the depth chart
  function roleFor(t, w) {
    const pool = (TEAMP[t] || []).filter(p => avail(p, w));
    const key = t + '|' + w + '|' + pool.join(',');
    if (roleCache.has(key)) return roleCache.get(key);
    const A = {};
    const lg = { QB: { att: 32, cmp: 21, py: 225, int: 0.8, sk: 2.4, car: 3, ry: 14 }, RB: { car: 8, ry: 34, tgt: 2, rec: 1.5, wy: 11 }, WR: { tgt: 3, rec: 2, wy: 25 }, TE: { tgt: 2.5, rec: 1.8, wy: 18 } };
    for (const p of pool) {
      const pr = PROF[p];
      // how good and how involved a player is: his rating's expected per-game numbers (3 seasons, regressed),
      // falling back to this season's averages
      A[p] = RT[p] ? Object.fromEntries(SK.map((k, i) => [k, RT[p].e[i]]))
        : pr && pr.g ? Object.fromEntries(SK.map((k, i) => [k, pr.sum[i] / pr.g])) : Object.fromEntries(SK.map(k => [k, 0]));
    }
    const grp = p => PS.players[p][2], pos = p => PS.players[p][1];
    const dr = p => (RSP[p] ? RSP[p].drank : 9);
    const dpos = p => (RSP[p] ? RSP[p].dpos : '');
    // Fullbacks block. Ratings built from a few games lean on the norm for regular running backs, which would hand
    // them 10 carries a game, so use what they've really done per team game this season instead.
    const tg = (TAVG[t] || {}).games || 0;
    const real = (p, k) => (PROF[p] && tg ? PROF[p].sum[SI[k]] / tg : 0);
    const isFB = p => (dpos(p) === 'FB' || (!dpos(p) && pos(p) === 'FB')) && real(p, 'car') < 3;
    const fbs = pool.filter(isFB);
    fbs.forEach(p => { for (const k of ['car', 'ry', 'rtd', 'tgt', 'rec', 'wy', 'wtd']) A[p][k] = real(p, k); });
    const fbCar = Object.fromEntries(fbs.map(p => [p, (real(p, 'car') * tg + 1) / (tg + 4)]));   // about one carry a season if he has none
    // starting QB: highest on the depth chart who can play
    const qbs = pool.filter(p => pos(p) === 'QB' || grp(p) === 'QB').sort((a, b) => dr(a) - dr(b) || A[b].att - A[a].att);
    const qb = qbs[0];
    const starterQB = (TEAMP[t] || []).filter(p => pos(p) === 'QB').sort((a, b) => dr(a) - dr(b))[0];
    if (qb != null && !(A[qb].att >= 5)) Object.assign(A[qb], RT[qb] ? { att: lg.QB.att, cmp: lg.QB.att * RT[qb].e[0] / Math.max(1, RT[qb].e[1]) || lg.QB.cmp } : lg.QB);   // backup pressed into a start
    // current roles from the depth chart (two-deep on defense); players without a depth spot need recent snaps
    const recent = recentFor(t);
    const inRole = (p, lim) => (RSP[p] && RSP[p].dpos ? dr(p) <= lim : recent.has(p));
    const rbs = pool.filter(p => ['RB', 'FB'].includes(pos(p)) && !isFB(p) && inRole(p, 3));
    rbs.forEach(p => { if (!A[p].car && dr(p) <= 2) Object.assign(A[p], { car: lg.RB.car / dr(p), ry: lg.RB.ry / dr(p), tgt: 1.5, rec: 1.1, wy: 8 }); });
    const rushers = [...rbs.filter(p => A[p].car >= 1 || dr(p) <= 2), ...pool.filter(p => !['RB', 'FB', 'QB'].includes(pos(p)) && !isFB(p) && A[p].car >= 1.5)]
      .sort((a, b) => A[b].car - A[a].car).slice(0, 4);
    const pass = pool.filter(p => (pos(p) === 'WR' && inRole(p, 5)) || (pos(p) === 'TE' && inRole(p, 2)) || (['RB', 'FB'].includes(pos(p)) && inRole(p, 2)));
    pass.forEach(p => { if (!A[p].tgt && ((pos(p) === 'WR' && dr(p) <= 3) || (pos(p) === 'TE' && dr(p) <= 1))) Object.assign(A[p], pos(p) === 'WR' ? { tgt: lg.WR.tgt * (4 - dr(p)) / 2, rec: lg.WR.rec, wy: lg.WR.wy } : lg.TE); });
    const recv = pass.filter(p => A[p].tgt >= 0.5).sort((a, b) => A[b].tgt - A[a].tgt).slice(0, 8);
    const defn = pool.filter(p => ['DL', 'LB', 'DB'].includes(grp(p)) || ['DE', 'DT', 'NT', 'OLB', 'ILB', 'MLB', 'LB', 'CB', 'S', 'FS', 'SS'].includes(pos(p)));
    defn.forEach(p => { if (!A[p].tkl && dr(p) === 1) A[p].tkl = 3; });
    const def = [...defn.filter(p => inRole(p, 2) || A[p].tkl >= 2), ...pool.filter(p => !defn.includes(p) && A[p].tkl >= 0.8 && recent.has(p))]
      .filter(p => A[p].tkl >= 0.3).sort((a, b) => A[b].tkl - A[a].tkl).slice(0, 21);
    // Each player's share of the team, pulled toward what's normal for his depth rank over the last 20 years.
    const ta = TAVG[t] || {};
    const W = {};
    const K = RATE ? { tgt: 3, car: 3, tkl: 3, dsk: 4, dint: 6, pd: 4 } : { tgt: 6, car: 6, tkl: 6, dsk: 8, dint: 12, pd: 8 };
    for (const k of Object.keys(K)) {
      const pl = k === 'tgt' ? recv : k === 'car' ? rushers : def;
      const tot = ta[k] || 0;
      const ranked = pl.map(p => [p, tot > 0 ? A[p][k] / tot : 0]).sort((a, b) => b[1] - a[1]);
      W[k] = {};
      ranked.forEach(([p, sh], i) => {
        const prior = SHARES && SHARES[k] ? (SHARES[k][i] != null ? SHARES[k][i] : SHARES[k][SHARES[k].length - 1] * 0.5) : sh;
        const n = RT[p] ? 12 : PROF[p] ? PROF[p].g : 0;     // ratings are already regressed, so trust them like a full sample
        W[k][p] = Math.max(0.002, (n * sh + K[k] * prior) / (n + K[k]));
      });
    }
    const E = {};
    for (const p of new Set([...recv, ...rushers, ...fbs])) {
      if (RT[p]) {
        const e = RT[p].e;
        E[p] = { ypr: e[9] > 0.05 ? e[11] / e[9] : 9, ypc: e[6] > 0.05 ? e[7] / e[6] : 4.3, cr: e[10] > 0.05 ? e[9] / e[10] : 0.65 };
        continue;
      }
      const sm = PROF[p] ? PROF[p].sum : Array(NS).fill(0);
      const ypr0 = pos(p) === 'RB' ? 7.8 : pos(p) === 'TE' ? 10.6 : 12.6;
      const ypc0 = pos(p) === 'QB' ? 5.6 : 4.3;
      const cr0 = pos(p) === 'RB' ? 0.78 : pos(p) === 'TE' ? 0.7 : 0.63;
      E[p] = { ypr: (sm[SI.wy] + 25 * ypr0) / (sm[SI.rec] + 25), ypc: (sm[SI.ry] + 60 * ypc0) / (sm[SI.car] + 60), cr: (sm[SI.rec] + 30 * cr0) / (sm[SI.tgt] + 30) };
    }
    const role = { qb, backupQB: qb != null && starterQB != null && qb !== starterQB, rushers, fbs, fbCar, recv, def, A, W, E };
    roleCache.set(key, role);
    return role;
  }

  // players who appeared for a team in its last 3 games
  const recentCache = {};
  function recentFor(t) {
    if (recentCache[t]) return recentCache[t];
    const gids = Object.keys(PS.games).filter(gid => PS.games[gid].some(r => r[1] === t)).sort((a, b) => +b.split('_')[1] - +a.split('_')[1]).slice(0, 3);
    return (recentCache[t] = new Set(gids.flatMap(gid => PS.games[gid].filter(r => r[1] === t).map(r => r[0]))));
  }

  // Point value of starters (depth chart #1) for adjusting lines when they miss games
  const VAL = { QB: 6, RB: 0.5, WR: 0.8, TE: 0.4, LT: 0.4, RT: 0.25, LG: 0.2, RG: 0.2, C: 0.25, LDE: 0.5, RDE: 0.5, DE: 0.5, EDGE: 0.5, LOLB: 0.4, ROLB: 0.4, OLB: 0.4, DT: 0.3, LDT: 0.3, RDT: 0.3, NT: 0.2, MLB: 0.3, WLB: 0.2, SLB: 0.2, ILB: 0.25, LILB: 0.25, RILB: 0.25, LCB: 0.45, RCB: 0.45, CB: 0.45, NB: 0.2, FS: 0.3, SS: 0.3, S: 0.3 };
  function teamHealth(t, w) {
    let v = 0;
    for (const p of TEAMP[t] || []) {
      const r = RSP[p];
      if (!r) continue;
      let base = r.drank === 1 ? VAL[r.dpos] : (r.dpos === 'WR' && r.drank === 2 ? 0.5 : 0);
      if (!base || avail(p, w)) continue;
      // better players are worth more; for a QB it's the drop-off to whoever replaces him
      if (r.dpos === 'QB' && RT[p]) {
        const sub = (TEAMP[t] || []).filter(q => q !== p && PS.players[q][1] === 'QB' && avail(q, w)).sort((a, b) => (RSP[a] ? RSP[a].drank : 9) - (RSP[b] ? RSP[b].drank : 9))[0];
        const subO = sub != null && RT[sub] ? RT[sub].ovr : 55;
        base = clamp(1.5 + (RT[p].ovr - subO) * 0.15, 1, 9);
      } else if (RT[p]) base *= clamp((RT[p].ovr - 55) / 30, 0.3, 1.5);
      v += base;
    }
    return v;
  }
  // Lines already price in this week's real injury news. For later weeks we adjust for players coming back
  // or getting hurt, compared with who's out right now.
  function lineAdj(g) {
    if (cur !== 2026 || !RS || !PS) return 0;
    const cw = curWeek();
    const d = t => teamHealth(t, cw) - teamHealth(t, g.week);       // + means healthier than now
    return clamp(d(g.home) - d(g.away), -12, 12);
  }

  function rngFor(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  const poisson = (rng, l) => { let k = 0, p = 1; const L = Math.exp(-Math.max(0, l)); do { k++; p *= rng(); } while (p > L); return k - 1; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function split(total, weights) {            // whole numbers that add up to total
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    const raw = weights.map(w => total * w / sum);
    const out = raw.map(Math.floor);
    let left = total - out.reduce((a, b) => a + b, 0);
    raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
    return out;
  }
  function pickOne(rng, items, weights) {
    const sum = weights.reduce((a, b) => a + b, 0); let r = rng() * sum;
    for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }

  // Real team box scores (2024–2026) to build projections from; see scripts/build_box_templates.py
  // Row: [pts, opp, att, cmp, py, ptd, int, sacked, car, ry, rtd, tackles by other defense, PD by other defense]
  let TPL = null, LEAGUE = null, SHARES = null, RS = null, RATE = null, RT = {}, QBLG = null;
  // Calibrated against 20 seasons (2006–2025) of real games: how often 300-yard passers, 100-yard rushers and
  // receivers, 2-sack and 10-tackle games happen, and how spread out real scores are around the betting line.
  const TUNE = { tgtNoise: 5, ydNoise: 3.5, tklNoise: 22, tgtPow: 1.05, carPow: 1.4, tklPow: 1.38, skPow: 1.7, intPow: 2, mSig: 3000, tSig: 4000 };
  const gamma = (rng, k) => { let x = 0; for (let i = 0; i < k; i++) x -= Math.log(1 - rng()); return x / k; };   // mean-1 noise
  function pickTemplate(rng, pts, opp) {
    const won = Math.sign(pts - opp);
    for (const [dp, dop] of [[1, 6], [2, 10], [3, 14], [5, 99], [99, 99]]) {
      const c = TPL.filter(r => Math.abs(r[0] - pts) <= dp && Math.abs(r[1] - opp) <= dop && Math.sign(r[0] - r[1]) === won);
      if (c.length >= 12 || dp === 99) {
        const pool = c.length ? c : TPL;
        return pool[Math.floor(rng() * pool.length)];
      }
    }
  }
  function teamFactor(t, k) {     // how this team compares to the league on a stat, softened
    const ta = TAVG[t];
    if (!ta || !LEAGUE || !LEAGUE[k]) return 1;
    return clamp(Math.pow(ta[k] / LEAGUE[k], 0.6), 0.8, 1.25);
  }

  function offense(rng, t, pts, oppPts, w) {
    const R = roleFor(t, w), A = R.A;
    const out = new Map();
    const row = p => { if (!out.has(p)) out.set(p, Array(NS).fill(0)); return out.get(p); };
    const tp = TPL ? pickTemplate(rng, pts, oppPts) : [pts, oppPts, 33, 21, 225, 1, 1, 2, 27, 115, 1, 63, 5];
    // team totals from a real game, nudged toward how this team actually plays
    const att = Math.max(10, Math.round(tp[2] * teamFactor(t, 'att')));
    // the quarterback drives the passing game: his rating sets completion rate, yards per attempt and interceptions
    const qe = R.qb != null && RT[R.qb] && QBLG ? RT[R.qb].e : null;
    const qCmp = qe && qe[1] > 0 ? clamp(Math.pow((qe[0] / qe[1]) / QBLG.cmp, 0.9), 0.85, 1.12) : clamp(Math.pow(((TAVG[t] || {}).cmp / Math.max(1, (TAVG[t] || {}).att)) / (LEAGUE.cmp / LEAGUE.att) || 1, 0.6), 0.9, 1.1);
    const qYpa = qe && qe[1] > 0 ? clamp(Math.pow((qe[2] / qe[1]) / QBLG.ypa, 0.9), 0.78, 1.2) : teamFactor(t, 'ypc') * (R.backupQB ? 0.9 : 1);
    const cmp = clamp(Math.round(att * (tp[3] / Math.max(1, tp[2])) * qCmp), 4, att);
    const py = Math.round(att * (tp[4] / Math.max(1, tp[2])) * qYpa);
    const qInt = qe && qe[1] > 0 ? (qe[4] / qe[1]) / QBLG.int : 1;
    const ptd = tp[5], sacked = tp[7];
    const ints = Math.max(0, tp[6] + (qInt > 1.25 && rng() < Math.min(0.6, (qInt - 1) * 0.5) ? 1 : 0) - (qInt < 0.75 && tp[6] > 0 && rng() < (1 - qInt) * 0.6 ? 1 : 0));
    const car = Math.max(8, Math.round(tp[8] * teamFactor(t, 'car')));
    const ry = Math.round(tp[9] * (car / Math.max(1, tp[8])) * teamFactor(t, 'ypr'));
    const rtd = tp[10];
    if (R.qb != null) { const q = row(R.qb); q[SI.cmp] = cmp; q[SI.att] = att; q[SI.py] = py; q[SI.ptd] = ptd; q[SI.int] = ints; q[SI.sk] = sacked; }
    // rushing: the QB's scrambles count too
    const rushers = [...new Set([...(R.qb != null && A[R.qb].car > 0.5 ? [R.qb] : []), ...R.rushers])];
    if (rushers.length) {
      // a fullback gets the odd carry; everyone else splits the rest
      let left = car;
      const fbCars = R.fbs.map(p => { const n = Math.min(left, 4, poisson(rng, R.fbCar[p])); left -= n; return n; });
      const cars = split(left, rushers.map(p => Math.pow(R.W.car[p] != null ? R.W.car[p] : Math.max(0.02, A[p].car / 30), TUNE.carPow) * (p === R.qb ? 1.25 : 1) * gamma(rng, 4)));
      rushers.push(...R.fbs); cars.push(...fbCars);
      const yw = rushers.map((p, i) => cars[i] * (R.E[p] ? R.E[p].ypc : 4.3) * gamma(rng, 2));
      const yds = ry >= 0 ? split(ry, yw) : split(-ry, yw).map(x => -x);
      rushers.forEach((p, i) => { if (cars[i] > 0) { const r = row(p); r[SI.car] = cars[i]; r[SI.ry] = yds[i]; } });
      const live = rushers.filter((p, i) => cars[i] > 0);
      for (let k = 0; k < rtd && live.length; k++) row(pickOne(rng, live, live.map(p => out.get(p)[SI.car] + (p === R.qb ? 2 : 0))))[SI.rtd]++;
    }
    // receiving adds up to the passing line; the top target usually gets a big share, like real games
    const rec = R.recv;
    if (rec.length) {
      const tw = rec.map(p => Math.pow(R.W.tgt[p], TUNE.tgtPow) * gamma(rng, TUNE.tgtNoise));
      const tgts = split(Math.max(cmp, Math.round(att * 0.95)), tw);
      const recs = split(cmp, tgts.map((x, i) => x * clamp(R.E[rec[i]].cr, 0.45, 0.9) + 0.001));
      recs.forEach((r2, i) => { if (tgts[i] < r2) tgts[i] = r2; });
      const yw = rec.map((p, i) => recs[i] * R.E[p].ypr * gamma(rng, TUNE.ydNoise));
      const yds = split(py, yw);
      rec.forEach((p, i) => { if (tgts[i] > 0) { const r = row(p); r[SI.rec] = recs[i]; r[SI.tgt] = tgts[i]; r[SI.wy] = yds[i]; } });
      const catchers = rec.filter((p, i) => recs[i] > 0);
      for (let k = 0; k < ptd && catchers.length; k++) row(pickOne(rng, catchers, catchers.map(p => out.get(p)[SI.wy] + 15)))[SI.wtd]++;
    }
    return { out, att, cmp, car, sacked, ints, tkl: tp[11], pd: tp[12] };
  }

  function defense(rng, t, opp, out, w) {
    const R = roleFor(t, w), A = R.A, d = R.def;
    if (!d.length) return;
    const row = p => { if (!out.has(p)) out.set(p, Array(NS).fill(0)); return out.get(p); };
    // tackles: the real total from the template, spread over ~20 players like a real game (starters plus special teams)
    const tk = split(opp.tkl, d.map(p => Math.pow(R.W.tkl[p] || 0.002, TUNE.tklPow) * gamma(rng, TUNE.tklNoise)));
    d.forEach((p, i) => { if (tk[i] > 0) row(p)[SI.tkl] = tk[i]; });
    const sw = d.map(p => Math.pow((R.W.dsk[p] || 0) + (PS.players[p][2] === 'DB' ? 0.005 : 0.02), TUNE.skPow));
    for (let k = 0; k < opp.sacked; k++) {
      const a1 = pickOne(rng, d, sw);
      if (rng() < 0.11 && d.length > 1) {          // a shared sack: half each
        let a2 = a1;
        for (let n = 0; n < 6 && a2 === a1; n++) a2 = pickOne(rng, d, sw);
        if (a2 !== a1) { row(a1)[SI.dsk] += 0.5; row(a2)[SI.dsk] += 0.5; continue; }
      }
      row(a1)[SI.dsk]++;
    }
    const iw = d.map(p => Math.pow((R.W.dint[p] || 0) + (PS.players[p][2] === 'DB' ? 0.04 : 0.004), TUNE.intPow));
    for (let k = 0; k < opp.ints; k++) row(pickOne(rng, d, iw))[SI.dint]++;
    const pds = Math.max(opp.ints, opp.pd);
    for (let k = 0; k < pds; k++) row(pickOne(rng, d, d.map(p => (R.W.pd[p] || 0) + (PS.players[p][2] === 'DB' ? 0.03 : 0.003))))[SI.pd]++;
  }

  // Box score for a game: real stats if it's been played, otherwise a projection that fits your pick
  function boxFor(g) {
    if (!PS) return null;
    if (isFinal(g)) {
      const rows = PS.games[g.id];
      if (!rows) return null;
      const b = { real: true, teams: { [g.away]: new Map(), [g.home]: new Map() } };
      rows.forEach(r => { if (b.teams[r[1]]) b.teams[r[1]].set(r[0], vals(r)); });
      return b;
    }
    const s26 = SEAS[2026];
    const r = s26.picks[g.i];
    if (!r) return null;
    let sc = s26.scores[g.i];
    if (!sc || sc[0] == null || sc[1] == null) sc = r === 'h' ? [17, 24] : r === 'a' ? [24, 17] : [20, 20];
    const key = g.i + '|' + sc[0] + '|' + sc[1] + '|' + health().v;
    let base = projCache.get(key);
    if (!base) { base = project(g, sc); projCache.set(key, base); }
    const ed = s26.box[g.i] || {};
    const teams = {};
    for (const t of [g.away, g.home]) {
      teams[t] = new Map();
      base[t].forEach((v, p) => {
        const e = ed[p];
        teams[t].set(p, e ? v.map((x, i) => (e[i] != null ? e[i] : x)) : v);
      });
    }
    return { real: false, edited: Object.keys(ed).length > 0, teams };
  }


  // Box score edits stay consistent: passing = receiving, a defense's sacks/INTs = the other QB's.
  function editBox(gi, p, k, v) {
    const g = SEAS[2026].G[gi];
    const box = SEAS[2026].box;
    const set = (pl, key, val) => {
      box[gi] = box[gi] || {};
      box[gi][pl] = box[gi][pl] || {};
      box[gi][pl][key] = val;
    };
    set(p, k, v);
    const b = boxFor(g);
    if (!b || b.real) return;
    const t = b.teams[g.home].has(p) ? g.home : g.away, o = t === g.home ? g.away : g.home;
    const mine = b.teams[t], theirs = b.teams[o];
    const qbOf = m => { let best = null; m.forEach((x, pl) => { if (best == null || x[SI.att] > m.get(best)[SI.att]) best = pl; }); return best != null && m.get(best)[SI.att] > 0 ? best : null; };
    const sum = (m, key, only) => { let n = 0; m.forEach((x, pl) => { if (!only || only(pl)) n += x[key]; }); return n; };
    const receivers = m => [...m.keys()].filter(pl => m.get(pl)[SI.tgt] > 0 || m.get(pl)[SI.rec] > 0);
    const defenders = m => [...m.keys()].filter(pl => isDef(pl) || m.get(pl)[SI.tkl] > 0);
    const spread = (m, players, key, total, weightKey) => {   // split a team total over players, keeping their shares
      if (!players.length) return;
      let w = players.map(pl => Math.max(0, m.get(pl)[key]));
      if (!w.some(x => x > 0)) w = players.map(pl => Math.max(0.1, m.get(pl)[weightKey]));
      if (total < 0) { const pos = split(-total, w); players.forEach((pl, i) => set(pl, key, -pos[i])); return; }
      const parts = split(Math.round(total), w);
      players.forEach((pl, i) => set(pl, key, parts[i]));
    };
    const qb = qbOf(mine), oqb = qbOf(theirs);
    const R = { [SI.rec]: SI.cmp, [SI.wy]: SI.py, [SI.wtd]: SI.ptd };
    const Q = { [SI.cmp]: SI.rec, [SI.py]: SI.wy, [SI.ptd]: SI.wtd };
    if (R[k] != null && qb != null) {
      // a receiver changed: the QB's line follows
      set(qb, R[k], sum(mine, k, pl => receivers(mine).includes(pl)));
      if (k === SI.rec) {
        if (mine.get(p)[SI.tgt] < v) set(p, SI.tgt, v);
        const cmp = box[gi][qb][SI.cmp];
        if (mine.get(qb)[SI.att] < cmp) set(qb, SI.att, cmp);
      }
    } else if (Q[k] != null && p === qb) {
      // the QB's line changed: spread the difference over his receivers
      const rec = receivers(mine);
      spread(mine, rec, Q[k], v, SI.tgt);
      if (k === SI.cmp) {
        rec.forEach(pl => { const r = box[gi] && box[gi][pl] && box[gi][pl][SI.rec] != null ? box[gi][pl][SI.rec] : mine.get(pl)[SI.rec]; if (mine.get(pl)[SI.tgt] < r) set(pl, SI.tgt, r); });
        if (mine.get(qb)[SI.att] < v) set(qb, SI.att, v);
      }
    } else if (k === SI.att && p === qb && v < mine.get(qb)[SI.cmp]) {
      set(qb, SI.cmp, v);
      spread(mine, receivers(mine), SI.rec, v, SI.tgt);
    } else if (k === SI.tgt && v < mine.get(p)[SI.rec]) {
      set(p, SI.tgt, mine.get(p)[SI.rec]);
    } else if (k === SI.dsk && oqb != null) {
      set(oqb, SI.sk, sum(mine, SI.dsk, pl => defenders(mine).includes(pl)));
    } else if (k === SI.dint && oqb != null) {
      set(oqb, SI.int, sum(mine, SI.dint, pl => defenders(mine).includes(pl)));
    } else if (k === SI.sk && p === qb) {
      spread(theirs, defenders(theirs), SI.dsk, v, SI.tkl);
    } else if (k === SI.int && p === qb) {
      spread(theirs, defenders(theirs), SI.dint, v, SI.pd);
    }
  }

  function project(g, sc) {
    const key = g.i + '|' + sc[0] + '|' + sc[1];
    const rng = rngFor(g.id + key);
    const ho = offense(rng, g.home, sc[1], sc[0], g.week), ao = offense(rng, g.away, sc[0], sc[1], g.week);
    defense(rng, g.home, ao, ho.out, g.week);
    defense(rng, g.away, ho, ao.out, g.week);
    return { [g.home]: ho.out, [g.away]: ao.out };
  }

  function renderBox(g) {
    if (!PS) return '<div class="pp-box"><p class="pp-note">Loading player stats…</p></div>';
    const b = boxFor(g);
    if (!b) return `<div class="pp-box"><p class="pp-box-empty">${isFinal(g) ? 'No box score for this game yet.' : 'Pick a winner or type in a score, and a box score fills in here that you can edit.'}</p></div>`;
    const cell = (p, v, k) => {
      const x = v[SI[k]];
      if (b.real) return `<td>${x}</td>`;
      const half = k === 'tkl' || k === 'dsk';
      const neg = k === 'py' || k === 'ry' || k === 'wy';
      return `<td><input class="pp-bx" type="number" inputmode="decimal" ${neg ? '' : 'min="0"'} step="${half ? '0.5' : '1'}" value="${x}" data-bx="${g.i}.${p}.${SI[k]}" aria-label="${esc(PS.players[p][0])} ${k}"></td>`;
    };
    const name = p => `<td class="pp-pn">${RT[p] ? `<span class="pp-ovr${RT[p].ovr >= 90 ? ' elite' : RT[p].ovr >= 80 ? ' good' : ''}" title="Player rating (50-99), from his last three seasons">${RT[p].ovr}</span>` : ''}<b>${esc(PS.players[p][0])}</b><small>${esc(PS.players[p][1] || '')}</small></td>`;
    const sect = (rows, title, cols, keys, has, sortK) => {
      const list = [...rows].filter(([, v]) => has(v)).sort((a, b2) => b2[1][SI[sortK]] - a[1][SI[sortK]]);
      if (!list.length) return '';
      return `<table class="pp-bt-tbl"><thead><tr><th>${title}</th>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>
        ${list.map(([p, v]) => `<tr>${name(p)}${keys.map(k => cell(p, v, k)).join('')}</tr>`).join('')}</tbody></table>`;
    };
    const team = t => {
      const rows = b.teams[t];
      return `<div class="pp-box-team"><h4>${badge(t, 'xs')} ${esc(T[t].city)} ${esc(T[t].name)}</h4>
        ${sect(rows, 'Passing', ['CMP', 'ATT', 'YDS', 'TD', 'INT', 'SCK'], ['cmp', 'att', 'py', 'ptd', 'int', 'sk'], v => v[SI.att] > 0, 'att')}
        ${sect(rows, 'Rushing', ['CAR', 'YDS', 'TD'], ['car', 'ry', 'rtd'], v => v[SI.car] > 0, 'car')}
        ${sect(rows, 'Receiving', ['REC', 'TGT', 'YDS', 'TD'], ['rec', 'tgt', 'wy', 'wtd'], v => v[SI.rec] > 0 || v[SI.tgt] > 0, 'wy')}
        ${sect(rows, 'Defense', ['TKL', 'SACK', 'INT', 'PD'], ['tkl', 'dsk', 'dint', 'pd'], v => v[SI.tkl] + v[SI.dsk] + v[SI.dint] + v[SI.pd] > 0, 'tkl')}
      </div>`;
    };
    const out = b.real ? '' : [g.away, g.home].map(t => {
      const missing = notable(t).filter(p => !avail(p, g.week));
      return missing.length ? `<p class="pp-out"><b>${t} not playing:</b> ${missing.map(p => `${esc(PS.players[p][0])} <small>(${esc(statusText(p, g.week))}${RSP[p] && RSP[p].injury && !(health().sim[p]) ? ', ' + esc(RSP[p].injury.toLowerCase()) : ''})</small>`).join(', ')}</p>` : '';
    }).join('');
    return `<div class="pp-box">
      ${out}
      <div class="pp-box-head"><span>${b.real ? 'Box score · real stats' : 'Projected box score · click any number to change it · passing and receiving, sacks and interceptions stay matched'}</span>
        ${!b.real && b.edited ? `<button class="pp-btn pp-btn-quiet pp-btn-sm" data-act="box-reset" data-g="${g.i}">Undo my edits</button>` : ''}</div>
      <div class="pp-box-teams">${team(g.away)}${team(g.home)}</div></div>`;
  }

  // Players worth listing when they're out: starters/second-stringers, or anyone with real playing time
  function notable(t) {
    return (TEAMP[t] || []).filter(p => {
      const r = RSP[p] || {}, pr = PROF[p] || {};
      const skill = ['QB', 'RB', 'WR', 'TE'].includes(PS.players[p][1]);
      return (r.drank === 1 && VAL[r.dpos]) || (skill && r.drank <= 2) || (pr.g >= 3 && (pr.sum[SI.att] + pr.sum[SI.car] + pr.sum[SI.tgt] + pr.sum[SI.tkl]) / pr.g >= 4);
    });
  }
  function renderInjuries() {
    if (!PS || !RS) return '<p class="pp-note">Loading rosters…</p>';
    const cw = curWeek();
    const rows = [];
    for (const t of ABBRS) {
      for (const p of notable(t)) {
        let first = null;
        for (let w = cw; w <= 18; w++) if (!avail(p, w)) { first = w; break; }
        if (first == null) continue;
        let back = null;
        for (let w = first; w <= 18; w++) if (avail(p, w)) { back = w; break; }
        rows.push({ t, p, first, back });
      }
    }
    const simWorld = health().seed != null;
    rows.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0) || a.first - b.first);
    return `<p class="pp-note pp-inj-note">${simWorld ? 'This simulated season: real injury news played out one possible way, plus new injuries along the way. Run Simulate again for a different version.' : 'Real injury report and reserve lists, using the most likely outcome: questionable players play, doubtful and out players sit this week, injured reserve players return a week after they are eligible. Simulate the rest to roll the dice instead, including new injuries.'}</p>
      <div class="pp-tblcard"><div class="pp-scroll"><table class="pp-tbl pp-inj">
      <thead><tr><th>Team</th><th>Player</th><th>Pos</th><th>Status</th><th>Misses</th><th>Back</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="${health().sim[r.p] ? 'pp-simhurt' : ''}"><td class="pp-tcell">${badge(r.t, 'xs')}<b>${r.t}</b></td><td class="pp-pn"><b>${esc(PS.players[r.p][0])}</b></td><td>${esc((RSP[r.p] || {}).dpos || PS.players[r.p][1])}</td>
        <td class="pp-status">${esc(statusText(r.p, r.first))}${RSP[r.p] && RSP[r.p].injury && !health().sim[r.p] ? ' · ' + esc(RSP[r.p].injury) : ''}</td>
        <td>${r.first === cw ? 'This week' : 'From wk ' + r.first}</td><td>${r.back ? 'Wk ' + r.back : 'Season'}</td></tr>`).join('')}
      </tbody></table></div></div>`;
  }

  // Season totals: real games plus (optionally) your picked games
  function leaders(withPicks) {
    const tot = new Map();
    for (const g of SEAS[2026].G) {
      if (!isFinal(g) && !(withPicks && SEAS[2026].picks[g.i])) continue;
      const b = boxFor(g);
      if (!b) continue;
      for (const t in b.teams) b.teams[t].forEach((v, p) => {
        const cur0 = tot.get(p) || { v: Array(NS).fill(0), team: t };
        v.forEach((x, i) => { cur0.v[i] += x; });
        cur0.team = PROF && PROF[p] ? PROF[p].team : t;
        tot.set(p, cur0);
      });
    }
    return tot;
  }
  // Every player's totals for one team (a traded player's stats stay with the team he got them for)
  function teamTotals(team, withPicks) {
    const tot = new Map();
    let games = 0;
    for (const g of SEAS[2026].G) {
      if (g.home !== team && g.away !== team) continue;
      if (!isFinal(g) && !(withPicks && SEAS[2026].picks[g.i])) continue;
      const b = boxFor(g);
      if (!b || !b.teams[team]) continue;
      games++;
      b.teams[team].forEach((v, p) => {
        const o = tot.get(p) || { v: Array(NS).fill(0), gp: { pass: 0, rush: 0, rec: 0, def: 0 } };
        v.forEach((x, i) => { o.v[i] += x; });
        if (v[SI.att] > 0) o.gp.pass++;
        if (v[SI.car] > 0) o.gp.rush++;
        if (v[SI.rec] > 0 || v[SI.tgt] > 0) o.gp.rec++;
        if (v[SI.tkl] + v[SI.dsk] + v[SI.dint] + v[SI.pd] > 0) o.gp.def++;
        tot.set(p, o);
      });
    }
    return { tot, games };
  }
  function renderTeamStats(st) {
    if (!PS) return '<p class="pp-note">Loading player stats…</p>';
    const t = view.teamSel = view.teamSel && T[view.teamSel] ? view.teamSel : st.seeds.AFC[0];
    const { tot, games } = teamTotals(t, view.leadPicks);
    const rows = [...tot.entries()];
    const f1 = x => (Number.isInteger(x) ? x : x.toFixed(1));
    const ratio = (a, b2, d = 1) => (b2 > 0 ? (a / b2).toFixed(d) : '–');
    const who = p => `<td class="pp-pn">${RT[p] ? `<span class="pp-ovr${RT[p].ovr >= 90 ? ' elite' : RT[p].ovr >= 80 ? ' good' : ''}">${RT[p].ovr}</span>` : ''}<b>${esc(PS.players[p][0])}</b><small>${esc(PS.players[p][1] || '')}</small></td>`;
    const table = (title, cols, has, sortK, cells, totalCells, gk) => {
      const list = rows.filter(([, o]) => has(o.v)).sort((a, b) => b[1].v[SI[sortK]] - a[1].v[SI[sortK]]);
      if (!list.length) return '';
      const sum = Array(NS).fill(0);
      list.forEach(([, o]) => o.v.forEach((x, i) => { sum[i] += x; }));
      return `<div class="pp-tblcard"><h3>${title}</h3><div class="pp-scroll"><table class="pp-tbl pp-ts">
        <thead><tr><th>Player</th><th>GP</th>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>
        ${list.map(([p, o]) => `<tr>${who(p)}<td>${o.gp[gk]}</td>${cells(o.v).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}
        <tr class="pp-ts-total"><td class="pp-pn"><b>Team</b></td><td>${games}</td>${totalCells(sum).map(c => `<td>${c}</td>`).join('')}</tr>
        </tbody></table></div></div>`;
    };
    const opts = DIVS.flatMap(d => CONFS.map(c => [c, d])).sort().map(([c, d]) => `<optgroup label="${c} ${d}">${ABBRS.filter(a => T[a].conf === c && T[a].div === d).map(a => `<option value="${a}"${a === t ? ' selected' : ''}>${esc(T[a].city)} ${esc(T[a].name)}</option>`).join('')}</optgroup>`).join('');
    const s0 = st.S[t];
    return `<div class="pp-lead-top pp-ts-top">
        <label class="pp-ts-pick">${badge(t, 'sm')}<select data-team-sel aria-label="Team">${opts}</select></label>
        <span class="pp-ts-rec">${recStr(s0.rec)} · ${T[t].conf} ${T[t].div}${st.seeds[T[t].conf].includes(t) ? ` · #${st.seeds[T[t].conf].indexOf(t) + 1} seed` : ''}</span>
        <label class="pp-check"><input type="checkbox" data-act="lead-picks" ${view.leadPicks ? 'checked' : ''}> Include my picked games</label>
      </div>
      <p class="pp-note pp-ts-note">${view.leadPicks ? `${games} game${games === 1 ? '' : 's'}: real stats plus box scores from your picks.` : `${games} real game${games === 1 ? '' : 's'} so far.`} GP is games with a stat in that section.</p>
      <div class="pp-ts-grid">
      ${table('Passing', ['CMP', 'ATT', 'PCT', 'YDS', 'Y/A', 'TD', 'INT', 'SCK'], v => v[SI.att] > 0, 'py',
        v => [v[SI.cmp], v[SI.att], ratio(v[SI.cmp] * 100, v[SI.att]), v[SI.py].toLocaleString(), ratio(v[SI.py], v[SI.att]), v[SI.ptd], v[SI.int], v[SI.sk]],
        v => [v[SI.cmp], v[SI.att], ratio(v[SI.cmp] * 100, v[SI.att]), v[SI.py].toLocaleString(), ratio(v[SI.py], v[SI.att]), v[SI.ptd], v[SI.int], v[SI.sk]], 'pass')}
      ${table('Rushing', ['CAR', 'YDS', 'AVG', 'TD'], v => v[SI.car] > 0, 'ry',
        v => [v[SI.car], v[SI.ry].toLocaleString(), ratio(v[SI.ry], v[SI.car]), v[SI.rtd]],
        v => [v[SI.car], v[SI.ry].toLocaleString(), ratio(v[SI.ry], v[SI.car]), v[SI.rtd]], 'rush')}
      ${table('Receiving', ['REC', 'TGT', 'YDS', 'AVG', 'TD'], v => v[SI.rec] > 0 || v[SI.tgt] > 0, 'wy',
        v => [v[SI.rec], v[SI.tgt], v[SI.wy].toLocaleString(), ratio(v[SI.wy], v[SI.rec]), v[SI.wtd]],
        v => [v[SI.rec], v[SI.tgt], v[SI.wy].toLocaleString(), ratio(v[SI.wy], v[SI.rec]), v[SI.wtd]], 'rec')}
      ${table('Defense', ['TKL', 'SACK', 'INT', 'PD'], v => v[SI.tkl] + v[SI.dsk] + v[SI.dint] + v[SI.pd] > 0, 'tkl',
        v => [f1(v[SI.tkl]), f1(v[SI.dsk]), v[SI.dint], v[SI.pd]],
        v => [f1(v[SI.tkl]), f1(v[SI.dsk]), v[SI.dint], v[SI.pd]], 'def')}
      </div>`;
  }

  function renderLeaders() {
    if (!PS) return '<p class="pp-note">Loading player stats…</p>';
    const tot = leaders(view.leadPicks);
    const cats = [['py', 'Passing yards'], ['ptd', 'Passing TDs'], ['ry', 'Rushing yards'], ['rtd', 'Rushing TDs'], ['wy', 'Receiving yards'],
      ['rec', 'Receptions'], ['wtd', 'Receiving TDs'], ['dsk', 'Sacks'], ['tkl', 'Tackles'], ['dint', 'Interceptions']];
    const fmt = x => Number.isInteger(x) ? x.toLocaleString() : x.toFixed(1);
    return `<div class="pp-lead-top"><label class="pp-check"><input type="checkbox" data-act="lead-picks" ${view.leadPicks ? 'checked' : ''}> Include my picked games</label>
      <span class="pp-note">${view.leadPicks ? 'Real stats plus the box scores from games you picked.' : 'Real games only.'}</span></div>
      <div class="pp-leadgrid">${cats.map(([k, label]) => {
        const top = [...tot.entries()].filter(([, o]) => o.v[SI[k]] > 0).sort((a, b) => b[1].v[SI[k]] - a[1].v[SI[k]]).slice(0, 10);
        return `<div class="pp-tblcard pp-lead"><h3>${label}</h3><ol>${top.map(([p, o], i) => `<li><span class="pp-num">${i + 1}</span>${badge(o.team, 'xs')}<span class="pp-lname"><b>${esc(PS.players[p][0])}</b><small>${o.team} · ${esc(PS.players[p][1] || '')}</small></span><span class="pp-lval">${fmt(o.v[SI[k]])}</span></li>`).join('')}</ol></div>`;
      }).join('')}</div>`;
  }


  // ---------- Accounts + saved scenarios (stored in Supabase) ----------
  const API = 'https://yrkwfjhmlueelbqxveqo.supabase.co/rest/v1/rpc/';
  const API_KEY = 'sb_publishable_Jx1K4mdzIDw4Wn8odLGXLw_caAsZb3f';   // public key; the database decides what it can do
  const acct = { token: null, user: null, open: false, mode: 'in', list: null, busy: false, msg: '', current: null };
  try { acct.token = localStorage.getItem('pp-token'); acct.user = localStorage.getItem('pp-user'); } catch (e) { /* storage off */ }
  async function rpc(fn, args) {
    const r = await fetch(API + fn, {
      method: 'POST',
      headers: { apikey: API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    const txt = await r.text();
    const body = txt ? JSON.parse(txt) : null;
    if (!r.ok) {
      const msg = body && body.message ? body.message : 'Something went wrong. Try again.';
      if (/Signed out/.test(msg)) signedOut();
      throw new Error(msg);
    }
    if (body && body.error) throw new Error(body.error);
    return body;
  }
  function signedOut() {
    acct.token = null; acct.user = null; acct.list = null;
    try { localStorage.removeItem('pp-token'); localStorage.removeItem('pp-user'); } catch (e) { /* storage off */ }
  }
  function snapshot() {
    sync();
    return { v: 1, enc: encode(), box: SEAS[2026].box, health: health(), season: cur, week: view.week };
  }
  function applySnapshot(d) {
    if (!d || !d.enc) throw new Error('That save is empty.');
    Object.assign(SEAS[2027], { picks: {}, scores: {}, ppicks: {}, sig: {}, key: '' });
    use(2026);
    decode(d.enc);
    SEAS[2026].box = d.box || {};
    SEAS[2026].health = d.health || { seed: null, sim: {}, v: 0 };
    SEAS[2026].health.v = (SEAS[2026].health.v || 0) + 1000; roleCache.clear(); projCache.clear();
    ({ G, POST, picks, ppicks, scores } = SEAS[2026]);
    ensure2027();
    if (d.season === 2027 && SEAS[2027].G.length) use(2027);
    view.week = d.week || 1;
    view.open.clear();
  }
  let autoTimer = null, lastAuto = '';
  function autoSave() {
    if (!acct.token) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
      const snap = snapshot();
      const key = JSON.stringify(snap);
      if (key === lastAuto) return;
      lastAuto = key;
      rpc('pp_save', { p_token: acct.token, p_id: null, p_name: 'auto', p_data: snap, p_auto: true }).catch(() => { lastAuto = ''; });
    }, 4000);
  }
  async function refreshList() {
    if (!acct.token) return;
    try { acct.list = (await rpc('pp_list', { p_token: acct.token }) || []).filter(x => !x.name.startsWith('[NFL MV] ')); } catch (e) { acct.msg = e.message; }
    renderAcct();
  }
  const fmtWhen = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  function renderAcct() {
    const btn = $('#pp-acct-btn'), box = $('#pp-acct');
    btn.textContent = acct.user ? `${acct.user} · Saved scenarios` : 'Sign in to save';
    btn.setAttribute('aria-expanded', acct.open);
    btn.classList.toggle('on', acct.open);
    box.hidden = !acct.open;
    if (!acct.open) return;
    const msg = acct.msg ? `<p class="pp-acct-msg">${esc(acct.msg)}</p>` : '';
    if (!acct.token) {
      const up = acct.mode === 'up';
      box.innerHTML = `<button type="button" class="pp-x" data-act="acct-close" aria-label="Close sign in">×</button><div class="pp-acct-in">
        <div class="pp-seg">${[['in', 'Sign in'], ['up', 'Create account']].map(([k, n]) => `<button data-acct-mode="${k}" class="${acct.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div>
        <form class="pp-acct-form" data-acct-form="${acct.mode}">
          <label><span>Username</span><input name="u" autocomplete="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" autocapitalize="none" spellcheck="false"></label>
          <label><span>Password</span><input name="p" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" required minlength="8"></label>
          <button class="pp-btn" type="submit" ${acct.busy ? 'disabled' : ''}>${acct.busy ? 'One sec…' : up ? 'Create account' : 'Sign in'}</button>
        </form>
        ${msg}
        <p class="pp-note">${up ? 'No email needed. Pick a username (letters, numbers, underscores) and a password of 8+ characters. There is no password reset, so keep it somewhere safe.' : 'Signed in, your work saves to your account as you go, and you can save named scenarios to come back to on any device.'}</p>
      </div>`;
      return;
    }
    const list = acct.list;
    box.innerHTML = `<button type="button" class="pp-x" data-act="acct-close" aria-label="Close sign in">×</button><div class="pp-acct-in">
      <div class="pp-acct-top"><span>Signed in as <b>${esc(acct.user)}</b>. Your current work auto-saves.</span><button class="pp-btn pp-btn-quiet pp-btn-sm" data-act="acct-out">Sign out</button></div>
      <form class="pp-acct-save" data-acct-form="save">
        <input name="n" maxlength="60" placeholder="Name this scenario, e.g. Bills collapse" required>
        <button class="pp-btn" type="submit" ${acct.busy ? 'disabled' : ''}>Save as new</button>
      </form>
      ${msg}
      ${list == null ? '<p class="pp-note">Loading your saves…</p>' : list.length ? `<ul class="pp-saves">${list.map(x => `<li class="${acct.current === x.id ? 'cur' : ''}">
        <span class="pp-save-name"><b>${esc(x.name)}</b><small>${x.auto ? 'Saved automatically · ' : ''}${fmtWhen(x.updated)}</small></span>
        <button class="pp-btn pp-btn-sm" data-acct-load="${x.id}">Load</button>
        ${x.auto ? '' : `<button class="pp-btn pp-btn-quiet pp-btn-sm" data-acct-over="${x.id}" data-name="${esc(x.name)}" title="Replace this save with what's on screen now">Update</button>
        <button class="pp-btn pp-btn-quiet pp-btn-sm pp-del" data-acct-del="${x.id}">Delete</button>`}</li>`).join('')}</ul>` : '<p class="pp-note">No saved scenarios yet.</p>'}
    </div>`;
  }
  async function acctAction(fn) {
    acct.busy = true; acct.msg = ''; renderAcct();
    try { await fn(); } catch (e) { acct.msg = e.message; }
    acct.busy = false; renderAcct();
  }
  function bindAcct() {
    document.addEventListener('submit', e => {
      const rf = e.target.closest('[data-replay-form]');
      if (rf) { e.preventDefault(); loadReplay(+rf.y.value, +rf.w.value).catch(() => toast('Couldn’t load that season. Try again.')); return; }
      const f = e.target.closest('[data-acct-form]');
      if (!f) return;
      e.preventDefault();
      const kind = f.dataset.acctForm;
      if (kind === 'save') {
        const name = f.n.value.trim();
        if (!name) return;
        acctAction(async () => {
          acct.current = await rpc('pp_save', { p_token: acct.token, p_id: null, p_name: name, p_data: snapshot(), p_auto: false });
          await refreshList();
          toast(`Saved “${name}”`);
        });
        return;
      }
      const u = f.u.value.trim(), pw = f.p.value;
      acctAction(async () => {
        const r = await rpc(kind === 'up' ? 'pp_signup' : 'pp_login', { p_username: u, p_password: pw });
        acct.token = r.token; acct.user = r.username;
        try { localStorage.setItem('pp-token', r.token); localStorage.setItem('pp-user', r.username); } catch (er) { /* storage off */ }
        lastAuto = '';
        await refreshList();
        autoSave();
        toast(kind === 'up' ? `Welcome, ${r.username}. Your work now saves to your account.` : `Signed in as ${r.username}`);
      });
    });
    document.addEventListener('click', e => {
      const el = e.target.closest('button');
      if (!el || !el.closest('.pp')) return;
      if (el.dataset.act === 'acct-close') { acct.open = false; acct.msg = ''; renderAcct(); return; }
      if (el.dataset.act === 'acct') { acct.open = !acct.open; acct.msg = ''; renderAcct(); if (acct.open && acct.token && acct.list == null) refreshList(); return; }
      if (el.dataset.acctMode) { acct.mode = el.dataset.acctMode; acct.msg = ''; renderAcct(); return; }
      if (el.dataset.act === 'acct-out') {
        const tok = acct.token;
        signedOut(); renderAcct();
        rpc('pp_logout', { p_token: tok }).catch(() => {});
        toast('Signed out. Your picks stay on this device.');
        return;
      }
      if (el.dataset.acctLoad) {
        const id = el.dataset.acctLoad;
        acctAction(async () => {
          const r = await rpc('pp_get', { p_token: acct.token, p_id: id });
          applySnapshot(r.data);
          acct.current = id;
          render();
          toast(`Loaded “${r.name}”`);
        });
        return;
      }
      if (el.dataset.acctOver) {
        const id = el.dataset.acctOver, name = el.dataset.name;
        acctAction(async () => {
          await rpc('pp_save', { p_token: acct.token, p_id: id, p_name: name, p_data: snapshot(), p_auto: false });
          acct.current = id;
          await refreshList();
          toast(`Updated “${name}”`);
        });
        return;
      }
      if (el.dataset.acctDel) {
        if (el.dataset.armed !== '1') {
          el.dataset.armed = '1'; el.textContent = 'Sure?'; el.classList.add('warn');
          setTimeout(() => { if (el.isConnected) { el.dataset.armed = ''; el.textContent = 'Delete'; el.classList.remove('warn'); } }, 3000);
          return;
        }
        const id = el.dataset.acctDel;
        acctAction(async () => { await rpc('pp_delete', { p_token: acct.token, p_id: id }); await refreshList(); toast('Deleted'); });
      }
    });
  }


  // ---------- Shareable images ----------
  function renderShareMenu() {
    const m = $('#pp-share');
    m.hidden = !acct.shareOpen;
    if (!acct.shareOpen) return;
    m.innerHTML = `<button type="button" class="pp-x" data-act="share-close" aria-label="Close share">×</button><button class="pp-btn pp-btn-sm" data-act="share-picture">Image: playoff picture</button>
      <button class="pp-btn pp-btn-sm" data-act="share-bracket">Image: bracket</button>
      <button class="pp-btn pp-btn-quiet pp-btn-sm" data-act="share-link">Copy link to my picks</button>`;
  }
  const logoCache = {};
  function loadLogo(a) {
    if (logoCache[a]) return logoCache[a];
    return (logoCache[a] = new Promise(res => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      const done = ok => res(ok ? im : null);
      const t = setTimeout(() => done(false), 3000);
      im.onload = () => { clearTimeout(t); done(true); };
      im.onerror = () => { clearTimeout(t); done(false); };
      im.src = logo(a);
    }));
  }
  let imgBlob = null, imgName = '';
  async function makeImage(kind) {
    const st = standings();
    const b = bracket(st);
    const teams = [...new Set([...CONFS.flatMap(c => st.order[c].slice(0, 10))])];
    const logos = {};
    await Promise.all(teams.map(async a => { logos[a] = await loadLogo(a); }));
    try { await document.fonts.ready; } catch (e) { /* fine */ }
    const W = 1080, H = 1350, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const NAVY = '#14234f', BLUE = '#2f5bd3', SLATE = '#4a5875', QUIET = '#8a93a8', PAPER = '#f3f5f9';
    const serif = s2 => `500 ${s2}px "Source Serif 4", Georgia, serif`, sans = (w, s2) => `${w} ${s2}px "Instrument Sans", Helvetica, Arial, sans-serif`;
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
    x.fillStyle = NAVY; x.fillRect(0, 0, W, 190);
    x.fillStyle = '#fff'; x.font = serif(64); x.textBaseline = 'alphabetic';
    x.fillText(kind === 'bracket' ? `${yearOf()} Playoff Bracket` : `${yearOf()} Playoff Picture`, 60, 105);
    x.font = sans(500, 28); x.fillStyle = '#c9d2ea';
    const left = G.filter(g => !result(g)).length;
    x.fillText(cur === 'R' ? `Replaying the ${yearOf()} season · my picks` : left ? `My picks so far · ${left} regular-season games still open` : 'My picks · full season', 60, 152);
    const team = (a, X, Y, size, opts = {}) => {
      if (!a) { x.fillStyle = '#e5e8ef'; x.fillRect(X, Y, size, size); x.fillStyle = QUIET; x.font = sans(700, size * 0.4); x.textAlign = 'center'; x.fillText('?', X + size / 2, Y + size * 0.68); x.textAlign = 'left'; return; }
      if (logos[a] || opts.logo) x.drawImage(logos[a] || opts.logo, X, Y, size, size);
      else {
        x.fillStyle = T[a].bg; x.fillRect(X, Y, size, size);
        x.fillStyle = T[a].ink; x.font = sans(700, size * 0.34); x.textAlign = 'center'; x.fillText(a, X + size / 2, Y + size * 0.62); x.textAlign = 'left';
      }
    };
    const fit = (txt, maxW, font) => { x.font = font; let t = txt; while (t.length > 3 && x.measureText(t).width > maxW) t = t.slice(0, -2) + '…'; return t; };
    if (kind === 'picture') {
      CONFS.forEach((c, ci) => {
        const X0 = 50 + ci * 500, Y0 = 240, CW = 480;
        x.fillStyle = NAVY; x.fillRect(X0, Y0, CW, 56);
        x.fillStyle = '#fff'; x.font = sans(700, 26); x.fillText(c, X0 + 18, Y0 + 37);
        const rows = st.order[c].slice(0, st.seeds[c].length + 2);
        rows.forEach((a, i) => {
          const inP = i < st.seeds[c].length;
          const Y = Y0 + 70 + i * 82 + (inP ? 0 : 30);
          if (i === st.seeds[c].length) { x.fillStyle = QUIET; x.font = sans(700, 20); x.fillText('IN THE HUNT', X0 + 4, Y - 14); }
          x.globalAlpha = inP ? 1 : 0.6;
          x.fillStyle = QUIET; x.font = serif(30); x.textAlign = 'right'; x.fillText(String(i + 1), X0 + 36, Y + 44); x.textAlign = 'left';
          team(a, X0 + 50, Y + 8, 52);
          x.fillStyle = NAVY; x.font = sans(650, 32); x.fillText(fit(T[a].name, 230, sans(650, 32)), X0 + 118, Y + 40);
          x.fillStyle = QUIET; x.font = sans(500, 20);
          x.fillText(i === 0 ? 'Division winner · bye' : i < 4 ? (i === 1 && wildCards() === 2 ? 'Division winner · bye' : 'Division winner') : inP ? 'Wild card' : '', X0 + 118, Y + 66);
          x.fillStyle = SLATE; x.font = sans(600, 30); x.textAlign = 'right'; x.fillText(recStr(st.S[a].rec), X0 + CW - 14, Y + 44); x.textAlign = 'left';
          const m = st.mark[a];
          if (m) { x.fillStyle = { z: NAVY, y: '#1f8a4c', x: BLUE, e: '#9aa3b8' }[m]; x.fillRect(X0 + CW - 140, Y + 22, 28, 28); x.fillStyle = '#fff'; x.font = sans(700, 20); x.textAlign = 'center'; x.fillText(m, X0 + CW - 126, Y + 43); x.textAlign = 'left'; }
          x.globalAlpha = 1;
          if (inP) { x.fillStyle = '#eef0f4'; x.fillRect(X0, Y + 78, CW, 2); }
        });
      });
      const champ = b.sb.winner;
      x.fillStyle = PAPER; x.fillRect(50, 1130, 980, 110);
      if (champ) { team(champ, 74, 1148, 74); x.fillStyle = QUIET; x.font = sans(700, 20); x.fillText(sbName().toUpperCase() + ' CHAMPION', 170, 1180); x.fillStyle = NAVY; x.font = serif(40); x.fillText(`${T[champ].city} ${T[champ].name}`, 170, 1222); }
      else { x.fillStyle = SLATE; x.font = sans(500, 26); x.fillText('Letters: z #1 seed · y division · x playoff spot · e eliminated', 74, 1195); }
    } else {
      // bracket: AFC on top, NFC below, Super Bowl at the bottom
      const box = (g, X, Y, w2) => {
        x.fillStyle = '#fff'; x.fillRect(X, Y, w2, 96); x.strokeStyle = '#d6dbe4'; x.lineWidth = 2; x.strokeRect(X, Y, w2, 96);
        [g.away, g.home].forEach((a, k) => {
          const Y2 = Y + k * 48;
          const won = a && g.winner === a, lost = a && g.winner && !won;
          x.globalAlpha = lost ? 0.4 : 1;
          if (won) { x.fillStyle = a ? T[a].bg : NAVY; x.fillRect(X, Y2, 6, 48); }
          const sd = a ? (b.AFC.seedOf(a) || b.NFC.seedOf(a)) : '';
          x.fillStyle = QUIET; x.font = serif(22); x.fillText(String(sd || ''), X + 14, Y2 + 32);
          team(a, X + 40, Y2 + 8, 32);
          x.fillStyle = NAVY; x.font = sans(won ? 700 : 600, 24); x.fillText(a ? fit(T[a].name, w2 - 96, sans(won ? 700 : 600, 24)) : 'TBD', X + 82, Y2 + 33);
          x.globalAlpha = 1;
        });
        x.fillStyle = '#eef0f4'; x.fillRect(X + 2, Y + 47, w2 - 4, 2);
      };
      CONFS.forEach((c, ci) => {
        const Y0 = 230 + ci * 430;
        x.fillStyle = NAVY; x.font = sans(700, 24); x.fillText(c, 50, Y0 + 8);
        const cols = [['WILD CARD', b[c].wc], ['DIVISIONAL', b[c].dv], ['CHAMPIONSHIP', [b[c].cg]]];
        cols.forEach(([label, gs], k) => {
          const X = 50 + k * 335, cw2 = 310;
          x.fillStyle = QUIET; x.font = sans(700, 18); x.fillText(label, X, Y0 + 44);
          const n = gs.length, slot = 330 / n;
          gs.forEach((g, i) => box(g, X, Y0 + 60 + i * slot + (slot - 96) / 2, cw2));
        });
      });
      const sY = 1110;
      x.fillStyle = QUIET; x.font = sans(700, 18); x.fillText(sbName().toUpperCase(), 50, sY - 12);
      box(b.sb, 50, sY, 420);
      const champ = b.sb.winner;
      x.fillStyle = champ ? NAVY : PAPER; x.fillRect(500, sY, 530, 96);
      if (champ) { team(champ, 520, sY + 14, 68); x.fillStyle = '#c9d2ea'; x.font = sans(700, 18); x.fillText('CHAMPION', 606, sY + 38); x.fillStyle = '#fff'; x.font = serif(34); x.fillText(fit(`${T[champ].city} ${T[champ].name}`, 400, serif(34)), 606, sY + 76); }
      else { x.fillStyle = SLATE; x.font = sans(500, 24); x.fillText('Champion not picked yet', 530, sY + 58); }
    }
    x.fillStyle = QUIET; x.font = sans(600, 22); x.fillText('NFL Playoff Predictor · sethmitzel.com', 50, H - 40);
    imgKind = kind;
    imgCanvas = cv;
    const ok = await buildBlob();
    if (!ok) {                         // a logo server without image permissions blocks export; redraw with badges
      Object.keys(logos).forEach(k => { logos[k] = null; });
      for (const k in logoCache) logoCache[k] = Promise.resolve(null);
      return makeImage(kind);
    }
    showImage();
  }
  let imgCanvas = null, imgKind = 'picture', imgSize = 'post';
  // Story size (9:16) for Instagram and Snapchat stories: the same graphic on a tall navy card
  async function buildBlob() {
    let cv = imgCanvas;
    if (imgSize === 'story') {
      const st2 = document.createElement('canvas');
      st2.width = 1080; st2.height = 1920;
      const x = st2.getContext('2d');
      x.fillStyle = '#14234f'; x.fillRect(0, 0, 1080, 1920);
      x.drawImage(imgCanvas, 40, 285, 1000, 1250);
      x.fillStyle = '#c9d2ea'; x.font = '600 34px "Instrument Sans", Helvetica, Arial, sans-serif'; x.textAlign = 'center';
      x.fillText('My NFL playoff picks', 540, 200);
      x.font = '600 30px "Instrument Sans", Helvetica, Arial, sans-serif'; x.fillStyle = '#8fa0cf';
      x.fillText('sethmitzel.com', 540, 1650);
      cv = st2;
    }
    imgName = `${yearOf()}-${imgKind === 'bracket' ? 'playoff-bracket' : 'playoff-picture'}${imgSize === 'story' ? '-story' : ''}.png`;
    imgBlob = await new Promise(res => { try { cv.toBlob(res, 'image/png'); } catch (e) { res(null); } });
    return !!imgBlob;
  }
  function showImage() {
    const url = URL.createObjectURL(imgBlob);
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [new File([imgBlob], imgName, { type: 'image/png' })] }));
    const canCopy = !!(navigator.clipboard && window.ClipboardItem);
    const m = $('#pp-img');
    m.innerHTML = `<div class="pp-img-card" role="dialog" aria-label="Share image">
      <div class="pp-seg pp-img-size">${[['post', 'Post 4:5'], ['story', 'Story 9:16']].map(([k, n]) => `<button data-img-size="${k}" class="${imgSize === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <img src="${url}" alt="Your ${imgKind === 'bracket' ? 'bracket' : 'playoff picture'}" class="${imgSize}">
      <div class="pp-img-btns">
        ${canShare ? '<button class="pp-btn pp-btn-go" data-act="img-share">Share…</button>' : ''}
        ${canCopy ? '<button class="pp-btn" data-act="img-copy">Copy image</button>' : ''}
        <button class="pp-btn${canShare ? ' pp-btn-quiet' : ''}" data-act="img-save">Save image</button>
        <button class="pp-btn pp-btn-quiet" data-act="img-close">Close</button>
      </div>
      <p class="pp-img-tip">${canShare ? 'Share… opens Messages, Snapchat, Instagram, X, Facebook and the rest of your apps. ' : ''}Tip: on a phone you can also press and hold the picture to save it to Photos or copy it.</p>
    </div>`;
    m.hidden = false;
  }
  async function copyImage() {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': imgBlob })]);
      toast('Image copied. Paste it into a text, DM or post.');
    } catch (e) { toast('Your browser blocked copying. Press and hold the picture, or use Save image.'); }
  }
  async function saveImage() {
    const file = new File([imgBlob], imgName, { type: 'image/png' });
    const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    // iPhone: the share sheet's "Save Image" puts it in Photos (a download would land in Files instead)
    if (iOS && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) { /* closed */ }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(imgBlob); a.download = imgName; document.body.appendChild(a); a.click(); a.remove();
    toast('Image saved to your downloads.');
  }
  async function shareImage() {
    if (!imgBlob) return;
    const file = new File([imgBlob], imgName, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: imgName.replace('.png', '').replace(/-/g, ' ') }); } catch (e) { /* closed */ }
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(imgBlob); a.download = imgName; document.body.appendChild(a); a.click(); a.remove();
      toast('Saved the image. Text or post it from your downloads.');
    }
  }

  // ---------- Actions ----------
  const line = g => (g.spread != null ? g.spread : g.pspread != null ? g.pspread : g.edge != null ? g.edge : 0) + lineAdj(g);
  const favorite = g => line(g) >= 0 ? 'h' : 'a';
  const sim = g => {
    const s = line(g);
    return Math.random() < 1 / (1 + Math.exp(-0.16 * s)) ? 'h' : 'a';
  };
  let resetArmed = null;

  // Simulate the rest of 2026 one week at a time: real injury news plays out (questionable players may sit,
  // injured players come back), and every game can cause new injuries that change the following weeks.
  const INJ_RATE = 0.03;                 // chance a key player misses time after any given game
  function injuryLength() {
    const u = Math.random();
    return u < 0.42 ? 1 : u < 0.75 ? 2 + Math.floor(Math.random() * 2) : u < 0.92 ? 4 + Math.floor(Math.random() * 5) : 99;
  }
  function simulateRest() {
    if (cur !== 2026 || !RS || !PS) { unpicked().forEach(g => setPick(g.i, sim(g))); return null; }
    const H = health();
    H.seed = Math.random().toString(36).slice(2, 10);
    H.sim = {};
    H.v++; roleCache.clear(); projCache.clear();
    const weeks = [...new Set(unpicked().map(g => g.week))].sort((a, b) => a - b);
    let hurt = 0;
    for (const w of weeks) {
      G.filter(g => g.week === w && !result(g)).forEach(g => setPick(g.i, sim(g)));
      for (const g of G.filter(x => x.week === w)) {
        for (const t of [g.home, g.away]) {
          const R = roleFor(t, w);
          const key = new Set([R.qb, ...R.rushers.slice(0, 2), ...R.recv.slice(0, 4), ...R.def.slice(0, 9)].filter(p => p != null));
          for (const p of key) {
            if (Math.random() < INJ_RATE && w < 18) {
              const d = injuryLength();
              H.sim[p] = [w + 1, Math.min(99, w + d)];
              hurt++;
            }
          }
        }
      }
      H.v++; roleCache.clear();
    }
    // later weeks' scores were drawn before some injuries happened; redraw them with the final injury picture
    projCache.clear();
    return hurt;
  }
  function resetHealth() { SEAS[2026].health = { seed: null, sim: {}, v: (health().v || 0) + 1 }; roleCache.clear(); projCache.clear(); }

  // ---------- Realistic scores: drawn from real NFL finals (2010–2025) ----------
  let HIST = null;
  function makeScore(g, side) {
    const total = g.total || g.ptotal || 44;
    if (side === 't') {
      const ties = HIST && HIST.ties.length ? HIST.ties : [[20, 2], [27, 2], [17, 1]];
      const s = pickWeighted(ties.map(([v, n]) => [v, n * Math.exp(-((2 * v - total) ** 2) / 200)]));
      return [s, s];
    }
    // the picked winner's expected margin, from the betting line (home spread is + when home is favored)
    const ln = line(g);
    const ws = side === 'h' ? ln : -ln;
    const em = Math.max(3, ws);
    const wins = HIST ? HIST.wins : [[23, 20, 9], [27, 24, 8], [20, 17, 7], [27, 20, 6], [24, 17, 5], [24, 10, 4], [31, 24, 4], [23, 17, 4], [30, 27, 4], [27, 17, 4], [17, 14, 3], [34, 20, 2]];
    const [w, l] = pickWeighted(wins.map(([w, l, n]) => [[w, l], n * Math.exp(-((w - l - em) ** 2) / TUNE.mSig - ((w + l - total) ** 2) / TUNE.tSig)]));
    return side === 'h' ? [l, w] : [w, l];
  }
  function pickWeighted(list) {
    let sum = 0;
    for (const x of list) sum += x[1];
    let r = Math.random() * sum;
    for (const x of list) { r -= x[1]; if (r <= 0) return x[0]; }
    return list[list.length - 1][0];
  }
  // set a pick and give it a believable score
  function setPick(i, side) {
    picks[i] = side;
    scores[i] = makeScore(G[i], side);
  }

  // ---------- Update: pull the latest real scores ----------
  const FEED = 'https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv';
  function parseCsv(txt) {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) {
        if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    const head = rows.shift();
    const ix = n => head.indexOf(n);
    const num = v => v === '' || v == null ? null : +v;
    return rows.filter(r => r[ix('season')] === '2026').map(r => ({
      id: r[ix('game_id')], type: r[ix('game_type')], week: +r[ix('week')], date: r[ix('gameday')],
      day: (r[ix('weekday')] || '').slice(0, 3), time: r[ix('gametime')], away: r[ix('away_team')], home: r[ix('home_team')],
      as: num(r[ix('away_score')]), hs: num(r[ix('home_score')]), spread: num(r[ix('spread_line')]), total: num(r[ix('total_line')]), site: r[ix('location')],
    }));
  }
  async function update(btn) {
    btn.disabled = true; btn.textContent = 'Updating…';
    let games = null;
    try {
      const r = await fetch(FEED, { cache: 'no-store' });
      if (!r.ok) throw new Error();
      games = parseCsv(await r.text());
      if (games.filter(g => g.type === 'REG').length !== 272) games = null;
    } catch (e) { games = null; }
    if (!games) {
      try { games = (await fetch('nfl-2026.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json())).games; } catch (e) { games = null; }
    }
    btn.disabled = false; btn.textContent = 'Update';
    if (!games) { toast('Couldn’t reach the scores feed. Try again in a minute.'); return; }
    const s26 = SEAS[2026];
    if (cur !== 2026) switchSeason(2026);
    sync();
    backup = { picks: { ...s26.picks }, ppicks: { ...s26.ppicks }, scores: { ...s26.scores }, box: { ...s26.box } };
    const hadPicks = Object.keys(backup.picks).length + Object.keys(backup.ppicks).length > 0;
    const byId = {};
    games.forEach(g => { byId[g.id] = g; });
    let fresh = 0;
    s26.G.forEach(g => {
      const n = byId[g.id];
      if (!n) return;
      if (!isFinal(g) && n.as != null && n.hs != null) fresh++;
      Object.assign(g, { as: n.as, hs: n.hs, spread: n.spread, total: n.total, date: n.date, time: n.time, day: n.day });
    });
    // Back to real life: only real results count, as of today
    s26.picks = {}; s26.ppicks = {}; s26.scores = {}; s26.box = {}; backup.health = s26.health; resetHealth();
    s26.POST = games.filter(g => g.type !== 'REG');
    ({ G, POST, picks, ppicks, scores } = s26);
    const open = s26.G.find(g => !isFinal(g));
    view.week = open ? open.week : 'po';
    showUpdated();
    render();
    loadStats('t=' + Date.now());
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    toast(`Standings, scores, rosters and injuries now match real life as of ${today}${fresh ? ` (${fresh} new final${fresh === 1 ? '' : 's'})` : ''}.`, hadPicks ? 'Undo' : null);
  }
  let backup = null;
  function undoUpdate() {
    if (!backup) return;
    const s26 = SEAS[2026];
    s26.picks = backup.picks; s26.ppicks = backup.ppicks; s26.scores = backup.scores; s26.box = backup.box || {};
    if (backup.health) { s26.health = backup.health; s26.health.v++; roleCache.clear(); projCache.clear(); }
    Object.keys(s26.picks).forEach(i => { if (isFinal(s26.G[i])) delete s26.picks[i]; });
    Object.keys(s26.scores).forEach(i => { if (isFinal(s26.G[i])) delete s26.scores[i]; });
    backup = null;
    if (cur === 2026) ({ picks, ppicks, scores } = s26);
    render();
    toast('Your picks are back');
  }
  function loadStats(q) {
    return fetch('nfl-2026-stats.json?' + q, { cache: q.startsWith('t=') ? 'no-store' : 'default' }).then(r => r.json())
      .then(d => {
        PS = d;
        return Promise.all([
          fetch('nfl-box-history.json?v=1').then(r => r.json()).catch(() => null),
          fetch('nfl-box-templates.json?' + q).then(r => r.json()).catch(() => null),
          fetch('nfl-2026-roster.json?' + q).then(r => r.json()).catch(() => null),
          fetch('nfl-player-ratings.json?' + q).then(r => r.json()).catch(() => null),
        ]).then(([h, t, ro, ra]) => {
          RS = ro; RATE = ra;
          TPL = [...(h ? h.rows.map(r => r.slice(0, 13)) : []), ...(t ? t.rows : [])];
          if (!TPL.length) TPL = null;
          SHARES = h ? h.shares : null;
        });
      })
      .then(() => { if (!PS) return; projCache.clear(); buildProfiles(); showUpdated(); render(); }).catch(() => { /* stats are optional */ });
  }
  function showUpdated() {
    const lastFinal = [...SEAS[2026].G].sort((a, b) => a.date < b.date ? -1 : 1).reverse().find(isFinal);
    $('#pp-updated').innerHTML = (lastFinal ? `<span class="pp-upd-long">Real scores through ${fmtDate(lastFinal.date, true)}.</span><span class="pp-upd-short">Scores thru ${fmtDate(lastFinal.date)}</span>` : '') + (RS ? `<span class="pp-upd-roster"> Rosters and injury report: Week ${RS.injury_week}.</span><span class="pp-upd-short"> · Injuries wk ${RS.injury_week}</span>` : '');
  }

  function setMore(open) {
    const root = document.querySelector('.pp');
    root.classList.toggle('more-open', open);
    const b = document.querySelector('.pp-more'); if (b) b.setAttribute('aria-expanded', open);
  }
  function act(name, btn) {
    if (name === 'more') { setMore(!document.querySelector('.pp').classList.contains('more-open')); return; }
    if (btn && btn.closest('.pp-actions')) setMore(false);
    if (name === 'acct' && document.querySelector('.pp-acct')) setTimeout(() => { const a = $('#pp-acct'); if (!a.hidden) a.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 50);
    if (name.startsWith('acct')) return;          // handled by the account panel
    if (name === 'share-picture' || name === 'share-bracket') { acct.shareOpen = false; renderShareMenu(); makeImage(name === 'share-bracket' ? 'bracket' : 'picture'); return; }
    if (name === 'img-close') { $('#pp-img').hidden = true; return; }
    if (name === 'img-share') { shareImage(); return; }
    if (name === 'img-copy') { copyImage(); return; }
    if (name === 'img-save') { saveImage(); return; }
    if (name === 'replay-pick' || name === 'replay-close') { acct.replayOpen = name === 'replay-pick' ? !acct.replayOpen : false; renderReplayPicker(); return; }
    const open = list => list.filter(g => !isFinal(g));
    switch (name) {
      case 'fav-week': open(weekGames(view.week)).forEach(g => { if (!picks[g.i]) setPick(g.i, favorite(g)); }); break;
      case 'clear-week': open(weekGames(view.week)).forEach(g => { delete picks[g.i]; delete scores[g.i]; }); break;
      case 'fav-all': unpicked().forEach(g => setPick(g.i, favorite(g))); toast(cur === 2026 ? 'Every open game now goes to the Vegas favorite' : 'Every open game now goes to the favorite (2026 record plus home field)'); break;
      case 'sim': {
        const hurt = simulateRest();
        toast(cur === 2026 ? (hurt != null ? `Simulated the rest, week by week. ${hurt} player${hurt === 1 ? '' : 's'} got hurt along the way (see the Injuries tab).` : 'Simulated the rest using the betting lines') : 'Simulated the rest using 2026 records and home field');
        break;
      }
      case 'fill26-fav': withSeason(2026, () => unpicked().forEach(g => setPick(g.i, favorite(g)))); view.week = 1; toast('2026 filled in. The 2027 schedule is ready'); break;
      case 'fill26-sim': withSeason(2026, () => unpicked().forEach(g => setPick(g.i, sim(g)))); view.week = 1; toast('2026 simulated. The 2027 schedule is ready'); break;
      case 'reset':
        if (resetArmed !== btn) {
          resetArmed = btn; btn.textContent = 'Click again to reset'; btn.classList.add('warn');
          setTimeout(() => { if (resetArmed === btn) { resetArmed = null; btn.textContent = 'Reset all'; btn.classList.remove('warn'); } }, 3000);
          return;
        }
        resetArmed = null; btn.textContent = 'Reset all'; btn.classList.remove('warn');
        picks = {}; ppicks = {}; scores = {}; if (cur === 2026) { SEAS[2026].box = {}; resetHealth(); } sync(); toast(`All ${yearOf()} picks cleared`); break;
      case 'update': update(btn); return;
      case 'replay-pick': acct.replayOpen = !acct.replayOpen; renderReplayPicker(); return;
      case 'replay-close': acct.replayOpen = false; renderReplayPicker(); return;
      case 'undo-update': $('#pp-toast').classList.remove('show', 'has-btn'); undoUpdate(); return;
      case 'share': acct.shareOpen = !acct.shareOpen; renderShareMenu(); return;
      case 'share-close': acct.shareOpen = false; renderShareMenu(); return;
      case 'share-link': {
        acct.shareOpen = false; renderShareMenu();
        if (cur === 'R') { toast('Links share your 2026 and 2027 picks. For a replayed season, share an image instead.'); return; }
        const url = location.origin + location.pathname + '#' + encode();
        const done = () => toast('Link copied — anyone who opens it sees your picks');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => prompt('Copy this link:', url));
        else prompt('Copy this link:', url);
        return;
      }
      case 'po-chalk': {
        for (let pass = 0; pass < 4; pass++) {
          const b = bracket(standings());
          const all = [...CONFS.flatMap(c => [...b[c].wc, ...b[c].dv, b[c].cg]), b.sb];
          all.forEach(g => {
            if (!g.home || !g.away || g.actual || g.winner) return;
            if (g.r === 's') { const st = standings(); ppicks[pairKey('s', g.home, g.away)] = st.S[g.home].pct >= st.S[g.away].pct ? g.home : g.away; }
            else ppicks[pairKey(g.r, g.home, g.away)] = g.home;
          });
        }
        break;
      }
      case 'po-clear': ppicks = {}; break;
      case 'box-reset': delete SEAS[2026].box[btn.dataset.g]; break;
    }
    sync();
    render();
  }

  function bind() {
    document.addEventListener('click', e => {
      if (e.target.id === 'pp-img') e.target.hidden = true;
      // tapping outside the mobile menu closes it
      const root = document.querySelector('.pp');
      if (root && root.classList.contains('more-open') && !e.target.closest('.pp-actions, .pp-more')) setMore(false);
    });
    document.addEventListener('dblclick', e => {
      const row = e.target.closest('.pp-game');
      if (!row || cur !== 2026 || e.target.closest('button, input, .pp-box')) return;
      const btn = row.querySelector('.pp-boxbtn');
      if (btn) btn.click();
    });
    document.addEventListener('change', e => {
      const el = e.target;
      if (el.dataset && el.dataset.act === 'lead-picks') { view.leadPicks = el.checked; render(); return; }
      if (el.dataset && el.dataset.teamSel != null) { view.teamSel = el.value; render(); return; }
      if (el.dataset && el.dataset.bx) {
        const [gi, p, k] = el.dataset.bx.split('.').map(Number);
        let v = el.value === '' ? 0 : +el.value;
        if (isNaN(v)) v = 0;
        v = (k === SI.tkl || k === SI.dsk) ? Math.round(v * 2) / 2 : Math.round(v);
        if (![SI.py, SI.ry, SI.wy].includes(k)) v = Math.max(0, v);
        editBox(gi, p, k, v);
        setTimeout(() => {
          const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.bx : null;
          render();
          if (f) { const n = document.querySelector(`[data-bx="${f}"]`); if (n) { n.focus(); n.select && n.select(); } }
        }, 0);
        return;
      }
      if (!el.dataset || !el.dataset.sk) return;
      const [i, side] = el.dataset.sk.split('-');
      const g = G[+i];
      if (!g || isFinal(g)) return;
      const v = el.value === '' ? null : Math.max(0, Math.min(199, Math.round(+el.value)));
      const sc = scores[i] ? [...scores[i]] : [null, null];
      sc[side === 'a' ? 0 : 1] = isNaN(v) ? null : v;
      if (sc[0] == null && sc[1] == null) delete scores[i]; else scores[i] = sc;
      if (sc[0] != null && sc[1] != null) picks[i] = sc[1] > sc[0] ? 'h' : sc[0] > sc[1] ? 'a' : 't';
      // re-render after focus moves, then put the cursor back where it went
      setTimeout(() => {
        const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.sk : null;
        render();
        if (f) { const n = document.querySelector(`[data-sk="${f}"]`); if (n) { n.focus(); n.select && n.select(); } }
      }, 0);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.dataset && (e.target.dataset.sk || e.target.dataset.bx)) e.target.blur();
    });
    document.addEventListener('click', e => {
      const el = e.target.closest('button');
      if (!el || el.disabled || !el.closest('.pp')) return;
      if (el.dataset.imgSize) {
        imgSize = el.dataset.imgSize;
        buildBlob().then(showImage);
        return;
      }
      if (el.dataset.round) { view.poRound = el.dataset.round; render(); return; }
      if (el.dataset.teamStats) {
        view.teamSel = el.dataset.teamStats; view.bottom = 'team'; render();
        const tabs = document.querySelector('.pp-tabs'); if (tabs) tabs.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (el.dataset.box != null) {
        const i = +el.dataset.box;
        if (view.open.has(i)) view.open.delete(i); else view.open.add(i);
        render();
        return;
      }
      if (el.dataset.season) {
        switchSeason(+el.dataset.season);
        render();
        document.querySelector('.pp-weeks-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (el.dataset.week) {
        view.week = el.dataset.week === 'po' ? 'po' : +el.dataset.week;
        render();
        if (el.closest('.pp-pager')) document.querySelector('.pp-weeks-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (el.dataset.pick) {
        const i = +el.dataset.g;
        if (picks[i] === el.dataset.pick) { delete picks[i]; delete scores[i]; }
        else setPick(i, el.dataset.pick);
        render();
        return;
      }
      if (el.dataset.po) {
        const k = pairKey(el.dataset.po, el.dataset.a, el.dataset.b);
        if (ppicks[k] === el.dataset.w) delete ppicks[k]; else ppicks[k] = el.dataset.w;
        render();
        return;
      }
      if (el.dataset.conf) { view.conf = el.dataset.conf; render(); return; }
      if (el.dataset.bottom) { view.bottom = el.dataset.bottom; render(); return; }
      if (el.dataset.act) act(el.dataset.act, el);
    });
  }

  // A Multiverse replay is private to this tab. Do not write Predictor picks
  // or trigger account autosave while the imported schedule is on screen.
  function openMultiverse() {
    const match = location.hash.match(/^#multiverse=([a-f0-9-]{36})$/);
    if (!match) return;
    try {
      const {year, games} = JSON.parse(sessionStorage.getItem('mv-' + match[1]));
      if (!Number.isInteger(year) || year < 2026 || !Array.isArray(games) || games.length > 285) throw Error();
      const R = SEAS.R;
      const regular = [], picks = {}, scores = {}, ppicks = {}, finals = {};
      for (const {week, home, away, as, hs} of games) {
        if (!ABBRS.includes(home) || !ABBRS.includes(away) || home === away || !Number.isInteger(week) || week < 1 || week > 22) throw Error();
        const i = regular.length;
        if (week <= 18) regular.push({i, week, home, away, as: null, hs: null, spread: null, edge: 1.5});
        if (as == null || hs == null) continue;
        if (![as, hs].every(n => Number.isInteger(n) && n >= 0 && n <= 199)) throw Error();
        if (week <= 18) {
          scores[i] = [as, hs];
          picks[i] = as > hs ? 'a' : as < hs ? 'h' : 't';
        } else {
          const key = pairKey('wdcs'[week - 19], home, away);
          ppicks[key] = as > hs ? away : home;
          finals[key] = {home, away, as, hs};
        }
      }
      if (regular.length !== 272) throw Error();
      Object.assign(R, {mv: true, year, start: 1, G: regular, POST: [], picks, scores, ppicks, finals});
      switchSeason('R');
      view.week = 1;
    } catch {
      toast('Could not open this replay. Return to Multiverse and export the season again.');
    }
  }

  // ---------- Start ----------
  async function start() {
    try {
      const v = Math.floor(Date.now() / 600000);
      const [data, d27] = await Promise.all([
        fetch('nfl-2026.json?v=' + v).then(r => r.json()),
        fetch('nfl-2027.json?v=1').then(r => r.json()).catch(() => null),
        fetch('nfl-scores.json?v=1').then(r => r.json()).then(h => { HIST = h; }).catch(() => null),
      ]);
      SEAS[2026].G = G = data.games.filter(g => g.type === 'REG').map((g, i) => ({ ...g, i }));
      SEAS[2026].POST = POST = data.games.filter(g => g.type !== 'REG');
      SEAS[2027].raw = d27;
    } catch (e) {
      $('#pp-main').innerHTML = '<p class="pp-note">Couldn’t load the schedule. Refresh the page to try again.</p>';
      return;
    }
    load();
    const open = G.find(g => !isFinal(g));
    view.week = view.week26 = open ? open.week : 'po';
    openMultiverse();
    showUpdated();
    bind();
    bindAcct();
    renderAcct();
    render();
    loadStats('v=' + Math.floor(Date.now() / 600000));
  }
  if (/pptest/.test(location.search)) window.__pp = { standings, result, project, SK, leaders, boxFor, makeScore, setPick, TUNE, roleFor, avail, simulateRest, health, line, get RSP() { return RSP; }, get TEAMP() { return TEAMP; }, clearCache: () => projCache.clear(), get scores() { return scores; }, get PS() { return PS; }, get G26() { return SEAS[2026].G; }, get G() { return G; }, get picks() { return picks; }, set picks(v) { picks = v; }, sync, render };
  start();
})();
