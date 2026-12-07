// NFL Coaching Staff Builder — pick a team, hire from every NFL staff, every FBS staff and a bank of former coaches.
(() => {
  'use strict';

  const TEAMS = [
    ['ARI', 'Arizona', 'Cardinals', '#97233F'], ['ATL', 'Atlanta', 'Falcons', '#A71930'],
    ['BAL', 'Baltimore', 'Ravens', '#241773'], ['BUF', 'Buffalo', 'Bills', '#00338D'],
    ['CAR', 'Carolina', 'Panthers', '#0085CA'], ['CHI', 'Chicago', 'Bears', '#0B162A'],
    ['CIN', 'Cincinnati', 'Bengals', '#FB4F14'], ['CLE', 'Cleveland', 'Browns', '#311D00'],
    ['DAL', 'Dallas', 'Cowboys', '#003594'], ['DEN', 'Denver', 'Broncos', '#FB4F14'],
    ['DET', 'Detroit', 'Lions', '#0076B6'], ['GB', 'Green Bay', 'Packers', '#203731'],
    ['HOU', 'Houston', 'Texans', '#03202F'], ['IND', 'Indianapolis', 'Colts', '#002C5F'],
    ['JAX', 'Jacksonville', 'Jaguars', '#006778'], ['KC', 'Kansas City', 'Chiefs', '#E31837'],
    ['LV', 'Las Vegas', 'Raiders', '#000000'], ['LAC', 'Los Angeles', 'Chargers', '#0080C6'],
    ['LA', 'Los Angeles', 'Rams', '#003594'], ['MIA', 'Miami', 'Dolphins', '#008E97'],
    ['MIN', 'Minnesota', 'Vikings', '#4F2683'], ['NE', 'New England', 'Patriots', '#002244'],
    ['NO', 'New Orleans', 'Saints', '#A08A58'], ['NYG', 'New York', 'Giants', '#0B2265'],
    ['NYJ', 'New York', 'Jets', '#125740'], ['PHI', 'Philadelphia', 'Eagles', '#004C54'],
    ['PIT', 'Pittsburgh', 'Steelers', '#101820'], ['SF', 'San Francisco', '49ers', '#AA0000'],
    ['SEA', 'Seattle', 'Seahawks', '#002244'], ['TB', 'Tampa Bay', 'Buccaneers', '#D50A0A'],
    ['TEN', 'Tennessee', 'Titans', '#0C2340'], ['WAS', 'Washington', 'Commanders', '#5A1414'],
  ];
  const T = {};
  TEAMS.forEach(([a, city, name, bg]) => { T[a] = { a, city, name, bg, full: `${city} ${name}` }; });
  const ESPN = { LA: 'lar', WAS: 'wsh' };
  const logo = a => `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/${ESPN[a] || a.toLowerCase()}.png&h=96&w=96`;
  const TOP = ['HC', 'OC', 'DC', 'STC'];
  const SLOTS = 21;                       // position + assistant coaches (25 total with HC and the three coordinators)
  const GROUPS = [['off', 'Offense'], ['def', 'Defense'], ['st', 'Special teams'], ['staff', 'Support staff']];

  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };

  let D = null, ROLE = {}, ROLE_ORDER = {};
  const COACH = {};                       // id -> coach
  const view = { team: '', src: 'nfl', nflTeam: '', conf: 'All', cfbTeam: '', q: '', pane: 'staff' };
  let staff = blank();
  let pending = null;                     // coach waiting in the hire modal
  const armed = {};                       // two-tap confirms

  function blank() { return { HC: null, OC: null, DC: null, STC: null, slots: [] }; }

  // ---------- Data ----------
  function prep(d) {
    D = d;
    d.roles.forEach((r, i) => { ROLE[r.k] = r; ROLE_ORDER[r.k] = i; });
    Object.entries(d.nfl).forEach(([a, rows]) => rows.forEach(([n, t, r]) => add({ id: `n:${a}:${n}`, n, t, r, src: 'nfl', team: a })));
    d.cfb.forEach(tm => tm.s.forEach(([n, t, r]) => add({ id: `c:${tm.t}:${n}`, n, t, r, src: 'cfb', team: tm.t, conf: tm.c })));
    d.former.forEach(([n, t, r]) => add({ id: `f:${n}`, n, t, r, src: 'former', team: 'Former' }));
  }
  function add(c) { c.key = (c.n + ' ' + c.t + ' ' + (c.team || '')).toLowerCase(); COACH[c.id] = c; }
  const school = t => t.replace(/ (Crimson Tide|Razorbacks|Tigers|Gators|Bulldogs|Wildcats|Rebels|Sooners|Gamecocks|Volunteers|Longhorns|Aggies|Commodores|Buckeyes|Wolverines|Ducks|Nittany Lions|Trojans|Fighting Illini|Hoosiers|Hawkeyes|Terrapins|Spartans|Golden Gophers|Cornhuskers|Boilermakers|Scarlet Knights|Bruins|Huskies|Badgers|Eagles|Golden Bears|Blue Devils|Seminoles|Yellow Jackets|Cardinals|Hurricanes|Tar Heels|Wolfpack|Panthers|Mustangs|Cardinal|Orange|Cavaliers|Hokies|Demon Deacons|Sun Devils|Bears|Cougars|Bearcats|Buffaloes|Cyclones|Jayhawks|Cowboys|Horned Frogs|Red Raiders|Knights|Utes|Mountaineers|Fighting Irish|Black Knights|49ers|Pirates|Owls|Midshipmen|Mean Green|Bulls|Green Wave|Golden Hurricane|Blazers|Roadrunners|Fightin' Blue Hens|Gamecocks|Flames|Blue Raiders|Hilltoppers|Bearkats|Zips|Falcons|Chippewas|Golden Flashes|RedHawks|Bobcats|Hornets|Rockets|Minutemen|Broncos|Rainbow Warriors|Wolf Pack|Lobos|Bison|Rebels|Miners|Beavers|Aztecs|Chanticleers|Dukes|Ragin' Cajuns|Warhawks|Thundering Herd|Monarchs|Jaguars|Golden Eagles|Red Wolves)$/, '');
  const fromLabel = c => c.src === 'nfl' ? T[c.team].full : c.src === 'cfb' ? school(c.team) : 'Former coach';

  // ---------- Staff state ----------
  const key = () => 'csb:staff:' + (view.team || 'none');
  function load() {
    const s = store.get(key());
    staff = s && s.slots ? s : blank();
    staff.slots = staff.slots.filter(x => x && COACH[x.id] || (x && x.c));
  }
  function save() { store.set(key(), staff); store.set('csb:team', view.team); }
  const onStaff = id => TOP.some(r => staff[r] && staff[r].id === id) || staff.slots.some(x => x.id === id);
  const filled = () => TOP.filter(r => staff[r]).length + staff.slots.length;
  const snap = c => ({ id: c.id, c: { n: c.n, t: c.t, src: c.src, team: c.team } });   // stored so a staff survives data updates
  const who = x => COACH[x.id] || Object.assign({ id: x.id }, x.c);

  function hire(c, role) {
    if (onStaff(c.id)) { toast(`${c.n} is already on your staff`); return false; }
    if (TOP.includes(role)) {
      const prev = staff[role];
      staff[role] = snap(c);
      toast(prev ? `${c.n} replaces ${who(prev).n} as ${ROLE[role].n}` : `${c.n} hired as ${ROLE[role].n}`);
    } else {
      if (staff.slots.length >= SLOTS) { toast(`All ${SLOTS} position and assistant spots are full. Release someone first.`); return false; }
      staff.slots.push(Object.assign(snap(c), { role }));
      toast(`${c.n} hired: ${ROLE[role].n}`);
    }
    save(); render();
    return true;
  }
  function release(where) {
    if (TOP.includes(where)) staff[where] = null;
    else staff.slots.splice(+where, 1);
    save(); render();
  }
  function setRole(idx, role) {
    const x = staff.slots[idx];
    if (TOP.includes(role)) {
      const prev = staff[role];
      staff.slots.splice(idx, 1);
      staff[role] = { id: x.id, c: x.c };
      if (prev) staff.slots.push(Object.assign({}, prev, { role: COACH[prev.id] && !TOP.includes(COACH[prev.id].r) ? COACH[prev.id].r : 'AHC' }));
    } else x.role = role;
    save(); render();
  }
  function demote(r, role) {
    const x = staff[r];
    if (!x) return;
    if (TOP.includes(role)) {
      const prev = staff[role];
      staff[role] = x; staff[r] = prev || null;
    } else {
      if (staff.slots.length >= SLOTS) { toast('Every position spot is full. Release someone first.'); render(); return; }
      staff[r] = null;
      staff.slots.push(Object.assign({}, x, { role }));
    }
    save(); render();
  }
  function loadCurrent() {
    const rows = (D.nfl[view.team] || []).map(([n]) => COACH[`n:${view.team}:${n}`]);
    staff = blank();
    rows.forEach(c => {
      if (TOP.includes(c.r) && !staff[c.r]) staff[c.r] = snap(c);
      else if (staff.slots.length < SLOTS) staff.slots.push(Object.assign(snap(c), { role: TOP.includes(c.r) ? 'AHC' : c.r }));
    });
    save(); render();
    toast(`Loaded the ${T[view.team].name}' current staff (first ${SLOTS} assistants)`);
  }

  // ---------- Render: staff ----------
  function roleSelect(cur, attrs, { top = true } = {}) {
    const opt = k => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(ROLE[k].n)}</option>`;
    let h = `<select ${attrs} aria-label="Role">`;
    if (top) h += `<optgroup label="Head coach & coordinators">${TOP.map(opt).join('')}</optgroup>`;
    GROUPS.forEach(([g, name]) => {
      const ks = D.roles.filter(r => r.g === g).map(r => r.k);
      if (g === 'staff') D.roles.filter(r => r.g === 'staff').forEach(() => {});
      h += `<optgroup label="${name}">${ks.map(opt).join('')}</optgroup>`;
    });
    return h + '</select>';
  }
  function rolePick(cur, attrs) {
    return `<label class="csb-rolepick"><span>${esc(ROLE[cur] ? ROLE[cur].n : cur)}</span>${roleSelect(cur, attrs)}</label>`;
  }
  function origin(c) {
    if (c.src === 'nfl') return `<img class="csb-mini" src="${logo(c.team)}" alt="" loading="lazy" onerror="this.remove()"><span>${esc(T[c.team].a)} · ${esc(c.t)}</span>`;
    if (c.src === 'cfb') return `<i class="csb-mono">${esc(school(c.team).split(' ').map(w => w[0]).join('').slice(0, 3))}</i><span>${esc(school(c.team))} · ${esc(c.t)}</span>`;
    return `<i class="csb-mono csb-mono-f">★</i><span>${esc(c.t)}</span>`;
  }
  function topCard(r, big) {
    const x = staff[r];
    const label = ROLE[r].n;
    if (!x) return `<div class="csb-slot csb-open${big ? ' csb-big' : ''}" data-drop="${r}" data-act="find" data-role="${r}">
        <span class="csb-role">${label}</span><span class="csb-open-txt">+ Hire a ${label.toLowerCase()}</span></div>`;
    const c = who(x);
    return `<div class="csb-slot${big ? ' csb-big' : ''}" data-drop="${r}">
        <div class="csb-slot-top">${rolePick(r, `data-move="${r}"`)}<button class="csb-x" data-release="${r}" aria-label="Release ${esc(c.n)}">×</button></div>
        <b class="csb-name">${esc(c.n)}</b>
        <span class="csb-from">${origin(c)}</span>
      </div>`;
  }
  function renderStaff() {
    const t = T[view.team];
    const n = filled();
    const order = staff.slots.map((x, i) => ({ x, i })).sort((a, b) => ROLE_ORDER[a.x.role] - ROLE_ORDER[b.x.role]);
    const by = g => order.filter(o => (ROLE[o.x.role] || {}).g === g);
    let h = `<div class="csb-panel-head csb-staff-head">
        <h2>${t ? esc(t.full) : 'Your'} coaching staff</h2>
        <span class="csb-count"><b>${n}</b>/25</span>
      </div>
      <div class="csb-staff-body">
        <div class="csb-sec-label">Head coach</div>
        ${topCard('HC', true)}
        <div class="csb-sec-label">Coordinators</div>
        <div class="csb-coords">${['OC', 'DC', 'STC'].map(r => topCard(r)).join('')}</div>
        <div class="csb-sec-label">Position & assistant coaches <span>${staff.slots.length}/${SLOTS}</span></div>`;
    GROUPS.forEach(([g, name]) => {
      const rows = by(g);
      if (!rows.length) return;
      h += `<div class="csb-grp"><div class="csb-grp-name">${name}</div><div class="csb-slots">${rows.map(({ x, i }) => {
        const c = who(x);
        return `<div class="csb-slot csb-small">
            <div class="csb-slot-top">${rolePick(x.role, `data-setrole="${i}"`)}<button class="csb-x" data-release="${i}" aria-label="Release ${esc(c.n)}">×</button></div>
            <b class="csb-name">${esc(c.n)}</b>
            <span class="csb-from">${origin(c)}</span>
          </div>`;
      }).join('')}</div></div>`;
    });
    const left = SLOTS - staff.slots.length;
    if (left > 0) h += `<div class="csb-slots csb-open-grid" data-drop="slot">${Array.from({ length: left }, (_, i) =>
      `<div class="csb-slot csb-open csb-small" data-act="find" data-role="">${i === 0 ? '<span class="csb-open-txt">+ Add a coach</span>' : '<span class="csb-open-dot"></span>'}</div>`).join('')}</div>`;
    h += '</div>';
    $('#csb-staff').innerHTML = h;
    $('#csb-count-m').textContent = `${n}/25`;
  }

  // ---------- Render: bank ----------
  function renderFilter() {
    const f = $('#csb-filter');
    if (view.src === 'nfl') {
      f.innerHTML = `<div class="csb-chips">${TEAMS.map(([a]) => `<button class="csb-chip${view.nflTeam === a ? ' on' : ''}" data-nfl="${a}" title="${esc(T[a].full)}" style="--tc:${T[a].bg}"><img src="${logo(a)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span>${a}</span></button>`).join('')}</div>`;
    } else if (view.src === 'cfb') {
      const confs = ['All', ...[...new Set(D.cfb.map(t => t.c))]];
      const teams = D.cfb.filter(t => view.conf === 'All' || t.c === view.conf);
      if (!teams.some(t => t.t === view.cfbTeam)) view.cfbTeam = teams[0].t;
      f.innerHTML = `<div class="csb-selects">
          <select id="csb-conf" aria-label="Conference">${confs.map(c => `<option${c === view.conf ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>
          <select id="csb-school" aria-label="School">${teams.map(t => `<option value="${esc(t.t)}"${t.t === view.cfbTeam ? ' selected' : ''}>${esc(school(t.t))}</option>`).join('')}</select>
        </div>`;
    } else f.innerHTML = '<p class="csb-note">Coaches not on an NFL or FBS sideline right now, from all-time greats to coaches let go this season.</p>';
  }
  function bankRows() {
    const q = view.q.trim().toLowerCase();
    let list;
    if (q) {
      const words = q.split(/\s+/);
      list = Object.values(COACH).filter(c => c.src === view.src && words.every(w => c.key.includes(w)));
      list.sort((a, b) => (TOP.includes(b.r) - TOP.includes(a.r)) || a.n.localeCompare(b.n));
      return { list: list.slice(0, 120), more: Math.max(0, list.length - 120), search: true };
    }
    if (view.src === 'nfl') list = D.nfl[view.nflTeam].map(([n]) => COACH[`n:${view.nflTeam}:${n}`]);
    else if (view.src === 'cfb') list = D.cfb.find(t => t.t === view.cfbTeam).s.map(([n]) => COACH[`c:${view.cfbTeam}:${n}`]);
    else list = D.former.map(([n]) => COACH[`f:${n}`]);
    return { list, more: 0, search: false };
  }
  function renderBank() {
    const { list, more, search } = bankRows();
    let head = '';
    if (!search && view.src === 'nfl') {
      const t = T[view.nflTeam];
      head = `<div class="csb-list-head" style="--tc:${t.bg}"><img src="${logo(t.a)}" alt=""><b>${esc(t.full)}</b><span>${list.length} coaches</span></div>`;
    } else if (!search && view.src === 'cfb') {
      const tm = D.cfb.find(t => t.t === view.cfbTeam);
      head = `<div class="csb-list-head csb-list-head-c"><i class="csb-mono">${esc(school(tm.t).split(' ').map(w => w[0]).join('').slice(0, 3))}</i><b>${esc(tm.t)}</b><span>${esc(tm.c)}</span></div>${tm.vac ? '<p class="csb-vacant">Head coach job is open right now.</p>' : ''}`;
    } else if (search) head = `<div class="csb-list-head csb-list-head-s"><b>${list.length + more} match${list.length + more === 1 ? '' : 'es'}</b><span>${view.src === 'nfl' ? 'all 32 NFL staffs' : view.src === 'cfb' ? 'all FBS staffs' : 'former coaches'}</span></div>`;
    const rows = list.map(c => {
      const on = onStaff(c.id);
      const tag = TOP.includes(c.r) ? `<em class="csb-tag">${c.r === 'STC' ? 'ST' : c.r}</em>` : '';
      return `<div class="csb-row${on ? ' is-on' : ''}" draggable="${on ? 'false' : 'true'}" data-coach="${esc(c.id)}">
          ${search ? `<span class="csb-row-org">${c.src === 'nfl' ? `<img src="${logo(c.team)}" alt="">` : c.src === 'cfb' ? `<i class="csb-mono">${esc(school(c.team).split(' ').map(w => w[0]).join('').slice(0, 3))}</i>` : '<i class="csb-mono csb-mono-f">★</i>'}</span>` : ''}
          <span class="csb-row-main"><b>${esc(c.n)}</b>${tag}<small>${esc(c.t)}${search && c.src !== 'former' ? ' · ' + esc(c.src === 'nfl' ? c.team : school(c.team)) : ''}</small></span>
          ${on ? '<span class="csb-on">✓ On staff</span>' : `<button class="csb-hire" data-hire="${esc(c.id)}">Hire</button>`}
        </div>`;
    }).join('');
    $('#csb-list').innerHTML = head + (rows || '<p class="csb-note">No coaches match that search.</p>') + (more ? `<p class="csb-note">${more} more. Narrow the search to see them.</p>` : '');
  }

  function renderTeam() {
    const t = T[view.team];
    document.documentElement.style.setProperty('--team', t ? t.bg : '#1d1e1f');
    $('#csb-team-logo').innerHTML = t ? `<img src="${logo(t.a)}" alt="${esc(t.full)}">` : '<span>NFL</span>';
    $('#csb-teambar').classList.toggle('has-team', !!t);
    document.querySelector('[data-act="load-current"]').disabled = !t;
  }
  function render() { renderTeam(); renderStaff(); renderBank(); }

  // ---------- Hire modal ----------
  function openHire(c, role) {
    pending = c;
    const def = role || c.r || 'OA';
    $('#csb-m-who').innerHTML = `<b id="csb-m-name">${esc(c.n)}</b><span class="csb-from">${origin(c)}</span>`;
    $('#csb-m-role').outerHTML = roleSelect(def, 'id="csb-m-role"');
    updNote();
    $('#csb-modal').hidden = false;
    $('#csb-m-role').focus();
  }
  function updNote() {
    const r = $('#csb-m-role').value;
    let n = '';
    if (TOP.includes(r) && staff[r]) n = `Replaces ${who(staff[r]).n} as ${ROLE[r].n}.`;
    else if (!TOP.includes(r) && staff.slots.length >= SLOTS) n = `All ${SLOTS} position spots are full. Release someone first, or hire him as head coach or a coordinator.`;
    else if (!TOP.includes(r)) n = `${SLOTS - staff.slots.length} position and assistant spots left.`;
    $('#csb-m-note').textContent = n;
  }
  const closeHire = () => { $('#csb-modal').hidden = true; pending = null; };

  let toastT;
  function toast(msg) {
    const el = $('#csb-toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600);
  }
  function arm(btn, name, label, fn) {
    if (armed[name]) { clearTimeout(armed[name].t); btn.textContent = armed[name].txt; delete armed[name]; fn(); return; }
    armed[name] = { txt: btn.textContent, t: setTimeout(() => { btn.textContent = armed[name].txt; delete armed[name]; }, 3000) };
    btn.textContent = label;
  }
  function staffText() {
    const t = T[view.team];
    const L = [`${t ? t.full : 'My'} coaching staff (${filled()}/25)`];
    TOP.forEach(r => staff[r] && L.push(`${ROLE[r].n}: ${who(staff[r]).n}`));
    staff.slots.slice().sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]).forEach(x => L.push(`${ROLE[x.role].n}: ${who(x).n}`));
    return L.join('\n');
  }
  function showPane(p) {
    view.pane = p;
    document.querySelectorAll('#csb-mtabs button').forEach(b => b.classList.toggle('on', b.dataset.pane === p));
    $('#csb').dataset.pane = p;
  }

  // ---------- Events ----------
  function bind() {
    $('#csb-team').addEventListener('change', e => {
      view.team = e.target.value;
      if (view.team) view.nflTeam = view.team;
      load(); save(); renderFilter(); render();
    });
    document.addEventListener('click', e => {
      const el = e.target.closest('button, [data-act], [data-hire], .csb-row');
      if (!el) return;
      if (el.dataset.src) { view.src = el.dataset.src; view.q = ''; $('#csb-q').value = ''; document.querySelectorAll('#csb-src button').forEach(b => b.classList.toggle('on', b === el)); renderFilter(); renderBank(); return; }
      if (el.dataset.nfl) { view.nflTeam = el.dataset.nfl; view.q = ''; $('#csb-q').value = ''; renderFilter(); renderBank(); return; }
      if (el.dataset.pane && el.closest('#csb-mtabs')) { showPane(el.dataset.pane); return; }
      if (el.dataset.hire) { openHire(COACH[el.dataset.hire]); return; }
      if (el.dataset.release != null) { release(el.dataset.release); return; }
      const act = el.dataset.act;
      if (act === 'close-modal') { closeHire(); return; }
      if (act === 'confirm-hire') { if (pending && hire(pending, $('#csb-m-role').value)) closeHire(); return; }
      if (act === 'find') { findFor(el.dataset.role); return; }
      if (act === 'load-current') { if (!view.team) return; if (filled()) arm(el, 'load', 'Tap again to replace your staff', loadCurrent); else loadCurrent(); return; }
      if (act === 'clear') { if (!filled()) return; arm(el, 'clear', 'Tap again to clear', () => { staff = blank(); save(); render(); toast('Staff cleared'); }); return; }
      if (act === 'copy') { copy(staffText()); return; }
      if (el.classList.contains('csb-row') && !el.classList.contains('is-on') && !e.target.closest('select')) openHire(COACH[el.dataset.coach]);
    });
    $('#csb-modal').addEventListener('click', e => { if (e.target.id === 'csb-modal') closeHire(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#csb-modal').hidden) closeHire(); });
    document.addEventListener('change', e => {
      const s = e.target;
      if (s.id === 'csb-m-role') updNote();
      else if (s.id === 'csb-conf') { view.conf = s.value; renderFilter(); renderBank(); }
      else if (s.id === 'csb-school') { view.cfbTeam = s.value; renderBank(); }
      else if (s.dataset.setrole != null) setRole(+s.dataset.setrole, s.value);
      else if (s.dataset.move) demote(s.dataset.move, s.value);
    });
    $('#csb-q').addEventListener('input', e => { view.q = e.target.value; renderBank(); });

    // drag a coach from the bank onto a staff spot (desktop)
    document.addEventListener('dragstart', e => {
      const row = e.target.closest && e.target.closest('.csb-row');
      if (!row) return;
      e.dataTransfer.setData('text/plain', row.dataset.coach);
      e.dataTransfer.effectAllowed = 'copy';
      document.body.classList.add('csb-dragging');
    });
    document.addEventListener('dragend', () => { document.body.classList.remove('csb-dragging'); document.querySelectorAll('.csb-over').forEach(x => x.classList.remove('csb-over')); });
    const zone = e => e.target.closest && e.target.closest('[data-drop], #csb-staff');
    document.addEventListener('dragover', e => {
      const z = zone(e); if (!z) return;
      e.preventDefault();
      document.querySelectorAll('.csb-over').forEach(x => x !== z && x.classList.remove('csb-over'));
      z.classList.add('csb-over');
    });
    document.addEventListener('drop', e => {
      const z = zone(e); if (!z) return;
      e.preventDefault();
      const c = COACH[e.dataTransfer.getData('text/plain')];
      document.body.classList.remove('csb-dragging');
      z.classList.remove('csb-over');
      if (!c) return;
      const r = z.dataset.drop;
      if (TOP.includes(r)) hire(c, r);
      else openHire(c, TOP.includes(c.r) ? null : c.r);
    });
  }
  function findFor(role) {
    showPane('bank');
    const q = $('#csb-q');
    if (role) { q.value = ''; view.q = ''; }
    q.focus({ preventScroll: true });
    $('#csb-bank').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function copy(text) {
    const done = () => toast('Staff copied. Paste it anywhere.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallback(text, done));
    else fallback(text, done);
  }
  function fallback(text, done) {
    const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy on this browser'); }
    t.remove();
  }

  // ---------- Start ----------
  function init(d) {
    prep(d);
    const sel = $('#csb-team');
    sel.innerHTML = '<option value="">Choose an NFL team…</option>' + TEAMS.map(([a]) => `<option value="${a}">${esc(T[a].full)}</option>`).join('');
    const saved = store.get('csb:team');
    view.team = T[saved] ? saved : '';
    sel.value = view.team;
    view.nflTeam = view.team || 'ARI';
    view.cfbTeam = D.cfb[0].t;
    $('#csb-asof').textContent = d.asof ? `Staffs as of ${d.asof}` : '';
    load(); showPane('staff'); renderFilter(); render(); bind();
    if (location.search.includes('csbtest')) window.__csb = { view, get staff() { return staff; }, hire: (id, r) => hire(COACH[id], r), COACH };
  }
  fetch('coaching-staffs.json?v=1').then(r => r.json()).then(init).catch(() => {
    $('#csb-staff').innerHTML = '<p class="csb-note">Couldn’t load the coaching staffs. Refresh to try again.</p>';
  });
})();
