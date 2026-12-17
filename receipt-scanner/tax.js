// North Dakota sales tax engine for the Receipt Checker.
// Ported from the Sales Tax Ledger (sales-tax-ledger repo, src/lib/tax/rates.ts, calculator.ts,
// boundaries.ts) so both tools give the same answer. Rate and tax cap tables: data/nd-data.json.
// Lookups follow the workbook rule: use the latest row on or before the date; no tax before the
// first row.
(function () {
  "use strict";

  const OUTSIDE = " (outside city limits)";
  const T = {
    ready: null,
    locations: [],
    source: "",
    ratesThrough: "",
    unverifiedFrom: "",
  };

  let rateIdx = new Map();
  let capIdx = new Map();
  let locByLower = new Map();
  let byCode = new Map();
  let stateOnly = null;
  let boundaries = null;
  let boundariesLoading = null;

  // What you're buying. state = state rate; local = whether city/county tax applies.
  // exempt items have no sales tax at all in North Dakota.
  T.CATEGORIES = [
    { id: "general", label: "Most things", sub: "Clothes, electronics, hardware, household", state: 0.05, local: true },
    { id: "restaurant", label: "Restaurant / prepared food", sub: "Dine-in, takeout, hot food", state: 0.05, local: true },
    { id: "alcohol", label: "Alcohol", sub: "Beer, wine, liquor", state: 0.07, local: true },
    { id: "grocery", label: "Groceries", sub: "Food for home, not prepared", state: 0, local: false, exempt: "Food and food ingredients for home use aren't subject to North Dakota sales tax." },
    { id: "rx", label: "Prescription drugs", sub: "Medicine with a prescription", state: 0, local: false, exempt: "Prescription drugs aren't subject to North Dakota sales tax." },
    { id: "fuel", label: "Gas / motor fuel", sub: "At the pump", state: 0, local: false, exempt: "Motor fuel isn't subject to sales tax. The fuel tax is already in the pump price." },
    { id: "farm", label: "New farm machinery", sub: "Or irrigation equipment", state: 0.03, local: true, farm: true },
    { id: "mobilehome", label: "New mobile home", sub: "", state: 0.03, local: true },
  ];

  T.category = (id) => T.CATEGORIES.find((c) => c.id === id) || T.CATEGORIES[0];

  // ---------- helpers ----------
  T.round2 = function (x) {
    if (!isFinite(x)) return 0;
    const raw = Math.abs(x) * 100;
    const frac = raw - Math.floor(raw);
    const scaled = Math.abs(frac - 0.5) > raw * 1e-12 + 1e-9 ? raw : Number(raw.toPrecision(15));
    return (Math.sign(x) * Math.round(scaled)) / 100;
  };

  T.money = (n) =>
    (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  T.pct = function (r) {
    const p = r * 100;
    const s = p.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
    return s + "%";
  };

  function latestOnOrBefore(rows, date) {
    if (!rows || !date) return [];
    let best = "";
    for (const r of rows) if (r.date <= date && r.date > best) best = r.date;
    return best ? rows.filter((r) => r.date === best) : [];
  }

  T.findLocation = function (name) {
    const s = String(name || "").trim().replace(/\s+/g, " ").toLowerCase();
    return s ? locByLower.get(s) || null : null;
  };

  T.rateOn = (j, date) => (j ? latestOnOrBefore(rateIdx.get(j), date).reduce((s, r) => s + r.rate, 0) : 0);

  T.capOn = function (j, date) {
    if (!j) return { hasCap: false, max: 0 };
    const rows = latestOnOrBefore(capIdx.get(j), date);
    return {
      hasCap: rows.reduce((s, r) => s + (r.hasCap ? 1 : 0), 0) === 1,
      max: rows.reduce((s, r) => s + r.max, 0),
    };
  };

  T._rateDates = (j) => (rateIdx.get(j) || []).map((r) => r.date);

  T.pastRateData = (iso) => !!iso && iso >= T.unverifiedFrom;

  // ---------- the calculation ----------
  // amount = taxable amount, location = a location name, date = ISO, categoryId.
  T.calc = function (amount, location, date, categoryId) {
    const cat = T.category(categoryId);
    const loc = T.findLocation(location);
    const notes = [];
    const a = Number(amount) || 0;
    const out = {
      loc,
      cat,
      amount: a,
      date,
      lines: [],
      totalRate: 0,
      totalTax: 0,
      exempt: !!cat.exempt,
      notes,
      capped: false,
    };
    if (cat.exempt) {
      notes.push(cat.exempt);
      return out;
    }
    const city = (loc && loc.city) || "";
    const county = (loc && loc.county) || "";
    const cityOff = !!(cat.farm && loc && loc.farmExempt);
    const s = cat.state;
    const c = cat.local && !cityOff ? T.rateOn(city, date) : 0;
    const k = cat.local ? T.rateOn(county, date) : 0;
    const cityCap = T.capOn(city, date);
    const countyCap = T.capOn(county, date);
    const capSigned = (tax, max) => Math.sign(tax) * Math.min(Math.abs(tax), max);

    const stateDue = T.round2(a * s);
    const cityBefore = a * c;
    const cityDue = T.round2(cityCap.hasCap && c ? capSigned(cityBefore, cityCap.max) : cityBefore);
    const countyBefore = a * k;
    const countyDue = T.round2(countyCap.hasCap && k ? capSigned(countyBefore, countyCap.max) : countyBefore);

    out.lines.push({ label: "North Dakota", rate: s, due: stateDue, cap: null });
    if (city) out.lines.push({ label: city, kind: "City", rate: c, due: cityDue, cap: cityCap.hasCap && c ? cityCap.max : null, capped: T.round2(cityBefore) !== cityDue });
    if (county) out.lines.push({ label: county, kind: "County", rate: k, due: countyDue, cap: countyCap.hasCap && k ? countyCap.max : null, capped: T.round2(countyBefore) !== countyDue });
    out.totalRate = s + c + k;
    out.totalTax = T.round2(stateDue + cityDue + countyDue);
    out.capped = out.lines.some((l) => l.capped);
    if (cityOff) notes.push("City tax doesn't apply to new farm machinery here.");
    if (out.capped) notes.push("A local tax cap kicked in. Caps apply to one big purchase at a time, so if this receipt is several separate items, each item gets its own cap.");
    if (loc && loc.note && !/use tax/i.test(loc.note)) notes.push(loc.note);
    if (cat.id === "restaurant")
      notes.push("Some cities add their own restaurant and lodging tax (often 1%) on top of this. That tax isn't counted here. Tips you add aren't taxable.");
    if (T.pastRateData(date)) notes.push("This date is past the newest rate table loaded here, so a rate change could be missing.");
    if (!loc) notes.push("Pick a location to add city and county tax.");
    return out;
  };

  // Which places charged this local rate on this date (to explain a wrong charge).
  T.placesWithRate = function (localRate, date) {
    const out = [];
    for (const l of T.locations) {
      if (!l.city && !l.county) continue;
      const r = T.rateOn(l.city, date) + T.rateOn(l.county, date);
      if (Math.abs(r - localRate) < 0.00001) out.push(l.name);
    }
    return out;
  };

  // ---------- ZIP lookups (ND boundary table, loaded on demand) ----------
  T.loadBoundaries = function () {
    boundariesLoading =
      boundariesLoading ||
      fetch("data/nd-boundaries.json")
        .then((r) => r.json())
        .then((d) => (boundaries = d))
        .catch(() => (boundariesLoading = null));
    return boundariesLoading;
  };

  const active = (r, ymd) => r[3] <= ymd && (r[4] === 0 || r[4] >= ymd);
  const locForCode = (code) => (code === 0 ? stateOnly : byCode.get(code) || null);

  // Who taxes a ZIP (or ZIP+4) on a date. { location, exact, candidates } or null.
  T.locateZip = function (zip, plus4, dateIso) {
    if (!boundaries || !/^\d{5}$/.test(zip)) return null;
    const ymd = Number(String(dateIso || "").replace(/-/g, "")) || 99991231;
    const z = Number(zip) * 10000;
    if (/^\d{4}$/.test(plus4 || "")) {
      const key = z + Number(plus4);
      let best = null;
      for (const r of boundaries.four) {
        if (r[0] > key) break;
        if (key <= r[0] + r[1] && active(r, ymd) && (!best || r[3] > best[3])) best = r;
      }
      if (best) {
        const loc = locForCode(best[2]);
        return { location: loc, exact: true, candidates: loc ? [loc.name] : [] };
      }
    }
    const codes = new Set();
    for (const r of boundaries.four) if (r[0] <= z + 9999 && r[0] + r[1] >= z && active(r, ymd)) codes.add(r[2]);
    for (const r of boundaries.zip) if (r[0] <= z && z <= r[0] + r[1] && active(r, ymd)) codes.add(r[2]);
    if (!codes.size) return null;
    const names = [...new Set([...codes].map(locForCode).filter(Boolean).map((l) => l.name))];
    return {
      location: names.length === 1 ? T.findLocation(names[0]) : null,
      exact: false,
      candidates: names,
    };
  };

  // ---------- load ----------
  T.ready = fetch("data/nd-data.json")
    .then((r) => r.json())
    .then((data) => {
      T.locations = data.locations.map((l) =>
        l.name.endsWith(OUTSIDE) ? Object.assign({}, l, { name: l.name.slice(0, -OUTSIDE.length) }) : l,
      );
      T.source = data.source;
      for (const r of data.rates) {
        if (!rateIdx.has(r.j)) rateIdx.set(r.j, []);
        rateIdx.get(r.j).push({ date: r.date, rate: r.rate });
      }
      for (const c of data.caps) {
        if (!capIdx.has(c.j)) capIdx.set(c.j, []);
        capIdx.get(c.j).push({ date: c.date, hasCap: c.hasCap, max: c.max });
      }
      locByLower = new Map(T.locations.map((l) => [l.name.toLowerCase(), l]));
      for (const l of T.locations) if (typeof l.code === "number") byCode.set(l.code, l);
      stateOnly = T.locations.find((l) => !l.city && !l.county) || null;
      T.stateOnlyName = stateOnly ? stateOnly.name : "";
      T.ratesThrough = [...data.rates, ...data.caps].reduce((a, r) => (r.date > a ? r.date : a), "");
      const [y, m] = T.ratesThrough.split("-").map(Number);
      const q = Math.floor((m - 1) / 3) * 3 + 4;
      T.unverifiedFrom = q > 12 ? `${y + 1}-01-01` : `${y}-${String(q).padStart(2, "0")}-01`;
      return T;
    });

  window.NDTax = T;
})();
