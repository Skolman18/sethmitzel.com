// Coaching Staff Builder (NFL, or college with data-mode="cfb") — pick a team, hire from every NFL staff, every FBS staff and a bank of former coaches.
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
  // second team color, for stripes and accents when the board is themed to a team
  const TEAM2 = { ARI: '#FFB612', ATL: '#000000', BAL: '#9E7C0C', BUF: '#C60C30', CAR: '#101820', CHI: '#C83803', CIN: '#000000', CLE: '#FF3C00',
    DAL: '#869397', DEN: '#002244', DET: '#B0B7BC', GB: '#FFB612', HOU: '#A71930', IND: '#A2AAAD', JAX: '#D7A22A', KC: '#FFB81C', LV: '#A5ACAF',
    LAC: '#FFC20E', LA: '#FFA300', MIA: '#FC4C02', MIN: '#FFC62F', NE: '#C60C30', NO: '#101820', NYG: '#A71930', NYJ: '#000000', PHI: '#A5ACAF',
    PIT: '#FFB612', SF: '#B3995D', SEA: '#69BE28', TB: '#34302B', TEN: '#4B92DB', WAS: '#FFB612' };
  // One script, two builders: coaching-staff-builder.html builds NFL staffs; cfb-quick-build.html (<html data-mode="cfb">)
  // builds college staffs. The college one keeps its own saves (csbc: keys, CFB: account saves) and never touches the NFL ones.
  const CFBM = document.documentElement.dataset.mode === 'cfb';
  const HOME = CFBM ? 'cfb' : 'nfl';
  const T = {};
  TEAMS.forEach(([a, city, name, bg]) => { T[a] = { a, city, name, bg, bg2: TEAM2[a] || '#999', full: `${city} ${name}` }; });
  const lum = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const ESPN = { LA: 'lar', WAS: 'wsh' };
  const H = CFBM ? {} : T;          // the teams you can build for (college programs are filled in by prep)
  const logo = a => CFBM && H[a] ? cfbLogo(a) : `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/${ESPN[a] || a.toLowerCase()}.png&h=96&w=96`;
  // transparent logo made for dark backgrounds (for logos sitting on a team color); falls back to the regular one
  const logoDark = a => CFBM && H[a] ? cfbLogo(a) : `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500-dark/${ESPN[a] || a.toLowerCase()}.png&h=160&w=160`;
  const darkImg = (a, cls) => `<img${cls ? ` class="${cls}"` : ''} src="${logoDark(a)}" alt="" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='${logo(a)}'}else{this.style.visibility='hidden'}">`;
  // college logos: ESPN team ids, looked up by our school names (coaching-cfb-logos.json, refreshed by a GitHub Action)
  let CFB_ID = {}, CFB_COLOR = {};
  // college colors: ESPN's primary/alternate colors per school (same file); white or black alternates fall back to a darker/lighter primary
  function colorCFB() {
    Object.values(H).forEach(x => { const c = CFB_COLOR[x.a]; if (c && c[0]) { x.bg = c[0]; x.bg2 = c[1] || c[0]; } });
  }
  const cfbLogo = t => CFB_ID[t] ? `https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/${CFB_ID[t]}.png&h=96&w=96` : '';
  const initials = t => school(t).split(' ').map(w => w[0]).join('').slice(0, 3);
  // a school's logo, or its initials if we don't have the logo (or it fails to load)
  const cfbMark = (t, cls) => cfbLogo(t)
    ? `<img class="${cls || 'csb-mini'}" src="${cfbLogo(t)}" alt="" loading="lazy" onerror="this.outerHTML='<i class=&quot;csb-mono&quot;>${initials(t).replace(/'/g, '')}</i>'">`
    : `<i class="csb-mono">${esc(initials(t))}</i>`;
  const TOP = ['HC', 'OC', 'DC', 'STC'];
  const SLOTS = 21;                       // the starting template: 21 position + assistant spots (25 with HC and the three coordinators)
  const MAX_SLOTS = 296;                  // no real limit; a ceiling only so a staff can't grow without end
  const countLabel = n => n <= 25 ? `<b>${n}</b>/25` : `<b>${n}</b> coaches`;
  const GROUPS = [['off', 'Offense'], ['def', 'Defense'], ['st', 'Special teams'], ['staff', 'Support staff']];

  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    k(k) { return CFBM ? k.replace(/^csb:/, 'csbc:') : k; },
    get(k) { try { return JSON.parse(localStorage.getItem(this.k(k))); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(this.k(k), JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };

  let D = null, ROLE = {}, ROLE_ORDER = {};
  let PHOTOS = {};                     // coach name -> headshot URL (coaching-photos.json)
  let EXTRA_NAMES = new Set();         // non-NFL coaches with a cutout (manifest "extra"); needed because several CFB/former coaches share a name with an NFL coach who has a photo, so the lookup must not fall through by name alone
  let LOCAL_FILES = {};                // coach name -> photos/<slug>.webp, for the locally cut-out headshots (photos/manifest.json)
  const LOCAL_IMG = {};                // coach name -> promise of his cutout URL once it has loaded ('' if it failed)
  const LOCAL_JSON = {};               // split data-URI file -> promise of its parsed contents (fetched once per file)
  // The locally cut-out headshots (the coaches the team CDN won't background-remove) are one small webp
  // each, fetched only when a card that shows one opens. The promise resolves once that one image has
  // loaded, so the share-image renderer can await a single coach. A missing file resolves to '' and the
  // card simply renders without a photo.
  // The 3613 college cutouts live instead in split data-URI JSONs (coaching-photos-local3..33.json),
  // ~120 coaches per file: loading one fetches that whole file (cached per file), merges its photos
  // into PHOTOS, and resolves with just this coach's data URI.
  function loadLocalPhoto(name) {
    if (!name || !LOCAL_FILES[name]) return Promise.resolve(PHOTOS[name] || '');
    if (LOCAL_IMG[name]) return LOCAL_IMG[name];
    const src = LOCAL_FILES[name];
    if (src.indexOf('.json') !== -1) {
      if (!LOCAL_JSON[src]) LOCAL_JSON[src] = fetch(src).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      LOCAL_IMG[name] = LOCAL_JSON[src].then(m => {
        Object.assign(PHOTOS, (m && m.photos) || {});
        if (infoFor && infoFor.n === name) renderInfo();
        if (!$('#csb-prog').hidden && staff.HC && who(staff.HC).n === name) renderProgram();   // the HC's photo pops in once loaded
        return PHOTOS[name] || '';
      });
      return LOCAL_IMG[name];
    }
    LOCAL_IMG[name] = new Promise(res => {
      const i = new Image();
      i.onload = () => {
        PHOTOS[name] = src; res(src);
        if (infoFor && infoFor.n === name) renderInfo();
        if (!$('#csb-prog').hidden && staff.HC && who(staff.HC).n === name) renderProgram();   // the HC's photo pops in once loaded
      };
      i.onerror = () => res('');
      i.src = src;
    });
    return LOCAL_IMG[name];
  }
  // a coach whose cutout is one of the local files (NFL coaches, plus the listed non-NFL ones)
  const hasLocal = c => !!c && !!LOCAL_FILES[c.n] && (c.src === 'nfl' || EXTRA_NAMES.has(c.n));

  // ---------- Dialogs: focus moves in, Tab stays in, focus goes back to whatever opened it ----------
  // DLG is the stack of open dialogs, the top one last. Each remembers the element that opened it (plus a selector
  // for it, since the staff panel re-renders and the original button may be gone by the time the dialog closes).
  const DLG = [];
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const focusables = root => [...root.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  function selectorFor(el) {
    if (!el || el === document.body || !el.getAttribute) return '';
    if (el.id) return '#' + CSS.escape(el.id);
    // every data-* attribute together pins down the same control after a re-render (data-wiz="pref" + data-k + data-v)
    const data = [...el.attributes].filter(a => a.name.startsWith('data-') && a.name !== 'data-f').map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
    const cls = el.classList[0] ? '.' + CSS.escape(el.classList[0]) : '';     // two "Finish staff" buttons: the class tells them apart
    return data ? el.tagName.toLowerCase() + cls + data : '';
  }
  function focusInto(el, prefer) {
    const target = (prefer && el.contains(prefer) && prefer) || focusables(el)[0] || el.querySelector('[role="dialog"]') || el;
    if (target.matches('[role="dialog"]') || target === el) target.setAttribute('tabindex', '-1');   // focusable by script, not by Tab
    target.focus({ preventScroll: true });
  }
  // trigger: the control that opened it, when a re-render may already have replaced it (Finish staff)
  function dlgOpen(el, prefer, trigger) {
    if (!el) return;
    if (DLG.some(d => d.el === el)) { if (!el.contains(document.activeElement)) focusInto(el, prefer); return; }   // already open: re-render
    const from = trigger || (document.activeElement && document.activeElement !== document.body ? document.activeElement : null);
    DLG.push({ el, from, sel: selectorFor(from) });
    focusInto(el, prefer);
  }
  // quiet: closing on the way to another dialog (the program replacing the search firm); don't move focus
  function dlgClose(el, quiet) {
    const i = DLG.findIndex(d => d.el === el);
    if (i < 0) return;
    const [d] = DLG.splice(i, 1);
    if (quiet) return;
    let back = d.from && document.contains(d.from) && d.from.getClientRects().length ? d.from : null;
    if (!back && d.sel) back = [...document.querySelectorAll(d.sel)].find(x => x.getClientRects().length) || null;
    const top = DLG[DLG.length - 1];
    if (back && top && !top.el.contains(back)) back = null;          // never hand focus to something behind a dialog
    if (back) back.focus({ preventScroll: true });
    else if (top) focusInto(top.el);
  }
  // after a dialog re-renders its own content, put focus back on the same control (or the first one)
  function refocus(el, sel) {
    if (!DLG.length || DLG[DLG.length - 1].el !== el || el.contains(document.activeElement)) return;
    const again = sel && [...el.querySelectorAll(sel)].find(x => x.getClientRects().length);
    if (again) again.focus({ preventScroll: true }); else focusInto(el);
  }
  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !DLG.length) return;
    const top = DLG[DLG.length - 1].el, list = focusables(top);
    if (!list.length) { e.preventDefault(); focusInto(top); return; }
    const first = list[0], last = list[list.length - 1], at = document.activeElement;
    if (!top.contains(at)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
    if (e.shiftKey && (at === first || at === top || !list.includes(at) && at.matches('[role="dialog"]'))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  });
  // focus can't wander behind the top dialog (a click on the page behind, or a re-render that drops focus)
  document.addEventListener('focusin', e => {
    if (!DLG.length) return;
    const top = DLG[DLG.length - 1].el;
    if (!top.contains(e.target)) focusInto(top);
  });
  const COACH = {};                       // id -> coach
  const view = { team: '', src: 'nfl', nflTeam: '', conf: 'All', cfbTeam: '', q: '', pane: 'staff' };
  let staff = blank();
  let pending = null;                     // coach waiting in the hire modal
  const armed = {};                       // two-tap confirms

  function blank() { return { HC: null, OC: null, DC: null, STC: null, slots: [] }; }

  // ---------- Data ----------
  function prep(d) {
    D = d;
    d.roles=CoachHistory.roles(d.roles);
    d.roles.forEach((r, i) => { ROLE[r.k] = r; ROLE_ORDER[r.k] = i; });
    Object.entries(d.nfl).forEach(([a, rows]) => rows.forEach(([n, t, r]) => add({ id: `n:${a}:${n}`, n, t, r, src: 'nfl', team: a })));
    d.cfb.forEach(tm => tm.s.forEach(([n, t, r]) => add({ id: `c:${tm.t}:${n}`, n, t, r, src: 'cfb', team: tm.t, conf: tm.c })));
    d.former.forEach(([n, t, r]) => add({ id: `f:${n}`, n, t, r, src: 'former', team: 'Former' }));
    if (CFBM) d.cfb.filter(tm => tm.s.length).forEach(tm => {
      const city = school(tm.t), name = tm.t.slice(city.length).trim() || tm.t;
      H[tm.t] = { a: tm.t, city, name, bg: '#2b2e33', bg2: '#9aa0a6', full: tm.t, conf: tm.c };
    });
    if (CFBM) colorCFB();
  }
  function add(c) {
    c.game=CoachHistory.resolve(c.r,c.t,recordFor(c)?.evidence);
    if(c.game&&CoachHistory.isGame(c.r))c.r=c.game.code;
    c.key = (c.n+' '+c.t+' '+(c.team||'')+' '+CoachHistory.keywords(c)).toLowerCase();
    COACH[c.id]=c;
  }
  const school = t => t.replace(/ (Crimson Tide|Razorbacks|Tigers|Gators|Bulldogs|Wildcats|Rebels|Sooners|Gamecocks|Volunteers|Longhorns|Aggies|Commodores|Buckeyes|Wolverines|Ducks|Nittany Lions|Trojans|Fighting Illini|Hoosiers|Hawkeyes|Terrapins|Spartans|Golden Gophers|Cornhuskers|Boilermakers|Scarlet Knights|Bruins|Huskies|Badgers|Eagles|Golden Bears|Blue Devils|Seminoles|Yellow Jackets|Cardinals|Hurricanes|Tar Heels|Wolfpack|Panthers|Mustangs|Cardinal|Orange|Cavaliers|Hokies|Demon Deacons|Sun Devils|Bears|Cougars|Bearcats|Buffaloes|Cyclones|Jayhawks|Cowboys|Horned Frogs|Red Raiders|Knights|Utes|Mountaineers|Fighting Irish|Black Knights|49ers|Pirates|Owls|Midshipmen|Mean Green|Bulls|Green Wave|Golden Hurricane|Blazers|Roadrunners|Fightin' Blue Hens|Gamecocks|Flames|Blue Raiders|Hilltoppers|Bearkats|Zips|Falcons|Chippewas|Golden Flashes|RedHawks|Bobcats|Hornets|Rockets|Minutemen|Broncos|Rainbow Warriors|Wolf Pack|Lobos|Bison|Rebels|Miners|Beavers|Aztecs|Chanticleers|Dukes|Ragin' Cajuns|Warhawks|Thundering Herd|Monarchs|Jaguars|Golden Eagles|Red Wolves|Marauders)$/, '');
  const fromLabel = c => c.src === 'nfl' ? T[c.team].full : c.src === 'cfb' ? school(c.team) : 'Former coach';

  // ---------- Staff state ----------
  const key = () => 'csb:staff:' + (view.team || 'none');
  // A visit that starts at the "how do you want to build" screen starts brand new: no team, an empty board,
  // and a team built here before opens empty too. That old staff is set aside (not deleted) with a one-tap way back.
  let fresh = false;
  const freshSeen = new Set();
  const hasHires = s => !!s && (TOP.some(r => s[r]) || (s.slots || []).length > 0);
  function load() {
    const s = store.get(key());
    if (fresh && view.team && !freshSeen.has(view.team)) {
      freshSeen.add(view.team);
      if (hasHires(s)) {
        const t = view.team;
        store.set('csb:prev:' + t, s);
        staff = blank(); store.set(key(), staff);
        setTimeout(() => toastAction(`Fresh ${H[t].name} staff. Your earlier one is saved.`, 'Bring it back', () => {
          const old = store.get('csb:prev:' + t);
          if (old && view.team === t) { staff = old; staff.slots = staff.slots.filter(x => x && COACH[x.id] || (x && x.c)); save(); render(); toast(`Your earlier ${H[t].name} staff is back`); }
        }), 400);
        return;
      }
    }
    staff = s && s.slots ? s : blank();
    staff.slots = staff.slots.filter(x => x && COACH[x.id] || (x && x.c));
  }
  function save() {
    store.set(key(), staff); store.set('csb:team', view.team);
    store.set('csb:at:' + (view.team || 'none'), Date.now());
    queueAuto();
  }
  const onStaff = id => TOP.some(r => staff[r] && staff[r].id === id) || staff.slots.some(x => x.id === id);
  const filled = () => TOP.filter(r => staff[r]).length + staff.slots.length;
  const snap = c => ({ id: c.id, c: { n: c.n, t: c.t, src: c.src, team: c.team } });   // stored so a staff survives data updates
  const who = x => COACH[x.id] || Object.assign({ id: x.id }, x.c);

  function hire(c, role, also) {
    if (['UPGC','URGC'].includes(role)) { toast('Choose an offensive or defensive title');return false; }
    if (onStaff(c.id)) { toast(`${c.n} is already on your staff`); return false; }
    if (also && !alsoOptions(role).includes(also)) also = '';
    const no = blockReason(c, role, false, also);
    if (no) { toast(no + '.'); return false; }
    const job = titleOf(role, also);
    if (TOP.includes(role)) {
      const prev = staff[role];
      staff[role] = snap(c);
      if (also) staff[role].also = also;
      if (role === 'HC' && hasLocal(c)) loadLocalPhoto(c.n);   // his cutout is ready when the finished staff opens
      toast(prev ? `${c.n} replaces ${who(prev).n} as ${job}` : `${c.n} hired as ${job}`);
    } else {
      if (staff.slots.length >= MAX_SLOTS) { toast('That’s a big staff. Release someone first.'); return false; }
      staff.slots.push(Object.assign(snap(c), { role }, also ? { also } : {}));
      toast(`${c.n} hired: ${job}`);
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
    if (COACH[x.id] && blockReason(COACH[x.id], role)) { toast(blockReason(COACH[x.id], role) + '.'); render(); return; }
    if (TOP.includes(role)) {
      const prev = staff[role];
      staff.slots.splice(idx, 1);
      staff[role] = { id: x.id, c: x.c };
      if (prev) staff.slots.push(Object.assign({}, prev, { role: COACH[prev.id] && !TOP.includes(COACH[prev.id].r) ? COACH[prev.id].r : 'AHC' }));
    } else x.role = role;
    [x, staff[role]].forEach(y => { if (y && y.also && !alsoOptions(TOP.includes(role) && y === staff[role] ? role : y.role).includes(y.also)) delete y.also; });
    save(); render();
  }
  function demote(r, role) {
    const x = staff[r];
    if (!x) return;
    if (COACH[x.id] && blockReason(COACH[x.id], role)) { toast(blockReason(COACH[x.id], role) + '.'); render(); return; }
    if (TOP.includes(role)) {
      const prev = staff[role];
      staff[role] = x; staff[r] = prev || null;
    } else {
      if (staff.slots.length >= MAX_SLOTS) { toast('That’s a big staff. Release someone first.'); render(); return; }
      staff[r] = null;
      staff.slots.push(Object.assign({}, x, { role }));
    }
    TOP.forEach(k => { const y = staff[k]; if (y && y.also && !alsoOptions(k).includes(y.also)) delete y.also; });
    staff.slots.forEach(y => { if (y.also && !alsoOptions(y.role).includes(y.also)) delete y.also; });
    save(); render();
  }
  function loadCurrent() {
    const rows = CFBM ? ((D.cfb.find(t => t.t === view.team) || { s: [] }).s.map(([n]) => COACH[`c:${view.team}:${n}`]))
      : (D.nfl[view.team] || []).map(([n]) => COACH[`n:${view.team}:${n}`]);
    staff = blank();
    rows.forEach(c => {
      if (TOP.includes(c.r) && !staff[c.r]) staff[c.r] = snap(c);
      else if (staff.slots.length < MAX_SLOTS) {
        const role=TOP.includes(c.r)?'AHC':c.r;
        const position=/defensive backs?|secondary/i.test(c.t)?'DB':/safeties/i.test(c.t)?'S':/cornerbacks?/i.test(c.t)?'CB':/linebackers?/i.test(c.t)?'LB':/defensive tackles?/i.test(c.t)?'DT':/defensive ends?/i.test(c.t)?'DE':/defensive line/i.test(c.t)?'DL':/quarterbacks?/i.test(c.t)?'QB':/offensive line/i.test(c.t)?'OL':/tight ends?/i.test(c.t)?'TE':/running backs?/i.test(c.t)?'RB':/wide receivers?/i.test(c.t)?'WR':'';
        const also=c.game&&(role===c.game.code?position:c.game.code);
        staff.slots.push(Object.assign(snap(c), {role},also&&alsoOptions(role).includes(also)?{also}:{}));
      }
    });
    save(); render();
    toast(`Loaded the ${H[view.team].name}' full current staff (${filled()} coaches)`);
  }

  // ---------- Hiring rules (researched Dec. 12, 2026) ----------
  // NFL Anti-Tampering Policy: a club can't stop its assistant from taking a head coach job, and since 2021 it can't
  // stop a position coach from taking a bona fide offensive, defensive or special teams coordinator job. Everything
  // else needs the team's permission and can be denied: coordinator-to-coordinator moves and lateral position-coach
  // moves. A head coach under contract can't leave for another team without his team's OK (and compensation).
  // College: no league rule on movement. A coach under contract leaves by paying his buyout (in practice the hiring
  // school pays it), so a college coach can take any job, lateral or not. NFL teams must get the school's athletic
  // director's permission to talk to a college coach under contract; it's almost always given.
  // An NFL coach can leave for a college job: the anti-tampering rules govern NFL clubs hiring from each other, and
  // coaches regularly quit or get released to go to college (any contract buyout gets settled).
  const LEVEL = { HC: 5, OC: 4, DC: 4, STC: 4, AHC: 3, ASSOC: 3, AOC: 3, ADC: 3, PGC: 3, RGC: 3, DPGC: 3, DRGC: 3,
    QB: 2, RB: 2, WR: 2, TE: 2, OL: 2, DL: 2, DE: 2, DT: 2, EDGE: 2, ILB: 2, LB: 2, DB: 2, CB: 2, S: 2, NB: 2, PRS: 2, SOA: 2, SDA: 2, SC: 2 };
  const lvl = k => LEVEL[k] || 1;
  // NFL coordinators who don't call plays in 2026 (their head coach does). For them, the same title WITH play-calling is a promotion.
  // Every other NFL OC and DC calls plays, so another OC/DC job is a lateral move he can't make.
  // Checked Dec. 6, 2026 against ESPN's 2026 play-caller list, Acme Packing Company's list of the 18 head coaches who call
  // offense, and reporting on head coaches who call defense (Macdonald, Minter, Saleh, Glenn, Hafley; Ryans since October).
  // Calling plays (not on this list): Davis Webb (DEN), Drew Petzing (DET), Brad Idzik (CAR, since midseason).
  const NON_CALLERS = new Set([
    'Nate Scheelhaase', 'Klay Kubiak', 'Press Taylor', 'Pete Carmichael', 'Wes Phillips', 'Grant Udinski', 'Adam Stenavich',
    'Jim Bob Cooter', 'Nathaniel Hackett', 'Brian Angelichio', 'Travis Switzer', 'Doug Nussmeier', 'Eric Bieniemy', 'Klayton Adams',
    'Andrew Janocko', 'Dan Pitcher',
    'Aden Durde', 'Anthony Weaver', 'Gus Bradley', 'Brian Duker', 'Sean Duggan', 'Matt Burke']);
  let rulesOn = store.get('csb:rules') !== false;
  // Settings: how the staff panel is laid out. 'basic' = everyone on one board; 'tabs' = one unit at a time
  const LAYOUTS = { basic: 'Basic', tabs: 'Unit tabs', simple: 'Easy read', program: 'Game program' };
  let layout = LAYOUTS[store.get('csb:layout')] ? store.get('csb:layout') : 'basic';
  let unit = ['off', 'def', 'st', 'staff'].includes(store.get('csb:unit')) ? store.get('csb:unit') : 'off';
  const UNIT_COORD = { off: 'OC', def: 'DC', st: 'STC', staff: null };
  // why a role is off-limits for this coach, or '' if he can take it
  // Realism: big-name head coaches only come back as head coaches, sitting college head coaches only leave for
  // bigger jobs, and nobody jumps from position coach straight to running a staff.
  const MARQUEE = new Set(['Nick Saban', 'Urban Meyer', 'Jon Gruden', 'Mike Tomlin', 'Sean McDermott', 'Pete Carroll', 'Bill Cowher', 'Tony Dungy',
    'Bruce Arians', 'Jimmy Johnson', 'Mike Holmgren', 'Tom Coughlin', 'Doug Pederson', 'Rex Ryan', 'Lovie Smith', 'Brian Kelly', 'Jimbo Fisher',
    'Bob Stoops', 'Jim Tressel', 'Steve Spurrier', 'Mack Brown', 'Kyle Whittingham', 'Bill Belichick']);
  const TOP_COLLEGE_HC = new Set(['Kirby Smart', 'Dan Lanning', 'Marcus Freeman', 'Curt Cignetti', 'Ryan Day', 'Lane Kiffin', 'Steve Sarkisian', 'Kalen DeBoer',
    'Lincoln Riley', 'Josh Heupel', 'Luke Fickell', 'Matt Campbell', 'Kalani Sitake', 'Mike Elko', 'Jedd Fisch', 'Bill Belichick', 'Bob Chesney',
    'Dabo Swinney', 'Brent Venables', 'Mario Cristobal']);
  const EX_HC_ASST = new Set(['Matt Nagy', 'Brian Daboll', 'Nathaniel Hackett', 'Mike McDaniel', 'Adam Gase', 'Frank Reich', 'John Fox', 'Mike McCoy',
    'Joe Judge', 'Dennis Allen', 'Gus Bradley', 'Steve Spagnuolo', 'Vance Joseph', 'Mike Pettine', 'Brian Callahan', 'Dom Capers', 'Raheem Morris',
    'Matt Eberflus', 'Jonathan Gannon', 'Brian Flores', 'Kliff Kingsbury', 'Todd Monken', 'Arthur Smith', 'Jim Schwartz', 'Mike Zimmer', 'Wade Phillips']);
  function realism(c, role) {
    // college coaches are free agents to the NFL: any college coach, head coaches included, can take any NFL job
    if (c.src === 'cfb') return '';
    const r = lvl(role), hot = D.hot && D.hot.list[c.n];
    if (MARQUEE.has(c.n) && role !== 'HC') return `${c.n} would only come back as a head coach`;
    if (c.src === 'former' && c.r === 'HC' && r < 4) return `${c.n} has been a head coach; he'd only come back as a head coach or coordinator`;
    if (EX_HC_ASST.has(c.n) && r < 3) return `${c.n} has been a head coach; a position coach job isn't realistic`;
    if (c.src === 'former' && c.r !== 'HC' && r < lvl(c.r)) return `${c.n} last worked as a ${ROLE[c.r] ? ROLE[c.r].n.toLowerCase() : 'coordinator'}; that would be a step down`;
    // NFL to NFL: a position coach doesn't jump straight to head coach
    if (!CFBM && role === 'HC' && c.src === 'nfl' && hot !== 'hc' && !beenHC(c) && lvl(c.r) < 3) return `Position coaches don't jump straight to NFL head coach`;
    return '';
  }
  function blockReason(c, role, always, also) {
    if ((!rulesOn && !always) || !c || c.team === view.team && c.src === HOME) return '';
    // NFL teams can't block a promotion, and a title bump counts: a DBs coach can leave to be "pass game
    // coordinator/DBs" somewhere else. The job is judged by the bigger of its two titles.
    const real = realism(c, role);
    if (real) return real;
    if (c.src !== 'nfl') return '';                  // college coaches leave on a buyout; former coaches are free
    if (CFBM) return '';                             // an NFL coach can quit or be let out of his deal to take a college job
    const cur = c.r, team = T[c.team].name, COORD = ['OC', 'DC', 'STC'];
    if (cur === 'HC') {
      if (CFBM && role === 'HC') return '';          // NFL head coaches have left for college head jobs when their deal allowed it
      return `${c.n} is under contract as the ${team}' head coach; they don't have to let him go`;
    }
    if (role === 'HC') return '';                    // can't be blocked
    if (COORD.includes(role)) return COORD.includes(cur)
      ? `${c.n} is already the ${team}' ${ROLE[cur].n.toLowerCase()}; a coordinator-to-coordinator move needs their permission and they can deny it`
      : '';                                          // position coach to bona fide coordinator: can't be blocked
    return CFBM ? `Not a head coach or coordinator job, so the ${team} can refuse to let him out of his contract` : `Not a head coach or coordinator job, so the ${team} can deny permission`;
  }
  // the short rule line shown when hiring someone from another staff
  function moveNote(c) {
    if (!c || c.team === view.team && c.src === HOME) return '';
    if (c.src === 'cfb') return CFBM
      ? `College move: no league rule stops it. ${c.n} can leave ${school(c.team)} for any job; his contract buyout gets paid (usually by the hiring school).`
      : `College to NFL: the team needs ${school(c.team)}'s athletic director's permission to talk to him (usually given), and his buyout may apply.`;
    if (c.src !== 'nfl') return '';
    const team = T[c.team].name;
    if (CFBM) return `NFL to college: the NFL's anti-tampering rules only cover NFL teams hiring from each other. ${c.n} can leave the ${team} for a college job; his NFL contract may need a release or buyout.`;
    if (c.r === 'HC') return `NFL rule: ${c.n} is under contract as the ${team}' head coach, so he can't be hired away.`;
    if (['OC', 'DC', 'STC'].includes(c.r)) return `NFL rule: as a coordinator he can leave the ${team} for a head coaching job. Another coordinator job is lateral and needs their permission.`;
    return `NFL rule: the ${team} can't block a head coach or coordinator job, but they can deny any other move.`;
  }
  // suggestions, the search firm and 'would join as' always follow the hiring rules, even with the switch off
  const canTake = (c, role) => !blockReason(c, role, true);
  const canHireByHand = (c, role) => !blockReason(c, role);
  const anyRole = c => D.roles.some(r => canTake(c, r.k));
  // the job a suggested coach would realistically come over for
  function targetRole(c) {
    const g = (ROLE[c.r] || {}).g;
    const side = c.game ? ({ O: 'off', D: 'def' })[titleSide(c)] : g;
    if(c.game&&!side)return null;
    const openTop = r => !staff[r] && canTake(c, r);
    const slotsLeft = staff.slots.length < MAX_SLOTS;
    const coordFor = { off: 'OC', def: 'DC', st: 'STC' }[side];
    const stepUp = { OL: 'RGC', RB: 'RGC', TE: 'RGC', QB: 'PGC', WR: 'PGC', SOA: 'PGC', DL: 'DRGC', DE: 'DRGC', DT: 'DRGC', EDGE: 'DRGC', ILB: 'DRGC', LB: 'DRGC', PRS: 'DRGC',
      DB: 'DPGC', CB: 'DPGC', S: 'DPGC', NB: 'DPGC', SDA: 'DPGC' }[c.r];
    const head = { AQB: 'QB', ARB: 'RB', AWR: 'WR', ATE: 'TE', AOL: 'OL', ADL: 'DL', ALB: 'LB', ADB: 'DB' }[c.r];
    if (c.src !== 'nfl' || c.team === view.team && c.src === HOME) {
      if (TOP.includes(c.r)) return openTop(c.r) ? c.r : (c.r !== 'HC' || !coordFor) ? null : null;
      return slotsLeft ? c.r : (coordFor && openTop(coordFor) ? coordFor : null);
    }
    if (c.r === 'HC') return null;
    if (riseHC(c.n) && lvl(c.r) >= 3 && openTop('HC')) return 'HC';
    if (c.r === 'OC' || c.r === 'DC') return openTop(c.r) ? c.r : null;
    if (c.r === 'STC') return null;
    if (coordFor && openTop(coordFor) && lvl(c.r) >= 2) return coordFor;
    if (lvl(c.r) === 2 && slotsLeft && stepUp && canTake(c, stepUp)) return stepUp;
    if (head && slotsLeft && canTake(c, head)) return head;
    return null;
  }

  // ---------- Second titles ----------
  // NFL assistants often carry two titles, but only one of them is a position room: "Pass Game Coordinator /
  // Defensive Backs", "Assistant Head Coach / Offensive Coordinator", "Offensive Coordinator / Quarterbacks".
  // A coach never runs two rooms (no DBs + DL), and a title bump stays on his side of the ball.
  const OFF_POS = ['QB', 'RB', 'WR', 'TE', 'OL'], DEF_POS = ['DL', 'DE', 'DT', 'EDGE', 'ILB', 'LB', 'DB', 'CB', 'S', 'NB'];
  const BUMP_ANY = ['AHC', 'ASSOC'], BUMP_OFF = ['AOC', 'PGC', 'RGC', 'PGS'], BUMP_DEF = ['ADC', 'DPGC', 'DRGC'];
  function alsoOptions(role) {
    if (role === 'OC') return [...BUMP_ANY, ...OFF_POS];
    if (role === 'DC') return [...BUMP_ANY, ...DEF_POS];
    if (role === 'STC') return BUMP_ANY;
    if (OFF_POS.includes(role)) return [...BUMP_ANY, ...BUMP_OFF];
    if (DEF_POS.includes(role)) return [...BUMP_ANY, ...BUMP_DEF];
    if (BUMP_ANY.includes(role)) return [...OFF_POS, ...DEF_POS, 'PGC','RGC','DPGC','DRGC'];
    if (BUMP_OFF.includes(role)) return [...BUMP_ANY, ...OFF_POS];
    if (BUMP_DEF.includes(role)) return [...BUMP_ANY, ...DEF_POS];
    return [];
  }
  const alsoOf = (x, role) => x && x.also && ROLE[x.also] && alsoOptions(role).includes(x.also) ? x.also : '';
  // NFL order: head-coach titles first, then the bigger title, then the room ("Pass Game Coordinator / Defensive Backs")
  function titleOf(role, also) {
    if (!also) return ROLE[role] ? ROLE[role].n : role;
    const SHORT = { DB: 'Defensive Backs Coach', EDGE: 'Outside Linebackers' };      // their names already have a slash
    const n = k => SHORT[k] || (ROLE[k] ? ROLE[k].n : k);
    const first = BUMP_ANY.includes(also) || !BUMP_ANY.includes(role) && lvl(also) > lvl(role);
    return first ? `${n(also)} / ${n(role)}` : `${n(role)} / ${n(also)}`;
  }
  const jobOf = (x, role) => titleOf(role, alsoOf(x, role));
  function alsoPick(role, x, key, coach) {
    const opts = alsoOptions(role);
    if (!opts.length) return '';
    const cur = alsoOf(x, role);
    const grp = (label, ks) => ks.length ? `<optgroup label="${label}">${ks.map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(ROLE[k].n)}</option>`).join('')}</optgroup>` : '';
    const bumps = opts.filter(k => !OFF_POS.includes(k) && !DEF_POS.includes(k)), rooms = opts.filter(k => OFF_POS.includes(k) || DEF_POS.includes(k));
    return `<label class="csb-also${cur ? ' on' : ''}"><span>${cur ? '+ ' + esc(ROLE[cur].n) : '+ 2nd title'}</span><select data-also="${key}" aria-label="Second title for ${esc(coach ? coach.n : 'this coach')}">
      <option value="">${cur ? 'Remove second title' : 'No second title'}</option>${grp('Title bump', bumps)}${grp('Also coaches', rooms)}</select></label>`;
  }
  function setAlso(key, v) {
    const x = TOP.includes(key) ? staff[key] : staff.slots[+key];
    if (!x) return;
    if (v) x.also = v; else delete x.also;
    save(); render();
    const c = who(x);
    toast(v ? `${c.n}: ${jobOf(x, TOP.includes(key) ? key : x.role)}` : `${c.n}: second title removed`);
  }

  // ---------- Render: staff ----------
  // the usual bump for each room: pass-game rooms get the pass game title, run-game rooms the run game title
  const BUMP_PREF = { QB: 'PGC', WR: 'PGC', TE: 'PGC', RB: 'RGC', OL: 'RGC', DB: 'DPGC', CB: 'DPGC', S: 'DPGC', NB: 'DPGC', DL: 'DRGC', DE: 'DRGC', DT: 'DRGC', EDGE: 'DRGC', ILB: 'DRGC', LB: 'DRGC' };
  // a job he can only take with a title bump (a lateral move made into a promotion), or ''
  const bumpFor = (c, k) => !TOP.includes(k) && blockReason(c, k) ? alsoOptions(k).filter(a => !OFF_POS.includes(a) && !DEF_POS.includes(a)).sort((x, y) => (x !== BUMP_PREF[k]) - (y !== BUMP_PREF[k]) || BUMP_ANY.includes(x) - BUMP_ANY.includes(y)).find(a => !blockReason(c, k, false, a)) || '' : '';
  function roleSelect(cur, attrs, { top = true, coach = null, bump = false } = {}) {
    const opt = k => {
      const b = bump && coach && bumpFor(coach, k);
      const no = coach && k !== cur && !b && blockReason(coach, k);
      return `<option value="${k}"${k === cur ? ' selected' : ''}${no ? ' disabled' : ''}>${esc(ROLE[k].n)}${no ? ' (not allowed)' : b ? ' (with a title bump)' : ''}</option>`;
    };
    let h = `<select ${attrs} aria-label="Role">`;
    if (top) h += `<optgroup label="Head coach & coordinators">${TOP.map(opt).join('')}</optgroup>`;
    GROUPS.forEach(([g, name]) => {
      const ks = D.roles.filter(r => r.g === g&&(!['UPGC','URGC'].includes(r.k)||cur===r.k)).map(r => r.k);
      if (g === 'staff') D.roles.filter(r => r.g === 'staff').forEach(() => {});
      h += `<optgroup label="${name}">${ks.map(opt).join('')}</optgroup>`;
    });
    return h + '</select>';
  }
  function rolePick(cur, attrs, coach) {
    return `<label class="csb-rolepick"><span>${esc(ROLE[cur] ? ROLE[cur].n : cur)}</span>${roleSelect(cur, attrs, { coach })}</label>`;
  }
  function origin(c) {
    if (c.src === 'nfl') return `<img class="csb-mini" src="${logo(c.team)}" alt="" loading="lazy" onerror="this.remove()"><span>${esc(T[c.team].a)} · ${esc(c.t)}</span>`;
    if (c.src === 'cfb') return `${cfbMark(c.team)}<span>${esc(school(c.team))} · ${esc(c.t)}</span>`;
    return `<i class="csb-mono csb-mono-f">★</i><span>${esc(c.t)}</span>`;
  }
  function topCard(r, big) {
    const x = staff[r];
    const label = ROLE[r].n;
    if (!x) return `<button type="button" class="csb-slot csb-open${big ? ' csb-big' : ''}" data-drop="${r}" data-act="find" data-role="${r}" aria-label="${esc(label)}: open. Find a coach">
        <span class="csb-role">${label}</span><span class="csb-open-txt">+ Hire</span></button>`;
    const c = who(x);
    return `<div class="csb-slot${big ? ' csb-big' : ''}" data-drop="${r}">
        <div class="csb-slot-top">${rolePick(r, `data-move="${r}"`, COACH[x.id])}<button class="csb-x" data-release="${r}" aria-label="Release ${esc(c.n)}">×</button></div>
        <b class="csb-name">${esc(c.n)}${COACH[x.id] ? infoBtn(COACH[x.id]) : ''}</b>
        ${alsoPick(r, x, r, c)}
      </div>`;
  }
  // Unit tabs layout: head coach on top, then one unit at a time as a plain list (job left, coach right)
  function unitRow(role, attrs, x, releaseKey) {
    const c = who(x);
    return `<div class="csb-urow">
        <div class="csb-ujob">${rolePick(role, attrs, COACH[x.id])}${alsoPick(role, x, releaseKey, c)}</div>
        <b class="csb-uname">${esc(c.n)}${COACH[x.id] ? infoBtn(COACH[x.id]) : ''}</b>
        <button class="csb-x" data-release="${releaseKey}" aria-label="Release ${esc(c.n)}">×</button>
      </div>`;
  }
  function staffTabs(by) {
    const counts = Object.fromEntries(GROUPS.map(([g]) => [g, by(g).length + (UNIT_COORD[g] && staff[UNIT_COORD[g]] ? 1 : 0)]));
    let h = `<div class="csb-units" role="tablist" aria-label="Staff units">${GROUPS.map(([g, name]) =>
      `<button type="button" role="tab" id="csb-unit-${g}" class="csb-unit-tab${g === unit ? ' on' : ''}" data-unit="${g}" aria-selected="${g === unit}" aria-controls="csb-unit-panel" tabindex="${g === unit ? 0 : -1}">${g === 'st' ? '<i class="csb-ut-long">Special teams</i><i class="csb-ut-short" aria-hidden="true">ST</i>' : g === 'staff' ? 'Support' : name}<span>${counts[g]}</span></button>`).join('')}</div>
      <div class="csb-unit-panel" id="csb-unit-panel" role="tabpanel" aria-labelledby="csb-unit-${unit}">`;
    const cr = UNIT_COORD[unit];
    if (cr) {
      h += staff[cr] ? unitRow(cr, `data-move="${cr}"`, staff[cr], cr).replace('class="csb-urow"', 'class="csb-urow csb-urow-coord" data-drop="' + cr + '"')
        : `<button type="button" class="csb-urow csb-urow-open csb-urow-coord" data-drop="${cr}" data-act="find" data-role="${cr}" aria-label="${esc(ROLE[cr].n)}: open. Find a coach"><span class="csb-urole">${esc(ROLE[cr].n)}</span><b>+ Hire</b></button>`;
    }
    h += by(unit).map(({ x, i }) => unitRow(x.role, `data-setrole="${i}"`, x, i)).join('');
    if (!cr && !by(unit).length) h += `<p class="csb-unit-empty">No support staff yet.</p>`;
    if (staff.slots.length < MAX_SLOTS) h += `<button type="button" class="csb-urow csb-urow-open csb-urow-add" data-drop="slot" data-act="find" data-role=""><b>+ Add a coach</b></button>`;
    return h + '</div>';
  }
  // Easy read + Org chart layouts: a person card with the name on top and the job underneath
  function nameCard(role, attrs, x, releaseKey, cls, dropKey) {
    const c = who(x);
    return `<div class="csb-nc ${cls || ''}"${dropKey ? ` data-drop="${dropKey}"` : ''}>
        <b class="csb-nc-name">${esc(c.n)}${COACH[x.id] ? infoBtn(COACH[x.id]) : ''}</b>
        <div class="csb-nc-job">${rolePick(role, attrs, COACH[x.id])}${alsoPick(role, x, releaseKey, c)}</div>
        <button class="csb-x" data-release="${releaseKey}" aria-label="Release ${esc(c.n)}">×</button>
      </div>`;
  }
  const openCard = (r, cls) => `<button type="button" class="csb-nc csb-nc-open ${cls || ''}" data-drop="${r}" data-act="find" data-role="${r}" aria-label="${esc(ROLE[r].n)}: open. Find a coach"><b class="csb-nc-name">+ Hire</b><span class="csb-nc-role">${esc(ROLE[r].n)}</span></button>`;
  const topPc = (r, cls) => staff[r] ? nameCard(r, `data-move="${r}"`, staff[r], r, cls, r) : openCard(r, cls);
  const addCard = cls => staff.slots.length < MAX_SLOTS ? `<button type="button" class="csb-nc csb-nc-open csb-nc-add ${cls || ''}" data-drop="slot" data-act="find" data-role=""><b class="csb-nc-name">+ Add a coach</b></button>` : '';
  // Easy read: each unit folds up from its header (remembered in this browser)
  const folded = new Set(store.get('csb:folded') || []);
  function staffSimple(by) {
    const units = GROUPS.map(([g]) => g);
    const allFolded = units.every(g => folded.has(g));
    let h = `<div class="csb-er">${topPc('HC', 'csb-nc-hc')}
      <div class="csb-er-bar"><button type="button" class="csb-er-all" data-fold="${allFolded ? 'open-all' : 'close-all'}">${allFolded ? 'Expand all' : 'Collapse all'}</button></div>`;
    GROUPS.forEach(([g, name]) => {
      const cr = UNIT_COORD[g], rows = by(g), shut = folded.has(g);
      const n = rows.length + (cr && staff[cr] ? 1 : 0);
      const lead = cr ? (staff[cr] ? `${esc(who(staff[cr]).n)}, ${cr === 'STC' ? 'ST' : cr}` : `No ${cr === 'STC' ? 'ST coordinator' : 'coordinator'}`) : '';
      h += `<div class="csb-er-unit${shut ? ' is-shut' : ''}"><h3><button type="button" class="csb-er-tog" data-fold="${g}" id="csb-fold-${g}" aria-expanded="${!shut}" aria-controls="csb-er-${g}">
          <span class="csb-er-name">${g === 'staff' ? 'Support staff' : name}</span><span class="csb-er-n">${n}</span>
          ${shut && lead ? `<small class="csb-er-lead">${lead}</small>` : ''}<i class="csb-er-chev" aria-hidden="true"></i></button></h3>
        <div class="csb-er-body" id="csb-er-${g}"${shut ? ' hidden' : ''}>`;
      if (cr) h += topPc(cr, 'csb-nc-coord');
      h += rows.map(({ x, i }) => nameCard(x.role, `data-setrole="${i}"`, x, i)).join('');
      if (!cr && !rows.length) h += `<p class="csb-unit-empty">No support staff yet.</p>`;
      h += '</div></div>';
    });
    return h + addCard() + '</div>';
  }
  // Game program: job on the left, dotted leader, name on the right (like a printed team program)
  function progRow(role, attrs, x, releaseKey, cls, dropKey) {
    const c = who(x);
    return `<div class="csb-gp-row ${cls || ''}"${dropKey ? ` data-drop="${dropKey}"` : ''}>
        <div class="csb-gp-job">${rolePick(role, attrs, COACH[x.id])}${alsoPick(role, x, releaseKey, c)}</div>
        <i class="csb-gp-dots" aria-hidden="true"></i>
        <b class="csb-gp-name">${esc(c.n)}${COACH[x.id] ? infoBtn(COACH[x.id]) : ''}</b>
        <button class="csb-x" data-release="${releaseKey}" aria-label="Release ${esc(c.n)}">×</button>
      </div>`;
  }
  const progTop = (r, cls) => staff[r] ? progRow(r, `data-move="${r}"`, staff[r], r, cls, r)
    : `<button type="button" class="csb-gp-row csb-gp-open ${cls || ''}" data-drop="${r}" data-act="find" data-role="${r}" aria-label="${esc(ROLE[r].n)}: open. Find a coach"><span class="csb-gp-job">${esc(ROLE[r].n)}</span><i class="csb-gp-dots" aria-hidden="true"></i><b class="csb-gp-name">+ Hire</b></button>`;
  function staffProgram(by) {
    const t = H[view.team];
    const hc = staff.HC ? who(staff.HC) : null;
    let h = `<div class="csb-gp"><div class="csb-gp-mast">
        ${t ? `<img src="${logo(view.team)}" alt="" onerror="this.remove()">` : ''}
        <div><small>${new Date().getFullYear()} coaching staff</small><h3>${t ? esc(t.full) : 'Your team'}</h3></div></div>
      <div class="csb-gp-hcline">${progTop('HC', 'csb-gp-hc')}</div><div class="csb-gp-cols">`;
    const unitBlock = (g, name) => {
      const cr = UNIT_COORD[g], rows = by(g);
      let b = `<section class="csb-gp-unit csb-gp-u-${g}"><h4>${name}</h4>`;
      if (cr) b += progTop(cr, 'csb-gp-coord');
      b += rows.map(({ x, i }) => progRow(x.role, `data-setrole="${i}"`, x, i)).join('');
      if (!cr && !rows.length) b += `<p class="csb-unit-empty">No support staff yet.</p>`;
      return b + '</section>';
    };
    h += `<div class="csb-gp-col">${unitBlock('off', 'Offense')}${unitBlock('st', 'Special teams')}</div>`;
    h += `<div class="csb-gp-col">${unitBlock('def', 'Defense')}${unitBlock('staff', 'Support staff')}</div></div>`;
    if (staff.slots.length < MAX_SLOTS) h += `<button type="button" class="csb-gp-add" data-drop="slot" data-act="find" data-role="">+ Add a coach</button>`;
    return h + '</div>';
  }
  function renderStaff() {
    const t = H[view.team];
    const n = filled();
    const order = staff.slots.map((x, i) => ({ x, i })).sort((a, b) => ROLE_ORDER[a.x.role] - ROLE_ORDER[b.x.role]);
    const by = g => order.filter(o => (ROLE[o.x.role] || {}).g === g);
    $('#csb-staff').classList.toggle('csb-layout-tabs', layout === 'tabs');
    $('#csb-staff').classList.toggle('csb-layout-simple', layout === 'simple');
    $('#csb-staff').classList.toggle('csb-layout-program', layout === 'program');
    let h = `<div class="csb-panel-head csb-staff-head">
        <h2>${t ? esc(t.full) : 'Your'} staff</h2>
        <span class="csb-count">${countLabel(n)}</span>
      </div>
      <div class="csb-rulebar"><span>${rulesOn ? (CFBM ? 'Realistic hiring on: college and NFL coaches can move to any college job (buyouts get paid)' : 'Realistic hiring on: NFL coaches only for a head coach or coordinator job (NFL rule); college coaches can take any job') : 'Realistic hiring off: anyone can be hired for any job'}</span>
        <button class="csb-rules${rulesOn ? ' on' : ''}" data-act="rules" aria-pressed="${rulesOn}" aria-label="NFL hiring rules"><i></i></button></div>
      <div class="csb-staff-body">`;
    if (layout === 'simple' || layout === 'program') {
      h += layout === 'simple' ? staffSimple(by) : staffProgram(by);
      if (n) h += `<button class="csb-finish-big" data-act="finish">Finish staff <span>See the full roster ›</span></button>`;
      h += '</div>';
      $('#csb-staff').innerHTML = h;
      $('#csb-count-m').textContent = n <= 25 ? `${n}/25` : `${n}`;
      return;
    }
    h += `<div class="csb-sec-label">Head coach</div>${topCard('HC', true)}`;
    if (layout === 'tabs') {
      h += staffTabs(by);
      if (n) h += `<button class="csb-finish-big" data-act="finish">Finish staff <span>See the full roster ›</span></button>`;
      h += '</div>';
      $('#csb-staff').innerHTML = h;
      $('#csb-count-m').textContent = n <= 25 ? `${n}/25` : `${n}`;
      return;
    }
    h += `
        <div class="csb-sec-label">Coordinators</div>
        <div class="csb-coords">${['OC', 'DC', 'STC'].map(r => topCard(r)).join('')}</div>
        <div class="csb-sec-label">Position & assistant coaches <span>${staff.slots.length}${staff.slots.length <= SLOTS ? '/' + SLOTS : ''}</span></div>`;
    GROUPS.forEach(([g, name]) => {
      const rows = by(g);
      if (!rows.length) return;
      h += `<div class="csb-grp"><div class="csb-grp-name">${name}</div><div class="csb-slots">${rows.map(({ x, i }) => {
        const c = who(x);
        return `<div class="csb-slot csb-small">
            <div class="csb-slot-top">${rolePick(x.role, `data-setrole="${i}"`, COACH[x.id])}<button class="csb-x" data-release="${i}" aria-label="Release ${esc(c.n)}">×</button></div>
            <b class="csb-name">${esc(c.n)}${COACH[x.id] ? infoBtn(COACH[x.id]) : ''}</b>
            ${alsoPick(x.role, x, i, c)}
          </div>`;
      }).join('')}</div></div>`;
    });
    const left = SLOTS - staff.slots.length;
    if (staff.slots.length < MAX_SLOTS) h += `<button type="button" class="csb-slot csb-open csb-addbar" data-drop="slot" data-act="find" data-role=""><span class="csb-open-txt">+ Add a coach</span><span class="csb-left">${left > 0 ? `${left} template spot${left === 1 ? '' : 's'} open · add as many as you want` : 'Add as many as you want'}</span></button>`;
    if (n) h += `<button class="csb-finish-big" data-act="finish">Finish staff <span>See the full roster ›</span></button>`;
    h += '</div>';
    $('#csb-staff').innerHTML = h;
    $('#csb-count-m').textContent = n <= 25 ? `${n}/25` : `${n}`;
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
    } else if (view.src === 'top') {
      f.innerHTML = '';                      // kept simple: just the names
    } else f.innerHTML = '<p class="csb-note">Coaches not on an NFL or college sideline right now, from all-time greats to coaches let go this season.</p>';
  }
  function bankRows() {
    const q = view.q.trim().toLowerCase();
    let list;
    if (view.src === 'top') {                 // the 20 head coach candidates (shown A to Z)
      list = topList();
      if (q) { const words = q.split(/\s+/); list = list.filter(c => words.every(w => c.key.includes(w))); }
      return { list, more: 0, search: false };
    }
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
  const TOPC = () => (D.hot && D.hot.top) || { list: [] };
  // Tom Pelissero's Rising Young Coaches lists (2027 names reported so far, plus his full 2026 list):
  // a boost in suggestions and the firm, and position coaches on it are treated as ready to step up
  const RISE_E = n => (D.hot && D.hot.rising && D.hot.rising.list[n]) || null;
  const RISE = n => (RISE_E(n) || {}).k || null;
  const RISE_PTS = { cand27: 30, cand26: 18, cand25: 10, watch27: 18, watch: 14, college: 14 };
  const riseText = (k, y) => {
    const yrs = (y || []).join(', ');
    return { cand27: 'On Tom Pelissero’s 2027 Rising Young Coaches list', cand26: 'A young head coach candidate on Tom Pelissero’s 2026 list',
      cand25: 'A young head coach candidate on Tom Pelissero’s 2025 list', watch27: 'On Tom Pelissero’s 2027 list of rising names to watch',
      watch: `On Tom Pelissero’s rising coaches to watch list (${yrs})`, college: `Named by Tom Pelissero among college coaches on the NFL radar (${yrs})` }[k] || '';
  };
  const riseWhy = n => { const e = RISE_E(n); return e ? riseText(e.k, e.y) : ''; };
  const riseHC = n => ['cand27', 'cand26', 'cand25'].includes(RISE(n));
  function topList() {
    const pick = n => Object.values(COACH).find(c => c.n === n && c.src === 'nfl') || Object.values(COACH).find(c => c.n === n && c.src === 'former') || Object.values(COACH).find(c => c.n === n);
    return TOPC().list.map(e => pick(e.n)).filter(Boolean);
  }
  // typing a team ("wake forest", "packers") offers a one-click jump to that team's whole staff
  function teamJumps(q) {
    const w = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!w.length || w.join(' ').length < 3) return '';
    const hit = s => w.every(x => s.toLowerCase().includes(x));
    const nfl = TEAMS.filter(([a]) => hit(T[a].full + ' ' + a)).map(([a]) => [`nfl:${a}`, T[a].full]);
    const cfb = D.cfb.filter(t => hit(t.t)).map(t => [`cfb:${t.t}`, school(t.t)]);
    const all = [...nfl, ...cfb].slice(0, 4);
    return all.length ? `<div class="csb-jumps">${all.map(([k, n]) => `<button type="button" class="csb-jump" data-goteam="${esc(k)}">See ${esc(n)}'s staff ›</button>`).join('')}</div>` : '';
  }
  function renderBank() {
    const { list, more, search } = bankRows();
    let head = '';
    if (view.src === 'top') {
      // plain list, A to Z: no ranks, no write-ups, just who he is and where he coaches
      const where = c => c.src === 'nfl' ? `${ROLE[c.r] ? ROLE[c.r].n : c.t}, ${T[c.team].full}` : c.src === 'cfb' ? `${c.t}, ${school(c.team)}` : (c.t || 'Former head coach').split(',')[0];
      const rows = [...list].sort((a, b) => a.n.split(' ').slice(-1)[0].localeCompare(b.n.split(' ').slice(-1)[0]) || a.n.localeCompare(b.n)).map(c => {
        const on = onStaff(c.id);
        const org = c.src === 'nfl' ? `<img src="${logo(c.team)}" alt="">` : c.src === 'cfb' && cfbLogo(c.team) ? `<img src="${cfbLogo(c.team)}" alt="" onerror="this.style.visibility='hidden'">` : `<i class="csb-mono csb-mono-f">★</i>`;
        return `<div class="csb-row csb-top-row${on ? ' is-on' : ''}" draggable="${on ? 'false' : 'true'}" data-coach="${esc(c.id)}" data-as="HC">
            <span class="csb-row-org">${org}</span>
            <span class="csb-row-main"><b>${esc(c.n)}</b><small>${esc(where(c))}</small></span>
            ${infoBtn(c)}${on ? '<span class="csb-on">✓ On staff</span>' : `<button class="csb-hire" data-hire="${esc(c.id)}" data-as="HC">Hire</button>`}
          </div>`;
      }).join('');
      $('#csb-list').innerHTML = `<div class="csb-list-head csb-list-head-s"><b>Top head coach candidates</b></div>` + (rows || '<p class="csb-note">No candidates match that search.</p>');
      return;
    }
    if (!search && view.src === 'nfl') {
      const t = T[view.nflTeam];
      head = `<div class="csb-list-head" style="--tc:${t.bg}"><img src="${logo(t.a)}" alt=""><b>${esc(t.full)}</b><span>${list.length} coaches</span></div>`;
    } else if (!search && view.src === 'cfb') {
      const tm = D.cfb.find(t => t.t === view.cfbTeam);
      head = `<div class="csb-list-head csb-list-head-c">${cfbLogo(tm.t) ? `<img src="${cfbLogo(tm.t)}" alt="" onerror="this.style.visibility='hidden'">` : `<i class="csb-mono">${esc(initials(tm.t))}</i>`}<b>${esc(tm.t)}</b><span>${esc(tm.c)}</span></div>${tm.vac ? '<p class="csb-vacant">Head coach job is open right now.</p>' : ''}`;
    } else if (search) head = teamJumps(view.q) + `<div class="csb-list-head csb-list-head-s"><b>${list.length + more} match${list.length + more === 1 ? '' : 'es'}</b><span>${view.src === 'nfl' ? 'all 32 NFL staffs' : view.src === 'cfb' ? 'FBS, plus FCS (Missouri Valley, Big Sky, Pioneer, Patriot, Ivy, Mercer) and top D2/D3 programs' : 'former coaches'}</span></div>`;
    const rows = list.map(c => {
      const on = onStaff(c.id);
      const tag = TOP.includes(c.r) ? `<em class="csb-tag">${c.r === 'STC' ? 'ST' : c.r}</em>` : '';
      return `<div class="csb-row${on ? ' is-on' : ''}" draggable="${on ? 'false' : 'true'}" data-coach="${esc(c.id)}">
          ${search ? `<span class="csb-row-org">${c.src === 'nfl' ? `<img src="${logo(c.team)}" alt="">` : c.src === 'cfb' ? (cfbLogo(c.team) ? `<img src="${cfbLogo(c.team)}" alt="" onerror="this.style.visibility='hidden'">` : `<i class="csb-mono">${esc(initials(c.team))}</i>`) : '<i class="csb-mono csb-mono-f">★</i>'}</span>` : ''}
          <span class="csb-row-main"><b>${esc(c.n)}</b>${tag}<small>${esc(c.t)}${search && c.src !== 'former' ? ' · ' + esc(c.src === 'nfl' ? c.team : school(c.team)) : ''}</small></span>
          ${infoBtn(c)}${on ? '<span class="csb-on">✓ On staff</span>' : `<button class="csb-hire" data-hire="${esc(c.id)}">Hire</button>`}
        </div>`;
    }).join('');
    $('#csb-list').innerHTML = head + (rows || '<p class="csb-note">No coaches match that search.</p>') + (more ? `<p class="csb-note">${more} more. Narrow the search to see them.</p>` : '');
  }

  function renderTeam() {
    const t = H[view.team];
    const R = document.body.style;     // the page body defines the defaults, so the team colors go there too
    R.setProperty('--team', t ? t.bg : '#1d1e1f');
    R.setProperty('--team2', t ? t.bg2 : '#d00000');
    // text on the team color, and a team color that reads on white
    R.setProperty('--team-ink', t && lum(t.bg) > .4 ? '#151516' : '#fff');
    R.setProperty('--team-acc', !t ? '#d00000' : contrast(t.bg, '#ffffff') >= 3 ? t.bg : contrast(t.bg2, '#ffffff') >= 3 ? t.bg2 : '#151516');
    document.body.classList.toggle('csb-themed', !!t);
    const wm = $('#csb-staff'); if (wm) wm.style.setProperty('--team-logo', t ? `url("${logo(t.a)}")` : 'none');
    $('#csb-team-logo').innerHTML = t ? darkImg(t.a) : `<span>${CFBM ? 'CFB' : 'NFL'}</span>`;
    $('#csb-teambar').classList.toggle('has-team', !!t);
    document.querySelector('[data-act="load-current"]').disabled = !t;
    fitTeamSelect();
  }
  // the team name shrinks until it fits its box ("Washington Commanders" on a laptop), never below a readable size
  const fitCanvas = document.createElement('canvas').getContext('2d');
  function fitTeamSelect() {
    const sel = $('#csb-team'), face = $('#csb-team-face'); if (!sel || !face || !sel.options.length) return;
    const text = (sel.options[sel.selectedIndex] || {}).text || '';
    face.textContent = text;
    face.style.fontSize = '';
    const cs = getComputedStyle(face);
    const room = face.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
    let size = parseFloat(cs.fontSize);
    const width = sz => { fitCanvas.font = `${cs.fontWeight} ${sz}px ${cs.fontFamily}`; return fitCanvas.measureText(cs.textTransform === 'uppercase' ? text.toUpperCase() : text).width + (parseFloat(cs.letterSpacing) || 0) * text.length; };
    while (size > 16 && width(size) > room) size -= 1;
    face.style.fontSize = size + 'px';
  }
  window.addEventListener('resize', () => fitTeamSelect());
  if (document.fonts) document.fonts.ready.then(() => fitTeamSelect());
  function render() { renderTeam(); renderStaff(); renderBank(); renderSuggest(); }

  // ---------- Coach info card ----------
  const infoBtn = c => `<button class="csb-info-btn" data-info="${esc(c.id)}" aria-label="Info on ${esc(c.n)}">Info</button>`;
  const WIKI_SUM = {};
  let lookupRecord;
  const recordFor = c => lookupRecord?.(c.n, curKey(c), c.t);
  const namesake = c => !!recordFor(c)?.ambiguous;
  function stints(c) { return recordFor(c)?.rows || []; }
  function openInfo(c) {
    if (!c) return;
    infoFor = c; infoFlip = false; renderInfo();
    lockPage(true);   // the page behind stays put while the card is up
    $('#csb-info').hidden = false;
    dlgOpen($('#csb-info'));
    loadInfoSummary(c);
  }
  function loadInfoSummary(c) {
    const page = HIST && !namesake(c) && HIST.pages[c.n];
    if (page && !WIKI_SUM[page]) {
      WIKI_SUM[page] = 'loading';
      fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.replace(/ /g, '_'))}`)
        .then(r => r.ok ? r.json() : null).then(j => { WIKI_SUM[page] = j && j.extract ? j.extract : 'none'; if (infoFor === c) renderInfo(); })
        .catch(() => { WIKI_SUM[page] = 'none'; if (infoFor === c) renderInfo(); });
    }
  }
  let infoFor = null;
  function renderInfo() {
    const c = infoFor; if (!c) return;
    const page = HIST && !namesake(c) && HIST.pages[c.n];
    const sum = page && WIKI_SUM[page];
    const hot = !namesake(c) && D.hot && D.hot.list[c.n];
    const side = sideOf(c);
    const facts = [];
    if (hot) facts.push((D.hot.why && D.hot.why[c.n]) || (hot === 'hc' ? 'On Sports Illustrated’s 2027 head coach candidate list' : 'On Sports Illustrated’s 2027 coordinator candidate list'));
    if (!namesake(c) && riseWhy(c.n)) facts.push(riseWhy(c.n));
    if (!namesake(c) && beenHC(c) && c.r !== 'HC') facts.push('Has been a head coach');
    if (side === 'O') facts.push('Offensive background'); else if (side === 'D') facts.push('Defensive background'); else if (side === 'S') facts.push('Special teams background');
    if (c.src === 'nfl' && NON_CALLERS.has(c.n)) facts.push(`Has the coordinator title but doesn’t call plays for the ${T[c.team].name}`);
    if (!namesake(c) && RETIRED.has(c.n)) facts.push('Retired or out of coaching; would take some convincing');
    // who on your staff he has worked with
    const mine = [...TOP.map(r => staff[r]), ...staff.slots].filter(Boolean).map(who).filter(a => a.n !== c.n);
    const ties = [];
    const ownTeam = c.src === HOME && c.team === view.team;
    mine.forEach(a => links(a, c).forEach(l => { if (!(ownTeam && / now$/.test(l.text))) ties.push(l.text); }));
    ties.splice(6);
    // what he could realistically be hired as here
    const mySide = sideOf(c);
    const can = ['HC', 'OC', 'DC', 'STC'].filter(r => canTake(c, r) && (r === 'HC' || !mySide || roleSide(r) === mySide || (mySide === 'S' && r === 'STC'))).map(r => ROLE[r].n);
    const why = view.team ? ['HC', 'OC', 'DC'].map(r => blockReason(c, r)).find(Boolean) : '';
    const list = stints(c);
    const color = c.src === 'nfl' ? T[c.team].bg : c.src === 'cfb' ? ((CFB_COLOR[c.team] || [])[0] || '#2b2e33') : '#151516';
    const photo = !namesake(c) && (c.src === 'nfl' || EXTRA_NAMES.has(c.n)) ? (PHOTOS[c.n] || '') : '';
    if (!photo && hasLocal(c)) loadLocalPhoto(c.n);
    const art = c.src === 'nfl' ? darkImg(c.team)
      : c.src === 'cfb' && cfbLogo(c.team) ? `<img src="${cfbLogo(c.team)}" alt="" onerror="this.remove()">` : '';
    const ini = c.n.split(' ').filter(w => /^[A-Z]/.test(w)).map(w => w[0]).join('').slice(0, 3);
    const team = c.src === 'former' ? 'Former coach' : fullTeam(c);
    const title = c.src === 'former' ? (ROLE[c.r] ? ROLE[c.r].n : '') : c.t;
    const stintLogo = k => {
      if (k.startsWith('NFL:')) { const a = k.slice(4); return T[a] ? `<img src="${logo(a)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<i></i>'; }
      const id = CFB_ID[k] || SCHOOL_ID()[school(k)];
      return id ? `<img src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/${id}.png&h=64&w=64" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<i></i>';
    };
    const record = recordFor(c);
    const years = record?.count || 0;
    const future = (record?.incoming || []).map(([k,a,,r]) => '<li><i></i><div><b>'+esc(k.startsWith('NFL:')?T[k.slice(4)]?.full||keyName(k):k)+'</b><small>'+esc(r||'Title unrecorded')+'</small></div><span>Listed '+a+'</span></li>').join('');
    const linkBar = (record?.links||[]).map(([label,url]) => '<a class="csb-tc-from" href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(label)+' →</a>').join('');
    const bio = !page ? '' : sum === 'loading' || !sum ? '<p class="csb-tc-muted">Loading…</p>' : sum === 'none' ? '' : `<p>${esc(sum)}</p>`;
    const keep = $('#csb-info-body').contains(document.activeElement) ? selectorFor(document.activeElement) : '';   // a re-render keeps focus where it was
    $('#csb-info-body').innerHTML = `
      <div class="csb-tc${infoFlip ? ' is-flipped' : ''}" style="--tc:${color}">
        <div class="csb-tc-inner">
          <section class="csb-tc-face csb-tc-front" aria-label="Coaching history">
            <div class="csb-tc-art${photo ? ' has-photo' : ''}">${photo ? `<img class="csb-tc-photo" src="${photo}" alt="" loading="lazy" onerror="this.remove()">` : ''}<span class="csb-tc-ini">${esc(ini)}</span>${art}</div>
            <div class="csb-tc-plate"><b id="csb-i-name">${esc(c.n)}</b><span>${esc(title)}${team && title ? ' · ' : ''}${esc(team)}</span></div>
            ${c.game?'<small style="padding:6px 12px 0">'+esc(CoachHistory.describe(c))+'</small>':''}
            <div class="csb-tc-head"><span>Coaching history</span>${years ? `<em>${years} season${years===1?'':'s'} listed</em>` : ''}</div>
            ${record ? `<ol class="csb-tc-car">${future}${list.map(([k,a,b,r])=>`<li>${stintLogo(k)}<div><b>${esc(CoachHistory.teamLabel(k,a,b,k.startsWith('NFL:')?T[k.slice(4)]?.full||keyName(k):k))}</b><small>${esc(r||'Title unrecorded')}</small></div><span>${a===b?a:a+'–'+b}</span></li>`).join('')}</ol>
            <small style="padding:4px 12px;font-size:12px">Roster ${esc(D.asof)} · ${esc(record.note)}</small>
            <div style="display:flex;flex-wrap:wrap">${linkBar}</div>` : '<p class="csb-tc-muted">Loading…</p>'}
          </section>
          <section class="csb-tc-face csb-tc-back" aria-label="About">
            <div class="csb-tc-head"><span>Scouting report</span></div>
            ${facts.length ? `<ul class="csb-tc-tags">${facts.map(f => `<li${/Illustrated|Bleacher/.test(f) ? ' class="hot"' : ''}>${esc(f)}</li>`).join('')}</ul>` : ''}
            ${bio}
            ${page && sum && sum !== 'loading' && sum !== 'none' ? `<a class="csb-i-src" href="https://en.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, '_'))}" target="_blank" rel="noopener">Read more on Wikipedia ›</a>` : ''}
            ${view.team && ties.length ? `<div class="csb-tc-sub">With your staff</div><p>${[...new Set(ties)].map(esc).join('<br>')}</p>` : ''}
            ${ownTeam ? `<div class="csb-tc-sub">Status</div><p>On the ${esc(H[view.team].name)} staff now.</p>` : view.team ? `<div class="csb-tc-sub">Could join the ${esc(H[view.team].name)} as</div><p>${can.length ? esc(can.join(', ')) : 'An assistant or position coach'}${why && can.length < 3 ? `<br><small>${esc(why)}.</small>` : ''}</p>` : ''}
          </section>
        </div>
        <button class="csb-tc-flip" data-act="info-flip">${infoFlip ? '↻ Flip to coaching history' : '↻ Flip to scouting report'}</button>
        <p class="csb-tc-hint">Tap the card to flip it</p>
      </div>`;
    if (keep) refocus($('#csb-info'), keep);
  }
  let infoFlip = false;
  let _sid = null;
  function SCHOOL_ID() {
    if (_sid && _sid.n === Object.keys(CFB_ID).length) return _sid.m;
    const m = {}; Object.entries(CFB_ID).forEach(([t, id]) => { m[school(t)] = id; });
    _sid = { n: Object.keys(CFB_ID).length, m }; return m;
  }
  function flipInfo() {
    infoFlip = !infoFlip;
    $('.csb-tc').classList.toggle('is-flipped', infoFlip);
    const card = $('.csb-info-card'); if (card && card.scrollTop) card.scrollTo({ top: 0, behavior: 'smooth' });   // each side starts at its top
    $('.csb-tc-flip').textContent = infoFlip ? '↻ Flip to coaching history' : '↻ Flip to scouting report';
  }
  // iPhones ignore overflow:hidden on the page, so pin the body in place and put it back where it was on close
  let lockY = null;
  function lockPage(on) {
    const h = document.documentElement, bs = document.body.style;
    if (on && lockY === null) {
      lockY = window.scrollY; h.classList.add('csb-lock');
      Object.assign(bs, { position: 'fixed', top: `-${lockY}px`, left: '0', right: '0', width: '100%' });
    } else if (!on && lockY !== null) {
      h.classList.remove('csb-lock');
      Object.assign(bs, { position: '', top: '', left: '', right: '', width: '' });
      window.scrollTo(0, lockY); lockY = null;
    }
  }
  function closeInfo() { $('#csb-info').hidden = true; infoFor = null; lockPage(false); dlgClose($('#csb-info')); }

  // ---------- Finished staff: a game-program style roster ----------
  const PROG_GROUPS = [['off', 'Offense'], ['def', 'Defense'], ['st', 'Special teams'], ['staff', 'Staff & support']];
  function fromLine(c) {
    if (!c) return '';
    if (c.src === HOME && c.team === view.team) return 'Retained';
    if (c.src === 'former') return 'Former coach';
    return `From ${c.src === 'nfl' ? T[c.team].full : school(c.team)}`;
  }
  // Keep the head-coach name to two lines max: shrink it until the longest
  // word fits the text column — never a mid-word break, never a third row.
  function fitProgramName() {
    const h = document.querySelector('.csb-ps-hc h2');
    if (!h) return;
    const box = h.parentElement;
    const words = h.textContent.trim().split(/\s+/);
    h.style.fontSize = '';
    h.style.whiteSpace = 'nowrap';
    let size = parseFloat(getComputedStyle(h).fontSize) || 16;
    const floor = 18;
    while (size > floor) {
      const widest = Math.max.apply(null, words.map(w => { h.textContent = w; return h.scrollWidth; }));
      if (widest <= box.clientWidth) break;
      size -= 1; h.style.fontSize = size + 'px';
    }
    h.textContent = words.join(' ');
    h.style.whiteSpace = '';
    while (size > floor && h.offsetHeight > size * .92 * 2 + 1) { size -= 1; h.style.fontSize = size + 'px'; }
  }
  window.addEventListener('resize', () => { const p = document.getElementById('csb-prog'); if (p && !p.hidden) fitProgramName(); });
  function openProgram(trigger) {
    if (!filled()) { toast('Hire at least one coach first'); return; }
    renderProgram();
    $('#csb-wiz').hidden = true;
    dlgClose($('#csb-wiz'), true);
    $('#csb-prog').hidden = false;
    document.body.classList.add('csb-wiz-on');
    $('.csb-prog-scroll').scrollTop = 0;
    fitProgramName();
    dlgOpen($('#csb-prog'), null, trigger);
  }
  function renderProgram() {
    const t = H[view.team];
    const hc = staff.HC ? who(staff.HC) : null;
    const hcPhoto = hc && (hc.src === 'nfl' || EXTRA_NAMES.has(hc.n)) ? (PHOTOS[hc.n] || '') : '';
    if (!hcPhoto && hasLocal(hc)) loadLocalPhoto(hc.n);
    const order = staff.slots.slice().sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
    const col = g => order.filter(x => (ROLE[x.role] || {}).g === g);
    const row = x => { const c = who(x), r = ROLE[x.role] ? jobOf(x, x.role) : x.role; return `<li><span title="${esc(r)}">${esc(r)}</span><i></i><b title="${esc(c.n)}">${esc(c.n)}</b></li>`; };
    const coord = r => { const x = staff[r]; const c = x && who(x);
      return `<div class="csb-pc${c ? '' : ' is-open'}"><span>${esc(jobOf(x, r))}</span><b>${c ? esc(c.n) : 'Open'}</b>${c ? `<small>${esc(fromLine(c))}</small>` : ''}</div>`; };
    const groups = PROG_GROUPS.map(([g, name]) => [name, col(g)]).filter(([, l]) => l.length);
    const yr = new Date().getMonth() >= 6 ? new Date().getFullYear() + 1 : new Date().getFullYear();
    $('#csb-prog-body').innerHTML = `
      <article class="csb-ps" style="--pc:${t ? t.bg : '#151516'};--pc2:${t ? t.bg2 : '#d00000'};--pink:${t && lum(t.bg) > .4 ? '#151516' : '#fff'};--pacc:${getComputedStyle(document.body).getPropertyValue('--team-acc') || '#d00000'}">
        <header class="csb-ps-hero">
          ${t ? darkImg(t.a, 'csb-ps-wm') : ''}
          <div class="csb-ps-top">
            ${t ? darkImg(t.a, 'csb-ps-logo') : ''}
            <div><span class="csb-ps-kicker">${yr} Coaching Staff</span><span class="csb-ps-team">${t ? esc(t.full) : 'My team'}</span></div>
          </div>
          <div class="csb-ps-hc">
            ${hcPhoto ? `<img class="csb-ps-hc-photo" src="${hcPhoto}" alt="">` : ''}
            <div>
              <span class="csb-ps-hc-label">Head Coach</span>
              <h2>${hc ? esc(hc.n) : 'Open'}</h2>
              ${hc ? `<small>${esc(fromLine(hc))}</small>` : ''}
            </div>
          </div>
        </header>
        <section class="csb-ps-coords">${['OC', 'DC', 'STC'].map(coord).join('')}</section>
        ${groups.length ? `<section class="csb-ps-cols">${groups.map(([name, l]) => `<div class="csb-ps-col"><h3>${name}</h3><ul>${l.map(row).join('')}</ul></div>`).join('')}</section>` : ''}
        <footer class="csb-ps-foot"><span>${filled()} coaches</span><span>Built at sethmitzel.com</span></footer>
      </article>`;
    if (!$('#csb-prog').hidden) fitProgramName();   // a re-render (the HC's photo arrived) keeps the name sized
  }
  // ---------- Share the finished staff: a picture sized for each platform + a link back here ----------
  const SHARE = {
    x:     { w: 1600, h: 900,  name: 'X',               kind: 'wide' },
    fb:    { w: 1200, h: 630,  name: 'Facebook',        kind: 'wide' },
    story: { w: 1080, h: 1920, name: 'Instagram Story', kind: 'tall' },
    snap:  { w: 1080, h: 1920, name: 'Snapchat',        kind: 'tall' },
    sms:   { w: 1080, h: 1350, name: 'Text message',    kind: 'card' },
  };
  const shareURL = src => {
    const u = new URL('https://sethmitzel.com/coaching-staff-builder.html');
    if (view.team) u.searchParams.set('team', view.team);
    u.searchParams.set('utm_source', src); u.searchParams.set('utm_medium', 'share'); u.searchParams.set('utm_campaign', 'staff');
    return u.toString();
  };
  function shareText() {
    const t = H[view.team], g = r => staff[r] ? who(staff[r]).n : null;
    const top = [['HC', g('HC')], ['OC', g('OC')], ['DC', g('DC')]].filter(x => x[1]).map(([r, n]) => `${r} ${n}`).join(' · ');
    return `My ${t ? t.full + ' ' : ''}coaching staff${top ? ': ' + top : ''}. Build yours:`;
  }
  const loadImg = src => new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  function fit(ctx, text, max, font, size, min) {   // shrink a line until it fits
    let s = size; ctx.font = font.replace('{s}', s);
    while (s > min && ctx.measureText(text).width > max) { s -= 2; ctx.font = font.replace('{s}', s); }
    if (ctx.measureText(text).width > max) { let t = text; while (t.length > 3 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; }
    return text;
  }
  async function drawShare(fmt) {
    const F = SHARE[fmt], W = F.w, H = F.h, t = H[view.team];
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    try { await document.fonts.ready; await Promise.all(['800 40px "Roboto Condensed"', '700 40px "Roboto Condensed"', '500 40px Roboto', '700 40px Roboto'].map(f => document.fonts.load(f))); } catch (e) { /* system fonts */ }
    const C = 'Roboto Condensed, Arial Narrow, Arial, sans-serif', B = 'Roboto, Arial, sans-serif';
    const pc = t ? t.bg : '#151516', pc2 = t ? t.bg2 : '#d00000', ink = t && lum(t.bg) > .4 ? '#151516' : '#ffffff';
    const lg = t ? await loadImg(logoDark(t.a)) || await loadImg(logo(t.a)) : null;
    const tall = F.kind === 'tall', wide = F.kind === 'wide';
    const hc = staff.HC ? who(staff.HC) : null;
    const hcName = hc ? hc.n : 'Open';
    // head coach cutout for the header: on the right, standing on the sheet edge
    // (wide + card formats only — tall formats have no room beside the name)
    let hcImg = null;
    if (hc && (hc.src === 'nfl' || EXTRA_NAMES.has(hc.n))) {
      if (hasLocal(hc)) await loadLocalPhoto(hc.n);    // just this one coach's cutout
      const hcSrc = PHOTOS[hc.n] || '';
      // data: URIs never taint a canvas and must NOT load with crossOrigin (a CORS-mode load of a data: URL fails in
      // some browsers); the local cutouts are same-origin files and the team CDN photos are cross-origin, and both
      // load with crossOrigin so the canvas stays exportable.
      if (hcSrc) hcImg = await new Promise(res => { const i = new Image(); if (!hcSrc.startsWith('data:')) i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = hcSrc; });
    }
    const pad = Math.round(W * (wide ? .045 : .07));
    // background: team gradient, stripes, logo watermark
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, pc); g.addColorStop(1, '#0c0c0d');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.save(); x.globalAlpha = .06; x.strokeStyle = '#fff'; x.lineWidth = 3;
    for (let i = -H; i < W; i += 26) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H, H); x.stroke(); }
    x.restore();
    if (lg) { x.save(); x.globalAlpha = .12; const s = tall ? W * 1.05 : H * 1.25; x.drawImage(lg, W - s * .72, (tall ? H * .02 : -s * .12), s, s); x.restore(); }
    // header
    const headerTop = pad + (tall ? 70 : 10);
    let y = headerTop;
    const kick = `${new Date().getMonth() >= 6 ? new Date().getFullYear() + 1 : new Date().getFullYear()} COACHING STAFF`;
    if (lg) x.drawImage(lg, pad, y - 6, tall ? 120 : 84, tall ? 120 : 84);
    const lx = pad + (lg ? (tall ? 140 : 100) : 0);
    x.fillStyle = ink; x.globalAlpha = .82; x.font = `700 ${tall ? 32 : 26}px ${C}`; x.fillText(kick.split('').join(String.fromCharCode(8202)), lx, y + (tall ? 38 : 28)); x.globalAlpha = 1;
    x.font = `800 ${tall ? 52 : 40}px ${C}`; x.fillText(fit(x, (t ? t.full : 'My team').toUpperCase(), W - lx - pad, `800 {s}px ${C}`, tall ? 52 : 40, 26), lx, y + (tall ? 96 : 72));
    y += tall ? 210 : 130;
    // head coach band
    x.fillStyle = pc2; const lbl = 'HEAD COACH'; x.font = `800 ${tall ? 34 : 26}px ${C}`;
    const lw = x.measureText(lbl).width + 28; x.fillRect(pad, y, lw, tall ? 52 : 40);
    x.fillStyle = lum(pc2) > .45 ? '#151516' : '#fff'; x.fillText(lbl, pad + 14, y + (tall ? 38 : 30));
    y += tall ? 70 : 52;
    x.fillStyle = ink; const big = tall ? 150 : 112;
    // leave room for the cutout (estimated: full header height, top near the canvas top)
    const hcPhotoW = (hcImg && !tall) ? Math.round((tall ? 210 : 130) + (tall ? 70 : 52) + big * .95 + (tall ? 50 : 34) + headerTop - 12) : 0;
    const hcTxt = fit(x, hcName.toUpperCase(), W - pad * 2 - (hcPhotoW ? hcPhotoW + 24 : 0), `800 {s}px ${C}`, big, 60);
    const hs = parseInt((x.font.match(/(\d+)px/) || [0, big])[1], 10);
    x.fillText(hcTxt, pad - 4, y + hs * .86);
    y += hs * .95 + (tall ? 50 : 34);
    // cutout: bigger than the header, bottom on the sheet edge, centered in the
    // gap between the end of the name and the right edge
    if (hcImg && !tall) {
      x.font = `800 ${hs}px ${C}`;
      const nameEnd = pad - 4 + x.measureText(hcTxt).width;
      const availL = nameEnd + 40, availR = W - pad;
      const pw = Math.min(y - 12, availR - availL);
      if (pw >= 60) { const px = availL + Math.max(0, (availR - availL - pw) / 2); x.drawImage(hcImg, px, y - pw, pw, pw); }
    }
    // white sheet with coordinators + staff
    const sheetY = y, sheetH = H - y - (tall ? 190 : wide ? 74 : 130);
    x.fillStyle = '#fff'; x.fillRect(pad, sheetY, W - pad * 2, sheetH);
    x.fillStyle = pc2; x.fillRect(pad, sheetY, W - pad * 2, 8);
    const coords = [['OC', 'OFFENSIVE COORDINATOR'], ['DC', 'DEFENSIVE COORDINATOR'], ['STC', 'SPECIAL TEAMS COORD.']];
    const cw = (W - pad * 2) / 3, cy = sheetY + (tall ? 60 : 46), acc = contrast(pc, '#ffffff') >= 3 ? pc : contrast(pc2, '#ffffff') >= 3 ? pc2 : '#151516';
    coords.forEach(([r, l], i) => {
      const cx = pad + cw * i + (tall ? 30 : 24), cmax = cw - (tall ? 50 : 40);
      x.fillStyle = acc; x.font = `800 ${tall ? 24 : 18}px ${C}`; x.fillText(fit(x, l, cmax, `800 {s}px ${C}`, tall ? 24 : 18, 12), cx, cy);
      x.fillStyle = staff[r] ? '#151516' : '#b5b7ba'; x.font = `800 ${tall ? 38 : 30}px ${C}`;
      x.fillText(fit(x, (staff[r] ? who(staff[r]).n : 'Open').toUpperCase(), cmax, `800 {s}px ${C}`, tall ? 40 : 32, 18), cx, cy + (tall ? 50 : 40));
      if (i) { x.fillStyle = '#e3e4e6'; x.fillRect(pad + cw * i, sheetY + 24, 2, tall ? 86 : 66); }
    });
    // position + assistant coaches, in columns, as many as fit
    const order = staff.slots.slice().sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
    const divY = cy + (tall ? 78 : 62); x.fillStyle = '#e3e4e6'; x.fillRect(pad + 20, divY, W - pad * 2 - 40, 2);
    const top = divY + (tall ? 18 : 12);
    const stacked = !wide;                    // vertical formats: role above the name, nothing cut off
    const cols = wide ? 3 : 2;
    const lineH = wide ? 34 : Math.max(tall ? 66 : 58, Math.min(tall ? 92 : 80, (sheetY + sheetH - top - 16) / Math.max(1, Math.ceil(order.length / cols))));
    const maxRows = Math.max(0, Math.floor((sheetY + sheetH - top - 16) / lineH));
    const cap = maxRows * cols, list = order.length > cap ? order.slice(0, Math.max(0, cap - 1)) : order;
    const shown = list.length + (order.length > list.length ? 1 : 0);
    const rows = Math.max(1, Math.min(maxRows, Math.ceil(shown / cols)));     // balanced columns
    const colW = (W - pad * 2 - 40) / cols;
    const nameS = tall ? 28 : wide ? 19 : 24, roleS = tall ? 22 : wide ? 15 : 19;   // one size everywhere; trim instead of shrinking
    list.forEach((s2, i) => {
      const col = Math.floor(i / rows), row = i % rows, cx = pad + 20 + col * colW, ly = top + row * lineH + lineH * .62;
      const role = ROLE[s2.role] ? jobOf(s2, s2.role) : s2.role, nm = who(s2).n;
      if (stacked) {
        const ry = top + row * lineH + lineH * .38, ny = ry + (tall ? 38 : 32), mw = colW - 30;
        x.fillStyle = acc; x.font = `700 ${tall ? 21 : 18}px ${C}`; x.fillText(fit(x, role.toUpperCase(), mw, `700 {s}px ${C}`, tall ? 21 : 18, tall ? 15 : 14), cx, ry);
        x.fillStyle = '#151516'; x.font = `700 ${tall ? 32 : 27}px ${B}`; x.fillText(fit(x, nm, mw, `700 {s}px ${B}`, tall ? 32 : 27, tall ? 32 : 27), cx, ny);
        if (row < rows - 1) { x.fillStyle = '#eeeff0'; x.fillRect(cx, top + (row + 1) * lineH, colW - 30, 1); }
        return;
      }
      x.font = `700 ${nameS}px ${B}`; const nmT = fit(x, nm, colW * .56, `700 {s}px ${B}`, nameS, nameS);
      const nw = x.measureText(nmT).width; x.fillStyle = '#151516'; x.fillText(nmT, cx + colW - 26 - nw, ly);
      x.fillStyle = '#5c5f63'; x.font = `500 ${roleS}px ${B}`;
      x.fillText(fit(x, role, colW - nw - 50, `500 {s}px ${B}`, roleS, roleS), cx, ly);
    });
    if (order.length > list.length) { x.fillStyle = acc; x.font = `800 ${tall ? 26 : wide ? 18 : 22}px ${C}`;
      const i = list.length, col = Math.floor(i / rows), row = i % rows; x.fillText(`+ ${order.length - list.length} MORE COACHES`, pad + 20 + col * colW, top + row * lineH + lineH * .62); }
    // footer: call to action
    const fy = H - (tall ? 120 : wide ? 26 : 70);
    x.fillStyle = ink; x.font = `800 ${tall ? 46 : wide ? 30 : 38}px ${C}`;
    const cta = 'BUILD YOUR STAFF AT SETHMITZEL.COM'; const cw2 = x.measureText(cta).width;
    x.fillText(cta, tall || F.kind === 'card' ? (W - cw2) / 2 : W - pad - cw2, fy);
    if (!tall && F.kind !== 'card') { x.globalAlpha = .75; x.font = `700 ${wide ? 22 : 26}px ${C}`; x.fillText(`${filled()} COACHES`, pad, fy); x.globalAlpha = 1; }
    else { x.globalAlpha = .7; x.font = `700 ${tall ? 28 : 24}px ${C}`; const sub = `${filled()} coaches · NFL Coaching Staff Builder`.toUpperCase(); x.fillText(sub, (W - x.measureText(sub).width) / 2, fy + (tall ? 50 : 40)); x.globalAlpha = 1; }
    return cv;
  }
  const toBlob = cv => new Promise(res => { try { cv.toBlob(b => res(b), 'image/png'); } catch (e) { res(null); } });
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  async function doShare(fmt) {
    const isSave = fmt === 'save';
    const F = SHARE[isSave ? 'x' : fmt];
    const prev = $('#csb-share-prev');
    prev.hidden = false; prev.innerHTML = '<p class="csb-share-busy">Making your picture…</p>';
    const cv = await drawShare(isSave ? 'x' : fmt);
    const blob = await toBlob(cv);
    const team = (H[view.team] ? H[view.team].name : 'my').toLowerCase().replace(/\s+/g, '-');
    const file = blob && new File([blob], `${team}-coaching-staff-${isSave ? 'wide' : fmt}.png`, { type: 'image/png' });
    const url = shareURL(isSave ? 'download' : fmt), text = shareText();
    const img = blob ? URL.createObjectURL(blob) : cv.toDataURL('image/png');
    const sizes = isSave ? `<div class="csb-share-dl">${Object.entries({ x: 'Wide 16:9', story: 'Story 9:16', sms: 'Portrait 4:5', fb: 'Link 1.91:1' }).map(([k, l]) => `<button class="csb-btn csb-btn-line" data-share-dl="${k}">${l}</button>`).join('')}</div>` : '';
    prev.innerHTML = `<div class="csb-share-img is-${F.kind}"><img src="${img}" alt="Your staff, sized for ${F.name}"></div>${sizes}
      <p class="csb-share-note" id="csb-share-note"></p>`;
    const note = m => { const n = $('#csb-share-note'); if (n) n.textContent = m; };
    if (isSave) { if (blob) download(blob, file.name); note('Saved the wide picture. Pick another size above if you need it.'); return; }
    // phones: the system share sheet takes the picture straight to the app
    const canFiles = file && navigator.canShare && navigator.canShare({ files: [file] });
    if (canFiles && (fmt === 'story' || fmt === 'snap' || fmt === 'sms' || matchMedia('(pointer: coarse)').matches)) {
      try {
        await navigator.share(fmt === 'story' || fmt === 'snap' ? { files: [file] } : { files: [file], text: `${text} ${url}` });
        note(fmt === 'story' ? 'Pick Instagram, then Story.' : fmt === 'snap' ? 'Pick Snapchat to post it.' : 'Shared.');
        return;
      } catch (e) { if (e && e.name === 'AbortError') { note(''); return; } }
    }
    // computers (or no share sheet): save the picture and open the platform with the link filled in
    if (blob) download(blob, file.name);
    const enc = encodeURIComponent;
    if (fmt === 'x') { window.open(`https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`, '_blank', 'noopener'); note('Picture saved. Attach it to the post that just opened; the link is already in it.'); }
    else if (fmt === 'fb') { window.open(`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, '_blank', 'noopener'); note('Picture saved. Facebook opened with your link; add the picture to your post.'); }
    else if (fmt === 'sms') { location.href = `sms:?&body=${enc(`${text} ${url}`)}`; note('Picture saved. Add it to your message.'); }
    else { try { await navigator.clipboard.writeText(url); } catch (e) { /* no clipboard */ } note(`Picture saved for ${F.name}. Post it from your phone; the link to build a staff is copied.`); }
  }
  async function downloadSize(k) { const cv = await drawShare(k); const b = await toBlob(cv); if (b) download(b, `${(H[view.team] ? H[view.team].name : 'my').toLowerCase().replace(/\s+/g, '-')}-coaching-staff-${k}.png`); }
  // ---------- Settings ----------
  function renderSettings() {
    document.querySelectorAll('#csb-settings [data-layout]').forEach(b => { const on = b.dataset.layout === layout; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  }
  function openSettings() { renderSettings(); $('#csb-settings').hidden = false; dlgOpen($('#csb-settings'), document.querySelector('#csb-settings [data-layout].on')); }
  function closeSettings() { $('#csb-settings').hidden = true; dlgClose($('#csb-settings')); }
  function setLayout(k) {
    if (!LAYOUTS[k]) return;
    layout = k; store.set('csb:layout', k); renderSettings(); renderStaff();
    toast(`Layout: ${LAYOUTS[k]}`);
  }
  const openShare = () => { $('#csb-share-prev').hidden = true; $('#csb-share').hidden = false; dlgOpen($('#csb-share')); };
  const closeShare = () => { $('#csb-share').hidden = true; dlgClose($('#csb-share')); };

  function closeProgram() { $('#csb-prog').hidden = true; document.body.classList.remove('csb-wiz-on'); dlgClose($('#csb-prog')); }

  // ---------- Hire modal ----------
  function openHire(c, role) {
    pending = c;
    let def = role || c.r || 'OA';
    if (!canHireByHand(c, def) && !bumpFor(c, def)) def = targetRole(c) || D.roles.map(r => r.k).filter(k => canHireByHand(c, k)).sort((a, b) => lvl(a) - lvl(b))[0] || def;
    $('#csb-m-who').innerHTML = `<b id="csb-m-name">${esc(c.n)}${infoBtn(c)}</b><span class="csb-from">${origin(c)}</span>`;
    $('#csb-m-role').outerHTML = roleSelect(def, 'id="csb-m-role"', { coach: c, bump: true });
    alsoField(bumpFor(c, def));
    updNote();
    $('#csb-modal').hidden = false;
    dlgOpen($('#csb-modal'), $('#csb-m-role'));
  }
  // the hire modal's second-title menu follows the job picked above it
  function alsoField(pick) {
    const r = $('#csb-m-role').value, opts = alsoOptions(r), box = $('#csb-m-also-box');
    box.hidden = !opts.length;
    const cur = pick != null ? pick : ($('#csb-m-also') ? $('#csb-m-also').value : '');
    const need = pending && bumpFor(pending, r);
    $('#csb-m-also').innerHTML = (need ? '' : '<option value="">None</option>') + opts.map(k => {
      const no = pending && need && blockReason(pending, r, false, k);
      return `<option value="${k}"${k === (opts.includes(cur) ? cur : need) ? ' selected' : ''}${no ? ' disabled' : ''}>${esc(ROLE[k].n)}</option>`;
    }).join('');
  }
  function updNote() {
    const r = $('#csb-m-role').value;
    let n = '';
    const c = pending;
    const also = $('#csb-m-also-box').hidden ? '' : $('#csb-m-also').value;
    const no = c && blockReason(c, r, false, also);
    $('[data-act="confirm-hire"]').disabled = !!no;
    const rule = rulesOn && moveNote(c);
    if (rule) { $('#csb-m-rule').textContent = rule; $('#csb-m-rule').hidden = false; }
    else $('#csb-m-rule').hidden = true;
    if (no) n = no + '.';
    else if (c && also && blockReason(c, r) && !blockReason(c, r, false, also)) n = `As ${titleOf(r, also).toLowerCase()} it’s a promotion, so the ${T[c.team].name} can’t block it.`;
    else if (TOP.includes(r) && staff[r]) n = `Replaces ${who(staff[r]).n} as ${titleOf(r, also)}.`;
    else if (!TOP.includes(r) && staff.slots.length >= MAX_SLOTS) n = 'That’s a big staff. Release someone first, or hire him as head coach or a coordinator.';
    else if (!TOP.includes(r)) n = staff.slots.length < SLOTS ? `${SLOTS - staff.slots.length} template spots left; you can add more past that.` : `He’ll be coach number ${filled() + 1} on your staff.`;
    $('#csb-m-note').textContent = n;
  }
  const closeHire = () => { $('#csb-modal').hidden = true; pending = null; dlgClose($('#csb-modal')); };

  let toastT;
  function toast(msg) {
    const el = $('#csb-toast');
    el.textContent = msg; el.classList.add('show'); el.classList.remove('has-act');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600);
  }
  function toastAction(msg, label, fn) {
    const el = $('#csb-toast');
    el.innerHTML = `<span>${esc(msg)}</span><button type="button" class="csb-toast-btn">${esc(label)}</button>`;
    el.classList.add('show', 'has-act');
    el.querySelector('button').onclick = () => { el.classList.remove('show', 'has-act'); fn(); };
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show', 'has-act'), 9000);
  }
  function arm(btn, name, label, fn) {
    if (armed[name]) { clearTimeout(armed[name].t); btn.textContent = armed[name].txt; delete armed[name]; fn(); return; }
    armed[name] = { txt: btn.textContent, t: setTimeout(() => { btn.textContent = armed[name].txt; delete armed[name]; }, 3000) };
    btn.textContent = label;
  }
  function staffText() {
    const t = H[view.team];
    const L = [`${t ? t.full : 'My'} coaching staff (${filled()} coaches)`];
    TOP.forEach(r => staff[r] && L.push(`${jobOf(staff[r], r)}: ${who(staff[r]).n}`));
    staff.slots.slice().sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]).forEach(x => L.push(`${jobOf(x, x.role)}: ${who(x).n}`));
    return L.join('\n');
  }
  function showPane(p) {
    view.pane = p;
    document.querySelectorAll('#csb-mtabs button').forEach(b => b.classList.toggle('on', b.dataset.pane === p));
    $('#csb').dataset.pane = p;
  }

  // the address bar follows the team: ?team=PIT, replaced in place (no new history entries); other params stay
  function syncURL() {
    try {
      const u = new URL(location.href);
      if (view.team) u.searchParams.set('team', view.team); else u.searchParams.delete('team');
      if (u.href !== location.href) history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch (e) { /* file:// or an old browser: the page still works, the URL just doesn't update */ }
  }

  // ---------- Events ----------
  function bind() {
    $('#csb-team').addEventListener('change', e => {
      view.team = e.target.value;
      if (view.team) if (!CFBM) view.nflTeam = view.team;
      load(); store.set('csb:team', view.team); renderFilter(); render(); syncURL();
    });
    document.addEventListener('click', e => {
      const el = e.target.closest('button, [data-act], [data-hire], .csb-row');
      if (!el) return;
      if (el.dataset.info) { openInfo(COACH[el.dataset.info]); return; }
      if (el.dataset.act === 'info-close') { closeInfo(); return; }
      if (el.dataset.act === 'finish') {
        const inWiz = $('#csb-wiz') && !$('#csb-wiz').hidden && $('#csb-wiz').contains(el);
        // from the firm's last step, closing the firm hands back the button that opened it; that one gets focus after the program
        const trig = inWiz && DLG.length ? DLG[DLG.length - 1].from : el;
        if (inWiz) { $('#csb-wiz').hidden = true; document.body.classList.remove('csb-wiz-on'); store.set('csb:started', Date.now()); dlgClose($('#csb-wiz'), true); }
        render(); openProgram(trig); return;
      }
      if (el.dataset.act === 'prog-close') { closeProgram(); return; }
      if (el.dataset.act === 'prog-print') { window.print(); return; }
      if (el.dataset.act === 'prog-copy') { copy(staffText()); return; }
      if (el.dataset.act === 'settings') { openSettings(); return; }
      if (el.dataset.act === 'settings-close') { closeSettings(); return; }
      if (el.dataset.layout) { setLayout(el.dataset.layout); return; }
      if (el.dataset.fold) {
        const f = el.dataset.fold, units = GROUPS.map(([g]) => g);
        if (f === 'close-all') units.forEach(g => folded.add(g));
        else if (f === 'open-all') folded.clear();
        else if (folded.has(f)) folded.delete(f); else folded.add(f);
        store.set('csb:folded', [...folded]); renderStaff();
        const back = document.querySelector(f.endsWith('-all') ? '.csb-er-all' : `#csb-fold-${f}`); if (back) back.focus({ preventScroll: true });
        return;
      }
      if (el.dataset.unit) { unit = el.dataset.unit; store.set('csb:unit', unit); renderStaff(); const t = document.querySelector(`#csb-unit-${unit}`); if (t) t.focus({ preventScroll: true }); return; }
      if (el.dataset.act === 'share-open') { openShare(); return; }
      if (el.dataset.act === 'share-close') { closeShare(); return; }
      if (el.dataset.share) { doShare(el.dataset.share); return; }
      if (el.dataset.shareDl) { downloadSize(el.dataset.shareDl); return; }
      if (el.dataset.act === 'info-flip') { flipInfo(); return; }
      if (el.dataset.src) { view.src = el.dataset.src; view.q = ''; $('#csb-q').value = ''; document.querySelectorAll('#csb-src button').forEach(b => b.classList.toggle('on', b === el)); renderFilter(); renderBank(); return; }
      if (el.dataset.goteam) {
        const [kind, ...rest] = el.dataset.goteam.split(':'), t = rest.join(':');
        view.src = kind; view.q = ''; $('#csb-q').value = '';
        if (kind === 'nfl') view.nflTeam = t; else { view.conf = 'All'; view.cfbTeam = t; }
        document.querySelectorAll('#csb-src button').forEach(b => b.classList.toggle('on', b.dataset.src === kind));
        renderFilter(); renderBank(); return;
      }
      if (el.dataset.nfl) { view.nflTeam = el.dataset.nfl; view.q = ''; $('#csb-q').value = ''; renderFilter(); renderBank(); return; }
      if (el.dataset.pane && el.closest('#csb-mtabs')) { showPane(el.dataset.pane); return; }
      if (el.dataset.hire) { openHire(COACH[el.dataset.hire], el.dataset.as); return; }
      if (el.dataset.release != null) { release(el.dataset.release); return; }
      const act = el.dataset.act;
      if (act === 'acct' || act === 'acct-close' || act === 'acct-out') return;
      if (act === 'close-modal') { closeHire(); return; }
      if (act === 'confirm-hire') { if (pending && hire(pending, $('#csb-m-role').value, $('#csb-m-also-box').hidden ? '' : $('#csb-m-also').value)) closeHire(); return; }
      if (act === 'rules') { rulesOn = !rulesOn; store.set('csb:rules', rulesOn); render(); toast(rulesOn ? 'Realistic hiring on' : 'Realistic hiring off: anyone can be hired for anything'); return; }
      if (el.dataset.skip) {
        const k = skipped(); k.add(el.dataset.skip); store.set(dismissKey(), [...k]);
        const i = sugShown.indexOf(el.dataset.skip);
        if (i >= 0) { sugShown.splice(i, 1, ...[]); sugSeen.add(el.dataset.skip); }
        const { list } = suggestions();
        const repl = list.find(x => !sugShown.includes(x.c.id) && !sugSeen.has(x.c.id)) || list.find(x => !sugShown.includes(x.c.id));
        if (i >= 0 && repl) sugShown.splice(i, 0, repl.c.id);
        renderSuggest(); return;
      }
      if (el.dataset.sugbase) {
        const r = el.dataset.sugbase;
        if (sugBase.has(r)) sugBase.delete(r); else sugBase.add(r);
        store.set('csb:sugBase', [...sugBase]); sugShown = []; sugSeen.clear(); renderSuggest(); return;
      }
      if (act === 'sug-more') { sugShown.forEach(id => sugSeen.add(id)); sugShown = []; renderSuggest(); return; }
      if (act === 'find') { findFor(el.dataset.role); return; }
      if (act === 'load-current') { if (!view.team) { toast(CFBM ? 'Pick a program first' : 'Pick an NFL team first'); $('#csb-team').focus(); return; } if (filled()) arm(el, 'load', 'Tap again to replace your staff', loadCurrent); else loadCurrent(); return; }
      if (act === 'clear') { if (!filled()) { toast('Your staff is already empty'); return; } arm(el, 'clear', 'Tap again to clear', () => { staff = blank(); save(); render(); toast('Staff cleared'); }); return; }
      if (act === 'copy') { copy(staffText()); return; }
      if (el.classList.contains('csb-row') && !el.classList.contains('is-on') && !e.target.closest('select, a')) openHire(COACH[el.dataset.coach], el.dataset.as);
    });
    $('#csb-modal').addEventListener('click', e => { if (e.target.id === 'csb-modal') closeHire(); });
    $('#csb-share').addEventListener('click', e => { if (e.target.id === 'csb-share') closeShare(); });
    $('#csb-settings').addEventListener('click', e => { if (e.target.id === 'csb-settings') closeSettings(); });
    // unit tabs: arrow keys move between tabs (standard tablist keys); layout choices: arrows move between options
    document.addEventListener('keydown', e => {
      const tab = e.target.closest && e.target.closest('.csb-unit-tab');
      if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        const ks = GROUPS.map(([g]) => g), i = ks.indexOf(unit);
        unit = e.key === 'Home' ? ks[0] : e.key === 'End' ? ks[ks.length - 1] : ks[(i + (e.key === 'ArrowRight' ? 1 : -1) + ks.length) % ks.length];
        store.set('csb:unit', unit); renderStaff();
        const t = document.querySelector(`#csb-unit-${unit}`); if (t) t.focus({ preventScroll: true });
      }
      const opt = e.target.closest && e.target.closest('#csb-settings [data-layout]');
      if (opt && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const ks = Object.keys(LAYOUTS), i = ks.indexOf(opt.dataset.layout);
        const k = ks[(i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + ks.length) % ks.length];
        setLayout(k); document.querySelector(`#csb-settings [data-layout="${k}"]`).focus();
      }
    });
    $('#csb-info').addEventListener('click', e => {
      if (e.target.id === 'csb-info') { closeInfo(); return; }
      if (e.target.closest('.csb-tc-inner') && !e.target.closest('a, button')) flipInfo();
    });
    // Escape closes the top dialog only, never two stacked ones at once
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !DLG.length) return;
      const top = DLG[DLG.length - 1].el.id;
      e.preventDefault();
      if (top === 'csb-share') closeShare();
      else if (top === 'csb-settings') closeSettings();
      else if (top === 'csb-info') closeInfo();
      else if (top === 'csb-modal') closeHire();
      else if (top === 'csb-acct') { acct.open = false; renderAcct(); }
      else if (top === 'csb-prog') closeProgram();
      else if (top === 'csb-wiz') { wizClose(); render(); }
    });
    document.addEventListener('change', e => {
      const s = e.target;
      if (s.id === 'csb-m-role') { alsoField(); updNote(); }
      else if (s.id === 'csb-conf') { view.conf = s.value; renderFilter(); renderBank(); }
      else if (s.id === 'csb-school') { view.cfbTeam = s.value; renderBank(); }
      else if (s.dataset.also != null) setAlso(s.dataset.also, s.value);
      else if (s.id === 'csb-m-also') updNote();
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
      if (TOP.includes(r) && canHireByHand(c, r)) hire(c, r);
      else if (TOP.includes(r)) openHire(c, r);
      else openHire(c, TOP.includes(c.r) ? null : c.r);
    });
  }
  // an open staff spot: jump to the coach bank, filtered to that job (the role name in the search box)
  function findFor(role) {
    showPane('bank');
    const q = $('#csb-q');
    const want = role && ROLE[role] ? ROLE[role].n.toLowerCase() : '';
    q.value = want; view.q = want;
    if (view.src === 'top') { view.src = 'nfl'; document.querySelectorAll('#csb-src button').forEach(b => b.classList.toggle('on', b.dataset.src === 'nfl')); renderFilter(); }
    renderBank();
    q.focus({ preventScroll: true });
    if (want) q.select();
    $('#csb-bank').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function copy(text) {
    const done = () => toast('Staff copied. Paste it anywhere.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallback(text, done));
    else fallback(text, done);
  }
  function fallback(text, done) {
    const t = document.createElement('textarea'); t.value = text;
    (DLG.length ? DLG[DLG.length - 1].el : document.body).appendChild(t); t.select();   // inside an open dialog, so focus stays in it
    try { document.execCommand('copy'); done(); } catch (e) { toast('Could not copy on this browser'); }
    t.remove();
  }

  // ---------- Suggested coaches ----------
  // Only real, checkable links: coaches on the same staff right now, or coaches whose Wikipedia coaching
  // careers put them on the same team in the same seasons. Anyone else shown is labeled as a top candidate
  // from a published list, never as a connection.
  let HIST = null, sugPage = 0, sugSig = '', sugShown = [];
  const sugSeen = new Set();
  const dismissKey = () => 'csb:skip:' + (view.team || 'none');
  const skipped = () => new Set(store.get(dismissKey()) || []);
  const curKey = c => c.src === 'nfl' ? 'NFL:' + c.team : c.src === 'cfb' ? c.team : null;
  const keyName = k => k === 'NFL:WAS' ? 'Washington' : k.startsWith('NFL:') ? (T[k.slice(4)] ? T[k.slice(4)].full : k.slice(4)) : school(k);
  const yrs = (a, b) => a === b ? String(a) : `${a}–${String(b).slice(-2)}`;
  function stops(c) {
    const out = [];
    const car = recordFor(c)?.rows.slice().reverse();
    if (car) car.forEach(([k, a, b, role]) => { if (!/offseason/i.test(role) && !/coach|coordinator|assistant|graduate/i.test(k)) out.push([k, a, b]); });
    const ck = curKey(c);
    if (ck && !lookupRecord) out.push([ck, CoachHistory.yearOf(D), CoachHistory.yearOf(D)]);
    // merge back-to-back or overlapping years at the same place (2016–18 + 2019–23 -> 2016–23)
    out.sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]);
    const m = [];
    out.forEach(s => { const l = m[m.length - 1]; if (l && l[0] === s[0] && s[1] <= l[2] + 1) l[2] = Math.max(l[2], s[2]); else m.push(s.slice()); });
    return m;
  }
  function links(anchor, c) {
    const found = [];
    const sameNow = !recordFor(anchor)?.next && !recordFor(c)?.next && anchor.src !== 'former' && anchor.src === c.src && anchor.team === c.team;
    if (sameNow) found.push({ score: 60, text: `On the ${c.src === 'nfl' ? T[c.team].name : school(c.team)} staff with ${anchor.n} now`, src: 'staff' });
    const A = stops(anchor), B = stops(c);
    const seen = new Set();
    A.forEach(([k, a1, a2]) => B.forEach(([k2, b1, b2]) => {
      if (k !== k2) return;
      const lo = Math.max(a1, b1), hi = Math.min(a2, b2);
      if (lo > hi) return;
      if (sameNow && k === curKey(c)) return;      // same current team, already said
      const id = k + lo + hi;
      if (seen.has(id)) return; seen.add(id);
      const recent = Math.max(0, 12 - (2026 - hi));
      found.push({ score: 50 + Math.min(hi - lo + 1, 6) * 4 + recent * 2, text: `With ${anchor.n} at ${keyName(k)}, ${yrs(lo, hi)}`, src: 'wiki', lo, hi, k, a1, b1 });
    }));
    // Likely to follow: coaches who have worked with him at two or more different teams are the ones head
    // coaches bring along. One line naming every team replaces the per-stop lines.
    const shared = found.filter(l => l.src === 'wiki');
    if (sameNow) { const ck = curKey(c), a = A.find(s => s[0] === ck), b = B.find(s => s[0] === ck); if (a && b) shared.push({ k: ck, lo: Math.max(a[1], b[1]), a1: a[1], b1: b[1] }); }
    shared.sort((x, y) => x.lo - y.lo);
    const teams = [];
    shared.forEach(s => { if (!teams.some(t => t.k === s.k)) teams.push(s); });
    if (teams.length >= 2) {
      const short = k => k.startsWith('NFL:') ? (T[k.slice(4)] ? T[k.slice(4)].name : k.slice(4)) : school(k);
      const and = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
      // he followed only if he got to every later team after the anchor did (same-year arrivals could go either way)
      const followed = teams.slice(1).every(t => t.b1 > t.a1);
      const names = teams.map(t => short(t.k));
      const text = followed ? `Followed ${anchor.n} from ${names[0]} to ${and(names.slice(1))}` : `Coached with ${anchor.n} at ${teams.length} teams: ${and(names)}`;
      const keep = found.filter(l => l.src !== 'wiki');
      found.length = 0;
      found.push({ score: 100 + (teams.length - 2) * 12 + (followed ? 10 : 0), text, src: 'wiki', follow: true, lo: teams[0].lo, hi: Math.max(...shared.map(s => s.hi || 2026)) }, ...keep);
    }
    return found;
  }
  const ROLE_BONUS = { HC: 22, OC: 22, DC: 22, STC: 14, AHC: 10, ASSOC: 10, PGC: 8, RGC: 8, DPGC: 8, DRGC: 8, QB: 6 };
  // which of the head coach / OC / DC the suggestions are built around (all three unless you turn one off)
  let sugBase = new Set(store.get('csb:sugBase') || ['HC', 'OC', 'DC']);
  const sugAvail = () => ['HC', 'OC', 'DC'].filter(r => staff[r]);
  function suggestions() {
    const anchors = sugAvail().filter(r => sugBase.has(r)).map(r => ({ r, c: who(staff[r]) }));
    if (!anchors.length) return { anchors, list: [] };
    const ids = new Set(anchors.map(a => a.c.id));
    const names = new Set(anchors.map(a => a.c.n));
    const onNames = new Set([...TOP.map(r => staff[r] && who(staff[r]).n), ...staff.slots.map(x => who(x).n)].filter(Boolean));
    const past = [], now = [];
    Object.values(COACH).forEach(c => {
      if (ids.has(c.id) || names.has(c.n) || onNames.has(c.n) || onStaff(c.id)) return;
      const as = targetRole(c);
      if (!as) return;
      const all = [];
      anchors.forEach(({ c: a }) => links(a, c).forEach(l => all.push(Object.assign(l, { who: a.n }))));
      if (!all.length) return;
      all.sort((x, y) => y.score - x.score);
      const who2 = new Set(all.map(l => l.who));
      const score = all[0].score + (who2.size - 1) * 12 + (ROLE_BONUS[c.r] || 0) + (D.hot && D.hot.list[c.n] ? 12 : 0) + (RISE_PTS[RISE(c.n)] || 0) / 2;
      const item = { c, as, score: score + (TOP.includes(as) ? 10 : 0), why: all.slice(0, 2), hot: D.hot && D.hot.list[c.n], rise: RISE(c.n) };
      (all.some(l => l.src === 'wiki') ? past : now).push(item);
    });
    const by = (a, b) => b.score - a.score || a.c.n.localeCompare(b.c.n);
    past.sort(by); now.sort(by);
    // mix: two coaches they worked with before for every one on their staff now
    const list = [];
    while (past.length || now.length) {
      if (past.length) list.push(past.shift());
      if (past.length) list.push(past.shift());
      if (now.length) list.push(now.shift());
    }
    if (D.hot) {
      const have = new Set(list.map(x => x.c.n));
      Object.entries(D.hot.list).forEach(([n, kind]) => {
        if (have.has(n) || names.has(n) || onNames.has(n)) return;
        const c = Object.values(COACH).find(x => x.n === n && x.src !== 'former') || Object.values(COACH).find(x => x.n === n);
        if (!c || onStaff(c.id)) return;
        const as = targetRole(c);
        if (!as) return;
        list.push({ c, as, score: 0, why: [], hot: kind, filler: true });
      });
    }
    if (D.hot && D.hot.rising) {
      // then Pelissero's rising coaches nobody on the staff knows, newest list first
      const have = new Set(list.map(x => x.c.n));
      const order = { cand27: 0, watch27: 1, cand26: 2, watch: 3, cand25: 4, college: 5 };
      Object.keys(D.hot.rising.list).sort((a, b) => order[RISE(a)] - order[RISE(b)] || a.localeCompare(b)).forEach(n => {
        if (have.has(n) || names.has(n) || onNames.has(n)) return;
        const c = Object.values(COACH).find(x => x.n === n && x.src !== 'former');
        if (!c || onStaff(c.id)) return;
        const as = targetRole(c);
        if (!as) return;
        have.add(n);
        list.push({ c, as, score: 0, why: [], rise: RISE(n), filler: true });
      });
    }
    const skip = skipped();
    const seenN = new Set();          // the same coach can be listed under two teams; suggest him once
    return { anchors, list: list.filter(x => !skip.has(x.c.id) && !seenN.has(x.c.n) && seenN.add(x.c.n)) };
  }
  function renderSuggest() {
    const box = $('#csb-suggest');
    if (!D) return;
    const { anchors, list } = suggestions();
    const sig = anchors.map(a => a.c.id).join('|');
    if (sig !== sugSig) { sugSig = sig; sugShown = []; sugSeen.clear(); }
    let h = `<div class="csb-panel-head csb-sug-head"><h2>Suggested coaches</h2>`;
    const avail = sugAvail();
    const chips = avail.length ? `<div class="csb-sug-base"><span>Based on</span>${avail.map(r => `<button class="csb-sug-chip${sugBase.has(r) ? ' on' : ''}" data-sugbase="${r}" aria-pressed="${sugBase.has(r)}"><b>${r}</b> ${esc(who(staff[r]).n)}</button>`).join('')}</div>` : '';
    if (!anchors.length) {
      box.innerHTML = h + `</div>${chips}<p class="csb-sug-empty">${avail.length ? 'Turn on at least one coach above to get suggestions built around him.'
        : 'Pick a head coach, offensive coordinator or defensive coordinator and you’ll get coaches with a real connection to them: guys on their staff now or who coached with them before.'}</p>`;
      return;
    }
    // the 3 on screen stay put; a dismissed one is replaced in its own spot
    const byId = new Map(list.map(x => [x.c.id, x]));
    if (sig !== sugSig || sugShown.length === 0) sugShown = [];
    sugShown = sugShown.filter(id => byId.has(id) || id === null);
    const next = () => { const x = list.find(x => !sugShown.includes(x.c.id) && !sugSeen.has(x.c.id)) || list.find(x => !sugShown.includes(x.c.id)); return x ? x.c.id : null; };
    while (sugShown.length < 3) { const id = next(); if (!id) break; sugShown.push(id); }
    const show = sugShown.map(id => byId.get(id)).filter(Boolean);
    const pages = list.length > 3;
    h += `<span class="csb-sug-for"></span>
      ${pages ? `<button class="csb-btn csb-btn-line csb-btn-sm" data-act="sug-more">Show 3 more</button>` : ''}</div>${chips}
      <div class="csb-sug-row">${show.map(({ c, as, why, hot, rise, filler }) => {
        const tags = why.map(w => `<li class="${w.src}${w.follow ? ' follow' : ''}">${w.follow ? '<b class="csb-follow">Likely to follow</b>' : ''}${esc(w.text)}</li>`).join('');
        const hotTag = hot ? `<li class="hot">${hot === 'hc' ? 'On SI’s 2027 head coach candidate list' : 'On SI’s 2027 coordinator candidate list'}</li>` : '';
        const riseTag = rise ? `<li class="hot">${esc(riseWhy(c.n))}</li>` : '';
        const srcs = [];
        if (why.some(w => w.src === 'wiki') && HIST) {
          [c.n, ...anchors.map(a => a.c.n)].forEach(n => { if (HIST.pages[n] && why.some(w => w.src === 'wiki' && (n === c.n || w.text.includes(n)))) srcs.push(`<a href="https://en.wikipedia.org/wiki/${encodeURIComponent(HIST.pages[n].replace(/ /g, '_'))}" target="_blank" rel="noopener">${esc(n)}</a>`); });
        }
        return `<div class="csb-sug${filler ? ' is-filler' : ''}">
          <button class="csb-x csb-sug-x" data-skip="${esc(c.id)}" aria-label="Not interested in ${esc(c.n)}" title="Not interested">×</button>
          <div class="csb-sug-top"><span class="csb-from">${origin(c)}</span></div>
          <b class="csb-name">${esc(c.n)}${infoBtn(c)}</b>
          <span class="csb-sug-as">Would join as <b>${esc(ROLE[as].n)}</b></span>
          <ul class="csb-sug-why">${tags}${hotTag}${riseTag}</ul>
          ${srcs.length ? `<small class="csb-sug-src">Careers: ${srcs.join(' · ')}</small>` : ''}
          <button class="csb-hire" data-hire="${esc(c.id)}" data-as="${as}">Add to staff</button>
        </div>`;
      }).join('')}</div>
      ${HIST ? '' : '<p class="csb-note csb-sug-note">Loading coaching histories…</p>'}`;
    box.innerHTML = h;
  }

  // ---------- Start screen + search firm ----------
  // Owners often bring in an executive search firm to run a head coach search. The "firm" here ranks real,
  // hire-able candidates from the data on this page, then builds the staff around the head coach you pick.
  const SIDE = {   // offensive or defensive background for head coaches whose current title doesn't show it
    // NFL pass game coordinators listed without a unit who coach the defense
    'Ephraim Banda': 'D', 'Danny Breyer': 'D', 'George Edwards': 'D',
    'Nick Saban': 'D', 'Urban Meyer': 'O', 'Jon Gruden': 'O', 'Mike Tomlin': 'D', 'Sean McDermott': 'D', 'Pete Carroll': 'D', 'Bill Cowher': 'D',
    'Tony Dungy': 'D', 'Bruce Arians': 'O', 'Jimmy Johnson': 'D', 'Mike Holmgren': 'O', 'Tom Coughlin': 'O', 'Doug Pederson': 'O', 'Mike Zimmer': 'D',
    'Wade Phillips': 'D', 'Rex Ryan': 'D', 'Lovie Smith': 'D', 'Brian Kelly': 'O', 'Jimbo Fisher': 'O', 'Bob Stoops': 'D', 'Jim Tressel': 'O',
    'Steve Spurrier': 'O', 'Mack Brown': 'O', 'Gus Malzahn': 'O', 'Kyle Whittingham': 'D', 'Mike Norvell': 'O', 'Sonny Dykes': 'O', 'Dave Aranda': 'D',
    'Mike Locksley': 'O', 'Dave Doeren': 'D', 'Scott Satterfield': 'O', 'Tosh Lupoi': 'D', 'Butch Jones': 'O', 'Chris Creighton': 'O', 'Joe Moorhead': 'O',
    'Phil Longo': 'O', 'Scotty Walden': 'O', 'Jim Schwartz': 'D', 'Jeff Stoutland': 'O',
    'Kirby Smart': 'D', 'Dan Lanning': 'D', 'Marcus Freeman': 'D', 'Curt Cignetti': 'O', 'Ryan Day': 'O', 'Lane Kiffin': 'O', 'Steve Sarkisian': 'O',
    'Kalen DeBoer': 'O', 'Lincoln Riley': 'O', 'Josh Heupel': 'O', 'Brent Venables': 'D', 'Luke Fickell': 'D', 'Matt Campbell': 'O', 'Kalani Sitake': 'D',
    'Mike Elko': 'D', 'Jedd Fisch': 'O', 'Bill Belichick': 'D', 'Bob Chesney': 'O', 'Dabo Swinney': 'O', 'Mario Cristobal': 'O', 'Pete Golding': 'D',
    'Kliff Kingsbury': 'O', 'Antwaan Randle El': 'O', 'Chris Horton': 'S', 'Matt Daniels': 'S',
  };
  // college head coaches an NFL search would realistically call
  const COLLEGE_HC = ['Kirby Smart', 'Dan Lanning', 'Marcus Freeman', 'Curt Cignetti', 'Ryan Day', 'Lane Kiffin', 'Steve Sarkisian', 'Kalen DeBoer',
    'Lincoln Riley', 'Josh Heupel', 'Luke Fickell', 'Matt Campbell', 'Kalani Sitake', 'Mike Elko', 'Jedd Fisch', 'Bill Belichick', 'Bob Chesney'];
  // assistants on NFL staffs now who have been NFL head coaches
  const EX_NFL_HC = new Set(['Matt Nagy', 'Brian Daboll', 'Nathaniel Hackett', 'Mike McDaniel', 'Adam Gase', 'Frank Reich', 'John Fox', 'Mike McCoy',
    'Joe Judge', 'Dennis Allen', 'Gus Bradley', 'Steve Spagnuolo', 'Vance Joseph', 'Mike Pettine', 'Brian Callahan', 'Dom Capers', 'Raheem Morris', 'Matt Eberflus', 'Jonathan Gannon']);
  const wiz = { step: 'start', prefs: { side: 'any', type: 'any', exp: 'any', n: String(store.get('csb:firmN') || 12) }, hc: null, picks: {}, order: [], hist: [], finalists: null };
  const roleSide = r => ({ OC: 'O', DC: 'D', STC: 'S' })[r] || ({ off: 'O', def: 'D', st: 'S' })[(ROLE[r] || {}).g] || '';
  // a game coordinator listed without a unit goes by the rest of his title (Pass Game Coordinator/Defensive Backs is defense)
  const sideOf = c => c.game ? roleSide(c.game.code) : SIDE[c.n] || roleSide(c.r);
  // a game coordinator's title says which side he's on ("Pass Game Coordinator/Safeties" is defense)
  const titleSide = c => c.game ? roleSide(c.game.code) : SIDE[c.n] || (/safet|corner|secondary|defens|linebacker|\bDBs?\b|nickel|pass rush/i.test(c.t || '') ? 'D'
    : /quarterback|receiver|tight end|running back|offens|\bQBs?\b|\bWRs?\b|\bTEs?\b|\bRBs?\b/i.test(c.t || '') ? 'O' : '');
  // retired long ago: the firm lists them only if nobody better fits
  const RETIRED = new Set(['Nick Saban', 'Bill Cowher', 'Tony Dungy', 'Jimmy Johnson', 'Mike Holmgren', 'Tom Coughlin', 'Bob Stoops', 'Jim Tressel', 'Steve Spurrier', 'Mack Brown', 'Bruce Arians', 'Wade Phillips', 'Urban Meyer', 'Jon Gruden', 'Rex Ryan', 'Lovie Smith', 'Mike Zimmer']);
  const beenHC = c => c.r === 'HC' || EX_NFL_HC.has(c.n) || (c.src === 'former' && /head coach/i.test(c.t));
  const fullTeam = c => c.src === 'nfl' ? T[c.team].full : c.src === 'cfb' ? school(c.team) : '';
  function jobLine(c) {
    if (c.src === 'former') return c.t;
    return `${ROLE[c.r] && TOP.includes(c.r) ? ROLE[c.r].n : c.t}, ${fullTeam(c)}`;
  }
  function careerLine(c) {
    const car = recordFor(c)?.rows.slice().reverse();
    if (!car || !car.length) return '';
    const m = [];
    car.slice().sort((a, b) => a[1] - b[1]).forEach(([k, a, b]) => { const l = m[m.length - 1]; if (l && l[0] === k && a <= l[2] + 1) l[2] = Math.max(l[2], b); else m.push([k, a, b]); });
    return m.slice(-5).map(([k, a, b]) => `${keyName(k)} ${yrs(a, Math.min(b, CoachHistory.yearOf(D)))}`).join(' · ');
  }

  function hcCandidates() {
    const P = wiz.prefs, pool = new Map();
    const add = c => { if (c && !pool.has(c.n)) pool.set(c.n, c); };
    const find = n => Object.values(COACH).find(x => x.n === n && x.src === 'nfl') || Object.values(COACH).find(x => x.n === n && x.src === 'cfb') || Object.values(COACH).find(x => x.n === n);
    Object.keys((D.hot || {}).list || {}).forEach(n => add(find(n)));
    Object.keys(((D.hot || {}).rising || {}).list || {}).filter(riseHC).forEach(n => add(find(n)));
    COLLEGE_HC.forEach(n => add(find(n)));
    D.former.forEach(([n, , r]) => { if (r === 'HC') add(COACH[`f:${n}`]); });
    EX_NFL_HC.forEach(n => add(find(n)));
    Object.values(COACH).forEach(c => { if (c.src === 'nfl' && ['OC', 'DC', 'AHC', 'ASSOC'].includes(c.r)) add(c); });
    const out = [];
    pool.forEach(c => {
      if (!canTake(c, 'HC') || (c.src === HOME && c.team === view.team && c.r === 'HC')) return;
      if (c.n === (staff.HC && who(staff.HC).n)) return;
      const side = sideOf(c), hot = D.hot && D.hot.list[c.n], why = [];
      let s = 0;
      if (hot === 'hc') { s += 34; why.push((D.hot.why && D.hot.why[c.n]) || 'On Sports Illustrated’s 2027 head coach candidate list'); }
      else if (hot === 'co') s += 6;
      if (RISE(c.n) === 'cand27') { s += 26; why.push(riseWhy(c.n)); } else if (RISE(c.n) === 'cand26') { s += 12; why.push(riseWhy(c.n)); } else if (RISE(c.n) === 'cand25') { s += 5; why.push(riseWhy(c.n)); }
      if (c.src === 'former') { s += /Super Bowl|national title/i.test(c.t) ? 26 : 8; if (RETIRED.has(c.n)) { s -= 40; why.push('Retired; would take some convincing'); } }
      if (COLLEGE_HC.includes(c.n)) { s += 22; }
      if (EX_NFL_HC.has(c.n)) { s += 8; why.push('Has been an NFL head coach'); }
      if (c.src === 'nfl' && (c.r === 'OC' || c.r === 'DC')) s += 10 + (NON_CALLERS.has(c.n) ? 0 : 4);
      if (P.side === 'O') { s += side === 'O' ? 30 : -60; }
      if (P.side === 'D') { s += side === 'D' ? 30 : -60; }
      if (P.type === 'ceo') { s += beenHC(c) ? 26 : (c.r === 'AHC' || c.r === 'ASSOC') ? 10 : -12; if (beenHC(c)) why.push('Has run a program before'); }
      if (P.type === 'scheme') { s += (c.r === 'OC' || c.r === 'DC') ? 18 : beenHC(c) ? 0 : -6; if (c.r === 'OC' || c.r === 'DC') why.push(NON_CALLERS.has(c.n) ? 'Runs the game plan now; would call plays for you' : 'Calls the plays for his unit now'); }
      if (P.exp === 'proven') s += beenHC(c) ? 30 : -45;
      if (P.exp === 'first') s += beenHC(c) ? -60 : 12;
      if (side === 'O') why.push('Offensive background'); else if (side === 'D') why.push('Defensive background'); else if (side === 'S') why.push('Special teams background');
      out.push({ c, s, why: [...new Set(why)].slice(0, 3) });
    });
    out.sort((a, b) => b.s - a.s || a.c.n.localeCompare(b.c.n));
    // a fresh slate every search: draw the finalists at random from the strongest fits, weighted toward
    // the better ones, then show them ranked
    const n = Math.max(4, Math.min(20, parseInt(P.n, 10) || 12));
    const bag = out.slice(0, Math.max(n * 2, n + 8));
    const top = bag.length ? bag[0].s : 0;
    const pick = [];
    while (pick.length < n && bag.length) {
      const w = bag.map(x => Math.exp((x.s - top) / 22));
      let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
      while (i < bag.length - 1 && (r -= w[i]) > 0) i++;
      pick.push(bag.splice(i, 1)[0]);
    }
    return pick.sort((a, b) => b.s - a.s);
  }

  // OC / DC / ST / position options built around the head coach (and anyone already picked)
  // who a position-coach search looks at: that position's coaches and assistants, the matching game coordinator,
  // and (college) coordinators who coach that room. Another NFL team's coach at the same job is lateral and is
  // filtered out by the hiring rules.
  const POS_GROUP = { QB: ['QB', 'AQB', 'PGC'], RB: ['RB', 'ARB', 'RGC'], WR: ['WR', 'AWR', 'PGC'], TE: ['TE', 'ATE', 'RGC', 'PGC'], OL: ['OL', 'AOL', 'RGC'],
    DL: ['DL', 'DE', 'DT', 'ADL', 'EDGE', 'PRS', 'DRGC'], DE: ['DE', 'DL', 'ADL', 'EDGE', 'PRS', 'DRGC'], DT: ['DT', 'DL', 'ADL', 'DRGC'], LB: ['LB', 'ILB', 'EDGE', 'ALB', 'AOLB', 'DRGC'], DB: ['DB', 'CB', 'S', 'NB', 'ADB', 'DPGC'] };
  const CFB_COORD_POS = { QB: /quarterback/i, WR: /receiver/i, TE: /tight end/i, RB: /running back/i, OL: /offensive line/i,
    DL: /defensive line|tackles|defensive ends/i, DE: /defensive ends?|defensive line/i, DT: /defensive tackles?|interior|defensive line/i, LB: /linebacker/i, DB: /secondary|safet|cornerback|defensive back/i };
  const BIG_CONF = new Set(['SEC', 'Big Ten', 'ACC', 'Big 12', 'Independent']);
  // programs whose assistants NFL teams actually poach, roughly by recent results
  const TOP_PROGRAMS = ['Ohio State', 'Georgia', 'Indiana', 'Oregon', 'Texas', 'Notre Dame', 'Alabama', 'Penn State', 'Michigan', 'Ole Miss',
    'Texas Tech', 'Miami', 'LSU', 'Tennessee', 'Texas A&M', 'Clemson', 'USC', 'Oklahoma', 'Florida State', 'Washington', 'BYU', 'Utah', 'Iowa'];
  function optionsFor(role) {
    const hc = staff.HC ? who(staff.HC) : null;
    const others = [staff.OC, staff.DC].filter(Boolean).map(who);
    const names = new Set([...TOP.map(r => staff[r] && who(staff[r]).n), ...staff.slots.map(x => who(x).n)].filter(Boolean));
    const want = roleSide(role);
    const out = [];
    Object.values(COACH).forEach(c => {
      if (names.has(c.n) || onStaff(c.id) || !canTake(c, role)) return;
      if (c.src === 'nfl' && c.r === 'HC' && c.team !== view.team) return;
      // the man who already has this job on your team isn't a hire; same job elsewhere is a lateral move (blocked above)
      if (c.src === HOME && c.team === view.team && (c.r === role || lvl(c.r) >= lvl(role) && TOP.includes(role))) return;
      if (TOP.includes(role)) {
        const side = sideOf(c);
        if (side !== want) return;
        if (role === 'STC' ? !['STC', 'AST', 'SSTA', 'STQC', 'STA', 'DQC', 'OQC'].includes(c.r) || c.r === 'STC' && c.src === 'nfl' && c.team !== view.team : (lvl(c.r) < 2 || ['SC', 'SOA', 'SDA'].includes(c.r) && c.r !== role)) return;
        if (role !== 'STC' && c.r === 'HC' && c.src === 'cfb') return;   // college head coaches are pitched as NFL head coaches, not coordinators
      } else if (['PGC', 'RGC', 'DPGC', 'DRGC'].includes(c.r) && roleSide(role) && titleSide(c) && titleSide(c) !== roleSide(role)) return;
      else if (!(POS_GROUP[role] || [role]).includes(c.r)
        && !(c.src === 'cfb' && ['OC', 'DC'].includes(c.r) && CFB_COORD_POS[role] && CFB_COORD_POS[role].test(c.t))) return;
      let best = null, why = [];
      const consider = (a, w) => links(a, c).forEach(l => { const sc = l.score * w; if (!best || sc > best.sc) best = Object.assign({ sc }, l); });
      if (hc) consider(hc, 1.5);
      others.forEach(a => consider(a, roleSide(role) === roleSide(staff.OC && a === who(staff.OC) ? 'OC' : 'DC') ? 1 : 0.6));
      let s = best ? 60 + best.sc : 0;
      if (best) why.push(best.text);
      if (c.src === 'nfl' && c.r === role && c.team !== view.team && NON_CALLERS.has(c.n)) why.push(`Doesn't call plays for the ${T[c.team].name}; calling them here is a promotion`);
      if (role === 'STC' && (c.r === 'DQC' || c.r === 'OQC')) s -= 10;
      const hot = D.hot && D.hot.list[c.n];
      if (hot) { s += hot === 'hc' ? 30 : 24; why.push((D.hot.why && D.hot.why[c.n]) || (hot === 'hc' ? 'On SI’s 2027 head coach candidate list' : 'On SI’s 2027 coordinator candidate list')); }
      const rise = RISE(c.n);
      // a head coach candidate is a step-up hire, not a position coach: no boost for position jobs
      if (rise && (TOP.includes(role) || !riseHC(c.n))) { s += RISE_PTS[rise]; why.push(riseWhy(c.n)); }
      else if (rise) s -= 10;
      s += lvl(c.r) * 5 + (c.r === role ? 12 : 0);
      // position coach to coordinator is a big jump, unless the league's insiders already have him rising
      if (TOP.includes(role) && lvl(c.r) < 3) s -= rise && rise !== 'college' ? 8 : 30;
      const prog = c.src === 'cfb' ? TOP_PROGRAMS.indexOf(school(c.team)) : -1;
      if (c.src === 'nfl') s += 10;
      else if (c.src === 'cfb') { const tm = D.cfb.find(t => t.t === c.team); s += prog >= 0 ? 14 - prog * 0.3 : tm && BIG_CONF.has(tm.c) ? 2 : -10; }
      else if (RETIRED.has(c.n)) s -= 40;
      // with no shared history and no buzz, only offer proven fits: an NFL coach at this job (or above), or a
      // coach at a top college program. Never pad the list with random names.
      if (!best && !hot && !rise) {
        const nflFit = c.src === 'nfl' && (TOP.includes(role) ? lvl(c.r) >= 3 : c.r === role || lvl(c.r) >= 2);
        const cfbFit = c.src === 'cfb' && prog >= 0 && (TOP.includes(role) ? ['OC', 'DC', 'STC', 'HC'].includes(c.r) : true);
        const formerFit = c.src === 'former' && !RETIRED.has(c.n);
        if (!nflFit && !cfbFit && !formerFit) return;
        why.push(c.src === 'nfl' ? (c.team === view.team ? `On the ${T[c.team].name}' staff now` : `NFL ${ROLE[c.r] ? ROLE[c.r].n.toLowerCase() : 'assistant'} now`)
          : c.src === 'cfb' ? `${ROLE[c.r] ? ROLE[c.r].n : 'Assistant'} at ${school(c.team)}, a top college program` : 'Available now');
        why.push('No shared history with your staff');
      }
      out.push({ c, s, why: why.slice(0, 2) });
    });
    out.sort((a, b) => b.s - a.s || a.c.n.localeCompare(b.c.n));
    return out.slice(0, 4);
  }
  const POS_STEPS = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB'];
  const STEPS = ['start', 'team', 'prefs', 'hc', 'OC', 'DC', 'STC', ...POS_STEPS, 'done'];

  // onLoad: the start screen that greets a visit. Focus goes to the dialog itself (no ring drawn on a card nobody
  // picked yet); the first Tab lands on the first choice.
  function wizOpen(step, onLoad) { $('#csb-wiz').hidden = false; document.body.classList.add('csb-wiz-on'); wizGo(step || 'start', true); dlgOpen($('#csb-wiz'), onLoad ? $('#csb-wiz') : null); }
  function wizClose() { $('#csb-wiz').hidden = true; document.body.classList.remove('csb-wiz-on'); store.set('csb:started', Date.now()); dlgClose($('#csb-wiz')); }
  function wizGo(step, fresh) {
    if (!fresh && wiz.step !== step) wiz.hist.push(wiz.step);
    if (fresh) wiz.hist = [];
    wiz.step = step; renderWiz();
    $('#csb-wiz-body').scrollTop = 0;
  }
  function nextAfter(step) {
    let i = STEPS.indexOf(step) + 1;
    while (STEPS[i] && STEPS[i] !== 'done' && !TOP.includes(STEPS[i]) && !POS_STEPS.includes(STEPS[i]) && false) i++;
    return STEPS[i] || 'done';
  }
  function card({ c, why }, act, label) {
    const car = careerLine(c);
    return `<div class="csb-wcard">
        <div class="csb-wcard-main">
          <span class="csb-from">${origin(c)}</span>
          <b class="csb-name">${esc(c.n)}${infoBtn(c)}</b>
          ${why && why.length ? `<ul class="csb-sug-why">${why.map(w => `<li${/SI’s/.test(w) ? ' class="hot"' : ''}>${esc(w)}</li>`).join('')}</ul>` : ''}
          ${car ? `<small class="csb-wcar">Career: ${esc(car)}</small>` : ''}
        </div>
        <button class="csb-btn csb-btn-red" data-wiz="${act}" data-id="${esc(c.id)}">${label}</button>
      </div>`;
  }
  function renderWiz() {
    const st = wiz.step, t = H[view.team];
    const body = $('#csb-wiz-body');
    const idx = Math.max(0, STEPS.indexOf(st));
    $('#csb-wiz-bar').style.width = st === 'start' ? '0' : `${Math.round(idx / (STEPS.length - 1) * 100)}%`;
    $('#csb-wiz .csb-wiz-back').style.visibility = wiz.hist.length ? 'visible' : 'hidden';
    const title = { start: 'Coaching Staff Builder', team: 'Search firm', prefs: 'Search firm', hc: 'Head coach finalists', done: 'Your new staff' }[st] || 'Building the staff';
    $('#csb-wiz-title').textContent = title;
    $('#csb-wiz').classList.toggle('is-start', st === 'start');   // start screen floats over the blurred builder
    // same step re-rendered (a preference picked): keep focus on that control; a new step starts at its top
    const keep = st === renderWiz.last && body.contains(document.activeElement) ? selectorFor(document.activeElement) : '';
    renderWiz.last = st;
    let h = '';
    if (st === 'start') {
      h = `<div class="csb-wiz-intro"><h2>How do you want to build your staff?</h2></div>
        <div class="csb-choice">
          <button class="csb-choice-card" data-wiz="self"><span class="csb-choice-k">Option 1</span><b>Build it yourself</b><p>${CFBM ? 'Pick a program and hire every coach on your own from' : 'Pick a team and hire every coach on your own from'} all 32 NFL staffs, every FBS staff, FCS staffs from the Missouri Valley, Big Sky and Pioneer League plus Villanova, Holy Cross, Harvard, Yale and Mercer, top Division II and III programs like St. John's, Mount Union and John Carroll, and former coaches.</p><span class="csb-choice-go">Start building ›</span></button>
          <button class="csb-choice-card is-firm" data-wiz="firm"><span class="csb-choice-k">Option 2</span><b>Hire a search firm</b><p>Tell the firm what you want in a head coach. They bring you a slate of finalists (12 unless you pick a different number), then line up coordinator and position coach options around the one you hire.</p><span class="csb-choice-go">Bring in the firm ›</span></button>
        </div>`;
    } else if (st === 'team') {
      h = `<div class="csb-wiz-intro"><span class="csb-wiz-k">Step 1</span><h2>Which team hired the firm?</h2></div>
        <div class="csb-wteams">${CFBM ? Object.values(H).map(x => `<button class="csb-wteam${view.team === x.a ? ' on' : ''}" data-wiz="pickteam" data-team="${esc(x.a)}" style="--tc:${x.bg}"><img src="${cfbLogo(x.a)}" alt="" onerror="this.style.visibility='hidden'"><span>${esc(x.city)}<b>${esc(x.conf)}</b></span></button>`).join('') : TEAMS.map(([a]) => `<button class="csb-wteam${view.team === a ? ' on' : ''}" data-wiz="pickteam" data-team="${a}" style="--tc:${T[a].bg}"><img src="${logo(a)}" alt="" onerror="this.style.visibility='hidden'"><span>${esc(T[a].city)}<b>${esc(T[a].name)}</b></span></button>`).join('')}</div>`;
    } else if (st === 'prefs') {
      const opt = (k, v, label, sub) => `<button class="csb-pref${wiz.prefs[k] === v ? ' on' : ''}" data-wiz="pref" data-k="${k}" data-v="${v}"><b>${label}</b><small>${sub}</small></button>`;
      h = `<div class="csb-wiz-intro"><span class="csb-wiz-k">Step 2 · ${t ? esc(t.full) : ''}</span><h2>What are you looking for in a head coach?</h2></div>
        <div class="csb-prefs-sec"><h3>Side of the ball</h3><div class="csb-prefs">
          ${opt('side', 'O', 'Offensive mind', 'Builds the offense, often calls plays')}
          ${opt('side', 'D', 'Defensive mind', 'Builds the defense')}
          ${opt('side', 'any', 'Open to either', 'Best coach available')}
        </div></div>
        <div class="csb-prefs-sec"><h3>Type of leader</h3><div class="csb-prefs">
          ${opt('type', 'ceo', 'CEO type', 'Runs the whole building, delegates')}
          ${opt('type', 'scheme', 'Schemer / play caller', 'Hands-on, game-plan driven')}
          ${opt('type', 'any', 'Open to any type', '')}
        </div></div>
        <div class="csb-prefs-sec"><h3>Experience</h3><div class="csb-prefs">
          ${opt('exp', 'proven', 'Proven head coach', 'Has run a team before')}
          ${opt('exp', 'first', 'Rising star', 'First-time head coach')}
          ${opt('exp', 'any', 'Either', '')}
        </div></div>
        <div class="csb-prefs-sec"><h3>How many finalists?</h3><div class="csb-prefs csb-prefs-n">
          ${['6', '8', '10', '12', '15'].map(v => opt('n', v, v, v === '12' ? 'Default' : '')).join('')}
        </div></div>
        <div class="csb-wiz-foot"><button class="csb-btn csb-btn-red csb-wiz-next" data-wiz="search">Start the search ›</button></div>`;
    } else if (st === 'hc') {
      const list = wiz.finalists || (wiz.finalists = hcCandidates());
      const P = wiz.prefs;
      const brief = [P.side === 'O' ? 'an offensive mind' : P.side === 'D' ? 'a defensive mind' : '', P.type === 'ceo' ? 'a CEO type' : P.type === 'scheme' ? 'a hands-on schemer' : '', P.exp === 'proven' ? 'with head coaching experience' : P.exp === 'first' ? 'ready for his first shot' : ''].filter(Boolean).join(', ');
      h = `<div class="csb-wiz-intro"><span class="csb-wiz-k">Step 3 · Firm report</span><h2>Our ${list.length} head coach finalists${t ? ` for the ${esc(t.name)}` : ''}</h2>
          <p>You asked for ${brief || 'the best coach available'}. Everyone here can actually be hired${rulesOn ? (CFBM ? ' under the hiring rules: college coaches leave on a buyout' : ' under NFL rules: no head coaches under contract with other teams') : ''}. Ranked by fit. Every search turns up a different slate.</p>
          <button class="csb-btn csb-btn-line csb-reroll" data-wiz="reroll">↻ Run the search again</button></div>
        <div class="csb-wlist">${list.map((x, i) => `<div class="csb-wrank"><span class="csb-wnum">${i + 1}</span>${card(x, 'pickhc', 'Hire')}</div>`).join('') || '<p class="csb-note">No one fits all of that. Go back and loosen a preference.</p>'}</div>`;
    } else if (TOP.includes(st) || POS_STEPS.includes(st)) {
      const role = st, hc = staff.HC ? who(staff.HC) : null;
      const filled = TOP.includes(role) ? staff[role] : staff.slots.find(x => x.role === role);
      const opts = optionsFor(role);
      const letters = 'ABCD';
      const isPos = POS_STEPS.includes(role);
      const n = isPos ? POS_STEPS.indexOf(role) + 1 : 0;
      h = `<div class="csb-wiz-intro"><span class="csb-wiz-k">${isPos ? `Position coaches · ${n} of ${POS_STEPS.length}` : 'Coordinators'}</span>
          <h2>${esc(ROLE[role].n)}${isPos ? ' coach' : ''} options</h2>
          <p>${hc ? `Built around ${esc(hc.n)}${staff.OC && role !== 'OC' ? ` and ${esc(who(staff.OC).n)}` : ''}${staff.DC && role !== 'DC' && !['QB', 'RB', 'WR', 'TE', 'OL'].includes(role) ? ` and ${esc(who(staff.DC).n)}` : ''}. Coaches with a real connection come first.` : 'The best fits we found.'}</p>
          ${filled ? `<p class="csb-wiz-have">Already hired: <b>${esc(who(filled).n)}</b></p>` : ''}</div>
        <div class="csb-wlist csb-wopts">${opts.map((x, i) => `<div class="csb-wrank"><span class="csb-wnum">${letters[i]}</span>${card(x, 'pickrole', 'Hire')}</div>`).join('') || '<p class="csb-note">We couldn’t find a strong fit for this one. Skip it and fill it yourself later.</p>'}</div>
        <div class="csb-wiz-foot"><button class="csb-btn csb-btn-line" data-wiz="skip">${filled ? 'Keep and continue ›' : 'Skip this one ›'}</button>
          ${isPos ? '<button class="csb-btn csb-btn-line" data-wiz="finish">Finish later</button>' : ''}</div>`;
    } else if (st === 'done') {
      const rows = [...TOP.filter(r => staff[r]).map(r => [jobOf(staff[r], r), who(staff[r]).n]), ...staff.slots.map(x => [jobOf(x, x.role), who(x).n])];
      h = `<div class="csb-wiz-intro"><span class="csb-wiz-k">Done</span><h2>${t ? esc(t.full) : 'Your'} staff</h2><p>${rows.length} coaches hired. Fill out the rest, add as many more as you want, or swap anyone.</p></div>
        <ul class="csb-wsum">${rows.map(([r, n]) => `<li><span>${esc(r)}</span><b>${esc(n)}</b></li>`).join('')}</ul>
        <div class="csb-wiz-foot"><button class="csb-btn csb-btn-red csb-wiz-next" data-act="finish">See the finished staff ›</button><button class="csb-btn csb-btn-line" data-wiz="close">Keep building</button></div>`;
    }
    body.innerHTML = h;
    const wz = $('#csb-wiz'), onTop = DLG.length && DLG[DLG.length - 1].el === wz;
    if (keep) refocus(wz, keep);
    else if (onTop && !wz.hidden && !wz.contains(document.activeElement)) { const f = focusables(body)[0]; if (f) f.focus({ preventScroll: true }); else focusInto(wz); }
  }
  function bindWiz() {
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-wiz]');
      if (!el) {   // on the start screen, clicking the blurred builder around the cards goes straight to it
        if (wiz.step === 'start' && !$('#csb-wiz').hidden && e.target.closest('#csb-wiz') && !e.target.closest('.csb-choice-card, .csb-wiz-intro')) { wizClose(); render(); }
        return;
      }
      const a = el.dataset.wiz;
      if (a === 'open') { wizOpen(view.team ? 'prefs' : 'team'); return; }
      if (a === 'close') { wizClose(); render(); return; }
      if (a === 'back') { const p = wiz.hist.pop(); if (p) { wiz.step = p; renderWiz(); } return; }
      if (a === 'self') { wizClose(); render(); window.scrollTo(0, 0); return; }
      if (a === 'firm') { wizGo(view.team ? 'prefs' : 'team'); return; }
      if (a === 'pickteam') {
        view.team = el.dataset.team; if (!CFBM) view.nflTeam = view.team; $('#csb-team').value = view.team;
        load(); store.set('csb:team', view.team); renderFilter(); render(); syncURL(); wizGo('prefs'); return;
      }
      if (a === 'pref') { wiz.prefs[el.dataset.k] = el.dataset.v; if (el.dataset.k === 'n') store.set('csb:firmN', +el.dataset.v); wiz.finalists = null; renderWiz(); return; }
      if (a === 'search') { wiz.finalists = hcCandidates(); wizGo('hc'); return; }
      if (a === 'reroll') { wiz.finalists = hcCandidates(); renderWiz(); toast('New slate of finalists'); return; }
      if (a === 'pickhc') {
        const c = COACH[el.dataset.id];
        if (c && hire(c, 'HC')) wizGo('OC');
        return;
      }
      if (a === 'pickrole') {
        const c = COACH[el.dataset.id], role = wiz.step;
        if (!c) return;
        if (POS_STEPS.includes(role)) { const old = staff.slots.findIndex(x => x.role === role); if (old >= 0) staff.slots.splice(old, 1); }
        if (hire(c, role)) wizGo(nextAfter(role));
        return;
      }
      if (a === 'skip') { wizGo(nextAfter(wiz.step)); return; }
      if (a === 'finish') { wizGo('done'); return; }
    });
  }

  // ---------- Accounts (same usernames as the Playoff Predictor, stored in Supabase) ----------
  const API = 'https://yrkwfjhmlueelbqxveqo.supabase.co/rest/v1/rpc/';
  const API_KEY = 'sb_publishable_Jx1K4mdzIDw4Wn8odLGXLw_caAsZb3f';   // public key; the database decides what it can do
  const acct = { token: null, user: null, open: false, mode: 'in', list: null, busy: false, msg: '' };
  try { acct.token = localStorage.getItem('pp-token'); acct.user = localStorage.getItem('pp-user'); } catch (e) { /* storage off */ }
  async function rpc(fn, args) {
    const r = await fetch(API + fn, { method: 'POST', headers: { apikey: API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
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
    renderAcctBtn();
  }
  const teamKey = () => view.team ? (CFBM ? 'CFB:' : '') + view.team : '';
  let autoT = null, lastAuto = '';
  function queueAuto() {
    if (!acct.token) return;
    clearTimeout(autoT);
    autoT = setTimeout(autoSave, 1200);
  }
  async function autoSave() {
    if (!acct.token) return;
    const body = JSON.stringify(staff), sig = teamKey() + '|' + body;
    if (sig === lastAuto) return;
    try { await rpc('csb_save', { p_token: acct.token, p_id: null, p_team: teamKey(), p_name: '', p_data: staff, p_auto: true }); lastAuto = sig; }
    catch (e) { /* stays saved on this device; next change retries */ }
  }
  // After sign-in, the newer copy of each team's staff wins (this device or the account).
  function mergeAutos(list) {
    list.filter(x => x.auto && x.data && x.data.slots).forEach(x => {
      const k = x.team || 'none';
      const localAt = store.get('csb:at:' + k) || 0;
      const local = store.get('csb:staff:' + k);
      const localEmpty = !local || (!TOP.some(r => local[r]) && !(local.slots || []).length);
      if (localEmpty || Date.parse(x.updated) > localAt) {
        store.set('csb:staff:' + k, x.data);
        store.set('csb:at:' + k, Date.parse(x.updated));
      }
    });
    load(); render();
  }
  async function refreshList() {
    const all = await rpc('csb_list', { p_token: acct.token }) || [];
    acct.list = all.filter(x => String(x.team || '').startsWith('CFB:') === CFBM).map(x => CFBM ? Object.assign({}, x, { team: x.team.slice(4) }) : x);
    return acct.list;
  }
  const fmtWhen = t => {
    const d = new Date(t), now = new Date();
    const same = d.toDateString() === now.toDateString();
    return same ? 'Today ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };
  function renderAcctBtn() {
    $('#csb-acct-label').textContent = acct.user ? acct.user : 'Sign in to save';
    $('#csb-acct-btn').classList.toggle('in', !!acct.user);
  }
  function renderAcct() {
    renderAcctBtn();
    const box = $('#csb-acct');
    box.hidden = !acct.open;
    if (!acct.open) { dlgClose(box); return; }
    const keep = $('#csb-acct-body').contains(document.activeElement) ? (document.activeElement.name ? `[name="${CSS.escape(document.activeElement.name)}"]` : selectorFor(document.activeElement)) : '';
    const msg = acct.msg ? `<p class="csb-acct-msg">${esc(acct.msg)}</p>` : '';
    let h;
    if (!acct.token) {
      const up = acct.mode === 'up';
      h = `<h3 class="csb-acct-h">${up ? 'Create an account' : 'Sign in'}</h3>
        <div class="csb-tabs csb-acct-tabs">${[['in', 'Sign in'], ['up', 'Create account']].map(([k, n]) => `<button data-acct-mode="${k}" class="${acct.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div>
        <form class="csb-acct-form" data-acct-form="${acct.mode}">
          <label><span>Username</span><input name="u" autocomplete="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" autocapitalize="none" spellcheck="false"></label>
          <label><span>Password</span><input name="p" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" required minlength="8"></label>
          <button class="csb-btn csb-btn-red" type="submit" ${acct.busy ? 'disabled' : ''}>${acct.busy ? 'One sec…' : up ? 'Create account' : 'Sign in'}</button>
        </form>
        ${msg}
        <p class="csb-note">${up ? 'No email needed. Use letters, numbers or underscores for the username and 8+ characters for the password. There’s no password reset, so keep it somewhere safe.' : 'Same account as the Playoff Predictor. Signed in, every team’s staff saves to your account as you build it, and you can keep named staffs to open on any device.'}</p>`;
    } else {
      const named = (acct.list || []).filter(x => !x.auto);
      h = `<h3 class="csb-acct-h">Saved staffs</h3>
        <div class="csb-acct-top"><span>Signed in as <b>${esc(acct.user)}</b>. Each team’s staff saves as you go.</span><button class="csb-link" data-act="acct-out">Sign out</button></div>
        <form class="csb-acct-save" data-acct-form="save">
          <input name="n" maxlength="60" placeholder="${view.team ? `Name this ${esc(H[view.team].name)} staff` : 'Name this staff'}" required>
          <button class="csb-btn csb-btn-red" type="submit" ${acct.busy ? 'disabled' : ''}>Save</button>
        </form>
        ${msg}
        ${acct.list == null ? '<p class="csb-note">Loading your saves…</p>' : named.length ? `<ul class="csb-saves">${named.map(x => {
          const t = H[x.team];
          const n = x.data ? TOP.filter(r => x.data[r]).length + (x.data.slots || []).length : 0;
          const hc = x.data && x.data.HC ? (x.data.HC.c ? x.data.HC.c.n : (COACH[x.data.HC.id] || {}).n) : '';
          return `<li>
            <span class="csb-save-team" style="--tc:${t ? t.bg : '#333'}">${t ? `<img src="${logo(t.a)}" alt="" onerror="this.remove()"><i>${t.a}</i>` : '<i>—</i>'}</span>
            <span class="csb-save-name"><b>${esc(x.name)}</b><small>${hc ? 'HC ' + esc(hc) + ' · ' : ''}${n <= 25 ? n + '/25' : n + ' coaches'} · ${fmtWhen(x.updated)}</small></span>
            <span class="csb-save-btns"><button class="csb-btn csb-btn-red csb-btn-sm" data-acct-load="${x.id}">Open</button>
            <button class="csb-btn csb-btn-line csb-btn-sm" data-acct-over="${x.id}" data-name="${esc(x.name)}" title="Replace this save with the staff on screen">Update</button>
            <button class="csb-x csb-del" data-acct-del="${x.id}" aria-label="Delete ${esc(x.name)}">×</button></span>
          </li>`;
        }).join('')}</ul>` : '<p class="csb-note">No named staffs yet. Name the one on screen above to keep it.</p>'}`;
    }
    $('#csb-acct-body').innerHTML = h;
    if (!DLG.some(d => d.el === box)) dlgOpen(box, acct.token ? null : box.querySelector('input'));
    else refocus(box, keep);
  }
  async function acctAction(fn) {
    acct.busy = true; acct.msg = ''; renderAcct();
    try { await fn(); } catch (e) { acct.msg = e.message; }
    acct.busy = false; renderAcct();
  }
  function openAcct() {
    acct.open = true; acct.msg = ''; renderAcct();
    if (acct.token) acctAction(refreshList);
  }
  function bindAcct() {
    document.addEventListener('submit', e => {
      const f = e.target.closest('[data-acct-form]');
      if (!f) return;
      e.preventDefault();
      const kind = f.dataset.acctForm;
      if (kind === 'save') {
        const name = f.n.value.trim();
        if (!name) return;
        acctAction(async () => {
          await rpc('csb_save', { p_token: acct.token, p_id: null, p_team: teamKey(), p_name: name, p_data: staff, p_auto: false });
          await refreshList();
          toast(`Saved “${name}”`);
        });
        return;
      }
      const u = f.u.value.trim(), pw = f.p.value;
      if (!u || !pw) { acct.msg = 'Enter a username and password.'; renderAcct(); return; }
      acctAction(async () => {
        const r = await rpc(kind === 'up' ? 'pp_signup' : 'pp_login', { p_username: u, p_password: pw });
        acct.token = r.token; acct.user = r.username;
        try { localStorage.setItem('pp-token', r.token); localStorage.setItem('pp-user', r.username); } catch (er) { /* storage off */ }
        lastAuto = '';
        mergeAutos(await refreshList());
        autoSave();
        toast(kind === 'up' ? `Welcome, ${r.username}. Your staffs now save to your account.` : `Signed in as ${r.username}`);
      });
    });
    document.addEventListener('click', e => {
      const el = e.target.closest('button');
      if (!el) return;
      const a = el.dataset.act;
      if (a === 'acct') { openAcct(); return; }
      if (a === 'acct-close') { acct.open = false; renderAcct(); return; }
      if (el.dataset.acctMode) { acct.mode = el.dataset.acctMode; acct.msg = ''; renderAcct(); return; }
      if (a === 'acct-out') {
        const tok = acct.token;
        signedOut(); renderAcct();
        rpc('pp_logout', { p_token: tok }).catch(() => {});
        toast('Signed out. Your staffs stay on this device.');
        return;
      }
      if (el.dataset.acctLoad) {
        const x = (acct.list || []).find(s => s.id === el.dataset.acctLoad);
        if (!x || !x.data) return;
        view.team = H[x.team] ? x.team : '';
        $('#csb-team').value = view.team;
        if (view.team) if (!CFBM) view.nflTeam = view.team;
        staff = Object.assign(blank(), x.data, { slots: (x.data.slots || []).slice(0, MAX_SLOTS) });
        save(); renderFilter(); render(); showPane('staff'); syncURL();
        acct.open = false; renderAcct();
        toast(`Opened “${x.name}”`);
        return;
      }
      if (el.dataset.acctOver) {
        const id = el.dataset.acctOver, name = el.dataset.name;
        acctAction(async () => {
          await rpc('csb_save', { p_token: acct.token, p_id: id, p_team: teamKey(), p_name: name, p_data: staff, p_auto: false });
          await refreshList();
          toast(`Updated “${name}”`);
        });
        return;
      }
      if (el.dataset.acctDel) {
        const id = el.dataset.acctDel;
        if (!el.classList.contains('armed')) { el.classList.add('armed'); el.textContent = 'Delete?'; setTimeout(() => { el.classList.remove('armed'); el.textContent = '×'; }, 3000); return; }
        acctAction(async () => { await rpc('csb_delete', { p_token: acct.token, p_id: id }); await refreshList(); });
      }
    });
    $('#csb-acct').addEventListener('click', e => { if (e.target.id === 'csb-acct') { acct.open = false; renderAcct(); } });
  }

  // ---------- Start ----------
  async function init(d) {
    // Resolve ambiguous pass/run titles before a current-staff import can run.
    const read=path=>fetch(path,{cache:'no-cache',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined}).then(r=>r.ok?r.json():null).catch(()=>null);
    const [h,sources]=await Promise.all([read('coaching-history.json'),read('coach-sources.json')]);
    HIST=h?.careers?h:{careers:{},pages:{}};
    lookupRecord=CoachHistory.index(d,HIST,sources||{});
    prep(d);
    const sel = $('#csb-team');
    sel.innerHTML = CFBM ? '<option value="">Pick a program</option>' + [...new Set(Object.values(H).map(x => x.conf))].map(cf => `<optgroup label="${esc(cf)}">${Object.values(H).filter(x => x.conf === cf).map(x => `<option value="${esc(x.a)}">${esc(x.full)}</option>`).join('')}</optgroup>`).join('')
      : '<option value="">Pick a team</option>' + TEAMS.map(([a]) => `<option value="${a}">${esc(T[a].full)}</option>`).join('');
    const saved = store.get('csb:team'), rawLink = new URLSearchParams(location.search).get('team') || '', linked = CFBM ? rawLink : rawLink.toUpperCase();
    fresh = !location.search.includes('nowiz') && !H[linked];   // the start screen will show: begin with a clean slate
    view.team = H[linked] ? linked : fresh ? '' : H[saved] ? saved : '';      // ?team= wins over the last team picked on this device
    sel.value = view.team;
    view.nflTeam = (!CFBM && view.team) || 'ARI';
    view.cfbTeam = CFBM && H[view.team] ? view.team : D.cfb[0].t;
    if (CFBM) view.src = 'cfb';
    $('#csb-asof').textContent = d.asof ? `Staffs as of ${d.asof}` : '';
    load(); showPane('staff'); renderFilter(); render(); bind(); bindAcct(); bindWiz(); renderAcctBtn();
    $('#csb-loading')?.remove();
    $('#csb').removeAttribute('inert');
    // a ?team= link opens straight into that team's staff; otherwise the start screen asks how to build
    if (!location.search.includes('nowiz') && !H[linked]) wizOpen('start', true);
    if (H[linked] && linked !== new URLSearchParams(location.search).get('team')) syncURL();   // ?team=pit -> ?team=PIT
    if (acct.token) refreshList().then(mergeAutos).catch(() => {});
    if (location.search.includes('csbtest')) window.__csbShare = f => drawShare(f); window.__csb = { acct, view, blockReason, moveNote, coach: id => COACH[id], hcCandidates, optionsFor, wiz, get staff() { return staff; }, hire: (id, r, a) => hire(COACH[id], r, a), openHire: c => openHire(c), staffText, COACH };
  }
  fetch('coaching-cfb-logos.json?v=' + Math.floor(Date.now() / 3.6e6)).then(r => r.ok ? r.json() : {}).then(m => {
    CFB_ID = (m && m.ids) || {};
    CFB_COLOR = (m && m.colors) || {};
    if (CFBM) colorCFB();
    if (D) { render(); renderBank(); if (!$('#csb-wiz').hidden) renderWiz(); }
  }).catch(() => {});
  // headshot URLs, then the small manifest of local cutout files (name -> photos/<slug>.webp)
  Promise.all([
    fetch('coaching-photos.json?v=6').then(r => r.ok ? r.json() : {}).catch(() => ({})),
    fetch('photos/manifest.json?v=2').then(r => r.ok ? r.json() : {}).catch(() => ({})),
  ]).then(([m, lm]) => {
    PHOTOS = Object.assign((m && m.photos) || {}, PHOTOS);    // keep any local cutout that already loaded
    LOCAL_FILES = (lm && lm.files) || {};
    EXTRA_NAMES = new Set([...((m && m.extra) || []), ...((lm && lm.extra) || [])]);
    if (infoFor) renderInfo();
  });
  fetch('coaching-staffs.json?v=8', { cache: 'no-cache' }).then(r => r.json()).then(init).catch(() => {
    $('#csb-loading')?.remove();
    $('#csb').removeAttribute('inert');
    $('#csb-staff').innerHTML = '<p class="csb-note">Couldn’t load the coaching staffs. Refresh to try again.</p>';
  });
})();
