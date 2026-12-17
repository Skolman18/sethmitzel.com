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

  // Short, readable headlines for the long boilerplate titles Congress uses over and over.
  // The full official title still shows on the bill's page.
  const AGENCY = [[/Environmental Protection Agency/i, 'EPA'], [/Bureau of Consumer Financial Protection|Consumer Financial Protection Bureau/i, 'Consumer Financial Protection Bureau'],
    [/Centers for Medicare (?:&|and) Medicaid Services/i, 'Medicare and Medicaid agency'], [/Internal Revenue Service/i, 'IRS'], [/Bureau of Land Management/i, 'Bureau of Land Management'],
    [/Fish and Wildlife Service/i, 'Fish and Wildlife Service'], [/Department of Energy|Office of Energy Efficiency/i, 'Energy Department'], [/Department of Health and Human Services/i, 'Health and Human Services'],
    [/Department of Education/i, 'Education Department'], [/Department of Veterans Affairs/i, 'VA'], [/Immigration and Customs Enforcement/i, 'ICE'], [/Citizenship and Immigration Services/i, 'immigration agency'],
    [/Executive Office for Immigration Review/i, 'immigration courts'], [/National Park Service/i, 'National Park Service'], [/Federal Communications Commission/i, 'FCC'],
    [/National Highway Traffic Safety Administration/i, 'highway safety agency'], [/Comptroller of the Currency/i, 'bank regulator'], [/Bureau of Ocean Energy Management/i, 'offshore energy agency']];
  function shortTitle(b) {
    const t = b.title || '';
    let m;
    if (/disap\w*v/i.test(t) && (m = t.match(/(?:submitted|issued) by (?:the )?(.+?) relat\w+ (?:to )?(?:the withdrawal of the rule relating to )?["“](.+?)["”]/i))) {
      const ag = (AGENCY.find(([re]) => re.test(m[1])) || [0, m[1].replace(/ of the Department of .+$/, '')])[1];
      const name = m[2].replace(/;.*$/, '').replace(/^(?:Air Plan (?:Approval|Disapproval))$/, '');
      return name && name.length <= 70 ? `Overturn ${ag} rule: ${name}` : `Overturn ${/^[AEIOU]/.test(ag) ? 'an' : 'a'} ${ag} rule`;
    }
    if (/disappro\w+ (?:under chapter 8 of title 5, United States Code, )?(?:of )?the rule/i.test(t) && (m = t.match(/(?:submitted|issued) by (?:the )?(.+?)(?: relat|,|$)/i))) {
      const ag = (AGENCY.find(([re]) => re.test(m[1])) || [0, m[1].replace(/ of the Department of .+$/, '')])[1];
      return `Overturn ${/^[AEIOU]/.test(ag) ? 'an' : 'a'} ${ag} rule`;
    }
    if ((m = t.match(/^Proposing an amendment to the Constitution of the United States (?:to |requiring )(.+?)\.?$/i))) return `Constitutional amendment: ${m[1].replace(/^require that (.+?) be /i, '$1 must be ').replace(/^./, c => c.toUpperCase())}`;
    if ((m = t.match(/(?:Establishing|Setting forth) the congressional budget for the United States Government for fiscal year (\d{4})/i))) return `Congressional budget plan for ${m[1]}`;
    if (/extend the authorities of title VII of the Foreign Intelligence Surveillance Act/i.test(t)) return 'Extend FISA foreign surveillance powers';
    if ((m = t.match(/disapproval of the proposed (?:foreign military sale|export)[^.]*? to (?:the Government of )?(?:the )?([A-Z][\w ]+?) of certain/i))) return `Block arms sale to ${m[1]}`;
    if ((m = t.match(/remov\w+ (?:of )?(?:the )?United States Armed Forces from (?:unauthorized )?(?:hostilities )?(?:within or )?(?:against |with |in )?(?:the )?(?:Islamic Republic of |Republic of )?([A-Z][a-z]+)/))) return `War powers: pull U.S. troops from fighting with ${m[1]}`;
    if (/remov\w+ (?:of )?(?:the )?United States Armed Forces/i.test(t)) return 'War powers: pull U.S. troops from unauthorized fighting';
    if (/en bloc consideration .* nominations/i.test(t)) return 'Confirm a batch of nominees at once';
    if (b.kind === 'House Rule') { const refs = [...new Set((b.title.match(/\b(?:H|S)\.\s?(?:R|J\.\s?Res|Con\.\s?Res|Res)?\.?\s?\d+/g) || []))]; return refs.length ? `House rules for debating ${refs.slice(0, 3).join(', ')}${refs.length > 3 ? ' and more' : ''}` : 'House rules for debate'; }
    if ((m = t.match(/terminating the national emergency declared (?:to impose (.+?)|with respect to (\w+))\.?$/i))) return m[1] ? `End the emergency behind ${m[1].replace(/^duties/i, 'tariffs')}` : `End the national ${m[2]} emergency`;
    if ((m = t.match(/requesting information on (.+?)'s human rights practices/i))) return `Request a report on ${m[1]}'s human rights record`;
    // "Long Name Act or the SHORT Act" -> the short name
    if ((m = t.match(/^.{40,} or the (.{3,60})$/))) return m[1];
    return t;
  }

  // "House bill", "Senate joint resolution"… from the bill's type
  const ORIGIN = { hr: 'House bill', s: 'Senate bill', hjres: 'House joint resolution', sjres: 'Senate joint resolution',
    hconres: 'House concurrent resolution', sconres: 'Senate concurrent resolution', hres: 'House resolution', sres: 'Senate resolution' };
  const originOf = b => b.kind === 'House Rule' ? 'House rule' : (ORIGIN[b.type] || b.kind);

  // Vote by party: a colored party mark, a bar for the share voting yes, and the count
  function tally(parties) {
    return (parties || []).filter(p => p.yea + p.nay > 0).map(p => {
      const k = shortParty(p.party), pct = Math.round(100 * p.yea / (p.yea + p.nay));
      return `<div class="ct-tally-row p-${esc(k)}" title="${esc(p.party)}s: ${p.yea} yes, ${p.nay} no"><i aria-hidden="true">${esc(k)}</i><span class="ct-bar" aria-hidden="true"><span style="width:${pct}%"></span></span><em><span class="ct-sr">${esc(p.party)}s: </span>${p.yea}–${p.nay}</em></div>`;
    }).join('');
  }

  // "119th Congress" and its years, 2025–2026
  function setSession(n) {
    if (!n) return;
    const sfx = (n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
    const y = 1789 + 2 * (n - 1);
    $('ct-congress').textContent = `${n}${sfx} Congress`;
    $('ct-years').textContent = `${y}–${y + 1}`;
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
    setSession(data.congress);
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
          const hay = `${b.label} ${b.title} ${b.plain || ''} ${b.plainSummary || ''} ${b.plainWho || ''} ${b.summary} ${b.policyArea} ${(b.sponsor || {}).name || ''}`.toLowerCase();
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
      // a title-only "summary" that just repeats the title adds nothing to the list
      const echo = !b.hasSummary && b.summary && norm(b.summary.replace(/^official title:\s*/i, '')) === norm(b.title);
      const sum = b.plainSummary ? `<p class="ct-sum">${esc(b.plainSummary)}</p>${b.plainWho ? `<p class="ct-who">Who it affects: ${esc(b.plainWho)}</p>` : ''}`
        : b.plain ? `<p class="ct-sum">${esc(b.plain)}</p>`
        : echo ? '<p class="ct-sum ct-pending">Full CRS summary pending.</p>'
        : b.hasSummary ? `<p class="ct-sum">${esc(b.summary)}</p>`
        : b.summary ? `<p class="ct-sum">${esc(b.summary)}<span class="ct-src-tag">From the bill's official title · full CRS summary pending</span></p>`
        : '<p class="ct-sum ct-pending">Official summary pending from the Congressional Research Service.</p>';
      return `<a class="ct-row" href="congress-bill.html?id=${encodeURIComponent(b.id)}">
        <div class="ct-row-id"><b>${esc(b.label)}</b><span>${esc(originOf(b))}</span></div>
        <div class="ct-row-main"><h3>${esc(shortTitle(b))}</h3>${sum}${b.policyArea ? `<span class="ct-topic">${esc(b.policyArea)}</span>` : ''}</div>
        <div class="ct-row-status">${chip(b.status)}<span>${esc(fmtDate(h.date))}</span></div>
        <div class="ct-row-vote"><div class="ct-tally"><span class="ct-tally-res">${esc(h.chamber)}: ${resultLine(h)}</span>${tally(h.parties)}</div></div>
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
    $('ct-search').addEventListener('submit', e => { e.preventDefault(); clearTimeout(t); apply(); $('ct-count').scrollIntoView({ block: 'nearest' }); });
    $('ct-q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(apply, 150); });
    ['ct-chamber', 'ct-status', 'ct-type', 'ct-topic', 'ct-sort', 'ct-rules'].forEach(id => $(id).addEventListener('change', apply));
    moreEl.addEventListener('click', () => { shown += PAGE; render(); });
    apply();
  }

  /* ----------------------------------------------------------- bill page */
  const crumbs = last => `<ol class="ct-crumbs" aria-label="Breadcrumb"><li><a href="./">Home</a></li><li><a href="./congress-list.html">Bills &amp; votes</a></li>${last ? `<li aria-current="page">${esc(last)}</li>` : ''}</ol>`;

  // Where the bill stands, as a row of steps. Based on its status and the floor votes we have.
  function steps(b) {
    const st = b.status, votes = b.votes || [];
    const passedIn = ch => votes.some(v => v.chamber === ch && /^(on passage|on agreeing to the|on the (joint |concurrent )?resolution|on the bill|on motion to suspend the rules and (pass|agree)|on motion to concur|on the motion to concur)/i.test(v.question || '') && /(^|\s)(passed|agreed to)$/i.test(v.result || '') && !/^(motion|cloture)/i.test(v.result || ''));
    const both = ['Passed Congress', 'Sent to President', 'Became Law', 'Vetoed'].includes(st);
    const failedIn = st === 'Failed' ? ((b.headline || {}).chamber || '') : '';
    const simple = b.type === 'hres' || b.type === 'sres';
    let list;
    if (simple) {
      const ch = b.type === 'hres' ? 'House' : 'Senate';
      list = [['Introduced', 'done'], ['Voted on in the ' + ch, votes.length ? 'done' : ''],
        st === 'Failed' ? ['Failed', 'bad'] : ['Adopted', st === 'Adopted' ? 'done' : '']];
    } else {
      const order = b.type.startsWith('s') ? ['Senate', 'House'] : ['House', 'Senate'];
      const passed = ch => both || passedIn(ch) || st === `Passed ${ch}`;
      list = [['Introduced', 'done']];
      order.forEach(ch => list.push([`Passed ${ch}`, passed(ch) ? 'done' : failedIn === ch ? 'bad' : '']));
      if (b.type.endsWith('conres')) list.push(['Agreed to by Congress', both || (passed('House') && passed('Senate')) ? 'done' : '']);
      else {
        list.push(['To President', ['Sent to President', 'Became Law', 'Vetoed'].includes(st) ? 'done' : '']);
        list.push(st === 'Vetoed' ? ['Vetoed', 'bad'] : ['Became law', st === 'Became Law' ? 'done' : '']);
      }
      list = list.map(([t, c]) => [c === 'bad' ? t.replace('Passed', 'Failed in the') : t, c]);
    }
    // the last finished step is where it stands now
    const lastDone = list.map(x => x[1]).lastIndexOf('done');
    if (lastDone >= 0 && !list.some(x => x[1] === 'bad') && lastDone < list.length - 1) list[lastDone][1] = 'done cur';
    return `<ol class="ct-steps" aria-label="Where this bill stands">${list.map(([t, c]) => `<li class="${c}">${esc(t)}${c.includes('done') ? '<span class="ct-sr"> (done)</span>' : c === 'bad' ? '' : '<span class="ct-sr"> (not yet)</span>'}</li>`).join('')}</ol>`;
  }

  async function bill() {
    const root = $('ct-bill-root');
    const id = (new URLSearchParams(location.search).get('id') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    let b;
    try {
      if (!id) throw new Error('no id');
      b = await getJSON(`congress/bill/${id}.json`);
    } catch (e) {
      root.innerHTML = `<section class="ct-band ct-band-bill"><div class="ct-wrap">${crumbs('Not found')}<h1>Bill not found</h1><p class="ct-official">That bill isn't in the tracker. It may not have had a floor vote yet. <a href="./congress-list.html">See all bills</a></p></div></section>`;
      return;
    }
    document.title = `${b.label}: ${shortTitle(b)} — Congress Tracker`;
    setSession(b.congress);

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

    const plainPanel = b.plainSummary ? `<section class="ct-panel ct-plainbox"><h2>In plain English</h2><p class="ct-plain">${esc(b.plainSummary)}</p>
      ${b.plainWho ? `<p class="ct-who"><b>Who it affects:</b> ${esc(b.plainWho)}</p>` : ''}
      <p class="ct-note">A plain-language version of the official summary below, written from that text only. If the two ever differ, the official summary is correct.</p></section>`
      : b.plain ? `<section class="ct-panel ct-plainbox"><h2>In plain English</h2><p class="ct-plain">${esc(b.plain)}</p>
      <p class="ct-note">A short, plain-language version written for this site from the official summary. The official wording is below.</p></section>` : '';
    const offH = (b.plainSummary || b.plain) ? 'Official summary' : 'Summary';
    const crsNote = `From the Congressional Research Service summary${b.summaryVersion ? ` of the version “${esc(b.summaryVersion)}”` : ''}${b.summaryDate ? ` (${esc(fmtDate(b.summaryDate))})` : ''}. Bills can change as they move through Congress.`;
    const summary = b.hasSummary ? `
      <section class="ct-panel"><h2>${offH}</h2><p class="ct-official-sum">${esc(b.summary)}</p>${b.bullets && b.bullets.length ? '' : `<p class="ct-note">${crsNote}</p>`}</section>
      ${b.bullets && b.bullets.length ? `<section class="ct-panel"><h2>Key points</h2><ul class="ct-bullets">${b.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="ct-note">${crsNote}</p></section>` : ''}`
      : b.summary ? `
      <section class="ct-panel"><h2>${offH}</h2><p class="ct-official-sum">${esc(b.summary)}</p>
        <p class="ct-note">This comes from the bill's official title. The Congressional Research Service hasn't published its full summary yet. When it does, this page will update on its own.</p></section>
      ${b.bullets && b.bullets.length ? `<section class="ct-panel"><h2>What's in the bill</h2><ul class="ct-bullets">${b.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="ct-note">The section headings from the bill's text, as written.</p></section>` : ''}`
      : `<section class="ct-panel"><h2>${offH}</h2>
        <p class="ct-plain ct-pending">The Congressional Research Service hasn't published its official summary of this bill yet. It usually shows up within a few weeks, and this page will update on its own.</p>
        ${b.officialTitle ? `<p class="ct-note">Official title: ${esc(b.officialTitle)}</p>` : ''}</section>`;

    const voteCard = v => {
      const parties = (v.parties || []).filter(p => p.yea + p.nay + p.present + p.notVoting > 0);
      const t = v.total || {};
      const table = parties.length ? `<table class="ct-table">
          <thead><tr><th scope="col">Party</th><th scope="col">Yes</th><th scope="col">No</th><th scope="col">Present</th><th scope="col">Not voting</th></tr></thead>
          <tbody>${parties.map(p => `<tr><td><span class="ct-pty p-${esc(shortParty(p.party))}">${esc(p.party)}s</span></td><td>${p.yea}</td><td>${p.nay}</td><td>${p.present}</td><td>${p.notVoting}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>Total</td><td>${t.yea ?? 0}</td><td>${t.nay ?? 0}</td><td>${t.present ?? 0}</td><td>${t.notVoting ?? 0}</td></tr></tfoot>
        </table>` : '';
      return `<article class="ct-vote">
        <div class="ct-vote-head"><h3>${esc(v.chamber)}: ${esc(v.question)}</h3><span class="ct-vote-when">${esc(fmtDate(v.date, true))}</span></div>
        <div class="ct-vote-body">
          <p class="ct-vote-result"><b>${resultLine(v)}</b>${v.roll ? ` · Roll call no. ${v.roll}` : ''}</p>
          ${table}
          ${v.source ? `<a class="ct-src" href="${esc(v.source)}" target="_blank" rel="noopener">Official ${esc(v.chamber)} record ›</a>` : ''}
        </div>
      </article>`;
    };

    root.innerHTML = `
      <section class="ct-band ct-band-bill"><div class="ct-wrap">
        ${crumbs(b.label)}
        <p class="ct-kicker">${esc(originOf(b))}${b.policyArea ? ` · ${esc(b.policyArea)}` : ''}</p>
        <h1><span class="ct-label">${esc(b.label)}:</span> ${esc(shortTitle(b))}</h1>
        ${shortTitle(b) !== b.title ? `<p class="ct-official">Official title: ${esc(b.officialTitle || b.title)}</p>` : b.officialTitle && b.officialTitle !== b.title && b.hasSummary ? `<p class="ct-official">${esc(b.officialTitle)}</p>` : ''}
        <div class="ct-band-meta">${chip(b.status)}${b.lastVote ? `<span>Last vote ${esc(fmtDate(b.lastVote))}</span>` : ''}${sp ? `<span>Sponsor: ${esc(sp)}</span>` : ''}</div>
        ${steps(b)}
      </div></section>
      <div class="ct-wrap ct-bill">
        <div>
          ${plainPanel}
          ${summary}
          <section class="ct-panel">
            <h2>Roll call vote${b.votes.length > 1 ? `s (${b.votes.length})` : ''}</h2>
            ${b.votes.map(voteCard).join('')}
          </section>
        </div>
        <aside>
          <section class="ct-side">
            <h2>Bill facts</h2>
            <dl class="ct-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          </section>
          <section class="ct-side ct-links">
            <h2>Read more</h2>
            <a href="${esc(b.congressUrl)}" target="_blank" rel="noopener">Full bill on Congress.gov ›</a>
            <a href="${esc(b.congressUrl)}/text" target="_blank" rel="noopener">Read the bill text ›</a>
          </section>
        </aside>
      </div>`;
  }

  return { list, bill, shortTitle };
})();
