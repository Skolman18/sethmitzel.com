/* Cabinet Builder — pick a president, then fill the Cabinet from the candidate bank.
   Data lives in cabinet-builder-data.js. Saves to localStorage ("cb1"): { pres, custom, cabs: { presId: { seatId: personId } } } */
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BY_ID = Object.fromEntries(PEOPLE.map((p) => [p.id, p]));
  const SEAT = Object.fromEntries(SEATS.map((s) => [s.id, s]));
  // does this person suit this seat? Added positions borrow the fits of related seats.
  const fitsSeat = (p, sid) => { const s = SEAT[sid]; return s && s.fit ? s.fit.split(" ").some((t) => p.tags.includes(t)) : p.tags.includes(sid); };
  const blocked = (pid) => (RELATIVES[st.pres] || []).includes(pid);
  const CAB_SEATS = SEATS.filter((s) => s.g !== "ww");
  const TAB_NAME = Object.fromEntries(BANK_TABS.map((t) => [t.id, t.t]));

  // ---------- state ----------
  let st = { pres: null, custom: null, cabs: {}, extras: {} };
  try { st = Object.assign(st, JSON.parse(localStorage.getItem("cb1") || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem("cb1", JSON.stringify(st)); } catch (e) {} };
  let tab = "all", q = "", party = "", target = null, pending = null;

  const BLANK = {}; // shown blurred behind the start screen before anyone is picked
  const cab = () => (st.pres ? (st.cabs[st.pres] ||= {}) : BLANK);
  st.extras ||= {};
  const extras = () => (st.pres ? (st.extras[st.pres] ||= []) : []);
  // put this president's added positions into the seat list
  function syncExtras() {
    for (let i = SEATS.length - 1; i >= 0; i--) if (SEATS[i].g === "extra") { delete SEAT[SEATS[i].id]; SEATS.splice(i, 1); }
    const at = SEATS.findIndex((s) => s.g === "ww");
    extras().forEach((x, k) => { const s = Object.assign({ g: "extra" }, x); SEATS.splice(at + k, 0, s); SEAT[s.id] = s; });
  }
  const presPerson = () => (!st.pres ? { id: "", name: "—", title: "Pick a party to begin", st: "", grp: "out", party: "R" } : st.pres === "custom" ? st.custom && { id: "custom", name: st.custom.name, title: "Write-in", st: st.custom.st, grp: "out", party: st.custom.party || "R" } : BY_ID[st.pres]);
  const seatOf = (pid) => Object.keys(cab()).find((k) => cab()[k] === pid);
  const initials = (n) => n.replace(/^(Gen\.|Adm\.)\s+/, "").replace(/\b(Jr\.|Sr\.|III|II)\b/g, "").split(/[\s-]+/).filter(Boolean).map((w) => w[0]).filter((c) => /[A-Za-z]/.test(c)).slice(0, 2).join("").toUpperCase();
  const medal = () => "";
  const filled = () => CAB_SEATS.filter((s) => cab()[s.id]).length;

  let toastT;
  function toast(msg) {
    const t = $("#cb-toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2400);
  }

  // ---------- step 1: choose a president ----------
  let pickParty = null;
  const presSide = () => (st.pres === "custom" ? (st.custom && st.custom.party) || "R" : PRESIDENTS_D.includes(st.pres) ? "D" : "R");
  function renderPick() {
    const chosen = !!pickParty;
    $("#cb-party-cards").hidden = chosen;
    $("#cb-backparty").hidden = !chosen;
    $("#cb-writein").hidden = !chosen;
    $("#cb-pres-grid").hidden = !chosen;
    $("#cb-pick-eyebrow").textContent = chosen ? (pickParty === "D" ? "The Democratic field" : "The Republican field") : "Step one";
    $("#cb-pick-h1").textContent = chosen ? "Choose Your President" : "Choose Your Party";
    $("#cb-pick-lede").textContent = chosen ? "Take anyone from the 2028 field, then fill every seat in the Cabinet." : "Pick a side, then pick your president from the 2028 field and fill every seat in the Cabinet.";
    $("#cb-party-n-r").textContent = `${PRESIDENTS.length} contenders`;
    $("#cb-party-n-d").textContent = `${PRESIDENTS_D.length} contenders`;
    document.querySelector(".cb-pick").classList.toggle("is-d", pickParty === "D");
    if (!chosen) return;
    const list = pickParty === "D" ? PRESIDENTS_D : PRESIDENTS;
    $("#cb-pres-grid").innerHTML = list.map((id) => {
      const p = BY_ID[id]; const n = Object.keys(st.cabs[id] || {}).length;
      return `<button class="cb-pres-card" data-pres="${id}">${medal(p)}<span><b>${esc(p.name)}</b><small>${esc(p.title)}${p.st ? " · " + p.st : ""}</small>${n ? `<span class="cb-saved">Saved Cabinet · ${n} seat${n === 1 ? "" : "s"}</span>` : ""}</span></button>`;
    }).join("");
    if (st.custom && (st.custom.party || "R") === pickParty) { $("#cb-wi-name").value = st.custom.name; $("#cb-wi-state").value = st.custom.st || ""; }
    else { $("#cb-wi-name").value = ""; $("#cb-wi-state").value = ""; }
  }
  // the start screen floats over the blurred builder, like the coach builder
  function show(step) {
    const pick = step === "pick";
    $("#cb-build").hidden = false;
    renderAll();
    $("#cb-pick").hidden = !pick;
    document.body.classList.toggle("cb-picking", pick);
    if (pick) { renderPick(); $("#cb-pick").scrollTop = 0; $("#cb-pick-close").hidden = !st.pres; }
    else window.scrollTo(0, 0);
  }
  function choosePres(id) {
    st.pres = id;
    // The president can't also sit in his own Cabinet.
    const c = cab(); for (const k in c) if (c[k] === id) delete c[k];
    target = null; save(); show("build");
  }

  // ---------- step 2: the builder ----------
  function renderPresBar() {
    const p = presPerson();
    $("#cb-pres-name").textContent = "President " + p.name;
    $("#cb-pres-sub").textContent = st.pres === "custom" ? `Write-in${p.st ? " · " + p.st : ""}` : `${p.title}${p.st ? " · " + p.st : ""}`;
  }

  function seatHTML(s) {
    const pid = cab()[s.id], p = pid && BY_ID[pid];
    const tgt = target === s.id ? " is-target" : "";
    const kind = s.g === "extra" ? `<span class="cb-seat-kind">${esc(EXTRA_KINDS[s.kind].t)}</span>` : "";
    if (!p) return `<div class="cb-seat is-empty${tgt}" data-seat="${s.id}" role="button" tabindex="0"><span class="cb-seat-txt">${kind}<span class="cb-seat-role">${esc(s.t)}</span><span class="cb-seat-name">${target === s.id ? "Choosing now…" : "Vacant"}</span></span>${s.g === "extra" ? `<button class="cb-seat-x" data-delpos="${s.id}" aria-label="Remove this position" title="Remove this position">×</button>` : ""}</div>`;
    return `<div class="cb-seat${tgt}" data-seat="${s.id}" role="button" tabindex="0">${medal(p)}<span class="cb-seat-txt">${kind}<span class="cb-seat-role">${esc(s.t)}</span><span class="cb-seat-name">${esc(p.name)}</span><span class="cb-seat-from">${esc(p.title)}${p.st ? " · " + p.st : ""}</span></span><button class="cb-seat-x" data-remove="${s.id}" aria-label="Remove ${esc(p.name)}">×</button></div>`;
  }
  function renderSeats() {
    $("#cb-seats").innerHTML = GROUPS.map((g) => {
      const seats = SEATS.filter((s) => s.g === g.id);
      if (!seats.length) return g.id === "extra" ? `<div class="cb-group cb-group-add"><button class="cb-addpos" data-act="addpos">+ Add a position <span>Cabinet rank, special envoy or White House adviser</span></button></div>` : "";
      const n = seats.filter((s) => cab()[s.id]).length;
      return `<div class="cb-group cb-group-${g.id}"><div class="cb-group-h"><h3>${esc(g.t)}${seats.length > 1 ? ` · ${n}/${seats.length}` : ""}</h3>${g.note ? `<span>${esc(g.note)}</span>` : ""}</div><div class="cb-seats">${seats.map(seatHTML).join("")}</div>${g.id === "extra" ? `<button class="cb-addpos" data-act="addpos">+ Add another position</button>` : ""}</div>`;
    }).join("");
    const f = filled();
    $("#cb-count").textContent = f; $("#cb-count-m").textContent = `${f}/24`;
    $("#cb-meter").style.width = (f / 24) * 100 + "%";
    renderSug();
  }

  const STATES = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" "));
  function matches(p) {
    if (!q) return true;
    if (q.length === 2 && STATES.has(q.toUpperCase())) return p.st === q.toUpperCase(); // "ND" = everyone from North Dakota
    const hay = `${p.name} ${p.title} ${p.st} ${TAB_NAME[p.grp]}`.toLowerCase();
    return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
  }
  function personHTML(p, why) {
    const isPres = p.id === st.pres, at = seatOf(p.id);
    let btn;
    if (isPres) btn = `<button class="cb-p-btn" disabled>President</button>`;
    else if (blocked(p.id)) btn = `<button class="cb-p-btn" disabled title="Federal anti-nepotism law">Barred</button>`;
    else if (target) btn = `<button class="cb-p-btn" data-pick="${p.id}">${at === target ? "Seated" : "Nominate"}</button>`;
    else btn = `<button class="cb-p-btn${at ? " alt" : ""}" data-nom="${p.id}">${at ? "Move" : "Nominate"}</button>`;
    return `<div class="cb-person${at ? " is-used" : ""}${isPres ? " is-pres" : ""}">${medal(p)}<div class="cb-p-txt"><div class="cb-p-name"><button class="cb-namebtn" data-info="${p.id}">${esc(p.name)}</button>${p.st ? `<span class="cb-p-st${p.party === "D" ? " d" : p.party === "I" ? " i" : ""}">${["sen", "house", "gov"].includes(p.grp) ? p.party + "-" : ""}${p.st}</span>` : ""}</div><div class="cb-p-title">${esc(p.title)}</div>${P25[p.id] && tab === "p25" ? `<div class="cb-p-why">${esc(P25[p.id])}</div>` : ""}${why ? `<div class="cb-p-why">${esc(why)}</div>` : ""}${at ? `<span class="cb-p-seat">${isPres ? "" : "Nominated: " + esc(SEAT[at].s)}</span>` : ""}</div>${btn}</div>`;
  }
  function renderBank() {
    $("#cb-tabs").innerHTML = BANK_TABS.map((t) => `<button data-tab="${t.id}" class="${t.id === tab ? "on" : ""}" role="tab"${t.long ? ` title="${t.long}"` : ""}>${esc(t.t)}</button>`).join("");
    const tb = $("#cb-target");
    if (target) {
      tb.hidden = false;
      tb.innerHTML = `<span>Nominating for <b>${esc(SEAT[target].t)}</b></span><button data-act="untarget">Cancel</button>`;
    } else tb.hidden = true;

    let list = PEOPLE.filter((p) => (tab === "all" || p.grp === tab || (tab === "p25" && P25[p.id])) && (!party || p.party === party) && matches(p));
    // Congress and governors read best in state order
    const byState = (a, b) => a.st.localeCompare(b.st) || a.name.localeCompare(b.name);
    if (["sen", "house", "gov"].includes(tab)) list = list.slice().sort(byState);
    let html = "";
    if (target) {
      const tied = new Map(conns().filter((c) => c[2].split(" ").includes(target)).map((c) => [c[0], c[1]]));
      const ties = list.filter((p) => tied.has(p.id));
      const fit = list.filter((p) => fitsSeat(p, target) && p.id !== st.pres && !tied.has(p.id));
      const rest = list.filter((p) => !fit.includes(p) && !tied.has(p.id));
      if (ties.length) html += `<div class="cb-sub-h">Tied to President ${esc(presPerson().name)}</div>` + ties.map((p) => personHTML(p, tied.get(p.id))).join("");
      if (fit.length) html += `<div class="cb-sub-h">Good fits for ${esc(SEAT[target].s)}</div>` + fit.map((p) => personHTML(p)).join("");
      if (rest.length) html += `<div class="cb-sub-h">Everyone else</div>` + rest.map((p) => personHTML(p)).join("");
    } else if (tab === "all" && !q) {
      html = BANK_TABS.filter((t) => t.id !== "all" && t.id !== "p25").map((t) => `<div class="cb-sub-h">${esc(t.long || t.t)}</div>` + list.filter((p) => p.grp === t.id).sort((a, b) => ["sen", "house", "gov"].includes(t.id) ? byState(a, b) : 0).map((p) => personHTML(p)).join("")).join("");
    } else html = list.map((p) => personHTML(p)).join("");
    $("#cb-list").innerHTML = html || `<div class="cb-empty">No one matches “${esc(q)}”.</div>`;
    requestAnimationFrame(arrows);
    $("#cb-bank-n").textContent = `${list.length} ${list.length === 1 ? "person" : "people"}`;
  }
  // ---------- suggestions: people with a real tie to this president ----------
  let sugOpen = true, sugCircle = "all", sugSeat = "";
  try { sugOpen = localStorage.getItem("cb-sug") !== "0"; } catch (e) {}
  const conns = () => (CONNECTIONS[st.pres] || []).filter(([id]) => BY_ID[id] && id !== st.pres);
  function renderSug() {
    const box = $("#cb-sug"), p = presPerson(), list = conns();
    let shown, chips = "";
    if (sugSeat) {
      // one position: this president's people who fit it first, then everyone else who fits it
      const tied = list.filter((c) => c[2].split(" ").includes(sugSeat) || (SEAT[sugSeat] && SEAT[sugSeat].fit && c[2] && SEAT[sugSeat].fit.split(" ").some((t) => c[2].split(" ").includes(t)))).map((c) => [c[0], c[1], sugSeat, "Tied to the President"]);
      const tiedIds = new Set(tied.map((c) => c[0]));
      const fits = PEOPLE.filter((x) => fitsSeat(x, sugSeat) && !blocked(x.id) && x.id !== st.pres && !tiedIds.has(x.id)).map((x) => [x.id, "", sugSeat, "Good fit"]);
      shown = tied.concat(fits);
    } else {
      const circles = [...new Set(list.map((c) => c[3]).filter(Boolean))];
      if (!circles.includes(sugCircle)) sugCircle = "all";
      chips = circles.length > 1 ? `<div class="cb-sug-chips">${["all", ...circles].map((c) => `<button data-circle="${esc(c)}" class="${c === sugCircle ? "on" : ""}">${c === "all" ? "All " + list.length : esc(c) + " " + list.filter((x) => x[3] === c).length}</button>`).join("")}</div>` : "";
      shown = sugCircle === "all" ? list : list.filter((c) => c[3] === sugCircle);
    }
    const sorted = shown.map((c, i) => ({ c, i, at: seatOf(c[0]) })).sort((a, b) => (!!a.at - !!b.at) || a.i - b.i);
    const open = list.filter(([id]) => !seatOf(id) && !blocked(id)).length;
    const cards = sorted.map(({ c: [id, why, seats, circle], at }) => {
      const x = BY_ID[id];
      const btns = (blocked(id) ? [] : seats.split(" ").filter((sid) => SEAT[sid])).map((sid) => {
        const h = cab()[sid], mine = h === id;
        return `<button class="cb-sug-seat${mine ? " on" : ""}" data-sugseat="${sid}" data-sugid="${id}"${mine ? " disabled" : ""} title="${h && !mine ? "Replaces " + esc(BY_ID[h].name) : ""}">${esc(SEAT[sid].s)}${h && !mine ? "<i>taken</i>" : ""}</button>`;
      }).join("");
      return `<article class="cb-sug-card${at ? " is-used" : ""}">${circle ? `<span class="cb-sug-circle">${esc(circle)}</span>` : ""}<button class="cb-namebtn cb-sug-name" data-info="${x.id}">${esc(x.name)}</button><span class="cb-sug-title">${esc(x.title)}${x.st ? " · " + x.st : ""}</span>${why ? `<p class="cb-sug-why">${esc(why)}</p>` : ""}${at ? `<span class="cb-sug-at">Nominated: ${esc(SEAT[at].s)}</span>` : ""}${btns ? `<span class="cb-sug-lbl">Could serve as</span><div class="cb-sug-seats">${btns}</div>` : `<span class="cb-sug-lbl cb-sug-barred">Informal adviser only</span>`}</article>`;
    }).join("");
    box.innerHTML = `<div class="cb-panel-head cb-sug-head"><h2>Suggested Picks</h2><span class="cb-sug-for">${sugSeat ? `Best picks for ${esc(SEAT[sugSeat].t)} · ${shown.filter((c) => !seatOf(c[0])).length} available` : `People with real ties to President ${esc(p.name)} · ${open} still available`}</span><label class="cb-sug-pos"><span>Position</span><select id="cb-sug-pos"><option value="">All positions</option>${GROUPS.map((g) => `<optgroup label="${esc(g.t)}">${SEATS.filter((x) => x.g === g.id).map((x) => `<option value="${x.id}"${x.id === sugSeat ? " selected" : ""}>${esc(x.t)}${cab()[x.id] ? " ✓" : ""}</option>`).join("")}</optgroup>`).join("")}</select></label><button class="cb-sug-toggle" data-act="sug-toggle" aria-expanded="${sugOpen}">${sugOpen ? "Hide" : "Show"}</button></div>${sugOpen && !shown.length ? `<p class="cb-sug-empty">${st.pres === "custom" ? "Connections are built for the candidates in the field. Pick a position above to see the best fits for it." : "No close connections on file yet. Pick a position above to see the best fits for it."}</p>` : ""}${sugOpen && shown.length ? chips + `<div class="cb-scroll cb-sug-scroll"><button class="cb-arrow l" data-scroll="-1" aria-label="Scroll left" hidden>‹</button><div class="cb-sug-row">${cards}</div><button class="cb-arrow r" data-scroll="1" aria-label="Scroll right" hidden>›</button></div>` : ""}`;
    requestAnimationFrame(arrows);
    return;
  }
  // left/right arrows on any sideways-scrolling row; they only show when there's more to see
  function arrows() {
    document.querySelectorAll(".cb-scroll").forEach((w) => {
      const row = w.children[1]; if (!row) return;
      w.querySelector(".l").hidden = row.scrollLeft <= 2;
      w.querySelector(".r").hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
    });
  }
  document.addEventListener("scroll", (e) => { if (e.target.closest && e.target.closest(".cb-scroll")) arrows(); }, true);
  window.addEventListener("resize", arrows);
  function renderAll() { syncExtras(); renderPresBar(); renderSug(); renderSeats(); renderBank(); }

  // ---------- nominating ----------
  function seat(seatId, pid) {
    if (blocked(pid)) { toast("Federal anti-nepotism law bars a president from appointing a relative"); return; }
    const c = cab(), old = seatOf(pid), prev = c[seatId];
    if (old) delete c[old];
    c[seatId] = pid;
    save();
    const p = BY_ID[pid];
    toast(prev && prev !== pid ? `${p.name} replaces ${BY_ID[prev].name} as ${SEAT[seatId].s}` : `${p.name} nominated: ${SEAT[seatId].t}`);
  }
  function setTarget(id) {
    target = id; if (id) sugSeat = id; renderSeats(); renderBank();
    if (window.matchMedia("(max-width: 760px)").matches) pane("bank");
    $("#cb-list").scrollTop = 0;
  }
  function openModal(pid) {
    const p = BY_ID[pid]; pending = pid;
    $("#cb-m-who").innerHTML = `${medal(p)}<div><h3 id="cb-m-name">${esc(p.name)}</h3><p>${esc(p.title)}${p.st ? " · " + p.st : ""}</p></div>`;
    const fit = SEATS.filter((s) => fitsSeat(p, s.id));
    const others = SEATS.filter((s) => !fitsSeat(p, s.id));
    const opt = (s) => { const h = cab()[s.id]; return `<option value="${s.id}">${esc(s.t)}${h ? (h === pid ? " (his seat now)" : " — " + esc(BY_ID[h].name)) : ""}</option>`; };
    const grp = (label, arr) => arr.length ? `<optgroup label="${label}">${arr.map(opt).join("")}</optgroup>` : "";
    $("#cb-m-seat").innerHTML = grp("Good fits", fit) + grp("Cabinet", others.filter((s) => s.g !== "ww" && s.g !== "extra")) + grp("Added positions", others.filter((s) => s.g === "extra")) + grp("West Wing", others.filter((s) => s.g === "ww"));
    const firstOpen = fit.find((s) => !cab()[s.id]) || fit[0] || CAB_SEATS.find((s) => !cab()[s.id]) || SEATS[0];
    $("#cb-m-seat").value = seatOf(pid) || firstOpen.id;
    note();
    $("#cb-modal").hidden = false;
    $("#cb-m-seat").focus({ preventScroll: true });
  }
  function note() {
    const sid = $("#cb-m-seat").value, h = cab()[sid], at = seatOf(pending);
    const n = [];
    if (h && h !== pending) n.push(`Replaces ${BY_ID[h].name}, who goes back to the candidates.`);
    if (at && at !== sid) n.push(`Moves over from ${SEAT[at].s}, leaving that seat open.`);
    $("#cb-m-note").textContent = n.join(" ");
  }
  const closeModal = () => { $("#cb-modal").hidden = true; pending = null; };

  function pane(id) {
    document.querySelectorAll(".cb-mtabs button").forEach((b) => b.classList.toggle("on", b.dataset.pane === id));
    document.querySelectorAll(".cb-grid > [data-pane]").forEach((el) => el.classList.toggle("on", el.dataset.pane === id));
    const grid = document.querySelector(".cb-grid"), tabs = document.querySelector(".cb-mtabs");
    const top = grid.getBoundingClientRect().top + window.scrollY - tabs.offsetHeight - 8;
    if (window.scrollY > top) window.scrollTo(0, top);
  }

  // ---------- profile cards ----------
  const WIKI_SUM = {};
  const GRP_NAME = { adm: "Trump administration", sen: "U.S. Senate", house: "U.S. House", gov: "Governors", former: "Former official", out: "Outside government" };
  // why this person fits a seat, built from their record when there's no hand-written line
  const REASONS = {
    mil: [/veteran|army|navy|marine|air force|west point|pilot|green beret|seal|joint chiefs|military|guard/i, "Military service background"],
    law: [/prosecutor|attorney general|lawyer|u\.s\. attorney|judge|justice|solicitor general|litigator|fbi|counsel/i, "Legal and law-enforcement background"],
    money: [/ceo|hedge|bank|investor|wall street|executive|business|finance|economist|treasur|founder|capital|dealer|developer|cantor|bridgewater|carlyle/i, "Business and finance background"],
    energy: [/oil|energy|fracking|natural resources|interior|utilit|bakken|public service commission/i, "Energy and natural resources background"],
    health: [/physician|doctor|surgeon|health|medic|nih|fda|maha|pediatric/i, "Medical and health background"],
    world: [/foreign|ambassador|intelligence|diplomat|national security|envoy|u\.n\.|state department|secretary of state|negotiat/i, "Foreign-policy and national security background"],
    border: [/immigration|border|ice\b|homeland|law enforcement/i, "Immigration and security background"],
    school: [/school|education|professor|teacher|universit|theorist/i, "Education background"],
    ops: [/chief of staff|campaign|strategist|press|communications|host|commentator|spokes/i, "Political operations background"],
    farm: [/farm|agricultur|rancher/i, "Farm and agriculture background"],
    gov: [/governor/i, "Has run a state government"],
  };
  const SEAT_REASONS = { defense: ["mil", "world"], va: ["mil"], ag: ["law"], counsel: ["law"], treasury: ["money"], nec: ["money"], omb: ["money", "gov"], commerce: ["money"], sba: ["money"], ustr: ["money", "world"],
    energy: ["energy", "money"], interior: ["energy", "gov"], epa: ["energy"], hhs: ["health"], state: ["world"], un: ["world"], nsa: ["world", "mil"], dni: ["world", "law"], cia: ["world", "mil"],
    dhs: ["border", "law", "mil"], edu: ["school", "gov"], chief: ["ops", "gov"], press: ["ops"], agri: ["farm", "gov"], hud: ["gov", "money"], dot: ["gov", "money"], labor: ["gov"], vp: ["gov", "world"] };
  // why this person fits a seat, built from their record and profile
  function reasonFor(p, sid) {
    const s = SEAT[sid], t = p.title.toLowerCase(), word = s.s.toLowerCase();
    if (cab()[sid] === p.id) return "Holds this seat in your Cabinet now";
    if (CURRENT[sid] === p.id) return "Holds this job in the Trump administration today";
    if (/^fmr\./.test(t) && t.includes(s.t.toLowerCase())) return "Has already done this job";
    const text = `${p.title} ${QUAL[p.id] || ""}`;
    const keys = SEAT_REASONS[sid] || (s.fit ? s.fit.split(" ").flatMap((x) => SEAT_REASONS[x] || []) : []);
    const hit = keys.map((k) => REASONS[k]).find(([re]) => re.test(text));
    const cur = Object.keys(CURRENT).find((k) => CURRENT[k] === p.id && k !== sid);
    const parts = [];
    if (hit) parts.push(hit[1]);
    if (cur) parts.push(`in the Cabinet today as ${SEAT[cur].s}`);
    else if (/senator|senate/.test(t)) parts.push("senator who knows the confirmation process");
    else if (/congress|house/.test(t) && !hit) parts.push("member of Congress who has worked on these issues");
    else if (p.grp === "gov" && !hit) parts.push("has run a state government");
    if (parts.length) { const r = parts.join(" · "); return r[0].toUpperCase() + r.slice(1); }
    return p.grp === "out" ? "Brings outside experience to this area" : "Record lines up with this job";
  }
  function openInfo(pid) {
    const p = BY_ID[pid]; if (!p) return;
    infoFor = pid; renderInfo(); $("#cb-info").hidden = false;
    const page = WIKI[pid] || p.name;
    if (!WIKI_SUM[page]) {
      WIKI_SUM[page] = "loading";
      fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.replace(/ /g, "_"))}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { WIKI_SUM[page] = j && j.type !== "disambiguation" && j.extract && j.extract.includes(p.name.split(" ").pop().replace(/[^A-Za-zÀ-ÿ-]/g, "")) ? { text: j.extract, url: j.content_urls && j.content_urls.desktop.page } : "none"; if (infoFor === pid) renderInfo(); })
        .catch(() => { WIKI_SUM[page] = "none"; if (infoFor === pid) renderInfo(); });
    }
  }
  let infoFor = null;
  function renderInfo() {
    const p = BY_ID[infoFor]; if (!p) return;
    const page = WIKI[p.id] || p.name, sum = WIKI_SUM[page];
    const at = seatOf(p.id), pres = presPerson();
    const tie = (CONNECTIONS[st.pres] || []).find((c) => c[0] === p.id);
    const other = Object.keys(CONNECTIONS).filter((k) => k !== st.pres && CONNECTIONS[k].some((c) => c[0] === p.id)).map((k) => BY_ID[k].name);
    const seats = SEATS.filter((s) => fitsSeat(p, s.id));
    const tieSeats = tie && tie[2] ? tie[2].split(" ") : [];
    seats.sort((a, b) => (tieSeats.includes(b.id) - tieSeats.includes(a.id)));
    const bio = sum === "loading" || !sum ? `<p class="cb-i-muted">Loading background…</p>` : sum === "none" ? "" : `<p>${esc(sum.text)}</p>${sum.url ? `<a class="cb-i-src" href="${esc(sum.url)}" target="_blank" rel="noopener">Wikipedia</a>` : ""}`;
    const fitRows = blocked(p.id) ? `<p class="cb-i-warn">Federal anti-nepotism law bars a president from appointing a relative to the Cabinet. Could only advise informally.</p>` :
      seats.length ? seats.map((s) => { const h = cab()[s.id]; const mine = h === p.id; return `<div class="cb-i-fit"><div><b>${esc(s.t)}</b><span>${esc(reasonFor(p, s.id))}${h && !mine ? ` · now held by ${esc(BY_ID[h].name)}` : ""}</span></div>${p.id === st.pres ? "" : `<button class="cb-sug-seat${mine ? " on" : ""}" data-sugseat="${s.id}" data-sugid="${p.id}"${mine ? " disabled" : ""}>${mine ? "Seated" : h ? "Swap in" : "Nominate"}</button>`}</div>`; }).join("") : `<p class="cb-i-muted">No obvious seat — you can still nominate anywhere.</p>`;
    $("#cb-info-body").innerHTML = `
      <p class="cb-eyebrow">${esc(GRP_NAME[p.grp])}${p.id === st.pres ? " · The President" : at ? " · Nominated: " + esc(SEAT[at].s) : ""}</p>
      <h3 class="cb-i-name">${esc(p.name)}</h3>
      <p class="cb-i-title">${esc(p.title)}${p.st ? ` · <span class="cb-p-st${p.party === "D" ? " d" : p.party === "I" ? " i" : ""}">${["sen", "house", "gov"].includes(p.grp) ? p.party + "-" : ""}${p.st}</span>` : ""}</p>
      ${QUAL[p.id] ? `<p class="cb-i-qual">${esc(QUAL[p.id])}</p>` : ""}
      ${tie ? `<div class="cb-i-sec"><h4>Ties to President ${esc(pres.name)}</h4><p class="cb-sug-why">${esc(tie[1])}</p>${tie[3] ? `<span class="cb-sug-circle">${esc(tie[3])}</span>` : ""}</div>` : ""}
      ${P25[p.id] ? `<div class="cb-i-sec"><h4>Heritage / Project 2025</h4><p>${esc(P25[p.id])}.</p></div>` : ""}
      ${bio ? `<div class="cb-i-sec"><h4>Background</h4>${bio}</div>` : ""}
      <div class="cb-i-sec"><h4>Why they fit</h4>${fitRows}</div>
      ${other.length ? `<p class="cb-i-also">Also tied to ${other.map(esc).join(", ")}</p>` : ""}
      ${!blocked(p.id) && p.id !== st.pres ? `<div class="cb-m-btns">${at ? `<button class="cb-btn cb-btn-gold" data-act="info-replace">Replace in this seat</button>` : ""}<button class="cb-btn cb-btn-plain" data-nom="${p.id}">${at ? "Move to another seat…" : "Nominate to another seat…"}</button></div>` : ""}`;
  }
  const closeInfo = () => { $("#cb-info").hidden = true; infoFor = null; };

  // ---------- consulting firm ----------
  const CONFIRMED = /secretary|director|ambassador|administrator|commissioner|chair of|attorney general|solicitor general|trade representative|under secretary|governor of the federal/i;
  // score one person for one seat under a firm's weights; returns the score and the reasons behind it
  function vet(p, sid, firm) {
    const s = SEAT[sid], w = firm.w, t = p.title, why = [];
    let sc = 0;
    const fit = fitsSeat(p, sid);
    const tie = (CONNECTIONS[st.pres] || []).find((c) => c[0] === p.id);
    const tieFits = tie && tie[2] && (tie[2].split(" ").includes(sid) || (s.fit && s.fit.split(" ").some((x) => tie[2].split(" ").includes(x))));
    if (!fit && !tieFits) return null;
    if (fit) { sc += w.fit; const r = reasonFor(p, sid); if (!/^Holds this|^Has already|^Brings outside|^Record lines/.test(r)) r.split(" · ").forEach((x) => why.push(x.charAt(0).toUpperCase() + x.slice(1))); }
    if (tie) { sc += tieFits ? w.tie : w.tie / 3; why.unshift(`Tie to you: ${tie[1]}`); }
    if (CURRENT[sid] === p.id) { sc += w.cur; why.unshift("Already does this job today — no learning curve"); }
    const dept = s.t.replace(/^Secretary of (the )?/, "").replace(/^Director of (the )?/, "");
    if (/^Deputy (Secretary|Attorney General|Director)/.test(t) && (t.includes(dept) || (sid === "ag" && /Attorney General/.test(t)))) { sc += w.dep; why.unshift("The No. 2 in that department — already knows the building"); }
    if (/^Fmr\./.test(t) && t.includes(s.t)) { sc += w.past; why.unshift("Has done this exact job before"); }
    const side = presSide();
    if (P25[p.id]) { if (side === "R") { sc += w.p25; if (w.p25 > 0) why.push(`Project 2025: ${P25[p.id]}`); } else sc -= Math.abs(w.p25) + 25; }
    if (p.grp === "sen" && /^Senator/.test(t)) { sc += w.sen; if (w.sen > 10) why.push("Sitting senator — the Senate rarely rejects one of its own"); }
    const cross = side === "D" ? p.party === "R" : p.party !== "R";
    if (cross) { sc += w.xparty; if (w.xparty > 0) why.push("Shows you're willing to reach across the aisle"); }
    if (p.grp === "out") { sc += w.out; if (w.out > 10) why.push("Real-world experience from outside Washington"); }
    if (/governor/i.test(t) || /governor/i.test(QUAL[p.id] || "")) sc += w.gov;
    if (QUAL[p.id]) sc += w.prof;
    if (/elect|leaving office/i.test(t)) sc -= 12; // just elected to something else
    const conf = sid === "vp" ? "None needed — the running mate is elected with you" : p.grp === "sen" && /^Senator/.test(t) ? "Easy — a sitting senator" : CONFIRMED.test(t) ? "Smooth — confirmed by the Senate before" : P25[p.id] ? "Contested — expect a fight over Project 2025" : (presSide() === "D" ? p.party === "R" : p.party !== "R") ? (presSide() === "D" ? "Bipartisan — Republicans likely on board" : "Bipartisan — Democrats likely on board") : "Moderate — a first-time nominee";
    const list = [...new Set(why)].slice(0, 3);
    if (QUAL[p.id]) list.push(`Track record: ${QUAL[p.id]}`);
    return { p, sc, why: list, conf };
  }
  // the firm's slate: best available person per seat, no one recommended twice
  function slate(firm, scope) {
    const used = new Set(Object.values(cab())); used.add(st.pres);
    const seats = SEATS.filter((s) => (scope === "all" ? true : !cab()[s.id]) && (s.g !== "ww" || scope === "all"));
    const picks = [];
    seats.forEach((s) => {
      const pool = PEOPLE.filter((p) => !blocked(p.id) && p.id !== st.pres && (scope === "all" ? cab()[s.id] === p.id || !used.has(p.id) : !used.has(p.id)))
        .map((p) => vet(p, s.id, firm)).filter(Boolean).sort((a, b) => b.sc - a.sc);
      if (!pool.length) return;
      picks.push({ s, top: pool[0], alts: pool.slice(1, 3) });
      used.add(pool[0].p.id);
    });
    return picks;
  }
  let firm = null, firmScope = "open", firmPicks = [];
  function openFirms() {
    $("#cb-firm-list").innerHTML = FIRMS.map((f) => `<button class="cb-firm" data-firm="${f.id}"><span class="cb-firm-tag">${esc(f.tag)}</span><b>${esc(f.name)}</b><span>${esc(presSide() === "D" && f.pitchD ? f.pitchD : f.pitch)}</span></button>`).join("");
    $("#cb-firms").hidden = false;
  }
  function sentence(r, s) {
    const lead = `Sir, we recommend ${r.p.name} for ${s.t}.`;
    if (!r.why.length) return lead + ` ${r.p.name.split(" ").pop()} has the right background for the job.`;
    const w = r.why.map((x) => x.replace(/^His |^Her /, "").replace(/\.$/, ""));
    const last = w.length > 1 ? w.slice(0, -1).join(", ") + " and " + w[w.length - 1] : w[0];
    return `${lead} We think so because ${r.p.name.split(" ").pop()} ${last.replace(/^(he|she) /i, "")}.`;
  }
  function renderMemo() {
    const p = presPerson();
    firmPicks = slate(firm, firmScope);
    const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    const rows = firmPicks.map(({ s, top, alts }) => {
      const now = cab()[s.id], same = now === top.p.id;
      return `<article class="cb-memo-rec">
        <div class="cb-memo-seat">${esc(s.t)}${now && !same ? ` <i>· now ${esc(BY_ID[now].name)}</i>` : ""}</div>
        <h4><button class="cb-namebtn" data-info="${top.p.id}">${esc(top.p.name)}</button></h4>
        <div class="cb-memo-who">${esc(top.p.title)}</div>
        <p class="cb-memo-text">${same ? `Sir, we'd keep ${esc(top.p.name)} in this seat. Here's why:` : `Sir, we recommend ${esc(top.p.name)} for ${esc(s.t)}. Here's why:`}</p>
        <ul class="cb-memo-why">${(top.why.length ? top.why : ["Right background for the job"]).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <div class="cb-memo-meta"><span>Confirmation: ${esc(top.conf)}</span></div>
        <div class="cb-memo-acts">${same ? `<span class="cb-memo-done">In place</span>` : `<button class="cb-btn cb-btn-gold" data-accept="${s.id}" data-pid="${top.p.id}">Take the advice</button>`}
          ${alts.length ? `<span class="cb-memo-alt">Also vetted: ${alts.map((a) => `<button class="cb-namebtn" data-info="${a.p.id}">${esc(a.p.name)}</button>`).join(", ")}</span>` : ""}</div>
      </article>`;
    }).join("");
    $("#cb-memo-body").innerHTML = `<div class="cb-memo">
      <div class="cb-memo-head"><p class="cb-eyebrow">Confidential</p><h2>Memorandum for the President</h2>
        <dl><dt>To</dt><dd>President ${esc(p.name)}</dd><dt>From</dt><dd>${esc(firm.name)} · ${esc(firm.tag)}</dd><dt>Date</dt><dd>${today}</dd><dt>Re</dt><dd>${firmScope === "all" ? "Second opinion on every seat" : "Recommended nominations for open seats"}</dd></dl></div>
      <div class="cb-memo-scope"><button data-scope="open" class="${firmScope === "open" ? "on" : ""}">Open seats</button><button data-scope="all" class="${firmScope === "all" ? "on" : ""}">Second opinion on every seat</button></div>
      ${firmPicks.length ? `<p class="cb-memo-intro">Mr. President, we vetted ${PEOPLE.length} people against ${firmPicks.length} ${firmPicks.length === 1 ? "seat" : "seats"}. ${esc(presSide() === "D" && firm.pitchD ? firm.pitchD : firm.pitch)} Here is who we'd send to the Senate.</p>${rows}` : `<p class="cb-memo-intro">Mr. President, every seat is filled. Ask us for a second opinion on every seat if you'd like us to review your picks.</p>`}
    </div>`;
    $("#cb-memo-all").hidden = !firmPicks.some(({ s, top }) => cab()[s.id] !== top.p.id);
  }
  function hireFirm(id) { firm = FIRMS.find((f) => f.id === id); $("#cb-firms").hidden = true; renderMemo(); $("#cb-memo").hidden = false; document.body.style.overflow = "hidden"; $("#cb-memo .cb-done-scroll").scrollTop = 0; }
  const closeMemo = () => { $("#cb-memo").hidden = true; document.body.style.overflow = ""; };

  // ---------- adding a position ----------
  function openAdd() {
    const have = new Set(extras().map((x) => x.id));
    const opts = Object.keys(EXTRA_KINDS).map((k) => `<optgroup label="${esc(EXTRA_KINDS[k].t)}">${EXTRA_PRESETS.filter((x) => x.kind === k).map((x) => `<option value="${x.id}"${have.has(x.id) ? " disabled" : ""}>${esc(x.t)}${have.has(x.id) ? " (added)" : ""}</option>`).join("")}</optgroup>`).join("");
    $("#cb-add-pick").innerHTML = opts + `<option value="custom">Write my own…</option>`;
    $("#cb-add-pick").value = EXTRA_PRESETS.find((x) => !have.has(x.id))?.id || "custom";
    $("#cb-add-title").value = ""; addNote();
    $("#cb-add").hidden = false;
  }
  function addNote() {
    const v = $("#cb-add-pick").value, custom = v === "custom";
    $("#cb-add-custom").hidden = !custom;
    const kind = custom ? $("#cb-add-kind").value : EXTRA_PRESETS.find((x) => x.id === v).kind;
    let note = EXTRA_KINDS[kind].note;
    const title = $("#cb-add-title").value.trim();
    if (custom && /^(secretary|department)\b/i.test(title)) note = "A new department or Cabinet secretary takes an act of Congress, so a president can't add one on his own. Try a Cabinet-rank title, special envoy or adviser instead.";
    $("#cb-add-note").textContent = note;
  }
  function confirmAdd() {
    const v = $("#cb-add-pick").value;
    let pos;
    if (v === "custom") {
      const t = $("#cb-add-title").value.trim().replace(/\s+/g, " ");
      if (!t) return toast("Type a title for the position");
      if (/^(secretary|department)\b/i.test(t)) return toast("A new department takes an act of Congress");
      pos = { id: "x-c" + Date.now().toString(36), t, s: t.length > 28 ? t.slice(0, 26) + "…" : t, kind: $("#cb-add-kind").value, fit: "" };
    } else pos = Object.assign({}, EXTRA_PRESETS.find((x) => x.id === v));
    extras().push(pos); save(); $("#cb-add").hidden = true;
    renderAll(); toast(`Added: ${pos.t}`);
  }

  // ---------- finished Cabinet ----------
  function stats() {
    const ids = Object.values(cab()).map((id) => BY_ID[id]).filter(Boolean);
    const states = new Set(ids.map((p) => p.st).filter(Boolean));
    const women = ["rollins","mcmahon","loeffler","noem","britt","ernst","blackburn","moody","fischer","capito","scollins","murkowski","lummis","hydesmith","stefanik","fedorchak","mace","luna","sanders","reynolds","ivey","ayotte","haley","wiles","bondi","gabbard","chavezderemer","leavitt","devos","chao","nielsen","craft","mtg","rice"];
    const fromAdm = ids.filter((p) => p.grp === "adm").length;
    const holdover = CAB_SEATS.filter((s) => cab()[s.id] && CURRENT[s.id] === cab()[s.id]).length;
    return { states: states.size, women: ids.filter((p) => women.includes(p.id)).length, fromAdm, holdover };
  }
  function renderDone() {
    const p = presPerson(), s = stats(), vp = BY_ID[cab().vp];
    const row = (seat) => { const x = BY_ID[cab()[seat.id]]; return `<div class="cb-sheet-row${x ? "" : " vacant"}"><small>${esc(seat.s)}</small><b>${x ? esc(x.name) : "Vacant"}</b>${x ? `<span>${esc(x.title)}</span>` : ""}</div>`; };
    const ww = SEATS.filter((x) => x.g === "ww"), wwFilled = ww.some((x) => cab()[x.id]);
    $("#cb-done-body").innerHTML = `<div class="cb-sheet">
      <div class="cb-sheet-h"><div class="cb-rule" aria-hidden="true"></div><p class="cb-eyebrow">The Cabinet of</p><h2>President ${esc(p.name)}</h2><p>${filled()} of 24 seats filled</p></div>
      <div class="cb-sheet-vp"><small>Vice President</small><b>${vp ? esc(vp.name) : "Vacant"}</b>${vp ? `<span>${esc(vp.title)}</span>` : ""}</div>
      <span class="cb-sheet-grp">The Executive Departments</span><div class="cb-sheet-grid">${SEATS.filter((x) => x.g === "dept").map(row).join("")}</div>
      <span class="cb-sheet-grp">Cabinet-Level Officials</span><div class="cb-sheet-grid">${SEATS.filter((x) => x.g === "level").map(row).join("")}</div>
      ${SEATS.some((x) => x.g === "extra") ? `<span class="cb-sheet-grp">Added Positions</span><div class="cb-sheet-grid">${SEATS.filter((x) => x.g === "extra").map(row).join("")}</div>` : ""}
      ${wwFilled ? `<span class="cb-sheet-grp">The West Wing</span><div class="cb-sheet-grid">${ww.map(row).join("")}</div>` : ""}
      <div class="cb-sheet-stats"><span><b>${s.states}</b>states</span><span><b>${s.women}</b>women</span><span><b>${s.fromAdm}</b>from today's administration</span><span><b>${s.holdover}</b>kept in the same job</span></div>
      <p class="cb-sheet-foot">SethMitzel.com · Cabinet Builder</p></div>`;
    $("#cb-done").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function listText() {
    const p = presPerson();
    const lines = [`The Cabinet of President ${p.name}`, ""];
    SEATS.forEach((s) => { const x = BY_ID[cab()[s.id]]; if (x || s.g !== "ww") lines.push(`${s.t}: ${x ? x.name : "Vacant"}`); });
    lines.push("", "Build yours: https://sethmitzel.com/cabinet-builder.html");
    return lines.join("\n");
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); toast("Copied"); }
    catch (e) { const a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove(); toast("Copied"); }
  }

  // Share image: 1080 × 1350, navy with gold.
  async function shareImage() {
    try { await Promise.all([document.fonts.load('400 40px "Libre Caslon Text"'), document.fonts.load('700 18px "Public Sans"')]); } catch (e) {}
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"), p = presPerson();
    const SERIF = '"Libre Caslon Text", Georgia, serif', SANS = '"Public Sans", Arial, sans-serif';
    const g = x.createRadialGradient(W / 2, -200, 50, W / 2, 0, 1100); g.addColorStop(0, "#1d3a66"); g.addColorStop(1, "#0b1b33");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = "rgba(201,164,92,.55)"; x.lineWidth = 2; x.strokeRect(30, 30, W - 60, H - 60);
    x.textAlign = "center"; x.fillStyle = "#c9a45c";
    x.font = `700 22px ${SANS}`; spaced(x, "THE CABINET OF", W / 2, 110, 6);
    x.fillStyle = "#fff"; let size = 62; x.font = `400 ${size}px ${SERIF}`;
    const title = ("President " + p.name).toUpperCase();
    while (x.measureText(title).width > W - 140 && size > 34) { size -= 2; x.font = `400 ${size}px ${SERIF}`; }
    x.fillText(title, W / 2, 182);
    x.fillStyle = "#c9a45c"; x.fillRect(W / 2 - 60, 212, 120, 2);
    const vp = BY_ID[cab().vp];
    x.font = `700 18px ${SANS}`; spaced(x, "VICE PRESIDENT", W / 2, 262, 5);
    x.fillStyle = "#fff"; x.font = `400 40px ${SERIF}`; x.fillText(vp ? vp.name : "Vacant", W / 2, 310);
    const seats = SEATS.filter((s) => s.g === "dept" || s.g === "level");
    const colW = (W - 140) / 2, top = 368, rowH = 72;
    x.textAlign = "left";
    seats.forEach((s, i) => {
      const col = i < 12 ? 0 : 1, r = i < 12 ? i : i - 12;
      const px = 70 + col * colW + (col ? 20 : 0), py = top + r * rowH;
      x.fillStyle = "rgba(255,255,255,.1)"; x.fillRect(px, py + rowH - 14, colW - 20, 1);
      x.fillStyle = "#e8d6ad"; x.font = `700 15px ${SANS}`; spaced(x, s.s.toUpperCase(), px, py + 18, 2.5, "left");
      const who = BY_ID[cab()[s.id]];
      x.fillStyle = who ? "#fff" : "#6f7b92"; let fs = 30; x.font = `${who ? "" : "italic "}400 ${fs}px ${SERIF}`;
      const nm = who ? who.name : "Vacant";
      while (x.measureText(nm).width > colW - 30 && fs > 20) { fs -= 1; x.font = `${who ? "" : "italic "}400 ${fs}px ${SERIF}`; }
      x.fillText(nm, px, py + 52);
    });
    x.textAlign = "center"; x.fillStyle = "#c9a45c"; x.font = `700 17px ${SANS}`;
    spaced(x, "SETHMITZEL.COM  ·  BUILD YOUR CABINET", W / 2, H - 56, 4);
    const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
    const name = `cabinet-${p.name.toLowerCase().replace(/[^a-z]+/g, "-")}.png`;
    const file = new File([blob], name, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "My Cabinet", text: "Build yours: https://sethmitzel.com/cabinet-builder.html" }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast("Image saved");
  }
  function spaced(x, text, cx, y, sp, align = "center") {
    const chars = [...text]; const w = chars.reduce((a, c) => a + x.measureText(c).width + sp, -sp);
    let px = align === "center" ? cx - w / 2 : cx; const old = x.textAlign; x.textAlign = "left";
    chars.forEach((c) => { x.fillText(c, px, y); px += x.measureText(c).width + sp; }); x.textAlign = old;
  }

  // ---------- events ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, [data-seat], [data-pres]");
    if (!t) { if (e.target.id === "cb-modal") closeModal(); if (e.target.id === "cb-info") closeInfo(); return; }
    const d = t.dataset;
    if (d.party) { pickParty = d.party; renderPick(); $("#cb-pick").scrollTop = 0; return; }
    if (d.pres) { sugCircle = "all"; return choosePres(d.pres); }
    if (d.scroll) { const row = t.parentElement.children[1]; row.scrollBy({ left: +d.scroll * row.clientWidth * 0.8, behavior: "smooth" }); return; }
    if (d.circle) { sugCircle = d.circle; return renderSug(); }
    if (d.sugseat) { seat(d.sugseat, d.sugid); target = null; renderSeats(); renderBank(); if (infoFor) renderInfo(); if (!$("#cb-memo").hidden) renderMemo(); return; }
    if (d.delpos) { e.stopPropagation(); st.extras[st.pres] = extras().filter((x) => x.id !== d.delpos); delete cab()[d.delpos]; if (target === d.delpos) target = null; if (sugSeat === d.delpos) sugSeat = ""; save(); renderAll(); return toast("Position removed"); }
    if (d.remove) { e.stopPropagation(); const n = BY_ID[cab()[d.remove]].name; delete cab()[d.remove]; save(); renderSeats(); renderBank(); return toast(`${n} withdrawn`); }
    if (d.firm) return hireFirm(d.firm);
    if (d.scope) { firmScope = d.scope; return renderMemo(); }
    if (d.accept) { seat(d.accept, d.pid); target = null; renderSeats(); renderBank(); return renderMemo(); }
    if (d.info) { e.stopPropagation(); return openInfo(d.info); }
    if (d.seat) { if (cab()[d.seat] && target !== d.seat) return openInfo(cab()[d.seat]); return setTarget(target === d.seat ? null : d.seat); }
    if (d.tab) { tab = d.tab; const keep = $("#cb-tabs").scrollLeft; renderBank(); $("#cb-tabs").scrollLeft = keep; t.isConnected || $(`#cb-tabs [data-tab="${tab}"]`).scrollIntoView({ block: "nearest", inline: "nearest" }); $("#cb-list").scrollTop = 0; return; }
    if (d.pane) return pane(d.pane);
    if (d.pick) { const s = target; seat(s, d.pick); target = null; renderSeats(); renderBank(); if (window.matchMedia("(max-width: 760px)").matches) pane("cab"); return; }
    if (d.nom) { closeInfo(); return openModal(d.nom); }
    switch (d.act) {
      case "close": return closeModal();
      case "addpos": return openAdd();
      case "info-close": return closeInfo();
      case "info-replace": { const s = seatOf(infoFor); closeInfo(); return setTarget(s); }
      case "add-close": $("#cb-add").hidden = true; return;
      case "add-confirm": return confirmAdd();
      case "sug-toggle": sugOpen = !sugOpen; try { localStorage.setItem("cb-sug", sugOpen ? "1" : "0"); } catch (e) {} return renderSug();
      case "confirm": { seat($("#cb-m-seat").value, pending); closeModal(); target = null; renderSeats(); renderBank(); if (!$("#cb-memo").hidden) renderMemo(); return; }
      case "untarget": target = null; renderSeats(); renderBank(); return;
      case "change": pickParty = st.pres ? presSide() : null; return show("pick");
      case "backparty": pickParty = null; renderPick(); $("#cb-pick").scrollTop = 0; return;
      case "pick-close": if (st.pres) show("build"); return;
      case "clear":
        if (Object.keys(cab()).length && confirm("Clear every seat in this Cabinet?")) { st.cabs[st.pres] = {}; target = null; save(); renderAll(); toast("Cabinet cleared"); }
        return;
      case "current": {
        if (Object.keys(cab()).length && !confirm("Replace this Cabinet with today's Cabinet?")) return;
        const c = (st.cabs[st.pres] = {});
        for (const k in CURRENT) if (CURRENT[k] !== st.pres) c[k] = CURRENT[k];
        target = null; save(); renderAll();
        return toast(Object.values(CURRENT).includes(st.pres) ? "Today's Cabinet is in — your president's old seat is open" : "Today's Cabinet is in. Start making changes.");
      }
      case "finish": return renderDone();
      case "firms": return openFirms();
      case "firms-close": $("#cb-firms").hidden = true; return;
      case "memo-close": return closeMemo();
      case "memo-switch": closeMemo(); return openFirms();
      case "memo-all": { let n = 0; firmPicks.forEach(({ s, top }) => { if (cab()[s.id] !== top.p.id && !blocked(top.p.id)) { const old = seatOf(top.p.id); if (old) delete cab()[old]; cab()[s.id] = top.p.id; n++; } }); save(); renderSeats(); renderBank(); renderMemo(); return toast(`${n} nomination${n === 1 ? "" : "s"} sent to the Senate`); }
      case "done-close": $("#cb-done").hidden = true; document.body.style.overflow = ""; return;
      case "copy": return copyText(listText());
      case "print": return window.print();
      case "share": return shareImage();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (!$("#cb-pick").hidden && st.pres) show("build"); else if (!$("#cb-info").hidden) closeInfo(); else if (!$("#cb-firms").hidden) $("#cb-firms").hidden = true; else if (!$("#cb-memo").hidden) closeMemo(); else if (!$("#cb-modal").hidden) closeModal(); else if (!$("#cb-done").hidden) { $("#cb-done").hidden = true; document.body.style.overflow = ""; } else if (target) { target = null; renderSeats(); renderBank(); } }
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("div.cb-seat")) { e.preventDefault(); e.target.click(); }
  });
  $("#cb-m-seat").addEventListener("change", note);
  ["#cb-add-pick", "#cb-add-kind"].forEach((s) => $(s).addEventListener("change", addNote));
  $("#cb-add-title").addEventListener("input", addNote);
  document.addEventListener("change", (e) => { if (e.target.id === "cb-sug-pos") { sugSeat = e.target.value; sugOpen = true; renderSug(); } });
  $("#cb-q").addEventListener("input", (e) => { q = e.target.value.trim(); renderBank(); });
  $("#cb-party").addEventListener("change", (e) => { party = e.target.value; renderBank(); });
  $("#cb-writein").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#cb-wi-name").value.trim().replace(/\s+/g, " ");
    if (!name) { $("#cb-wi-name").focus(); return toast("Type a name first"); }
    const stt = $("#cb-wi-state").value.trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
    const party = pickParty || "R";
    if (st.custom && (st.custom.name !== name || (st.custom.party || "R") !== party)) st.cabs.custom = {};
    st.custom = { name, st: stt, party };
    choosePres("custom");
  });

  // ---------- start ----------
  pane("cab");
  const ok = st.pres && (st.pres === "custom" ? st.custom : BY_ID[st.pres] && (PRESIDENTS.includes(st.pres) || PRESIDENTS_D.includes(st.pres)));
  const params = new URLSearchParams(location.search);
  if (params.get("pres") && (PRESIDENTS.includes(params.get("pres")) || PRESIDENTS_D.includes(params.get("pres")))) choosePres(params.get("pres"));
  else { if (ok) pickParty = presSide(); show(ok ? "build" : "pick"); }
})();
