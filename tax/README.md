# ND Sales Tax Watch

A plain-English North Dakota sales and use tax resource for business owners and auditors: upcoming local changes, a rate lookup for every city and county with a local tax, and short guides.

Live at **https://sethmitzel.com/tax/**

Source repo: https://github.com/Skolman18/nd-sales-tax-watch. This folder is a copy of it, so update both when the data changes.

**Unofficial.** This site is not the North Dakota Office of State Tax Commissioner and is not tax advice. Confirm everything against the official sources (701-328-1246, salestax@nd.gov).

## How it's built

Design follows the editorial style of the National Design Studio's public sites: big serif display type, warm off-white, pill buttons, soft cards. The site is still clearly marked unofficial and uses no government seals, flags, or "official website" banners.

Static site. Plain HTML, CSS, and JavaScript. No framework, no build step, no backend, no analytics, no cookies. Hosted free on GitHub Pages.

| File | What it does |
| --- | --- |
| `index.html` | Page structure and the five guides |
| `styles.css` | Design |
| `app.js` | Changes feed, filters, countdown, rate search |
| `data.js` | All rates, codes, caps, and sources |
| `fonts/` | Self-hosted Instrument Serif and Geist (SIL Open Font License) |
| `CNAME` | Custom domain for GitHub Pages |

## Where the data comes from

- **Local Taxes by Location Guideline**, rates effective Oct 1, 2026 (Content Revised 10-2026)
  https://www.tax.nd.gov/sites/www/files/documents/guidelines/business/sales-use/local-taxes-by-location.pdf
- **Local Tax Changes Effective January 1, 2027**
  https://www.tax.nd.gov/sites/default/files/documents/Sales%20and%20Use/q1-2027-local-tax-changes.pdf
- Guides: https://www.tax.nd.gov/sales-and-use-tax and https://www.tax.nd.gov/sales-and-use-tax-deadlines

Every city and county local code and rate in `data.js` was cross-checked against the Tax Commissioner's FIPS code list (Oct 1, 2026). The Jan 1, 2027 rates were cross-checked against the state's Q1 2027 rate table (`ndr2027q1.csv`).

**Data verified:** Dec 17, 2026

## Quarterly update checklist

The Tax Commissioner posts local changes at least 60 days before each quarter starts, at https://www.tax.nd.gov/LocalTaxRate. Next check: **Feb 1, 2027** (for April 1, 2027 changes).

1. Download the new quarter's change notice and the latest Local Taxes by Location Guideline.
2. In `data.js`: update `CITY_ROWS` and `COUNTIES` from the guideline, replace `CHANGES` and `JAN2027` with the new quarter's notice, and update `VERIFIED`, `NEXT_CHECK`, and `NEXT_EFFECTIVE`.
3. Update the hero strip text in `index.html` if the date changes.
4. Never guess a number. If the source doesn't say it, leave it out.

The page switches to the new rates automatically on the effective date (North Dakota Central time).

## Run locally

```
python3 -m http.server
```

Then open http://localhost:8000.
