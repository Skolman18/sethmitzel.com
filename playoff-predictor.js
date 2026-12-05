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
  let G = [];          // regular-season games, in a fixed order
  let POST = [];       // real postseason games, once they exist
  let picks = {};      // game index -> 'a' | 'h' | 't'
  let ppicks = {};     // "round|A-B" -> winner abbr
  const view = { week: 1, conf: 'AFC', bottom: 'div' };
  const STORE = 'pp-nfl-2026';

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
      const hr = r === 'h' ? 1 : r === 'a' ? 0 : 0.5;
      const add = (team, opp, score, pf, pa) => {
        S[team].games.push({
          opp, r: score, pf, pa, fin,
          conf: T[team].conf === T[opp].conf, div: T[team].dv === T[opp].dv,
        });
        S[team].pf += pf; S[team].pa += pa;
      };
      add(g.home, g.away, hr, fin ? g.hs : 0, fin ? g.as : 0);
      add(g.away, g.home, 1 - hr, fin ? g.as : 0, fin ? g.hs : 0);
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
      seeds[c] = [...top, ...rest.slice(0, 3)];
      order[c] = [...top, ...rest];
    }
    return { S, rank, div, seeds, order, logs };
  }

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
      const wc = [[2, 7], [3, 6], [4, 5]].map(([h, a]) => mk('w', c, s[h - 1], s[a - 1]));
      let dv;
      if (wc.every(g => g.winner)) {
        const rem = [s[0], ...wc.map(g => g.winner)].sort((x, y) => seedOf(x) - seedOf(y));
        dv = [mk('d', c, rem[0], rem[3]), mk('d', c, rem[1], rem[2])];
      } else {
        dv = [mk('d', c, s[0], null), mk('d', c, null, null)];
      }
      let cg;
      if (dv.every(g => g.winner)) {
        const rem = dv.map(g => g.winner).sort((x, y) => seedOf(x) - seedOf(y));
        cg = mk('c', c, rem[0], rem[1]);
      } else cg = mk('c', c, null, null);
      out[c] = { wc, dv, cg, seedOf };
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
      alive(st.seeds[c][0], 2.5, 'In Divisional round');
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
  function encode() {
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
    return 'p=' + s + (po ? '&po=' + po : '');
  }
  function decode(str) {
    const q = new URLSearchParams(str);
    const p = q.get('p');
    if (!p) return false;
    picks = {};
    let i = 0;
    for (const m of p.matchAll(/([.aht])(\d*)/g)) {
      const n = m[2] ? +m[2] : 1;
      for (let k = 0; k < n; k++, i++) if (m[1] !== '.' && G[i] && !isFinal(G[i])) picks[i] = m[1];
    }
    ppicks = {};
    const po = q.get('po');
    if (po) po.split(',').forEach(t => {
      const m = t.match(/^([wdcs])([A-Z]+)\.([A-Z]+)$/);
      if (m && T[m[2]] && T[m[3]]) ppicks[pairKey(m[1], m[2], m[3])] = m[2];
    });
    return true;
  }
  function save() {
    try { localStorage.setItem(STORE, encode()); } catch (e) { /* storage off */ }
  }
  function load() {
    if (location.hash.length > 3 && decode(location.hash.slice(1))) {
      history.replaceState(null, '', location.pathname);
      save();
      return;
    }
    try { const v = localStorage.getItem(STORE); if (v) decode(v); } catch (e) { /* storage off */ }
  }

  // ---------- Small render helpers ----------
  const badge = (a, cls = '') => a
    ? `<span class="pp-badge ${cls}" style="--bg:${T[a].bg};--ink:${T[a].ink}">${a}</span>`
    : `<span class="pp-badge pp-badge-tbd ${cls}">?</span>`;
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
    if (g.spread == null) return '';
    if (g.spread === 0) return 'Pick ’em';
    const fav = g.spread > 0 ? g.home : g.away;
    return `${fav} −${Math.abs(g.spread)}`;
  };
  const weekGames = w => G.filter(g => g.week === w);
  const unpicked = () => G.filter(g => !result(g));

  let toastTimer;
  function toast(msg) {
    const t = $('#pp-toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- Render: week strip ----------
  function renderWeeks() {
    let h = '';
    for (let w = 1; w <= 18; w++) {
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
    const score = fin ? (side === 'h' ? g.hs : g.as) : '';
    const rec = st.S[a].rec;
    return `<button class="pp-team pp-${side === 'h' ? 'home' : 'away'}${won ? ' win' : ''}${lost ? ' lose' : ''}${tie ? ' tie' : ''}" style="--tc:${T[a].bg}"
      data-g="${g.i}" data-pick="${side}" ${fin ? 'disabled' : ''} aria-pressed="${won}" aria-label="${T[a].city} ${T[a].name}${won ? ', picked to win' : ''}">
      ${badge(a)}
      <span class="pp-tn"><span class="pp-city">${esc(T[a].city)}</span><b>${esc(T[a].name)}</b></span>
      <span class="pp-rec">${recStr(rec)}</span>
      ${fin ? `<span class="pp-score">${score}</span>` : ''}
    </button>`;
  }

  function renderWeek(st) {
    const w = view.week;
    const gs = weekGames(w);
    const done = gs.filter(g => result(g)).length;
    const finals = gs.filter(isFinal).length;
    const first = gs[0], last = gs[gs.length - 1];
    let h = `<div class="pp-week-head">
      <div><h2>Week ${w}</h2><p>${fmtDate(first.date)} – ${fmtDate(last.date)} · ${done} of ${gs.length} decided${finals ? ` · ${finals} final` : ''}</p></div>
      <div class="pp-week-btns">
        <button class="pp-btn" data-act="fav-week" ${done === gs.length ? 'disabled' : ''}>Pick favorites</button>
        <button class="pp-btn pp-btn-quiet" data-act="clear-week" ${done === finals ? 'disabled' : ''}>Clear week</button>
      </div></div>`;
    let lastDate = '';
    for (const g of gs) {
      if (g.date !== lastDate) {
        h += `<h3 class="pp-day">${fmtDate(g.date, true)}</h3>`;
        lastDate = g.date;
      }
      const r = result(g);
      const fin = isFinal(g);
      h += `<div class="pp-game${fin ? ' final' : ''}${r ? ' decided' : ''}">
        ${teamBtn(g, 'a', st, r)}
        <div class="pp-mid">
          ${fin ? `<span class="pp-final">${r === 't' ? 'Tie' : 'Final'}</span>` : `<span class="pp-at">@</span>
          <button class="pp-tie${r === 't' ? ' on' : ''}" data-g="${g.i}" data-pick="t" aria-pressed="${r === 't'}">Tie</button>`}
        </div>
        ${teamBtn(g, 'h', st, r)}
        <div class="pp-meta"><span>${fin ? 'Final' : fmtTime(g.time)}${g.site === 'Neutral' ? ' · Neutral site' : ''}</span>${g.spread != null ? `<span>${spreadStr(g)}</span>` : ''}</div>
      </div>`;
    }
    h += `<div class="pp-pager">
      ${w > 1 ? `<button class="pp-btn pp-btn-quiet" data-week="${w - 1}">← Week ${w - 1}</button>` : '<span></span>'}
      ${w < 18 ? `<button class="pp-btn" data-week="${w + 1}">Week ${w + 1} →</button>` : `<button class="pp-btn" data-week="po">On to the playoffs →</button>`}
    </div>`;
    $('#pp-main').innerHTML = h;
  }

  // ---------- Render: playoff picture sidebar ----------
  function renderSide(st) {
    const c = view.conf;
    const seeds = st.seeds[c];
    const hunt = st.order[c].slice(7, 11);
    const row = (a, n, tag) => {
      const s = st.S[a];
      return `<li class="pp-seed${n === 1 ? ' bye' : ''}">
        <span class="pp-sn">${n}</span>${badge(a, 'sm')}
        <span class="pp-sname"><b>${esc(T[a].name)}</b><small>${tag}</small></span>
        <span class="pp-srec">${recStr(s.rec)}</span></li>`;
    };
    const log = st.logs[c].filter(l => [...seeds, ...hunt].includes(l.team));
    $('#pp-side').innerHTML = `<div class="pp-card">
      <div class="pp-side-head"><h2>Playoff picture</h2>
        <div class="pp-seg" role="tablist">${CONFS.map(x => `<button data-conf="${x}" class="${x === c ? 'on' : ''}" role="tab" aria-selected="${x === c}">${x}</button>`).join('')}</div></div>
      <ol class="pp-seeds">
        ${seeds.map((a, i) => row(a, i + 1, i === 0 ? T[a].div + ' winner · bye' : i < 4 ? T[a].div + ' winner' : 'Wild card')).join('')}
      </ol>
      <p class="pp-hunt-title">In the hunt</p>
      <ol class="pp-seeds pp-hunt" start="8">
        ${hunt.map((a, i) => row(a, i + 8, T[a].div)).join('')}
      </ol>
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
      const score = g.actual ? (g.actual.home === a ? g.actual.hs : g.actual.as) : '';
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
      const bye = `<div class="pp-match pp-bye"><span class="pp-mlabel">Bye</span><div class="pp-bt"><span class="pp-bseed">1</span>${badge(st.seeds[c][0], 'sm')}<span class="pp-bname">${esc(T[st.seeds[c][0]].name)}</span></div></div>`;
      return {
        wc: col(`pp-${c.toLowerCase()}-wc`, `${c} Wild Card`, bye + x.wc.map(g => matchCard(g, b)).join('')),
        dv: col(`pp-${c.toLowerCase()}-dv`, `${c} Divisional`, x.dv.map(g => matchCard(g, b)).join('')),
        cg: col(`pp-${c.toLowerCase()}-cg`, `${c} Championship`, matchCard(x.cg, b)),
      };
    };
    const A = confCols('AFC'), N = confCols('NFC');
    const champ = b.sb.winner;
    const sb = col('pp-sb', 'Super Bowl LXI', `${matchCard(b.sb, b)}
      <div class="pp-champ${champ ? ' on' : ''}">${champ ? `${badge(champ)}<span><small>Champion</small><b>${esc(T[champ].city)} ${esc(T[champ].name)}</b></span>` : '<span><small>Champion</small><b>Pick the bracket</b></span>'}</div>`);
    $('#pp-main').innerHTML = `<div class="pp-week-head">
      <div><h2>Playoffs</h2><p>${left ? `Seeds use the current standings. ${left} regular-season game${left === 1 ? '' : 's'} still not picked.` : 'Regular season is fully decided. Click a team to send it on.'}</p></div>
      <div class="pp-week-btns">
        <button class="pp-btn" data-act="po-chalk">Pick higher seeds</button>
        <button class="pp-btn pp-btn-quiet" data-act="po-clear" ${Object.keys(ppicks).length ? '' : 'disabled'}>Clear bracket</button>
      </div></div>
      <div class="pp-bracket">${A.wc}${A.dv}${A.cg}${sb}${N.cg}${N.dv}${N.wc}</div>`;
  }

  // ---------- Render: bottom tabs ----------
  function renderBottom(st) {
    const tabs = [['div', 'Division standings'], ['conf', 'Conference standings'], ['draft', 'Draft order']];
    $('#pp-tabs').innerHTML = tabs.map(([k, n]) => `<button data-bottom="${k}" class="${view.bottom === k ? 'on' : ''}" role="tab" aria-selected="${view.bottom === k}">${n}</button>`).join('');
    const seedTag = a => {
      const c = T[a].conf, n = st.seeds[c].indexOf(a) + 1;
      return n ? `<sup class="pp-tag${n <= 4 ? ' div' : ''}">${n}</sup>` : '';
    };
    const teamCell = (a, long) => `<td class="pp-tcell">${badge(a, 'xs')}<span>${long ? esc(T[a].city) + ' ' : ''}<b>${esc(T[a].name)}</b></span>${seedTag(a)}</td>`;
    let h = '';
    if (view.bottom === 'div') {
      h = '<div class="pp-divgrid">';
      for (const c of CONFS) for (const d of DIVS) {
        h += `<div class="pp-tblcard"><h3>${c} ${d}</h3><div class="pp-scroll"><table class="pp-tbl">
          <thead><tr><th>Team</th><th>W</th><th>L</th><th>T</th><th>Pct</th><th>Div</th><th>Conf</th><th>PF</th><th>PA</th></tr></thead><tbody>
          ${st.div[c + ' ' + d].map(a => { const s = st.S[a]; return `<tr>${teamCell(a)}<td>${s.rec.w}</td><td>${s.rec.l}</td><td>${s.rec.t}</td><td>${pctStr(s.pct)}</td><td>${recStr(s.divRec)}</td><td>${recStr(s.confRec)}</td><td>${s.pf}</td><td>${s.pa}</td></tr>`; }).join('')}
          </tbody></table></div></div>`;
      }
      h += '</div><p class="pp-note">Points for and against count real final scores only. Superscript numbers are current playoff seeds.</p>';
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
        <p class="pp-note">2027 NFL Draft, first round. Picks 1–18 go to non-playoff teams, worst record first; ties go to the team with the easier strength of schedule, then division or conference tiebreakers. Picks 19–32 go to playoff teams by the round they're knocked out. Trades and forfeited picks aren't shown.</p>`;
    }
    $('#pp-bottom-body').innerHTML = h;
  }

  function render() {
    const st = standings();
    renderWeeks();
    const po = view.week === 'po';
    document.querySelector('.pp-layout').classList.toggle('po', po);
    if (po) renderPlayoffs(st); else { renderWeek(st); renderSide(st); }
    renderBottom(st);
    save();
  }

  // ---------- Actions ----------
  const favorite = g => g.spread == null || g.spread === 0 ? 'h' : g.spread > 0 ? 'h' : 'a';
  const sim = g => {
    const s = g.spread == null ? 0 : g.spread;
    return Math.random() < 1 / (1 + Math.exp(-0.16 * s)) ? 'h' : 'a';
  };
  let resetArmed = null;

  function act(name, btn) {
    const open = list => list.filter(g => !isFinal(g));
    switch (name) {
      case 'fav-week': open(weekGames(view.week)).forEach(g => { if (!picks[g.i]) picks[g.i] = favorite(g); }); break;
      case 'clear-week': open(weekGames(view.week)).forEach(g => delete picks[g.i]); break;
      case 'fav-all': unpicked().forEach(g => { picks[g.i] = favorite(g); }); toast('Every open game now goes to the Vegas favorite'); break;
      case 'sim': unpicked().forEach(g => { picks[g.i] = sim(g); }); toast('Simulated the rest using the betting lines'); break;
      case 'reset':
        if (resetArmed !== btn) {
          resetArmed = btn; btn.textContent = 'Click again to reset'; btn.classList.add('warn');
          setTimeout(() => { if (resetArmed === btn) { resetArmed = null; btn.textContent = 'Reset all'; btn.classList.remove('warn'); } }, 3000);
          return;
        }
        resetArmed = null; btn.textContent = 'Reset all'; btn.classList.remove('warn');
        picks = {}; ppicks = {}; toast('All picks cleared'); break;
      case 'share': {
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
    }
    render();
  }

  function bind() {
    document.addEventListener('click', e => {
      const el = e.target.closest('button');
      if (!el || el.disabled || !el.closest('.pp')) return;
      if (el.dataset.week) {
        view.week = el.dataset.week === 'po' ? 'po' : +el.dataset.week;
        render();
        if (el.closest('.pp-pager')) document.querySelector('.pp-weeks-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (el.dataset.pick) {
        const i = +el.dataset.g;
        picks[i] = picks[i] === el.dataset.pick ? undefined : el.dataset.pick;
        if (!picks[i]) delete picks[i];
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

  // ---------- Start ----------
  async function start() {
    try {
      const res = await fetch('nfl-2026.json?v=' + Math.floor(Date.now() / 600000));
      const data = await res.json();
      G = data.games.filter(g => g.type === 'REG').map((g, i) => ({ ...g, i }));
      POST = data.games.filter(g => g.type !== 'REG');
    } catch (e) {
      $('#pp-main').innerHTML = '<p class="pp-note">Couldn’t load the schedule. Refresh the page to try again.</p>';
      return;
    }
    load();
    const open = G.find(g => !isFinal(g));
    view.week = open ? open.week : 'po';
    const lastFinal = [...G].reverse().find(isFinal);
    $('#pp-updated').textContent = lastFinal ? `Real scores through ${fmtDate(lastFinal.date, true)}.` : '';
    bind();
    render();
  }
  start();
})();
