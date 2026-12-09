# GOLDEN.md — Golden-test matrix for the mortgage engine (Phase 1)

## How the golden values were obtained

**Method: independent float reference, written from the plan §1.4 pseudocode.**
`reference/float_reference.py` simulates the decompiled `vl()` / `Sl()` from
the audit plan exactly as the live app runs them:

- The loop runs in **float dollars** (Python `float` == IEEE-754 double, the
  same arithmetic JS uses): payment `Sl(balance, rate, remaining)`,
  monthly interest `balance * rate / 1200`, final payment capped at
  `balance + interest`, loop stops when balance ≤ $0.005, PMI while the
  month's beginning balance exceeds 80% of the original home price,
  annual extra at month 12 after regular principal, ARM re-amortization
  on adjustment months.
- Money is converted to **integer cents only at the output boundary**
  (round half away from zero). That is the same convention the UI stub
  uses and the one the real engine follows.
- The Vitest suite (`mortgage/tests/golden.test.js`) asserts the JS engine
  reproduces these values **to the cent**.

Regenerate: `python3 reference/float_reference.py` (no dependencies).
All amounts below are in cents in the tests; dollars here for readability.

## Comparison with plan §1.5 — exact match

| Figure | §1.5 reference | Golden (this engine) | Verdict |
|---|---|---|---|
| Monthly P&I (30 yr) | $2,177.06 | $2,177.06 | ✓ exact |
| Total P&I (30 yr) | $783,740.62 | $783,740.62 | ✓ exact |
| Total interest (30 yr) | $443,740.62 | $443,740.62 | ✓ exact |
| Monthly escrow | $575.00 | $575.00 | ✓ exact |
| Total monthly (30 yr) | $2,752.06 | $2,752.06 | ✓ exact |
| Monthly P&I (15 yr) | $2,985.18 | $2,985.18 | ✓ exact |
| Total interest (15 yr) | $197,332.19 | $197,332.19 | ✓ exact |
| Total monthly (15 yr) | $3,560.18 | $3,560.18 | ✓ exact |
| +$1,000/yr extra | payoff 324 mo, interest $390,753, saves ~$52,987 | payoff 324 mo, interest $390,753.22, saves $52,987.40 | ✓ exact |
| Payoff date (30 yr) | Dec 2056 | Dec 2056 | ✓ exact |

## The rejected alternative (documented, not hidden)

An earlier draft of this engine rounded each month's interest to the cent
**inside** the loop (integer-cent arithmetic throughout). That drifted the
30-year total interest to **$443,738.61 — $2.01 below the live app's
$443,740.62** — because the payment rounds UP to whole cents ($2,177.06 vs
the exact $2,177.0573) and the balance then falls slightly faster. The
per-month-cent-rounding draft (`reference/golden_reference.py`) was deleted;
the float-loop convention was adopted per the UI coordination note so the
displayed 30-year totals match the live app exactly. The interface is
unchanged: integer cents in, integer cents out.

## The rounding seam (why rows and totals differ by ~$1)

Each monthly row is rounded to cents **independently**, so the sum of the
rounded rows differs from the displayed (float) totals by up to ~$1 on a
30-year loan. On the default loan the 360 rounded payments sum to
$783,741.60 while the true total is $783,740.62: the exact payment
$2,177.0573 rounds UP to $2,177.06 in every row (+98 cents over 360
months). Likewise one row's payment can differ from principal + interest
by at most 1 cent. This is a property of the float-loop convention, not a
bug: the displayed totals are the exact §1.5 goldens, the rows are the
exact float loop rounded per row. The test suite pins the seam bounds
instead of pretending the seam is zero (see `tests/invariants.test.js`).

Measured seams (sum of rounded rows − displayed total), in cents:

| Case | P&I | Interest | Principal |
|---|---|---|---|
| (a) defaults | +98 | −1 | −2 |
| (b) 15 yr | +21 | −1 | −1 |
| (c) 10% down + PMI | +21 | +4 | −2 |
| (d) extra $1,000/yr | +88 | +10 | +2 |
| (e) ARM | +13 | −10 | −7 |
| (f1) $0 down | −57 | +1 | +1 |
| (f2) 0% rate | −160 | 0 | −160 |
| (f3) tiny $1,000 | −112 | +5 | +2 |
| (f4) huge $5,000,000 | +70 | −2 | −6 |

The 0% case is the largest seam (−160c): the payment $944.4444… rounds
DOWN to $944.44 every month, so the rounded rows sum $1.60 short of the
true $340,000.00 total.

## Golden matrix

Start date for all schedule cases: **2026-12-01** (so payoff Dec 2056 for
30 yr, matching §1.5). Defaults: $425,000 price, $85,000 down, $340,000
loan, 6.625%, 30 yr, tax $5,100/yr, insurance $1,800/yr, extra $0.

### (a) Defaults — 30 yr

- Monthly P&I **$2,177.06** (217,706c), escrow **$575.00** (57,500c), total **$2,752.06**
- Payoff **360 mo, Dec 2056** (2056-12-01)
- Total P&I **$783,740.62**, total interest **$443,740.62**, total principal **$340,000.00**,
  total housing **$207,000.00**, total paid **$990,740.62**
- Month 1: pay $2,177.06, principal $299.97, interest $1,877.08, balance $339,700.03
- Month 12: balance $336,288.97 · Month 60: balance $318,731.16 · Month 120: balance $289,136.86
- Month 360: pay $2,177.06, principal $2,165.10, interest $11.95, balance $0.00
- Year 1: beginning $340,000.00, principal $3,711.03, interest $22,413.66,
  housing $6,900.00, paid $33,024.69, ending $336,288.97

### (b) 15-year term

- Monthly P&I **$2,985.18**, total monthly **$3,560.18**, payoff **180 mo, Dec 2041**
- Total P&I **$537,332.19**, total interest **$197,332.19**, total paid **$640,832.19**

### (c) 10% down ($42,500) with PMI $112/mo

- Loan $382,500.00; monthly P&I **$2,449.19**; total monthly with PMI **$3,136.19**
- Total P&I **$881,708.19**, total interest **$499,208.19**, total paid **$1,099,460.19**
- PMI charged in exactly **96 months** ($10,752.00 total); month 96 is the last
  PMI month, month 97 has $0 PMI (beginning balance first falls to ≤ 80% of price)

### (d) Extra $1,000/yr

- Payoff **324 mo (27 yr), Dec 2053**; total interest **$390,753.22**;
  saves **$52,987.40** vs base; total P&I **$704,753.22**, total paid **$917,053.22**
- Extra fires at month 12 of each year; **26** annual extras total **$26,000.00**
  (at month 324 the regular payment already pays the loan off, so no 27th extra)
- Month 324: pay $1,563.72, principal $1,555.13, interest $8.59, extra $0, balance $0

### (e) ARM — initial 5.875%, fixed 5 yr, adjust every 12 mo, +0.25 pp, cap 11.875%

- Initial payment **$2,011.23**; payoff 360 mo, Dec 2056
- Total P&I **$872,247.83**, total interest **$532,247.83**, total paid **$1,079,247.83**
- Payment flat $2,011.23 through month 60; first adjustment month 61: **$2,059.50**;
  month 72: $2,059.50; second adjustment month 73: **$2,106.94**
- Rate reaches the 11.875% cap at month 337; payment **$2,775.65** from month 337
  through month 360 (flat after the cap)

### (f) Edge cases

| Case | Monthly P&I | Total interest | Total P&I | Payoff |
|---|---|---|---|---|
| $0 down ($425,000 loan) | $2,721.32 | $554,675.77 | $979,675.77 | 360 mo |
| 0% rate | $944.44 | $0.00 | $340,000.00 | 360 mo |
| Tiny loan $1,000 | $6.40 | $1,305.12 | $2,305.12 | 360 mo |
| Huge loan $5,000,000 | $32,015.55 | $6,525,597.30 | $11,525,597.30 | 360 mo |

All four reach a $0.00 balance. At 0% the final payment is $944.44 (the float
payment $944.4444… rounds to $944.44 every month; the displayed total is the
exact $340,000.00).

Invalid inputs (price ≤ 0, down payment > price i.e. loan ≤ 0, loan ≤ 0,
term ≤ 0 or non-integer months, negative tax/insurance/PMI/extra, bad dates,
bad extra rules) **throw RangeError** with a clear message. A negative
annual rate is **clamped to 0**, matching the current app.

## Tool goldens

### Refinance — current $340,000 @ 6.625%, $2,177.06/mo, 360 mo left → new 5.5% / 30 yr / $5,000 costs

- New payment **$1,930.48**, monthly savings **$246.58**
- Total interest remaining **$443,741.60**, total interest new **$354,972.80**
- Interest saved **$88,768.80**, break-even **21 months**, total costs **$359,972.80**
- Note: total-interest-remaining uses payment × remaining months − balance
  ($443,741.60), which differs from the exact schedule interest ($443,740.62)
  by $0.98 — the final-payment remainder. Documented in the engine.

### Affordability — $107,000 gross, $537/mo debts, $85,000 down, 6.625%, 30 yr, tax $5,100, insurance $1,800

- Max housing payment **$2,496.67** (front-end 28% cap binds; back-end cap $2,673.00)
- Max loan **$300,115.12**, max purchase price **$385,115.12**
- Front-end DTI **0.28**, back-end DTI **0.3402**, estimated payment **$2,496.67**
- Assumption (documented in code): 28% front-end / 36% back-end DTI caps;
  tax/insurance are fixed annual amounts for the target home.

### Payoff target — default loan paid off in 20 years (240 mo)

- Extra **$382.98/mo**. The exact target payment is $2,560.0315; the rounded
  payments differ by $382.97, but the extra rounds **up** one cent so it is
  enough to hit month 240 (verified: applying $382.98/mo pays off in ≤ 240 mo).

### Equity — 3% appreciation on $425,000, default schedule year-end balances

| Year | Home value | Balance | Equity | Principal reduction | Appreciation |
|---|---|---|---|---|---|
| 1 (2027) | $437,750.00 | $335,968.51 | $101,781.49 | $4,031.49 | $12,750.00 |
| 5 (2031) | $492,691.48 | $318,313.77 | $174,377.71 | $21,686.23 | $67,691.48 |
| 10 (2036) | $571,164.46 | $288,556.08 | $282,608.38 | $51,443.92 | $146,164.46 |
| 30 (2056) | $1,031,586.55 | $0.00 | $1,031,586.55 | $340,000.00 | $606,586.55 |

(Year-end balances are the December balances of the Dec-2026-start schedule.)
Appreciation never changes the mortgage balance (tested at −5%, 0%, 2%, 10%).

## Phase 4 goldens — Extra Payment Planner

Default loan ($340,000, 6.625%, 30 yr, start 2026-12-01) unless noted.
Baseline for every comparison: 360 payments, payoff Dec 2056, total
interest $443,740.62.

### Monthly extra — $200/mo

- Payoff **284 months (Aug 2050)**, interest saved **$110,616.34**, 76
  payments eliminated, total extra contributed **$56,600.00**.

### Monthly extra — $500/mo (start 2026-12-08)

- Payoff **220 months (Apr 2045)**, interest saved **$196,414.47**,
  total extra contributed **$109,500.00**.

### Annual extra — $1,000 every December (start 2026-12-08)

- Payoff **324 months (Dec 2053)**, interest saved **$52,987.40**,
  total extra contributed **$26,000.00** (26 payments: the 27th
  December extra never fires because the regular payment finishes
  the loan in month 324 first).

### Biweekly — half the $2,177.06 payment every 14 days

- Start 2026-12-01: payoff **286 months (Oct 2050)**, interest saved
  **$108,292.98**, 74 payments eliminated, total extra **$54,426.50**
  (50 months with a third due date × $1,088.53). First-year extras land
  in months 1, 7, and 12.
- Start 2026-12-08: payoff **287 months (Nov 2050)**, interest saved
  **$106,228.72**, 73 payments eliminated — the 14-day cadence anchors
  on the start day, so the start day moves the result by a month.
- Biweekly for year 1 only: total extra **$3,265.59** (3 × $1,088.53),
  payoff 350 months. A late start day (Dec 20) gives no extra in month 1
  (only one due date that month) and still pays off in 286 months.

### Lump sum — $5,000 in month 7 (start 2026-12-08)

- Payoff **345 months (Sep 2055)**, interest saved **$28,546.19**,
  total extra contributed **$5,000.00**.

### Per-year — $100/mo yr 1, $500/mo + $1,000 lump (Jun) yr 2, $250/mo yr 3 (start 2026-12-01)

- Payoff **330 months (Jun 2054)**, total interest **$388,015.91**,
  total extra contributed **$11,200.00** ($1,200 + $7,000 + $3,000).
  Month 18 (year 2, June) carries $1,500: $500 monthly + $1,000 lump.
- Two-year variant ($100/mo yr 1, $500/mo + $1,000 lump Jun yr 2;
  start 2026-12-08): payoff **337 months (Jan 2055)**, interest saved
  **$42,822.35**, total extra **$8,200.00**.

## Phase 5 goldens — Home Equity Tracker

Default loan ($340,000, 6.625%, 30 yr, start 2026-12-01) with a current
estimated home value of $425,000. Balances are the active schedule's
year-end balances (months 1–12 end Nov 2027 for a Dec-2026 start — NOT
the December balances in the plan §1.5 equity table, which used month
13/61/121 balances; the two tables differ by one month of principal,
e.g. year 1 $336,288.97 here vs $335,968.51 there). The Equity tab
labels years by loan year with the calendar year the year ends in.

### 3% appreciation (default)

| Year | Home value | Balance | Equity | Principal reduction | Appreciation |
|---|---|---|---|---|---|
| 1 (2027) | $437,750.00 | $336,288.97 | $101,461.03 | $3,711.03 | $12,750.00 |
| 5 (2031) | $492,691.48 | $318,731.16 | $173,960.32 | $21,268.84 | $67,691.48 |
| 10 (2036) | $571,164.46 | $289,136.86 | $282,027.60 | $50,863.14 | $146,164.46 |
| 15 (2041) | $662,136.15 | $247,958.17 | $414,177.98 | $92,041.83 | $237,136.15 |
| 20 (2046) | $767,597.27 | $190,660.50 | $576,936.77 | $149,339.50 | $342,597.27 |
| 30 (2056) | $1,031,586.55 | $0.00 | $1,031,586.55 | $340,000.00 | $606,586.55 |

Split vs today (year 1): equity up $16,461.03 — $3,711.03 from paying
down the loan, $12,750.00 from home value growth. At 0%: year 1 value
$425,000.00, equity $88,711.03. At 5%: year 1 value $446,250.00.

### Per-year overrides — 3% base, Year 1 at 0%, Year 2 at 6%

| Year | Home value | Balance | Equity |
|---|---|---|---|
| 1 (2027) | $425,000.00 | $336,288.97 | $88,711.03 |
| 2 (2028) | $450,500.00 | $332,324.49 | $118,175.51 |
| 3 (2029) | $464,015.00 | $328,089.23 | $135,925.77 |
| 5 (2031) | $492,273.51 | $318,731.16 | $173,542.35 |

Year 1 at −5%: value $403,750.00. An override beyond the loan term
never fires (year 45 at 20% leaves year 30 at $1,031,586.55).
Appreciation — uniform or per-year, positive or negative — never
changes the balance column (tested at −5%, 0%, 2%, 10% and with
mixed per-year overrides).

## Phase 6 goldens — Scenario Comparison (`scenarioComparison`)

Default loan, compare year 5, home value $425,000, appreciation 3%.
Monthly total = P&I + escrow ($575) + first month's PMI ($0 at 20%
down, $112 at 10% down). Interest saved and years saved are measured
against the Base row. Balance/equity at year 5 use the Phase 5 equity
projection, so they agree with the Equity tab.

| Scenario | Monthly P&I | Total / mo | Total interest | Interest saved | Extra paid | Payoff | Years saved | Balance yr 5 | Equity yr 5 |
|---|---|---|---|---|---|---|---|---|---|
| Base | $2,177.06 | $2,752.06 | $443,740.62 | $0 | $0 | Dec 2056 | 0 | $318,731.16 | $173,960.32 |
| 15-year | $2,985.18 | $3,560.18 | $197,332.19 | $246,408.43 | $0 | Dec 2041 | 15 | $261,433.50 | $231,257.98 |
| Rate 5.625% | $1,957.23 | $2,532.23 | $364,603.44 | $79,137.18 | $0 | Dec 2056 | 0 | $314,882.77 | $177,808.71 |
| Down 10% | $2,449.19 | $3,136.19 | $499,208.19 | −$55,467.57 | $0 | Dec 2056 | 0 | $358,572.56 | $134,118.92 |
| Monthly $200 extra | $2,177.06 | $2,752.06 | $333,124.28 | $110,616.34 | $56,600 | Aug 2050 | 6.33 | $304,550.71 | $188,140.77 |
| Price −10% | $1,959.35 | $2,534.35 | $399,366.55 | $44,374.07 | $0 | Dec 2056 | 0 | $286,858.05 | $156,564.28 |

Also pinned: compare year 1 — Base $336,288.97 / $101,461.03,
15-year $326,291.57 / $111,458.43. Compare year 30 — past the 15-year
payoff the balance is $0 and the value keeps appreciating to
$1,031,586.55 (both rows). Per-year overrides (3% base, Year 1 at 0%,
Year 2 at 6%): year-5 value $492,273.51, equity $173,542.35. A scenario
with its own 0% appreciation: year-5 value stays $425,000.00. An empty
`extraRules` array on a scenario clears the base's $1,000/yr annual
extra (base keeps $2,600 extra, scenario $0).

## Phase 7 goldens — Refinance & Tools

### Refinance — engine goldens (exact $2,177.06 payment, tests/tools.test.js)

Current $340,000 @ 6.625%, $2,177.06/mo, 360 mo left → new 5.5% / 30 yr / $5,000 costs:
new payment $1,930.48, monthly savings $246.58, total interest remaining
$443,741.60, total interest new $354,972.80, interest saved $88,768.80,
break-even 21 months, total costs $359,972.80.

### Refinance — keep the remaining term vs restart (year-5 loan)

Current $318,731.16 @ 6.625%, $2,177.06/mo, 300 mo left → new 5.5%, $5,000 costs.
Total interest staying: $334,386.84 either way.

| Option | Monthly P&I | Total interest | Interest saved | Break-even |
|---|---|---|---|---|
| Restart, new 30-yr term | $1,809.72 | $332,768.04 | $1,618.80 | 14 mo |
| Keep the remaining 300 mo | $1,957.29 | $268,455.84 | $65,931.00 | 23 mo |

Restarting costs $64,312.20 more total interest than keeping the term, for
$147.57/mo less payment. This is the comparison the tab shows next to the
monthly savings — a lower payment is never presented without it.

### Refinance — UI goldens (whole-dollar $2,177 payment, tests/phase7-ui.test.jsx)

The Refinance tab's payment input stores whole dollars, like every other
money input in the app, so its defaults use $2,177/mo rather than the exact
$2,177.06: new payment $1,930.48, monthly savings $246.52, total interest
remaining $443,720.00, total interest new $354,972.80, interest saved
$88,747.20, break-even 21 months. The engine golden above is the exact-math
pin; the UI golden is the whole-dollar-input pin. Both are tested.

### Affordability — budget cap

$107,000 gross, $537/mo debts, $85,000 down, 6.625%, 30 yr, tax $5,100,
insurance $1,800, no PMI/HOA. Without a budget the front-end cap binds:
max loan $300,115.12, max price $385,115.12, front-end DTI 0.28, back-end
0.3402. With a $2,000/mo personal budget the budget binds instead: max loan
$222,548.12, max price $307,548.12, estimated payment $2,000.00, front-end
DTI 0.2243, back-end DTI 0.2845.

### PMI removal — 10% down, $425,000 price, $112/mo PMI, Dec 2026 start

PMI drops in loan month 97 (Dec 2034), after 96 months / $10,752 of PMI.
At 20% down no PMI is charged, so there is nothing to remove.

### Payoff target — default loan paid off in 20 years (240 mo)

Extra $382.98/mo (already pinned in Tool goldens); applying it pays off
Dec 2046, saves $169,334.54 of interest, contributes $91,912.34 extra.

### Biweekly — default loan, Dec 8, 2026 start

Half-payment $1,088.53 every 14 days; payoff Nov 2050, $106,228.72 saved,
$54,426.50 extra contributed. (A Dec 1 start pays off Oct 2050 — the start
day matters, see Phase 4 goldens.)

### Recast — $10,000 lump on the default loan

New balance $330,000, new payment $2,113.03 (was $2,177.06), $64.03/mo
saved, $13,050.80 total interest saved. Same rate, same 360-month
remaining term — the term does not restart.

### Closing costs — default line items

Origination $2,500 + Appraisal $600 + Title $1,200 + Recording $200 +
Prepaid taxes & insurance $1,500 = $6,000 closing costs; cash to close
$91,000 ($85,000 down + $6,000 closing − $0 credits).

### Property-tax increase — $5,100 → $5,610/yr

Escrow $575.00 → $617.50/mo; total $2,752.06 → $2,794.56/mo; +$42.50/mo,
+$510.00/yr. P&I never moves — only escrow does.

### Rate & down-payment comparison — default loan

| Option | Monthly P&I | Total interest | Interest saved |
|---|---|---|---|
| Current (6.625%, 20% down) | $2,177.06 | $443,740.62 | $0 |
| Rate 5.625% | $1,957.23 | $364,603.44 | $79,137.18 |
| Down 10% ($382,500 loan, PMI $112) | $2,449.19 | $499,208.19 | −$55,467.57 |

### ARM simulator — default loan, 5.875% initial, 5 yr fixed, 12-mo interval, +0.25 pp, 11.875% cap

Initial P&I $2,011.23; after the first adjustment (month 61, rate 6.125%)
$2,059.50; highest payment $2,775.65; total interest $532,247.83 vs
$443,740.62 fixed at 6.625%. Payoff Dec 2056 either way.

### Interest summary — default loan

Total interest $443,740.62; total principal & interest $783,740.62;
interest is 130.5% of the $340,000 loan; average $14,791.35/yr.

## Phase 8 goldens — Actual Payment Tracking + Reports & Exports

Default loan ($340,000 at 6.625%, 30 yr, tax $5,100, insurance $1,800),
start Dec 8, 2026, first payment Jan 1, 2027, as of Jun 15, 2027
(6 scheduled payments due). Payment 1: P&I $2,177.06, principal
$299.97, interest $1,877.08, escrow $575.00, balance after $339,700.03.

### Reconciliation — the identity Phase 8 is built on

Paying exactly the scheduled splits on the scheduled due dates
reproduces the projected balance exactly: after 6 payments, actual
$338,175.13 = projected $338,175.13, difference $0, 6 Paid, 354
Upcoming. Scheduled principal paid $1,824.87, interest paid
$11,237.47. (The paid call carries a 1-cent tolerance: the
schedule's rounded rows have the GOLDEN.md rounding seam — a row's
principal + interest can read 1c below its payment — so "paid exactly
the scheduled splits" can total $2,752.05 against a $2,752.06
scheduled total. One cent is the seam, not a short payment.)

### Missed / partial / late / early

- Missed payment 6 (first five paid): actual $338,483.48, projected
  $338,175.13, difference +$308.35 — exactly month 6's principal.
  Counts: 5 Paid, 1 Missed, 1 Overdue, 354 Upcoming.
- Partial (payment 1 principal halved to $150.00): status Partial,
  actual balance $339,850.00.
- Full payment dated Jan 15, 2027 (due Jan 1): status Paid late.
  Dated Dec 20, 2026: status Paid early.
- Split payment (two records summing to payment 1): status Paid,
  record count 2.
- Late fees never count toward the scheduled total: payment 1 short
  $25.00 of principal with a $25.00 late fee on top is still Partial;
  late fees recorded $25.00.

### Extra principal and verified balances

- Unscheduled $5,000 extra on Mar 10, 2027 (payment 1 also paid):
  actual balance $334,700.03; unscheduled extra $5,000.00.
- Payment 1 + $1,000 extra, payments 2–6 missed: difference
  +$524.90 (five missed months' principal $1,524.90 minus the
  $1,000.00 extra). All six due payments made with $1,000 extra on
  the first: difference exactly −$1,000.00.
- Verified (statement) balance: latest verified $339,400.00 on
  Feb 1, 2027 vs computed $339,398.40 on that date — difference
  +$1.60. The headline balance still comes from the records, never
  from the statement.

### Exports

- Payment history CSV: header `Payment #,Due date,Status,Actual
  date,Actual paid,Principal,Interest,Escrow,Extra,Late fees,Balance
  after`; payment 1 row `1,2027-01-01,Paid,2027-01-01,2752.05,299.97,
  1877.08,575.00,,,339700.03`.
- Yearly CSV: header `Year,Calendar year,Beginning balance,Principal,
  Interest,Extra,Housing,Total paid,Ending balance`; year 1
  `1,2026,340000.00,3711.03,22413.66,0.00,6900.00,33024.69,336288.97`.
- Excel workbook (SheetJS, lazy-loaded): sheets Overview, Schedule,
  Yearly, Payment history, Scenarios (when scenarios exist).
