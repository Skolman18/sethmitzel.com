/**
 * mortgage-engine.js — framework-free pure calculation engine for the
 * mortgage planning platform (sethmitzel.com).
 *
 * ZERO dependencies. No React, no DOM, no I/O. All functions take plain
 * inputs and return plain data; the UI never computes balances itself.
 *
 * =====================================================================
 * CONVENTIONS (the whole file follows these; changing one changes the
 * golden values in GOLDEN.md)
 * =====================================================================
 * - INTERFACE is integer cents: every money value that goes in or out
 *   is integer cents; rates are percent numbers (e.g. 6.625 means
 *   6.625%/yr); dates are ISO strings ('YYYY-MM-DD').
 * - THE LOOP RUNS IN FLOAT DOLLARS, exactly like the decompiled vl()
 *   in the plan §1.4 (the live app's own math). Money is converted to
 *   integer cents ONLY at the output boundary, with round-half-away-
 *   from-zero. This is what reproduces the live app's displayed totals
 *   exactly (plan §1.5: total interest $443,740.62 on the default loan).
 *   An earlier draft rounded each month's interest to the cent inside
 *   the loop; that drifted the 30-year total interest to $443,739 —
 *   $2 off the live app — so per-month cent rounding was rejected.
 * - Monthly interest (float) = balance * annualRatePct / 1200, computed
 *   on the actual balance each month. principal = payment - interest.
 * - The regular payment is the standard amortizing payment Sl() in
 *   float dollars; monthlyPayment() returns it rounded to whole cents.
 *   The exact payment on the default loan is $2,177.0573, so it rounds
 *   UP to $2,177.06 in every monthly row. That creates a documented
 *   rounding seam (see below), not an error.
 * - Final payment: the scheduled payment is capped at balance + interest
 *   so the borrower never overpays; the loop stops when the balance
 *   falls to $0.005 (the current app's threshold), so the loan always
 *   reaches $0 at or before the end of term. Extra payments can shorten
 *   the loan.
 * - PMI is charged in a month when that month's BEGINNING balance exceeds
 *   80% of the ORIGINAL home price (float comparison, as in vl()). It is
 *   a flat user-entered monthly amount and is NEVER added to the balance.
 * - Escrow = (taxAnnual + insuranceAnnual) / 12 per month. It is never
 *   in the balance and never changes amortization.
 * - Extra principal is applied AFTER the regular principal in its month,
 *   capped at the remaining balance, and each rule fires at most once
 *   per month, so an extra is never counted twice.
 * - Biweekly (Phase 4): the borrower pays half the regular monthly P&I
 *   every 14 days, starting on the loan start date. The regular monthly
 *   payment covers two half-payments; in a calendar month where THREE
 *   biweekly due dates fall, the third half-payment is extra principal
 *   (half the CURRENT payment that month, so it tracks ARM re-amortization).
 *   A 365-day year holds 26 or 27 due dates depending on alignment, so
 *   the count is computed explicitly from the 14-day cadence — never
 *   approximated as one extra monthly payment per year. Months with fewer
 *   than two due dates (possible only in the first month, when the start
 *   day is late) contribute no extra, never a negative one.
 * - Per-year (Phase 4): a rule covers one loan year (year 1 = months
 *   1-12). It pays a monthly extra in every month of that year and,
 *   optionally, one lump sum in a chosen month of that year (default
 *   month 12).
 * - Per-year appreciation (Phase 5): equityProjection accepts an optional
 *   appreciationByYear map { loanYear (1-based) -> percent } that overrides
 *   the uniform appreciationPct for those years; other years use the
 *   uniform rate. The value compounds once per year from the base home
 *   value. Appreciation NEVER changes the mortgage balance — it only
 *   moves the value (and therefore equity) side.
 * - ARM: after the fixed period, at the first month of each adjustment
 *   interval the rate moves by changePp, clamped to [0, lifetimeCapPct],
 *   and the payment is re-amortized over the remaining term. The
 *   monthlyPaymentCents reported by buildSchedule is the INITIAL payment
 *   (same as the current app).
 * - Payment dates are the 1st of each month starting from the start
 *   month. startDate defaults to today. The payoff date follows the
 *   current app's convention: start month + payoffMonths months, day 1
 *   (i.e. the month after the final payment for a full-term loan).
 * - THE ROUNDING SEAM: because each monthly row is rounded to cents
 *   independently, the sum of the rounded rows can differ from the
 *   displayed (float) totals by up to ~$1 on a 30-year loan — e.g. on
 *   the default loan the 360 rounded payments sum to $783,741.60 while
 *   the true total is $783,740.62, because $2,177.0573 rounds up to
 *   $2,177.06 every month (98 cents over 360 months). Likewise a single
 *   row's payment can differ from principal + interest by 1 cent. The
 *   displayed totals are the exact §1.5 goldens; the rows are the exact
 *   float loop rounded per row. Tests assert the seam stays within
 *   these bounds instead of pretending it is zero.
 * - Yearly rows are aggregated from the UNROUNDED float monthly rows
 *   and then converted to cents, so the yearly table's column totals
 *   match the displayed totals (within 1-2 cents). The public
 *   yearlySummary() aggregates whatever rows it is given; given the
 *   rounded monthly rows it agrees with the schedule's yearly rows to
 *   within the same seam.
 * - Validation: invalid inputs throw RangeError with a clear message
 *   (principal <= 0, term <= 0 or non-integer months, home price <= 0,
 *   negative tax / insurance / PMI / extra amounts, bad extra rules,
 *   bad dates). A negative annual rate is clamped to 0, matching the
 *   current app. Affordability uses standard 28% front-end / 36%
 *   back-end DTI caps.
 * =====================================================================
 */

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** Round a finite number to integer cents, half away from zero. */
export function roundHalfAwayFromZero(value) {
  if (!Number.isFinite(value)) throw new RangeError(`roundHalfAwayFromZero: not finite: ${value}`);
  return Math.sign(value) * Math.round(Math.abs(value));
}

/** Convert float dollars to integer cents (the output boundary). */
function dollarsToCents(dollars) {
  return roundHalfAwayFromZero(dollars * 100);
}

/** Coerce a money input to integer cents (rounds half away from zero). */
function toCents(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number, got ${value}`);
  }
  return roundHalfAwayFromZero(value);
}

function toNonNegativeCents(value, name) {
  const cents = toCents(value, name);
  if (cents < 0) throw new RangeError(`${name} must be >= 0, got ${value}`);
  return cents;
}

/** Parse an ISO date ('YYYY-MM-DD') or null; returns { year, month0, day }. */
function parseISODate(value, name) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`${name} must be an ISO date 'YYYY-MM-DD', got ${value}`);
  }
  const year = Number(value.slice(0, 4));
  const month0 = Number(value.slice(5, 7)) - 1;
  const day = Number(value.slice(8, 10));
  if (month0 < 0 || month0 > 11 || day < 1 || day > 31) {
    throw new RangeError(`${name} is not a valid date: ${value}`);
  }
  return { year, month0, day };
}

function todayParts() {
  const now = new Date();
  return { year: now.getFullYear(), month0: now.getMonth(), day: now.getDate() };
}

/** Add n months to a (year, month0) pair. */
function addMonths(year, month0, n) {
  const total = year * 12 + month0 + n;
  return { year: Math.floor(total / 12), month0: ((total % 12) + 12) % 12 };
}

function isoFirstOfMonth(year, month0) {
  return `${String(year).padStart(4, '0')}-${String(month0 + 1).padStart(2, '0')}-01`;
}

function monthLabel(year, month0) {
  return `${MONTH_NAMES[month0]} ${year}`;
}

function clampRate(ratePct) {
  if (typeof ratePct !== 'number' || !Number.isFinite(ratePct)) {
    throw new RangeError(`annualRatePct must be a finite number, got ${ratePct}`);
  }
  return Math.max(0, ratePct);
}

function validateArm(arm) {
  if (arm === null || arm === undefined) return null;
  if (typeof arm !== 'object') throw new RangeError('arm must be an object or null');
  const { initialRatePct, fixedYears, adjustEveryMonths, changePp, lifetimeCapPct } = arm;
  const fixed = Number(fixedYears);
  if (!Number.isFinite(fixed) || fixed < 0) {
    throw new RangeError(`arm.fixedYears must be a finite number >= 0, got ${fixedYears}`);
  }
  const interval = Number(adjustEveryMonths);
  if (!Number.isInteger(interval) || interval < 1) {
    throw new RangeError(`arm.adjustEveryMonths must be a positive integer, got ${adjustEveryMonths}`);
  }
  const cap = Number(lifetimeCapPct);
  if (!Number.isFinite(cap) || cap < 0) {
    throw new RangeError(`arm.lifetimeCapPct must be a finite number >= 0, got ${lifetimeCapPct}`);
  }
  const change = Number(changePp);
  if (!Number.isFinite(change)) {
    throw new RangeError(`arm.changePp must be a finite number, got ${changePp}`);
  }
  return {
    initialRatePct: clampRate(initialRatePct),
    fixedYears: fixed,
    adjustEveryMonths: interval,
    changePp: change,
    lifetimeCapPct: cap,
  };
}

/**
 * Normalize + validate a buildSchedule/applyExtraPayments input.
 * extraAnnualCents is accepted here but applyExtraPayments ignores it
 * (its extraRules replace it — see that function).
 */
function normalizeScheduleInput(input) {
  if (input === null || typeof input !== 'object') {
    throw new RangeError('input must be an object');
  }
  const principalCents = toCents(input.principalCents, 'principalCents');
  if (principalCents <= 0) {
    throw new RangeError(`principalCents must be > 0, got ${input.principalCents}`);
  }
  const termYears = Number(input.termYears);
  if (!Number.isFinite(termYears) || termYears <= 0) {
    throw new RangeError(`termYears must be > 0, got ${input.termYears}`);
  }
  const months = termYears * 12;
  if (!Number.isInteger(months)) {
    throw new RangeError(`termYears must give a whole number of months, got ${input.termYears}`);
  }
  const homePriceCents = toCents(
    input.homePriceCents === undefined ? input.principalCents : input.homePriceCents,
    'homePriceCents',
  );
  if (homePriceCents <= 0) {
    throw new RangeError(`homePriceCents must be > 0, got ${input.homePriceCents}`);
  }
  const start = parseISODate(input.startDate ?? null, 'startDate') ?? todayParts();
  return {
    principalCents,
    annualRatePct: clampRate(input.annualRatePct),
    termYears,
    months,
    taxAnnualCents: toNonNegativeCents(input.taxAnnualCents ?? 0, 'taxAnnualCents'),
    insuranceAnnualCents: toNonNegativeCents(input.insuranceAnnualCents ?? 0, 'insuranceAnnualCents'),
    pmiMonthlyCents: toNonNegativeCents(input.pmiMonthlyCents ?? 0, 'pmiMonthlyCents'),
    homePriceCents,
    extraAnnualCents: toNonNegativeCents(input.extraAnnualCents ?? 0, 'extraAnnualCents'),
    arm: validateArm(input.arm ?? null),
    startYear: start.year,
    startMonth0: start.month0,
    startDay: start.day,
  };
}

/** Validate one extra-payment rule; returns a normalized copy. */
function normalizeExtraRule(rule, index) {
  const where = `extraRules[${index}]`;
  if (rule === null || typeof rule !== 'object') {
    throw new RangeError(`${where} must be an object`);
  }
  if (!['annual', 'monthly', 'lump', 'biweekly', 'per-year'].includes(rule.kind)) {
    throw new RangeError(
      `${where}.kind must be 'annual', 'monthly', 'lump', 'biweekly' or 'per-year', got ${rule.kind}`,
    );
  }
  // Biweekly rules derive their amount from the schedule's regular payment
  // (half of it), so amountCents is optional and ignored when given.
  const amountCents = toCents(rule.amountCents ?? 0, `${where}.amountCents`);
  if (amountCents < 0) {
    throw new RangeError(`${where}.amountCents must be >= 0, got ${rule.amountCents}`);
  }
  const startMonth = rule.startMonth === undefined || rule.startMonth === null ? null : Number(rule.startMonth);
  const endMonth = rule.endMonth === undefined || rule.endMonth === null ? null : Number(rule.endMonth);
  if (startMonth !== null && (!Number.isInteger(startMonth) || startMonth < 1)) {
    throw new RangeError(`${where}.startMonth must be a positive integer, got ${rule.startMonth}`);
  }
  if (endMonth !== null && (!Number.isInteger(endMonth) || endMonth < 1)) {
    throw new RangeError(`${where}.endMonth must be a positive integer, got ${rule.endMonth}`);
  }
  if (startMonth !== null && endMonth !== null && endMonth < startMonth) {
    throw new RangeError(`${where}.endMonth (${rule.endMonth}) is before startMonth (${rule.startMonth})`);
  }
  const out = { kind: rule.kind, amountCents, startMonth, endMonth };
  if (rule.kind === 'annual') {
    const month = rule.month === undefined ? 12 : Number(rule.month);
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new RangeError(`${where}.month must be an integer 1-12 for annual rules, got ${rule.month}`);
    }
    out.month = month;
  }
  if (rule.kind === 'lump') {
    const month = rule.month === undefined ? startMonth : Number(rule.month);
    if (month === null || !Number.isInteger(month) || month < 1) {
      throw new RangeError(`${where}.month must be a positive integer for lump rules, got ${rule.month}`);
    }
    out.month = month;
  }
  if (rule.kind === 'per-year') {
    const year = Number(rule.year);
    if (!Number.isInteger(year) || year < 1) {
      throw new RangeError(`${where}.year must be a positive integer for per-year rules, got ${rule.year}`);
    }
    out.year = year;
    const lumpCents = toCents(rule.lumpCents ?? 0, `${where}.lumpCents`);
    if (lumpCents < 0) {
      throw new RangeError(`${where}.lumpCents must be >= 0, got ${rule.lumpCents}`);
    }
    out.lumpCents = lumpCents;
    const lumpMonth = rule.lumpMonth === undefined ? 12 : Number(rule.lumpMonth);
    if (!Number.isInteger(lumpMonth) || lumpMonth < 1 || lumpMonth > 12) {
      throw new RangeError(
        `${where}.lumpMonth must be an integer 1-12 for per-year rules, got ${rule.lumpMonth}`,
      );
    }
    out.lumpMonth = lumpMonth;
  }
  return out;
}

/**
 * Biweekly due-date counts per payment month: how many 14-day due dates
 * fall in each calendar month of the loan, starting on the loan start
 * date. counts[m - 1] is the count for payment month m (1-based). A year
 * holds 26 or 27 due dates depending on alignment — the count is explicit,
 * never approximated.
 */
function biweeklyCountsInMonths(startYear, startMonth0, startDay, months) {
  const counts = new Array(months).fill(0);
  const first = Date.UTC(startYear, startMonth0, startDay);
  const FORTNIGHT_MS = 14 * 24 * 60 * 60 * 1000;
  for (let k = 0; ; k += 1) {
    const d = new Date(first + k * FORTNIGHT_MS);
    const idx = (d.getUTCFullYear() - startYear) * 12 + (d.getUTCMonth() - startMonth0);
    if (idx >= months) break;
    if (idx >= 0) counts[idx] += 1;
  }
  return counts;
}

/**
 * Extra principal (float dollars) a normalized rule contributes in
 * absolute month m (1-based). ctx: { halfPaymentDollars, biweeklyCount }.
 * Returns 0 when the rule does not fire in this month. Biweekly: the
 * regular monthly payment covers two half-payments; each due date beyond
 * two in the month is an extra half-payment.
 */
function extraForRuleInMonth(rule, m, ctx) {
  if (rule.startMonth !== null && m < rule.startMonth) return 0;
  if (rule.endMonth !== null && m > rule.endMonth) return 0;
  if (rule.kind === 'monthly') return rule.amountCents / 100;
  if (rule.kind === 'annual') {
    return ((m - 1) % 12) + 1 === rule.month ? rule.amountCents / 100 : 0;
  }
  if (rule.kind === 'lump') return m === rule.month ? rule.amountCents / 100 : 0;
  if (rule.kind === 'biweekly') {
    return Math.max(0, ctx.biweeklyCount - 2) * ctx.halfPaymentDollars;
  }
  // per-year: monthly extra in every month of that loan year, plus the
  // year's lump sum in its chosen month.
  if (Math.ceil(m / 12) !== rule.year) return 0;
  let due = rule.amountCents / 100;
  if (rule.lumpCents > 0 && ((m - 1) % 12) + 1 === rule.lumpMonth) {
    due += rule.lumpCents / 100;
  }
  return due;
}

/** Standard amortizing payment Sl() in float dollars (plan §1.4). */
function slPayment(principalDollars, ratePct, n) {
  const r = Math.max(0, ratePct) / 1200;
  if (r === 0) return principalDollars / n;
  return (principalDollars * r) / (1 - Math.pow(1 + r, -n));
}

/**
 * Standard amortizing monthly P&I payment, in integer cents.
 * Zero rate -> round(principal / n). Rounding is half away from zero.
 */
export function monthlyPayment(principalCents, annualRatePct, nPayments) {
  const principal = toCents(principalCents, 'principalCents');
  if (principal <= 0) {
    throw new RangeError(`principalCents must be > 0, got ${principalCents}`);
  }
  const n = Number(nPayments);
  if (!Number.isInteger(n) || n < 1) {
    throw new RangeError(`nPayments must be a positive integer, got ${nPayments}`);
  }
  const rate = clampRate(annualRatePct);
  return dollarsToCents(slPayment(principal / 100, rate, n));
}

/**
 * Payoff date for a loan starting startDateISO that runs payoffMonths
 * months: start month + payoffMonths months, day 1 — the current app's
 * convention (today + N months, day 1). Returns { iso, label } where
 * label is 'Mon YYYY'.
 */
export function payoffDate(startDateISO, payoffMonths) {
  const n = Number(payoffMonths);
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError(`payoffMonths must be a non-negative integer, got ${payoffMonths}`);
  }
  const start = parseISODate(startDateISO ?? null, 'startDateISO') ?? todayParts();
  const { year, month0 } = addMonths(start.year, start.month0, n);
  return { iso: isoFirstOfMonth(year, month0), label: monthLabel(year, month0) };
}

/** Convert one float-dollar monthly row to integer cents (output boundary). */
function monthlyRowToCents(row) {
  return {
    n: row.n,
    dateISO: row.dateISO,
    paymentCents: dollarsToCents(row.payment),
    principalCents: dollarsToCents(row.principal),
    interestCents: dollarsToCents(row.interest),
    extraCents: dollarsToCents(row.extra),
    pmiCents: dollarsToCents(row.pmi),
    escrowCents: dollarsToCents(row.escrow),
    balanceCents: dollarsToCents(row.balance),
  };
}

/**
 * Aggregate FLOAT monthly rows into yearly rows (12-month groups from the
 * first payment month), converting to cents at the output boundary.
 * `year` is the calendar year of the group's first month. paidCents is
 * derived from the row's own rounded fields so each yearly row reconciles
 * internally.
 */
function yearlySummaryFromFloat(floatRows) {
  const yearly = [];
  for (let i = 0; i < floatRows.length; i += 12) {
    const group = floatRows.slice(i, i + 12);
    const first = group[0];
    const last = group[group.length - 1];
    const principalCents = dollarsToCents(group.reduce((s, r) => s + r.principal, 0));
    const interestCents = dollarsToCents(group.reduce((s, r) => s + r.interest, 0));
    const extraCents = dollarsToCents(group.reduce((s, r) => s + r.extra, 0));
    const housingCents = dollarsToCents(group.reduce((s, r) => s + r.pmi + r.escrow, 0));
    yearly.push({
      yearIndex: yearly.length + 1,
      year: Number(first.dateISO.slice(0, 4)),
      beginningCents: dollarsToCents(first.balance + first.principal + first.extra),
      principalCents,
      interestCents,
      extraCents,
      housingCents,
      paidCents: principalCents + interestCents + extraCents + housingCents,
      endingCents: dollarsToCents(last.balance),
    });
  }
  return yearly;
}

/**
 * Core schedule builder shared by buildSchedule and applyExtraPayments.
 * `norm` is a normalized input; `extraRules` are normalized rules.
 * The loop is the float-dollar vl() from plan §1.4; cents appear only
 * at the output boundary. Each rule fires at most once per month and is
 * capped at the remaining balance, so extra principal is never counted
 * twice.
 */
function buildWithRules(norm, extraRules) {
  const { months } = norm;
  const principalD = norm.principalCents / 100;
  const homePriceD = norm.homePriceCents / 100;
  const taxD = norm.taxAnnualCents / 100;
  const insuranceD = norm.insuranceAnnualCents / 100;
  const pmiD = norm.pmiMonthlyCents / 100;
  const initialRate = norm.arm ? norm.arm.initialRatePct : norm.annualRatePct;
  let rate = initialRate;
  let payment = slPayment(principalD, initialRate, months);
  const escrowD = (taxD + insuranceD) / 12;
  const fixedMonths = norm.arm ? norm.arm.fixedYears * 12 : 0;
  // Biweekly due-date counts, computed once from the 14-day cadence
  // anchored at the loan start date (only when a biweekly rule exists).
  const biweeklyCounts = extraRules.some((r) => r.kind === 'biweekly')
    ? biweeklyCountsInMonths(norm.startYear, norm.startMonth0, norm.startDay, months)
    : null;

  let balance = principalD;
  const floatRows = [];

  for (let m = 1; m <= months && balance > 0.005; m += 1) {
    const beginningBalance = balance;

    // ARM adjustment: first month after the fixed period, then every interval.
    if (
      norm.arm
      && m > fixedMonths
      && (m - fixedMonths - 1) % norm.arm.adjustEveryMonths === 0
    ) {
      rate = Math.min(Math.max(rate + norm.arm.changePp, 0), norm.arm.lifetimeCapPct);
      payment = slPayment(balance, rate, months - m + 1);
    }

    const interest = balance * (rate / 1200);
    // Final payment is capped at balance + interest so the borrower never
    // overpays and the balance never goes negative.
    const scheduled = Math.min(balance + interest, payment);
    const principalPart = Math.max(0, scheduled - interest);
    balance -= principalPart;

    let extra = 0;
    for (const rule of extraRules) {
      if (balance <= 0) break;
      const due = extraForRuleInMonth(rule, m, {
        halfPaymentDollars: payment / 2,
        biweeklyCount: biweeklyCounts ? biweeklyCounts[m - 1] : 0,
      });
      if (due > 0) {
        const applied = Math.min(balance, due);
        balance -= applied;
        extra += applied;
      }
    }

    const pmi = beginningBalance > homePriceD * 0.8 ? pmiD : 0;
    const { year, month0 } = addMonths(norm.startYear, norm.startMonth0, m - 1);
    floatRows.push({
      n: m,
      dateISO: isoFirstOfMonth(year, month0),
      payment: scheduled,
      principal: principalPart,
      interest,
      extra,
      pmi,
      escrow: escrowD,
      balance,
    });
  }

  const payoffMonths = floatRows.length;
  const payoff = payoffDate(
    isoFirstOfMonth(norm.startYear, norm.startMonth0),
    payoffMonths,
  );
  const totalPI = floatRows.reduce((s, r) => s + r.payment, 0);
  const totalExtra = floatRows.reduce((s, r) => s + r.extra, 0);
  const totalPrincipal = floatRows.reduce((s, r) => s + r.principal + r.extra, 0);
  const totalInterest = floatRows.reduce((s, r) => s + r.interest, 0);
  const totalHousing = floatRows.reduce((s, r) => s + r.pmi + r.escrow, 0);

  return {
    monthlyPaymentCents: monthlyPayment(norm.principalCents, initialRate, months),
    escrowMonthlyCents: dollarsToCents(escrowD),
    payoffMonths,
    payoffDateISO: payoff.iso,
    payoffDateLabel: payoff.label,
    totalPrincipalCents: dollarsToCents(totalPrincipal),
    totalInterestCents: dollarsToCents(totalInterest),
    totalPaidCents: dollarsToCents(totalPI + totalExtra + totalHousing),
    totalHousingCents: dollarsToCents(totalHousing),
    monthly: floatRows.map(monthlyRowToCents),
    yearly: yearlySummaryFromFloat(floatRows),
  };
}

/**
 * Full amortization schedule for one mortgage.
 * input: { principalCents, annualRatePct, termYears,
 *   taxAnnualCents=0, insuranceAnnualCents=0, pmiMonthlyCents=0,
 *   homePriceCents (= principalCents if omitted), extraAnnualCents=0,
 *   arm=null | { initialRatePct, fixedYears, adjustEveryMonths, changePp,
 *   lifetimeCapPct }, startDate=null (ISO; default today) }.
 * The single annual extra is applied at month 12 of each year, after the
 * regular principal, capped at the remaining balance — exactly the current
 * app's behavior.
 */
export function buildSchedule(input) {
  const norm = normalizeScheduleInput(input);
  const rules = norm.extraAnnualCents > 0
    ? [{ kind: 'annual', amountCents: norm.extraAnnualCents, month: 12, startMonth: null, endMonth: null }]
    : [];
  return buildWithRules(norm, rules);
}

/**
 * Schedule with arbitrary extra-payment rules. extraRules:
 *   [{ kind: 'annual' | 'monthly' | 'lump' | 'biweekly' | 'per-year',
 *      amountCents,
 *      month? (annual: month-of-year 1-12, default 12; lump: absolute
 *      month, required unless startMonth is given),
 *      startMonth?, endMonth?,
 *      // biweekly: amountCents is ignored — the extra is half the
 *      // regular payment in months with a third biweekly due date.
 *      // per-year: year (required, 1-based loan year), amountCents is
 *      // the monthly extra for that year, lumpCents? (default 0) is a
 *      // one-time lump in lumpMonth? (1-12, default 12) of that year. }]
 * NOTE: extraRules REPLACE any extraAnnualCents in baseInput — they are
 * not added to it — so an extra is never counted twice.
 */
export function applyExtraPayments(baseInput, extraRules) {
  const norm = normalizeScheduleInput(baseInput);
  if (!Array.isArray(extraRules)) {
    throw new RangeError('extraRules must be an array');
  }
  const rules = extraRules.map((r, i) => normalizeExtraRule(r, i));
  return buildWithRules(norm, rules);
}

/**
 * Baseline-vs-plan comparison for the Extra Payment Planner. baseInput
 * is the loan WITHOUT extras (any extraAnnualCents on it is ignored for
 * the baseline); extraRules are the plan. Returns { baseline, plan,
 * interestSavedCents, monthsSaved, paymentsEliminated, totalExtraCents,
 * payoffDateISO, payoffDateLabel } — everything the results panel needs,
 * all from the one engine so the planner reconciles with the schedule
 * and Overview tabs.
 */
export function extraPlanSummary(baseInput, extraRules) {
  const baseline = buildSchedule({ ...baseInput, extraAnnualCents: 0 });
  const plan = applyExtraPayments(baseInput, extraRules);
  const totalExtraCents = plan.monthly.reduce((s, r) => s + r.extraCents, 0);
  const monthsSaved = Math.max(0, baseline.payoffMonths - plan.payoffMonths);
  return {
    baseline,
    plan,
    interestSavedCents: Math.max(0, baseline.totalInterestCents - plan.totalInterestCents),
    monthsSaved,
    paymentsEliminated: monthsSaved,
    totalExtraCents,
    payoffDateISO: plan.payoffDateISO,
    payoffDateLabel: plan.payoffDateLabel,
  };
}

/**
 * Aggregate monthly rows (integer cents) into yearly rows (12-month
 * groups from the first payment month). `year` is the calendar year of
 * the group's first month.
 * Returns [{ yearIndex, year, beginningCents, principalCents,
 * interestCents, extraCents, housingCents, paidCents, endingCents }].
 * Note: buildSchedule's own yearly rows are aggregated from the
 * unrounded float rows so their column totals match the displayed
 * totals; aggregating the rounded monthly rows with this function agrees
 * to within the rounding seam (see the header comment).
 */
export function yearlySummary(monthlyRows) {
  if (!Array.isArray(monthlyRows)) {
    throw new RangeError('monthlyRows must be an array');
  }
  const yearly = [];
  for (let i = 0; i < monthlyRows.length; i += 12) {
    const group = monthlyRows.slice(i, i + 12);
    const first = group[0];
    const last = group[group.length - 1];
    // paidCents is derived from the row's own fields so each yearly row
    // reconciles internally (the sum of the rounded monthly payments can
    // differ from it by the per-row rounding seam, up to 1c per month).
    const principalCents = group.reduce((s, r) => s + r.principalCents, 0);
    const interestCents = group.reduce((s, r) => s + r.interestCents, 0);
    const extraCents = group.reduce((s, r) => s + r.extraCents, 0);
    const housingCents = group.reduce((s, r) => s + r.pmiCents + r.escrowCents, 0);
    yearly.push({
      yearIndex: yearly.length + 1,
      year: Number(first.dateISO.slice(0, 4)),
      beginningCents: first.balanceCents + first.principalCents + first.extraCents,
      principalCents,
      interestCents,
      extraCents,
      housingCents,
      paidCents: principalCents + interestCents + extraCents + housingCents,
      endingCents: last.balanceCents,
    });
  }
  return yearly;
}

/**
 * Equity projection. yearlyBalances: [{ year, balanceCents }] — end-of-year
 * balances, years 1..N in order (the `year` is carried through as a label).
 * homeValueCents is the value at purchase; appreciationPct compounds once
 * per year and NEVER changes the mortgage balance.
 * appreciationByYear (optional): { loanYear (1-based) -> percent } — a
 * per-year rate overrides appreciationPct for that year only; every other
 * year uses appreciationPct. The value compounds from the base home value
 * through each year's own rate.
 * originalPrincipalCents (optional): when given, principalReductionCents is
 * measured from origination; otherwise it is measured from the first
 * balance supplied (and is 0 for that first row).
 * Returns per-year [{ year, homeValueCents, balanceCents, equityCents,
 * principalReductionCents, appreciationCents }].
 */
export function equityProjection({ yearlyBalances, homeValueCents, appreciationPct, appreciationByYear = null, originalPrincipalCents = null }) {
  if (!Array.isArray(yearlyBalances) || yearlyBalances.length === 0) {
    throw new RangeError('yearlyBalances must be a non-empty array');
  }
  const homeValue = toCents(homeValueCents, 'homeValueCents');
  if (homeValue <= 0) throw new RangeError(`homeValueCents must be > 0, got ${homeValueCents}`);
  const ap = Number(appreciationPct);
  if (!Number.isFinite(ap)) {
    throw new RangeError(`appreciationPct must be a finite number, got ${appreciationPct}`);
  }
  const perYear = normalizeAppreciationByYear(appreciationByYear);
  const baseline = originalPrincipalCents === null
    ? toCents(yearlyBalances[0].balanceCents, 'yearlyBalances[0].balanceCents')
    : toCents(originalPrincipalCents, 'originalPrincipalCents');
  // With no per-year overrides the value is the exact Math.pow form the
  // goldens pin; with overrides it is the running product of each year's
  // own factor, rounded to cents once per year at the output boundary.
  let factor = 1;
  return yearlyBalances.map((entry, i) => {
    const balance = toCents(entry.balanceCents, `yearlyBalances[${i}].balanceCents`);
    if (balance < 0) throw new RangeError(`yearlyBalances[${i}].balanceCents must be >= 0`);
    const yearsElapsed = i + 1;
    let value;
    if (perYear.size === 0) {
      value = roundHalfAwayFromZero(homeValue * Math.pow(1 + ap / 100, yearsElapsed));
    } else {
      const rate = perYear.has(yearsElapsed) ? perYear.get(yearsElapsed) : ap;
      factor *= 1 + rate / 100;
      value = roundHalfAwayFromZero(homeValue * factor);
    }
    return {
      year: entry.year,
      homeValueCents: value,
      balanceCents: balance,
      equityCents: value - balance,
      principalReductionCents: baseline - balance,
      appreciationCents: value - homeValue,
    };
  });
}

/**
 * Validate a per-year appreciation map: a plain object whose keys are
 * 1-based loan years (positive integers) and whose values are finite
 * percent numbers. Returns a Map keyed by loan year. null/undefined
 * means "no overrides".
 */
function normalizeAppreciationByYear(appreciationByYear) {
  if (appreciationByYear === null || appreciationByYear === undefined) return new Map();
  if (typeof appreciationByYear !== 'object' || Array.isArray(appreciationByYear)) {
    throw new RangeError('appreciationByYear must be an object mapping loan year -> percent');
  }
  const out = new Map();
  for (const [key, raw] of Object.entries(appreciationByYear)) {
    const year = Number(key);
    if (!Number.isInteger(year) || year < 1) {
      throw new RangeError(`appreciationByYear key must be a positive integer loan year, got ${key}`);
    }
    const rate = Number(raw);
    if (!Number.isFinite(rate)) {
      throw new RangeError(`appreciationByYear[${key}] must be a finite number, got ${raw}`);
    }
    out.set(year, rate);
  }
  return out;
}

/**
 * Compare scenarios against a base input. scenarios: [{ name, overrides }]
 * merged over baseInput. The base is always the first entry, named 'Base'.
 * yearsSaved is (basePayoffMonths - scenarioPayoffMonths) / 12, rounded to
 * 2 decimals. interestSavedCents is base total interest minus the
 * scenario's total interest (negative when a scenario costs more interest).
 */
export function compareScenarios(baseInput, scenarios) {
  if (!Array.isArray(scenarios)) throw new RangeError('scenarios must be an array');
  const base = buildSchedule(baseInput);
  const toEntry = (name, sched) => ({
    name,
    monthlyPaymentCents: sched.monthlyPaymentCents,
    totalPrincipalCents: sched.totalPrincipalCents,
    totalInterestCents: sched.totalInterestCents,
    interestSavedCents: base.totalInterestCents - sched.totalInterestCents,
    extraContributedCents: sched.monthly.reduce((s, r) => s + r.extraCents, 0),
    payoffDateISO: sched.payoffDateISO,
    payoffMonths: sched.payoffMonths,
    yearsSaved: Math.round(((base.payoffMonths - sched.payoffMonths) / 12) * 100) / 100,
  });
  const entries = [toEntry('Base', base)];
  for (const scenario of scenarios) {
    if (!scenario || typeof scenario !== 'object' || typeof scenario.name !== 'string') {
      throw new RangeError('each scenario must be an object with a string name');
    }
    entries.push(toEntry(scenario.name, buildSchedule({ ...baseInput, ...(scenario.overrides ?? {}) })));
  }
  return entries;
}

/**
 * Scenario comparison with balance/equity in a selected year (Phase 6).
 * Extends compareScenarios: each scenario may carry its own extra-payment
 * plan (engine rules) and its own home-value base for the equity side,
 * and every entry reports the balance and equity at `compareYear`.
 *
 * baseInput: a buildSchedule input. It may ALSO carry `extraRules`
 * (engine rules, as applyExtraPayments takes) — when present they are the
 * base plan; otherwise baseInput.extraAnnualCents is used, exactly as in
 * buildSchedule. The base is the ORIGINAL mortgage; scenarios are copies
 * merged over it and never mutate it.
 * scenarios: [{ name, overrides?, extraRules?, homeValueCents?,
 *   appreciationPct?, appreciationByYear? }]
 *   overrides are buildSchedule input keys merged over baseInput
 *   (principalCents, annualRatePct, termYears, tax/insurance/PMI cents,
 *   homePriceCents, startDate). extraRules (when present, even []) REPLACE
 *   any extraAnnualCents in the merged input — an empty array means
 *   explicitly no extra payments. homeValueCents is the projection base
 *   for that scenario's equity (defaults to options.homeValueCents).
 *   appreciationPct / appreciationByYear (when present) are that
 *   scenario's own appreciation assumption; otherwise the options'
 *   assumption is used. The base always uses the options' assumption.
 * options: { homeValueCents (required-ish: defaults to
 *   baseInput.homePriceCents), appreciationPct=0, appreciationByYear=null,
 *   compareYear=5 }.
 * Each entry: { name, monthlyPaymentCents, monthlyTotalCents (P&I +
 * escrow + first month's PMI), totalPrincipalCents, totalInterestCents,
 * interestSavedCents, extraContributedCents, payoffDateISO,
 * payoffDateLabel, payoffMonths, yearsSaved, compareYear,
 * balanceAtYearCents, homeValueAtYearCents, equityAtYearCents }.
 * Balance/equity use the Phase 5 equityProjection over the schedule's
 * yearly balances, so the comparison agrees with the Equity tab: when
 * compareYear is past a scenario's payoff, the balance is $0 and the
 * value keeps appreciating. Appreciation NEVER changes the balance.
 */
export function scenarioComparison(baseInput, scenarios, options = {}) {
  if (!Array.isArray(scenarios)) throw new RangeError('scenarios must be an array');
  if (baseInput === null || typeof baseInput !== 'object') {
    throw new RangeError('baseInput must be an object');
  }
  const baseHomeValue = toCents(
    options.homeValueCents ?? baseInput.homePriceCents ?? baseInput.principalCents,
    'options.homeValueCents',
  );
  if (baseHomeValue <= 0) {
    throw new RangeError(`options.homeValueCents must be > 0, got ${options.homeValueCents}`);
  }
  const ap = Number(options.appreciationPct ?? 0);
  if (!Number.isFinite(ap)) {
    throw new RangeError(`options.appreciationPct must be a finite number, got ${options.appreciationPct}`);
  }
  const perYearMap = normalizeAppreciationByYear(options.appreciationByYear ?? null);
  const perYear = Object.fromEntries(perYearMap);
  const compareYear = Number(options.compareYear ?? 5);
  if (!Number.isInteger(compareYear) || compareYear < 1) {
    throw new RangeError(`options.compareYear must be a positive integer, got ${options.compareYear}`);
  }
  const baseRules = Array.isArray(baseInput.extraRules)
    ? baseInput.extraRules.map((r, i) => normalizeExtraRule(r, i))
    : null;
  const base = baseRules ? applyExtraPayments(baseInput, baseRules) : buildSchedule(baseInput);
  const baseEntry = entryForScenario('Base', base, baseHomeValue, ap, perYear, compareYear, base);

  const entries = [baseEntry];
  for (const scenario of scenarios) {
    if (!scenario || typeof scenario !== 'object' || typeof scenario.name !== 'string') {
      throw new RangeError('each scenario must be an object with a string name');
    }
    const input = { ...baseInput, ...(scenario.overrides ?? {}) };
    const sched = Array.isArray(scenario.extraRules)
      ? applyExtraPayments(input, scenario.extraRules)
      : buildSchedule(input);
    const valueBase = scenario.homeValueCents === undefined || scenario.homeValueCents === null
      ? baseHomeValue
      : toCents(scenario.homeValueCents, `scenario ${scenario.name} homeValueCents`);
    if (valueBase <= 0) {
      throw new RangeError(`scenario ${scenario.name} homeValueCents must be > 0`);
    }
    const scnAp = scenario.appreciationPct === undefined || scenario.appreciationPct === null
      ? ap
      : Number(scenario.appreciationPct);
    if (!Number.isFinite(scnAp)) {
      throw new RangeError(`scenario ${scenario.name} appreciationPct must be a finite number`);
    }
    const scnPerYear = scenario.appreciationByYear === undefined || scenario.appreciationByYear === null
      ? perYear
      : Object.fromEntries(normalizeAppreciationByYear(scenario.appreciationByYear));
    entries.push(entryForScenario(scenario.name, sched, valueBase, scnAp, scnPerYear, compareYear, base));
  }
  return entries;
}

function entryForScenario(name, sched, valueBaseCents, ap, perYear, compareYear, base) {
  const balances = sched.yearly.map((y) => ({ year: y.year, balanceCents: y.endingCents }));
  // Past payoff the balance is $0 and the value keeps appreciating —
  // pad with zero-balance years so equityProjection reaches compareYear.
  let lastYear = balances.length > 0 ? balances[balances.length - 1].year : new Date().getFullYear();
  while (balances.length < compareYear) {
    lastYear += 1;
    balances.push({ year: lastYear, balanceCents: 0 });
  }
  const proj = equityProjection({
    yearlyBalances: balances,
    homeValueCents: valueBaseCents,
    appreciationPct: ap,
    appreciationByYear: perYear,
    originalPrincipalCents: sched.totalPrincipalCents,
  });
  const atYear = proj[compareYear - 1];
  return {
    name,
    monthlyPaymentCents: sched.monthlyPaymentCents,
    monthlyTotalCents: sched.monthlyPaymentCents + sched.escrowMonthlyCents + sched.monthly[0].pmiCents,
    totalPrincipalCents: sched.totalPrincipalCents,
    totalInterestCents: sched.totalInterestCents,
    interestSavedCents: base.totalInterestCents - sched.totalInterestCents,
    extraContributedCents: sched.monthly.reduce((s, r) => s + r.extraCents, 0),
    payoffDateISO: sched.payoffDateISO,
    payoffDateLabel: sched.payoffDateLabel,
    payoffMonths: sched.payoffMonths,
    yearsSaved: Math.round(((base.payoffMonths - sched.payoffMonths) / 12) * 100) / 100,
    compareYear,
    balanceAtYearCents: atYear.balanceCents,
    homeValueAtYearCents: atYear.homeValueCents,
    equityAtYearCents: atYear.equityCents,
  };
}

/**
 * Refinance comparison. All amounts in cents; rates in percent.
 * totalInterestRemaining assumes the current payment stays constant for the
 * remaining term (payment x remainingMonths - balance); it differs from an
 * exact schedule's interest total by the final-payment remainder (a few
 * dollars on a typical loan) — see GOLDEN.md.
 * breakEvenMonths is the ceiling of closingCosts / monthlySavings, or null
 * when the new payment is not lower (it never breaks even).
 * totalCostsCents = total interest on the new loan + closing costs.
 * newTermMonths (optional, Phase 7): amortize the new loan over an exact
 * month count instead of newTermYears — the "keep the remaining term"
 * comparison calls refinance twice, once with the new term and once with
 * newTermMonths = remainingMonths. When given it takes precedence.
 */
export function refinance({
  currentBalanceCents, currentRatePct, currentPaymentCents, remainingMonths,
  newRatePct, newTermYears, newTermMonths, closingCostsCents,
}) {
  const balance = toCents(currentBalanceCents, 'currentBalanceCents');
  if (balance <= 0) throw new RangeError(`currentBalanceCents must be > 0, got ${currentBalanceCents}`);
  const currentPayment = toCents(currentPaymentCents, 'currentPaymentCents');
  if (currentPayment <= 0) throw new RangeError(`currentPaymentCents must be > 0, got ${currentPaymentCents}`);
  const rem = Number(remainingMonths);
  if (!Number.isInteger(rem) || rem < 1) {
    throw new RangeError(`remainingMonths must be a positive integer, got ${remainingMonths}`);
  }
  let newMonths;
  if (newTermMonths !== undefined && newTermMonths !== null) {
    newMonths = Number(newTermMonths);
    if (!Number.isInteger(newMonths) || newMonths < 1) {
      throw new RangeError(`newTermMonths must be a positive integer, got ${newTermMonths}`);
    }
  } else {
    const newTerm = Number(newTermYears);
    if (!Number.isFinite(newTerm) || newTerm <= 0) {
      throw new RangeError(`newTermYears must be > 0, got ${newTermYears}`);
    }
    newMonths = newTerm * 12;
    if (!Number.isInteger(newMonths)) {
      throw new RangeError(`newTermYears must give a whole number of months, got ${newTermYears}`);
    }
  }
  const closing = toNonNegativeCents(closingCostsCents ?? 0, 'closingCostsCents');
  clampRate(currentRatePct); // validated for shape; current rate does not enter the math
  const newPayment = monthlyPayment(balance, newRatePct, newMonths);
  const monthlySavings = currentPayment - newPayment;
  const totalInterestRemaining = currentPayment * rem - balance;
  const totalInterestNew = newPayment * newMonths - balance;
  return {
    newPaymentCents: newPayment,
    monthlySavingsCents: monthlySavings,
    totalInterestRemainingCents: totalInterestRemaining,
    totalInterestNewCents: totalInterestNew,
    breakEvenMonths: monthlySavings > 0 ? Math.ceil(closing / monthlySavings) : null,
    totalCostsCents: totalInterestNew + closing,
    interestSavedCents: totalInterestRemaining - totalInterestNew,
  };
}

/**
 * Affordability estimate. Uses standard DTI caps — 28% front-end
 * (housing payment / gross monthly income) and 36% back-end ((housing +
 * other monthly debts) / gross monthly income) — as a planning estimate,
 * NOT an underwriting decision; a lender's actual limits vary.
 * taxAnnualCents / insuranceAnnualCents are treated as fixed annual
 * amounts for the target home (the price is unknown until solved, so they
 * cannot be priced as a rate). PMI and HOA are flat monthly amounts.
 * maxMonthlyBudgetCents (optional, Phase 7): the buyer's own desired
 * monthly housing budget — when given, it caps the affordable payment
 * alongside the DTI caps, and bindingCap reports which one bound.
 * Returns { maxPurchasePriceCents, maxLoanCents, estimatedPaymentCents,
 * frontEndDTI, backEndDTI, bindingCap } (DTIs are ratios, e.g. 0.28).
 */
export function affordability({
  grossAnnualIncomeCents, monthlyDebtsCents, downPaymentCents,
  annualRatePct, termYears, taxAnnualCents = 0, insuranceAnnualCents = 0,
  pmiMonthlyCents = 0, hoaMonthlyCents = 0, maxMonthlyBudgetCents = null,
}) {
  const grossAnnual = toCents(grossAnnualIncomeCents, 'grossAnnualIncomeCents');
  if (grossAnnual <= 0) {
    throw new RangeError(`grossAnnualIncomeCents must be > 0, got ${grossAnnualIncomeCents}`);
  }
  const debts = toNonNegativeCents(monthlyDebtsCents ?? 0, 'monthlyDebtsCents');
  const down = toNonNegativeCents(downPaymentCents ?? 0, 'downPaymentCents');
  const term = Number(termYears);
  if (!Number.isFinite(term) || term <= 0) {
    throw new RangeError(`termYears must be > 0, got ${termYears}`);
  }
  const n = term * 12;
  if (!Number.isInteger(n)) {
    throw new RangeError(`termYears must give a whole number of months, got ${termYears}`);
  }
  const rate = clampRate(annualRatePct);
  const escrow = roundHalfAwayFromZero(
    (toNonNegativeCents(taxAnnualCents ?? 0, 'taxAnnualCents')
      + toNonNegativeCents(insuranceAnnualCents ?? 0, 'insuranceAnnualCents')) / 12,
  );
  const pmi = toNonNegativeCents(pmiMonthlyCents ?? 0, 'pmiMonthlyCents');
  const hoa = toNonNegativeCents(hoaMonthlyCents ?? 0, 'hoaMonthlyCents');

  const grossMonthly = grossAnnual / 12;
  const frontCap = grossMonthly * 0.28;
  const backCap = grossMonthly * 0.36 - debts;
  const budget = maxMonthlyBudgetCents === null || maxMonthlyBudgetCents === undefined
    ? null
    : toNonNegativeCents(maxMonthlyBudgetCents, 'maxMonthlyBudgetCents');
  const caps = { front: frontCap, back: backCap, budget: budget ?? Infinity };
  const bindingCap = caps.front <= caps.back && caps.front <= caps.budget
    ? 'front-end'
    : caps.back <= caps.budget
      ? 'back-end'
      : 'budget';
  const maxHousing = Math.max(0, roundHalfAwayFromZero(Math.min(frontCap, backCap, budget ?? Infinity)));
  const piPortion = maxHousing - escrow - pmi - hoa;

  let maxLoan = 0;
  if (piPortion > 0) {
    const r = rate / 1200;
    maxLoan = r === 0
      ? piPortion * n
      : roundHalfAwayFromZero((piPortion * (1 - Math.pow(1 + r, -n))) / r);
  }
  const maxPurchase = maxLoan + down;
  const estimatedPayment = maxLoan > 0
    ? monthlyPayment(maxLoan, rate, n) + escrow + pmi + hoa
    : escrow + pmi + hoa;
  const round4 = (x) => Math.round(x * 10000) / 10000;
  return {
    maxPurchasePriceCents: maxPurchase,
    maxLoanCents: maxLoan,
    estimatedPaymentCents: estimatedPayment,
    frontEndDTI: round4(estimatedPayment / grossMonthly),
    backEndDTI: round4((estimatedPayment + debts) / grossMonthly),
    bindingCap,
  };
}

/**
 * Monthly rows with running totals. Returns NEW row objects: each row
 * gains cumulativePrincipalCents (principal + extra paid so far, which
 * is the principal reduction to date) and cumulativeInterestCents.
 * The underlying rows are untouched, so buildSchedule's own output is
 * never mutated. The final row's cumulative principal equals the
 * schedule's totalPrincipalCents to within the rounding seam.
 */
export function monthlyRowsWithCumulative(monthlyRows) {
  if (!Array.isArray(monthlyRows)) {
    throw new RangeError('monthlyRows must be an array');
  }
  let cumPrincipal = 0;
  let cumInterest = 0;
  return monthlyRows.map((row) => {
    const principalCents = toCents(row.principalCents, 'row.principalCents');
    const extraCents = toCents(row.extraCents, 'row.extraCents');
    const interestCents = toCents(row.interestCents, 'row.interestCents');
    cumPrincipal += principalCents + extraCents;
    cumInterest += interestCents;
    return {
      ...row,
      cumulativePrincipalCents: cumPrincipal,
      cumulativeInterestCents: cumInterest,
    };
  });
}

/**
 * First payment date for a loan starting startDateISO: one month after
 * the start month, day 1 — the engine's day-1 convention (see
 * payoffDate). The dashboard counts "payments made" from this date, so
 * a loan that starts today shows 0 payments made, not 1.
 */
export function firstPaymentDateFor(startDateISO) {
  return payoffDate(startDateISO, 1).iso;
}

/**
 * Dashboard (Overview) figures for one schedule, as of a date.
 *
 * "Paid to date" is SCHEDULED, not actual: with no payment history yet
 * (payment records arrive in Phase 8), the dashboard counts the
 * scheduled payments whose due dates have passed. Due dates start at
 * firstPaymentDateISO and run monthly; a payment counts once its due
 * date is on or before asOfDateISO. Returns paidToDateBasis:
 * 'scheduled' so the UI can label it honestly ("projected") instead of
 * implying these are verified payments.
 *
 * input: { schedule, homeValueCents, asOfDateISO=null (today),
 *   firstPaymentDateISO=null (month after the first schedule row),
 *   originalPrincipalCents=null (schedule total principal) }.
 */
export function dashboardSummary({
  schedule,
  homeValueCents,
  asOfDateISO = null,
  firstPaymentDateISO = null,
  originalPrincipalCents = null,
}) {
  if (!schedule || !Array.isArray(schedule.monthly) || schedule.monthly.length === 0) {
    throw new RangeError('schedule must be a buildSchedule result with monthly rows');
  }
  const homeValue = toCents(homeValueCents, 'homeValueCents');
  if (homeValue <= 0) throw new RangeError(`homeValueCents must be > 0, got ${homeValueCents}`);
  const asOf = parseISODate(asOfDateISO ?? null, 'asOfDateISO') ?? todayParts();
  const asOfISO = `${String(asOf.year).padStart(4, '0')}-${String(asOf.month0 + 1).padStart(2, '0')}-${String(asOf.day).padStart(2, '0')}`;
  const firstDue = parseISODate(
    firstPaymentDateISO ?? payoffDate(schedule.monthly[0].dateISO, 1).iso,
    'firstPaymentDateISO',
  );
  const firstDueISO = `${String(firstDue.year).padStart(4, '0')}-${String(firstDue.month0 + 1).padStart(2, '0')}-${String(firstDue.day).padStart(2, '0')}`;
  const loanCents = originalPrincipalCents === null
    ? toCents(schedule.totalPrincipalCents, 'schedule.totalPrincipalCents')
    : toCents(originalPrincipalCents, 'originalPrincipalCents');
  const { payoffMonths } = schedule;

  // Due dates are firstDue + k months; count those on/before asOf.
  let paymentsMade = 0;
  for (let k = 0; k < payoffMonths; k += 1) {
    const { year, month0 } = addMonths(firstDue.year, firstDue.month0, k);
    const dueISO = `${String(year).padStart(4, '0')}-${String(month0 + 1).padStart(2, '0')}-${String(firstDue.day).padStart(2, '0')}`;
    if (dueISO <= asOfISO) paymentsMade += 1;
    else break;
  }
  const made = schedule.monthly.slice(0, paymentsMade);
  const principalPaidCents = made.reduce((s, r) => s + r.principalCents + r.extraCents, 0);
  const interestPaidCents = made.reduce((s, r) => s + r.interestCents, 0);
  const extraPaidCents = made.reduce((s, r) => s + r.extraCents, 0);
  const housingPaidCents = made.reduce((s, r) => s + r.pmiCents + r.escrowCents, 0);
  const balanceCents = paymentsMade === 0 ? loanCents : made[made.length - 1].balanceCents;
  const round2 = (x) => Math.round(x * 100) / 100;
  return {
    paidToDateBasis: 'scheduled',
    asOfDateISO: asOfISO,
    firstPaymentDateISO: firstDueISO,
    paymentsMade,
    paymentsRemaining: payoffMonths - paymentsMade,
    payoffMonths,
    originalPrincipalCents: loanCents,
    balanceCents,
    principalPaidToDateCents: principalPaidCents,
    interestPaidToDateCents: interestPaidCents,
    extraPaidToDateCents: extraPaidCents,
    housingPaidToDateCents: housingPaidCents,
    totalPaidToDateCents: principalPaidCents + interestPaidCents + housingPaidCents,
    homeValueCents: homeValue,
    equityCents: homeValue - balanceCents,
    principalPaidPct: loanCents > 0 ? round2((principalPaidCents / loanCents) * 100) : 0,
    payoffProgressPct: payoffMonths > 0 ? round2((paymentsMade / payoffMonths) * 100) : 0,
    monthlyPaymentCents: schedule.monthlyPaymentCents,
    escrowMonthlyCents: schedule.escrowMonthlyCents,
    currentPmiCents: paymentsMade < payoffMonths ? schedule.monthly[paymentsMade].pmiCents : 0,
    originalPayoffDateISO: schedule.payoffDateISO,
    originalPayoffDateLabel: schedule.payoffDateLabel,
    // No payment history exists yet, so the updated payoff IS the
    // scheduled payoff. Phase 8 (actuals) is what can move it.
    updatedPayoffDateISO: schedule.payoffDateISO,
    updatedPayoffDateLabel: schedule.payoffDateLabel,
  };
}

/**
 * Yearly breakdown — the Mortgage Timeline. Each row extends the
 * engine's yearly row with the full Phase 3 column set: scheduled
 * payments (principal + interest), cumulative principal/interest,
 * estimated home value + equity (appreciationPct compounds once per
 * year, default 0 — appreciation modeling is Phase 5; the value is
 * flat until then), balance as % of the original loan, and payments
 * remaining at year end. Appreciation NEVER changes the balance.
 *
 * input: { schedule, homeValueCents, appreciationPct=0,
 *   appreciationByYear=null } — per-year rates override appreciationPct
 *   for those loan years (Phase 5); see equityProjection.
 */
export function yearlyBreakdown({ schedule, homeValueCents, appreciationPct = 0, appreciationByYear = null }) {
  if (!schedule || !Array.isArray(schedule.yearly) || schedule.yearly.length === 0) {
    throw new RangeError('schedule must be a buildSchedule result with yearly rows');
  }
  const homeValue = toCents(homeValueCents, 'homeValueCents');
  if (homeValue <= 0) throw new RangeError(`homeValueCents must be > 0, got ${homeValueCents}`);
  const ap = Number(appreciationPct);
  if (!Number.isFinite(ap)) {
    throw new RangeError(`appreciationPct must be a finite number, got ${appreciationPct}`);
  }
  const loanCents = toCents(schedule.totalPrincipalCents, 'schedule.totalPrincipalCents');
  const equity = equityProjection({
    yearlyBalances: schedule.yearly.map((row) => ({ year: row.year, balanceCents: row.endingCents })),
    homeValueCents: homeValue,
    appreciationPct: ap,
    appreciationByYear,
    originalPrincipalCents: loanCents,
  });
  const round2 = (x) => Math.round(x * 100) / 100;
  let cumPrincipal = 0;
  let cumInterest = 0;
  return schedule.yearly.map((row, i) => {
    cumPrincipal += row.principalCents + row.extraCents;
    cumInterest += row.interestCents;
    const monthsElapsed = Math.min((i + 1) * 12, schedule.monthly.length);
    return {
      ...row,
      scheduledPaymentsCents: row.principalCents + row.interestCents,
      cumulativePrincipalCents: cumPrincipal,
      cumulativeInterestCents: cumInterest,
      estimatedHomeValueCents: equity[i].homeValueCents,
      equityCents: equity[i].equityCents,
      balancePctOfOriginal: loanCents > 0 ? round2((row.endingCents / loanCents) * 100) : 0,
      paymentsRemaining: schedule.payoffMonths - monthsElapsed,
    };
  });
}

function csvDollars(cents) {
  return (cents / 100).toFixed(2);
}

// ---------------------------------------------------------------------------
// Phase 8 — Actual Payment Tracking
//
// Scheduled rows come from buildSchedule; actual payments are stored
// facts (payment_records rows / guest payment records) and are NEVER
// written over a scheduled row. This section compares the two: the
// ledger (what was actually paid, in due-date order) against the
// projection (what the schedule says should have happened by a date).
// ---------------------------------------------------------------------------

/** Days in a calendar month (for clamping a due-day that overshoots). */
function daysInMonth(year, month0) {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}

/**
 * Due date of scheduled payment n (1-based): the first payment date
 * plus (n - 1) months, day preserved (clamped to the month's last day
 * when it overshoots, e.g. Jan 31 -> Feb 28). Returns 'YYYY-MM-DD'.
 */
export function dueDateForPayment(firstPaymentDateISO, n) {
  const first = parseISODate(firstPaymentDateISO, 'firstPaymentDateISO');
  if (!first) throw new RangeError('firstPaymentDateISO is required');
  const num = Number(n);
  if (!Number.isInteger(num) || num < 1) {
    throw new RangeError(`payment number must be a positive integer, got ${n}`);
  }
  const { year, month0 } = addMonths(first.year, first.month0, num - 1);
  const day = Math.min(first.day, daysInMonth(year, month0));
  return `${String(year).padStart(4, '0')}-${String(month0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Validate one actual-payment record (engine units: integer cents).
 * Shape: { scheduledPaymentNumber (int >= 1, or null for an
 * unscheduled extra payment), actualDateISO 'YYYY-MM-DD',
 * principalCents, interestCents, escrowCents, extraCents,
 * lateFeesCents (all >= 0, default 0), verifiedBalanceCents (null or
 * >= 0 — a balance taken from a statement), notes? }.
 * Returns a normalized copy. Throws RangeError on anything invalid —
 * callers sanitize first (see src/lib/paymentRecords.js) so a bad
 * record can never take the tab down.
 */
export function normalizePaymentRecord(record, index = 0) {
  const where = `records[${index}]`;
  if (record === null || typeof record !== 'object') {
    throw new RangeError(`${where} must be an object`);
  }
  const n = record.scheduledPaymentNumber;
  if (n !== null && n !== undefined && (!Number.isInteger(n) || n < 1)) {
    throw new RangeError(`${where}.scheduledPaymentNumber must be a positive integer or null, got ${n}`);
  }
  const date = parseISODate(record.actualDateISO, `${where}.actualDateISO`);
  if (!date) throw new RangeError(`${where}.actualDateISO is required`);
  return {
    scheduledPaymentNumber: n === undefined ? null : n,
    actualDateISO: record.actualDateISO,
    principalCents: toNonNegativeCents(record.principalCents ?? 0, `${where}.principalCents`),
    interestCents: toNonNegativeCents(record.interestCents ?? 0, `${where}.interestCents`),
    escrowCents: toNonNegativeCents(record.escrowCents ?? 0, `${where}.escrowCents`),
    extraCents: toNonNegativeCents(record.extraCents ?? 0, `${where}.extraCents`),
    lateFeesCents: toNonNegativeCents(record.lateFeesCents ?? 0, `${where}.lateFeesCents`),
    verifiedBalanceCents:
      record.verifiedBalanceCents === null || record.verifiedBalanceCents === undefined
        ? null
        : toNonNegativeCents(record.verifiedBalanceCents, `${where}.verifiedBalanceCents`),
    notes: typeof record.notes === 'string' ? record.notes : '',
  };
}

/** Plain-English label for a payment status code. */
export const PAYMENT_STATUS_LABELS = {
  paid: 'Paid',
  partial: 'Partial',
  missed: 'Missed',
  late: 'Paid late',
  early: 'Paid early',
  upcoming: 'Upcoming',
};

/**
 * Actual vs projected payment summary for one schedule.
 *
 * input: { schedule (a buildSchedule/applyExtraPayments result),
 *   records (engine-unit payment records, default []),
 *   firstPaymentDateISO (due date of payment 1 — the dashboard's
 *   convention; required), asOfDateISO (default today — gates only the
 *   PROJECTED side and the missed/upcoming call),
 *   originalPrincipalCents (default schedule.totalPrincipalCents) }.
 *
 * Rules, stated plainly so the UI can repeat them:
 * - The scheduled row is never overwritten. A record is matched to a
 *   scheduled payment by scheduledPaymentNumber; several records may
 *   match one payment (a split payment) and their splits are summed.
 * - A record with no scheduled number (or a number past the term) is
 *   an unscheduled extra payment: it moves the actual balance but
 *   matches no scheduled row.
 * - Status: paid (actual principal+interest+escrow+extra >= scheduled
 *   P&I+escrow+PMI, on time — within the 1-cent rounding seam, see
 *   GOLDEN.md), late (paid in full but after the due
 *   date), early (paid in full before the due date), partial (some
 *   money recorded, less than the scheduled total), missed (nothing
 *   recorded and the due date has passed), upcoming (nothing recorded,
 *   due date still ahead). Late fees never count toward the scheduled
 *   total — they are extra cash, not part of the payment.
 * - Actual balance = original principal minus every recorded
 *   principal+extra dollar. Projected balance = the schedule's
 *   balance after the scheduled payments due on/before asOf.
 * - Paying exactly the scheduled amounts on the scheduled dates
 *   reproduces the projected balance exactly (the reconciliation
 *   test in tests/phase8.test.js pins this): the scheduled splits
 *   come from the schedule's own rounded monthly rows.
 * - verifiedBalanceCents on a record is a balance taken from a
 *   statement. The latest one (by actual date) is reported with the
 *   computed actual balance on that date and the difference between
 *   them, so a statement check is a comparison, never an overwrite.
 *
 * Returns { asOfDateISO, firstPaymentDateISO, paymentsMade (scheduled
 * payments due), paymentsRemaining, actualBalanceCents,
 * projectedBalanceCents, differenceCents (actual - projected;
 * positive = owe more than projected, e.g. a missed payment),
 * actualPrincipalCents, actualInterestCents, actualEscrowCents,
 * actualExtraCents, actualLateFeesCents, actualTotalCents,
 * scheduledPrincipalPaidCents, scheduledInterestPaidCents,
 * scheduledTotalDueCents (scheduled totals of due payments),
 * counts { paid, partial, missed, late, early, upcoming, overdue },
 * totalRecords, unscheduledExtraCents,
 * verified { balanceCents, dateISO, computedBalanceCents,
 * differenceCents } | null, payments: [per-scheduled-payment rows],
 * unscheduled: [records with no scheduled match] }.
 * Each payments row: { n, dueDateISO, dueDateLabel,
 * scheduledPaymentCents, scheduledPrincipalCents,
 * scheduledInterestCents, scheduledEscrowCents, scheduledPmiCents,
 * scheduledTotalCents, status, timing ('on-time' | 'late' | 'early' |
 * null — null when nothing was recorded), recordCount,
 * actualDateISO (latest record date, or null), actualTotalCents,
 * actualPrincipalCents, actualInterestCents, actualEscrowCents,
 * actualExtraCents, actualLateFeesCents, actualBalanceCents
 * (running ledger balance after this payment, unscheduled extras
 * applied at their dates) }.
 */
export function actualPaymentSummary({
  schedule,
  records = [],
  firstPaymentDateISO,
  asOfDateISO = null,
  originalPrincipalCents = null,
}) {
  if (!schedule || !Array.isArray(schedule.monthly) || schedule.monthly.length === 0) {
    throw new RangeError('schedule must be a buildSchedule result with monthly rows');
  }
  const first = parseISODate(firstPaymentDateISO, 'firstPaymentDateISO');
  if (!first) throw new RangeError('firstPaymentDateISO is required');
  const asOf = parseISODate(asOfDateISO ?? null, 'asOfDateISO') ?? todayParts();
  const asOfISO = `${String(asOf.year).padStart(4, '0')}-${String(asOf.month0 + 1).padStart(2, '0')}-${String(asOf.day).padStart(2, '0')}`;
  const firstDueISO = dueDateForPayment(firstPaymentDateISO, 1);
  const original = originalPrincipalCents === null
    ? toCents(schedule.totalPrincipalCents, 'schedule.totalPrincipalCents')
    : toCents(originalPrincipalCents, 'originalPrincipalCents');
  const normalized = records.map((r, i) => normalizePaymentRecord(r, i));
  const payoffMonths = schedule.monthly.length;

  // Group records by scheduled payment number; the rest are
  // unscheduled extras (null number, or a number past the term).
  const byPayment = new Map();
  const unscheduled = [];
  for (const record of normalized) {
    const n = record.scheduledPaymentNumber;
    if (n === null || n > payoffMonths) {
      unscheduled.push(record);
    } else {
      if (!byPayment.has(n)) byPayment.set(n, []);
      byPayment.get(n).push(record);
    }
  }
  const unscheduledSorted = [...unscheduled].sort((a, b) => (a.actualDateISO < b.actualDateISO ? -1 : 1));

  const sums = (list) => ({
    principal: list.reduce((s, r) => s + r.principalCents, 0),
    interest: list.reduce((s, r) => s + r.interestCents, 0),
    escrow: list.reduce((s, r) => s + r.escrowCents, 0),
    extra: list.reduce((s, r) => s + r.extraCents, 0),
    lateFees: list.reduce((s, r) => s + r.lateFeesCents, 0),
  });

  // Totals over ALL records (the ledger): a record dated in the
  // future still counts — it was recorded, so the balance moves.
  const all = sums(normalized);
  const actualBalanceCents = original - all.principal - all.extra;
  const actualTotalCents = all.principal + all.interest + all.escrow + all.extra + all.lateFees;

  // Projected side: scheduled payments due on/before asOf.
  let paymentsMade = 0;
  for (let n = 1; n <= payoffMonths; n += 1) {
    if (dueDateForPayment(firstPaymentDateISO, n) <= asOfISO) paymentsMade += 1;
    else break;
  }
  const dueRows = schedule.monthly.slice(0, paymentsMade);
  const projectedBalanceCents = paymentsMade === 0
    ? original
    : dueRows[dueRows.length - 1].balanceCents;
  const scheduledPrincipalPaidCents = dueRows.reduce((s, r) => s + r.principalCents + r.extraCents, 0);
  const scheduledInterestPaidCents = dueRows.reduce((s, r) => s + r.interestCents, 0);
  const scheduledTotalDueCents = dueRows.reduce(
    (s, r) => s + r.paymentCents + r.escrowCents + r.pmiCents,
    0,
  );

  // Latest verified (statement) balance, with the computed actual
  // balance on that date for comparison.
  let verified = null;
  const withVerified = normalized
    .filter((r) => r.verifiedBalanceCents !== null)
    .sort((a, b) => (a.actualDateISO < b.actualDateISO ? -1 : 1));
  if (withVerified.length > 0) {
    const latest = withVerified[withVerified.length - 1];
    const paidByThen = normalized
      .filter((r) => r.actualDateISO <= latest.actualDateISO)
      .reduce((s, r) => s + r.principalCents + r.extraCents, 0);
    const computed = original - paidByThen;
    verified = {
      balanceCents: latest.verifiedBalanceCents,
      dateISO: latest.actualDateISO,
      computedBalanceCents: computed,
      differenceCents: latest.verifiedBalanceCents - computed,
    };
  }

  // Per-payment rows, in due order, with a running ledger balance.
  // Unscheduled extras join the running balance at their actual date
  // (before the first due date on/after that date).
  const counts = { paid: 0, partial: 0, missed: 0, late: 0, early: 0, upcoming: 0, overdue: 0 };
  let runningBalance = original;
  let unscheduledIdx = 0;
  const payments = schedule.monthly.map((row, i) => {
    const n = i + 1;
    const dueISO = dueDateForPayment(firstPaymentDateISO, n);
    while (
      unscheduledIdx < unscheduledSorted.length
      && unscheduledSorted[unscheduledIdx].actualDateISO <= dueISO
    ) {
      const extra = unscheduledSorted[unscheduledIdx];
      runningBalance -= extra.principalCents + extra.extraCents;
      unscheduledIdx += 1;
    }
    const matched = byPayment.get(n) ?? [];
    const m = sums(matched);
    const actualPaidCents = m.principal + m.interest + m.escrow + m.extra;
    runningBalance -= m.principal + m.extra;
    const scheduledTotalCents = row.paymentCents + row.escrowCents + row.pmiCents;
    let status;
    let timing = null;
    if (matched.length > 0) {
      const dates = matched.map((r) => r.actualDateISO);
      const latestDate = dates.sort()[dates.length - 1];
      timing = latestDate > dueISO ? 'late' : latestDate < dueISO ? 'early' : 'on-time';
      // Paid threshold carries a 1-cent tolerance: the schedule's
      // rounded rows have a rounding seam of up to 1c per row (see
      // GOLDEN.md — paymentCents vs principalCents + interestCents),
      // so "paid exactly the scheduled splits" can read 1c short of
      // the scheduled total. One cent is the seam, not a short payment.
      if (actualPaidCents >= scheduledTotalCents - 1) {
        status = timing === 'late' ? 'late' : timing === 'early' ? 'early' : 'paid';
      } else {
        status = 'partial';
      }
    } else if (dueISO <= asOfISO) {
      status = 'missed';
    } else {
      status = 'upcoming';
    }
    counts[status] += 1;
    if (status === 'missed') counts.overdue += 1;
    const actualDates = matched.map((r) => r.actualDateISO).sort();
    return {
      n,
      dueDateISO: dueISO,
      dueDateLabel: monthLabelFromISO(dueISO),
      scheduledPaymentCents: row.paymentCents,
      scheduledPrincipalCents: row.principalCents,
      scheduledInterestCents: row.interestCents,
      scheduledEscrowCents: row.escrowCents,
      scheduledPmiCents: row.pmiCents,
      scheduledTotalCents,
      status,
      timing,
      recordCount: matched.length,
      actualDateISO: actualDates.length > 0 ? actualDates[actualDates.length - 1] : null,
      actualTotalCents: actualPaidCents + m.lateFees,
      actualPrincipalCents: m.principal,
      actualInterestCents: m.interest,
      actualEscrowCents: m.escrow,
      actualExtraCents: m.extra,
      actualLateFeesCents: m.lateFees,
      actualBalanceCents: runningBalance,
    };
  });
  // Unscheduled extras dated after the last due date still move the
  // ledger balance; fold them in so the final running balance agrees
  // with the headline actual balance.
  while (unscheduledIdx < unscheduledSorted.length) {
    const extra = unscheduledSorted[unscheduledIdx];
    runningBalance -= extra.principalCents + extra.extraCents;
    unscheduledIdx += 1;
  }

  return {
    asOfDateISO: asOfISO,
    firstPaymentDateISO: firstDueISO,
    paymentsMade,
    paymentsRemaining: payoffMonths - paymentsMade,
    actualBalanceCents,
    projectedBalanceCents,
    differenceCents: actualBalanceCents - projectedBalanceCents,
    actualPrincipalCents: all.principal,
    actualInterestCents: all.interest,
    actualEscrowCents: all.escrow,
    actualExtraCents: all.extra,
    actualLateFeesCents: all.lateFees,
    actualTotalCents,
    scheduledPrincipalPaidCents,
    scheduledInterestPaidCents,
    scheduledTotalDueCents,
    counts,
    totalRecords: normalized.length,
    unscheduledExtraCents: unscheduled.reduce((s, r) => s + r.principalCents + r.extraCents, 0),
    verified,
    payments,
    unscheduled,
  };
}

/**
 * Payment history as CSV text (one row per scheduled payment, plus
 * unscheduled extras at the end). Amounts are dollars with two
 * decimals; dates are ISO. Pure string building — the caller handles
 * the download (Blob in the browser).
 */
export function paymentHistoryToCsv(paymentRows, unscheduled = []) {
  const lines = [
    'Payment #,Due date,Status,Actual date,Actual paid,Principal,Interest,Escrow,Extra,Late fees,Balance after',
  ];
  for (const row of paymentRows ?? []) {
    lines.push([
      row.n,
      row.dueDateISO,
      PAYMENT_STATUS_LABELS[row.status] ?? row.status,
      row.actualDateISO ?? '',
      row.actualTotalCents > 0 ? csvDollars(row.actualTotalCents) : '',
      row.actualPrincipalCents > 0 ? csvDollars(row.actualPrincipalCents) : '',
      row.actualInterestCents > 0 ? csvDollars(row.actualInterestCents) : '',
      row.actualEscrowCents > 0 ? csvDollars(row.actualEscrowCents) : '',
      row.actualExtraCents > 0 ? csvDollars(row.actualExtraCents) : '',
      row.actualLateFeesCents > 0 ? csvDollars(row.actualLateFeesCents) : '',
      csvDollars(row.actualBalanceCents),
    ].join(','));
  }
  for (const record of unscheduled) {
    const total = record.principalCents + record.interestCents + record.escrowCents
      + record.extraCents + record.lateFeesCents;
    lines.push([
      'extra',
      '',
      'Extra payment',
      record.actualDateISO,
      csvDollars(total),
      csvDollars(record.principalCents),
      csvDollars(record.interestCents),
      csvDollars(record.escrowCents),
      csvDollars(record.extraCents),
      csvDollars(record.lateFeesCents),
      '',
    ].join(','));
  }
  return lines.join('\n');
}

/**
 * Yearly breakdown as CSV text. Rows are the engine's yearly rows
 * (yearIndex, year, beginningCents, principalCents, interestCents,
 * extraCents, housingCents, paidCents, endingCents) — the same shape
 * buildSchedule returns and yearlyBreakdown extends.
 */
export function yearlyToCsv(yearlyRows) {
  if (!Array.isArray(yearlyRows)) throw new RangeError('yearlyRows must be an array');
  const lines = ['Year,Calendar year,Beginning balance,Principal,Interest,Extra,Housing,Total paid,Ending balance'];
  for (const row of yearlyRows) {
    lines.push([
      row.yearIndex,
      row.year,
      csvDollars(toCents(row.beginningCents, 'row.beginningCents')),
      csvDollars(toCents(row.principalCents, 'row.principalCents')),
      csvDollars(toCents(row.interestCents, 'row.interestCents')),
      csvDollars(toCents(row.extraCents, 'row.extraCents')),
      csvDollars(toCents(row.housingCents, 'row.housingCents')),
      csvDollars(toCents(row.paidCents, 'row.paidCents')),
      csvDollars(toCents(row.endingCents, 'row.endingCents')),
    ].join(','));
  }
  return lines.join('\n');
}

/**
 * Monthly schedule as CSV text (payment #, date, payment, principal,
 * interest, extra, cumulative principal, cumulative interest, balance).
 * Amounts are dollars with two decimals; dates are ISO. Pure string
 * building — the caller handles the download (Blob in the browser).
 */
export function scheduleToCsv(monthlyRows) {
  const rows = monthlyRowsWithCumulative(monthlyRows);
  const lines = [
    'Payment #,Date,Payment,Principal,Interest,Extra,Cumulative principal,Cumulative interest,Balance',
  ];
  for (const row of rows) {
    lines.push([
      row.n,
      row.dateISO,
      csvDollars(row.paymentCents),
      csvDollars(row.principalCents),
      csvDollars(row.interestCents),
      csvDollars(row.extraCents),
      csvDollars(row.cumulativePrincipalCents),
      csvDollars(row.cumulativeInterestCents),
      csvDollars(row.balanceCents),
    ].join(','));
  }
  return lines.join('\n');
}

/**
 * Extra monthly principal needed to pay a loan off in targetPayoffMonths
 * instead of its full term: the exact payment amortized over the target
 * term minus the standard (whole-cent) payment, rounded UP to whole
 * cents — rounding up guarantees the extra is enough to hit the target
 * month (a plain difference of the two rounded payments can come up
 * 1 cent short). A target at or beyond the full term needs no extra.
 */
export function payoffTargetPayment({ principalCents, annualRatePct, termYears, targetPayoffMonths }) {
  const principal = toCents(principalCents, 'principalCents');
  if (principal <= 0) throw new RangeError(`principalCents must be > 0, got ${principalCents}`);
  const term = Number(termYears);
  if (!Number.isFinite(term) || term <= 0) {
    throw new RangeError(`termYears must be > 0, got ${termYears}`);
  }
  const fullMonths = term * 12;
  if (!Number.isInteger(fullMonths)) {
    throw new RangeError(`termYears must give a whole number of months, got ${termYears}`);
  }
  const target = Number(targetPayoffMonths);
  if (!Number.isInteger(target) || target < 1) {
    throw new RangeError(`targetPayoffMonths must be a positive integer, got ${targetPayoffMonths}`);
  }
  if (target >= fullMonths) return 0;
  const rate = clampRate(annualRatePct);
  const standard = monthlyPayment(principal, rate, fullMonths);
  // The exact target payment is usually fractional cents; round the
  // DIFFERENCE up so the extra is always enough to hit the target month.
  const exactTargetCents = slPayment(principal / 100, rate, target) * 100;
  return Math.max(0, Math.ceil(exactTargetCents - standard));
}

/**
 * PMI removal estimate, from a buildSchedule result.
 *
 * PMI is charged in a month when that month's BEGINNING balance exceeds
 * 80% of the home value — the same rule the schedule itself uses, so
 * this never disagrees with the schedule's own PMI column. The home
 * value here is the ORIGINAL purchase price (the schedule's basis); a
 * re-appraisal at today's value can remove PMI sooner, and the UI says
 * so. Returns { pmiApplies, monthlyPmiCents, removalMonth (1-based loan
 * month, 0 when already below 80%, null when never within the term),
 * removalDateISO, removalDateLabel, monthsUntilRemoval, totalPmiCents
 * (PMI paid until removal — 0 when already below) }.
 */
export function pmiRemovalEstimate({ schedule, homeValueCents }) {
  if (!schedule || !Array.isArray(schedule.monthly) || schedule.monthly.length === 0) {
    throw new RangeError('schedule must be a buildSchedule result with monthly rows');
  }
  const homeValue = toCents(homeValueCents, 'homeValueCents');
  if (homeValue <= 0) throw new RangeError(`homeValueCents must be > 0, got ${homeValueCents}`);
  const threshold = homeValue * 0.8;
  const monthlyPmi = toCents(schedule.monthly[0].pmiCents ?? 0, 'schedule.monthly[0].pmiCents');
  let removalIndex = -1;
  let totalPmi = 0;
  for (let i = 0; i < schedule.monthly.length; i += 1) {
    const row = schedule.monthly[i];
    // Beginning balance = ending balance + principal + extra paid
    // that month (the yearlySummary convention).
    const beginning = toCents(row.balanceCents, `monthly[${i}].balanceCents`)
      + toCents(row.principalCents, `monthly[${i}].principalCents`)
      + toCents(row.extraCents, `monthly[${i}].extraCents`);
    if (beginning <= threshold) {
      removalIndex = i;
      break;
    }
    totalPmi += toCents(row.pmiCents, `monthly[${i}].pmiCents`);
  }
  const pmiApplies = monthlyPmi > 0;
  if (!pmiApplies) {
    // No PMI is charged at all (enough down, or $0 entered) — there is
    // nothing to remove, even if the balance starts above 80%.
    return {
      pmiApplies: false, monthlyPmiCents: 0, removalMonth: 0,
      removalDateISO: null, removalDateLabel: null, monthsUntilRemoval: 0, totalPmiCents: 0,
    };
  }
  if (removalIndex === -1) {
    return {
      pmiApplies: true, monthlyPmiCents: monthlyPmi, removalMonth: null,
      removalDateISO: null, removalDateLabel: null, monthsUntilRemoval: null, totalPmiCents: totalPmi,
    };
  }
  const removalRow = schedule.monthly[removalIndex];
  return {
    pmiApplies: true,
    monthlyPmiCents: monthlyPmi,
    removalMonth: removalIndex + 1,
    removalDateISO: removalRow.dateISO,
    removalDateLabel: monthLabelFromISO(removalRow.dateISO),
    monthsUntilRemoval: removalIndex,
    totalPmiCents: totalPmi,
  };
}

function monthLabelFromISO(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return `${MONTH_NAMES[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
}

/**
 * Recast (re-amortization) after a lump-sum principal payment: the
 * borrower pays `lumpSumCents` toward principal now and the lender
 * re-amortizes the smaller balance over the REMAINING term at the same
 * rate — the term does not restart. Returns the new payment, the
 * monthly saving, and the total-interest comparison (same
 * payment × months − balance convention as refinance).
 */
export function recast({ balanceCents, annualRatePct, remainingMonths, lumpSumCents }) {
  const balance = toCents(balanceCents, 'balanceCents');
  if (balance <= 0) throw new RangeError(`balanceCents must be > 0, got ${balanceCents}`);
  const rem = Number(remainingMonths);
  if (!Number.isInteger(rem) || rem < 1) {
    throw new RangeError(`remainingMonths must be a positive integer, got ${remainingMonths}`);
  }
  const lump = toNonNegativeCents(lumpSumCents ?? 0, 'lumpSumCents');
  if (lump >= balance) {
    throw new RangeError(`lumpSumCents must be less than balanceCents, got ${lumpSumCents}`);
  }
  const rate = clampRate(annualRatePct);
  const oldPayment = monthlyPayment(balance, rate, rem);
  const newBalance = balance - lump;
  const newPayment = monthlyPayment(newBalance, rate, rem);
  const totalInterestBefore = oldPayment * rem - balance;
  const totalInterestAfter = newPayment * rem - newBalance;
  return {
    newBalanceCents: newBalance,
    oldPaymentCents: oldPayment,
    newPaymentCents: newPayment,
    monthlySavingsCents: oldPayment - newPayment,
    totalInterestBeforeCents: totalInterestBefore,
    totalInterestAfterCents: totalInterestAfter,
    interestSavedCents: totalInterestBefore - totalInterestAfter,
  };
}

/**
 * Closing costs + cash to close. `items` is a list of { name,
 * amountCents } line items (lender fees, appraisal, title, recording,
 * prepaid escrow — whatever the lender's estimate lists). Cash to close
 * is down payment + closing costs − seller credits (credits never make
 * cash to close negative in the result — a negative result is clamped
 * to 0 and reported as-is would mislead; the caller shows the raw
 * credits separately). All amounts in cents.
 */
export function closingCostEstimate({ items, downPaymentCents, sellerCreditsCents = 0 }) {
  if (!Array.isArray(items)) throw new RangeError('items must be an array');
  let closing = 0;
  const lines = items.map((item, i) => {
    if (!item || typeof item !== 'object') throw new RangeError(`items[${i}] must be an object`);
    const amount = toNonNegativeCents(item.amountCents ?? 0, `items[${i}].amountCents`);
    closing += amount;
    return { name: String(item.name ?? `Item ${i + 1}`), amountCents: amount };
  });
  const down = toNonNegativeCents(downPaymentCents ?? 0, 'downPaymentCents');
  const credits = toNonNegativeCents(sellerCreditsCents ?? 0, 'sellerCreditsCents');
  return {
    items: lines,
    closingCostsCents: closing,
    downPaymentCents: down,
    sellerCreditsCents: credits,
    cashToCloseCents: Math.max(0, down + closing - credits),
  };
}

/**
 * Property-tax increase simulator. The P&I payment does not change —
 * only escrow does — so the impact is exactly the tax change spread
 * over 12 months. Returns the old and new monthly escrow, the old and
 * new total monthly payment (P&I + escrow + PMI), and the monthly and
 * annual increase.
 */
export function taxIncreaseImpact({
  taxAnnualCents, insuranceAnnualCents, pmiMonthlyCents = 0,
  piMonthlyCents, newTaxAnnualCents,
}) {
  const tax = toNonNegativeCents(taxAnnualCents ?? 0, 'taxAnnualCents');
  const insurance = toNonNegativeCents(insuranceAnnualCents ?? 0, 'insuranceAnnualCents');
  const pmi = toNonNegativeCents(pmiMonthlyCents ?? 0, 'pmiMonthlyCents');
  const pi = toCents(piMonthlyCents, 'piMonthlyCents');
  if (pi < 0) throw new RangeError(`piMonthlyCents must be >= 0, got ${piMonthlyCents}`);
  const newTax = toNonNegativeCents(newTaxAnnualCents, 'newTaxAnnualCents');
  const oldEscrow = roundHalfAwayFromZero((tax + insurance) / 12);
  const newEscrow = roundHalfAwayFromZero((newTax + insurance) / 12);
  const oldTotal = pi + oldEscrow + pmi;
  const newTotal = pi + newEscrow + pmi;
  return {
    oldEscrowMonthlyCents: oldEscrow,
    newEscrowMonthlyCents: newEscrow,
    oldTotalMonthlyCents: oldTotal,
    newTotalMonthlyCents: newTotal,
    monthlyIncreaseCents: newTotal - oldTotal,
    annualIncreaseCents: (newTotal - oldTotal) * 12,
  };
}
