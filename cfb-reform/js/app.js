/* College Football Reform Plan — page builder and interactive pieces.
   Content comes from js/content.js (window.CFB). */
(function () {
  const C = window.CFB;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const badge = st => `<span class="badge b-${st}">${esc(C.statusLabels[st])}</span>`;

  /* ---------------- sources + citations ---------------- */
  const srcKeys = Object.keys(C.sources);
  const srcNum = k => srcKeys.indexOf(k) + 1;
  const cite = keys => {
    const ks = (keys || []).filter(k => C.sources[k]);
    if (!ks.length) return '';
    return '<sup class="cite">' + ks.map(k => `<a href="#src-${k}" aria-label="Source ${srcNum(k)}: ${esc(C.sources[k].title)}">${srcNum(k)}</a>`).join(',') + '</sup>';
  };
  $('#source-list').innerHTML = srcKeys.map(k => {
    const s = C.sources[k];
    return `<li id="src-${k}"><span class="org">${esc(s.org)} &middot; ${esc(s.type)}</span><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`;
  }).join('');
  $$('.js-updated').forEach(el => { el.textContent = C.updated; });

  /* ---------------- legend ---------------- */
  $('#legend').insertAdjacentHTML('beforeend', ['confirmed', 'pending', 'developing', 'current', 'law'].map(badge).join(''));

  /* ---------------- pillars ---------------- */
  $('#pillar-grid').innerHTML = C.pillars.map(p => `
    <a class="pillar reveal" href="#${p.anchor}">
      <div class="pillar-top"><span class="pillar-num">${String(p.n).padStart(2, '0')}</span><svg class="ico" aria-hidden="true"><use href="#i-${p.icon}"/></svg></div>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.text)}</p>
      <div class="pillar-foot">${badge(p.status)}<span class="pillar-go">Read more &rarr;</span></div>
    </a>`).join('');

  /* ---------------- problems ---------------- */
  $('#problem-list').innerHTML = C.problems.map((p, i) => `
    <article class="problem reveal">
      <div class="problem-n">${String(i + 1).padStart(2, '0')}</div>
      <div>
        <p class="tag">Problem</p>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.problem)}${cite(p.src)}</p>
        <p class="tag sol">Proposed solution</p>
        <p>${esc(p.solution)}</p>
        <a class="more" href="#${p.anchor}">See the rule &rarr;</a>
      </div>
      <div class="flows">
        <div class="flow today"><div class="flow-h">Today</div><ol>${p.today.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div>
        <div class="flow plan"><div class="flow-h">Under the plan</div><ol>${p.plan.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div>
      </div>
    </article>`).join('');

  /* ---------------- open questions ---------------- */
  $$('.open-q').forEach(box => {
    const list = C.openQuestions[box.dataset.open] || [];
    box.innerHTML = `<h4><span class="badge b-pending">Pending</span> Still to decide</h4><ul>${list.map(q => `<li>${esc(q)}</li>`).join('')}</ul>`;
  });
  $('#dev-goals').innerHTML = C.openQuestions.players.map(g => `<li>${esc(g)}</li>`).join('');

  /* ---------------- static citation markers in the HTML ---------------- */
  $$('sup.cite[data-src]').forEach(s => { s.outerHTML = cite(s.dataset.src.split(',')); });

  /* ---------------- playoff composition strip ---------------- */
  $('#compo').innerHTML = Array.from({ length: 16 }, (_, i) =>
    `<span class="${i < 4 ? 'q-p4' : i < 5 ? 'q-g6' : 'q-al'}">${i + 1}</span>`).join('');

  /* ---------------- bracket tool (illustrative) ----------------
     A made-up final ranking. Team names are letters on purpose: this is not a real season. */
  const POOL = [
    { r: 1, n: 'Team A', conf: 'SEC', champ: true },
    { r: 2, n: 'Team B', conf: 'Big Ten' },
    { r: 3, n: 'Team C', conf: 'Big Ten', champ: true },
    { r: 4, n: 'Team D', conf: 'SEC' },
    { r: 5, n: 'Team E', conf: 'Independent' },
    { r: 6, n: 'Team F', conf: 'ACC' },
    { r: 7, n: 'Team G', conf: 'Big 12', champ: true },
    { r: 8, n: 'Team H', conf: 'SEC' },
    { r: 9, n: 'Team I', conf: 'Big Ten' },
    { r: 10, n: 'Team J', conf: 'Big 12' },
    { r: 11, n: 'Team K', conf: 'Group of Six', champ: true, g6: true },
    { r: 12, n: 'Team L', conf: 'SEC' },
    { r: 13, n: 'Team M', conf: 'Big Ten' },
    { r: 14, n: 'Team N', conf: 'Big 12' },
    { r: 15, n: 'Team O', conf: 'Group of Six', g6: true },
    { r: 16, n: 'Team P', conf: 'ACC' },
    { r: 17, n: 'Team Q', conf: 'SEC' },
    { r: 18, n: 'Team R', conf: 'Group of Six', champ: true, g6: true },
    { r: 19, n: 'Team S', conf: 'ACC', champ: true },
    { r: 20, n: 'Team T', conf: 'Big 12' }
  ];
  const P4 = ['SEC', 'Big Ten', 'Big 12', 'ACC'];
  POOL.forEach(t => {
    if (t.champ && P4.includes(t.conf)) t.q = 'p4';
  });
  const bestG6 = POOL.filter(t => t.champ && t.g6).sort((a, b) => a.r - b.r)[0];
  bestG6.q = 'g6';
  const atLarge = POOL.filter(t => !t.q).sort((a, b) => a.r - b.r).slice(0, 11);
  atLarge.forEach(t => { t.q = 'al'; });
  const FIELD = POOL.filter(t => t.q).sort((a, b) => a.r - b.r);
  FIELD.forEach((t, i) => { t.seed = i + 1; });

  function why(t) {
    const conf = t.conf === 'Independent' ? 'an independent' : `a ${t.conf} ${t.champ ? 'champion' : 'team'}`;
    if (t.q === 'p4') return `${t.n} won the ${t.conf} championship, which guarantees an automatic bid. Ranked #${t.r}, so it is seeded #${t.seed}.` + (t.r > 16 ? ' It made the field even though it was ranked outside the top 16 — winning a Power Four title is enough.' : ' It would have made the field as an at-large team anyway, so its at-large spot passed to the next-best team.');
    if (t.q === 'g6') return `${t.n} is the highest-ranked eligible Group of Six champion, so it earns the one Group of Six automatic bid. Seeded #${t.seed} by ranking.`;
    if (t.q === 'al') return `${t.n} (${t.conf === 'Independent' ? 'independent' : t.conf}) did not win a qualifying title, so the committee picked it as one of the 11 at-large teams. Ranked #${t.r}, seeded #${t.seed}.` + (t.g6 ? ' Group of Six teams can still earn at-large spots.' : '') + (t.conf === 'Independent' ? ' Independents can only get in at-large.' : '');
    if (t.champ && t.g6) return `${t.n} won a Group of Six title, but only the best Group of Six champion (Team K, #11) gets the automatic bid, and #${t.r} wasn't high enough for an at-large spot.`;
    return `${t.n} (${conf}, #${t.r}) was not selected. The 11 at-large spots went to higher-ranked teams, and the #19 ACC champion's automatic bid took one place in the field.`;
  }
  const TAG = { p4: 'P4 champ', g6: 'G6 champ', al: 'At-large' };
  const teamBtn = (t, opts) => {
    const cls = ['team', t.q || ''];
    if (opts && opts.out) cls.push('out');
    if (opts && opts.in) cls.push('in');
    if (opts && opts.hl) cls.push('hl');
    const tag = opts && opts.showTag && t.q ? `<span class="tg">${TAG[t.q]}</span>` : (opts && opts.champTag && t.champ ? `<span class="tg ct">${t.g6 ? 'G6' : t.conf} champ</span>` : '');
    const rk = opts && opts.seed ? t.seed : '#' + t.r;
    return `<button type="button" class="${cls.join(' ')}" data-team="${t.r}"><span class="rk">${rk}</span><span class="nm">${esc(t.n)}<br><small style="color:var(--quiet)">${esc(t.conf)}</small></span>${tag}</button>`;
  };
  const STEPS = [
    { t: 'Rankings', h: 'Step 1: The committee ranks the teams',
      p: 'After the conference championship games, the independent national selection committee publishes its final ranking. This example shows the top 20. Conference champions are marked.',
      view: () => `<div class="pool">${POOL.map(t => teamBtn(t, { champTag: true })).join('')}</div>` },
    { t: 'Power Four', h: 'Step 2: Four Power Four champions are in',
      p: 'The ACC, Big Ten, Big 12 and SEC champions get automatic bids. Notice the ACC champion is ranked #19 — it still gets in, because winning a Power Four title guarantees a spot.',
      view: () => `<div class="pool">${POOL.map(t => teamBtn(t, { out: t.q !== 'p4', in: t.q === 'p4', showTag: t.q === 'p4' })).join('')}</div>` },
    { t: 'Group of Six', h: 'Step 3: The best Group of Six champion is in',
      p: 'Only one Group of Six champion gets an automatic bid: the highest-ranked eligible one (Team K, #11). Team R also won a Group of Six title, but at #18 it doesn’t get the automatic bid.',
      view: () => `<div class="pool">${POOL.map(t => teamBtn(t, { out: !(t.q === 'p4' || t.q === 'g6'), in: t.q === 'p4' || t.q === 'g6', showTag: t.q === 'p4' || t.q === 'g6', hl: t.r === 18 })).join('')}</div>` },
    { t: 'At-large', h: 'Step 4: The committee picks 11 at-large teams',
      p: 'The committee takes the best remaining teams, skipping anyone already in. Teams A, C and G (Power Four champions ranked inside the top 16) would have been at-large picks anyway, so those places pass to the next-best teams. Because the #19 ACC champion took a spot, #16 Team P is the first team left out.',
      view: () => `<div class="pool">${POOL.map(t => teamBtn(t, { out: !t.q, in: !!t.q, showTag: true, hl: t.r === 16 })).join('')}</div>` },
    { t: 'Seed & bracket', h: 'Step 5: Seed 1–16 by ranking and play',
      p: 'All 16 teams are seeded strictly by ranking, regardless of conference. First-round games are played at the higher seed’s home stadium. Later rounds go to major traditional bowl sites (exact assignments are still pending).',
      view: bracketView }
  ];
  function bracketView() {
    const s = n => FIELD[n - 1];
    const pairs = [[1, 16], [8, 9], [5, 12], [4, 13], [6, 11], [3, 14], [7, 10], [2, 15]];
    const r1 = pairs.map(([a, b]) => `<div class="game">${teamBtn(s(a), { seed: true, showTag: true })}${teamBtn(s(b), { seed: true, showTag: true })}<div class="home">Home: #${a} seed&rsquo;s stadium</div></div>`).join('');
    const tbd = (label, n) => Array.from({ length: n }, (_, i) => `<div class="game"><div class="tbd">${label(i)}</div><div class="tbd">&nbsp;</div></div>`).join('');
    const qf = ['1/16 vs 8/9', '5/12 vs 4/13', '6/11 vs 3/14', '7/10 vs 2/15'];
    return `<div class="bracket">
      <div class="round"><h5>First round<span class="site">Higher seed hosts</span></h5><div class="round-games">${r1}</div></div>
      <div class="round"><h5>Quarterfinals<span class="site">Bowl sites &mdash; pending</span></h5><div class="round-games">${tbd(i => 'Winner ' + qf[i], 4)}</div></div>
      <div class="round"><h5>Semifinals<span class="site">Bowl sites &mdash; pending</span></h5><div class="round-games">${tbd(i => i ? 'Bottom half winner' : 'Top half winner', 2)}</div></div>
      <div class="round"><h5>National championship<span class="site">Site pending</span></h5><div class="round-games">${tbd(() => 'Semifinal winners', 1)}</div></div>
    </div>`;
  }
  let step = 0;
  function renderStep() {
    $('#bt-steps').innerHTML = STEPS.map((s, i) => `<button type="button" role="tab" aria-selected="${i === step}" class="${i < step ? 'done' : ''}" data-step="${i}"><b>${i + 1}</b><span>${s.t}</span></button>`).join('');
    const s = STEPS[step];
    $('#bt-explain').innerHTML = `<h4>${s.h}</h4><p>${s.p}</p><div class="bt-nav">
      <button type="button" class="btn btn-line" data-go="-1" ${step === 0 ? 'disabled' : ''}>Back</button>
      <button type="button" class="btn btn-dark" data-go="1" ${step === STEPS.length - 1 ? 'disabled' : ''}>Next step</button></div>`;
    $('#bt-view').innerHTML = s.view();
    $('#bt-detail').textContent = 'Tap any team to see how it got in — or why it didn’t.';
  }
  $('#bracket-tool').addEventListener('click', e => {
    const st = e.target.closest('[data-step]');
    if (st) { step = +st.dataset.step; renderStep(); return; }
    const go = e.target.closest('[data-go]');
    if (go && !go.disabled) { step = Math.max(0, Math.min(STEPS.length - 1, step + +go.dataset.go)); renderStep(); return; }
    const tb = e.target.closest('[data-team]');
    if (tb) {
      const t = POOL.find(x => x.r === +tb.dataset.team);
      $('#bt-detail').textContent = why(t);
    }
  });
  $('#bt-steps').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    step = Math.max(0, Math.min(STEPS.length - 1, step + (e.key === 'ArrowRight' ? 1 : -1)));
    renderStep();
    $(`#bt-steps [data-step="${step}"]`).focus();
  });
  renderStep();

  /* ---------------- sample season ---------------- */
  let bye = 7;
  function renderSeason() {
    const cells = [];
    let game = 0;
    for (let w = 1; w <= 13; w++) {
      if (w === bye) { cells.push(`<button type="button" class="wk bye" aria-label="Week ${w}: bye week"><small>Wk ${w}</small><b>BYE</b><small>&nbsp;</small></button>`); continue; }
      game++;
      const nc = game <= 3;
      cells.push(`<button type="button" class="wk ${nc ? 'nc' : 'conf'}" data-wk="${w}" aria-label="Week ${w}: game ${game}, ${nc ? 'nonconference' : 'conference'}. Tap to make this the bye week."><small>Wk ${w}</small><b>G${game}</b><small>${nc ? 'Non-conf' : 'Conf'}</small></button>`);
    }
    cells.push('<span class="gap" aria-hidden="true">&rsaquo;</span>');
    cells.push('<div class="wk post"><small>Postseason</small><b>CCG</b><small>Conf. title</small></div>');
    cells.push('<span class="gap" aria-hidden="true">&rsaquo;</span>');
    cells.push('<div class="wk po"><small>FBS playoff</small><b>R1 &middot; QF &middot; SF &middot; NC</b><small>Up to 4 games</small></div>');
    $('#season-row').innerHTML = cells.join('');
    $('#season-count').textContent = `12 regular-season games + 1 bye (week ${bye}). A team that also plays a conference title game and reaches the national championship would play up to 17 games — a total still marked for review.`;
  }
  $('#season-row').addEventListener('click', e => {
    const b = e.target.closest('[data-wk]');
    if (b) { bye = +b.dataset.wk; renderSeason(); const nb = $('#season-row .bye'); if (nb) nb.focus(); }
  });
  renderSeason();

  /* ---------------- calendar timeline ---------------- */
  const SEASON_RULES = {
    yes: ['Underclassmen may privately seek NFL evaluations and advice', 'Seniors and players out of eligibility may receive Senior Bowl invitations at any time', 'Schools focus on finishing their seasons'],
    no: ['No program may talk to, pursue, interview, negotiate with or recruit another school’s football employees', 'Public transfer announcements wait for Player Announcement Day']
  };
  const PHASES = [
    { k: 'c', when: 'Monday', t: 'National Championship', color: 'var(--navy)', days: [0],
      p: 'The national championship is played. Until it is completed, the no-contact rule still applies to every program in the country.',
      yes: SEASON_RULES.yes, no: SEASON_RULES.no },
    { k: 'a', when: 'Tuesday', t: 'Player Announcement Day', color: '#6a7ea3', days: [1],
      p: 'The day after the title game, players can go public with their plans.',
      yes: ['Players may publicly announce transfer intentions', 'Underclassmen may publicly declare for the NFL Draft', 'Underclassmen may accept or announce Senior Bowl invitations'],
      no: ['Schools still may not contact other schools’ football staff (the market opens Wednesday)', 'The transfer portal is not open yet'] },
    { k: 'm', when: 'Wednesday', t: 'Coaching Market Opens', color: '#c9a227', days: [2],
      p: 'Schools may begin interviewing, negotiating with and hiring football personnel from other schools. This is day 1 of the seven-day staff window.',
      yes: ['Interview, negotiate with and hire other schools’ coaches and staff', 'Negotiate with and retain your own players'],
      no: ['Recruit players from other schools', 'Use the transfer portal (not open yet)'] },
    { k: 's', when: 'Days 1–7', t: 'Staff Assembly Window', color: 'var(--navy-3)', days: [2, 3, 4, 5, 6, 7, 8],
      p: 'Schools have seven days to hire head coaches and put their staffs together, so every program knows who is coaching before players move.',
      yes: ['Hire head coaches and assemble staffs', 'Negotiate with and retain your own players'],
      no: ['Recruit players from other schools', 'Use the transfer portal (opens after the window)'] },
    { k: 'p', when: 'Next 30 days', t: 'Transfer Portal', color: 'var(--orange)', days: Array.from({ length: 30 }, (_, i) => 9 + i),
      p: 'The transfer portal opens for exactly 30 consecutive days. Players now know which coaches and systems they’d be joining.',
      yes: ['Players may enter the portal and transfer (one unrestricted transfer each)', 'Schools may recruit players in the portal'],
      no: ['Staying open past day 30 — the portal runs exactly 30 consecutive days, not 14'] }
  ];
  let phase = 0;
  function renderPhases() {
    $('#tl-phases').innerHTML = PHASES.map((p, i) => `<button type="button" role="tab" class="tl-phase" style="--ph:${p.color}" aria-selected="${i === phase}" data-ph="${i}"><small>${p.when}</small><b>${p.t}</b></button>`).join('');
    const p = PHASES[phase];
    $('#tl-panel').innerHTML = `<div><h4>${p.t}</h4><p>${p.p}</p></div><ul class="can">${p.yes.map(x => `<li class="yes">${esc(x)}</li>`).join('')}${p.no.map(x => `<li class="no">${esc(x)}</li>`).join('')}</ul>`;
  }
  const WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const strip = $('#strip');
  strip.innerHTML = Array.from({ length: 39 }, (_, d) => {
    const k = d === 0 ? 'c' : d === 1 ? 'a' : d === 2 ? 'm' : d <= 8 ? 's' : 'p';
    return `<i class="${k}" data-d="${d}"></i>`;
  }).join('');
  function renderDay() {
    const d = +$('#day').value;
    $$('#strip i').forEach(i => i.classList.toggle('now', +i.dataset.d === d));
    if (d < 0) {
      $('#day-out').textContent = 'any day during the season';
      $('#tl-panel').innerHTML = `<div><h4>During the season</h4><p>The no-contact rule is in effect for every program until the national championship is completed.</p></div><ul class="can">${SEASON_RULES.yes.map(x => `<li class="yes">${esc(x)}</li>`).join('')}${SEASON_RULES.no.map(x => `<li class="no">${esc(x)}</li>`).join('')}</ul>`;
      $$('#tl-phases .tl-phase').forEach(b => b.setAttribute('aria-selected', 'false'));
      return;
    }
    let label = `Day ${d} — ${WD[d % 7]}`;
    if (d >= 2 && d <= 8) label += ` (staff window day ${d - 1} of 7)`;
    if (d >= 9) label += ` (portal day ${d - 8} of 30)`;
    $('#day-out').textContent = label;
    phase = d === 0 ? 0 : d === 1 ? 1 : d === 2 ? 2 : d <= 8 ? 3 : 4;
    renderPhases();
  }
  $('#tl-phases').addEventListener('click', e => {
    const b = e.target.closest('[data-ph]');
    if (!b) return;
    phase = +b.dataset.ph;
    $('#day').value = PHASES[phase].days[phase === 3 ? 1 : 0];
    renderDay();
  });
  $('#day').addEventListener('input', renderDay);
  renderPhases();
  renderDay();

  $('#bar-plan').innerHTML = Array.from({ length: 30 }, () => '<i></i>').join('');
  $('#bar-now').innerHTML = Array.from({ length: 30 }, (_, i) => `<i class="${i < 15 ? 'on' : ''}"></i>`).join('');

  /* ---------------- legislative status ---------------- */
  const S = C.status;
  $('#status-card').innerHTML = `
    <div class="status-main">
      <span class="label">Legislative status &middot; as of ${esc(S.asOf)}</span>
      <h3>${esc(S.bill)}</h3>
      <div class="num">${esc(S.number)}</div>
      <div class="status-stage">${esc(S.stage)}</div>
      <p>${esc(S.note)}</p>
      <ul>${S.links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} &#8599;</a></li>`).join('')}</ul>
    </div>
    <div>
      <ol class="status-steps">${S.steps.map(st => `<li class="${st.done ? 'done' : ''} ${st.bad ? 'bad' : ''}"><span class="dot" aria-hidden="true"></span><span>${esc(st.label)}${st.done ? '' : ' <span class="fine">(not yet)</span>'}</span><span class="when">${esc(st.date)}</span></li>`).join('')}</ol>
      <p class="status-asof fine">Sources: ${cite(S.src)} &middot; Status changes quickly; check Congress.gov for the latest action.</p>
    </div>`;

  /* ---------------- comparison table ---------------- */
  const tbody = $('#ctable tbody');
  tbody.innerHTML = C.comparison.map(r => `
    <tr data-kind="${r.kind}" data-open="${r.planStatus !== 'confirmed'}">
      <td class="issue">${esc(r.issue)}</td>
      <td class="act"><span class="cell-h">Protect College Sports Act</span>${esc(r.act)}${cite(r.src)}</td>
      <td class="plan"><span class="cell-h">Reform Plan</span>${badge(r.planStatus)}<br>${esc(r.plan)}</td>
      <td class="diff"><span class="cell-h">Key difference</span>${esc(r.diff)}</td>
    </tr>`).join('');
  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    $$('#filters .chip').forEach(c => c.setAttribute('aria-pressed', String(c === b)));
    const f = b.dataset.f;
    $$('#ctable tbody tr').forEach(tr => {
      tr.hidden = !(f === 'all' || (f === 'open' ? tr.dataset.open === 'true' : tr.dataset.kind === f));
    });
  });

  /* ---------------- FAQ ---------------- */
  $('#faq-list').innerHTML = C.faq.map((f, i) => `<details id="faq-${i}"><summary>${esc(f.q)}</summary><div class="ans"><p>${esc(f.a)}</p></div></details>`).join('') + '<p class="faq-empty" hidden>No questions match that search.</p>';
  $('#faq-q').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    let shown = 0;
    $$('#faq-list details').forEach((d, i) => {
      const hit = !q || (C.faq[i].q + ' ' + C.faq[i].a).toLowerCase().includes(q);
      d.hidden = !hit; if (hit) shown++;
      if (q && hit) d.open = true;
    });
    $('.faq-empty').hidden = shown > 0;
  });

  /* ---------------- nav: menu, active section, progress ---------------- */
  const menuBtn = $('.menu-btn'), links = $('#nav-links');
  menuBtn.addEventListener('click', () => {
    const open = menuBtn.getAttribute('aria-expanded') !== 'true';
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    links.classList.toggle('open', open);
  });
  links.addEventListener('click', e => {
    if (e.target.closest('a')) { menuBtn.setAttribute('aria-expanded', 'false'); links.classList.remove('open'); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && links.classList.contains('open')) { menuBtn.click(); menuBtn.focus(); }
  });

  const MARKERS = [['home', 'home'], ['problem', 'problem'], ['plan', 'plan'], ['playoff', 'playoff'], ['plan', 'season'],
    ['calendar', 'calendar'], ['player-rules', 'player-rules'], ['plan', 'conferences'], ['act', 'act'], ['faq', 'faq'], ['', 'sources'], ['', 'sign']];
  const railIds = $$('#rail a').map(a => a.getAttribute('href').slice(1));
  const bar = $('.progress');
  const topOf = id => { const el = document.getElementById(id); return el ? el.getBoundingClientRect().top + window.scrollY : Infinity; };
  function onScroll() {
    const y = window.scrollY + 120;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0) + '%';
    let cur = 'home';
    MARKERS.forEach(([nav, id]) => { if (topOf(id) <= y) cur = nav; });
    $$('#nav-links a').forEach(a => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + cur)));
    let ri = -1;
    railIds.forEach((id, i) => { if (topOf(id) <= y) ri = i; });
    if (topOf('act') <= y) ri = railIds.length - 1;
    $$('#rail a').forEach((a, i) => a.classList.toggle('active', i === ri));
    $('#rail-count').textContent = ri < 0 ? 'Start reading' : `Section ${ri + 1} of ${railIds.length}`;
    $('#rail-bar').style.width = ((ri + 1) / railIds.length * 100) + '%';
  }
  let ticking = false;
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------------- reveal on scroll ---------------- */
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(el => io.observe(el));
  } else {
    $$('.reveal').forEach(el => el.classList.add('in'));
  }
})();
