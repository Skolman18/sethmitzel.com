/* Congress Tracker — votes, members (with ZIP lookup), topics, compare, follow the money, about the data.
   Uses helpers from congress.js (window.CT). */
window.CTX = (function () {
  'use strict';
  const C = window.CT;
  const { $, esc, ext, link, data, fmtDate, ord, chip, badge, resultLine, shortTitle, billRow, colhead, plural, pct, QS, PARTY, S, cleanQ } = C;
  const PER = 50;
  const CAST = { Y: 'Yes', N: 'No', P: 'Present', V: 'Did not vote', O: 'Other (e.g. named a candidate)' };
  const passedRes = r => /(passed|agreed|confirmed|sustained|adopted|invoked|elected)/i.test(r || '') && !/(not|failed|rejected|defeated)/i.test(r || '');
  const band = (h1, lede, crumbs) => `<section class="ct-band"><div class="ct-wrap"><ol class="ct-crumbs" aria-label="Breadcrumb"><li><a href="${link('congress.html')}">Congress Tracker</a></li>${crumbs.map(([h, t]) => h ? `<li><a href="${h}">${esc(t)}</a></li>` : `<li aria-current="page">${esc(t)}</li>`).join('')}</ol><h1>${h1}</h1>${lede ? `<p class="ct-lede">${lede}</p>` : ''}</div></section>`;
  const opts = (arr, sel) => arr.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const seat = m => m.chamber === 'Senate' ? `Senator, ${m.state}` : `${m.state}${m.district === 0 ? '-At large' : m.district != null ? '-' + m.district : ''}`;
  const pty = p => `<span class="ct-pty p-${esc(p)}">${esc(PARTY[p] || p || '—')}</span>`;
  const memberHref = m => link('congress-member.html', { id: m.slug });
  const pager = (id) => `<button class="ct-btn ct-btn-outline ct-more" id="${id}" hidden>Show more</button>`;
  function setQS(obj) {
    const p = new URLSearchParams();
    Object.entries(obj).forEach(([k, v]) => { if (v) p.set(k, v); });
    if (S.archive) p.set('c', S.congress);
    history.replaceState(null, '', p.toString() ? `?${p}` : location.pathname);
  }
  const margin = v => Math.abs((v.total || {}).yea - (v.total || {}).nay);
  const partyLine = v => v.R && v.D && ((v.R[0] > v.R[1] && v.D[1] > v.D[0]) || (v.R[1] > v.R[0] && v.D[0] > v.D[1]));
  const bothYes = v => v.R && v.D && v.R[0] > v.R[1] && v.D[0] > v.D[1];
  function pp(arr) { return arr ? `${arr[0]}–${arr[1]}` : '—'; }

  /* ----------------------------------------------------------- VOTES */
  async function votes() {
    const root = $('ct-root');
    let vj;
    try { vj = await data('votes.json'); } catch (e) { root.innerHTML = '<div class="ct-empty">Roll-call data is still being built. Check back after the next daily update.</div>'; return; }
    const all = (vj.votes || []).slice().reverse();
    const kinds = [...new Set(all.map(v => v.kind))].sort();
    const months = [...new Set(all.map(v => (v.date || '').slice(0, 7)).filter(Boolean))];
    const q = k => QS.get(k) || '';
    root.innerHTML = `<div class="ct-layout">
      <aside class="ct-filters" aria-label="Filter votes"><h2>Filter votes</h2>
        <div class="ct-field"><label for="v-q">Search</label><input id="v-q" type="search" placeholder="Bill number, nominee, topic" value="${esc(q('q'))}"></div>
        <div class="ct-field"><label for="v-ch">Chamber</label><select id="v-ch"><option value="">Both</option>${opts([['House', 'House'], ['Senate', 'Senate']], q('chamber'))}</select></div>
        <div class="ct-field"><label for="v-kind">Kind of vote</label><select id="v-kind"><option value="">All kinds</option>${opts(kinds.map(k => [k, k]), q('kind'))}</select></div>
        <div class="ct-field"><label for="v-res">Result</label><select id="v-res"><option value="">Any result</option>${opts([['pass', 'Passed / agreed to'], ['fail', 'Failed / rejected']], q('result'))}</select></div>
        <div class="ct-field"><label for="v-split">How the parties split</label><select id="v-split"><option value="">Any</option>${opts([['both', 'Most of both parties voted yes'], ['line', 'Parties voted opposite ways'], ['close', 'Close vote (10 or fewer)'], ['cross', 'Some members crossed party lines']], q('split'))}</select></div>
        <div class="ct-field"><label for="v-month">Month</label><select id="v-month"><option value="">Any month</option>${opts(months.map(m => [m, `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m.slice(5) - 1]} ${m.slice(0, 4)}`]), q('month'))}</select></div>
        <p class="ct-note">${badge('official')} Counts from the Clerk of the House and the U.S. Senate. “Crossed party lines” is ${badge('derived')}: members who voted against the majority of their own party.</p>
      </aside>
      <section class="ct-results"><div class="ct-results-head"><h2>Roll call votes</h2><span class="ct-count" id="ct-count"></span></div>
        <div class="ct-vhead" aria-hidden="true"><span>Date</span><span>Vote</span><span>Result</span><span>Republicans</span><span>Democrats</span></div>
        <div id="ct-list"></div>${pager('ct-more')}</section></div>`;
    let shown = PER, res = [];
    function apply() {
      const qq = $('v-q').value.trim().toLowerCase(), ch = $('v-ch').value, kind = $('v-kind').value, r = $('v-res').value, sp = $('v-split').value, mo = $('v-month').value;
      const qn = qq.replace(/[^a-z0-9]/g, '');
      res = all.filter(v => {
        if (ch && v.chamber !== ch) return false;
        if (kind && v.kind !== kind) return false;
        if (r === 'pass' && !passedRes(v.result)) return false;
        if (r === 'fail' && passedRes(v.result)) return false;
        if (sp === 'both' && !bothYes(v)) return false;
        if (sp === 'line' && !partyLine(v)) return false;
        if (sp === 'close' && margin(v) > 10) return false;
        if (sp === 'cross' && !((v.cross || {}).R || (v.cross || {}).D)) return false;
        if (mo && !(v.date || '').startsWith(mo)) return false;
        if (qq) {
          const hay = `${v.billLabel} ${v.bill} ${v.billTitle} ${v.question} ${v.desc} ${v.issue} ${v.chamber} ${v.roll}`.toLowerCase();
          if (!qq.split(/\s+/).every(w => hay.includes(w)) && !(qn && (v.bill === qn || hay.replace(/[^a-z0-9]/g, '').includes(qn)))) return false;
        }
        return true;
      });
      shown = PER;
      render();
      setQS({ q: $('v-q').value.trim(), chamber: ch, kind, result: r, split: sp, month: mo });
    }
    function row(v) {
      const what = v.billLabel ? `<b>${esc(v.billLabel)}</b> ${esc(v.billTitle ? shortTitle({ title: v.billTitle }) : v.desc)}` : esc(v.desc || v.issue || '');
      const cr = v.cross || {};
      return `<a class="ct-vrow" href="${link('congress-vote.html', { id: v.id })}">
        <span class="ct-vdate">${esc(fmtDate(v.date))}<small>${esc(v.chamber)} #${v.roll}</small></span>
        <span class="ct-vq"><b>${esc(cleanQ(v.question))}</b><span>${what}</span><small>${esc(v.kind)}</small></span>
        <span class="ct-vres ${passedRes(v.result) ? 'is-pass' : 'is-fail'}">${resultLine(v)}</span>
        <span class="ct-vp p-R"><i>R</i>${pp(v.R)}${cr.R ? `<small>${cr.R} crossed</small>` : ''}</span>
        <span class="ct-vp p-D"><i>D</i>${pp(v.D)}${cr.D ? `<small>${cr.D} crossed</small>` : ''}</span></a>`;
    }
    function render() {
      $('ct-count').textContent = plural(res.length, 'vote');
      $('ct-list').innerHTML = res.length ? res.slice(0, shown).map(row).join('') : '<div class="ct-empty">No votes match those filters.</div>';
      $('ct-more').hidden = res.length <= shown;
    }
    let t;
    $('v-q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(apply, 160); });
    ['v-ch', 'v-kind', 'v-res', 'v-split', 'v-month'].forEach(id => $(id).addEventListener('change', apply));
    $('ct-more').addEventListener('click', () => { shown += PER; render(); });
    apply();
  }

  /* ----------------------------------------------------------- VOTE (every member) */
  async function vote() {
    const root = $('ct-root');
    const id = (QS.get('id') || '').replace(/[^a-z0-9-]/gi, '');
    let v, mj;
    try { [v, mj] = await Promise.all([data(`vote/${id}.json`), data('members.json')]); } catch (e) {
      root.innerHTML = band('Vote not found', `We couldn't find that roll call in the ${ord(S.congress)} Congress. <a href="${link('congress-votes.html')}">See all votes</a>.`, [[link('congress-votes.html'), 'Votes'], ['', 'Not found']]);
      return;
    }
    document.title = `${v.chamber} roll call ${v.roll}: ${v.question} — Congress Tracker`;
    const members = mj.members || [];
    const rows = [];
    for (let i = 0; i < members.length; i++) {
      const c = (v.casts || '')[i];
      if (c && c !== '-') rows.push({ m: members[i], c, crossed: (c === 'Y' || c === 'N') && v.positions && v.positions[members[i].party] && v.positions[members[i].party] !== c });
    }
    const states = [...new Set(rows.map(r => r.m.state))].sort();
    const title = v.billLabel ? `${esc(v.billLabel)}: ${esc(shortTitle({ title: v.billTitle || v.desc }))}` : esc(v.desc || v.question);
    const crossers = rows.filter(r => r.crossed);
    const issue = `${C.REPO}/issues/new?title=${encodeURIComponent(`Congress Tracker error: ${v.chamber} roll call ${v.roll} (${v.date.slice(0, 4)})`)}&body=${encodeURIComponent(`Page: ${location.href}\n\nWhat's wrong:\n`)}`;
    root.innerHTML = band(`${esc(v.chamber)} roll call ${v.roll}: ${esc(cleanQ(v.question))}`, `${title} · ${esc(fmtDate(v.date, true))}`, [[link('congress-votes.html'), 'Votes'], ['', `${v.chamber} #${v.roll}`]]) + `
      <div class="ct-wrap ct-bill"><div>
        ${C.voteCard({ ...v, id: '' })}
        ${v.bill ? `<p><a class="ct-btn ct-btn-outline" href="${link('congress-bill.html', { id: v.bill })}">Read about ${esc(v.billLabel)} ›</a></p>` : ''}
        ${crossers.length ? `<section class="ct-panel"><h2>Voted against most of their party (${crossers.length})</h2><div class="ct-label-row">${badge('derived')}</div><ul class="ct-cols">${crossers.map(r => `<li><a href="${memberHref(r.m)}">${esc(r.m.name)}</a> <small>${esc(r.m.party)}-${esc(seat(r.m).replace('Senator, ', ''))} · ${esc(CAST[r.c])}</small></li>`).join('')}</ul></section>` : ''}
        <section class="ct-panel"><h2>How every member voted</h2>
          <div class="ct-inline-filters">
            <label>Search <input id="m-q" type="search" placeholder="Name"></label>
            <label>Party <select id="m-p"><option value="">All</option>${opts([['R', 'Republican'], ['D', 'Democrat'], ['I', 'Independent']], '')}</select></label>
            <label>Vote <select id="m-v"><option value="">All</option>${opts(Object.entries(CAST).filter(([k]) => rows.some(r => r.c === k)), '')}</select></label>
            <label>State <select id="m-s"><option value="">All</option>${opts(states.map(s => [s, s]), '')}</select></label>
          </div>
          <div class="ct-scroll"><table class="ct-table ct-members"><thead><tr><th scope="col">Member</th><th scope="col">Party</th><th scope="col">${v.chamber === 'House' ? 'District' : 'State'}</th><th scope="col">Vote</th></tr></thead><tbody id="m-body"></tbody></table></div>
          <p class="ct-note">${badge('official')} From the official ${v.chamber === 'House' ? 'Clerk of the House' : 'U.S. Senate'} record. ${v.source ? C.ext(v.source, 'Official record ›') : ''} ${v.xml ? C.ext(v.xml, 'Source data (XML) ›') : ''} · <a href="${C.safeUrl(issue)}" target="_blank" rel="noopener">Report an error</a></p>
        </section></div>
        <aside><section class="ct-side"><h2>Vote facts</h2><dl class="ct-facts">
          <div><dt>Chamber</dt><dd>${esc(v.chamber)}</dd></div><div><dt>Roll call</dt><dd>${v.roll} (session ${v.session})</dd></div>
          <div><dt>Date</dt><dd>${esc(fmtDate(v.date, true))}</dd></div><div><dt>Question</dt><dd>${esc(v.question)}</dd></div>
          <div><dt>Result</dt><dd>${esc(v.result)}</dd></div>${v.voteType ? `<div><dt>Type</dt><dd>${esc(v.voteType)}</dd></div>` : ''}
          <div><dt>Kind</dt><dd>${esc(v.kind)}</dd></div>${v.amendment ? `<div><dt>Amendment</dt><dd>${esc(v.amendment)}</dd></div>` : ''}
        </dl></section></aside></div>`;
    function render() {
      const qq = $('m-q').value.toLowerCase(), p = $('m-p').value, vv = $('m-v').value, s = $('m-s').value;
      const list = rows.filter(r => (!qq || r.m.name.toLowerCase().includes(qq)) && (!p || r.m.party === p) && (!vv || r.c === vv) && (!s || r.m.state === s))
        .sort((a, b) => a.m.last.localeCompare(b.m.last));
      $('m-body').innerHTML = list.map(r => `<tr><td><a href="${memberHref(r.m)}">${esc(r.m.name)}</a></td><td>${pty(r.m.party)}</td><td>${esc(seat(r.m).replace('Senator, ', ''))}</td><td class="ct-cast c-${r.c}">${esc(CAST[r.c])}${r.crossed ? ' <small>crossed party</small>' : ''}</td></tr>`).join('') || '<tr><td colspan="4">No members match.</td></tr>';
    }
    ['m-q', 'm-p', 'm-v', 'm-s'].forEach(i => $(i).addEventListener(i === 'm-q' ? 'input' : 'change', render));
    render();
  }

  /* ----------------------------------------------------------- MEMBERS + ZIP */
  async function members() {
    const root = $('ct-root');
    let mj;
    try { mj = await data('members.json'); } catch (e) { root.innerHTML = '<div class="ct-empty">Member data is still being built. Check back after the next daily update.</div>'; return; }
    const all = mj.members || [];
    const states = [...new Set(all.map(m => m.state))].sort();
    const q = k => QS.get(k) || '';
    root.innerHTML = `${S.archive ? '' : `<section class="ct-zip" id="zip" aria-labelledby="zip-h"><h2 id="zip-h">Find your representatives</h2>
        <p>Enter your 5-digit ZIP code to see your U.S. House member and your two senators. Your ZIP never leaves your browser except to load a small public file for the first three digits; nothing is saved.</p>
        <form id="zip-form" class="ct-search ct-zip-form"><label class="ct-sr" for="zip-in">ZIP code</label><input id="zip-in" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="ZIP code, e.g. 58501" autocomplete="postal-code"><button class="ct-btn" type="submit">Find</button></form>
        <div id="zip-out" aria-live="polite"></div></section>`}
      <div class="ct-layout">
      <aside class="ct-filters" aria-label="Filter members"><h2>Filter members</h2>
        <div class="ct-field"><label for="mm-q">Name</label><input id="mm-q" type="search" value="${esc(q('q'))}"></div>
        <div class="ct-field"><label for="mm-ch">Chamber</label><select id="mm-ch"><option value="">Both</option>${opts([['House', 'House'], ['Senate', 'Senate']], q('chamber'))}</select></div>
        <div class="ct-field"><label for="mm-p">Party</label><select id="mm-p"><option value="">All</option>${opts([['R', 'Republican'], ['D', 'Democrat'], ['I', 'Independent']], q('party'))}</select></div>
        <div class="ct-field"><label for="mm-s">State</label><select id="mm-s"><option value="">All states</option>${opts(states.map(s => [s, s]), q('state'))}</select></div>
        <div class="ct-field"><label for="mm-sort">Sort by</label><select id="mm-sort">${opts([['name', 'Name'], ['state', 'State'], ['missed', 'Most missed votes'], ['party', 'Votes with party most'], ['partyl', 'Votes with party least'], ['votes', 'Most votes cast']], q('sort') || 'name')}</select></div>
        ${S.archive ? '' : `<label class="ct-check"><input type="checkbox" id="mm-cur"${q('all') ? '' : ' checked'}> <span>Current members only <small>Uncheck to include members who left during this Congress</small></span></label>`}
        <p class="ct-note">${badge('derived')} Attendance and party-line numbers are counted from every official roll call this Congress.</p>
      </aside>
      <section class="ct-results"><div class="ct-results-head"><h2>Members</h2><span class="ct-count" id="ct-count"></span></div>
        <div class="ct-scroll"><table class="ct-table ct-members"><thead><tr><th scope="col">Member</th><th scope="col">Party</th><th scope="col">Seat</th><th scope="col">In Congress since</th><th scope="col">Votes cast</th><th scope="col">Missed</th><th scope="col">With own party</th></tr></thead><tbody id="mm-body"></tbody></table></div>
        <p class="ct-note">“Missed” is the share of roll calls the member was eligible for but didn't vote in. “With own party” is how often the member voted the same way as most of their party on votes where they voted yes or no. Neither number says anything about why a member voted the way they did.</p>
      </section></div>`;
    const missed = m => pct(m.missed, m.votes);
    function render() {
      const qq = $('mm-q').value.toLowerCase(), ch = $('mm-ch').value, p = $('mm-p').value, s = $('mm-s').value, so = $('mm-sort').value;
      const cur = $('mm-cur') ? $('mm-cur').checked : false;
      const list = all.filter(m => (!qq || m.name.toLowerCase().includes(qq)) && (!ch || m.chamber === ch) && (!p || m.party === p) && (!s || m.state === s) && (!cur || m.current));
      const cmp = { name: (a, b) => a.last.localeCompare(b.last), state: (a, b) => a.state.localeCompare(b.state) || (a.district ?? -1) - (b.district ?? -1),
        missed: (a, b) => missed(b) - missed(a), party: (a, b) => (b.withParty ?? -1) - (a.withParty ?? -1), partyl: (a, b) => (a.withParty ?? 101) - (b.withParty ?? 101),
        votes: (a, b) => b.votes - a.votes }[so];
      list.sort(cmp);
      $('ct-count').textContent = plural(list.length, 'member');
      $('mm-body').innerHTML = list.map(m => `<tr><td><a href="${memberHref(m)}">${esc(m.name)}</a>${m.current || S.archive ? '' : ' <small class="ct-muted">(left office)</small>'}</td><td>${pty(m.party)}</td><td>${esc(seat(m))}</td><td>${esc(m.since || '—')}</td><td>${m.votes.toLocaleString()}</td><td>${missed(m)}%</td><td>${m.withParty == null ? '—' : m.withParty + '%'}</td></tr>`).join('') || '<tr><td colspan="7">No members match.</td></tr>';
      setQS({ q: $('mm-q').value, chamber: ch, party: p, state: s, sort: so === 'name' ? '' : so, all: $('mm-cur') && !cur ? '1' : '' });
    }
    ['mm-q', 'mm-ch', 'mm-p', 'mm-s', 'mm-sort', 'mm-cur'].forEach(i => $(i) && $(i).addEventListener(i === 'mm-q' ? 'input' : 'change', render));
    render();
    if (!S.archive) zipFinder(all);
  }

  function zipFinder(all) {
    const form = $('zip-form'), out = $('zip-out');
    const current = all.filter(m => m.current);
    async function card(m, role) {
      if (!m) return `<div class="ct-rep is-empty"><span class="ct-rep-role">${esc(role)}</span><p>No current voting member found for this seat. It may be vacant, or the area may be represented by a non-voting delegate.</p></div>`;
      let full = {};
      try { full = await data(`member/${m.slug}.json`); } catch (e) { /* stats still shown */ }
      const ct = full.contact || {};
      return `<div class="ct-rep"><span class="ct-rep-role">${esc(role)}</span><h3><a href="${memberHref(m)}">${esc(m.name)}</a></h3><p>${pty(m.party)} · ${esc(seat(m))}${m.since ? ` · in Congress since ${esc(m.since)}` : ''}</p>
        <p class="ct-rep-stats"><span><b>${m.votes.toLocaleString()}</b> votes cast</span><span><b>${pct(m.missed, m.votes)}%</b> missed</span><span><b>${m.withParty ?? '—'}%</b> with own party</span></p>
        <p class="ct-rep-links">${ct.url ? C.ext(ct.url, 'Official website') : ''}${ct.phone ? `<a href="tel:${esc(ct.phone.replace(/[^0-9+]/g, ''))}">${esc(ct.phone)}</a>` : ''}${ct.contact_form ? C.ext(ct.contact_form, 'Contact form') : ''}<a href="${memberHref(m)}">Voting record ›</a></p>
        ${ct.address ? `<p class="ct-muted">${esc(ct.address)}</p>` : ''}</div>`;
    }
    async function show(state, district, rows, meta) {
      const rep = current.find(m => m.chamber === 'House' && m.state === state && m.district === district);
      const sens = current.filter(m => m.chamber === 'Senate' && m.state === state);
      const cards = await Promise.all([card(rep, `U.S. Representative · ${state}${district === 0 ? ' at-large' : '-' + district}`), card(sens[0], `U.S. Senator · ${state}`), card(sens[1], `U.S. Senator · ${state}`)]);
      $('zip-reps').innerHTML = `<div class="ct-rep-grid">${cards.join('')}</div>`;
    }
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const z = $('zip-in').value.trim();
      if (!/^\d{5}$/.test(z)) { out.innerHTML = '<p class="ct-warn">Please enter a 5-digit ZIP code.</p>'; return; }
      out.innerHTML = '<p class="ct-muted">Looking up…</p>';
      let rows, meta = {};
      try {
        const [bucket, m] = await Promise.all([C.getJSON(`congress/zip/${z.slice(0, 3)}.json`), C.getJSON('congress/zip/meta.json').catch(() => ({}))]);
        rows = bucket[z]; meta = m;
        if (rows && rows.length > 1) { const big = rows.filter(r => r[2] >= 0.005); if (big.length) rows = big; } // drop slivers under 0.5% of the ZIP's area
      } catch (err) { rows = null; }
      const fallback = `<a href="https://www.house.gov/representatives/find-your-representative" target="_blank" rel="noopener">house.gov's lookup</a>`;
      if (!rows || !rows.length) { out.innerHTML = `<p class="ct-warn">We couldn't match ZIP ${esc(z)} to a congressional district. Some ZIP codes (like P.O. boxes or single buildings) aren't in the Census Bureau's ZIP areas. Try a nearby ZIP, or use ${fallback} with your full address.</p>`; return; }
      const note = `<p class="ct-note">${badge('official')} ZIP-to-district match from the U.S. Census Bureau (${esc(meta.label || 'ZIP Code Tabulation Areas')}). ZIP codes don't follow district lines, so for an exact answer use ${fallback} with your street address.</p>`;
      if (rows.length === 1) {
        out.innerHTML = `<div id="zip-reps"></div>${note}`;
        await show(rows[0][0], rows[0][1], rows, meta);
      } else {
        out.innerHTML = `<fieldset class="ct-pick"><legend>ZIP ${esc(z)} is split between ${rows.length} congressional districts. Which one is yours?</legend>${rows.map((r, i) => `<label><input type="radio" name="zipd" value="${i}"${i === 0 ? ' checked' : ''}> ${esc(r[0])}${r[1] === 0 ? ' at-large' : ' District ' + r[1]} <small>(about ${Math.round(r[2] * 100)}% of this ZIP's area)</small></label>`).join('')}<p class="ct-muted">Not sure? Check with ${fallback} using your street address.</p></fieldset><div id="zip-reps"></div>${note}`;
        const go = () => { const r = rows[+document.querySelector('input[name=zipd]:checked').value]; show(r[0], r[1], rows, meta); };
        out.querySelectorAll('input[name=zipd]').forEach(i => i.addEventListener('change', go));
        go();
      }
    });
    if (location.hash === '#zip') setTimeout(() => $('zip-in').focus(), 50);
  }

  /* ----------------------------------------------------------- MEMBER */
  async function member() {
    const root = $('ct-root');
    const id = (QS.get('id') || '').replace(/[^A-Za-z0-9-]/g, '');
    let m, vj;
    try { [m, vj] = await Promise.all([data(`member/${id}.json`), data('votes.json')]); } catch (e) {
      root.innerHTML = band('Member not found', `That member didn't cast a recorded vote in the ${ord(S.congress)} Congress. <a href="${link('congress-members.html')}">See all members</a>.`, [[link('congress-members.html'), 'Members'], ['', 'Not found']]);
      return;
    }
    document.title = `${m.name} — voting record — Congress Tracker`;
    const vs = vj.votes || [];
    const rec = [];
    for (let i = 0; i < vs.length; i++) { const c = (m.casts || '')[i]; if (c && c !== '-') rec.push({ v: vs[i], c }); }
    rec.reverse();
    const ct = m.contact || {};
    const missedPct = pct(m.missed, m.votes);
    const issue = `${C.REPO}/issues/new?title=${encodeURIComponent(`Congress Tracker error: ${m.name}`)}&body=${encodeURIComponent(`Page: ${location.href}\n\nWhat's wrong:\n`)}`;
    root.innerHTML = band(esc(m.name), `${PARTY[m.party] || esc(m.partyName || '')} · ${esc(seat(m))}${m.since ? ` · in the ${esc(m.chamber)} since ${esc(m.since)}` : ''}${m.current || S.archive ? '' : ' · no longer in office'}`, [[link('congress-members.html'), 'Members'], ['', m.name]]) + `
      <div class="ct-wrap ct-bill"><div>
        <section class="ct-panel"><h2>Voting record in the ${ord(S.congress)} Congress</h2><div class="ct-label-row">${badge('derived')}</div>
          <div class="ct-kv ct-kv-5">
            <div><span>Roll calls eligible</span><b>${m.votes.toLocaleString()}</b></div>
            <div><span>Voted yes</span><b>${pct(m.yea, m.votes)}%</b><em>${m.yea.toLocaleString()} votes</em></div>
            <div><span>Voted no</span><b>${pct(m.nay, m.votes)}%</b><em>${m.nay.toLocaleString()} votes</em></div>
            <div><span>Missed</span><b>${missedPct}%</b><em>${m.missed.toLocaleString()} votes</em></div>
            <div><span>With own party</span><b>${m.withParty ?? '—'}%</b><em>on yes/no votes</em></div>
          </div>
          <p class="ct-note">Counted from every official House and Senate roll call while ${esc(m.name)} served this Congress${m.present ? ` (also ${m.present} “present” vote${m.present === 1 ? '' : 's'})` : ''}. “With own party” means voting the same way as most ${esc(PARTY[m.party] || '')}s on that roll call; it doesn't explain the member's reasons.</p>
        </section>
        <section class="ct-panel"><h2>How ${esc(m.name)} voted</h2>
          <div class="ct-inline-filters">
            <label>Search <input id="r-q" type="search" placeholder="Bill, topic, nominee"></label>
            <label>Kind <select id="r-k"><option value="">All roll calls</option>${opts([...new Set(rec.map(r => r.v.kind))].sort().map(k => [k, k]), QS.get('kind') || 'Legislation')}</select></label>
            <label>Their vote <select id="r-c"><option value="">Any</option>${opts(Object.entries(CAST).filter(([k]) => rec.some(r => r.c === k)), '')}</select></label>
          </div>
          <div class="ct-scroll"><table class="ct-table ct-record"><thead><tr><th scope="col">Date</th><th scope="col">Vote</th><th scope="col">${esc(m.name.split(' ').slice(-1)[0])}</th><th scope="col">Result</th></tr></thead><tbody id="r-body"></tbody></table></div>
          ${pager('r-more')}
        </section>
        ${(m.sponsored || []).length ? `<section class="ct-panel"><h2>Sponsored bills that got a floor vote</h2><ul class="ct-doclist">${m.sponsored.map(b => `<li><a href="${link('congress-bill.html', { id: b.id })}">${esc(b.label)}</a> ${esc(shortTitle({ title: b.title }))}<span>${chip(b.status || '')}</span></li>`).join('')}</ul><p class="ct-note">This tracker covers bills with recorded floor votes. ${m.links && m.links.congress ? C.ext(m.links.congress, 'Every bill this member sponsored, on Congress.gov ›') : ''}</p></section>` : ''}
      </div>
      <aside>
        <section class="ct-side"><h2>Profile</h2><dl class="ct-facts">
          <div><dt>Party</dt><dd>${esc(m.partyName || PARTY[m.party] || '')}</dd></div>
          <div><dt>${m.chamber === 'Senate' ? 'State' : 'District'}</dt><dd>${esc(seat(m).replace('Senator, ', ''))}</dd></div>
          <div><dt>Chamber</dt><dd>${esc(m.chambers.join(' and '))}</dd></div>
          ${m.since ? `<div><dt>In the ${esc(m.chamber)} since</dt><dd>${esc(m.since)}</dd></div>` : ''}
          <div><dt>Votes this Congress</dt><dd>${esc(fmtDate(m.firstVote))} – ${esc(fmtDate(m.lastVote))}</dd></div>
        </dl></section>
        ${Object.keys(ct).length ? `<section class="ct-side ct-links"><h2>Contact</h2>${ct.url ? C.ext(ct.url, 'Official website ›') : ''}${ct.contact_form ? C.ext(ct.contact_form, 'Contact form ›') : ''}${ct.phone ? `<a href="tel:${esc(ct.phone.replace(/[^0-9+]/g, ''))}">${esc(ct.phone)}</a>` : ''}${ct.address ? `<p class="ct-muted">${esc(ct.address)}</p>` : ''}</section>` : ''}
        ${(m.committees || []).length ? `<section class="ct-side"><h2>Committees</h2><ul class="ct-comm">${m.committees.map(c => `<li><b>${esc(c.name)}</b>${c.title ? ` <em>${esc(c.title)}</em>` : ''}${(c.subcommittees || []).length ? `<small>${esc(c.subcommittees.join(' · '))}</small>` : ''}</li>`).join('')}</ul><p class="ct-note">Current assignments, from the public-domain congress-legislators project.</p></section>` : ''}
        <section class="ct-side ct-links"><h2>Official records</h2>${m.links && m.links.congress ? C.ext(m.links.congress, 'Congress.gov profile ›') : ''}${m.links && m.links.bioguide ? C.ext(m.links.bioguide, 'Biographical Directory ›') : ''}<a href="${C.safeUrl(issue)}" target="_blank" rel="noopener">Report an error ›</a></section>
      </aside></div>`;
    let shown = PER, res = [];
    function render(reset) {
      if (reset) shown = PER;
      const qq = $('r-q').value.toLowerCase(), k = $('r-k').value, c = $('r-c').value;
      res = rec.filter(r => (!k || r.v.kind === k) && (!c || r.c === c) && (!qq || `${r.v.billLabel} ${r.v.bill} ${r.v.billTitle} ${r.v.question} ${r.v.desc}`.toLowerCase().includes(qq)));
      $('r-body').innerHTML = res.slice(0, shown).map(({ v, c: cc }) => `<tr><td>${esc(fmtDate(v.date))}<small>${esc(v.chamber)} #${v.roll}</small></td><td><a href="${link('congress-vote.html', { id: v.id })}">${v.billLabel ? `<b>${esc(v.billLabel)}</b> ` : ''}${esc(cleanQ(v.question))}</a><small>${esc(v.billTitle ? shortTitle({ title: v.billTitle }) : v.desc)}</small></td><td class="ct-cast c-${cc}">${esc(CAST[cc])}</td><td>${resultLine(v)}</td></tr>`).join('') || '<tr><td colspan="4">No votes match.</td></tr>';
      $('r-more').hidden = res.length <= shown;
    }
    $('r-q').addEventListener('input', () => render(true));
    ['r-k', 'r-c'].forEach(i => $(i).addEventListener('change', () => render(true)));
    $('r-more').addEventListener('click', () => { shown += PER; render(); });
    render(true);
  }

  /* ----------------------------------------------------------- TOPICS */
  async function topics() {
    const root = $('ct-root');
    const idx = await data('index.json');
    const bills = (idx.bills || []).filter(b => b.kind !== 'House Rule');
    const area = QS.get('area'), subj = QS.get('subject');
    const note = `<p class="ct-note">${badge('crs')} Every bill gets one official policy area and a set of subject terms from the Congressional Research Service's legislative indexing vocabulary. This site doesn't assign topics automatically; a bill can appear under many subjects.</p>`;
    if (area || subj) {
      const list = bills.filter(b => area ? b.policyArea === area : (b.subjects || []).includes(subj));
      const subjects = {};
      if (area) list.forEach(b => (b.subjects || []).forEach(s => { subjects[s] = (subjects[s] || 0) + 1; }));
      const top = Object.entries(subjects).filter(([s]) => s !== area).sort((a, b) => b[1] - a[1]).slice(0, 24);
      root.innerHTML = `<div class="ct-topic-head"><a href="${link('congress-topics.html')}">‹ All topics</a><h2>${esc(area || subj)}</h2><p>${plural(list.length, 'bill')} with a recorded vote · ${list.filter(b => b.status === 'Became Law').length} became law</p></div>
        ${top.length ? `<div class="ct-pills">${top.map(([s, c]) => `<a class="ct-pill" href="${link('congress-topics.html', { subject: s })}">${esc(s)} <span>${c}</span></a>`).join('')}</div>` : ''}
        <section class="ct-results">${colhead}<div class="ct-list">${list.sort((a, b) => (b.lastVote || '').localeCompare(a.lastVote || '')).map(billRow).join('') || '<div class="ct-empty">No bills.</div>'}</div></section>${note}`;
      return;
    }
    const areas = {};
    bills.forEach(b => { const a = b.policyArea || 'Not yet assigned'; (areas[a] = areas[a] || []).push(b); });
    const subjects = {};
    bills.forEach(b => (b.subjects || []).forEach(s => { subjects[s] = (subjects[s] || 0) + 1; }));
    const subjList = Object.entries(subjects).sort((a, b) => b[1] - a[1]);
    root.innerHTML = `<h2 class="ct-h2">Policy areas</h2><div class="ct-area-grid">${Object.entries(areas).sort((a, b) => b[1].length - a[1].length).map(([a, l]) => `<a class="ct-area" href="${link('congress-topics.html', { area: a })}"><b>${esc(a)}</b><span>${plural(l.length, 'bill')} · ${l.filter(b => b.status === 'Became Law').length} law${l.filter(b => b.status === 'Became Law').length === 1 ? '' : 's'}</span></a>`).join('')}</div>
      <h2 class="ct-h2">Subjects</h2><div class="ct-field ct-subj-search"><label for="t-q">Find a subject (e.g. artificial intelligence, Medicare, small business)</label><input id="t-q" type="search"></div>
      <div class="ct-pills" id="t-list"></div>${note}`;
    function render() {
      const qq = $('t-q').value.toLowerCase().trim();
      const l = (qq ? subjList.filter(([s]) => s.toLowerCase().includes(qq)) : subjList.slice(0, 80));
      $('t-list').innerHTML = l.map(([s, c]) => `<a class="ct-pill" href="${link('congress-topics.html', { subject: s })}">${esc(s)} <span>${c}</span></a>`).join('') || '<p class="ct-muted">No subject matches.</p>';
    }
    $('t-q').addEventListener('input', render);
    render();
  }

  /* ----------------------------------------------------------- COMPARE */
  async function compare() {
    const root = $('ct-root');
    const idx = (await data('index.json')).bills || [];
    let ids = (QS.get('ids') || '').toLowerCase().split(',').map(s => s.replace(/[^a-z0-9]/g, '')).filter(Boolean).slice(0, 3);
    ids = [...new Set(ids)].filter(i => idx.some(b => b.id === i));
    const picker = `<form class="ct-search ct-compare-pick" id="c-form"><label class="ct-sr" for="c-in">Add a bill</label><input id="c-in" list="c-list" placeholder="Add a bill by number or name (e.g. H.R. 1)" autocomplete="off"><datalist id="c-list">${idx.filter(b => b.kind !== 'House Rule').map(b => `<option value="${esc(b.label)} — ${esc(shortTitle(b))}">`).join('')}</datalist><button class="ct-btn" type="submit">Add</button></form>`;
    if (!ids.length) {
      root.innerHTML = `${picker}<div class="ct-empty">Pick up to three bills to compare. Tip: open any bill and use “Compare with another bill”, or compare a House bill with its Senate companion under “Related bills”.</div>`;
    } else {
      const bills = await Promise.all(ids.map(i => data(`bill/${i}.json`)));
      const cols = bills.map(b => ({ b, d: b.detail || {} }));
      const shared = (() => { const sets = cols.map(c => new Set(c.b.subjects || [])); return [...sets[0]].filter(s => sets.every(x => x.has(s))); })();
      const relOf = (a, b) => ((a.d.relatedBills || []).find(r => r.id === b.b.id) || {}).relationship || [];
      const rows = [
        ['Status', c => chip(c.b.status) + (c.b.laws && c.b.laws.length ? `<small>${esc(c.b.laws.join(', '))}</small>` : '')],
        ['Type', c => esc(C.originOf(c.b))],
        ['Introduced', c => esc(fmtDate(c.b.introduced))],
        ['Sponsor', c => c.b.sponsor ? `${esc(c.b.sponsor.name)}` : '—'],
        ['Policy area', c => esc(c.b.policyArea || '—')],
        ['Purpose (CRS summary)', c => c.b.hasSummary ? esc(c.b.summary) : `<span class="ct-muted">${c.b.summary ? esc(c.b.summary) + ' (from the official title)' : 'No CRS summary yet'}</span>`, 'crs'],
        ['Main provisions', c => (c.b.bullets || []).length ? `<ul class="ct-bullets">${c.b.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<span class="ct-muted">Not available</span>', 'crs'],
        ['CBO cost estimate', c => (c.d.cbo || []).length ? c.d.cbo.map(x => `${ext(x.url, esc(x.title))}<small>${esc(fmtDate(x.date))}</small>`).join('') : '<span class="ct-muted">No official CBO cost estimate was located.</span>', 'estimate'],
        ['Committees', c => (c.d.committees || []).map(x => esc(x.name)).join('<br>') || '—'],
        ['Cosponsors', c => `${(c.b.cosponsors || 0)} ${Object.entries(c.b.cosponsorParty || {}).map(([k, v]) => `<span class="ct-pty p-${esc(k)}">${v} ${esc(k)}</span>`).join(' ')}`],
        ['Deciding votes (R yes–no / D yes–no)', c => (c.b.bipartisan || []).map(x => `${esc(x.chamber)}: R ${x.R.yea}–${x.R.nay} · D ${x.D.yea}–${x.D.nay}<small>${esc(x.result)}, ${esc(fmtDate(x.date))}</small>`).join('') || '—', 'derived'],
        ['Subjects', c => (c.b.subjects || []).slice(0, 25).map(s => shared.includes(s) ? `<b>${esc(s)}</b>` : esc(s)).join(' · ') || '—'],
        ['Relationship', c => cols.filter(o => o !== c).map(o => { const r = relOf(c, o); return r.length ? `To ${esc(o.b.label)}: ${esc(r.join(', '))}` : ''; }).filter(Boolean).join('<br>') || '<span class="ct-muted">No official relationship listed</span>'],
      ];
      const body = rows.map(([label, f, src]) => {
        const vals = cols.map(f);
        const diff = new Set(vals.map(v => v.replace(/<[^>]+>/g, '').trim())).size > 1;
        return `<tr class="${diff ? 'is-diff' : ''}"><th scope="row">${esc(label)}${src ? `<div>${badge(src)}</div>` : ''}${diff && cols.length > 1 ? '<small>Differs</small>' : ''}</th>${vals.map(v => `<td>${v}</td>`).join('')}</tr>`;
      }).join('');
      root.innerHTML = `${ids.length < 3 ? picker : ''}
        <div class="ct-scroll ct-compare-wrap"><table class="ct-table ct-compare"><thead><tr><th scope="col"></th>${cols.map(c => `<th scope="col"><a href="${link('congress-bill.html', { id: c.b.id })}">${esc(c.b.label)}</a><span>${esc(shortTitle(c.b))}</span><button type="button" class="ct-x" data-rm="${esc(c.b.id)}" aria-label="Remove ${esc(c.b.label)}">Remove</button></th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>
        <p class="ct-note">Rows marked “Differs” have different official values. Provisions are shown exactly as CRS describes them; this site doesn't judge whether provisions in different bills are equivalent. ${shared.length ? `Subjects in <b>bold</b> are shared by every bill (${shared.length}).` : ''}</p>`;
      root.querySelectorAll('[data-rm]').forEach(btn => btn.addEventListener('click', () => go(ids.filter(i => i !== btn.dataset.rm))));
    }
    function go(list) { location.href = link('congress-compare.html', list.length ? { ids: list.join(',') } : {}); }
    const form = $('c-form');
    if (form) form.addEventListener('submit', e => {
      e.preventDefault();
      const v = $('c-in').value.split('—')[0].trim();
      const m = C.makeMatcher(v);
      let hit = m && m.exactId ? idx.find(b => b.id === m.exactId) : null;
      if (!hit && m) hit = idx.filter(b => b.kind !== 'House Rule').map(b => [b, m.test(C.haystack(b), b._words)]).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).map(x => x[0])[0];
      if (!hit) { $('c-in').setCustomValidity('No bill found'); $('c-in').reportValidity(); setTimeout(() => $('c-in').setCustomValidity(''), 1500); return; }
      go([...ids, hit.id].slice(0, 3));
    });
  }

  /* ----------------------------------------------------------- FOLLOW THE MONEY */
  async function money() {
    const root = $('ct-root');
    const idx = await data('index.json');
    const bills = (idx.bills || []).filter(b => b.kind !== 'House Rule');
    const withCbo = bills.filter(b => (b.cbo || []).length).sort((a, b) => ((b.cbo[0] || {}).date || '').localeCompare((a.cbo[0] || {}).date || ''));
    const grp = (re, extra) => bills.filter(b => re.test(b.title + ' ' + (b.officialTitle || '')) || (extra && extra(b)));
    const groups = [
      ['Appropriations and funding bills', 'Bills that actually provide money (appropriations), including continuing resolutions that keep the government funded.', grp(/appropriation|continuing appropriations/i)],
      ['Budget resolutions', 'Congress\'s budget plan. It sets spending and revenue targets and isn\'t signed by the President, so it doesn\'t spend money itself.', grp(/congressional budget for the United States Government/i)],
      ['Rescissions (canceling approved money)', 'Bills that cancel money Congress already approved.', grp(/rescind|rescission/i)],
      ['Tax legislation', 'Bills CRS files under Taxation.', bills.filter(b => b.policyArea === 'Taxation')],
      ['Debt limit', 'Bills dealing with the federal debt limit.', grp(/debt limit|public debt limit|statutory limit on the public debt/i)],
    ].filter(g => g[2].length);
    const mini = b => `<li><a href="${link('congress-bill.html', { id: b.id })}"><b>${esc(b.label)}</b> ${esc(shortTitle(b))}</a><span>${chip(b.status)}${(b.cbo || []).length ? ' · CBO estimate' : ''}</span></li>`;
    root.innerHTML = `
      <div class="ct-explain">
        <div><h3>Authorized ≠ spent</h3><p><b>Authorizing</b> a program sets how much it <em>may</em> get. <b>Appropriating</b> actually provides the money. Agencies then <b>obligate</b> it (sign contracts and grants) and <b>outlays</b> are the money actually paid out. This page never treats an authorization as money spent.</p></div>
        <div><h3>What a CBO estimate is</h3><p>The nonpartisan Congressional Budget Office estimates how a bill would change federal spending and revenue, usually over 5 and 10 years. These are official estimates, not guarantees. Each one is linked to CBO's own report so you see their exact figures and assumptions.</p></div>
        <div><h3>What this site doesn't do</h3><p>No per-taxpayer costs and no numbers of our own. Turning a federal total into a “cost to you” requires assumptions that change the answer a lot, so it isn't shown. If no official estimate exists, the bill's page says so.</p></div>
      </div>
      <section class="ct-panel"><h2>Bills with an official CBO cost estimate (${withCbo.length})</h2><div class="ct-label-row">${badge('estimate')}</div>
        ${withCbo.length ? `<div class="ct-scroll"><table class="ct-table ct-money"><thead><tr><th scope="col">Bill</th><th scope="col">Status</th><th scope="col">CBO estimate</th><th scope="col">Published</th></tr></thead><tbody>${withCbo.map(b => `<tr><td><a href="${link('congress-bill.html', { id: b.id })}"><b>${esc(b.label)}</b></a> ${esc(shortTitle(b))}</td><td>${chip(b.status)}</td><td>${b.cbo.map(c => ext(c.url, esc(c.title))).join('<br>')}</td><td>${b.cbo.map(c => esc(fmtDate(c.date))).join('<br>')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="ct-muted">No CBO estimates are linked yet.</p>'}
        <p class="ct-note">${plural(bills.length - withCbo.length, 'bill')} with a recorded vote have no CBO estimate in the official record. ${ext('https://www.cbo.gov/cost-estimates', 'All CBO cost estimates ›')}</p></section>
      ${groups.map(([t, d, l]) => `<section class="ct-panel"><h2>${esc(t)} (${l.length})</h2><p class="ct-note">${esc(d)}</p><ul class="ct-doclist">${l.map(mini).join('')}</ul></section>`).join('')}
      <section class="ct-panel"><h2>Where to follow federal money further</h2><ul class="ct-doclist">
        <li>${ext('https://www.usaspending.gov/', 'USAspending.gov')}<span>What agencies actually obligated and paid out, by program, contractor and place</span></li>
        <li>${ext('https://www.cbo.gov/topics/budget', 'CBO budget projections')}<span>Deficits, debt and spending outlook</span></li>
        <li>${ext('https://fiscaldata.treasury.gov/', 'Treasury Fiscal Data')}<span>Daily and monthly federal spending, revenue and debt</span></li>
      </ul></section>`;
  }

  /* ----------------------------------------------------------- ABOUT THE DATA */
  async function dataPage() {
    const root = $('ct-root');
    const [cj, meta, zip, floor, intro] = await Promise.all([C.getJSON('congress/congresses.json').catch(() => ({ congresses: [] })), data('meta.json').catch(() => null),
      C.getJSON('congress/zip/meta.json').catch(() => null), C.getJSON('congress/floor.json').catch(() => null), C.getJSON('congress/introduced.json').catch(() => null)]);
    const q = (meta && meta.quality) || {};
    const idList = (arr, max) => (arr || []).slice(0, max || 60).map(x => typeof x === 'string' ? `<a href="${link('congress-bill.html', { id: x })}">${esc(x.toUpperCase())}</a>` : `<a href="${link('congress-bill.html', { id: x.id })}">${esc(x.id.toUpperCase())}</a> ${esc(x.note)}`).join(', ');
    const qRow = (label, arr, explain) => `<tr><th scope="row">${label}<small>${explain}</small></th><td>${(arr || []).length}</td><td>${(arr || []).length ? `<details><summary>Show</summary><p>${idList(arr)}${(arr || []).length > 60 ? ' …' : ''}</p></details>` : '—'}</td></tr>`;
    const errs = meta && meta.errors ? Object.entries(meta.errors) : [];
    root.innerHTML = `
      <section class="ct-panel"><h2>Update status</h2>
        <div class="ct-scroll"><table class="ct-table"><thead><tr><th scope="col">Congress</th><th scope="col">Bills</th><th scope="col">Roll calls</th><th scope="col">Last successful update</th></tr></thead><tbody>
        ${(cj.congresses || []).map(c => `<tr><td>${ord(c.congress)}${c.current ? ' (current)' : ' (archive)'}</td><td>${(c.bills || 0).toLocaleString()}</td><td>${(c.rollCalls || 0).toLocaleString()}</td><td>${esc(c.lastSuccess ? C.fmtStamp(c.lastSuccess) : 'Not yet')}</td></tr>`).join('')}
        </tbody></table></div>
        ${meta ? `<p>${meta.ok ? '✓ The most recent update reached every official source.' : `The most recent update (${esc(C.fmtStamp(meta.lastAttempt))}) had problems. Pages show data from the last successful update and say so at the top.`}</p>` : ''}
        ${errs.length ? `<details class="ct-more-box"><summary>Problems logged in the last update (${errs.reduce((n, [, v]) => n + v.length, 0)})</summary><ul>${errs.map(([k, v]) => `<li><b>${esc(k)}</b>: ${v.map(esc).join('; ')}</li>`).join('')}</ul></details>` : ''}
        <p class="ct-note">Updates run every morning around 5:15 a.m. Central. A source that fails is retried the next day. Nothing already collected is deleted when a source is down.</p></section>

      <section class="ct-panel"><h2>Where the information comes from</h2><div class="ct-scroll"><table class="ct-table ct-sourcetab"><thead><tr><th scope="col">Information</th><th scope="col">Official source</th><th scope="col">How it's used</th></tr></thead><tbody>
        <tr><td>House votes and how each member voted</td><td>${ext('https://clerk.house.gov/Votes', 'Clerk of the U.S. House')} (roll-call XML)</td><td>Copied as published; party totals and crossovers are counted from it</td></tr>
        <tr><td>Senate votes and how each senator voted</td><td>${ext('https://www.senate.gov/legislative/votes_new.htm', 'U.S. Senate')} (roll-call XML)</td><td>Copied as published; counted the same way</td></tr>
        <tr><td>Bill titles, sponsors, cosponsors, actions, committees, text versions, CBO links, CRS summaries</td><td>${ext('https://www.govinfo.gov/bulkdata/BILLSTATUS', 'GovInfo bill status data')} (Government Publishing Office, same data as Congress.gov)</td><td>Copied as published</td></tr>
        <tr><td>Bill summaries</td><td>Congressional Research Service, Library of Congress</td><td>Shown as written; key points split from its paragraphs</td></tr>
        <tr><td>Cost estimates</td><td>${ext('https://www.cbo.gov/cost-estimates', 'Congressional Budget Office')}</td><td>Linked by title and date; figures are not copied or recalculated</td></tr>
        <tr><td>Member names, terms, contact info, committees</td><td>${ext('https://github.com/unitedstates/congress-legislators', 'congress-legislators')} (public domain, built from official House, Senate and Bioguide records)</td><td>Matched to votes by official Bioguide ID</td></tr>
        <tr><td>ZIP code to district</td><td>U.S. Census Bureau ZIP-to-district relationship file${zip ? ` (${esc(zip.label)}, ${(zip.zips || 0).toLocaleString()} ZIP areas)` : ''}</td><td>Approximate; split ZIPs ask you to pick</td></tr>
        <tr><td>This week on the House floor</td><td>${ext('https://docs.house.gov/floor/', 'House Majority Leader floor schedule')}${floor && floor.checked ? ` (checked ${esc(C.fmtStamp(floor.checked))})` : ''}</td><td>Listed as scheduled; schedules change</td></tr>
        <tr><td>Bills introduced</td><td>GovInfo bill status listing${intro ? ` (${(intro.total || 0).toLocaleString()} in the ${ord(intro.congress)} Congress)` : ''}</td><td>Counted</td></tr>
      </tbody></table></div></section>

      <section class="ct-panel"><h2>What's official, what's counted, what's AI</h2>
        <ul class="ct-doclist">
          <li>${badge('official')}<span>Copied from a government record. Each bill page lists its sources with publication and retrieval dates.</span></li>
          <li>${badge('crs')}<span>Written by the nonpartisan Congressional Research Service. Each summary names the bill version it describes. If the bill has changed since, the page warns you.</span></li>
          <li>${badge('estimate')}<span>Published by the Congressional Budget Office. Linked, never recalculated.</span></li>
          <li>${badge('derived')}<span>Counted by this site from official roll calls, such as party breakdowns, members who crossed party lines, attendance and how often a member votes with their party.</span></li>
          <li>${badge('analysis')}<span>The only AI-written text on the site: short plain-English rewrites of a CRS summary (and “who it affects”), written only from that summary. Each is fingerprinted to the exact CRS text it came from and removed automatically if the official summary changes. AI is not used for costs, votes, statuses, quotes, or predictions.</span></li>
        </ul>
        <p class="ct-note">Questions the official record doesn't answer, like who wins or loses or what will happen, aren't answered here. When something isn't available, the page says so instead of guessing.</p></section>

      <section class="ct-panel"><h2>Data quality report</h2><p class="ct-note">Checked automatically on every update for the ${ord(meta ? meta.congress : S.congress)} Congress.</p>
        <div class="ct-scroll"><table class="ct-table ct-quality"><thead><tr><th scope="col">Check</th><th scope="col">Count</th><th scope="col">Bills</th></tr></thead><tbody>
          ${qRow('Waiting on a CRS summary', q.missingSummary, 'CRS often takes weeks; these show the official title until then')}
          ${qRow('Summary describes an older version', q.staleSummary, 'The bill was amended after the version CRS summarized; the page warns readers')}
          ${qRow('No official bill record yet', q.noOfficialRecord, 'GovInfo had no record yet; retried daily')}
          ${qRow('Status notes', q.statusNotes, 'Official sources temporarily disagree, usually because one updates before the other')}
          ${qRow('No plain-English rewrite yet', q.needsPlain, 'These show the official CRS summary only')}
          <tr><th scope="row">House roll calls not loaded<small>Gaps in roll-call numbering</small></th><td>${(q.missingRolls || []).length}</td><td>${esc((q.missingRolls || []).slice(0, 20).join(', ')) || '—'}</td></tr>
          <tr><th scope="row">Senate votes being retried<small>Retried on each daily update</small></th><td>${(q.senateRetrying || []).length}</td><td>${esc((q.senateRetrying || []).join(', ')) || '—'}</td></tr>
        </tbody></table></div></section>

      <section class="ct-panel"><h2>Staying neutral</h2><p>Every bill gets the same layout and the same sources, whoever sponsored it. Party colors appear only in vote counts. Labels like “bipartisan” aren't applied; the page shows how many members of each party voted each way, and you decide what that means. Nothing on the site says how anyone should vote.</p></section>

      <section class="ct-panel" id="corrections"><h2>Report an error</h2><p>If something doesn't match the official record, ${ext(`${C.REPO}/issues/new?title=${encodeURIComponent('Congress Tracker error: ')}&body=${encodeURIComponent('Page:\n\nWhat is wrong:\n\nLink to the official source:\n')}`, 'open a correction request')} (a free GitHub account is needed) and include a link to the official source. Every bill, vote and member page also has a “Report an error” link that fills in the page for you.</p>
        <p>Because the site rebuilds from official sources every day, most fixes come from the source itself. Errors in this site's own processing are fixed in the code and noted in the ${ext(`${C.REPO}/commits/main`, 'public change history')}.</p></section>

      <section class="ct-panel"><h2>Privacy</h2><p>No accounts, no ads, no tracking. The ZIP lookup runs in your browser: it loads a small public file for the first three digits of your ZIP and never sends or stores your full ZIP or address.</p></section>

      <section class="ct-panel"><h2>Coverage and limits</h2><ul class="ct-bullets">
        <li>Bill pages cover every bill or resolution with a recorded floor vote. Bills that never got a recorded vote are counted but link to Congress.gov.</li>
        <li>Voice votes and unanimous consent don't record individual votes, so they appear only in a bill's legislative history.</li>
        <li>Past Congresses are kept as separate archives and are never overwritten by current activity.</li>
        <li>District lines change for the 120th Congress (January 2027) in several states; the ZIP lookup will be rebuilt from the Census Bureau's new files when they're published.</li>
      </ul></section>`;
  }

  return { votes, vote, members, member, topics, compare, money, data: dataPage };
})();
