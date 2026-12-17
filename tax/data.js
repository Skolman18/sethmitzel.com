/*
 * ND Sales Tax Watch — data file
 *
 * Every number here comes from a public North Dakota Office of State Tax
 * Commissioner document. Nothing is estimated. If a source did not state
 * something, it is left out.
 *
 *   GUIDELINE  Local Taxes by Location Guideline, rates effective Oct 1, 2026
 *              (Content Revised 10-2026)
 *   Q1_2027    Local Tax Changes Effective January 1, 2027
 *
 * Cross-checked against the Tax Commissioner's FIPS code list (Oct 1, 2026)
 * and the Q1 2027 rate table CSV (ndr2027q1.csv).
 */

window.TAXDATA = (function () {
  var SOURCES = {
    guideline: {
      title: "Local Taxes by Location Guideline (rates effective Oct 1, 2026)",
      url: "https://www.tax.nd.gov/sites/www/files/documents/guidelines/business/sales-use/local-taxes-by-location.pdf"
    },
    q12027: {
      title: "Local Tax Changes Effective January 1, 2027",
      url: "https://www.tax.nd.gov/sites/default/files/documents/Sales%20and%20Use/q1-2027-local-tax-changes.pdf"
    },
    rateChanges: {
      title: "City and County Local Tax Rate Changes",
      url: "https://www.tax.nd.gov/city-and-county-local-tax-rate-changes"
    },
    salesUse: {
      title: "Sales and Use Tax (Tax Commissioner)",
      url: "https://www.tax.nd.gov/sales-and-use-tax"
    },
    deadlines: {
      title: "Sales and Use Tax Deadlines",
      url: "https://www.tax.nd.gov/sales-and-use-tax-deadlines"
    },
    localTaxes: {
      title: "Local Taxes: City and County Taxes",
      url: "https://www.tax.nd.gov/sales-and-use-tax/local-taxes-city-and-county-taxes"
    },
    guidelines: {
      title: "Tax Commissioner Guidelines",
      url: "https://www.tax.nd.gov/guidelines"
    },
    ndtap: {
      title: "ND TAP (Taxpayer Access Point)",
      url: "https://tap.tax.nd.gov/"
    },
    centuryCode: {
      title: "North Dakota Century Code, Title 57 (Taxation)",
      url: "https://www.ndlegis.gov/cencode/t57.html"
    }
  };

  var VERIFIED = "2026-12-17";       // date these sources were read
  var NEXT_CHECK = "2027-02-01";     // state posts Apr 1 changes at least 60 days ahead
  var NEXT_EFFECTIVE = "2027-01-01";
  var STATE_RATE = 5;

  /* County taxes — GUIDELINE p.11 (County Sales, Use, and Gross Receipts Taxes). */
  var COUNTIES = {
    Burleigh:  { code: 506, rate: 1,   cap: 25,   farm: false },
    Cass:      { code: 501, rate: 0.5, cap: 12.5, farm: false },
    Hettinger: { code: 508, rate: 0.5, cap: 25,   farm: false },
    Morton:    { code: 507, rate: 1,   cap: 25,   farm: false },
    Steele:    { code: 503, rate: 1,   cap: 25,   farm: false },
    Walsh:     { code: 502, rate: 1,   cap: 50,   farm: false },
    Ward:      { code: 505, rate: 0.5, cap: 50,   farm: false },
    Williams:  { code: 504, rate: 1,   cap: null, farm: false }
  };

  /*
   * Jurisdictions whose ordinance provides the limited exemption for
   * contractors — GUIDELINE p.15 (60 jurisdictions, listed verbatim).
   */
  var LIMITED_EXEMPTION = [
    "Alexander", "Anamoose", "Aneta", "Binford", "Bismarck", "Bottineau",
    "Burleigh County", "Carpio", "Cooperstown", "Devils Lake", "Dickinson",
    "Drake", "Drayton", "Dunseith", "Edgeley", "Enderlin", "Fairmount", "Fargo",
    "Forman", "Fort Ransom", "Gackle", "Garrison", "Glenburn", "Glen Ullin",
    "Grenora", "Gwinner", "Halliday", "Hankinson", "Hannaford",
    "Hettinger County", "Lakota", "LaMoure", "Landa", "Leonard", "Lidgerwood",
    "Lincoln", "Lisbon", "Max", "McVille", "Mohall", "Morton County",
    "New Leipzig", "New Salem", "Northwood", "Page", "Ray", "Rolla", "Sherwood",
    "St. John", "Streeter", "Surrey", "Thompson", "Underwood", "Wahpeton",
    "Ward County", "Washburn", "Williston", "Wimbledon", "Woodworth", "Wyndmere"
  ];

  /*
   * Cities — GUIDELINE pp.1-10, "Current Rate" and the most recent entry in
   * the "Maximum Tax (Refund Cap)" column. Fields:
   *   [name, local code, city rate %, cap ($/sale or null for None),
   *    new farm machinery not subject to city tax, county or null]
   * A county is only listed where the guideline shows the city also has a
   * county tax obligation. Cities with no county named are in counties with
   * no county sales tax listed in the guideline.
   */
  var CITY_ROWS = [
    ["Alexander", 237, 2, null, false, null],
    ["Anamoose", 220, 1, null, false, null],
    ["Aneta", 203, 1, 25, true, null],
    ["Ashley", 162, 2, 250, false, null],
    ["Beach", 156, 2, 100, true, null],
    ["Belfield", 133, 2, null, false, null],
    ["Berthold", 138, 1, 25, true, "Ward"],
    ["Beulah", 200, 2, 25, false, null],
    ["Binford", 246, 2, 25, false, null],
    ["Bisbee", 229, 2, null, false, null],
    ["Bismarck", 102, 2, 37.5, false, "Burleigh"],
    ["Bottineau", 122, 2, 50, true, null],
    ["Bowman", 126, 2, 50, true, null],
    ["Buffalo", 196, 2, 25, false, "Cass"],
    ["Burlington", 244, 1.5, null, false, "Ward"],
    ["Cando", 161, 2, null, false, null],
    ["Carpio", 240, 1.5, 25, false, "Ward"],
    ["Carrington", 124, 2, 25, true, null],
    ["Carson", 191, 1, 25, false, null],
    ["Casselton", 163, 2, 50, false, "Cass"],
    ["Cavalier", 127, 2, 37.5, true, null],
    ["Center", 238, 2, null, false, null],
    ["Colfax", 251, 2, null, false, null],
    ["Cooperstown", 141, 1.5, null, true, null],
    ["Crosby", 116, 3, 75, true, null],
    ["Devils Lake", 104, 2.5, 35, true, null],
    ["Dickinson", 106, 1.5, 100, false, null],
    ["Drake", 209, 2, null, false, null],
    ["Drayton", 157, 3.5, 50, false, null],
    ["Dunseith", 204, 2, 25, true, null],
    ["Edgeley", 148, 3, 50, false, null],
    ["Edinburg", 176, 1, 25, true, "Walsh"],
    ["Elgin", 179, 1, 25, false, null],
    ["Ellendale", 131, 2, null, false, null],
    ["Enderlin", 166, 2.5, null, false, null],
    ["Fairmount", 206, 2, null, false, null],
    ["Fargo", 105, 2.25, 56.25, false, "Cass"],
    ["Fessenden", 243, 2, 50, false, null],
    ["Finley", 167, 2, 50, false, "Steele"],
    ["Forman", 221, 2.5, null, false, null],
    ["Fort Ransom", 177, 2, 25, false, null],
    ["Fredonia", 235, 2, null, false, null],
    ["Frontier", 248, 1.5, null, false, "Cass"],
    ["Gackle", 210, 1, null, false, null],
    ["Garrison", 139, 2, 50, true, null],
    ["Glenburn", 219, 2, 25, false, null],
    ["Glen Ullin", 212, 1, 25, false, "Morton"],
    ["Grafton", 107, 2.75, null, true, "Walsh"],
    ["Grand Forks", 101, 2.25, 56.25, false, null],
    ["Granville", 225, 2, null, false, null],
    ["Grenora", 192, 1, 25, false, "Williams"],
    ["Gwinner", 207, 2, null, false, null],
    ["Halliday", 143, 1, 25, false, null],
    ["Hankinson", 158, 3, 75, false, null],
    ["Hannaford", 202, 1, 50, false, null],
    ["Harvey", 112, 2, 50, true, null],
    ["Harwood", 222, 2, null, false, "Cass"],
    ["Hatton", 164, 2.5, 25, false, null],
    ["Hazelton", 180, 2, 35, false, null],
    ["Hazen", 134, 1.5, 25, true, null],
    ["Hettinger", 142, 1.5, 37.5, false, null],
    ["Hillsboro", 168, 3, 100, false, null],
    ["Hoople", 172, 1, 25, true, "Walsh"],
    ["Hope", 185, 2, 50, false, "Steele"],
    ["Horace", 239, 2, null, false, "Cass"],
    ["Hunter", 250, 1, 150, false, "Cass"],
    ["Jamestown", 110, 2.5, 75, true, null],
    ["Kenmare", 117, 2, 50, true, "Ward"],
    ["Killdeer", 135, 2, null, true, null],
    ["Kindred", 230, 2, null, false, "Cass"],
    ["Kulm", 165, 2, 50, false, null],
    ["Lakota", 213, 1, null, false, null],
    ["LaMoure", 149, 3, 50, true, null],
    ["Landa", 249, 1, null, false, null],
    ["Langdon", 123, 3, null, true, null],
    ["Larimore", 128, 2, 50, false, null],
    ["Leeds", 234, 3, null, false, null],
    ["Leonard", 215, 2, null, false, "Cass"],
    ["Lidgerwood", 181, 3, 50, false, null],
    ["Lignite", 236, 2, null, false, null],
    ["Lincoln", 242, 1, 25, false, "Burleigh"],
    ["Linton", 121, 2, 250, false, null],
    ["Lisbon", 136, 2.5, 62.5, true, null],
    ["Maddock", 193, 2, 25, false, null],
    ["Mandan", 108, 2.25, 56.25, false, "Morton"],
    ["Mapleton", 218, 2, null, false, "Cass"],
    ["Max", 227, 2.5, null, false, null],
    ["Mayville", 150, 2, 50, false, null],
    ["McClusky", 140, 2, 25, true, null],
    ["McVille", 188, 2, 50, true, null],
    ["Medina", 247, 1, 25, false, null],
    ["Medora", 178, 2.5, "$50 per single-unit purchase", false, null],
    ["Michigan", 187, 2, 100, true, null],
    ["Milnor", 169, 2.5, 25, true, null],
    ["Minnewaukan", 214, 2, null, true, null],
    ["Minot", 103, 2.5, 150, true, "Ward"],
    ["Minto", 216, 1, 25, true, "Walsh"],
    ["Mohall", 114, 2, 25, true, null],
    ["Mott", 153, 2, 25, false, "Hettinger"],
    ["Munich", 173, 1, 25, false, null],
    ["Napoleon", 144, 2, 50, false, null],
    ["Neche", 201, 2, 50, true, null],
    ["New England", 194, 2, 100, false, "Hettinger"],
    ["New Leipzig", 174, 2, 50, false, null],
    ["New Rockford", 145, 2.5, 50, false, null],
    ["New Salem", 217, 2, null, false, "Morton"],
    ["New Town", 241, 2, null, true, null],
    ["Northwood", 197, 3, 25, false, null],
    ["Oakes", 146, 2, null, false, null],
    ["Oxbow", 189, 1, null, false, "Cass"],
    ["Page", 208, 2, 50, false, "Cass"],
    ["Park River", 130, 2.5, null, true, "Walsh"],
    ["Pembina", 119, 2.5, 50, true, null],
    ["Portland", 151, 2, 50, false, null],
    ["Powers Lake", 154, 1, 25, true, null],
    ["Ray", 232, 2, null, false, "Williams"],
    ["Reeder", 198, 1, 25, true, null],
    ["Regent", 152, 2, null, false, "Hettinger"],
    ["Richardton", 159, 2.5, null, false, null],
    ["Rolette", 199, 2, 25, true, null],
    ["Rolla", 125, 3, 50, true, null],
    ["Rugby", 118, 2, null, true, null],
    ["Scranton", 190, 2, 50, false, null],
    ["Sherwood", 252, 2, 25, false, null],
    ["South Heart", 233, 2, null, false, null],
    ["St. John", 186, 1, 25, false, null],
    ["Stanley", 137, 1.5, 25, true, null],
    ["Steele", 147, 2.5, null, false, null],
    ["Strasburg", 120, 2, null, false, null],
    ["Streeter", 223, 1, null, false, null],
    ["Surrey", 231, 3, 25, true, "Ward"],
    ["Thompson", 245, 2, null, true, null],
    ["Tioga", 132, 2.5, null, false, "Williams"],
    ["Tower City", 195, 2, 25, true, "Cass/Barnes"],
    ["Towner", 170, 2, 25, true, null],
    ["Turtle Lake", 182, 3, 75, true, null],
    ["Underwood", 211, 2, null, true, null],
    ["Valley City", 113, 2.5, 62.5, true, null],
    ["Velva", 175, 2, 25, true, null],
    ["Wahpeton", 111, 3, 75, true, null],
    ["Walhalla", 160, 2, null, true, null],
    ["Washburn", 183, 2, null, false, null],
    ["Watford City", 171, 1.5, null, true, null],
    ["West Fargo", 129, 2.5, null, false, "Cass"],
    ["Westhope", 226, 2, 25, false, null],
    ["Williston", 109, 2, 50, true, "Williams"],
    ["Wilton", 184, 2, 50, false, "McLean/Burleigh"],
    ["Wimbledon", 205, 2, 50, true, null],
    ["Wishek", 155, 2, null, false, null],
    ["Woodworth", 224, 1, 30, false, null],
    ["Wyndmere", 228, 3, null, true, null]
  ];

  /* Notes the guideline states for specific locations. */
  var CITY_NOTES = {
    "Bisbee": "Local sales tax only, no local use tax. Applies only if both seller and buyer are inside city limits (guideline p.14).",
    "Cando": "Local sales tax only, no local use tax. Applies only if both seller and buyer are inside city limits (guideline p.14).",
    "Medora": "Refund cap is stated per single-unit purchase, not per sale."
  };

  /*
   * January 1, 2027 changes — Q1_2027 notice. Newest first is by effective
   * date; within the same date, Mandan is listed first on purpose.
   */
  var CHANGES = [
    {
      id: "mandan",
      bigOld: "$56.25", bigNew: "No cap", bigLabel: "City tax cap per sale",
      place: "Mandan",
      type: "cap",
      typeLabel: "Cap removal",
      effective: "2027-01-01",
      oldText: "2.25% city · $56.25/sale tax cap",
      newText: "2.25% city · no tax cap",
      flag: "The one people miss",
      explain: "Mandan's rate is not changing, so this one is easy to overlook. What changes is the $56.25 per-sale cap on city tax: it goes away. Starting Jan 1, big-ticket purchases delivered in Mandan pay the full 2.25% city tax with no ceiling. Morton County's own 1% tax and $25 cap are not part of this change. Exemptions and vendor compensation stay the same.",
      source: "q12027"
    },
    {
      id: "harvey",
      bigOld: "2%", bigNew: "3%", bigLabel: "City rate",
      place: "Harvey",
      type: "rate",
      typeLabel: "Rate change",
      also: "Cap removal",
      effective: "2027-01-01",
      oldText: "2% city · $50/sale tax cap",
      newText: "3% city · no tax cap",
      explain: "Harvey's city rate goes up a full point to 3%, and the $50 per-sale cap is removed, so large purchases pay the full 3% with no ceiling. The limited exemption for contractors does not apply. New farm machinery stays exempt from city tax. Vendor compensation: 3% of local tax due, up to $83.33 a month or $250 a quarter.",
      source: "q12027"
    },
    {
      id: "arnegard",
      bigOld: "None", bigNew: "1%", bigLabel: "City rate",
      place: "Arnegard",
      type: "new",
      typeLabel: "New tax",
      effective: "2027-01-01",
      oldText: "No city tax",
      newText: "1% city · local code 253 · $50/sale tax cap",
      explain: "Arnegard starts a brand-new 1% city sales, use, and gross receipts tax. Combined with the 5% state rate, that's 6% total. Report it under local code 253. No extra exemptions beyond the state's, and the limited exemption for contractors does not apply.",
      source: "q12027"
    },
    {
      id: "bottineau",
      bigOld: "2%", bigNew: "3%", bigLabel: "City rate",
      place: "Bottineau",
      type: "rate",
      typeLabel: "Rate change",
      effective: "2027-01-01",
      oldText: "2% city · $50/sale tax cap",
      newText: "3% city · $75/sale tax cap",
      explain: "Bottineau goes from 2% to 3%, and the per-sale cap rises from $50 to $75. The limited exemption for contractors does apply here. New farm machinery stays exempt. Vendor compensation: 3% of local tax due, up to $50 a month or $150 a quarter.",
      source: "q12027"
    },
    {
      id: "walhalla",
      bigOld: "2%", bigNew: "3%", bigLabel: "City rate",
      place: "Walhalla",
      type: "rate",
      typeLabel: "Rate change",
      effective: "2027-01-01",
      oldText: "2% city · no tax cap",
      newText: "3% city · no tax cap",
      explain: "Walhalla goes from 2% to 3%. There is no per-sale cap, so the full 3% applies to every taxable sale. The limited exemption for contractors does not apply. New farm machinery stays exempt. No vendor compensation.",
      source: "q12027"
    },
    {
      id: "wilton",
      bigOld: "2%", bigNew: "3%", bigLabel: "City rate",
      place: "Wilton",
      type: "rate",
      typeLabel: "Rate change",
      effective: "2027-01-01",
      oldText: "2% city · $50/sale tax cap",
      newText: "3% city · $50/sale tax cap",
      explain: "Wilton goes from 2% to 3%; the $50 per-sale cap stays. Wilton sits in two counties: the southern (Burleigh County) portion also pays Burleigh's 1% county tax, for 9% combined. The McLean County portion is 8% combined. The limited exemption for contractors does not apply. Vendor compensation: 3% of local tax due, up to $83.33 a month or $250 a quarter.",
      source: "q12027"
    },
    {
      id: "minto",
      bigOld: "1%", bigNew: "1.5%", bigLabel: "City rate",
      place: "Minto",
      type: "rate",
      typeLabel: "Rate change",
      effective: "2027-01-01",
      oldText: "1% city · $25/sale tax cap",
      newText: "1.5% city · $25/sale tax cap",
      explain: "Minto goes from 1% to 1.5%; the $25 cap stays. Minto is in Walsh County, so add Walsh County's 1%: 7.5% combined. The limited exemption for contractors does not apply. New farm machinery stays exempt. Vendor compensation: 3% of local tax due, up to $83.33 a month or $250 a quarter.",
      source: "q12027"
    }
  ];

  /* What each Jan 1, 2027 change does to the city's row. */
  var JAN2027 = {
    "Mandan":    { cap: null },
    "Harvey":    { rate: 3, cap: null, farm: true, ltd: false },
    "Arnegard":  { rate: 1, cap: 50, farm: false, ltd: false, code: 253, isNew: true },
    "Bottineau": { rate: 3, cap: 75, farm: true, ltd: true },
    "Walhalla":  { rate: 3, cap: null, farm: true, ltd: false },
    "Wilton":    { rate: 3, cap: 50, farm: false, ltd: false },
    "Minto":     { rate: 1.5, cap: 25, farm: true, ltd: false }
  };

  var CHANGE_NOTE = "New rates apply to contract bids submitted on or after January 1, 2027.";

  function hasLtd(name) { return LIMITED_EXEMPTION.indexOf(name) !== -1; }

  /* Build one searchable location list. */
  function buildLocations() {
    var out = [];
    var rows = CITY_ROWS.slice();
    rows.push(["Arnegard", 253, 0, null, false, null]); // no tax until Jan 1, 2027

    rows.forEach(function (r) {
      var name = r[0];
      var base = {
        city: name,
        code: r[1],
        cityRate: r[2],
        cityCap: r[3],
        farm: r[4],
        ltd: hasLtd(name),
        note: CITY_NOTES[name] || null,
        change: JAN2027[name] || null,
        changeId: null
      };
      CHANGES.forEach(function (c) { if (c.place === name) base.changeId = c.id; });

      var county = r[5];
      var portions = [];
      if (county === "McLean/Burleigh") {
        portions.push({ label: "Burleigh County portion (southern Wilton)", county: "Burleigh" });
        portions.push({ label: "McLean County portion", county: null, countyName: "McLean" });
      } else if (county === "Cass/Barnes") {
        portions.push({ label: "Cass County portion", county: "Cass" });
        portions.push({ label: "Barnes County portion", county: null, countyName: "Barnes" });
      } else if (county) {
        portions.push({ label: null, county: county });
      } else {
        portions.push({ label: null, county: null });
      }

      portions.forEach(function (p) {
        var loc = Object.assign({}, base);
        loc.kind = "city";
        loc.portion = p.label;
        loc.county = p.county;
        loc.countyName = p.county || p.countyName || null;
        loc.id = (name + (p.label ? "-" + (p.countyName || p.county) : "")).toLowerCase().replace(/[^a-z0-9]+/g, "-");
        out.push(loc);
      });
    });

    Object.keys(COUNTIES).forEach(function (cn) {
      out.push({
        kind: "county",
        id: (cn + "-county").toLowerCase(),
        city: null,
        countyName: cn,
        county: cn,
        portion: null,
        code: null,
        cityRate: 0,
        cityCap: null,
        farm: false,
        ltd: false,
        note: "Outside the limits of any city with its own city tax. Cities in " + cn + " County that have a city tax are listed separately.",
        change: null,
        changeId: null
      });
    });

    out.sort(function (a, b) {
      var an = a.city || (a.countyName + " County"), bn = b.city || (b.countyName + " County");
      return an.localeCompare(bn);
    });
    return out;
  }

  return {
    SOURCES: SOURCES,
    VERIFIED: VERIFIED,
    NEXT_CHECK: NEXT_CHECK,
    NEXT_EFFECTIVE: NEXT_EFFECTIVE,
    STATE_RATE: STATE_RATE,
    COUNTIES: COUNTIES,
    LIMITED_EXEMPTION: LIMITED_EXEMPTION,
    CHANGES: CHANGES,
    CHANGE_NOTE: CHANGE_NOTE,
    LOCATIONS: buildLocations(),
    _CITY_ROWS: CITY_ROWS
  };
})();
