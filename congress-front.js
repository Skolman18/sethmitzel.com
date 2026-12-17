/* Congress Tracker — news-style front page.
   Reads congress/index.json (votes, updated each morning), congress/live.json (floor + hearings,
   checked every 15 minutes), congress/floor.json (this week's House floor schedule) and
   congress/photos.json (public-domain topic photos). Headlines are built only from the official
   record: what happened, in which chamber, and the tally. No commentary. */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
  const get = async (u, d) => { try { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw 0; return await r.json(); } catch (e) { return d; } };

  function fmtDate(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}` : '';
  }
  // time of an ISO stamp, shown in Eastern time like the official records
  function fmtTime(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })
      .replace('AM', 'a.m.').replace('PM', 'p.m.').replace(':00 ', ' ') + ' ET';
  }
  const etDay = d => d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

  /* ---------------------------------------------------------------- photos */
  const AREA = {
    'Armed Forces and National Security': 'defense', 'International Affairs': 'foreign',
    'Foreign Trade and International Finance': 'trade', 'Health': 'health',
    'Taxation': 'taxes', 'Economics and Public Finance': 'taxes',
    'Finance and Financial Sector': 'finance', 'Commerce': 'finance',
    'Agriculture and Food': 'agriculture', 'Immigration': 'immigration', 'Energy': 'energy',
    'Environmental Protection': 'environment', 'Water Resources Development': 'environment', 'Animals': 'environment',
    'Public Lands and Natural Resources': 'lands', 'Native Americans': 'lands',
    'Crime and Law Enforcement': 'crime', 'Law': 'law', 'Civil Rights and Liberties, Minority Issues': 'law',
    'Education': 'education', 'Transportation and Public Works': 'transport',
    'Science, Technology, Communications': 'science', 'Emergency Management': 'emergency',
    'Housing and Community Development': 'housing', 'Labor and Employment': 'labor',
    'Social Welfare': 'labor', 'Families': 'labor', 'Sports and Recreation': 'sports',
    'Congress': 'capitol', 'Government Operations and Politics': 'capitol'
  };
  let PHOTOS = {};
  const used = new Set();
  function photoFor(keys) {
    const have = keys.filter(k => k && PHOTOS[k]);
    const k = have.find(x => !used.has(x)) || have[0];
    if (!k) return null;
    used.add(k);
    return PHOTOS[k];
  }
  function billPhoto(b) {
    const vets = (b.subjects || []).some(s => /veteran/i.test(s)) ? 'veterans' : '';
    const ch = ((b.headline || {}).chamber || b.originChamber || '').toLowerCase();
    const wh = ['Became Law', 'Vetoed', 'Sent to President', 'Passed Congress'].includes(b.status) ? 'whitehouse' : '';
    return photoFor([vets, AREA[b.policyArea], wh, ch === 'house' || ch === 'senate' ? ch : '', 'capitol', 'house', 'senate', 'whitehouse']);
  }
  function img(p, cls, alt) {
    if (!p) return `<div class="cf-ph ${cls || ''} cf-ph-none" aria-hidden="true"><span>U.S. Congress</span></div>`;
    return `<figure class="cf-ph ${cls || ''}"><img src="${esc(p.file)}" alt="${esc(alt || '')}" loading="lazy" decoding="async" width="900" height="900"></figure>`;
  }
  const credit = p => p ? `<p class="cf-credit">Photo: ${esc((p.credit || 'Wikimedia Commons').replace(/\s*\(.*$/, '').slice(0, 70))} · <a href="${esc(p.source)}" target="_blank" rel="noopener">public domain</a></p>` : '';

  /* ---------------------------------------------------------------- headlines */
  const LONG = 72;
  function subject(b) {
    const t = (b.title || '').trim();
    // descriptive titles ("To amend...", "Providing for...") read badly as headlines; use the bill number
    const generic = /^(to |a bill|a resolution|a joint|a concurrent|providing|amending|expressing|condemning|recognizing|supporting|directing|disapproving|relating|requesting|authorizing|designating|calling|honoring|commemorating|electing|making)/i;
    return t && t.length <= LONG && !generic.test(t) ? t : b.label;
  }
  function tally(b) {
    const t = (b.headline || {}).total;
    return t && (t.yea || t.nay) ? `${t.yea}–${t.nay}` : '';
  }
  function headline(b) {
    const h = b.headline || {}, ch = h.chamber || b.originChamber || 'Congress', s = subject(b), tl = tally(b);
    const withTally = x => tl ? `${x}, ${tl}` : x;
    switch (b.status) {
      case 'Became Law': return `${s} Becomes Law`;
      case 'Vetoed': return `President Vetoes ${s}`;
      case 'Sent to President': return `Congress Sends ${s} to the President`;
      case 'Passed Congress': return /conres/.test(b.type) ? `Congress Approves ${s}` : `Congress Sends ${s} to the President`;
      case 'Failed': {
        // more yeas than nays but still failed = it needed two-thirds (suspension, veto override) or 60 votes
        const t = h.total || {};
        return withTally(t.yea > t.nay ? `${s} Falls Short in the ${ch}` : `${ch} Votes Down ${s}`);
      }
      case 'Adopted': return withTally(`${ch} Adopts ${s}`);
      case 'Passed House': case 'Passed Senate': return withTally(`${b.status.replace('Passed ', '')} Passes ${s}`);
      default: return `${ch} Votes on ${s}`;
    }
  }
  function kicker(b) {
    if (b.status === 'Became Law') return 'Became law';
    if (b.status === 'Vetoed') return 'Veto';
    return b.policyArea || b.kind || 'Congress';
  }
  function partyLine(b) {
    const ps = ((b.headline || {}).parties || []).filter(p => p.yea + p.nay > 0);
    return ps.map(p => `<span class="cf-pty p-${esc(p.party[0])}">${esc(p.party[0])} ${p.yea}–${p.nay}</span>`).join('');
  }
  const billUrl = b => `./congress-bill.html?id=${encodeURIComponent(b.id)}`;
  const meta = b => `<p class="cf-meta">${esc(b.label)} · ${esc(fmtDate(b.lastVote))}${partyLine(b) ? ' · ' + partyLine(b) : ''}</p>`;

  /* ---------------------------------------------------------------- live */
  function liveState(L, bills) {
    if (!L || !L.checked) return { fresh: false, items: [] };
    const now = new Date(), fresh = (now - new Date(L.checked)) < 2 * 3600e3;
    const today = etDay(now);
    const hearings = (L.hearings || []).map(h => {
      const st = new Date(h.start), mins = (now - st) / 60000;
      return Object.assign({}, h, { today: etDay(st) === today, live: !h.closed && mins >= -5 && mins <= 180, done: mins > 180 });
    });
    const byId = Object.fromEntries(bills.map(b => [b.id, b]));
    const items = [];
    const H = L.house || {}, S = L.senate || {};
    if (fresh && H.status === 'in_session') items.push({ kind: 'house', d: H, bill: (H.bills || []).map(i => byId[i]).find(Boolean) });
    if (fresh && S.status === 'in_session') items.push({ kind: 'senate', d: S });
    hearings.filter(h => h.live && fresh).forEach(h => items.push({ kind: 'hearing', d: h, bill: (h.bills || []).map(i => byId[i]).find(Boolean) }));
    return { fresh, items, hearings, H, S };
  }
  function floorVerb(text) {
    const t = (text || '').toLowerCase();
    if (/veto/.test(t)) return ['Takes Up Veto Override on', 'Veto override'];
    if (/yeas and nays|recorded vote|roll call|on passage|on motion/.test(t)) return ['Votes on', 'Floor vote'];
    if (/debate/.test(t)) return ['Debates', 'Floor debate'];
    return ['Considers', 'On the floor'];
  }
  function liveLead(it) {
    if (it.kind === 'house') {
      const b = it.bill, [verb, kick] = floorVerb(it.d.topic || it.d.latest);
      const hl = b ? `House ${verb} ${subject(b)}` : 'The House Is in Session';
      return {
        kicker: `House · ${b ? kick : 'Floor'}`, hl, url: it.d.watch, photo: photoFor(['house', b && AREA[b.policyArea], 'capitol']),
        dek: b && b.plain ? b.plain : '',
        log: it.d.latest, logTime: it.d.updated, logSrc: it.d.source,
        links: [['Watch the House live', it.d.watch, 1], b ? [`Read ${b.label}`, billUrl(b)] : null, ['Clerk’s floor log', it.d.source, 1]]
      };
    }
    if (it.kind === 'senate') {
      return {
        kicker: 'Senate · Floor', hl: 'The Senate Is in Session', url: it.d.watch, photo: photoFor(['senate', 'capitol']),
        dek: it.d.note || '', links: [['Watch the Senate live', it.d.watch, 1]]
      };
    }
    const h = it.d;
    return {
      kicker: `${h.chamber} hearing · ${h.committee}`, hl: h.title, url: h.url, photo: photoFor(['hearing', h.chamber.toLowerCase(), 'capitol']),
      dek: `${h.sub ? h.sub + ', ' : ''}${h.committee}. Started at ${fmtTime(h.start)}${h.room ? ' in ' + h.room : ''}.`,
      links: [[h.chamber === 'Senate' ? 'Watch the hearing' : 'Hearing details and video', h.url, 1], it.bill ? [`Read ${it.bill.label}`, billUrl(it.bill)] : null]
    };
  }

  /* ---------------------------------------------------------------- render */
  const ext = u => /^https?:/.test(u) ? ' target="_blank" rel="noopener"' : '';
  function leadHtml(x, live) {
    const links = (x.links || []).filter(Boolean);
    return `<article class="cf-lead">
      <a class="cf-lead-ph" href="${esc(x.url)}"${ext(x.url)}>${img(x.photo, 'cf-ph-lead', '')}</a>
      ${credit(x.photo)}
      <p class="cf-kick">${live ? '<span class="cf-live">Live</span>' : ''}${esc(x.kicker)}</p>
      <h2 class="cf-lead-hl"><a href="${esc(x.url)}"${ext(x.url)}>${esc(x.hl)}</a></h2>
      ${x.dek ? `<p class="cf-lead-dek">${esc(x.dek)}</p>` : ''}
      ${x.log ? `<p class="cf-log"><b>Latest from the House floor${x.logTime ? ', ' + esc(fmtTime(x.logTime)) : ''}:</b> ${esc(x.log)}</p>` : ''}
      ${x.meta || ''}
      ${links.length ? `<ul class="cf-lead-links">${links.map(([t, u]) => `<li><a href="${esc(u)}"${ext(u)}>${esc(t)}</a></li>`).join('')}</ul>` : ''}
    </article>`;
  }
  function billLead(b) {
    return {
      kicker: kicker(b), hl: headline(b), url: billUrl(b), photo: billPhoto(b), dek: b.plain || '', meta: meta(b),
      links: [['What it does and how each party voted', billUrl(b)], (b.cbo || [])[0] ? ['What it costs (CBO)', b.cbo[0].url] : null]
    };
  }
  const textStory = b => `<article class="cf-story">
      <p class="cf-kick">${esc(kicker(b))}</p>
      <h3><a href="${billUrl(b)}">${esc(headline(b))}</a></h3>
      ${b.plain ? `<p class="cf-dek">${esc(b.plain)}</p>` : ''}${meta(b)}
    </article>`;
  const cardStory = b => `<article class="cf-card">
      <a href="${billUrl(b)}" tabindex="-1" aria-hidden="true">${img(billPhoto(b), '', '')}</a>
      <p class="cf-kick">${esc(kicker(b))}</p>
      <h3><a href="${billUrl(b)}">${esc(headline(b))}</a></h3>
      ${meta(b)}
    </article>`;

  function floorRow(name, d, fresh) {
    let s = 'Not in session today', cls = '';
    if (!fresh) s = 'Status unavailable';
    else if (d.status === 'in_session') { s = 'In session now'; cls = 'is-live'; }
    else if (d.status === 'recess') s = 'In recess';
    else if (d.status === 'adjourned') s = 'Adjourned for the day';
    else if (d.status === 'scheduled') s = `Meets at ${d.convene}`;
    return `<li class="${cls}"><span>${name}</span><b>${esc(s)}</b>${d.watch ? `<a href="${esc(d.watch)}" target="_blank" rel="noopener">${cls ? 'Watch live' : 'Floor page'}</a>` : ''}</li>`;
  }
  function todayPanel(st, floor, byId) {
    const hs = (st.hearings || []).filter(h => h.today && !h.done).slice(0, 8);
    const later = (st.hearings || []).filter(h => !h.today).slice(0, 4);
    const hRow = h => `<li class="${h.live ? 'is-live' : ''}">
        <span class="cf-when">${h.live ? '<span class="cf-live">Live</span>' : esc(fmtTime(h.start))}</span>
        <a href="${esc(h.url)}" target="_blank" rel="noopener">${esc(h.title)}</a>
        <small>${esc(h.chamber)} · ${esc(h.sub || h.committee)}${h.closed ? ' · Closed' : ''}</small></li>`;
    const week = floor && floor.available ? (floor.items || []).slice(0, 7) : [];
    return `<section class="cf-panel" aria-labelledby="cf-today-h">
        <h2 id="cf-today-h">Today in Congress</h2>
        <ul class="cf-floor">${floorRow('House', st.H || {}, st.fresh)}${floorRow('Senate', st.S || {}, st.fresh)}</ul>
        <h3>Committee hearings</h3>
        ${hs.length ? `<ul class="cf-hear">${hs.map(hRow).join('')}</ul>` : `<p class="cf-none">No more public hearings scheduled today.</p>`}
        ${later.length ? `<h3>Coming up</h3><ul class="cf-hear">${later.map(h => `<li><span class="cf-when">${esc(fmtDate(h.start).replace(/, \d{4}$/, ''))}</span><a href="${esc(h.url)}" target="_blank" rel="noopener">${esc(h.title)}</a><small>${esc(h.chamber)} · ${esc(h.sub || h.committee)}</small></li>`).join('')}</ul>` : ''}
      </section>
      ${week.length ? `<section class="cf-panel" aria-labelledby="cf-week-h">
        <h2 id="cf-week-h">On the House floor this week</h2>
        <ul class="cf-week">${week.map(i => { const b = byId[i.bill]; return `<li>${b ? `<a href="${billUrl(b)}">${esc(i.legis)}</a>` : `<b>${esc(i.legis)}</b>`} ${esc(i.title)}</li>`; }).join('')}</ul>
        <a class="cf-more" href="${esc(floor.source)}" target="_blank" rel="noopener">Full schedule from the House Clerk</a>
      </section>` : ''}
      ${st.fresh ? `<p class="cf-checked">Live check: ${esc(fmtTime(st.checkedAt))}. Refreshes about every 15 minutes.</p>` : ''}`;
  }

  async function front() {
    const root = $('cf-root');
    const [idx, L, P, floor] = await Promise.all([get('congress/index.json', null), get('congress/live.json', null), get('congress/photos.json', {}), get('congress/floor.json', null)]);
    PHOTOS = P || {};
    if (!idx || !idx.bills) { root.innerHTML = '<div class="ct-empty">The front page couldn’t load. <a href="./congress-list.html">See all bills and votes</a>.</div>'; return; }
    const bills = idx.bills.filter(b => b.kind !== 'House Rule' && b.lastVote).sort((a, b) => b.lastVote.localeCompare(a.lastVote));
    const byId = Object.fromEntries(idx.bills.map(b => [b.id, b]));
    const st = liveState(L, bills);
    st.checkedAt = L && L.checked;

    const BIG = ['Became Law', 'Vetoed', 'Passed Congress', 'Sent to President', 'Failed', 'Passed House', 'Passed Senate'];
    const leadBill = bills.slice(0, 12).find(b => BIG.includes(b.status) && /Bill|Joint/.test(b.kind)) || bills[0];
    const liveItem = st.items[0];
    const lead = liveItem ? leadHtml(liveLead(liveItem), true) : leadHtml(billLead(leadBill), false);
    const rest = bills.filter(b => b !== (liveItem ? liveItem.bill : leadBill));
    const left = rest.slice(0, 4), cards = rest.slice(4, 8), more = rest.slice(8, 14);
    const lawDate = b => (b.steps || {}).enacted || b.lastVote || '';
    const laws = idx.bills.filter(b => b.status === 'Became Law').sort((a, b) => lawDate(b).localeCompare(lawDate(a))).slice(0, 5);
    // if something else is live too, note it right under the lead
    const alsoLive = st.items.slice(1).map(it => it.kind === 'hearing'
      ? `<li><span class="cf-live">Live</span><a href="${esc(it.d.url)}" target="_blank" rel="noopener">${esc(it.d.chamber)} hearing: ${esc(it.d.title)}</a></li>`
      : `<li><span class="cf-live">Live</span><a href="${esc(it.d.watch)}" target="_blank" rel="noopener">The ${it.kind === 'house' ? 'House' : 'Senate'} is in session</a></li>`).join('');

    root.innerHTML = `
      <div class="cf-grid">
        <div class="cf-col cf-left">${left.map(textStory).join('')}</div>
        <div class="cf-col cf-center">${lead}${alsoLive ? `<ul class="cf-also">${alsoLive}</ul>` : ''}</div>
        <aside class="cf-col cf-right" aria-label="Today in Congress">${todayPanel(st, floor, byId)}</aside>
      </div>
      <div class="cf-cards">${cards.map(cardStory).join('')}</div>
      <div class="cf-bottom">
        <section class="cf-latest" aria-labelledby="cf-latest-h">
          <h2 id="cf-latest-h">More votes</h2>
          ${more.map(b => `<article class="cf-row"><p class="cf-kick">${esc(kicker(b))}</p><h3><a href="${billUrl(b)}">${esc(headline(b))}</a></h3>${meta(b)}</article>`).join('')}
          <a class="ct-btn cf-all" href="./congress-list.html">See every bill and vote</a>
        </section>
        <section class="cf-laws" aria-labelledby="cf-laws-h">
          <h2 id="cf-laws-h">Recently became law</h2>
          <ol>${laws.map(b => `<li><a href="${billUrl(b)}">${esc(b.title)}</a><small>${esc((b.laws || [])[0] || b.label)}${(b.steps || {}).enacted ? ' · Signed ' + esc(fmtDate(b.steps.enacted)) : ''}</small></li>`).join('')}</ol>
          <a class="cf-more" href="./congress-list.html?status=Became+Law">All ${idx.bills.filter(b => b.status === 'Became Law').length} laws this Congress</a>
        </section>
      </div>`;
    const upd = $('cf-updated');
    if (upd) upd.textContent = `Votes updated ${fmtDate(idx.lastSuccess || idx.updated)}`;
  }

  const d = $('cf-date');
  if (d) d.textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' });
  front().catch(e => { console.error(e); $('cf-root').innerHTML = '<div class="ct-empty">Something went wrong. <a href="./congress-list.html">See all bills and votes</a>.</div>'; });
  // keep "live" current without a reload
  setInterval(() => { if (!document.hidden) { used.clear(); front(); } }, 5 * 60e3);
})();
