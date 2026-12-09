// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import {
  buildSchedule,
  actualPaymentSummary,
  dueDateForPayment,
  paymentHistoryToCsv,
  yearlyToCsv,
  PAYMENT_STATUS_LABELS,
} from '../src/engine/mortgage-engine.js';
import {
  sanitizePaymentRecords,
  makeRecordFromScheduled,
  makeUnscheduledExtraRecord,
  paymentRecordToEngine,
  paymentRecordToDbRow,
  dbRowToPaymentRecord,
  dbRowsToPaymentRecords,
  guestInputsToPaymentRows,
  paymentRecordTotal,
} from '../src/lib/paymentRecords.js';
import { loadUserMortgage, saveUserMortgage } from '../src/lib/mortgageApi.js';
import { importGuestState } from '../src/lib/importGuestState.js';

// Default loan: $340,000 at 6.625%, 30 yr, start Dec 8, 2026, first
// payment Jan 1, 2027. Payment 1: P&I $2,177.06, principal $299.97,
// interest $1,877.08, escrow $575.00, balance after $339,700.03.
// After 6 due payments (as of Jun 15, 2027): balance $338,175.13,
// scheduled principal paid $1,824.87, interest paid $11,237.47.
const BASE = {
  principalCents: 34000000,
  annualRatePct: 6.625,
  termYears: 30,
  taxAnnualCents: 510000,
  insuranceAnnualCents: 180000,
  pmiMonthlyCents: 0,
  homePriceCents: 42500000,
  startDate: '2026-12-08',
};
const FIRST_PAYMENT = '2027-01-01';
const AS_OF = '2027-06-15';

function schedule() {
  return buildSchedule(BASE);
}

function scheduledRecord(n, date, overrides = {}) {
  const row = schedule().monthly[n - 1];
  return {
    scheduledPaymentNumber: n,
    actualDateISO: date,
    principalCents: row.principalCents,
    interestCents: row.interestCents,
    escrowCents: row.escrowCents,
    extraCents: row.extraCents,
    lateFeesCents: 0,
    verifiedBalanceCents: null,
    ...overrides,
  };
}

describe('dueDateForPayment', () => {
  it('is the first payment date for payment 1 and steps monthly', () => {
    expect(dueDateForPayment('2027-01-01', 1)).toBe('2027-01-01');
    expect(dueDateForPayment('2027-01-01', 13)).toBe('2028-01-01');
    expect(dueDateForPayment('2027-01-01', 360)).toBe('2056-12-01');
  });

  it('clamps a day that overshoots the month (Jan 31 -> Feb 28)', () => {
    expect(dueDateForPayment('2027-01-31', 2)).toBe('2027-02-28');
    expect(dueDateForPayment('2027-01-31', 3)).toBe('2027-03-31');
  });

  it('throws on a bad date or payment number', () => {
    expect(() => dueDateForPayment('', 1)).toThrow(RangeError);
    expect(() => dueDateForPayment('2027-01-01', 0)).toThrow(RangeError);
  });
});

describe('actualPaymentSummary — reconciliation', () => {
  it('paying exactly the scheduled amounts on the scheduled dates reproduces the projected balance', () => {
    const sched = schedule();
    const records = [1, 2, 3, 4, 5, 6].map((n) =>
      scheduledRecord(n, dueDateForPayment(FIRST_PAYMENT, n)),
    );
    const s = actualPaymentSummary({
      schedule: sched,
      records,
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(s.actualBalanceCents).toBe(33817513);
    expect(s.projectedBalanceCents).toBe(33817513);
    expect(s.differenceCents).toBe(0);
    expect(s.counts.paid).toBe(6);
    expect(s.counts.missed).toBe(0);
    expect(s.counts.upcoming).toBe(354);
    expect(s.actualPrincipalCents).toBe(182487);
    expect(s.scheduledPrincipalPaidCents).toBe(182487);
    expect(s.actualInterestCents).toBe(1123747);
    expect(s.payments[0].status).toBe('paid');
    expect(s.payments[0].actualBalanceCents).toBe(33970003);
  });

  it('a missed payment leaves the actual balance higher by exactly that month’s principal', () => {
    const sched = schedule();
    const records = [1, 2, 3, 4, 5].map((n) =>
      scheduledRecord(n, dueDateForPayment(FIRST_PAYMENT, n)),
    );
    const s = actualPaymentSummary({
      schedule: sched,
      records,
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(s.payments[5].status).toBe('missed');
    expect(s.counts.missed).toBe(1);
    expect(s.counts.overdue).toBe(1);
    // Month 6 principal is $308.35.
    expect(s.differenceCents).toBe(30835);
    expect(s.actualBalanceCents).toBe(33848348);
  });

  it('a partial payment is labeled partial and moves the balance by only what was paid', () => {
    const sched = schedule();
    const s = actualPaymentSummary({
      schedule: sched,
      records: [scheduledRecord(1, '2027-01-01', { principalCents: 15000 })],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(s.payments[0].status).toBe('partial');
    expect(s.actualBalanceCents).toBe(34000000 - 15000);
    expect(s.counts.partial).toBe(1);
  });

  it('a full payment after the due date is late; before it is early', () => {
    const sched = schedule();
    const late = actualPaymentSummary({
      schedule: sched,
      records: [scheduledRecord(1, '2027-01-15')],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(late.payments[0].status).toBe('late');
    expect(late.payments[0].timing).toBe('late');
    const early = actualPaymentSummary({
      schedule: sched,
      records: [scheduledRecord(1, '2026-12-20')],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(early.payments[0].status).toBe('early');
    expect(early.payments[0].timing).toBe('early');
  });

  it('a split payment (two records for one scheduled payment) sums to paid', () => {
    const sched = schedule();
    const row = sched.monthly[0];
    const half = {
      scheduledPaymentNumber: 1,
      actualDateISO: '2027-01-01',
      principalCents: Math.floor(row.principalCents / 2),
      interestCents: Math.floor(row.interestCents / 2),
      escrowCents: Math.floor(row.escrowCents / 2),
      extraCents: 0,
      lateFeesCents: 0,
      verifiedBalanceCents: null,
    };
    const rest = {
      ...half,
      principalCents: row.principalCents - half.principalCents,
      interestCents: row.interestCents - half.interestCents,
      escrowCents: row.escrowCents - half.escrowCents,
    };
    const s = actualPaymentSummary({
      schedule: sched,
      records: [half, rest],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(s.payments[0].status).toBe('paid');
    expect(s.payments[0].recordCount).toBe(2);
  });

  it('an unscheduled extra payment moves the actual balance but matches no scheduled row', () => {
    const sched = schedule();
    const s = actualPaymentSummary({
      schedule: sched,
      records: [
        scheduledRecord(1, '2027-01-01'),
        {
          scheduledPaymentNumber: null,
          actualDateISO: '2027-03-10',
          principalCents: 0,
          interestCents: 0,
          escrowCents: 0,
          extraCents: 500000,
          lateFeesCents: 0,
          verifiedBalanceCents: null,
        },
      ],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(s.unscheduledExtraCents).toBe(500000);
    expect(s.actualBalanceCents).toBe(33970003 - 500000);
    expect(s.counts.paid).toBe(1);
    expect(s.unscheduled).toHaveLength(1);
  });

  it('extra principal on a scheduled payment lowers the balance by the extra amount', () => {
    const sched = schedule();
    // Payment 1 + $1,000 extra, payments 2–6 missed: the actual
    // balance is ahead by the $1,000 extra but behind by the five
    // missed months' principal ($152,490) — net +$52,490 vs projected.
    const s = actualPaymentSummary({
      schedule: sched,
      records: [scheduledRecord(1, '2027-01-01', { extraCents: 100000 })],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(s.actualBalanceCents).toBe(33970003 - 100000);
    expect(s.differenceCents).toBe(52490);
    // All six due payments made, with $1,000 extra on the first: the
    // actual balance is exactly $1,000 ahead of projected.
    const all = actualPaymentSummary({
      schedule: sched,
      records: [1, 2, 3, 4, 5, 6].map((n) =>
        n === 1
          ? scheduledRecord(1, '2027-01-01', { extraCents: 100000 })
          : scheduledRecord(n, dueDateForPayment(FIRST_PAYMENT, n)),
      ),
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(all.differenceCents).toBe(-100000);
    expect(all.actualBalanceCents).toBe(33817513 - 100000);
  });

  it('late fees are recorded but never count toward the scheduled total', () => {
    const sched = schedule();
    // Principal + interest + escrow short by $25, with a $25 late fee
    // on top: still partial — the fee does not make the payment whole.
    const s = actualPaymentSummary({
      schedule: sched,
      records: [scheduledRecord(1, '2027-01-01', { principalCents: 29997 - 2500, lateFeesCents: 2500 })],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(s.payments[0].status).toBe('partial');
    expect(s.actualLateFeesCents).toBe(2500);
  });

  it('a verified (statement) balance is compared, never used as the balance', () => {
    const sched = schedule();
    const s = actualPaymentSummary({
      schedule: sched,
      records: [
        scheduledRecord(1, '2027-01-01', { verifiedBalanceCents: 33970003 }),
        scheduledRecord(2, '2027-02-01', { verifiedBalanceCents: 33940000 }),
      ],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    // Latest verified: $339,400.00 on Feb 1; computed on that date is
    // $339,398.40 (the schedule's month-2 balance).
    expect(s.verified.balanceCents).toBe(33940000);
    expect(s.verified.computedBalanceCents).toBe(33939840);
    expect(s.verified.differenceCents).toBe(160);
    // The headline balance still comes from the records, not the statement.
    expect(s.actualBalanceCents).toBe(33939840);
  });

  it('with no records, everything is upcoming or missed by the as-of date', () => {
    const sched = schedule();
    const s = actualPaymentSummary({
      schedule: sched,
      records: [],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    expect(s.counts.missed).toBe(6);
    expect(s.counts.upcoming).toBe(354);
    expect(s.actualBalanceCents).toBe(34000000);
    expect(s.projectedBalanceCents).toBe(33817513);
    expect(s.differenceCents).toBe(182487);
  });

  it('throws on a bad record instead of silently misreading it', () => {
    const sched = schedule();
    expect(() =>
      actualPaymentSummary({
        schedule: sched,
        records: [{ scheduledPaymentNumber: 1, actualDateISO: 'not-a-date', principalCents: 1 }],
        firstPaymentDateISO: FIRST_PAYMENT,
      }),
    ).toThrow(RangeError);
  });
});

describe('paymentHistoryToCsv / yearlyToCsv', () => {
  it('payment history CSV has one row per scheduled payment plus unscheduled extras', () => {
    const sched = schedule();
    const s = actualPaymentSummary({
      schedule: sched,
      records: [scheduledRecord(1, '2027-01-01')],
      firstPaymentDateISO: FIRST_PAYMENT,
      asOfDateISO: AS_OF,
    });
    const csv = paymentHistoryToCsv(s.payments, s.unscheduled);
    const lines = csv.split('\n');
    expect(lines[0]).toBe(
      'Payment #,Due date,Status,Actual date,Actual paid,Principal,Interest,Escrow,Extra,Late fees,Balance after',
    );
    expect(lines).toHaveLength(361);
    expect(lines[1]).toBe('1,2027-01-01,Paid,2027-01-01,2752.05,299.97,1877.08,575.00,,,339700.03');
    expect(lines[2].split(',')[2]).toBe('Missed');
    expect(lines[2].split(',')[10]).toBe('339700.03');
  });

  it('yearly CSV carries the schedule yearly rows', () => {
    const csv = yearlyToCsv(schedule().yearly);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('Year,Calendar year,Beginning balance,Principal,Interest,Extra,Housing,Total paid,Ending balance');
    expect(lines[1]).toBe('1,2026,340000.00,3711.03,22413.66,0.00,6900.00,33024.69,336288.97');
    expect(lines).toHaveLength(31);
  });

  it('status labels are plain English', () => {
    expect(PAYMENT_STATUS_LABELS.paid).toBe('Paid');
    expect(PAYMENT_STATUS_LABELS.partial).toBe('Partial');
    expect(PAYMENT_STATUS_LABELS.missed).toBe('Missed');
    expect(PAYMENT_STATUS_LABELS.late).toBe('Paid late');
    expect(PAYMENT_STATUS_LABELS.early).toBe('Paid early');
    expect(PAYMENT_STATUS_LABELS.upcoming).toBe('Upcoming');
  });
});

describe('paymentRecords lib', () => {
  it('sanitize drops a record with no valid date and unlinks a bad payment number', () => {
    const cleaned = sanitizePaymentRecords([
      { id: 'a', scheduledPaymentNumber: 1, actualDate: '2027-01-01', principal: 300, interest: 1877, escrow: 575, extra: 0, lateFees: 0, verifiedBalance: null, notes: '' },
      { scheduledPaymentNumber: 0, actualDate: '2027-02-01', principal: 100, interest: 0, escrow: 0, extra: 0, lateFees: 0 },
      { scheduledPaymentNumber: 2, actualDate: 'garbage', principal: 100 },
      { scheduledPaymentNumber: 3, actualDate: '2027-03-01', principal: -50, interest: 0, escrow: 0, extra: 0, lateFees: 0 },
    ]);
    expect(cleaned).toHaveLength(3);
    expect(cleaned[0].id).toBe('a');
    // Bad payment number: the money survives as an unscheduled extra.
    expect(cleaned[1].scheduledPaymentNumber).toBeNull();
    // Negative amounts clamp to 0, they do not drop the record.
    expect(cleaned[2].principal).toBe(0);
  });

  it('sanitize falls back to no records for a non-array', () => {
    expect(sanitizePaymentRecords(null)).toEqual([]);
    expect(sanitizePaymentRecords('nope')).toEqual([]);
  });

  it('makeRecordFromScheduled prefills the scheduled splits and totals the scheduled amount', () => {
    const sched = schedule();
    const record = makeRecordFromScheduled({
      scheduledPaymentNumber: 1,
      dueDateISO: '2027-01-01',
      scheduledRow: sched.monthly[0],
    });
    expect(record.principal).toBeCloseTo(299.97, 2);
    expect(record.interest).toBeCloseTo(1877.08, 2);
    expect(record.escrow).toBeCloseTo(575, 2);
    expect(paymentRecordTotal(record)).toBeCloseTo(2752.05, 2);
  });

  it('makeUnscheduledExtraRecord is principal-only extra', () => {
    const record = makeUnscheduledExtraRecord(5000, '2027-03-10');
    expect(record.scheduledPaymentNumber).toBeNull();
    expect(record.extra).toBe(5000);
    expect(record.principal).toBe(0);
  });

  it('DB mapping round-trips through payment_records columns', () => {
    const ui = {
      id: 'r1',
      scheduledPaymentNumber: 2,
      actualDate: '2027-02-01',
      principal: 301.62,
      interest: 1875.44,
      escrow: 575,
      extra: 100,
      lateFees: 25,
      verifiedBalance: 339398.4,
      notes: 'paid online',
    };
    const row = paymentRecordToDbRow('mortgage-1', ui);
    expect(row).toEqual({
      mortgage_id: 'mortgage-1',
      scheduled_payment_number: 2,
      actual_payment_date: '2027-02-01',
      principal_cents: 30162,
      interest_cents: 187544,
      escrow_cents: 57500,
      extra_cents: 10000,
      late_fees_cents: 2500,
      verified_balance_cents: 33939840,
      notes: 'paid online',
    });
    const back = dbRowToPaymentRecord({ id: 'r1', ...row });
    expect(back.scheduledPaymentNumber).toBe(2);
    expect(back.actualDate).toBe('2027-02-01');
    expect(back.principal).toBeCloseTo(301.62, 2);
    expect(back.verifiedBalance).toBeCloseTo(339398.4, 2);
    expect(back.notes).toBe('paid online');
    expect(dbRowsToPaymentRecords([row, null])).toHaveLength(1);
  });

  it('engine conversion keeps cents exact', () => {
    const engine = paymentRecordToEngine({
      scheduledPaymentNumber: 1,
      actualDate: '2027-01-01',
      principal: 299.97,
      interest: 1877.08,
      escrow: 575,
      extra: 0,
      lateFees: 0,
      verifiedBalance: null,
      notes: '',
    });
    expect(engine.principalCents).toBe(29997);
    expect(engine.actualDateISO).toBe('2027-01-01');
  });

  it('guestInputsToPaymentRows maps the whole list for one mortgage', () => {
    const rows = guestInputsToPaymentRows('m-1', {
      payments: [{ scheduledPaymentNumber: 1, actualDate: '2027-01-01', principal: 1, interest: 2, escrow: 3, extra: 4, lateFees: 5, verifiedBalance: null, notes: '' }],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].mortgage_id).toBe('m-1');
    expect(rows[0].principal_cents).toBe(100);
    expect(guestInputsToPaymentRows('m-1', {})).toEqual([]);
  });
});

// Minimal chainable Supabase query mock (same shape as
// mortgageApi.test.js): .select().eq().eq().order().limit() resolves
// to canned rows; inserts/updates/deletes record their calls.
function mockClient({ mortgages = [], rules = [], values = [], scenarios = [], payments = [] } = {}) {
  const calls = [];
  const terminal = (result) => ({
    single: async () => result,
    then: (resolve) => resolve(result),
  });
  const from = (table) => {
    const rowsFor = () =>
      table === 'mortgages'
        ? mortgages
        : table === 'extra_payment_rules'
          ? rules
          : table === 'scenarios'
            ? scenarios
            : table === 'payment_records'
              ? payments
              : values;
    const q = {
      then: (resolve) => resolve({ data: rowsFor(), error: null }),
      select: () => q,
      insert: (row) => {
        calls.push({ table, op: 'insert', row });
        return { select: () => ({ single: async () => ({ data: { id: 'mortgage-1' }, error: null }) }) };
      },
      update: (row) => {
        calls.push({ table, op: 'update', row });
        return { eq: () => ({ eq: async () => ({ data: null, error: null }) }) };
      },
      delete: () => {
        calls.push({ table, op: 'delete' });
        return { eq: async () => ({ data: null, error: null }) };
      },
      eq: () => q,
      order: () => q,
      limit: () => Promise.resolve({ data: rowsFor(), error: null }),
    };
    return q;
  };
  return { client: { from }, calls };
}

const DEFAULTS = {
  price: 425000,
  down: 85000,
  rate: 6.625,
  term: 30,
  tax: 5100,
  insurance: 1800,
  pmi: 112,
  extra: 0,
  armEnabled: false,
  armRate: 5.875,
  armFixed: 5,
  armInterval: 12,
  armChange: 0.25,
  armCap: 11.875,
  startDate: '2026-12-08',
  firstPaymentDate: '2027-01-01',
  homeValue: 425000,
  extraRules: [],
  appreciationRate: 3,
  appreciationPerYear: {},
  scenarios: [],
  payments: [],
};

const ROW = {
  id: 'mortgage-1',
  purchase_price_cents: 42500000,
  down_payment_cents: 8500000,
  annual_rate: 6.625,
  term_years: 30,
  start_date: '2026-12-08',
  first_payment_date: '2027-01-01',
  annual_tax_cents: 510000,
  annual_insurance_cents: 180000,
  monthly_pmi_cents: 0,
};

const PAYMENT_ROW = {
  id: 'payment-1',
  mortgage_id: 'mortgage-1',
  scheduled_payment_number: 1,
  actual_payment_date: '2027-01-01',
  principal_cents: 29997,
  interest_cents: 187708,
  escrow_cents: 57500,
  extra_cents: 0,
  late_fees_cents: 0,
  verified_balance_cents: null,
  notes: null,
};

describe('mortgageApi — payment_records (mocked)', () => {
  it('load returns the saved payment records with the mortgage', async () => {
    const { client } = mockClient({ mortgages: [ROW], payments: [PAYMENT_ROW] });
    const loaded = await loadUserMortgage(client, 'user-1', DEFAULTS);
    expect(loaded.mortgageId).toBe('mortgage-1');
    expect(loaded.inputs.payments).toHaveLength(1);
    expect(loaded.inputs.payments[0].scheduledPaymentNumber).toBe(1);
    expect(loaded.inputs.payments[0].principal).toBeCloseTo(299.97, 2);
    expect(loaded.inputs.payments[0].actualDate).toBe('2027-01-01');
  });

  it('load with no payment rows gives an empty list, not a crash', async () => {
    const { client } = mockClient({ mortgages: [ROW], payments: [] });
    const loaded = await loadUserMortgage(client, 'user-1', DEFAULTS);
    expect(loaded.inputs.payments).toEqual([]);
  });

  it('save replaces the payment records wholesale (delete + insert)', async () => {
    const { client, calls } = mockClient({ mortgages: [ROW] });
    const inputs = {
      ...DEFAULTS,
      payments: [
        {
          id: 'p1',
          scheduledPaymentNumber: 1,
          actualDate: '2027-01-01',
          principal: 299.97,
          interest: 1877.08,
          escrow: 575,
          extra: 0,
          lateFees: 0,
          verifiedBalance: null,
          notes: '',
        },
      ],
    };
    const id = await saveUserMortgage(client, 'user-1', inputs, 'mortgage-1');
    expect(id).toBe('mortgage-1');
    const paymentCalls = calls.filter((c) => c.table === 'payment_records');
    expect(paymentCalls.some((c) => c.op === 'delete')).toBe(true);
    const inserts = paymentCalls.filter((c) => c.op === 'insert');
    expect(inserts).toHaveLength(1);
    expect(inserts[0].row.principal_cents).toBe(29997);
    expect(inserts[0].row.actual_payment_date).toBe('2027-01-01');
  });
});

describe('importGuestState — payment records (mocked)', () => {
  it('imports the guest payment records with the new mortgage', async () => {
    const { client, calls } = mockClient({});
    const inputs = {
      ...DEFAULTS,
      payments: [
        {
          id: 'p1',
          scheduledPaymentNumber: 1,
          actualDate: '2027-01-01',
          principal: 299.97,
          interest: 1877.08,
          escrow: 575,
          extra: 0,
          lateFees: 0,
          verifiedBalance: null,
          notes: '',
        },
        {
          id: 'p2',
          scheduledPaymentNumber: null,
          actualDate: '2027-03-10',
          principal: 0,
          interest: 0,
          escrow: 0,
          extra: 5000,
          lateFees: 0,
          verifiedBalance: null,
          notes: '',
        },
      ],
    };
    const id = await importGuestState(client, 'user-1', inputs);
    expect(id).toBe('mortgage-1');
    const inserts = calls.filter((c) => c.table === 'payment_records' && c.op === 'insert');
    expect(inserts).toHaveLength(2);
    expect(inserts[0].row.scheduled_payment_number).toBe(1);
    expect(inserts[1].row.scheduled_payment_number).toBeNull();
    expect(inserts[1].row.extra_cents).toBe(500000);
  });
});
