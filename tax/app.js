/* ND Sales Tax Watch — page logic. No tracking, no network calls. */
(function () {
  "use strict";
  var D = window.TAXDATA;
  if (!D) return;

  /* ---------- helpers ---------- */
  function $(sel) { return document.querySelector(sel); }
  function $all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) {
      if (c == null) return;
      n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  }

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function parseISO(s) { var p = s.split("-"); return { y: +p[0], m: +p[1], d: +p[2] }; }
  function longDate(s) { var d = parseISO(s); return MONTHS[d.m - 1] + " " + d.d + ", " + d.y; }
  function shortDate(s) { var d = parseISO(s); return MON[d.m - 1] + " " + d.d + ", " + d.y; }

  /* Today's date in North Dakota (Central time), as YYYY-MM-DD. */
  function todayND() {
    try {
      var parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit"
      }).formatToParts(new Date());
      var o = {};
      parts.forEach(function (p) { o[p.type] = p.value; });
      return o.year + "-" + o.month + "-" + o.day;
    } catch (e) {
      var n = new Date();
      return n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0");
    }
  }
  function daysBetween(a, b) {
    var A = parseISO(a), B = parseISO(b);
    return Math.round((Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)) / 86400000);
  }

  function pct(n) {
    var s = (Math.round(n * 1000) / 1000).toString();
    return s + "%";
  }
  function cap(c) {
    if (c === null || c === undefined) return "None";
    if (typeof c === "string") return c;
    return "$" + (c % 1 === 0 ? c.toString() : c.toFixed(2)) + "/sale";
  }
  function yn(b) { return b ? "Yes" : "No"; }

  var TODAY = todayND();
  var DAYS = daysBetween(TODAY, D.NEXT_EFFECTIVE);
  var IN_EFFECT = DAYS <= 0;

  /* ---------- static text ---------- */
  $all(".js-verified").forEach(function (n) { n.textContent = shortDate(D.VERIFIED); });
  $all(".js-guideline").forEach(function (a) { a.href = D.SOURCES.guideline.url; });
  $all(".js-q1").forEach(function (a) { a.href = D.SOURCES.q12027.url; });
  $("#next-check").textContent = longDate(D.NEXT_CHECK);
  $("#change-note").textContent = D.CHANGE_NOTE;
  $("#strip-count").textContent = String(D.CHANGES.length);
  $("#stat-changes").textContent = String(D.CHANGES.length);
  $("#stat-cities").textContent = String(D._CITY_ROWS.length + 1); // + Arnegard (new Jan 1, 2027)
  $("#stat-counties").textContent = String(Object.keys(D.COUNTIES).length);
  var rs = $("#rates-src"); rs.href = D.SOURCES.guideline.url; rs.textContent = "Local Taxes by Location Guideline (Oct 1, 2026)";
  var rs2 = $("#rates-src2"); rs2.href = D.SOURCES.q12027.url; rs2.textContent = "the Jan 1, 2027 changes notice";

  /* ---------- countdown ---------- */
  (function () {
    var c = $("#countdown");
    if (DAYS > 1) c.textContent = DAYS + " days away";
    else if (DAYS === 1) c.textContent = "Tomorrow";
    else if (DAYS === 0) c.textContent = "In effect today";
    else c.textContent = "In effect since " + shortDate(D.NEXT_EFFECTIVE);
    var label = document.querySelector(".next__label");
    if (DAYS < 0 && label) label.textContent = "Latest changes";
  })();

  /* ---------- changes feed ---------- */
  function categories(c) {
    var out = [c.type];
    if (c.also === "Cap removal") out.push("cap");
    return out;
  }

  function renderFeed(filter) {
    var feed = $("#feed");
    feed.textContent = "";
    var items = D.CHANGES.slice().sort(function (a, b) {
      return a.effective < b.effective ? 1 : a.effective > b.effective ? -1 : 0; // newest first, stable
    });
    items.filter(function (c) { return filter === "all" || categories(c).indexOf(filter) !== -1; })
      .forEach(function (c) {
        var src = D.SOURCES[c.source];
        var lead = !!c.flag;
        var meta = el("div", { class: "card__meta" }, [
          el("span", { class: "badge badge--date", text: "Effective " + shortDate(c.effective) }),
          el("span", { class: "badge badge--plain", text: c.typeLabel }),
          c.also ? el("span", { class: "badge badge--plain", text: c.also }) : null,
          c.flag ? el("span", { class: "badge badge--plain", text: c.flag }) : null
        ]);
        var fig = el("div", { class: "fig" }, [
          el("span", { class: "fig__old" }, [
            el("span", { class: "visually-hidden", text: "Before: " }), c.bigOld
          ]),
          el("span", { class: "fig__arrow", "aria-hidden": "true", text: "\u2192" }),
          el("span", { class: "fig__new" }, [
            el("span", { class: "visually-hidden", text: "From " + shortDate(c.effective) + ": " }), c.bigNew
          ])
        ]);
        var foot = el("div", { class: "card__foot" }, [
          el("a", { href: src.url, rel: "noopener", text: "Official notice \u2197" }),
          el("a", { href: "#rates", "data-jump": c.place, text: "See " + c.place + " rates \u2192" }),
          el("span", { class: "card__verified", text: "Verified " + shortDate(D.VERIFIED) })
        ]);
        var li = el("li", { class: "card" + (lead ? " card--lead" : ""), id: "change-" + c.id }, [
          meta,
          el("h3", { text: c.place }),
          el("p", { class: "card__sub", text: c.typeLabel + (c.also ? " and " + c.also.toLowerCase() : "") + ", " + longDate(c.effective) }),
          fig,
          el("p", { class: "fig__label", text: c.bigLabel }),
          el("p", { class: "card__explain", text: c.explain }),
          el("p", { class: "card__detail", text: "Before: " + c.oldText + ".  After: " + c.newText + "." }),
          foot
        ]);
        feed.appendChild(li);
      });
  }

  $all(".chip").forEach(function (b) {
    b.addEventListener("click", function () {
      $all(".chip").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      renderFeed(b.getAttribute("data-filter"));
    });
  });
  renderFeed("all");

  /* ---------- rate finder ---------- */
  function countyOf(loc) { return loc.county ? D.COUNTIES[loc.county] : null; }

  /* Values for a location as of a given state ("now" or "jan2027"). */
  function values(loc, when) {
    var v = { cityRate: loc.cityRate, cityCap: loc.cityCap, farm: loc.farm, ltd: loc.ltd, code: loc.code };
    if (when === "jan2027" && loc.change) {
      var ch = loc.change;
      ["cityRate", "cityCap", "farm", "ltd", "code"].forEach(function (k) {
        var src = k === "cityRate" ? "rate" : k === "cityCap" ? "cap" : k;
        if (Object.prototype.hasOwnProperty.call(ch, src)) v[k] = ch[src];
      });
    }
    var co = countyOf(loc);
    v.countyRate = co ? co.rate : 0;
    v.combined = D.STATE_RATE + v.cityRate + v.countyRate;
    return v;
  }

  function locTitle(loc) {
    return loc.kind === "county" ? loc.countyName + " County" : loc.city;
  }
  function locSub(loc) {
    if (loc.kind === "county") return "Areas outside a taxing city";
    var bits = [];
    if (loc.portion) bits.push(loc.portion);
    else if (loc.countyName) bits.push(loc.countyName + " County");
    return bits.join(" · ");
  }

  function splitText(v, loc) {
    var s = "5% state";
    if (loc.kind === "city" && v.cityRate === 0) s += " \u00B7 no city tax yet";
    else if (loc.kind === "city") s += " + " + pct(v.cityRate) + " city";
    if (v.countyRate) s += " + " + pct(v.countyRate) + " county";
    return s;
  }

  function renderLoc(loc) {
    var now = values(loc, "now");
    var next = values(loc, "jan2027");
    var primary = IN_EFFECT ? next : now;
    var co = countyOf(loc);
    var isNewTax = loc.change && loc.change.isNew;

    var facts = el("dl", { class: "facts" });
    function fact(k, val) { facts.appendChild(el("div", null, [el("dt", { text: k }), el("dd", { text: val })])); }

    if (loc.kind === "city") {
      var codeTxt = (isNewTax && !IN_EFFECT) ? primary.code + " (starts Jan 1, 2027)" : String(primary.code);
      fact("City local code", codeTxt);
      if (co) fact("County local code", String(co.code));
      fact("City tax cap", (isNewTax && !IN_EFFECT) ? "n/a until Jan 1, 2027" : cap(primary.cityCap));
      if (co) fact("County tax cap", cap(co.cap));
      if (co) {
        fact("Contractor limited exemption", "City " + yn(primary.ltd).toLowerCase() + " · County " + yn(D.LIMITED_EXEMPTION.indexOf(loc.county + " County") !== -1).toLowerCase());
      } else {
        fact("Contractor limited exemption", yn(primary.ltd));
      }
      fact("New farm machinery exempt (city)", yn(primary.farm));
    } else {
      fact("County local code", String(co.code));
      fact("County tax cap", cap(co.cap));
      fact("Contractor limited exemption", yn(D.LIMITED_EXEMPTION.indexOf(loc.countyName + " County") !== -1));
      fact("New farm machinery exempt (county)", "No");
    }

    var kids = [
      el("h3", { class: "loc__name", text: locTitle(loc) }),
      el("p", { class: "loc__sub", text: locSub(loc) || "No county sales tax listed" }),
      el("p", { class: "loc__big" }, [el("span", { class: "visually-hidden", text: "Combined rate " }), pct(primary.combined)]),
      el("p", { class: "loc__split", text: splitText(primary, loc) }),
      facts
    ];

    if (loc.change) {
      var ch = D.CHANGES.filter(function (c) { return c.place === loc.city; })[0];
      var msg;
      if (!IN_EFFECT) {
        var parts = [];
        if (next.cityRate !== now.cityRate) parts.push((isNewTax ? "new " : "") + pct(next.cityRate) + " city tax, " + pct(next.combined) + " combined");
        if (next.cityCap !== now.cityCap || isNewTax) parts.push("city tax cap " + (next.cityCap === null ? "removed" : cap(next.cityCap)));
        if (next.ltd !== now.ltd) parts.push("contractor limited exemption: " + yn(next.ltd).toLowerCase());
        if (next.farm !== now.farm) parts.push("new farm machinery exempt: " + yn(next.farm).toLowerCase());
        msg = "Changes: " + parts.join("; ") + ".";
      } else {
        var was = [];
        if (next.cityRate !== now.cityRate) was.push(isNewTax ? "no city tax" : pct(now.combined) + " combined (" + pct(now.cityRate) + " city)");
        if (next.cityCap !== now.cityCap && !isNewTax) was.push("city tax cap " + cap(now.cityCap));
        msg = "Before Jan 1, 2027: " + was.join("; ") + ".";
      }
      kids.push(el("div", { class: "change-note" }, [
        el("div", { class: "change-note__head" }, [
          el("span", { class: "badge badge--date", text: "Jan 1, 2027" }),
          el("span", { text: IN_EFFECT ? "Changed" : "Changing" })
        ]),
        el("span", { text: msg + " " }),
        ch ? el("a", { href: "#change-" + ch.id, text: "Details" }) : null,
        " · ",
        el("a", { href: D.SOURCES.q12027.url, rel: "noopener", text: "Source" })
      ]));
    }
    if (loc.note) kids.push(el("p", { class: "loc__note", text: loc.note }));

    return el("li", { class: "loc" + (loc.change ? " loc--changed" : ""), id: "loc-" + loc.id }, kids);
  }

  function norm(s) {
    return s.toLowerCase().replace(/\bsaint\b/g, "st").replace(/[^a-z0-9]+/g, " ").trim();
  }
  D.LOCATIONS.forEach(function (l) {
    l._hay = norm([l.city || "", l.countyName || "", l.countyName ? l.countyName + " county" : "", l.portion || "", l.code || ""].join(" "));
    l._name = norm(locTitle(l));
  });

  var showAll = false;
  function search(q) {
    var n = norm(q || "");
    var list = D.LOCATIONS;
    if (!n) {
      list = showAll ? list : list.filter(function (l) { return !!l.change; });
    } else {
      list = list.filter(function (l) { return l._hay.indexOf(n) !== -1; });
      list.sort(function (a, b) {
        var as = a._name.indexOf(n) === 0 ? 0 : 1, bs = b._name.indexOf(n) === 0 ? 0 : 1;
        return as - bs || a._name.localeCompare(b._name);
      });
    }
    var ul = $("#results");
    ul.textContent = "";
    var frag = document.createDocumentFragment();
    list.forEach(function (l) { frag.appendChild(renderLoc(l)); });
    ul.appendChild(frag);

    var count = $("#result-count");
    var moreWrap = $("#more-wrap");
    if (!n && !showAll) {
      count.textContent = "Showing the " + list.length + " locations with a January 1, 2027 change. Search, or show all " + D.LOCATIONS.length + ".";
      moreWrap.hidden = false;
    } else if (!n) {
      count.textContent = "Showing all " + list.length + " locations.";
      moreWrap.hidden = true;
    } else {
      moreWrap.hidden = true;
      if (!list.length) {
        count.textContent = "No match.";
        ul.appendChild(el("li", { class: "empty" }, [
          "No local sales tax listed for \u201C" + q + "\u201D in the guideline. If that's a North Dakota location, the state rate of 5% applies (3% for new farm machinery and new mobile homes, 7% for alcohol). Check the spelling, or ",
          el("a", { href: D.SOURCES.guideline.url, rel: "noopener", text: "confirm in the official guideline" }),
          "."
        ]));
      } else {
        count.textContent = list.length + (list.length === 1 ? " match." : " matches.");
      }
    }
  }

  var q = $("#q");
  var t;
  q.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { search(q.value); }, 80); });
  $("#more").addEventListener("click", function () { showAll = true; search(""); });

  $("#hero-search").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("#hero-q").value;
    q.value = v;
    search(v);
    $("#rates").scrollIntoView();
    q.focus({ preventScroll: true });
  });

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-jump]");
    if (!a) return;
    e.preventDefault();
    q.value = a.getAttribute("data-jump");
    search(q.value);
    $("#rates").scrollIntoView();
  });

  var initial = new URLSearchParams(location.search).get("q");
  if (initial) { q.value = initial; $("#hero-q").value = initial; }
  search(q.value);

  /* ---------- library ---------- */
  var lib = [
    ["guideline", "Every city and county local tax: rates, codes, caps, exemptions."],
    ["q12027", "The official notice for the seven January 1, 2027 changes."],
    ["rateChanges", "Quarterly rate change notices, rate tables, and boundary files."],
    ["localTaxes", "The Tax Commissioner's local taxes page."],
    ["guidelines", "All Tax Commissioner guidelines, by industry and topic."],
    ["salesUse", "Permits, filing, penalties, exemptions, and audits."],
    ["deadlines", "Due dates for monthly, quarterly, semi-annual, and annual filers."],
    ["centuryCode", "The state law behind it all (sales tax is chapter 57-39.2, use tax 57-40.2)."]
  ];
  var ll = $("#library-list");
  lib.forEach(function (x) {
    var s = D.SOURCES[x[0]];
    ll.appendChild(el("li", null, [
      el("a", { href: s.url, rel: "noopener" }, [
        el("span", { class: "lib__title", text: s.title }),
        el("span", { class: "lib__arrow", "aria-hidden": "true", text: "\u2197" }),
        el("span", { class: "lib__desc", text: x[1] })
      ])
    ]));
  });
})();
