// Tax Check: scan a receipt (or type it in) and check the North Dakota sales tax.
(function () {
  "use strict";
  const T = window.NDTax;
  const P = window.ReceiptParse;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const money = (n) => T.money(n);
  const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const num = (v) => {
    const s = String(v ?? "").replace(/[$,\s]/g, "");
    if (!s || !/^-?\d*\.?\d*$/.test(s) || s === "." || s === "-") return null;
    return Number(s);
  };
  const fmtDate = (iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const ICONS = {
    ok: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    over: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 11l6-6 6 6"/></svg>',
    under: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 13l6 6 6-6"/></svg>',
    calc: '<svg viewBox="0 0 24 24"><path d="M7 17L17 7M8 8.5h.01M16 15.5h.01"/><circle cx="8" cy="8.5" r="1.8"/><circle cx="16" cy="15.5" r="1.8"/></svg>',
    empty: '<svg viewBox="0 0 24 24"><path d="M12 8v5M12 16.5h.01"/><circle cx="12" cy="12" r="8.5"/></svg>',
    receipt: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/></svg>',
  };

  // ======================================================================
  // Forms
  // ======================================================================
  const forms = {};

  function makeForm(kind) {
    const host = $(`[data-form="${kind}"]`);
    host.appendChild($("#formTpl").content.cloneNode(true));
    const f = {
      kind,
      host,
      el: {
        verdict: $(".verdict", host),
        amount: $('[name="amount"]', host),
        charged: $('[name="charged"]', host),
        place: $('[name="place"]', host),
        placeVal: $(".picker-val", host),
        placeFrom: $(".picker-from", host),
        date: $('[name="date"]', host),
        cats: $(".cats", host),
        totalLine: $(".total-line", host),
        total: $(".receipt-total", host),
        save: $(".save", host),
        locate: $(".locate", host),
        amtHint: $(".amt-hint", host),
      },
      state: { place: "", placeFrom: "", cat: "general", total: null, store: "", thumb: "", savedId: null, zipCandidates: [] },
    };
    if (kind === "scan") {
      f.el.amtHint.textContent = "subtotal before tax";
      $(".charged-field em", host).textContent = "from the receipt";
    }
    f.el.date.value = todayIso();
    f.el.date.max = "2099-12-31";
    f.el.date.min = "1985-01-01";

    for (const c of T.CATEGORIES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cat";
      b.setAttribute("role", "radio");
      b.dataset.cat = c.id;
      b.innerHTML = `<b>${esc(c.label)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ""}`;
      b.addEventListener("click", () => {
        f.state.cat = c.id;
        update(f);
      });
      f.el.cats.appendChild(b);
    }

    for (const inp of [f.el.amount, f.el.charged]) {
      inp.addEventListener("input", () => update(f));
      inp.addEventListener("blur", () => {
        const n = num(inp.value);
        if (n !== null) inp.value = n.toFixed(2);
      });
    }
    f.el.date.addEventListener("change", () => update(f));
    f.el.place.addEventListener("click", () => openSheet(f));
    f.el.locate.addEventListener("click", () => locateMe(f));
    f.el.save.addEventListener("click", () => saveToHistory(f));
    forms[kind] = f;
    update(f);
    return f;
  }

  function setPlace(f, name, from) {
    f.state.place = name || "";
    f.state.placeFrom = name ? from || "" : "";
    update(f);
  }

  function setFields(f, v) {
    if ("amount" in v) f.el.amount.value = v.amount == null ? "" : Number(v.amount).toFixed(2);
    if ("charged" in v) f.el.charged.value = v.charged == null ? "" : Number(v.charged).toFixed(2);
    if (v.date) f.el.date.value = v.date;
    if ("cat" in v) f.state.cat = v.cat || "general";
    if ("total" in v) f.state.total = v.total;
    if ("store" in v) f.state.store = v.store || "";
    if ("thumb" in v) f.state.thumb = v.thumb || "";
    if ("place" in v) {
      f.state.place = v.place || "";
      f.state.placeFrom = v.placeFrom || "";
    }
    f.state.savedId = v.savedId || null;
    update(f);
  }

  function readForm(f) {
    return {
      amount: num(f.el.amount.value),
      charged: num(f.el.charged.value),
      date: f.el.date.value || todayIso(),
      place: f.state.place,
      cat: f.state.cat,
    };
  }

  // Works out why a charge doesn't match: an old/new rate at the same place, or another place's rate.
  function explainMismatch(v, r, charged) {
    const bits = [];
    const near = (a, b) => Math.abs(a - b) <= 0.02;
    const rateCharged = v.amount ? charged / v.amount : 0;
    bits.push(`They charged about <b>${T.pct(Math.round(rateCharged * 10000) / 10000)}</b>. It should be <b>${T.pct(r.totalRate)}</b>.`);

    if (r.loc && (r.loc.city || r.loc.county)) {
      // Same place, a rate from another date (store didn't update, or the date is off).
      const dates = new Set();
      for (const j of [r.loc.city, r.loc.county]) {
        if (!j) continue;
        for (const d of [...(T._rateDates(j) || [])]) dates.add(d);
      }
      let hit = null;
      for (const d of [...dates].sort()) {
        const before = dayBefore(d);
        for (const when of [before, d]) {
          if (when === v.date) continue;
          const alt = T.calc(v.amount, v.place, when, v.cat);
          if (alt.totalTax !== r.totalTax && near(alt.totalTax, charged)) {
            hit = { when, change: d, after: when === d };
          }
        }
      }
      if (hit) {
        bits.push(
          hit.after
            ? `That matches ${esc(v.place)}'s rate starting ${fmtDate(hit.change)}. Double-check the date.`
            : `That matches ${esc(v.place)}'s old rate from before ${fmtDate(hit.change)}. The store may not have updated its rate.`,
        );
        return bits.join(" ");
      }
    }
    // Another place's rate.
    const matches = [];
    for (const l of T.locations) {
      if (l.name === v.place) continue;
      const alt = T.calc(v.amount, l.name, v.date, v.cat);
      if (near(alt.totalTax, charged)) matches.push(l.name);
    }
    if (matches.length && matches.length <= 12) {
      const list = matches.slice(0, 4).join(", ") + (matches.length > 4 ? `, and ${matches.length - 4} more` : "");
      bits.push(`That's the rate for ${esc(list)}. The store may have used the wrong location, or you bought it somewhere else.`);
    } else if (v.cat === "restaurant" && near(charged - r.totalTax, Math.round(v.amount * 0.01 * 100) / 100)) {
      bits.push("The extra 1% is likely the city's restaurant and lodging tax, which is legal.");
    }
    return bits.join(" ");
  }

  function dayBefore(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d - 1));
    return dt.toISOString().slice(0, 10);
  }

  function update(f) {
    const v = readForm(f);
    const el = f.el;
    for (const b of $$(".cat", el.cats)) b.setAttribute("aria-checked", String(b.dataset.cat === v.cat));
    el.place.classList.toggle("unset", !v.place);
    el.placeVal.textContent = v.place || "Pick a town or county";
    el.placeFrom.textContent = f.state.placeFrom;
    el.totalLine.hidden = f.state.total == null;
    if (f.state.total != null) el.total.textContent = money(f.state.total);

    const vd = el.verdict;
    const set = (state, kicker, title) => {
      vd.dataset.v = state;
      $(".v-icon", vd).innerHTML = ICONS[state === "exempt-charged" ? "over" : state === "exempt" ? "ok" : state] || ICONS.calc;
      $(".v-kicker", vd).textContent = kicker;
      $(".v-title", vd).textContent = title;
    };
    const lines = $(".v-lines", vd);
    const notes = $(".v-notes", vd);
    const explain = $(".v-explain", vd);
    lines.innerHTML = "";
    notes.innerHTML = "";
    explain.innerHTML = "";
    if (v.charged !== null) vd.setAttribute("data-charged", "");
    else vd.removeAttribute("data-charged");
    el.save.disabled = v.amount === null;

    if (v.amount === null) {
      set("empty", f.kind === "scan" ? "Almost there" : "Sales tax", f.kind === "scan" ? "Enter the subtotal to check the tax" : "Enter an amount to see the tax");
      f.result = null;
      return;
    }

    const r = T.calc(v.amount, v.place, v.date, v.cat);
    f.result = r;
    $(".v-expected", vd).textContent = money(r.totalTax);
    $(".v-charged", vd).textContent = v.charged === null ? "—" : money(v.charged);

    if (!r.exempt) {
      for (const l of r.lines) {
        if (l.kind && !l.rate && !l.due) continue;
        const li = document.createElement("li");
        const capTxt = l.cap ? `<span class="cap">${l.capped ? "Capped at" : "Tax cap"} ${money(l.cap)}</span>` : "";
        li.innerHTML = `<span>${esc(l.label)}${capTxt}</span><em>${T.pct(l.rate)}</em><b>${money(l.due)}</b>`;
        lines.appendChild(li);
      }
      const sum = document.createElement("li");
      sum.className = "sum";
      sum.innerHTML = `<span>Total with tax</span><em>${T.pct(r.totalRate)}</em><b>${money(v.amount + r.totalTax)}</b>`;
      lines.appendChild(sum);
    }

    const placeTxt = v.place ? ` in ${v.place}` : "";
    if (v.charged === null) {
      if (r.exempt) set("exempt", "No sales tax", `No tax${placeTxt}`);
      else set("calc", `Sales tax on ${fmtDate(v.date)}`, `Tax should be ${money(r.totalTax)}`);
    } else {
      const diff = Math.round((v.charged - r.totalTax) * 100) / 100;
      if (r.exempt && v.charged > 0.004) {
        set("exempt-charged", "Shouldn't be taxed", `Overcharged ${money(v.charged)}`);
      } else if (Math.abs(diff) <= 0.02) {
        set("ok", "Charged correctly", diff === 0 ? "The tax is right" : "Right, give or take a cent");
        if (diff !== 0) explain.textContent = "A cent or two off is normal. Stores often round the tax item by item.";
      } else if (Math.abs(diff) <= 0.05 && v.amount > 20) {
        set("ok", "Close enough", `Off by ${money(Math.abs(diff))}`);
        explain.textContent = "A few cents off is usually rounding: the store figured the tax item by item.";
      } else if (diff > 0) {
        set("over", "Overcharged", `${money(diff)} too much`);
        explain.innerHTML = explainMismatch(v, r, v.charged);
      } else {
        set("under", "Undercharged", `${money(-diff)} too little`);
        explain.innerHTML = explainMismatch(v, r, v.charged);
        if (!r.exempt && v.cat === "general" && !/matches|rate for/.test(explain.innerHTML))
          r.notes.unshift("Mixed cart? If some items weren't taxable (groceries, prescriptions), put just the taxable items in the amount.");
      }
    }
    for (const n of r.notes) {
      const li = document.createElement("li");
      li.textContent = n;
      notes.appendChild(li);
    }
    if (f.state.savedId) el.save.textContent = "Update in history";
    else el.save.textContent = "Save to history";
  }

  // ======================================================================
  // Location sheet
  // ======================================================================
  let sheetForm = null;
  const sheet = $("#sheet");
  const sheetBack = $("#sheetBack");
  const search = $("#sheetSearch");

  function openSheet(f) {
    sheetForm = f;
    search.value = "";
    renderPlaces();
    sheet.hidden = false;
    sheetBack.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => {
      const sel = $(".places li.sel", sheet);
      if (sel) sel.scrollIntoView({ block: "center" });
    }, 30);
  }
  function closeSheet() {
    sheet.hidden = true;
    sheetBack.hidden = true;
    document.body.style.overflow = "";
  }
  $("#sheetClose").addEventListener("click", closeSheet);
  sheetBack.addEventListener("click", closeSheet);
  search.addEventListener("input", renderPlaces);

  function placeRow(l, date, cat) {
    const r = T.calc(100, l.name, date, cat);
    const li = document.createElement("li");
    if (sheetForm && sheetForm.state.place === l.name) li.className = "sel";
    const sub = l.city ? l.county || "" : l.county ? "Outside city limits" : "No city or county tax";
    li.innerHTML = `<button type="button"><span>${esc(l.name)}<small>${esc(sub)}</small></span><em>${r.exempt ? "0%" : T.pct(r.totalRate)}</em></button>`;
    li.firstChild.addEventListener("click", () => {
      setPlace(sheetForm, l.name, "");
      closeSheet();
    });
    return li;
  }

  function renderPlaces() {
    const list = $("#placeList");
    const hint = $("#sheetHint");
    const f = sheetForm;
    const v = readForm(f);
    const q = search.value.trim().toLowerCase();
    list.innerHTML = "";
    hint.textContent = `Rates on ${fmtDate(v.date)}.`;
    const head = (t) => {
      const li = document.createElement("li");
      li.className = "head";
      li.textContent = t;
      list.appendChild(li);
    };

    // A ZIP typed in the search box.
    const zm = q.match(/^(\d{5})(?:-?(\d{4}))?$/);
    if (zm) {
      T.loadBoundaries().then(() => {
        if (search.value.trim().toLowerCase() !== q) return;
        const z = T.locateZip(zm[1], zm[2] || "", v.date);
        list.innerHTML = "";
        if (!z || !z.candidates.length) {
          hint.textContent = /^58/.test(zm[1]) ? "That ZIP isn't in the North Dakota table." : "That's not a North Dakota ZIP. This checker covers North Dakota only for now.";
          return;
        }
        head(z.exact ? `ZIP ${zm[1]}-${zm[2]}` : `ZIP ${zm[1]} covers`);
        for (const n of z.candidates) {
          const l = T.findLocation(n);
          if (l) list.appendChild(placeRow(l, v.date, v.cat));
        }
      });
      return;
    }

    if (!q && f.state.zipCandidates.length > 1) {
      head("From the receipt's ZIP");
      for (const n of f.state.zipCandidates) {
        const l = T.findLocation(n);
        if (l) list.appendChild(placeRow(l, v.date, v.cat));
      }
      head("All places");
    }
    const all = T.locations.filter((l) => !q || l.name.toLowerCase().includes(q) || (l.county || "").toLowerCase().includes(q));
    const towns = all.filter((l) => l.city).sort((a, b) => a.name.localeCompare(b.name));
    const counties = all.filter((l) => !l.city).sort((a, b) => (a.county ? 0 : 1) - (b.county ? 0 : 1) || a.name.localeCompare(b.name));
    if (towns.length) {
      if (!q) head("Towns with a local tax");
      for (const l of towns) list.appendChild(placeRow(l, v.date, v.cat));
    }
    if (counties.length) {
      head("Outside town limits");
      for (const l of counties) list.appendChild(placeRow(l, v.date, v.cat));
    }
    if (!towns.length && !counties.length) {
      hint.textContent = "Nothing matches. Towns not listed have no city tax: pick their county, or “Other ND location”.";
    } else if (!q) {
      hint.textContent = `Rates on ${fmtDate(v.date)}. Not listed? The town has no city tax: pick its county, or “Other ND location”.`;
    }
  }

  // ======================================================================
  // Where am I
  // ======================================================================
  function locateMe(f) {
    if (!navigator.geolocation) return toast("Location isn't available on this device.");
    toast("Finding where you are…", 8000);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
          const [res] = await Promise.all([fetch(url).then((r) => r.json()), T.loadBoundaries()]);
          if (res.principalSubdivisionCode !== "US-ND") {
            toast(`You're in ${res.principalSubdivision || "another state"}. This checker covers North Dakota only for now.`, 4500);
            return;
          }
          const date = readForm(f).date;
          const z = res.postcode ? T.locateZip(String(res.postcode).slice(0, 5), "", date) : null;
          const city = res.city || res.locality || "";
          let name = "";
          if (z && z.location) name = z.location.name;
          else if (z && z.candidates.length) {
            name = z.candidates.find((c) => c.toLowerCase() === city.toLowerCase()) || "";
            f.state.zipCandidates = z.candidates;
          }
          if (!name && T.findLocation(city)) name = T.findLocation(city).name;
          if (name) {
            setPlace(f, name, "Your location");
            toast(`Set to ${name}`);
          } else {
            toast(z ? "Your ZIP covers a few places. Pick the right one." : "Couldn't match your spot. Pick it from the list.", 3500);
            openSheet(f);
          }
        } catch (e) {
          toast("Couldn't look up your location. Pick it from the list.");
        }
      },
      () => toast("Location is off for this site. Pick the place from the list instead.", 3500),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  }

  // ======================================================================
  // Scanning
  // ======================================================================
  let workerP = null;
  function getWorker(onProgress) {
    if (!workerP) {
      const base = new URL("vendor/tesseract/", location.href).href;
      workerP = window.Tesseract.createWorker("eng", 1, {
        workerPath: base + "worker.min.js",
        corePath: base,
        langPath: base.replace(/\/$/, ""),
        gzip: true,
        logger: (m) => workerLogger(m),
      })
        .then(async (w) => {
          await w.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1", user_defined_dpi: "300" });
          return w;
        })
        .catch((e) => {
          workerP = null;
          throw e;
        });
    }
    progressFn = onProgress;
    return workerP;
  }
  let progressFn = null;
  function workerLogger(m) {
    if (!progressFn) return;
    if (m.status === "recognizing text") progressFn(0.35 + m.progress * 0.65, "Reading the receipt…");
    else if (/loading|initializ/i.test(m.status)) progressFn(Math.min(0.3, (m.progress || 0) * 0.3), "Getting the scanner ready…");
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, url });
      img.onerror = () => reject(new Error("That photo couldn't be opened."));
      img.src = url;
    });
  }

  // Grey, contrast-stretched copy at a size the OCR likes.
  function prepCanvas(img) {
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    const scale = Math.min(1, 2400 / Math.max(w0, h0));
    const up = Math.max(w0, h0) * scale < 1200 ? 1200 / Math.max(w0, h0) : scale;
    const w = Math.round(w0 * up), h = Math.round(h0 * up);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h);
    const px = d.data;
    const hist = new Uint32Array(256);
    for (let i = 0; i < px.length; i += 4) {
      const g = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) | 0;
      px[i] = g;
      hist[g]++;
    }
    const total = w * h;
    let lo = 0, hi = 255, acc = 0;
    for (; lo < 255 && (acc += hist[lo]) < total * 0.01; lo++);
    acc = 0;
    for (; hi > 0 && (acc += hist[hi]) < total * 0.05; hi--);
    const span = Math.max(1, hi - lo);
    for (let i = 0; i < px.length; i += 4) {
      const g = Math.max(0, Math.min(255, ((px[i] - lo) * 255) / span));
      px[i] = px[i + 1] = px[i + 2] = g;
    }
    ctx.putImageData(d, 0, 0);
    return c;
  }

  function thumbOf(img) {
    const c = document.createElement("canvas");
    const s = 160 / Math.max(img.naturalWidth, img.naturalHeight);
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.7);
  }

  function guessCategory(text) {
    const t = text.toLowerCase();
    if (/\b(gallons?|unleaded|diesel|pump\s*#?\d|price\/gal)\b/.test(t) && !/\b(subtotal)\b/.test(t)) return "fuel";
    if (/\b(liquor|wine|spirits|beer\s+depot|bottle\s+shop)\b/.test(t)) return "alcohol";
    if (/\b(server|table\s*#?\d|guests?|gratuity|tip)\b/.test(t)) return "restaurant";
    if (/\b(pharmacy|rx\s*#|prescription)\b/.test(t)) return "rx";
    return "general";
  }

  async function handleFile(file) {
    if (!file) return;
    const f = forms.scan;
    $("#scanStart").hidden = true;
    $("#scanResult").hidden = true;
    $("#reading").hidden = false;
    const bar = $("#readingBar");
    const txt = $("#readingText");
    const progress = (p, label) => {
      bar.style.width = Math.round(p * 100) + "%";
      if (label) txt.textContent = label;
    };
    progress(0.02, "Opening the photo…");
    let loaded;
    try {
      loaded = await loadImage(file);
    } catch (e) {
      resetScan();
      return toast(e.message);
    }
    $("#readingImg").src = loaded.url;
    let text = "";
    try {
      const canvas = prepCanvas(loaded.img);
      const worker = await getWorker(progress);
      progress(0.35, "Reading the receipt…");
      const out = await worker.recognize(canvas);
      text = out.data.text || "";
    } catch (e) {
      console.warn(e);
      resetScan();
      return toast("The scanner couldn't start. Check your connection and try again, or use Calculate.", 4500);
    }
    progress(1, "Done");
    const parsed = P.parse(text, T.locations);
    const thumb = thumbOf(loaded.img);

    // Where: ZIP first, then a town name.
    let place = "", from = "";
    f.state.zipCandidates = [];
    const date = parsed.dateIso || todayIso();
    if (parsed.zip) {
      await T.loadBoundaries();
      const z = T.locateZip(parsed.zip, parsed.plus4, date);
      if (z && z.location) {
        place = z.location.name;
        from = z.exact ? "ZIP+4" : `ZIP ${parsed.zip}`;
      } else if (z && z.candidates.length) {
        f.state.zipCandidates = z.candidates;
        if (parsed.place && z.candidates.includes(parsed.place)) {
          place = parsed.place;
          from = `ZIP ${parsed.zip}`;
        }
      }
    }
    if (!place && parsed.place) {
      place = parsed.place;
      from = "Receipt";
    }

    setFields(f, {
      amount: parsed.subtotal,
      charged: parsed.tax,
      date,
      place,
      placeFrom: from,
      cat: guessCategory(text),
      total: parsed.total,
      store: parsed.store,
      thumb,
    });

    $("#thumb").src = loaded.url;
    $("#storeName").textContent = parsed.store || "Receipt";
    const missing = [];
    if (parsed.subtotal === null) missing.push("subtotal");
    if (parsed.tax === null) missing.push("tax");
    if (!parsed.dateIso) missing.push("date");
    if (!place) missing.push("place");
    let note = "Check what we read and fix anything that's off.";
    if (missing.length) note = `Couldn't find the ${missing.join(", ").replace(/, ([^,]*)$/, " or $1")}. Fill ${missing.length > 1 ? "them" : "it"} in below.`;
    else if (parsed.subtotal !== null && parsed.tax !== null && parsed.total !== null && Math.abs(parsed.subtotal + parsed.tax + (parsed.tip || 0) - parsed.total) > 0.011 && !parsed.subtotalFigured)
      note = "The numbers we read don't add up to the total. Check them below.";
    if (parsed.otherState) note = "This looks like an out-of-state receipt. The checker uses North Dakota rates.";
    $("#readNote").textContent = note;
    $("#rawText").textContent = text.trim() || "(nothing readable)";
    $("#reading").hidden = true;
    $("#scanResult").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetScan() {
    $("#reading").hidden = true;
    $("#scanResult").hidden = true;
    $("#scanStart").hidden = false;
    $("#camInput").value = "";
    $("#libInput").value = "";
  }

  $("#camInput").addEventListener("change", (e) => handleFile(e.target.files[0]));
  $("#libInput").addEventListener("change", (e) => handleFile(e.target.files[0]));
  $("#rescan").addEventListener("click", resetScan);
  // Start fetching the scanner as soon as a finger lands on the button.
  for (const id of ["camInput", "libInput"])
    $("#" + id).parentElement.addEventListener("pointerdown", () => window.Tesseract && getWorker(null).catch(() => {}), { once: true });

  // ======================================================================
  // History
  // ======================================================================
  const KEY = "taxcheck.history.v1";
  const loadHist = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch (e) {
      return [];
    }
  };
  const saveHist = (h) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(h.slice(0, 100)));
      return true;
    } catch (e) {
      return false;
    }
  };

  function saveToHistory(f) {
    const v = readForm(f);
    const r = f.result;
    if (!r) return;
    const h = loadHist();
    const verdict = f.el.verdict.dataset.v;
    const entry = {
      id: f.state.savedId || Date.now().toString(36),
      kind: f.kind,
      at: Date.now(),
      store: f.state.store,
      thumb: f.kind === "scan" ? f.state.thumb : "",
      amount: v.amount,
      charged: v.charged,
      date: v.date,
      place: v.place,
      cat: v.cat,
      total: f.state.total,
      expected: r.totalTax,
      verdict,
    };
    const i = h.findIndex((x) => x.id === entry.id);
    if (i >= 0) h[i] = entry;
    else h.unshift(entry);
    if (!saveHist(h)) return toast("Couldn't save: this phone's storage for the site is full.");
    f.state.savedId = entry.id;
    update(f);
    renderHistory();
    toast(i >= 0 ? "Updated" : "Saved to history");
  }

  function renderHistory() {
    const h = loadHist();
    const list = $("#historyList");
    list.innerHTML = "";
    $("#historyEmpty").hidden = h.length > 0;
    $("#clearHistory").hidden = !h.length;
    for (const e of h) {
      const li = document.createElement("li");
      const tag =
        e.verdict === "ok"
          ? '<span class="h-tag ok">Correct</span>'
          : e.verdict === "over" || e.verdict === "exempt-charged"
            ? `<span class="h-tag over">+${money(Math.max(0, (e.charged || 0) - e.expected))}</span>`
            : e.verdict === "under"
              ? `<span class="h-tag under">−${money(Math.max(0, e.expected - (e.charged || 0)))}</span>`
              : `<span class="h-tag calc">${money(e.expected)}</span>`;
      const title = e.store || (e.kind === "scan" ? "Receipt" : `${money(e.amount)} ${T.category(e.cat).label.toLowerCase()}`);
      li.innerHTML = `<button type="button">${e.thumb ? `<img src="${e.thumb}" alt="">` : `<span class="h-dot">${ICONS.receipt}</span>`}<span><b>${esc(title)}</b><small>${esc([e.place, fmtDate(e.date)].filter(Boolean).join(" · "))}</small></span>${tag}</button>`;
      li.firstChild.addEventListener("click", () => openEntry(e));
      list.appendChild(li);
    }
  }

  function openEntry(e) {
    const kind = e.kind === "scan" ? "scan" : "calc";
    const f = forms[kind];
    setFields(f, { amount: e.amount, charged: e.charged, date: e.date, place: e.place, placeFrom: "", cat: e.cat, total: e.total, store: e.store, thumb: e.thumb, savedId: e.id });
    if (kind === "scan") {
      $("#scanStart").hidden = true;
      $("#reading").hidden = true;
      $("#scanResult").hidden = false;
      $("#thumb").src = e.thumb || "";
      $("#storeName").textContent = e.store || "Receipt";
      $("#readNote").textContent = `Saved ${new Date(e.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.`;
      $("#rawText").textContent = "(not kept with saved checks)";
    }
    showTab(kind);
  }

  $("#clearHistory").addEventListener("click", () => {
    if (!confirm("Clear every saved check on this phone?")) return;
    saveHist([]);
    renderHistory();
  });

  // ======================================================================
  // Tabs, toast
  // ======================================================================
  function showTab(name) {
    for (const b of $$(".tabs button")) {
      if (b.dataset.tab === name) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    }
    $("#view-scan").hidden = name !== "scan";
    $("#view-calc").hidden = name !== "calc";
    $("#view-history").hidden = name !== "history";
    if (name === "history") renderHistory();
    if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
    window.scrollTo(0, 0);
  }
  for (const b of $$(".tabs button")) b.addEventListener("click", () => showTab(b.dataset.tab));

  let toastTimer = 0;
  function toast(msg, ms = 2400) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), ms);
  }

  // ======================================================================
  // Start
  // ======================================================================
  T.ready.then(() => {
    makeForm("scan");
    makeForm("calc");
    renderHistory();
    $("#sourceNote").textContent = `Rates: ${T.source}. North Dakota only. A quick check, not tax advice.`;
    const start = (location.hash || "").slice(1);
    showTab(["scan", "calc", "history"].includes(start) ? start : "scan");
  });
})();
