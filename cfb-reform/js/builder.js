/* Build-your-own 16-team playoff, following the reform plan's rules:
   4 Power Four champions + 1 Group of Six champion (automatic bids) + 11 at-large,
   seeded strictly by the user's ranking, first round at the higher seed. */
(function () {
  const TEAMS = window.CFB_TEAMS || [];
  const BY_ID = Object.fromEntries(TEAMS.map(t => [t.id, t]));
  const P4 = ['ACC', 'Big Ten', 'Big 12', 'SEC'];
  const G6 = ['American', 'Conference USA', 'MAC', 'Mountain West', 'Pac-12', 'Sun Belt'];
  const CONF_ORDER = [...P4, ...G6, 'FBS Independents'];
  const SHORT = { 'Conference USA': 'C-USA', 'Mountain West': 'MW', 'FBS Independents': 'Ind.', 'American': 'AAC' };
  const AL_MAX = 11, SIZE = 16;
  const KEY = 'cfb-reform-playoff-v1';
  const R1 = [[1, 16], [8, 9], [5, 12], [4, 13], [6, 11], [3, 14], [7, 10], [2, 15]];
  const ROUNDS = [{ n: 'First round', site: 'Higher seed hosts', games: 8 }, { n: 'Quarterfinals', site: 'Bowl site', games: 4 },
    { n: 'Semifinals', site: 'Bowl site', games: 2 }, { n: 'National championship', site: 'Site pending', games: 1 }];

  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const logo = (id, px) => `https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/${id}.png&h=${px || 80}&w=${px || 80}`;
  const initials = n => n.replace(/[()]/g, '').split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase();
  const logoImg = (t, cls) => `<span class="lg ${cls || ''}" data-i="${esc(initials(t.n))}"><img src="${logo(t.id)}" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>`;

  /* ---------------- state ---------------- */
  // field: [{ id, type: 'p4' | 'g6' | 'al' }] in ranking order (index 0 = No. 1 seed)
  // winners: array of 15 team ids (8 first round, 4 QF, 2 SF, 1 final) or ''
  let field = [], winners = new Array(15).fill(''), fromLink = false;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ field, winners })); } catch (e) { /* storage off */ }
  }
  function load() {
    const fromHash = parseHash();
    if (fromHash) { fromLink = fromHash.winners.some(Boolean); history.replaceState(null, '', location.pathname); return fromHash; }
    try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Array.isArray(s.field)) return s; } catch (e) { /* ignore */ }
    return null;
  }
  function parseHash() {
    const m = /[#&]p=([^&]*)/.exec(location.hash);
    if (!m) return null;
    const f = m[1].split('.').map(x => /^(\d+)([pga])$/.exec(x)).filter(Boolean)
      .map(x => ({ id: x[1], type: { p: 'p4', g: 'g6', a: 'al' }[x[2]] })).filter(x => BY_ID[x.id]).slice(0, SIZE);
    const w = (/[#&]w=([^&]*)/.exec(location.hash) || [])[1];
    return { field: f, winners: w ? w.split('.').slice(0, 15).map(x => (BY_ID[x] ? x : '')) : [] };
  }
  function shareUrl() {
    const p = field.map(f => f.id + f.type[0]).join('.');
    const w = winners.some(Boolean) ? '&w=' + winners.join('.') : '';
    return location.origin + location.pathname + '#p=' + p + w;
  }
  function sanitize() {
    // one champion per Power Four conference, one Group of Six auto bid, at most 11 at-large
    const seen = new Set(), champs = {};
    let g6 = false, al = 0;
    field = field.filter(f => {
      const t = BY_ID[f.id];
      if (!t || seen.has(f.id)) return false;
      if (f.type === 'p4') { if (!P4.includes(t.c) || champs[t.c]) return false; champs[t.c] = 1; }
      else if (f.type === 'g6') { if (!G6.includes(t.c) || g6) return false; g6 = true; }
      else { f.type = 'al'; if (al >= AL_MAX) return false; al++; }
      seen.add(f.id); return true;
    }).slice(0, SIZE);
    while (winners.length < 15) winners.push('');
    fixWinners();
  }

  /* ---------------- helpers ---------------- */
  const inField = id => field.find(f => f.id === id);
  const champOf = conf => field.find(f => f.type === 'p4' && BY_ID[f.id].c === conf);
  const g6Bid = () => field.find(f => f.type === 'g6');
  const alCount = () => field.filter(f => f.type === 'al').length;
  const seedOf = id => field.findIndex(f => f.id === id) + 1;
  const TAG = { p4: 'P4 champ', g6: 'G6 champ', al: 'At-large' };
  function toast(msg) {
    const t = $('#pb-toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ---------------- bracket logic ---------------- */
  function participants(g) {
    // g = game index 0..14. Returns [idA, idB] (may be '')
    if (g < 8) {
      return R1[g].map(s => (field[s - 1] ? field[s - 1].id : ''));
    }
    const base = g < 12 ? (g - 8) * 2 : g < 14 ? 8 + (g - 12) * 2 : 12;
    return [winners[base], winners[base + 1]];
  }
  function fixWinners() {
    for (let g = 0; g < 15; g++) {
      const [a, b] = participants(g);
      if (winners[g] && winners[g] !== a && winners[g] !== b) winners[g] = '';
      if (winners[g] && (!a || !b)) winners[g] = '';
    }
  }

  /* ---------------- actions ---------------- */
  function add(id, type) {
    const t = BY_ID[id];
    if (inField(id)) return;
    if (field.length >= SIZE && type === 'al') { toast('All 16 spots are full.'); return; }
    if (type === 'p4') {
      const old = champOf(t.c);
      if (old) {
        if (alCount() < AL_MAX) { old.type = 'al'; toast(`${BY_ID[old.id].n} moved to an at-large spot.`); }
        else { field = field.filter(f => f !== old); toast(`${BY_ID[old.id].n} was removed (no at-large spots left).`); }
      }
    } else if (type === 'g6') {
      const old = g6Bid();
      if (old) {
        if (alCount() < AL_MAX) { old.type = 'al'; toast(`${BY_ID[old.id].n} moved to an at-large spot.`); }
        else { field = field.filter(f => f !== old); toast(`${BY_ID[old.id].n} was removed (no at-large spots left).`); }
      }
    } else if (alCount() >= AL_MAX) { toast('All 11 at-large spots are taken.'); return; }
    field.push({ id, type });
    commit();
    toast(`${t.n} added as the No. ${field.length} seed. Move it to where you rank it.`);
  }
  function remove(id) {
    field = field.filter(f => f.id !== id);
    commit();
  }
  function move(id, to) {
    const i = field.findIndex(f => f.id === id);
    if (i < 0) return;
    to = Math.max(0, Math.min(field.length - 1, to));
    const [f] = field.splice(i, 1);
    field.splice(to, 0, f);
    commit();
    const btn = document.querySelector(`#pb-field [data-row="${id}"] .pb-sel`);
    if (btn) btn.focus();
  }
  function convert(id, type) {
    const f = inField(id);
    if (!f || f.type === type) return;
    if (type === 'al' && alCount() >= AL_MAX) { toast('All 11 at-large spots are taken.'); return; }
    if (type === 'p4') { const o = champOf(BY_ID[id].c); if (o) { if (alCount() < AL_MAX || f.type === 'al') o.type = 'al'; else { toast('Free an at-large spot first.'); return; } } }
    if (type === 'g6') { const o = g6Bid(); if (o) { if (alCount() < AL_MAX || f.type === 'al') o.type = 'al'; else { toast('Free an at-large spot first.'); return; } } }
    f.type = type;
    commit();
  }
  function commit() { sanitize(); save(); render(); }

  /* ---------------- dialog ---------------- */
  const dlg = $('#pb-dialog');
  function openTeam(id) {
    const t = BY_ID[id];
    const f = inField(id);
    $('#dlg-team').innerHTML = `${logoImg(t, 'xl')}<div><b>${esc(t.n)}</b><span>${esc(t.c)}</span></div>`;
    const opts = [];
    const full = field.length >= SIZE;
    if (f) {
      $('#dlg-title').textContent = `In your playoff as the No. ${seedOf(id)} seed (${TAG[f.type]})`;
      if (P4.includes(t.c) && f.type !== 'p4') opts.push(['p4c', `Make ${t.n} the ${t.c} champion`, champOf(t.c) ? `${BY_ID[champOf(t.c).id].n} becomes an at-large team` : 'Automatic bid']);
      if (G6.includes(t.c) && f.type !== 'g6') opts.push(['g6c', `Give ${t.n} the Group of Six automatic bid`, g6Bid() ? `${BY_ID[g6Bid().id].n} becomes an at-large team` : 'Best Group of Six champion']);
      if (f.type !== 'al') opts.push(['alc', 'Make it an at-large team instead', alCount() >= AL_MAX ? 'All 11 at-large spots are taken' : `${AL_MAX - alCount()} at-large left`, alCount() >= AL_MAX]);
      opts.push(['rm', `Remove ${t.n}`, 'Frees its spot', false, 'danger']);
    } else {
      $('#dlg-title').textContent = 'Add to your playoff';
      if (P4.includes(t.c)) {
        const c = champOf(t.c);
        opts.push(['p4', `${t.c} champion`, c ? `Replaces ${BY_ID[c.id].n}${alCount() < AL_MAX ? ', who moves to at-large' : ''}` : 'Automatic bid']);
      }
      if (G6.includes(t.c)) {
        const g = g6Bid();
        opts.push(['g6', 'Group of Six automatic bid', g ? `Replaces ${BY_ID[g.id].n}${alCount() < AL_MAX ? ', who moves to at-large' : ''}` : 'Best Group of Six champion', full && !g]);
      }
      if (t.c === 'FBS Independents') opts.push(['', 'Independents can only get in at-large', 'No conference, so no automatic bid', true, 'note']);
      opts.push(['al', 'At-large team', alCount() >= AL_MAX ? 'All 11 at-large spots are taken' : `${AL_MAX - alCount()} of 11 at-large spots left`, alCount() >= AL_MAX || full]);
    }
    $('#dlg-opts').innerHTML = opts.map(([v, label, sub, dis, cls]) =>
      `<button type="button" class="dlg-opt ${cls || ''}" data-act="${v}" ${dis ? 'disabled' : ''}><b>${esc(label)}</b><span>${esc(sub)}</span></button>`).join('');
    dlg.dataset.team = id;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    const first = dlg.querySelector('.dlg-opt:not([disabled])');
    if (first) first.focus();
  }
  $('#dlg-opts').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled || !b.dataset.act) return;
    const id = dlg.dataset.team, a = b.dataset.act;
    dlg.close();
    if (a === 'p4' || a === 'g6' || a === 'al') add(id, a);
    else if (a === 'p4c') convert(id, 'p4');
    else if (a === 'g6c') convert(id, 'g6');
    else if (a === 'alc') convert(id, 'al');
    else if (a === 'rm') remove(id);
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  /* ---------------- render: meter + champion slots ---------------- */
  function renderMeter() {
    const p4 = field.filter(f => f.type === 'p4').length, g6 = g6Bid() ? 1 : 0, al = alCount();
    const pct = Math.round(field.length / SIZE * 100);
    $('#pb-meter').innerHTML = `
      <div class="pbm-bar"><i style="width:${pct}%"></i></div>
      <div class="pbm-row">
        <span class="${p4 === 4 ? 'ok' : ''}"><b>${p4}/4</b> Power Four champions</span>
        <span class="${g6 ? 'ok' : ''}"><b>${g6}/1</b> Group of Six champion</span>
        <span class="${al === AL_MAX ? 'ok' : ''}"><b>${al}/11</b> At-large</span>
        <span class="tot"><b>${field.length}/16</b> teams</span>
      </div>`;
  }
  function renderChamps() {
    const slot = (label, f, conf, kind) => {
      const t = f && BY_ID[f.id];
      return `<button type="button" class="pb-slot ${t ? 'filled' : ''} ${kind}" data-slot="${esc(conf)}">
        <span class="slot-l">${esc(label)}</span>
        ${t ? `${logoImg(t)}<b>${esc(t.n)}</b><small>No. ${seedOf(t.id)} seed</small>` : `<span class="slot-empty">+</span><b>Pick a team</b><small>${kind === 'g6' ? 'From a Group of Six conference' : 'From the ' + esc(conf)}</small>`}
      </button>`;
    };
    $('#pb-champs').innerHTML = `<h2>Automatic bids</h2><div class="pb-slots">
      ${P4.map(c => slot(c + ' champion', champOf(c), c, 'p4')).join('')}
      ${slot('Group of Six champion', g6Bid(), 'G6', 'g6')}
    </div>`;
  }
  $('#pb-champs').addEventListener('click', e => {
    const s = e.target.closest('[data-slot]');
    if (!s) return;
    const conf = s.dataset.slot;
    const f = conf === 'G6' ? g6Bid() : champOf(conf);
    if (f) { openTeam(f.id); return; }
    jumpTo(conf === 'G6' ? G6[0] : conf);
    toast(conf === 'G6' ? 'Pick a team from any Group of Six conference.' : `Pick a ${conf} team.`);
  });

  /* ---------------- render: field ---------------- */
  function renderField() {
    const rows = [];
    for (let i = 0; i < SIZE; i++) {
      const f = field[i];
      if (!f) {
        rows.push(`<li class="pb-row empty"><span class="sd">${i + 1}</span><span class="emp">Open spot &mdash; add a team from the bank</span></li>`);
        continue;
      }
      const t = BY_ID[f.id];
      const opts = field.map((_, j) => `<option value="${j}" ${j === i ? 'selected' : ''}>No. ${j + 1}</option>`).join('');
      rows.push(`<li class="pb-row ${f.type}" data-row="${f.id}">
        <span class="sd">${i + 1}</span>
        ${logoImg(t)}
        <button type="button" class="nm" data-team="${f.id}"><b>${esc(t.n)}</b><small>${esc(t.c)}</small></button>
        <span class="tg">${TAG[f.type]}</span>
        <span class="ctl">
          <button type="button" class="ic" data-up="${f.id}" aria-label="Move ${esc(t.n)} up" ${i === 0 ? 'disabled' : ''}>&#9650;</button>
          <button type="button" class="ic" data-down="${f.id}" aria-label="Move ${esc(t.n)} down" ${i === field.length - 1 ? 'disabled' : ''}>&#9660;</button>
          <label class="visually-hidden" for="sel-${f.id}">Seed for ${esc(t.n)}</label>
          <select class="pb-sel" id="sel-${f.id}" data-seed="${f.id}">${opts}</select>
          <button type="button" class="ic x" data-rm="${f.id}" aria-label="Remove ${esc(t.n)}">&times;</button>
        </span>
      </li>`);
    }
    $('#pb-field').innerHTML = rows.join('');
    const n = SIZE - field.length;
    $('#pb-note').textContent = n ? `${n} spot${n === 1 ? '' : 's'} left to fill.` : 'Field is set. Your ranking is the seeding — head to the bracket.';
  }
  $('#pb-field').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.up) move(b.dataset.up, seedOf(b.dataset.up) - 2);
    else if (b.dataset.down) move(b.dataset.down, seedOf(b.dataset.down));
    else if (b.dataset.rm) remove(b.dataset.rm);
    else if (b.dataset.team) openTeam(b.dataset.team);
  });
  $('#pb-field').addEventListener('change', e => {
    if (e.target.dataset.seed) move(e.target.dataset.seed, +e.target.value);
  });

  /* ---------------- render: bank ---------------- */
  let q = '';
  function renderBank() {
    const groups = CONF_ORDER.map(conf => {
      const list = TEAMS.filter(t => t.c === conf && (!q || t.n.toLowerCase().includes(q) || t.full.toLowerCase().includes(q)));
      if (!list.length) return '';
      const kind = P4.includes(conf) ? 'Power Four' : G6.includes(conf) ? 'Group of Six' : 'Independent';
      const ch = P4.includes(conf) ? champOf(conf) : null;
      return `<section class="pb-conf" id="conf-${conf.replace(/\W+/g, '-')}">
        <h3><span>${esc(conf)}</span><small>${kind}${ch ? ' · champion: ' + esc(BY_ID[ch.id].n) : ''}</small></h3>
        <div class="pb-teams">${list.map(t => {
          const f = inField(t.id);
          return `<button type="button" class="pb-team ${f ? 'on ' + f.type : ''}" data-team="${t.id}" aria-label="${esc(t.n)}${f ? ', in your playoff as ' + TAG[f.type] + ', seed ' + seedOf(t.id) : ''}">
            ${logoImg(t)}<span class="tn">${esc(t.n)}</span>${f ? `<span class="badge-s">${seedOf(t.id)}</span>` : ''}
          </button>`;
        }).join('')}</div>
      </section>`;
    }).join('');
    $('#pb-bank').innerHTML = groups || '<p class="fine" style="padding:16px">No FBS team matches that search.</p>';
  }
  $('#pb-bank').addEventListener('click', e => {
    const b = e.target.closest('[data-team]');
    if (b) openTeam(b.dataset.team);
  });
  $('#bank-q').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); renderBank(); });
  $('#pb-confnav').innerHTML = CONF_ORDER.map(c => `<button type="button" data-jump="${esc(c)}">${esc(SHORT[c] || c)}</button>`).join('');
  $('#pb-confnav').addEventListener('click', e => { const b = e.target.closest('[data-jump]'); if (b) jumpTo(b.dataset.jump); });
  function jumpTo(conf) {
    if (q) { q = ''; $('#bank-q').value = ''; renderBank(); }
    const el = document.getElementById('conf-' + conf.replace(/\W+/g, '-'));
    const list = $('#pb-bank');
    if (!el) return;
    if (getComputedStyle(list).overflowY === 'auto' && list.scrollHeight > list.clientHeight) {
      list.scrollTo({ top: el.offsetTop - list.offsetTop, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 140, behavior: 'smooth' });
    }
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200);
  }

  /* ---------------- render: bracket ---------------- */
  function teamCell(id, g, seed) {
    if (!id) return `<div class="bt-team tbd"><span class="sd"></span><span class="nm">${g < 8 ? 'Open spot' : 'TBD'}</span></div>`;
    const t = BY_ID[id];
    const [a, b] = participants(g);
    const won = winners[g] === id, lost = winners[g] && winners[g] !== id;
    const ready = a && b;
    return `<button type="button" class="bt-team ${won ? 'won' : ''} ${lost ? 'lost' : ''}" data-g="${g}" data-w="${id}" ${ready ? '' : 'disabled'} aria-pressed="${won}" aria-label="${esc(t.n)}, seed ${seed}${won ? ', winner' : ''}">
      <span class="sd">${seed}</span>${logoImg(t, 'sm')}<span class="nm">${esc(t.n)}</span>${won ? '<span class="chk">&#10003;</span>' : ''}
    </button>`;
  }
  function renderBracket() {
    let g = 0;
    const cols = ROUNDS.map((r, ri) => {
      const games = [];
      for (let k = 0; k < r.games; k++, g++) {
        const [a, b] = participants(g);
        const sa = a ? seedOf(a) : '', sb = b ? seedOf(b) : '';
        const home = ri === 0 && a ? `<div class="bt-site">Home: ${esc(BY_ID[a].n)} (No. ${sa})</div>` : ri > 0 ? `<div class="bt-site">${r.site}</div>` : '';
        games.push(`<div class="bt-game">${teamCell(a, g, sa)}${teamCell(b, g, sb)}${home}</div>`);
      }
      return `<div class="bt-round"><h3>${r.n}</h3><div class="bt-games">${games.join('')}</div></div>`;
    });
    const champ = winners[14] && BY_ID[winners[14]];
    cols.push(`<div class="bt-round bt-champ"><h3>Champion</h3><div class="bt-games"><div class="bt-crown ${champ ? 'on' : ''}">
      ${champ ? `${logoImg(champ, 'xl')}<b>${esc(champ.n)}</b><span>No. ${seedOf(champ.id)} seed &middot; ${esc(champ.c)}</span>` : '<span class="cup" aria-hidden="true">&#127942;</span><span>Pick the winners to crown a champion</span>'}
    </div></div></div>`);
    $('#pb-bracket').innerHTML = (field.length < SIZE ? `<p class="pb-warn">Your field has ${field.length} of 16 teams. Fill the open spots to play every game.</p>` : '') + `<div class="bt-grid">${cols.join('')}</div>`;
  }
  $('#pb-bracket').addEventListener('click', e => {
    const b = e.target.closest('[data-g]');
    if (!b || b.disabled) return;
    const g = +b.dataset.g;
    winners[g] = winners[g] === b.dataset.w ? '' : b.dataset.w;
    fixWinners(); save(); renderBracket();
    const nb = document.querySelector(`#pb-bracket [data-g="${g}"][data-w="${b.dataset.w}"]`);
    if (nb) nb.focus();
    if (g === 14 && winners[14]) toast(`${BY_ID[winners[14]].n} wins the national championship.`);
  });

  /* ---------------- tabs + buttons ---------------- */
  function showTab(name) {
    const isB = name === 'bracket';
    $('#tab-field').setAttribute('aria-selected', String(!isB));
    $('#tab-bracket').setAttribute('aria-selected', String(isB));
    $('#view-field').hidden = isB;
    $('#view-bracket').hidden = !isB;
    document.body.classList.toggle('pb-bracket-mode', isB);
    if (isB) renderBracket();
    window.scrollTo({ top: $('.pb-tabs').getBoundingClientRect().top + scrollY - 90, behavior: 'smooth' });
  }
  $('#tab-field').addEventListener('click', () => showTab('field'));
  $('#tab-bracket').addEventListener('click', () => showTab('bracket'));
  $('#go-bracket').addEventListener('click', () => showTab('bracket'));
  $('#back-field').addEventListener('click', () => showTab('field'));
  async function share() {
    const url = shareUrl();
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'My 16-team college football playoff', url });
      else { await navigator.clipboard.writeText(url); toast('Share link copied.'); }
    } catch (e) { /* closed */ }
  }
  $('#share').addEventListener('click', share);
  $('#share2').addEventListener('click', share);
  $('#clear').addEventListener('click', () => {
    if (!field.length || confirm('Clear your whole playoff and start over?')) { field = []; winners = new Array(15).fill(''); commit(); }
  });
  $('#clear-picks').addEventListener('click', () => { winners = new Array(15).fill(''); save(); renderBracket(); });

  /* ---------------- nav menu (same as the main page) ---------------- */
  const menuBtn = $('.menu-btn'), links = $('#nav-links');
  menuBtn.addEventListener('click', () => {
    const open = menuBtn.getAttribute('aria-expanded') !== 'true';
    menuBtn.setAttribute('aria-expanded', String(open));
    links.classList.toggle('open', open);
  });

  function render() { renderMeter(); renderChamps(); renderField(); renderBank(); if (!$('#view-bracket').hidden) renderBracket(); }

  const st = load();
  if (st) { field = st.field || []; winners = (st.winners || []).slice(0, 15); }
  sanitize();
  render();
  if (fromLink && field.length === SIZE) showTab('bracket');
})();
