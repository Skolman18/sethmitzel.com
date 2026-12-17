// Pulls the store, date, place, subtotal, tax and total out of OCR text from a receipt or invoice.
// Best guess only: the app shows every field so it can be fixed before the check runs.
(function () {
  "use strict";

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

  function iso(y, m, d) {
    if (m < 1 || m > 12 || d < 1) return null;
    if (d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return null;
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  const fullYear = (y) => (y < 100 ? (y < 70 ? 2000 + y : 1900 + y) : y);

  // Common OCR slips inside numbers: O->0, l/I->1, S->5 (only next to digits).
  function fixDigits(s) {
    return s
      .replace(/(?<=\d)[Oo]|[Oo](?=\d)/g, "0")
      .replace(/(?<=\d)[lI|]|[lI|](?=\d)/g, "1")
      .replace(/(?<=\d)S(?=\d)/g, "5");
  }

  /** Every date on the receipt, in order of appearance. */
  function findDates(text) {
    const out = [];
    const t = fixDigits(text);
    let m;
    const reNum = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\b/g;
    while ((m = reNum.exec(t))) {
      const d = iso(fullYear(+m[3]), +m[1], +m[2]);
      if (d) out.push({ at: m.index, iso: d });
    }
    const reIso = /\b(20\d{2}|19\d{2})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/g;
    while ((m = reIso.exec(t))) {
      const d = iso(+m[1], +m[2], +m[3]);
      if (d) out.push({ at: m.index, iso: d });
    }
    const reMon = /\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4}|\d{2})\b/gi;
    while ((m = reMon.exec(t))) {
      const d = iso(fullYear(+m[3]), MONTHS[m[1].toLowerCase()], +m[2]);
      if (d) out.push({ at: m.index, iso: d });
    }
    const reDayMon = /\b(\d{1,2})[\s\-]?(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*[\s\-,]+(\d{4}|\d{2})\b/gi;
    while ((m = reDayMon.exec(t))) {
      const d = iso(fullYear(+m[3]), MONTHS[m[2].toLowerCase()], +m[1]);
      if (d) out.push({ at: m.index, iso: d });
    }
    return out.sort((a, b) => a.at - b.at);
  }

  /** Money amounts on one line: "12.34", "$1,234.56", "1 234.56" and OCR's "12,34". */
  function moneyOn(line) {
    const t = fixDigits(line).replace(/(\d)\s+(\d{2})\b(?!\s*%)/g, "$1.$2");
    const out = [];
    const re = /(-|\()?\$?\s?(\d{1,3}(?:,\d{3})+|\d+)[.,](\d{2})(?!\d|\s*%)\)?(-)?/g;
    let m;
    while ((m = re.exec(t))) {
      const n = Number(m[2].replace(/,/g, "") + "." + m[3]);
      out.push(m[1] || m[4] ? -n : n);
    }
    return out;
  }

  function lastMoney(line) {
    const all = moneyOn(line);
    return all.length ? all[all.length - 1] : null;
  }

  const RE_SUB = /\b(sub[\s\-]?total|subtotal|sub\s*ttl|merchandise|net\s+sales|taxable\s+(?:amount|sales|subtotal))\b/i;
  const RE_TAX = /\b(sales\s*tax|tax|hst|gst|vat|city\s*tax|county\s*tax|state\s*tax)\b/i;
  const RE_TAX_NOT = /\b(tax\s*(?:id|#|no|exempt\s*#)|non[\s\-]?tax|nontaxable|tax\s*exempt|pre[\s\-]?tax|before\s+tax|taxable|tax\s*invoice|ein)\b/i;
  const RE_TOTAL = /\b(total|amount\s+due|balance\s+due|grand\s+total|total\s+due|amount\s+paid|invoice\s+total|order\s+total)\b/i;
  const RE_TOTAL_NOT = /\b(sub[\s\-]?total|subtotal|total\s+(?:savings|saved|discount|items?|qty|quantity|tax)|items?\s+total|you\s+saved|tip)\b/i;
  const RE_TIP = /\b(tip|gratuity)\b/i;
  const COMMON = new Set(
    ("ALEXANDER ASHLEY BEACH BUFFALO BURLINGTON CARSON CENTER COLFAX CROSBY DRAKE FINLEY FORMAN FREDONIA FRONTIER " +
      "GRAFTON HARVEY HATTON HAZEN HOPE HUNTER KINDRED LANDA LEEDS LEONARD LINCOLN LISBON MAX MEDINA MICHIGAN MUNICH " +
      "NAPOLEON NEW ENGLAND OAKES PAGE PORTLAND RAY REGENT SHERWOOD STANLEY STEELE SURREY THOMPSON TOWNER WASHBURN " +
      "WILTON WIMBLEDON MINTO NECHE OXBOW MOTT KULM HOOPLE CARPIO ELGIN EDINBURG GACKLE")
      .split(" ")
      .concat(["NEW ENGLAND"]),
  );

  function parse(text, locations) {
    const raw = String(text || "");
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const res = { store: "", dateIso: "", subtotal: null, tax: null, total: null, taxRatePrinted: null, tip: null, zip: "", plus4: "", place: "", lines };

    // Store: first line with real letters that isn't an address or a date.
    for (const l of lines.slice(0, 6)) {
      const letters = (l.match(/[A-Za-z]/g) || []).length;
      if (letters >= 3 && letters / l.length > 0.5 && !/^\d/.test(l) && !/\b(street|st\.|ave|road|rd\.|blvd|suite|www\.|http|receipt|invoice)\b/i.test(l)) {
        res.store = l.replace(/[^A-Za-z0-9&'.,\- ]/g, "").replace(/\s+/g, " ").trim();
        break;
      }
    }

    const dates = findDates(raw);
    if (dates.length) res.dateIso = dates[0].iso;

    // Money lines.
    const taxes = [];
    const totals = [];
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const v = lastMoney(l);
      if (v === null) continue;
      if (RE_TIP.test(l) && !RE_TOTAL.test(l)) {
        res.tip = v;
        continue;
      }
      if (RE_SUB.test(l)) {
        res.subtotal = v;
        continue;
      }
      if (RE_TAX.test(l) && !RE_TAX_NOT.test(l) && !RE_TOTAL.test(l.replace(/total\s+tax|tax\s+total/i, ""))) {
        taxes.push({ i, v });
        const p = l.match(/(\d{1,2}(?:\.\d{1,4})?)\s*%/);
        if (p) res.taxRatePrinted = (res.taxRatePrinted || 0) + Number(p[1]) / 100;
        continue;
      }
      if (/total\s+tax|tax\s+total/i.test(l)) {
        // A "Total tax" line replaces the separate tax lines above it.
        taxes.length = 0;
        taxes.push({ i, v, isTotal: true });
        continue;
      }
      if (RE_TOTAL.test(l) && !RE_TOTAL_NOT.test(l)) totals.push({ i, v });
    }
    if (taxes.length) res.tax = Math.round(taxes.reduce((s, t) => s + t.v, 0) * 100) / 100;
    // The total is usually the biggest "total" line (card lines repeat it).
    if (totals.length) res.total = totals.reduce((a, b) => (b.v > a.v ? b : a)).v;
    if (res.subtotal === null && res.total !== null && res.tax !== null) {
      res.subtotal = Math.round((res.total - res.tax - (res.tip || 0)) * 100) / 100;
      res.subtotalFigured = true;
    }

    // Place: ZIP first (exact), then a city name with ", ND" or alone.
    const zips = [...fixDigits(raw).matchAll(/\b(58[0-8]\d{2})(?:[-\s]?(\d{4}))?\b/g)];
    if (zips.length) {
      res.zip = zips[0][1];
      res.plus4 = zips[0][2] || "";
    }
    res.otherState = !zips.length && /\b(?:MN|SD|MT|WI|IA|TX|CA|NY|FL)\b\s+\d{5}/.test(raw);
    if (locations) {
      const upper = raw.toUpperCase();
      let best = null;
      for (const loc of locations) {
        if (!loc.city) continue;
        const name = loc.city.toUpperCase();
        const re = new RegExp("\\b" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+") + "\\b(\\s*,?\\s*(ND|NORTH DAKOTA))?");
        const m = upper.match(re);
        if (!m) continue;
        // Town names that are also common words or names only count with ", ND" after them.
        if (!m[1] && COMMON.has(name)) continue;
        const score = (m[1] ? 100 : 0) + name.length - m.index / 10000;
        if (!best || score > best.score) best = { score, name: loc.name };
      }
      if (best) res.place = best.name;
    }
    return res;
  }

  window.ReceiptParse = { parse, findDates, moneyOn };
})();
