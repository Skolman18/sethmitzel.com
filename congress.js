/* Congress Tracker — renders congress/index.json and congress/bill/{id}.json */
window.CT = (function () {
  const PAGE = 30;
  const STATUS_ORDER = ['Became Law', 'Sent to President', 'Passed Congress', 'Passed House', 'Passed Senate',
    'Adopted', 'Vetoed', 'Failed', 'Pending'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  function fmtDate(iso, withTime) {
    if (!iso) return '';
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
    if (!m) return iso;
    let s = `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}`;
    if (withTime && m[4]) {
      const h = +m[4], ap = h >= 12 ? 'p.m.' : 'a.m.';
      s += ` · ${((h + 11) % 12) + 1}:${m[5]} ${ap} ET`;
    }
    return s;
  }

  function chipClass(status) {
    if (status === 'Became Law') return 'is-law';
    if (status === 'Failed') return 'is-failed';
    if (status === 'Vetoed') return 'is-vetoed';
    if (/^(Passed|Adopted|Sent)/.test(status)) return 'is-passed';
    return '';
  }
  const chip = s => `<span class="ct-chip ${chipClass(s)}">${esc(s)}</span>`;

  // Turn "Passed" / "Agreed to" + totals into "Passed, 263 to 156"
  function resultLine(v) {
    const t = v.total || {};
    let r = (v.result || '').replace(/^(Bill|Joint Resolution|Resolution|Concurrent Resolution|Motion|Cloture Motion|Conference Report)\s+/i, '');
    r = r.charAt(0).toUpperCase() + r.slice(1).toLowerCase();
    return `${esc(r)}, ${t.yea ?? 0} to ${t.nay ?? 0}`;
  }

  const shortParty = p => ({ Republican: 'R', Democrat: 'D', Independent: 'I' }[p] || p);

  function partyMini(parties) {
    return (parties || []).filter(p => p.yea + p.nay + p.present > 0)
      .map(p => `<span title="${esc(p.party)}s: ${p.yea} yes, ${p.nay} no">${esc(p.party)}s ${p.yea}–${p.nay}</span>`).join('');
  }

  async function getJSON(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }

  /* ----------------------------------------------------------- list page */
  async function list() {
    const listEl = $('ct-list'), moreEl = $('ct-more');
    let data;
    try {
      data = await getJSON('congress/index.json');
    } catch (e) {
      listEl.innerHTML = '<div class="ct-empty">The bill list is being built for the first time. Check back in a few minutes.</div>';
      return;
    }
    const bills = data.bills || [];
    $('ct-congress').textContent = `The ${data.congress}th Congress`;
    $('ct-s-bills').textContent = bills.filter(b => b.kind !== 'House Rule').length.toLocaleString();
    $('ct-s-law').textContent = bills.filter(b => b.status === 'Became Law').length.toLocaleString();
    const u = data.updated ? new Date(data.updated) : null;
    $('ct-s-upd').textContent = u && !isNaN(u) ? `${MONTHS[u.getMonth()]} ${u.getDate()}` : '—';

    // filter dropdowns from the data
    const statuses = STATUS_ORDER.filter(s => bills.some(b => b.status === s));
    $('ct-status').insertAdjacentHTML('beforeend', statuses.map(s => `<option>${esc(s)}</option>`).join(''));
    const topics = [...new Set(bills.map(b => b.policyArea).filter(Boolean))].sort();
    $('ct-topic').insertAdjacentHTML('beforeend', topics.map(s => `<option>${esc(s)}</option>`).join(''));
    const nRules = bills.filter(b => b.kind === 'House Rule').length;
    if (!nRules) $('ct-rules').closest('label').hidden = true;

    // restore filters from the URL (?q=&chamber=&status=&topic=&rules=1)
    const qs = new URLSearchParams(location.search);
    $('ct-q').value = qs.get('q') || '';
    $('ct-chamber').value = qs.get('chamber') || '';
    $('ct-status').value = qs.get('status') || '';
    $('ct-topic').value = qs.get('topic') || '';
    $('ct-type').value = qs.get('type') || '';
    $('ct-sort').value = qs.get('sort') || 'new';
    $('ct-rules').checked = qs.get('rules') === '1';

    let shown = PAGE, matches = [];

    function apply() {
      const q = $('ct-q').value.trim().toLowerCase(), qn = norm(q);
      const ch = $('ct-chamber').value, st = $('ct-status').value, tp = $('ct-topic').value;
      const ty = $('ct-type').value, so = $('ct-sort').value;
      const rules = $('ct-rules').checked || ty === 'House Rule';
      matches = bills.filter(b => {
        if (!rules && b.kind === 'House Rule') return false;
        if (ch && !(b.chambers || [b.headline.chamber]).includes(ch)) return false;
        if (st && b.status !== st) return false;
        if (tp && b.policyArea !== tp) return false;
        if (ty && b.kind !== ty) return false;
        if (q) {
          if (qn && (norm(b.label) === qn || b.id === qn)) return true;
          const hay = `${b.label} ${b.title} ${b.summary} ${b.policyArea} ${(b.sponsor || {}).name || ''}`.toLowerCase();
          return q.split(/\s+/).every(w => hay.includes(w));
        }
        return true;
      });
      const TYPE_RANK = { hr: 0, s: 1, hjres: 2, sjres: 3, hconres: 4, sconres: 5, hres: 6, sres: 7 };
      const cmp = {
        new: (a, b) => (b.lastVote || '').localeCompare(a.lastVote || ''),
        old: (a, b) => (a.lastVote || '').localeCompare(b.lastVote || ''),
        num: (a, b) => (TYPE_RANK[a.type] - TYPE_RANK[b.type]) || (a.number - b.number),
        votes: (a, b) => (b.voteCount - a.voteCount) || (b.lastVote || '').localeCompare(a.lastVote || ''),
        az: (a, b) => a.title.localeCompare(b.title),
      }[so] || (() => 0);
      matches.sort(cmp);
      shown = PAGE;
      render();
      const p = new URLSearchParams();
      if (q) p.set('q', $('ct-q').value.trim());
      if (ch) p.set('chamber', ch);
      if (st) p.set('status', st);
      if (tp) p.set('topic', tp);
      if ($('ct-rules').checked) p.set('rules', '1');
      if (ty) p.set('type', ty);
      if (so !== 'new') p.set('sort', so);
      history.replaceState(null, '', p.toString() ? `?${p}` : location.pathname);
    }

    function card(b) {
      const h = b.headline || {};
      const sum = b.hasSummary ? `<p class="ct-sum">${esc(b.summary)}</p>`
        : b.summary ? `<p class="ct-sum">${esc(b.summary)}<span class="ct-src-tag">From the bill's official title · full CRS summary pending</span></p>`
        : '<p class="ct-sum ct-pending">Official summary pending from the Congressional Research Service.</p>';
      return `<a class="ct-card" href="congress-bill.html?id=${encodeURIComponent(b.id)}">
        <div class="ct-meta"><span class="ct-num">${esc(b.label)}</span><span>${esc(b.kind)}</span>${b.policyArea ? `<span>${esc(b.policyArea)}</span>` : ''}</div>
        <h2>${esc(b.title)}</h2>
        ${sum}
        <div class="ct-card-foot">
          ${chip(b.status)}
          <span class="ct-vote-line"><b>${esc(h.chamber)}</b> · ${resultLine(h)} · ${esc(fmtDate(h.date))}</span>
          <span class="ct-party-mini">${partyMini(h.parties)}</span>
        </div>
      </a>`;
    }

    function render() {
      $('ct-count').textContent = `${matches.length.toLocaleString()} ${matches.length === 1 ? 'bill' : 'bills'}`;
      if (!matches.length) {
        listEl.innerHTML = '<div class="ct-empty">No bills match those filters.</div>';
        moreEl.hidden = true;
        return;
      }
      listEl.innerHTML = matches.slice(0, shown).map(card).join('');
      moreEl.hidden = matches.length <= shown;
    }

    let t;
    $('ct-q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(apply, 150); });
    ['ct-chamber', 'ct-status', 'ct-type', 'ct-topic', 'ct-sort', 'ct-rules'].forEach(id => $(id).addEventListener('change', apply));
    moreEl.addEventListener('click', () => { shown += PAGE; render(); });
    apply();
  }

  /* ----------------------------------------------------------- bill page */
  async function bill() {
    const root = $('ct-bill-root');
    const id = (new URLSearchParams(location.search).get('id') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    let b;
    try {
      if (!id) throw new Error('no id');
      b = await getJSON(`congress/bill/${id}.json`);
    } catch (e) {
      root.innerHTML = `<section class="ct-bill-hero"><div class="ct-wrap"><a class="ct-back" href="./congress.html">‹ All bills</a><h1>Bill not found</h1><p class="ct-official">That bill isn't in the tracker. It may not have had a floor vote yet.</p></div></section>`;
      return;
    }
    document.title = `${b.label}: ${b.title} — Congress Tracker`;

    const sp = b.sponsor && b.sponsor.name ? b.sponsor.name : '';
    const la = b.latestAction || {};
    const facts = [
      ['Status', b.status],
      b.laws && b.laws.length ? ['Law', b.laws.join(', ')] : null,
      sp ? ['Sponsor', sp] : null,
      b.cosponsors ? ['Cosponsors', b.cosponsors.toLocaleString()] : null,
      b.introduced ? ['Introduced', fmtDate(b.introduced)] : null,
      b.policyArea ? ['Topic', b.policyArea] : null,
      la.text ? ['Latest action', `${la.text}${la.actionDate ? ` (${fmtDate(la.actionDate)})` : ''}`] : null,
    ].filter(Boolean);

    const summary = b.hasSummary ? `
      <section class="ct-panel">
        <h2>In plain English</h2>
        <p class="ct-plain">${esc(b.summary)}</p>
      </section>
      ${b.bullets && b.bullets.length ? `<section class="ct-panel">
        <h2>Key points</h2>
        <ul class="ct-bullets">${b.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <p class="ct-note">From the Congressional Research Service summary${b.summaryVersion ? ` of the version “${esc(b.summaryVersion)}”` : ''}${b.summaryDate ? ` (${esc(fmtDate(b.summaryDate))})` : ''}. Bills can change as they move through Congress.</p>
      </section>` : `<p class="ct-note">From the Congressional Research Service summary${b.summaryVersion ? ` of the version “${esc(b.summaryVersion)}”` : ''}.</p>`}`
      : b.summary ? `<section class="ct-panel">
        <h2>In plain English</h2>
        <p class="ct-plain">${esc(b.summary)}</p>
        <p class="ct-note">This comes from the bill's official title. The Congressional Research Service hasn't published its full summary yet. When it does, this page will update on its own.</p>
      </section>
      ${b.bullets && b.bullets.length ? `<section class="ct-panel">
        <h2>What's in the bill</h2>
        <ul class="ct-bullets">${b.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <p class="ct-note">The section headings from the bill's text, as written.</p>
      </section>` : ''}`
      : `<section class="ct-panel">
        <h2>In plain English</h2>
        <p class="ct-plain ct-pending">The Congressional Research Service hasn't published its official summary of this bill yet. It usually shows up within a few weeks, and this page will update on its own.</p>
        ${b.officialTitle ? `<p class="ct-note">Official title: ${esc(b.officialTitle)}</p>` : ''}
      </section>`;

    const voteCard = v => {
      const parties = (v.parties || []).filter(p => p.yea + p.nay + p.present + p.notVoting > 0);
      const t = v.total || {};
      const table = parties.length ? `<table class="ct-table">
          <thead><tr><th scope="col">Party</th><th scope="col">Yes</th><th scope="col">No</th><th scope="col">Present</th><th scope="col">Didn't vote</th></tr></thead>
          <tbody>${parties.map(p => `<tr><td>${esc(p.party)}s</td><td>${p.yea}</td><td>${p.nay}</td><td>${p.present}</td><td>${p.notVoting}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>Total</td><td>${t.yea ?? 0}</td><td>${t.nay ?? 0}</td><td>${t.present ?? 0}</td><td>${t.notVoting ?? 0}</td></tr></tfoot>
        </table>` : '';
      return `<article class="ct-vote">
        <div class="ct-vote-head"><h3>${esc(v.chamber)}: ${esc(v.question)}</h3><span class="ct-vote-when">${esc(fmtDate(v.date, true))}</span></div>
        <p class="ct-vote-result"><b>${resultLine(v)}</b>${v.roll ? ` · Roll call ${v.roll}` : ''}</p>
        ${table}
        ${v.source ? `<a class="ct-src" href="${esc(v.source)}" target="_blank" rel="noopener">Official ${esc(v.chamber)} record ›</a>` : ''}
      </article>`;
    };

    root.innerHTML = `
      <section class="ct-bill-hero"><div class="ct-wrap">
        <a class="ct-back" href="./congress.html">‹ All bills</a>
        <div class="ct-meta"><span class="ct-num">${esc(b.label)}</span><span>${esc(b.kind)}</span>${b.policyArea ? `<span>${esc(b.policyArea)}</span>` : ''}${chip(b.status)}</div>
        <h1>${esc(b.title)}</h1>
        ${b.officialTitle && b.officialTitle !== b.title && b.hasSummary ? `<p class="ct-official">${esc(b.officialTitle)}</p>` : ''}
      </div></section>
      <div class="ct-wrap ct-bill">
        <div>
          ${summary}
          <section class="ct-panel">
            <h2>How Congress voted${b.votes.length > 1 ? ` (${b.votes.length} votes)` : ''}</h2>
            ${b.votes.map(voteCard).join('')}
          </section>
        </div>
        <aside>
          <section class="ct-panel">
            <h2>Bill facts</h2>
            <dl class="ct-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          </section>
          <section class="ct-panel ct-links">
            <h2>Read more</h2>
            <a href="${esc(b.congressUrl)}" target="_blank" rel="noopener">Full bill on Congress.gov ›</a>
            <a href="${esc(b.congressUrl)}/text" target="_blank" rel="noopener">Read the bill text ›</a>
          </section>
        </aside>
      </div>`;
  }

  return { list, bill };
})();
