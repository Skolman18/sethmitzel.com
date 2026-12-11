/* Congress Tracker — core, home, bill search and bill pages.
   Reads static JSON written by scripts/update_congress.py. No keys, no tracking, no external calls. */
window.CT = (function () {
  'use strict';
  const PAGE = 30;
  const STATUS_ORDER = ['Became Law', 'Sent to President', 'Passed Congress', 'Passed House', 'Passed Senate',
    'Adopted', 'Vetoed', 'Failed', 'Pending'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const REPO = 'https://github.com/Skolman18/sethmitzel.com';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  // only ever link to http(s) addresses that came from the data
  const safeUrl = u => (/^https?:\/\//i.test(String(u || '')) ? esc(u) : '#');
  const ext = (u, label) => `<a href="${safeUrl(u)}" target="_blank" rel="noopener">${label}</a>`;
  const plural = (n, one, many) => `${Number(n || 0).toLocaleString()} ${n === 1 ? one : (many || one + 's')}`;
  const pct = (a, b) => (b ? Math.round(1000 * a / b) / 10 : 0);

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
  const ord = n => n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));

  function chipClass(status) {
    if (status === 'Became Law') return 'is-law';
    if (status === 'Failed') return 'is-failed';
    if (status === 'Vetoed') return 'is-vetoed';
    if (/^(Passed|Adopted|Sent)/.test(status)) return 'is-passed';
    return '';
  }
  const chip = s => `<span class="ct-chip ${chipClass(s)}">${esc(s)}</span>`;

  // Where a piece of information comes from. Shown next to every section.
  const BADGE = {
    official: ['Official record', 'Copied from an official government record'],
    crs: ['Official · CRS', 'Written by the nonpartisan Congressional Research Service'],
    estimate: ['Official estimate · CBO', 'Published by the Congressional Budget Office'],
    analysis: ['AI-assisted plain English', 'A plain-language rewrite of the official summary, written with AI and tied to that exact text'],
    derived: ['Calculated from roll calls', 'Counted by this site from the official roll-call records'],
  };
  const badge = k => `<span class="ct-badge is-${k}" title="${esc(BADGE[k][1])}">${esc(BADGE[k][0])}</span>`;

  function resultLine(v) {
    const t = v.total || {};
    let r = (v.result || '').replace(/^(Bill|Joint Resolution|Resolution|Concurrent Resolution|Motion|Cloture Motion|Conference Report|Amendment|Nomination)\s+/i, '');
    r = r.charAt(0).toUpperCase() + r.slice(1).toLowerCase();
    return `${esc(r)}, ${t.yea ?? 0} to ${t.nay ?? 0}`;
  }
  const shortParty = p => ({ Republican: 'R', Democrat: 'D', Democratic: 'D', Independent: 'I' }[p] || p);
  const PARTY = { R: 'Republican', D: 'Democrat', I: 'Independent', L: 'Libertarian', ID: 'Independent' };

  // Short, readable headlines for the long boilerplate titles Congress uses over and over.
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
    if ((m = t.match(/^.{40,} or the (.{3,60})$/))) return m[1];
    return t;
  }

  const ORIGIN = { hr: 'House bill', s: 'Senate bill', hjres: 'House joint resolution', sjres: 'Senate joint resolution',
    hconres: 'House concurrent resolution', sconres: 'Senate concurrent resolution', hres: 'House resolution', sres: 'Senate resolution' };
  const originOf = b => b.kind === 'House Rule' ? 'House rule' : (ORIGIN[b.type] || b.kind);

  function tally(parties) {
    return (parties || []).filter(p => p.yea + p.nay > 0).map(p => {
      const k = shortParty(p.party), w = Math.round(100 * p.yea / (p.yea + p.nay));
      return `<div class="ct-tally-row p-${esc(k)}" title="${esc(p.party)}s: ${p.yea} yes, ${p.nay} no"><i aria-hidden="true">${esc(k)}</i><span class="ct-bar" aria-hidden="true"><span style="width:${w}%"></span></span><em><span class="ct-sr">${esc(p.party)}s: </span>${p.yea}–${p.nay}</em></div>`;
    }).join('');
  }

  async function getJSON(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return r.json();
  }

  /* ----------------------------------------------------------- Congress selection + sync status */
  const S = { base: 'congress/', congress: null, current: null, archive: false, congresses: [], meta: null, cache: {} };
  const QS = new URLSearchParams(location.search);

  function link(page, params) {
    const p = new URLSearchParams(params || {});
    if (S.archive) p.set('c', S.congress);
    const s = p.toString();
    return page + (s ? '?' + s : '');
  }
  function data(path) {
    if (!S.cache[path]) S.cache[path] = getJSON(S.base + path).catch(e => { delete S.cache[path]; throw e; });
    return S.cache[path];
  }
  function setSession(n) {
    if (!n) return;
    const y = 1789 + 2 * (n - 1);
    if ($('ct-congress')) $('ct-congress').textContent = `${ord(n)} Congress`;
    if ($('ct-years')) $('ct-years').textContent = `${y}–${y + 1}${S.archive ? ' · archive' : ''}`;
  }
  function ago(iso) {
    const t = Date.parse(iso);
    return isNaN(t) ? Infinity : (Date.now() - t) / 3600000;
  }
  function fmtStamp(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} at ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }

  async function boot(page) {
    try {
      const cj = await getJSON('congress/congresses.json');
      S.congresses = cj.congresses || [];
      S.current = cj.current;
    } catch (e) { S.congresses = []; }
    const want = parseInt(QS.get('c'), 10);
    const pick = S.congresses.find(c => c.congress === want && !c.current);
    if (pick) { S.base = pick.path; S.congress = pick.congress; S.archive = true; }
    else { S.congress = S.current; }
    setSession(S.congress);
    const sel = $('ct-cong-pick');
    if (sel && S.congresses.length > 1) {
      sel.innerHTML = S.congresses.map(c => `<option value="${c.congress}"${c.congress === S.congress ? ' selected' : ''}>${ord(c.congress)} Congress (${(c.years || []).join('–')})${c.current ? ' · current' : ''}</option>`).join('');
      sel.hidden = false;
      sel.addEventListener('change', () => {
        const p = new URLSearchParams(location.search);
        const c = S.congresses.find(x => x.congress === +sel.value);
        if (c && c.current) p.delete('c'); else p.set('c', sel.value);
        ['id', 'ids'].forEach(k => p.delete(k));
        const pg = { bill: 'congress-bills.html', vote: 'congress-votes.html', member: 'congress-members.html' }[page] || location.pathname;
        location.href = pg + (p.toString() ? '?' + p : '');
      });
    }
    // Sync status: never claim data is current if the last update failed.
    try {
      S.meta = await data('meta.json');
      const m = S.meta, box = $('ct-sync');
      let msg = '';
      if (S.archive) msg = `You're viewing the <b>${ord(S.congress)} Congress (${(m.years || []).join('–')})</b>, a past Congress. <a href="${location.pathname}">Switch to the current Congress</a>.`;
      else if (!m.lastSuccess) msg = 'The data has not finished its first full update yet. Some pages may be incomplete.';
      else if (!m.ok) msg = `The most recent update (${esc(fmtStamp(m.lastAttempt))}) had problems reaching some official sources. You're seeing data from the last successful update on <b>${esc(fmtStamp(m.lastSuccess))}</b>.`;
      else if (ago(m.lastSuccess) > 36) msg = `Data was last updated successfully on <b>${esc(fmtStamp(m.lastSuccess))}</b>. Newer activity may be missing.`;
      if (msg && box) { box.innerHTML = `<div class="ct-wrap">${msg}</div>`; box.hidden = false; box.classList.toggle('is-archive', S.archive); }
      if ($('ct-foot-sync') && m.lastSuccess) $('ct-foot-sync').textContent = `Last successful data update: ${fmtStamp(m.lastSuccess)}.`;
    } catch (e) { /* meta is optional; pages still work */ }
    if (S.archive) document.querySelectorAll('.ct-nav a, .ct-foot a[href^="./congress"]').forEach(a => {
      const u = new URL(a.href, location.href); u.searchParams.set('c', S.congress); a.href = u.pathname.replace(/^.*\//, './') + u.search;
    });
    const fn = PAGES[page] || (window.CTX && window.CTX[page]);
    if (fn) {
      try { await fn(); } catch (e) {
        console.error(e);
        const root = $('ct-root');
        if (root) root.innerHTML = `<div class="ct-empty">Something went wrong loading this page. <a href="${esc(location.href)}">Try again</a>.</div>`;
      }
    }
  }

  /* ----------------------------------------------------------- search (forgiving of typos) */
  // edit distance where a swapped pair of letters counts as one typo ("epstien" -> "epstein")
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], p2[j - 2] + 1);
        best = Math.min(best, cur[j]);
      }
      if (best > max) return max + 1;
      p2 = prev;
      prev = cur;
    }
    return prev[b.length];
  }
  const BILLNUM = /^(h\.?\s*r|s|h\.?\s*j\.?\s*res|s\.?\s*j\.?\s*res|h\.?\s*con\.?\s*res|s\.?\s*con\.?\s*res|h\.?\s*res|s\.?\s*res)\.?\s*(\d+)$/i;
  function makeMatcher(q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return null;
    const num = q.match(BILLNUM);
    if (num) { const id = norm(num[1]) + num[2]; return { exactId: id, test: () => 0 }; }
    const toks = q.split(/\s+/).filter(Boolean);
    return {
      exactId: null,
      test(hay, words) {
        let score = 0;
        for (const t of toks) {
          if (hay.includes(t)) { score += 2; continue; }
          if (t.length < 4) return -1;
          const max = t.length >= 8 ? 2 : 1;
          if (!words.some(w => w.length >= 4 && lev(t, w, max) <= max)) return -1;
          score += 1;
        }
        return score;
      },
    };
  }
  function haystack(b) {
    if (!b._hay) {
      b._hay = [b.label, b.title, b.plain, b.plainSummary, b.plainWho, b.summary, b.policyArea, (b.subjects || []).join(' '),
        (b.committees || []).join(' '), (b.sponsor || {}).name, b.status, originOf(b)].filter(Boolean).join(' ').toLowerCase();
      b._words = [...new Set(b._hay.split(/[^a-z0-9]+/).filter(w => w.length > 3))];
    }
    return b._hay;
  }

  function billRow(b) {
    const h = b.headline || {};
    const echo = !b.hasSummary && b.summary && norm(b.summary.replace(/^official title:\s*/i, '')) === norm(b.title);
    const sum = b.plainSummary ? `<p class="ct-sum">${esc(b.plainSummary)}</p>${b.plainWho ? `<p class="ct-who">Who it affects: ${esc(b.plainWho)}</p>` : ''}`
      : b.plain ? `<p class="ct-sum">${esc(b.plain)}</p>`
      : echo ? '<p class="ct-sum ct-pending">Full CRS summary pending.</p>'
      : b.hasSummary ? `<p class="ct-sum">${esc(b.summary)}</p>`
      : b.summary ? `<p class="ct-sum">${esc(b.summary)}<span class="ct-src-tag">From the bill's official title · full CRS summary pending</span></p>`
      : '<p class="ct-sum ct-pending">Official summary pending from the Congressional Research Service.</p>';
    return `<a class="ct-row" href="${link('congress-bill.html', { id: b.id })}">
      <div class="ct-row-id"><b>${esc(b.label)}</b><span>${esc(originOf(b))}</span></div>
      <div class="ct-row-main"><h3>${esc(shortTitle(b))}</h3>${sum}${b.policyArea ? `<span class="ct-topic">${esc(b.policyArea)}</span>` : ''}${b.hasCbo ? '<span class="ct-topic ct-topic-cbo">CBO estimate</span>' : ''}</div>
      <div class="ct-row-status">${chip(b.status)}<span>${esc(fmtDate(h.date))}</span></div>
      <div class="ct-row-vote"><div class="ct-tally"><span class="ct-tally-res">${esc(h.chamber)}: ${resultLine(h)}</span>${tally(h.parties)}</div></div>
    </a>`;
  }
  const colhead = '<div class="ct-colhead" aria-hidden="true"><span>Bill</span><span>Title and summary</span><span>Status</span><span>Last vote by party</span></div>';

  // dates a bill cleared each step (official action list first, then roll calls)
  function passDate(b, ch) {
    const s = b.steps || {};
    if (s[`passed${ch}`]) return s[`passed${ch}`];
    if (b.status === `Passed ${ch}` && (b.headline || {}).chamber === ch) return (b.lastVote || '').slice(0, 10);
    return '';
  }

  /* ----------------------------------------------------------- HOME */
  async function home() {
    const root = $('ct-root');
    const [idx, meta, intro, floor] = await Promise.all([data('index.json'), data('meta.json').catch(() => null),
      S.archive ? null : getJSON('congress/introduced.json').catch(() => null),
      S.archive ? null : getJSON('congress/floor.json').catch(() => null)]);
    const bills = (idx.bills || []).filter(b => b.kind !== 'House Rule');
    const n = idx.congress, y = 1789 + 2 * (n - 1);
    const asOf = meta && meta.lastSuccess ? fmtDate(meta.lastSuccess) : fmtDate(idx.updated);
    const counts = (meta && meta.counts) || {};
    const pH = bills.filter(b => passDate(b, 'House')), pS = bills.filter(b => passDate(b, 'Senate'));
    const law = bills.filter(b => b.status === 'Became Law');
    const stat = (v, label, href) => `<a class="ct-stat" href="${href}"><b>${typeof v === 'number' ? v.toLocaleString() : esc(v)}</b><span>${label}</span></a>`;
    const statsHtml = `<div class="ct-stats ct-stats-6">
      ${intro && intro.total ? stat(intro.total, 'Bills &amp; resolutions introduced', 'https://www.congress.gov/search?q=%7B%22congress%22%3A%5B%22' + n + '%22%5D%7D') : ''}
      ${stat(bills.length, 'Got a recorded floor vote', link('congress-bills.html'))}
      ${stat(pH.length, 'Passed the House', link('congress-bills.html', { passed: 'House' }))}
      ${stat(pS.length, 'Passed the Senate', link('congress-bills.html', { passed: 'Senate' }))}
      ${stat(law.length, 'Became law', link('congress-bills.html', { status: 'Became Law' }))}
      ${counts.rollCalls ? stat(counts.rollCalls, 'Recorded roll-call votes', link('congress-votes.html')) : ''}
    </div><p class="ct-stats-note">${ord(n)} Congress · Jan. 3, ${y} – Jan. 3, ${y + 2} · as of ${esc(asOf)}. Passage counts include bills that passed by voice vote or unanimous consent when the official record shows it. Introduced count from GPO's bill status data.</p>`;

    const mini = (b, dateLabel) => `<li><a href="${link('congress-bill.html', { id: b.id })}"><b>${esc(b.label)}</b> ${esc(shortTitle(b))}</a><span>${esc(dateLabel)}</span></li>`;
    const byDate = (arr, f) => arr.map(b => [b, f(b)]).filter(x => x[1]).sort((a, c) => c[1].localeCompare(a[1])).slice(0, 6);
    const list = (title, items, more, empty) => `<section class="ct-card"><h2>${title}</h2>${items.length ? `<ul class="ct-mini">${items.join('')}</ul>` : `<p class="ct-muted">${empty}</p>`}${more ? `<a class="ct-more-link" href="${more}">See all ›</a>` : ''}</section>`;

    const enacted = byDate(law, b => (b.steps || {}).enacted || (b.lastVote || '').slice(0, 10)).map(([b, d]) => mini(b, 'Signed ' + fmtDate(d)));
    const ph = byDate(pH, b => passDate(b, 'House')).map(([b, d]) => mini(b, fmtDate(d)));
    const ps = byDate(pS, b => passDate(b, 'Senate')).map(([b, d]) => mini(b, fmtDate(d)));

    let floorHtml = '';
    if (!S.archive) {
      const items = floor && floor.available ? floor.items.slice(0, 8).map(it => {
        const inTracker = bills.find(b => b.id === it.bill);
        const lab = esc(it.legis || '');
        return `<li>${inTracker ? `<a href="${link('congress-bill.html', { id: it.bill })}"><b>${lab}</b> ${esc(it.title)}</a>` : `<b>${lab}</b> ${esc(it.title)}`}${it.category ? `<span>${esc(it.category.replace(/_/g, ' '))}</span>` : ''}</li>`;
      }) : [];
      floorHtml = `<section class="ct-card"><h2>On the House floor ${floor && floor.available ? `this week` : ''}</h2>${items.length ? `<ul class="ct-mini">${items.join('')}</ul><p class="ct-muted">From the House Majority Leader's weekly schedule for the week of ${esc(fmtDate(floor.week))}. Bills can be added or dropped. ${ext(floor.source, 'Official schedule ›')}</p>` : `<p class="ct-muted">No House floor schedule is posted for this week. The House publishes its schedule at ${ext('https://docs.house.gov/floor/', 'docs.house.gov')}. The Senate doesn't publish a machine-readable schedule, so upcoming Senate votes aren't shown.</p>`}</section>`;
    }
    const introHtml = intro && (intro.recent || []).length ? list('Recently introduced', intro.recent.slice(0, 6).map(r => `<li>${ext(r.url, `<b>${esc(r.label)}</b> ${esc(r.title)}`)}<span>${esc(fmtDate(r.introduced))}${r.sponsor ? ' · ' + esc(r.sponsor.name) : ''}</span></li>`), '', '')
      .replace('</section>', '<p class="ct-muted">Newly introduced bills haven\'t had a floor vote, so they link to Congress.gov.</p></section>') : '';

    let votesHtml = '';
    try {
      const vj = await data('votes.json');
      const recent = (vj.votes || []).slice(-6).reverse();
      votesHtml = list('Latest roll-call votes', recent.map(v => `<li><a href="${link('congress-vote.html', { id: v.id })}"><b>${esc(v.chamber)} #${v.roll}</b> ${esc(v.billLabel ? v.billLabel + ': ' : '')}${esc(v.question)}</a><span>${esc(fmtDate(v.date))} · ${resultLine(v)}</span></li>`), link('congress-votes.html'), 'No roll calls yet.');
    } catch (e) { /* votes.json arrives with the first full update */ }

    const topics = {};
    bills.forEach(b => { if (b.policyArea) topics[b.policyArea] = (topics[b.policyArea] || 0) + 1; });
    const topTopics = Object.entries(topics).sort((a, c) => c[1] - a[1]).slice(0, 14);
    const topicsHtml = `<section class="ct-card ct-card-wide"><h2>Popular topics</h2><div class="ct-pills">${topTopics.map(([t, c]) => `<a class="ct-pill" href="${link('congress-topics.html', { area: t })}">${esc(t)} <span>${c}</span></a>`).join('')}</div><a class="ct-more-link" href="${link('congress-topics.html')}">All topics ›</a></section>`;

    const tools = [['congress-members.html#zip', 'Find your representatives', 'Enter your ZIP code to see your House member and senators, and how they vote.'],
      ['congress-votes.html', 'Every roll-call vote', 'House and Senate votes with the party breakdown and members who crossed party lines.'],
      ['congress-members.html', 'Member voting records', 'Attendance, how often each member votes with their party, and every vote they cast.'],
      ['congress-compare.html', 'Compare bills', 'Put up to three bills side by side.'],
      ['congress-money.html', 'Follow the money', 'Official CBO cost estimates, spending bills and budget plans.'],
      ['congress-data.html', 'About the data', 'Where everything comes from, update status, and how to report an error.']];
    root.innerHTML = `${statsHtml}
      <div class="ct-dash">
        ${list('Recently became law', enacted, link('congress-bills.html', { status: 'Became Law', sort: 'enacted' }), 'No bills have become law yet this Congress.')}
        ${list('Recently passed the House', ph, link('congress-bills.html', { passed: 'House', sort: 'passed' }), 'None yet.')}
        ${list('Recently passed the Senate', ps, link('congress-bills.html', { passed: 'Senate', sort: 'passed' }), 'None yet.')}
        ${floorHtml}${votesHtml}${introHtml}${topicsHtml}
      </div>
      <section class="ct-tools" aria-label="Explore"><h2>Explore</h2><div class="ct-tool-grid">${tools.map(([h, t, d]) => `<a class="ct-tool" href="${link(h.split('#')[0]) + (h.includes('#') ? '#' + h.split('#')[1] : '')}"><b>${t}</b><span>${d}</span></a>`).join('')}</div></section>
      <section class="ct-about" id="about"><h2>What Congress Tracker does</h2><div class="ct-about-grid">
        <div><h3>Plain English, from the record</h3><p>Each bill's summary comes from the nonpartisan Congressional Research Service. Plain-English rewrites are labeled, tied to that exact official text, and dropped automatically if the official summary changes.</p></div>
        <div><h3>Every vote, every member</h3><p>Vote counts come straight from the Clerk of the House and the U.S. Senate. Party breakdowns and member records are counted from those official roll calls.</p></div>
        <div><h3>Nothing invented</h3><p>No made-up costs, quotes or predictions. If an official source doesn't say it, this site doesn't either, and it tells you when something isn't available. <a href="${link('congress-data.html')}">How the data works</a>.</p></div>
      </div></section>`;
    suggest(bills);
  }

  function suggest(bills) {
    const box = $('ct-suggest');
    if (!box) return;
    const ex = bills.filter(b => b.status === 'Became Law').slice(0, 2).map(b => b.label);
    const items = ['Became law', ...ex, 'Immigration', 'Taxation', 'Veterans', 'Health'];
    box.innerHTML = '<span>Try:</span>' + items.map(t => `<a href="${t === 'Became law' ? link('congress-bills.html', { status: 'Became Law' }) : link('congress-bills.html', { q: t })}">${esc(t)}</a>`).join('');
  }

  /* ----------------------------------------------------------- BILLS (advanced search) */
  async function bills() {
    const root = $('ct-root');
    const idx = await data('index.json');
    const all = idx.bills || [];
    const opts = (arr, sel) => arr.map(([v, l]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`).join('');
    const statuses = STATUS_ORDER.filter(s => all.some(b => b.status === s)).map(s => [s, s]);
    const topics = [...new Set(all.map(b => b.policyArea).filter(Boolean))].sort().map(t => [t, t]);
    const comms = [...new Set(all.flatMap(b => b.committees || []))].sort().map(t => [t, t]);
    const OLD_TYPES = { 'Bill': '', 'Joint Resolution': 'jres', 'Concurrent Resolution': 'conres', 'Simple Resolution': 'simple', 'House Rule': 'rule' };
    const q = k => {
      const v = QS.get(k === 'committee' ? 'committee' : k) || '';
      if (k === 'type') return v in OLD_TYPES ? OLD_TYPES[v] : (v || (QS.get('rules') === '1' ? '' : ''));
      return v;
    };
    root.innerHTML = `<div class="ct-layout">
      <aside class="ct-filters" aria-label="Filter bills">
        <h2>Filter results</h2>
        <div class="ct-field"><label for="f-type">Type</label><select id="f-type"><option value="">All types</option>${opts([['hr', 'House bills (H.R.)'], ['s', 'Senate bills (S.)'], ['jres', 'Joint resolutions'], ['conres', 'Concurrent resolutions'], ['simple', 'Simple resolutions'], ['rule', 'House rules (procedural)']], q('type'))}</select></div>
        <div class="ct-field"><label for="f-status">Status</label><select id="f-status"><option value="">Any status</option>${opts(statuses, q('status'))}</select></div>
        <div class="ct-field"><label for="f-passed">Passed</label><select id="f-passed"><option value="">Any</option>${opts([['House', 'Passed the House'], ['Senate', 'Passed the Senate'], ['Both', 'Passed both chambers']], q('passed'))}</select></div>
        <div class="ct-field"><label for="f-chamber">Voted on in</label><select id="f-chamber"><option value="">House or Senate</option>${opts([['House', 'The House'], ['Senate', 'The Senate']], q('chamber'))}</select></div>
        <div class="ct-field"><label for="f-topic">Topic</label><select id="f-topic"><option value="">All topics</option>${opts(topics, q('topic'))}</select></div>
        <div class="ct-field"><label for="f-party">Sponsor's party</label><select id="f-party"><option value="">Any party</option>${opts([['R', 'Republican'], ['D', 'Democrat'], ['I', 'Independent']], q('party'))}</select></div>
        <div class="ct-field"><label for="f-comm">Committee</label><select id="f-comm"><option value="">Any committee</option>${opts(comms, q('committee'))}</select></div>
        <div class="ct-field"><label for="f-from">Introduced after</label><input id="f-from" type="date" value="${esc(q('from'))}"></div>
        <div class="ct-field"><label for="f-to">Introduced before</label><input id="f-to" type="date" value="${esc(q('to'))}"></div>
        <div class="ct-field"><label for="f-sort">Sort by</label><select id="f-sort">${opts([['new', 'Most recent vote'], ['intro', 'Most recently introduced'], ['updated', 'Recently updated'], ['passed', 'Recently passed'], ['enacted', 'Recently enacted'], ['cosponsors', 'Most cosponsors'], ['votes', 'Most roll-call votes'], ['num', 'Bill number'], ['az', 'Name (A–Z)'], ['old', 'Oldest vote']], q('sort') || (q('q') ? 'relevance' : 'new'))}${q('q') ? '<option value="relevance" selected>Best match</option>' : ''}</select></div>
        <label class="ct-check"><input type="checkbox" id="f-cbo"${q('cbo') ? ' checked' : ''}> <span>Has a CBO cost estimate</span></label>
        <button class="ct-btn ct-btn-outline ct-reset" id="f-reset" type="button">Clear filters</button>
      </aside>
      <section class="ct-results" aria-label="Bills">
        <div class="ct-results-head"><h2>Results</h2><span class="ct-count" id="ct-count" aria-live="polite"></span></div>
        ${colhead}<div class="ct-list" id="ct-list"></div>
        <button class="ct-btn ct-btn-outline ct-more" id="ct-more" hidden>Show more bills</button>
      </section></div>`;
    $('ct-q').value = q('q');
    suggest(all);
    let shown = PAGE, matches = [];
    const TYPE_RANK = { hr: 0, s: 1, hjres: 2, sjres: 3, hconres: 4, sconres: 5, hres: 6, sres: 7 };
    const val = id => $(id).value;
    function apply(push) {
      const m = makeMatcher($('ct-q').value);
      const ty = val('f-type'), st = val('f-status'), pa = val('f-passed'), ch = val('f-chamber'), tp = val('f-topic'),
        party = val('f-party'), cm = val('f-comm'), from = val('f-from'), to = val('f-to'), cbo = $('f-cbo').checked;
      let so = val('f-sort');
      matches = [];
      for (const b of all) {
        if (ty === 'rule' ? b.kind !== 'House Rule' : (b.kind === 'House Rule' && !(m && m.exactId === b.id))) continue;
        if (ty === 'hr' && b.type !== 'hr') continue;
        if (ty === 's' && b.type !== 's') continue;
        if (ty === 'jres' && !/jres$/.test(b.type)) continue;
        if (ty === 'conres' && !/conres$/.test(b.type)) continue;
        if (ty === 'simple' && !(b.type === 'hres' || b.type === 'sres') || ty === 'simple' && b.kind === 'House Rule') continue;
        if (st && b.status !== st) continue;
        if (pa === 'House' && !passDate(b, 'House')) continue;
        if (pa === 'Senate' && !passDate(b, 'Senate')) continue;
        if (pa === 'Both' && !(passDate(b, 'House') && passDate(b, 'Senate')) && !['Passed Congress', 'Sent to President', 'Became Law', 'Vetoed'].includes(b.status)) continue;
        if (ch && !(b.chambers || []).includes(ch)) continue;
        if (tp && b.policyArea !== tp) continue;
        if (party && (b.sponsor || {}).party !== party) continue;
        if (cm && !(b.committees || []).includes(cm)) continue;
        if (from && (b.introduced || '') < from) continue;
        if (to && (b.introduced || '9') > to) continue;
        if (cbo && !b.hasCbo) continue;
        let score = 0;
        if (m) {
          if (m.exactId) { if (b.id !== m.exactId) continue; }
          else { score = m.test(haystack(b), b._words); if (score < 0) continue; }
        }
        b._score = score;
        matches.push(b);
      }
      if (so === 'relevance' && !(m && !m.exactId)) so = 'new';
      const d = (a, c, f) => (f(c) || '').localeCompare(f(a) || '');
      const cmp = {
        relevance: (a, c) => (c._score - a._score) || d(a, c, x => x.lastVote),
        new: (a, c) => d(a, c, x => x.lastVote), old: (a, c) => d(c, a, x => x.lastVote),
        intro: (a, c) => d(a, c, x => x.introduced), updated: (a, c) => d(a, c, x => x.updateDate || x.lastVote),
        passed: (a, c) => d(a, c, x => [passDate(x, 'House'), passDate(x, 'Senate')].sort().pop()),
        enacted: (a, c) => d(a, c, x => (x.steps || {}).enacted || (x.status === 'Became Law' ? x.lastVote : '')),
        cosponsors: (a, c) => (c.cosponsors || 0) - (a.cosponsors || 0),
        votes: (a, c) => (c.voteCount - a.voteCount) || d(a, c, x => x.lastVote),
        num: (a, c) => (TYPE_RANK[a.type] - TYPE_RANK[c.type]) || (a.number - c.number),
        az: (a, c) => shortTitle(a).localeCompare(shortTitle(c)),
      }[so];
      matches.sort(cmp);
      shown = PAGE;
      render();
      const p = new URLSearchParams();
      const setp = (k, v) => { if (v) p.set(k, v); };
      setp('q', $('ct-q').value.trim()); setp('type', ty); setp('status', st); setp('passed', pa); setp('chamber', ch); setp('topic', tp);
      setp('party', party); setp('committee', cm); setp('from', from); setp('to', to); setp('cbo', cbo ? '1' : '');
      if (so !== 'new' && so !== 'relevance') p.set('sort', so);
      if (S.archive) p.set('c', S.congress);
      history.replaceState(null, '', p.toString() ? `?${p}` : location.pathname);
      if (push) $('ct-count').scrollIntoView({ block: 'nearest' });
    }
    function render() {
      $('ct-count').textContent = plural(matches.length, 'bill');
      if (!matches.length) {
        $('ct-list').innerHTML = `<div class="ct-empty">No bills match. Try fewer words or clear a filter. This list only includes bills that got a recorded floor vote; for any other bill, ${ext('https://www.congress.gov/search', 'search Congress.gov')}.</div>`;
        $('ct-more').hidden = true;
        return;
      }
      $('ct-list').innerHTML = matches.slice(0, shown).map(billRow).join('');
      $('ct-more').hidden = matches.length <= shown;
    }
    let t;
    $('ct-search').addEventListener('submit', e => { e.preventDefault(); clearTimeout(t); if ($('ct-q').value.trim()) $('f-sort').value = $('f-sort').querySelector('[value=relevance]') ? 'relevance' : $('f-sort').value; apply(true); });
    $('ct-q').addEventListener('input', () => {
      clearTimeout(t);
      if (!$('f-sort').querySelector('[value=relevance]')) $('f-sort').insertAdjacentHTML('beforeend', '<option value="relevance">Best match</option>');
      if ($('ct-q').value.trim() && $('f-sort').value === 'new') $('f-sort').value = 'relevance';
      t = setTimeout(() => apply(false), 160);
    });
    ['f-type', 'f-status', 'f-passed', 'f-chamber', 'f-topic', 'f-party', 'f-comm', 'f-from', 'f-to', 'f-sort', 'f-cbo'].forEach(id => $(id).addEventListener('change', () => apply(false)));
    $('f-reset').addEventListener('click', () => {
      document.querySelectorAll('.ct-filters select').forEach(s => { s.value = s.id === 'f-sort' ? 'new' : ''; });
      document.querySelectorAll('.ct-filters input').forEach(i => { if (i.type === 'checkbox') i.checked = false; else i.value = ''; });
      $('ct-q').value = '';
      apply(false);
    });
    $('ct-more').addEventListener('click', () => { shown += PAGE; render(); });
    apply(false);
  }

  /* ----------------------------------------------------------- BILL */
  const crumbs = last => `<ol class="ct-crumbs" aria-label="Breadcrumb"><li><a href="${link('congress.html')}">Congress Tracker</a></li><li><a href="${link('congress-bills.html')}">Bills</a></li>${last ? `<li aria-current="page">${esc(last)}</li>` : ''}</ol>`;

  function steps(b) {
    const st = b.status, votes = b.votes || [], os = b.steps || {};
    const passedIn = ch => !!os[`passed${ch}`] || votes.some(v => v.chamber === ch && /^(on passage|on agreeing to the|on the (joint |concurrent )?resolution|on the bill|on motion to suspend the rules and (pass|agree)|on motion to concur|on the motion to concur)/i.test(v.question || '') && /(^|\s)(passed|agreed to)$/i.test(v.result || '') && !/^(motion|cloture)/i.test(v.result || ''));
    const both = ['Passed Congress', 'Sent to President', 'Became Law', 'Vetoed'].includes(st);
    const failedIn = st === 'Failed' ? ((b.headline || {}).chamber || '') : '';
    const simple = b.type === 'hres' || b.type === 'sres';
    let list;
    if (simple) {
      const ch = b.type === 'hres' ? 'House' : 'Senate';
      list = [['Introduced', 'done', b.introduced], ['Voted on in the ' + ch, votes.length ? 'done' : ''],
        st === 'Failed' ? ['Failed', 'bad'] : ['Adopted', st === 'Adopted' ? 'done' : '', os[`passed${ch}`]]];
    } else {
      const order = b.type.startsWith('s') ? ['Senate', 'House'] : ['House', 'Senate'];
      const passed = ch => both || passedIn(ch) || st === `Passed ${ch}`;
      list = [['Introduced', 'done', b.introduced]];
      order.forEach(ch => list.push([`Passed ${ch}`, passed(ch) ? 'done' : failedIn === ch ? 'bad' : '', os[`passed${ch}`]]));
      if (b.type.endsWith('conres')) list.push(['Agreed to by Congress', both || (passed('House') && passed('Senate')) ? 'done' : '']);
      else {
        list.push(['To President', ['Sent to President', 'Became Law', 'Vetoed'].includes(st) ? 'done' : '', os.presented]);
        list.push(st === 'Vetoed' ? ['Vetoed', 'bad', os.vetoed] : ['Became law', st === 'Became Law' ? 'done' : '', os.enacted]);
      }
      list = list.map(([t, c, d]) => [c === 'bad' ? t.replace('Passed', 'Failed in the') : t, c, d]);
    }
    const lastDone = list.map(x => x[1]).lastIndexOf('done');
    if (lastDone >= 0 && !list.some(x => x[1] === 'bad') && lastDone < list.length - 1) list[lastDone][1] = 'done cur';
    return `<ol class="ct-steps" aria-label="Where this bill stands">${list.map(([t, c, d]) => `<li class="${c}">${esc(t)}${d ? `<small>${esc(fmtDate(d))}</small>` : ''}${c.includes('done') ? '<span class="ct-sr"> (done)</span>' : c === 'bad' ? '' : '<span class="ct-sr"> (not yet)</span>'}</li>`).join('')}</ol>`;
  }

  function partyCounts(obj) {
    const parts = ['R', 'D', 'I'].filter(k => obj && obj[k]).map(k => `<span class="ct-pty p-${k}">${obj[k]} ${PARTY[k]}${obj[k] === 1 ? '' : 's'}</span>`);
    return parts.length ? parts.join(' ') : '';
  }

  // "On the Cloture Motion S. 5" -> "On the Cloture Motion" (the bill is already named on the page)
  const cleanQ = q => String(q || '').replace(/\s+(?:H\.\s?R\.|S\.|H\.\s?J\.\s?Res\.|S\.\s?J\.\s?Res\.|H\.\s?Con\.\s?Res\.|S\.\s?Con\.\s?Res\.|H\.\s?Res\.|S\.\s?Res\.|PN)\s?[\d-]+(?:\s+As Amended)?\s*$/i, '');
  function voteCard(v) {
    const parties = (v.parties || []).filter(p => p.yea + p.nay + p.present + p.notVoting > 0);
    const t = v.total || {};
    const cross = v.cross || {};
    const table = parties.length ? `<div class="ct-scroll"><table class="ct-table">
        <thead><tr><th scope="col">Party</th><th scope="col">Yes</th><th scope="col">No</th><th scope="col">Present</th><th scope="col">Not voting</th></tr></thead>
        <tbody>${parties.map(p => `<tr><td><span class="ct-pty p-${esc(shortParty(p.party))}">${esc(p.party)}s</span></td><td>${p.yea}</td><td>${p.nay}</td><td>${p.present}</td><td>${p.notVoting}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td>Total</td><td>${t.yea ?? 0}</td><td>${t.nay ?? 0}</td><td>${t.present ?? 0}</td><td>${t.notVoting ?? 0}</td></tr></tfoot>
      </table></div>` : '';
    const crossTxt = (cross.R || cross.D) ? `<p class="ct-note">${badge('derived')} Voted against most of their own party: ${cross.R || 0} Republican${cross.R === 1 ? '' : 's'}, ${cross.D || 0} Democrat${cross.D === 1 ? '' : 's'}.</p>` : '';
    return `<article class="ct-vote">
      <div class="ct-vote-head"><h3>${esc(v.chamber)}: ${esc(cleanQ(v.question))}</h3><span class="ct-vote-when">${esc(fmtDate(v.date, true))}</span></div>
      <div class="ct-vote-body">
        <p class="ct-vote-result"><b>${resultLine(v)}</b>${v.roll ? ` · Roll call no. ${v.roll}` : ''}</p>
        ${table}${crossTxt}
        <p class="ct-vote-links">${v.id ? `<a href="${link('congress-vote.html', { id: v.id })}">How every member voted ›</a>` : ''}${v.source ? ext(v.source, `Official ${esc(v.chamber)} record ›`) : ''}</p>
      </div>
    </article>`;
  }

  async function bill() {
    const root = $('ct-root');
    const id = (QS.get('id') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    let b;
    try {
      if (!id) throw new Error('no id');
      b = await data(`bill/${id}.json`);
    } catch (e) {
      root.innerHTML = `<section class="ct-band"><div class="ct-wrap">${crumbs('Not found')}<h1>Bill not found</h1><p class="ct-official">That bill isn't in the tracker for the ${ord(S.congress || 119)} Congress. The tracker covers bills that got a recorded floor vote. <a href="${link('congress-bills.html')}">Search all bills</a> or ${ext('https://www.congress.gov/search', 'search Congress.gov')}.</p></div></section>`;
      return;
    }
    document.title = `${b.label}: ${shortTitle(b)} — Congress Tracker`;
    const d = b.detail || {};
    let members = null;
    try { members = (await data('members.json')).members; } catch (e) { /* optional */ }
    const mem = id => members && members.find(m => m.id === id);
    const personLink = (pid, name) => mem(pid) ? `<a href="${link('congress-member.html', { id: mem(pid).slug })}">${esc(name)}</a>` : esc(name);
    const sp = b.sponsor || {};
    const la = b.latestAction || {};
    const nCong = b.congress || S.congress;

    // A · overview
    const shortTitles = (d.shortTitles || []).filter(t => t !== b.title).slice(0, 3);
    const overview = [
      ['Bill number', `${b.label} · ${ord(nCong)} Congress`],
      ['Official title', b.officialTitle || b.title],
      shortTitles.length ? ['Short title', shortTitles.join(' · ')] : null,
      ['Chamber of origin', b.originChamber || (b.type.startsWith('h') ? 'House' : 'Senate')],
      sp.name ? ['Sponsor', null, `${personLink(sp.id, sp.name)}${sp.party ? ` <span class="ct-muted">(${esc(PARTY[sp.party] || sp.party)}, ${esc(sp.state || '')})</span>` : ''}`] : null,
      b.introduced ? ['Introduced', fmtDate(b.introduced)] : null,
      ['Status', null, chip(b.status) + (b.laws && b.laws.length ? ` <span class="ct-muted">${esc(b.laws.join(', '))}</span>` : '')],
      la.text ? ['Latest action', `${la.text}${la.actionDate ? ` (${fmtDate(la.actionDate)})` : ''}`] : null,
      b.updateDate ? ['Record last updated', fmtDate(b.updateDate)] : null,
    ].filter(Boolean);

    // B · the bill in 60 seconds
    const crsNote = `${b.summaryVersion ? `Describes the version “${esc(b.summaryVersion)}”` : 'From the CRS summary'}${b.summaryDate ? ` (${esc(fmtDate(b.summaryDate))})` : ''}.`;
    const stale = b.summaryStale ? `<p class="ct-warn">This summary describes the “${esc(b.summaryStale.summaryVersion)}” version (${esc(fmtDate(b.summaryStale.summaryDate))}). The official record shows the bill was amended after that, and a newer version exists (“${esc(b.summaryStale.latestText)}”, ${esc(fmtDate(b.summaryStale.latestTextDate))}) that CRS hasn't summarized yet. Some details may differ. ${ext(b.congressUrl + '/text', 'Read the latest text ›')}</p>` : '';
    let sixty = '';
    if (b.plainSummary || b.plain) {
      sixty += `<div class="ct-plainbox"><div class="ct-label-row">${badge('analysis')}</div><p class="ct-plain">${esc(b.plainSummary || b.plain)}</p>${b.plainWho ? `<p class="ct-who"><b>Who it affects:</b> ${esc(b.plainWho)}</p>` : ''}<p class="ct-note">Written with AI from the official CRS summary below and checked against that exact text. If the official summary changes, this rewrite is removed until it's redone. If the two ever disagree, the official summary is right.</p></div>`;
    }
    if (b.hasSummary) sixty += `<div class="ct-sumbox"><div class="ct-label-row">${badge('crs')}</div><p class="ct-official-sum">${esc(b.summary)}</p><p class="ct-note">${crsNote}</p></div>`;
    else if (b.summary) sixty += `<div class="ct-sumbox"><div class="ct-label-row">${badge('official')}</div><p class="ct-official-sum">${esc(b.summary)}</p><p class="ct-note">This is the bill's official title, reworded only from “To …” to “This bill would …”. The Congressional Research Service hasn't published its summary yet; this page updates on its own when it does.</p></div>`;
    else sixty += `<p class="ct-plain ct-pending">The Congressional Research Service hasn't published its summary of this bill yet.</p>`;
    const where = b.status === 'Became Law' ? `It became law${(b.steps || {}).enacted ? ` on ${fmtDate(b.steps.enacted)}` : ''}${b.laws && b.laws.length ? ` as ${b.laws.join(', ')}` : ''}.`
      : b.status === 'Vetoed' ? 'It passed Congress but was vetoed by the President.'
      : b.status === 'Sent to President' ? 'It passed both chambers and was sent to the President.'
      : b.status === 'Passed Congress' ? 'It has passed both the House and the Senate.'
      : b.status === 'Passed House' ? 'It has passed the House. It is not law: the Senate has not passed it.'
      : b.status === 'Passed Senate' ? 'It has passed the Senate. It is not law: the House has not passed it.'
      : b.status === 'Adopted' ? (b.type.endsWith('conres') ? 'Both chambers agreed to it. Concurrent resolutions don\'t go to the President and are not laws.' : 'It was adopted. Simple resolutions only affect the chamber that passes them and are not laws.')
      : b.status === 'Failed' ? 'Its most recent deciding vote failed.' : 'It has not passed either chamber.';
    sixty += `<p class="ct-where">${badge('official')} <b>Where it stands:</b> ${esc(where)}</p>`;

    // C · what the bill does
    const what = b.bullets && b.bullets.length ? `<section class="ct-panel" id="what"><h2>${b.hasSummary ? 'What the bill does' : 'What\'s in the bill'}</h2><div class="ct-label-row">${badge(b.hasSummary ? 'crs' : 'official')}</div>
      <ul class="ct-bullets">${b.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="ct-note">${b.hasSummary ? `Key points from the CRS summary. ${crsNote} This site does not interpret what the bill would change beyond what CRS describes; for exact effects, ${ext(b.congressUrl + '/text', 'read the bill text')}.` : 'The section headings from the bill\'s text, as written.'}</p>${stale}</section>` : (stale ? `<section class="ct-panel">${stale}</section>` : '');

    // E · cost
    const cbo = d.cbo || [];
    const money = `<section class="ct-panel" id="cost"><h2>Cost and budget</h2>
      ${cbo.length ? `<div class="ct-label-row">${badge('estimate')}</div><ul class="ct-doclist">${cbo.map(c => `<li>${ext(c.url, esc(c.title))}<span>Published ${esc(fmtDate(c.date))}${c.description ? ' · ' + esc(c.description) : ''}</span></li>`).join('')}</ul>
        <p class="ct-note">The Congressional Budget Office estimates what a bill would cost the federal government, usually over 5 and 10 years, and how it would affect spending and revenue. Open the estimate for the official figures. This site doesn't copy or recalculate them, so nothing here can drift from CBO's numbers.</p>`
        : `<p class="ct-plain"><b>No official CBO cost estimate was located.</b></p><p class="ct-note">CBO estimates most bills that a committee formally approves, but not every bill — and rarely simple resolutions or bills that skip committee. ${ext('https://www.cbo.gov/cost-estimates', 'Search CBO\'s cost estimates ›')}</p>`}
      </section>`;

    // F · support
    const cp = b.cosponsorParty || d.cosponsorParty || {};
    const coList = (d.cosponsorList || []).filter(c => !c.withdrawn);
    const comms = d.committees || [];
    const bip = (b.bipartisan || []).map(x => {
      const r = x.R || {}, dd = x.D || {};
      return `<tr><th scope="row">${esc(x.chamber)} — ${esc(cleanQ(x.question))}<small>${esc(fmtDate(x.date))} · ${esc(x.result)}</small></th><td>${r.yea}–${r.nay}</td><td>${dd.yea}–${dd.nay}</td><td>${(x.cross || {}).R || 0} R · ${(x.cross || {}).D || 0} D</td></tr>`;
    }).join('');
    const support = `<section class="ct-panel" id="support"><h2>Support in Congress</h2>
      <div class="ct-kv">
        <div><span>Sponsor</span><b>${sp.name ? personLink(sp.id, sp.name) : '—'}</b></div>
        <div><span>Cosponsors</span><b>${(b.cosponsors || 0).toLocaleString()}</b>${partyCounts(cp) ? `<em>${partyCounts(cp)}</em>` : ''}</div>
        ${d.cosponsorsOriginal ? `<div><span>Original cosponsors</span><b>${d.cosponsorsOriginal}</b><em>Signed on the day it was introduced</em></div>` : ''}
      </div>
      ${comms.length ? `<h3>Committees</h3><ul class="ct-doclist">${comms.map(c => `<li><b>${esc(c.chamber ? c.chamber + ' ' : '')}${esc(c.name)}</b><span>${esc(c.activities.map(a => `${a.name}${a.date ? ' ' + fmtDate(a.date) : ''}`).join(' · '))}</span></li>`).join('')}</ul>` : ''}
      ${bip ? `<h3>The deciding votes, by party ${badge('derived')}</h3><div class="ct-scroll"><table class="ct-table ct-bip"><thead><tr><th scope="col">Vote</th><th scope="col">Republicans (yes–no)</th><th scope="col">Democrats (yes–no)</th><th scope="col">Crossed party lines</th></tr></thead><tbody>${bip}</tbody></table></div><p class="ct-note">Counts from the official roll calls. Party alone doesn't explain any member's reasons for a vote.</p>` : ''}
      ${coList.length ? `<details class="ct-more-box"><summary>All ${coList.length} cosponsors</summary><ul class="ct-cols">${coList.map(c => `<li>${personLink(c.id, c.name)}${c.original ? ' <small>original</small>' : ''}</li>`).join('')}</ul></details>` : ''}
      <p class="ct-note">${badge('official')} Sponsor, cosponsor and committee data from the official bill record.</p></section>`;

    // G · history
    const acts = d.actions || [];
    const keyActs = acts.filter(a => a.key);
    const actLi = a => `<li><time>${esc(fmtDate(a.date))}</time>${a.chamber ? `<span class="ct-tag">${esc(a.chamber)}</span>` : ''}<p>${esc(a.text)}</p></li>`;
    const history = acts.length ? `<section class="ct-panel" id="history"><h2>Legislative history</h2><div class="ct-label-row">${badge('official')}</div>
      <ol class="ct-timeline">${keyActs.map(actLi).join('')}</ol>
      ${acts.length > keyActs.length ? `<details class="ct-more-box"><summary>Show all ${acts.length} official actions</summary><ol class="ct-timeline ct-timeline-all">${acts.map(actLi).join('')}</ol></details>` : ''}
      <p class="ct-note">Only events in the official action record are shown. Passing one chamber is not the same as becoming law.</p></section>` : '';

    // H · documents
    const tv = d.textVersions || [];
    const docRow = (label, html) => `<tr><th scope="row">${label}</th><td>${html || '<span class="ct-muted">Not available for this bill</span>'}</td></tr>`;
    const tvLink = v => `${ext(v.details, esc(v.type))}${v.date ? ` <span class="ct-muted">${esc(fmtDate(v.date))}</span>` : ''} · ${ext(v.pdf, 'PDF')}`;
    const findTv = re => tv.filter(v => re.test(v.type));
    const amend = d.amendments || { count: 0, items: [] };
    const docs = `<section class="ct-panel" id="documents"><h2>Official documents</h2><div class="ct-scroll"><table class="ct-table ct-docs"><tbody>
      ${docRow('Introduced text', tv[0] ? tvLink(tv[0]) : '')}
      ${docRow('Latest text', tv.length ? tvLink(tv[tv.length - 1]) : '')}
      ${docRow('Engrossed (as passed a chamber)', findTv(/engrossed/i).map(tvLink).join('<br>'))}
      ${docRow('Enrolled (final, sent to the President)', findTv(/enrolled/i).map(tvLink).join('<br>'))}
      ${docRow('Public law', (d.lawLinks || []).map(l => `${ext(l.details, esc(l.label))} · ${ext(l.pdf, 'PDF')}`).join('<br>'))}
      ${docRow('Committee reports', (d.committeeReports || []).map(r => r.url ? ext(r.url, esc(r.citation)) : esc(r.citation)).join('<br>'))}
      ${docRow('CRS summaries', (d.crsVersions || []).length ? `${ext(b.congressUrl, (d.crsVersions || []).map(v => esc(v.version)).join(' · '))}` : '')}
      ${docRow('CBO cost estimates', cbo.map(c => ext(c.url, esc(c.title))).join('<br>'))}
      ${docRow('Amendments', amend.count ? `${amend.count} amendment${amend.count === 1 ? '' : 's'} · ${ext(b.congressUrl + '/amendments', 'list on Congress.gov')}` : '')}
      ${docRow('All text versions', tv.length ? tv.map(v => ext(v.details, esc(v.type))).join(' · ') : '')}
      </tbody></table></div>
      ${amend.count ? `<details class="ct-more-box"><summary>Amendments (${amend.count})</summary><ul class="ct-doclist">${amend.items.map(a => `<li>${ext(a.url, esc(a.label))}${a.purpose ? ` — ${esc(a.purpose)}` : ''}<span>${esc(fmtDate(a.date))}${a.latest ? ' · ' + esc(a.latest) : ''}</span></li>`).join('')}</ul></details>` : ''}
      </section>`;

    const related = (d.relatedBills || []).filter(r => r.congress === nCong).slice(0, 12);
    let idx = null;
    try { idx = (await data('index.json')).bills; } catch (e) { /* */ }
    const inTracker = id2 => idx && idx.some(x => x.id === id2);
    const relHtml = related.length ? `<section class="ct-panel" id="related"><h2>Related bills</h2><ul class="ct-doclist">${related.map(r => `<li>${inTracker(r.id) ? `<a href="${link('congress-bill.html', { id: r.id })}">${esc(r.label)}</a>` : ext(`https://www.congress.gov/bill/${ord(r.congress)}-congress/${{ hr: 'house-bill', s: 'senate-bill', hjres: 'house-joint-resolution', sjres: 'senate-joint-resolution', hconres: 'house-concurrent-resolution', sconres: 'senate-concurrent-resolution', hres: 'house-resolution', sres: 'senate-resolution' }[r.id.replace(/\d+$/, '')]}/${r.id.replace(/^\D+/, '')}`, esc(r.label))} — ${esc(r.title)}<span>${esc(r.relationship.join(', '))}</span></li>`).join('')}</ul>${related.length > 1 ? `<a class="ct-more-link" href="${link('congress-compare.html', { ids: [b.id, ...related.filter(r => inTracker(r.id)).map(r => r.id)].slice(0, 3).join(',') })}">Compare side by side ›</a>` : ''}</section>` : '';

    // sources
    const src = (b.sources || []).map(s => `<li>${badge(s.kind === 'estimate' ? 'estimate' : 'official')} ${ext(s.url, esc(s.title))}<span>${esc(s.org)}${s.published ? ' · published ' + esc(fmtDate(s.published)) : ''}${s.retrieved ? ' · retrieved ' + esc(fmtDate(s.retrieved)) : ''}${s.covers ? ' · ' + esc(s.covers) : ''}</span></li>`).join('');
    const issue = `${REPO}/issues/new?title=${encodeURIComponent(`Congress Tracker error: ${b.label} (${ord(nCong)} Congress)`)}&body=${encodeURIComponent(`Page: ${location.href}\n\nWhat's wrong:\n\nOfficial source showing the correct information (link):\n`)}`;

    root.innerHTML = `
      <section class="ct-band ct-band-bill"><div class="ct-wrap">
        ${crumbs(b.label)}
        <p class="ct-kicker">${esc(originOf(b))}${b.policyArea ? ` · ${esc(b.policyArea)}` : ''}</p>
        <h1><span class="ct-label">${esc(b.label)}:</span> ${esc(shortTitle(b))}</h1>
        ${shortTitle(b) !== b.title ? `<p class="ct-official">Official title: ${esc(b.officialTitle || b.title)}</p>` : ''}
        <div class="ct-band-meta">${chip(b.status)}${b.lastVote ? `<span>Last vote ${esc(fmtDate(b.lastVote))}</span>` : ''}${sp.name ? `<span>Sponsor: ${esc(sp.name)}</span>` : ''}</div>
        ${steps(b)}
        <nav class="ct-jump" aria-label="On this page"><a href="#sixty">In 60 seconds</a>${b.bullets && b.bullets.length ? '<a href="#what">What it does</a>' : ''}<a href="#cost">Cost</a><a href="#support">Support</a><a href="#votes">Votes</a>${history ? '<a href="#history">History</a>' : ''}<a href="#documents">Documents</a><a href="#sources">Sources</a></nav>
      </div></section>
      <div class="ct-wrap ct-bill">
        <div>
          <section class="ct-panel" id="sixty"><h2>The bill in 60 seconds</h2>${sixty}</section>
          ${what}${money}${support}
          <section class="ct-panel" id="votes"><h2>Roll call vote${b.votes.length > 1 ? `s (${b.votes.length})` : ''}</h2>${b.votes.map(voteCard).join('')}
            <p class="ct-note">Only recorded roll-call votes are listed. Voice votes and unanimous consent don't record how members voted; they appear in the legislative history.</p></section>
          ${history}${docs}${relHtml}
          <section class="ct-panel" id="sources"><h2>Sources</h2><ul class="ct-doclist ct-sources">${src}</ul>
            <p class="ct-note">See a mistake? <a href="${safeUrl(issue)}" target="_blank" rel="noopener">Report an error</a> with a link to the official source. <a href="${link('congress-data.html')}">How this data works</a>.</p></section>
        </div>
        <aside>
          <section class="ct-side"><h2>Bill overview</h2>
            <dl class="ct-facts">${overview.map(([k, v, h]) => `<div><dt>${esc(k)}</dt><dd>${h || esc(v)}</dd></div>`).join('')}</dl>
          </section>
          <section class="ct-side ct-links"><h2>Read more</h2>
            ${ext(b.congressUrl, 'Full bill on Congress.gov ›')}
            ${ext(b.congressUrl + '/text', 'Read the bill text ›')}
            ${cbo[0] ? ext(cbo[0].url, 'CBO cost estimate ›') : ''}
            <a href="${link('congress-compare.html', { ids: b.id })}">Compare with another bill ›</a>
          </section>
        </aside>
      </div>`;
  }

  const PAGES = { home, bills, bill };
  return { boot, S, data, link, esc, safeUrl, ext, fmtDate, ord, chip, badge, resultLine, shortTitle, originOf, tally, billRow, colhead,
    plural, pct, cleanQ, makeMatcher, haystack, voteCard, PARTY, REPO, fmtStamp, passDate, getJSON, QS, $ };
})();
