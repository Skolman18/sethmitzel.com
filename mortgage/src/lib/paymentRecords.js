// Phase 8 — Actual Payment Tracking: UI payment records <-> engine
// records <-> the Phase 2 `payment_records` table.
//
// A payment record is a stored FACT about what actually happened —
// never an overwrite of a scheduled row. The engine (buildSchedule)
// owns the scheduled side; this lib owns the shape the UI edits and
// the mapping to the database row.
//
// UI shape (dollars, kept in App inputs as `payments`):
//   { id, scheduledPaymentNumber (int >= 1, or null for an unscheduled
//     extra payment), actualDate 'YYYY-MM-DD', principal, interest,
//     escrow (escrow + PMI combined — the table has one escrow column),
//     extra, lateFees, verifiedBalance (dollars, or null — a balance
//     taken from a statement), notes }
// The total amount paid is DERIVED (principal + interest + escrow +
// extra + lateFees), never typed separately, so the total can never
// disagree with its splits.
//
// DB shape (payment_records, per migration
// 20261208120000_tables.sql — no new migration needed; every column
// this phase needs already exists, including verified_balance_cents
// and the scheduled_payment_number check):
//   { mortgage_id, scheduled_payment_number, actual_payment_date,
//     principal_cents, interest_cents, escrow_cents, extra_cents,
//     late_fees_cents, verified_balance_cents (null when none),
//     notes }
// No uniqueness on scheduled_payment_number: a scheduled payment can
// legitimately be split across two actual payments, and the UI keeps
// at most one record per scheduled payment only as a display choice —
// the engine sums however many match.

import { dollarsToCents, centsToDollars } from '../components/format.js';
import { isValidISODate } from './extraPlan.js';

export const MAX_PAYMENT_RECORDS = 500;
export const MAX_PAYMENT_NOTES_LENGTH = 500;

let recordCounter = 0;
function nextId() {
  recordCounter += 1;
  return `payment-${Date.now()}-${recordCounter}`;
}

/** A fresh record id (unique within the session). */
export function newPaymentRecordId() {
  return nextId();
}

function clampAmount(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(n, 100_000_000);
}

function sanitizeOne(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const date = typeof raw.actualDate === 'string' && isValidISODate(raw.actualDate) ? raw.actualDate : null;
  if (date === null) return null;
  const n = raw.scheduledPaymentNumber;
  const scheduledPaymentNumber =
    n === null || n === undefined ? null : Number.isInteger(n) && n >= 1 && n <= 600 ? n : null;
  // A bad scheduled number drops the LINK, not the record: the money
  // was still paid, so it survives as an unscheduled extra payment.
  // (A record with no valid date is dropped entirely — without a date
  // it cannot be placed in the ledger.)
  const verified =
    raw.verifiedBalance === null || raw.verifiedBalance === undefined
      ? null
      : clampAmount(raw.verifiedBalance, null);
  return {
    id: typeof raw.id === 'string' && raw.id !== '' ? raw.id : nextId(),
    scheduledPaymentNumber,
    actualDate: date,
    principal: clampAmount(raw.principal),
    interest: clampAmount(raw.interest),
    escrow: clampAmount(raw.escrow),
    extra: clampAmount(raw.extra),
    lateFees: clampAmount(raw.lateFees),
    verifiedBalance: verified === null ? null : verified,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, MAX_PAYMENT_NOTES_LENGTH) : '',
  };
}

/**
 * Whole-array sanitize: a corrupt entry is dropped, never half-loaded;
 * a non-array falls back to no records. Capped at 500 records.
 */
export function sanitizePaymentRecords(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const entry of raw.slice(0, MAX_PAYMENT_RECORDS)) {
    const clean = sanitizeOne(entry);
    if (clean) out.push(clean);
  }
  return out;
}

/** Total cash paid for one UI record (dollars) — the sum of its splits. */
export function paymentRecordTotal(record) {
  if (!record || typeof record !== 'object') return 0;
  return (
    (Number(record.principal) || 0)
    + (Number(record.interest) || 0)
    + (Number(record.escrow) || 0)
    + (Number(record.extra) || 0)
    + (Number(record.lateFees) || 0)
  );
}

/**
 * Prefill a record for a scheduled payment from the schedule's own
 * row: principal, interest, and escrow+PMI as the escrow split, dated
 * on the due date. Marking a payment paid with this prefill and
 * changing nothing is exactly "paid the scheduled amounts on the
 * scheduled dates" — the reconciliation case the engine test pins.
 */
export function makeRecordFromScheduled({ scheduledPaymentNumber, dueDateISO, scheduledRow }) {
  return {
    id: nextId(),
    scheduledPaymentNumber,
    actualDate: dueDateISO,
    principal: centsToDollars(scheduledRow.principalCents),
    interest: centsToDollars(scheduledRow.interestCents),
    escrow: centsToDollars(scheduledRow.escrowCents + scheduledRow.pmiCents),
    extra: centsToDollars(scheduledRow.extraCents),
    lateFees: 0,
    verifiedBalance: null,
    notes: '',
  };
}

/** Prefill an unscheduled extra payment (principal only, dated today). */
export function makeUnscheduledExtraRecord(amount, actualDateISO) {
  return {
    id: nextId(),
    scheduledPaymentNumber: null,
    actualDate: actualDateISO,
    principal: 0,
    interest: 0,
    escrow: 0,
    extra: clampAmount(amount),
    lateFees: 0,
    verifiedBalance: null,
    notes: '',
  };
}

/** UI record (dollars) -> engine record (integer cents). */
export function paymentRecordToEngine(record) {
  return {
    scheduledPaymentNumber: record.scheduledPaymentNumber ?? null,
    actualDateISO: record.actualDate,
    principalCents: dollarsToCents(record.principal),
    interestCents: dollarsToCents(record.interest),
    escrowCents: dollarsToCents(record.escrow),
    extraCents: dollarsToCents(record.extra),
    lateFeesCents: dollarsToCents(record.lateFees),
    verifiedBalanceCents:
      record.verifiedBalance === null || record.verifiedBalance === undefined
        ? null
        : dollarsToCents(record.verifiedBalance),
    notes: record.notes ?? '',
  };
}

/** UI record (dollars) -> payment_records DB row (integer cents). */
export function paymentRecordToDbRow(mortgageId, record) {
  const engine = paymentRecordToEngine(record);
  return {
    mortgage_id: mortgageId,
    scheduled_payment_number: engine.scheduledPaymentNumber,
    actual_payment_date: engine.actualDateISO,
    principal_cents: engine.principalCents,
    interest_cents: engine.interestCents,
    escrow_cents: engine.escrowCents,
    extra_cents: engine.extraCents,
    late_fees_cents: engine.lateFeesCents,
    verified_balance_cents: engine.verifiedBalanceCents,
    notes: engine.notes === '' ? null : engine.notes,
  };
}

/** payment_records DB row -> UI record (dollars). */
export function dbRowToPaymentRecord(row) {
  if (!row || typeof row !== 'object') return null;
  return sanitizeOne({
    id: row.id,
    scheduledPaymentNumber: row.scheduled_payment_number,
    actualDate: row.actual_payment_date,
    principal: centsToDollars(Number(row.principal_cents ?? 0)),
    interest: centsToDollars(Number(row.interest_cents ?? 0)),
    escrow: centsToDollars(Number(row.escrow_cents ?? 0)),
    extra: centsToDollars(Number(row.extra_cents ?? 0)),
    lateFees: centsToDollars(Number(row.late_fees_cents ?? 0)),
    verifiedBalance:
      row.verified_balance_cents === null || row.verified_balance_cents === undefined
        ? null
        : centsToDollars(Number(row.verified_balance_cents)),
    notes: row.notes ?? '',
  });
}

/** DB rows -> UI records (drops any row that fails sanitize). */
export function dbRowsToPaymentRecords(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map(dbRowToPaymentRecord).filter((r) => r !== null);
}

/** UI records -> payment_records DB rows for one mortgage. */
export function guestInputsToPaymentRows(mortgageId, inputs) {
  return (Array.isArray(inputs.payments) ? inputs.payments : []).map((record) =>
    paymentRecordToDbRow(mortgageId, record),
  );
}
