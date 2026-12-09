import { useMemo, useState } from 'react';
import {
  actualPaymentSummary,
  PAYMENT_STATUS_LABELS,
  paymentHistoryToCsv,
  scheduleToCsv,
  yearlyToCsv,
  scenarioComparison,
} from '../engine/mortgage-engine.js';
import { isValidISODate } from '../lib/extraPlan.js';
import {
  makeRecordFromScheduled,
  paymentRecordToEngine,
  paymentRecordTotal,
  newPaymentRecordId,
} from '../lib/paymentRecords.js';
import {
  baseAsScenario,
  scenarioToEngineInput,
  scenarioToEngineRules,
  validateScenario,
} from '../lib/scenarios.js';
import { dollarsToCents, formatMoney, formatMoneyCents, formatMonthLabel } from './format.js';
import { Field } from './Field.jsx';
import { MoneyInput } from './MoneyInput.jsx';

/**
 * Phase 8 — Payments & Reports: actual payment tracking + reports &
 * exports. The last tab; after this phase every tab is live.
 *
 * Payment history: the schedule (engine) is the plan; the records
 * (props.records, dollars) are stored facts. Marking a payment paid
 * prefills the scheduled splits on the due date — changing nothing
 * is exactly "paid the scheduled amounts on the scheduled dates",
 * which the engine test pins to reproduce the projected balance.
 * Partial / missed / late / early are derived labels, never typed:
 * the table shows what the records say against the schedule.
 *
 * Reports & exports: CSV for the schedule (reused from Phase 3), the
 * payment history, and the yearly breakdown; an Excel workbook
 * (SheetJS, lazy-imported so the first paint never pays for it);
 * and a printable report (overview, payment summary, yearly table,
 * equity, payoff timeline) via the browser's Print → Save as PDF.
 *
 * Typing guard (Dec 8, 2026, commit 43da7c2): the summary engine call
 * is gated on `invalid` and on a valid first payment date, with a
 * try/catch fallback to the empty state. The record editor validates
 * its date and amounts on Save and shows an error — it never hands a
 * half-typed value to the engine. Clearing a MoneyInput yields 0,
 * which the save validation rejects with a message.
 *
 * Props: { schedule, firstPaymentDate, invalid, records,
 *   onRecordsChange, loanCents, homeValueCents, yearlyRows,
 *   scenarios, base (full calculator inputs, for the scenarios sheet),
 *   monthlyPiCents, escrowMonthlyCents, pmiMonthlyCents }.
 */

const FILTERS = [
  { id: 'all', label: 'All payments' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'paid', label: 'Paid' },
  { id: 'partial', label: 'Partial' },
  { id: 'late', label: 'Paid late' },
  { id: 'early', label: 'Paid early' },
];

function filterMatches(filter, status) {
  if (filter === 'all') return true;
  if (filter === 'overdue') return status === 'missed';
  if (filter === 'paid') return status === 'paid' || status === 'late' || status === 'early';
  return status === filter;
}

function downloadText(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function emptyForm(scheduledPaymentNumber, dueDateISO, scheduledRow) {
  if (scheduledPaymentNumber === null) {
    return {
      scheduledPaymentNumber: null,
      actualDate: new Date().toISOString().slice(0, 10),
      principal: 0,
      interest: 0,
      escrow: 0,
      extra: 0,
      lateFees: 0,
      verifiedBalance: null,
      hasVerified: false,
      notes: '',
    };
  }
  const prefill = makeRecordFromScheduled({ scheduledPaymentNumber, dueDateISO, scheduledRow });
  return { ...prefill, hasVerified: false };
}

export function PaymentsReports({
  schedule,
  firstPaymentDate,
  invalid,
  records,
  onRecordsChange,
  loanCents,
  homeValueCents,
  yearlyRows,
  scenarios,
  base,
  monthlyPiCents,
  escrowMonthlyCents,
  pmiMonthlyCents,
}) {
  const [filter, setFilter] = useState('all');
  const [showCount, setShowCount] = useState(60);
  // editing: null, or { payment (summary row) | null, form, error }
  const [editing, setEditing] = useState(null);
  const [excelStatus, setExcelStatus] = useState(''); // '' | 'loading' | 'done' | 'error'

  const summary = useMemo(() => {
    if (invalid || !schedule || !isValidISODate(firstPaymentDate)) return null;
    try {
      return actualPaymentSummary({
        schedule,
        records: (records ?? []).map(paymentRecordToEngine),
        firstPaymentDateISO: firstPaymentDate,
        originalPrincipalCents: loanCents,
      });
    } catch {
      return null;
    }
  }, [invalid, schedule, records, firstPaymentDate, loanCents]);

  if (invalid || !summary) {
    return (
      <section className="panel payments-panel" data-testid="payments-reports">
        <div className="empty-state" data-testid="status-payments-empty">
          Enter a valid home price and down payment to track payments and build reports.
        </div>
      </section>
    );
  }

  const visible = summary.payments.filter((row) => filterMatches(filter, row.status));
  const shown = visible.slice(0, showCount);
  const diff = summary.differenceCents;
  const diffLabel =
    diff === 0
      ? 'On track — actual matches projected'
      : diff > 0
        ? `${formatMoneyCents(diff)} behind projected`
        : `${formatMoneyCents(-diff)} ahead of projected`;

  const startEdit = (paymentRow) => {
    const existing = (records ?? []).find(
      (r) => r.scheduledPaymentNumber === paymentRow.n,
    );
    const scheduledRow = schedule.monthly[paymentRow.n - 1];
    const base = emptyForm(paymentRow.n, paymentRow.dueDateISO, scheduledRow);
    setEditing({
      payment: paymentRow,
      existingId: existing ? existing.id : null,
      form: existing
        ? {
            ...existing,
            hasVerified: existing.verifiedBalance !== null && existing.verifiedBalance !== undefined,
          }
        : base,
      error: null,
    });
  };

  const startExtra = () => {
    setEditing({ payment: null, existingId: null, form: emptyForm(null), error: null });
  };

  const saveEdit = () => {
    const form = editing.form;
    if (!isValidISODate(form.actualDate)) {
      setEditing({ ...editing, error: 'Enter a valid payment date.' });
      return;
    }
    const total = paymentRecordTotal(form);
    if (total <= 0) {
      setEditing({ ...editing, error: 'Enter an amount greater than zero — principal, interest, escrow, extra, or late fees.' });
      return;
    }
    const record = {
      id: editing.existingId ?? newPaymentRecordId(),
      scheduledPaymentNumber: form.scheduledPaymentNumber ?? null,
      actualDate: form.actualDate,
      principal: form.principal,
      interest: form.interest,
      escrow: form.escrow,
      extra: form.extra,
      lateFees: form.lateFees,
      verifiedBalance: form.hasVerified ? form.verifiedBalance ?? 0 : null,
      notes: form.notes ?? '',
    };
    const rest = (records ?? []).filter((r) => r.id !== record.id);
    // One record per scheduled payment in the UI: saving replaces the
    // existing record for that payment (the engine would sum splits,
    // but a single edited record is the plain reading of the table).
    const deduped = editing.payment
      ? rest.filter((r) => r.scheduledPaymentNumber !== editing.payment.n)
      : rest;
    onRecordsChange([...deduped, record]);
    setEditing(null);
  };

  const deleteRecord = (paymentRow) => {
    onRecordsChange(
      (records ?? []).filter((r) => r.scheduledPaymentNumber !== paymentRow.n),
    );
  };

  const markPaid = (paymentRow) => {
    const scheduledRow = schedule.monthly[paymentRow.n - 1];
    const record = makeRecordFromScheduled({
      scheduledPaymentNumber: paymentRow.n,
      dueDateISO: paymentRow.dueDateISO,
      scheduledRow,
    });
    const rest = (records ?? []).filter((r) => r.scheduledPaymentNumber !== paymentRow.n);
    onRecordsChange([...rest, record]);
  };

  const exportScheduleCsv = () => downloadText('mortgage-schedule.csv', scheduleToCsv(schedule.monthly), 'text/csv;charset=utf-8');
  const exportPaymentsCsv = () =>
    downloadText(
      'mortgage-payment-history.csv',
      paymentHistoryToCsv(summary.payments, summary.unscheduled),
      'text/csv;charset=utf-8',
    );
  const exportYearlyCsv = () => {
    if (!yearlyRows || yearlyRows.length === 0) return;
    downloadText('mortgage-yearly-breakdown.csv', yearlyToCsv(yearlyRows), 'text/csv;charset=utf-8');
  };

  const exportExcel = async () => {
    setExcelStatus('loading');
    try {
      // Lazy import: the SheetJS library is only fetched when the user
      // asks for an Excel file, so the first paint never pays for it.
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      const money = (cents) => (cents ?? 0) / 100;
      const overview = [
        ['Mortgage report', ''],
        ['Starting loan amount', money(loanCents)],
        ['Current balance (actual)', money(summary.actualBalanceCents)],
        ['Current balance (projected)', money(summary.projectedBalanceCents)],
        ['Actual vs projected', money(summary.differenceCents)],
        ['Monthly P&I', money(monthlyPiCents)],
        ['Monthly escrow', money(escrowMonthlyCents)],
        ['Monthly PMI', money(pmiMonthlyCents)],
        ['Estimated home value', money(homeValueCents)],
        ['Equity (actual balance)', money(homeValueCents - summary.actualBalanceCents)],
        ['Estimated payoff', schedule.payoffDateLabel],
        ['Payments recorded', summary.totalRecords],
        ['Principal paid (actual)', money(summary.actualPrincipalCents)],
        ['Interest paid (actual)', money(summary.actualInterestCents)],
        ['Extra principal paid (actual)', money(summary.actualExtraCents)],
        ['Late fees paid', money(summary.actualLateFeesCents)],
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(overview), 'Overview');
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.aoa_to_sheet([
          ['Payment #', 'Date', 'Payment', 'Principal', 'Interest', 'Extra', 'Balance'],
          ...schedule.monthly.map((r) => [
            r.n, r.dateISO, money(r.paymentCents), money(r.principalCents), money(r.interestCents), money(r.extraCents), money(r.balanceCents),
          ]),
        ]),
        'Schedule',
      );
      if (yearlyRows && yearlyRows.length > 0) {
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.aoa_to_sheet([
            ['Year', 'Calendar year', 'Beginning balance', 'Principal', 'Interest', 'Extra', 'Housing', 'Total paid', 'Ending balance', 'Estimated home value', 'Equity'],
            ...yearlyRows.map((r) => [
              r.yearIndex, r.year, money(r.beginningCents), money(r.principalCents), money(r.interestCents), money(r.extraCents), money(r.housingCents), money(r.paidCents), money(r.endingCents), money(r.estimatedHomeValueCents), money(r.equityCents),
            ]),
          ]),
          'Yearly',
        );
      }
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.aoa_to_sheet([
          ['Payment #', 'Due date', 'Status', 'Actual date', 'Actual paid', 'Principal', 'Interest', 'Escrow', 'Extra', 'Late fees', 'Balance after'],
          ...summary.payments.map((r) => [
            r.n, r.dueDateISO, PAYMENT_STATUS_LABELS[r.status] ?? r.status, r.actualDateISO ?? '',
            money(r.actualTotalCents), money(r.actualPrincipalCents), money(r.actualInterestCents),
            money(r.actualEscrowCents), money(r.actualExtraCents), money(r.actualLateFeesCents), money(r.actualBalanceCents),
          ]),
        ]),
        'Payment history',
      );
      if (Array.isArray(scenarios) && scenarios.length > 0 && base) {
        try {
          // Same comparison shape as the Scenarios tab, so the sheet
          // agrees with it; one bad scenario is skipped, never fatal.
          const baseScn = baseAsScenario(base);
          const cmpInput = {
            ...scenarioToEngineInput(baseScn, base.startDate),
            extraRules: scenarioToEngineRules(baseScn, base.startDate),
          };
          const toEntry = (scn) => ({
            name: scn.name,
            overrides: scenarioToEngineInput(scn, base.startDate),
            extraRules: scenarioToEngineRules(scn, base.startDate),
            homeValueCents: dollarsToCents(Number(scn.price)),
            appreciationPct: scn.appreciationRate,
            appreciationByYear: scn.appreciationPerYear,
          });
          const compared = scenarioComparison(
            cmpInput,
            scenarios.filter((s) => validateScenario(s) === null).map(toEntry),
            {
              homeValueCents: Math.max(1, dollarsToCents(base.homeValue)),
              appreciationPct: Number.isFinite(base.appreciationRate) ? base.appreciationRate : 0,
              appreciationByYear: base.appreciationPerYear,
              compareYear: 5,
            },
          );
          XLSX.utils.book_append_sheet(
            wb,
            XLSX.utils.aoa_to_sheet([
              ['Scenario', 'Monthly P&I', 'Monthly total', 'Total interest', 'Interest saved', 'Extra contributed', 'Payoff', 'Balance at year 5', 'Equity at year 5'],
              ...compared.map((c) => [
                c.name, money(c.monthlyPaymentCents), money(c.monthlyTotalCents), money(c.totalInterestCents),
                money(c.interestSavedCents), money(c.extraContributedCents), c.payoffDateLabel,
                money(c.balanceAtYearCents), money(c.equityAtYearCents),
              ]),
            ]),
            'Scenarios',
          );
        } catch {
          // A scenario that fails to compare is left out of the
          // workbook rather than failing the whole export.
        }
      }
      XLSX.writeFile(wb, 'mortgage-report.xlsx');
      setExcelStatus('done');
    } catch {
      setExcelStatus('error');
    }
  };

  const setForm = (key, value) => setEditing({ ...editing, form: { ...editing.form, [key]: value }, error: null });
  const formTotal = editing ? paymentRecordTotal(editing.form) : 0;

  return (
    <section className="panel payments-panel" data-testid="payments-reports">
      <div className="metric-heading">
        <h2>Payments &amp; Reports</h2>
        <span>What actually happened, against the schedule</span>
      </div>
      <p className="scenario-intro">
        The schedule is the plan; your records are the facts. Mark a payment paid when you make it, edit it when
        the amounts differ, and the actual balance moves with what you really paid — never the other way round.
        Projected figures assume your extra-payment plan is followed.
      </p>

      <div className="metric-grid">
        <div className="metric-item">
          <div className="metric-label">Current balance (actual)</div>
          <div className="metric-value" data-testid="value-payments-actual-balance">
            {formatMoneyCents(summary.actualBalanceCents)}
          </div>
          <div className="metric-sub">
            {summary.totalRecords} payment{summary.totalRecords === 1 ? '' : 's'} recorded
          </div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Current balance (projected)</div>
          <div className="metric-value" data-testid="value-payments-projected-balance">
            {formatMoneyCents(summary.projectedBalanceCents)}
          </div>
          <div className="metric-sub">
            After {summary.paymentsMade} of {schedule.payoffMonths} scheduled payments due
          </div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Actual vs projected</div>
          <div className="metric-value" data-testid="value-payments-difference">
            {diff === 0 ? '$0' : formatMoneyCents(diff)}
          </div>
          <div className="metric-sub" data-testid="text-payments-difference">{diffLabel}</div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Principal paid (actual)</div>
          <div className="metric-value" data-testid="value-payments-principal-paid">
            {formatMoneyCents(summary.actualPrincipalCents + summary.actualExtraCents)}
          </div>
          <div className="metric-sub">
            Scheduled to date {formatMoneyCents(summary.scheduledPrincipalPaidCents)} · interest paid{' '}
            {formatMoneyCents(summary.actualInterestCents)}
          </div>
        </div>
      </div>

      <div className="scenario-notice" data-testid="text-payments-counts">
        Paid {summary.counts.paid + summary.counts.late + summary.counts.early} · Partial {summary.counts.partial} ·{' '}
        Missed {summary.counts.missed} · Upcoming {summary.counts.upcoming}
        {summary.verified ? (
          <>
            {' '}· Statement balance {formatMoneyCents(summary.verified.balanceCents)} on{' '}
            {formatMonthLabel(summary.verified.dateISO)} —{' '}
            {summary.verified.differenceCents === 0
              ? 'matches the actual balance exactly'
              : `${formatMoneyCents(Math.abs(summary.verified.differenceCents))} ${
                summary.verified.differenceCents > 0 ? 'above' : 'below'
              } the actual balance on that date`}
          </>
        ) : null}
      </div>

      <div className="payments-toolbar">
        <div className="schedule-control">
          <label htmlFor="payments-filter" className="field-hint">
            Show
          </label>
          <select
            id="payments-filter"
            data-testid="select-payments-filter"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setShowCount(60);
            }}
          >
            {FILTERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <div className="schedule-control">
          <button type="button" className="auth-btn auth-btn-small" onClick={startExtra} data-testid="button-record-extra">
            Record an extra payment
          </button>
        </div>
      </div>

      {editing ? (
        <div className="payments-editor" data-testid="payments-editor">
          <h3>
            {editing.payment
              ? `Payment ${editing.payment.n} — due ${formatMonthLabel(editing.payment.dueDateISO)}`
              : 'Extra payment (not tied to a scheduled payment)'}
          </h3>
          <div className="field-grid">
            <Field id="payment-date" label="Actual payment date">
              <div className="input-wrap">
                <input
                  id="payment-date"
                  data-testid="input-payment-date"
                  type="date"
                  value={editing.form.actualDate}
                  onChange={(event) => setForm('actualDate', event.target.value)}
                />
              </div>
            </Field>
            <Field id="payment-principal" label="Principal">
              <MoneyInput id="payment-principal" value={editing.form.principal} onChange={(v) => setForm('principal', v)} step={100} />
            </Field>
            <Field id="payment-interest" label="Interest">
              <MoneyInput id="payment-interest" value={editing.form.interest} onChange={(v) => setForm('interest', v)} step={100} />
            </Field>
            <Field id="payment-escrow" label="Escrow (incl. PMI)">
              <MoneyInput id="payment-escrow" value={editing.form.escrow} onChange={(v) => setForm('escrow', v)} step={100} />
            </Field>
            <Field id="payment-extra" label="Extra principal">
              <MoneyInput id="payment-extra" value={editing.form.extra} onChange={(v) => setForm('extra', v)} step={100} />
            </Field>
            <Field id="payment-late-fees" label="Late fees">
              <MoneyInput id="payment-late-fees" value={editing.form.lateFees} onChange={(v) => setForm('lateFees', v)} step={10} />
            </Field>
          </div>
          <div className="field-grid">
            <div className="field full">
              <label className="switchline" htmlFor="payment-verified-toggle">
                <input
                  id="payment-verified-toggle"
                  data-testid="toggle-payment-verified"
                  type="checkbox"
                  checked={editing.form.hasVerified}
                  onChange={(event) => setForm('hasVerified', event.target.checked)}
                />
                Balance from a statement (verified balance on this date)
              </label>
            </div>
            {editing.form.hasVerified ? (
              <Field id="payment-verified-balance" label="Verified balance">
                <MoneyInput
                  id="payment-verified-balance"
                  value={editing.form.verifiedBalance ?? 0}
                  onChange={(v) => setForm('verifiedBalance', v)}
                  step={1000}
                />
              </Field>
            ) : null}
            <Field id="payment-notes" label="Notes (optional)">
              <div className="input-wrap">
                <input
                  id="payment-notes"
                  data-testid="input-payment-notes"
                  type="text"
                  value={editing.form.notes ?? ''}
                  maxLength={500}
                  onChange={(event) => setForm('notes', event.target.value)}
                />
              </div>
            </Field>
          </div>
          <p className="field-hint">
            Total paid: <strong data-testid="value-payment-form-total">{formatMoney(formTotal)}</strong>
            {editing.payment ? (
              <>
                {' '}· Scheduled total {formatMoneyCents(editing.payment.scheduledTotalCents)} (
                {formatMoneyCents(editing.payment.scheduledPaymentCents)} P&amp;I +{' '}
                {formatMoneyCents(editing.payment.scheduledEscrowCents + editing.payment.scheduledPmiCents)} escrow/PMI)
              </>
            ) : null}
          </p>
          {editing.error ? (
            <div className="error-text" role="alert" data-testid="status-payment-form-error">
              {editing.error}
            </div>
          ) : null}
          <div className="scenario-actions">
            <button type="button" className="scenario-action-btn" onClick={saveEdit} data-testid="button-save-payment">
              Save payment
            </button>
            <button type="button" className="auth-btn auth-btn-small" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      <div className="table-wrap">
        <table className="schedule-table payments-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Due</th>
              <th>Scheduled</th>
              <th>Status</th>
              <th>Actual date</th>
              <th>Actual paid</th>
              <th>Balance after</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={`payment-${row.n}`} data-testid={`row-payment-${row.n}`}>
                <td className="year-cell">{row.n}</td>
                <td>{formatMonthLabel(row.dueDateISO)}</td>
                <td>{formatMoneyCents(row.scheduledTotalCents)}</td>
                <td data-testid={`value-payment-status-${row.n}`}>{PAYMENT_STATUS_LABELS[row.status] ?? row.status}</td>
                <td>{row.actualDateISO ? formatMonthLabel(row.actualDateISO) : '—'}</td>
                <td>{row.recordCount > 0 ? formatMoneyCents(row.actualTotalCents) : '—'}</td>
                <td>{formatMoneyCents(row.actualBalanceCents)}</td>
                <td className="scenario-row-actions">
                  {row.recordCount === 0 ? (
                    <button
                      type="button"
                      className="auth-link-btn"
                      onClick={() => markPaid(row)}
                      data-testid={`button-mark-paid-${row.n}`}
                    >
                      Mark paid
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="auth-link-btn"
                        onClick={() => startEdit(row)}
                        data-testid={`button-edit-payment-${row.n}`}
                      >
                        Edit
                      </button>{' '}
                      <button
                        type="button"
                        className="auth-link-btn"
                        onClick={() => deleteRecord(row)}
                        data-testid={`button-delete-payment-${row.n}`}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="field-hint" data-testid="text-payments-shown">
        Showing {shown.length} of {visible.length} payments
        {summary.unscheduled.length > 0
          ? ` · ${summary.unscheduled.length} unscheduled extra payment${summary.unscheduled.length === 1 ? '' : 's'} recorded`
          : ''}
      </p>
      {visible.length > shown.length ? (
        <div className="scenario-actions">
          <button
            type="button"
            className="auth-btn auth-btn-small"
            onClick={() => setShowCount((c) => c + 60)}
            data-testid="button-payments-show-more"
          >
            Show more
          </button>
        </div>
      ) : null}

      <div className="reports-section">
        <h3>Reports &amp; exports</h3>
        <p className="scenario-intro">
          CSV files open in any spreadsheet. The Excel workbook has one sheet per view — overview, schedule, yearly
          breakdown, payment history, and scenarios when you have any saved. The printable report is the plain
          one-page summary: use your browser&rsquo;s Print → Save as PDF.
        </p>
        <div className="scenario-actions">
          <button type="button" className="scenario-action-btn" onClick={exportScheduleCsv} data-testid="button-export-schedule-csv">
            Schedule CSV
          </button>
          <button type="button" className="scenario-action-btn" onClick={exportPaymentsCsv} data-testid="button-export-payments-csv">
            Payment history CSV
          </button>
          <button type="button" className="scenario-action-btn" onClick={exportYearlyCsv} data-testid="button-export-yearly-csv">
            Yearly breakdown CSV
          </button>
          <button type="button" className="scenario-action-btn" onClick={exportExcel} data-testid="button-export-excel">
            Excel workbook (.xlsx)
          </button>
          <button
            type="button"
            className="scenario-action-btn"
            onClick={() => window.print()}
            data-testid="button-print-report"
          >
            Print report / Save as PDF
          </button>
        </div>
        {excelStatus === 'loading' ? <p className="field-hint">Building the workbook…</p> : null}
        {excelStatus === 'done' ? (
          <p className="field-hint" data-testid="status-excel-done">Workbook downloaded.</p>
        ) : null}
        {excelStatus === 'error' ? (
          <p className="error-text" role="alert" data-testid="status-excel-error">
            The Excel export failed — try the CSV exports instead.
          </p>
        ) : null}
      </div>

      <div className="disclaimer">
        <strong>About actual payments:</strong> only the payments you record move the actual balance. A missed
        payment here means no record exists for a due date — check with your lender before treating it as a missed
        payment on your loan. Verified balances come from your statements; the schedule itself is never changed by
        a record. Estimates for planning, not a loan offer.
      </div>

      {/* Printable report — hidden on screen, shown by the print stylesheet. */}
      <div className="print-report" data-testid="print-report" aria-hidden="true">
        <h2>Mortgage report</h2>
        <p>
          Starting loan {formatMoneyCents(loanCents)} · Monthly P&amp;I {formatMoneyCents(monthlyPiCents)} ·
          escrow {formatMoneyCents(escrowMonthlyCents)}
          {pmiMonthlyCents > 0 ? ` · PMI ${formatMoneyCents(pmiMonthlyCents)}` : ''} · Estimated payoff{' '}
          {schedule.payoffDateLabel}
        </p>
        <p>
          Actual balance {formatMoneyCents(summary.actualBalanceCents)} · Projected balance{' '}
          {formatMoneyCents(summary.projectedBalanceCents)} · {diffLabel} · Estimated home value{' '}
          {formatMoneyCents(homeValueCents)} · Equity {formatMoneyCents(homeValueCents - summary.actualBalanceCents)}
        </p>
        <p>
          Payments recorded {summary.totalRecords} · Paid{' '}
          {summary.counts.paid + summary.counts.late + summary.counts.early} · Partial {summary.counts.partial} ·
          Missed {summary.counts.missed} · Upcoming {summary.counts.upcoming} · Principal paid (actual){' '}
          {formatMoneyCents(summary.actualPrincipalCents + summary.actualExtraCents)} · Interest paid (actual){' '}
          {formatMoneyCents(summary.actualInterestCents)}
        </p>
        {yearlyRows && yearlyRows.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Year</th><th>Beginning</th><th>Principal</th><th>Interest</th><th>Extra</th><th>Ending</th><th>Equity</th>
              </tr>
            </thead>
            <tbody>
              {yearlyRows.map((r) => (
                <tr key={r.yearIndex}>
                  <td>{r.yearIndex}</td>
                  <td>{formatMoneyCents(r.beginningCents)}</td>
                  <td>{formatMoneyCents(r.principalCents)}</td>
                  <td>{formatMoneyCents(r.interestCents)}</td>
                  <td>{formatMoneyCents(r.extraCents)}</td>
                  <td>{formatMoneyCents(r.endingCents)}</td>
                  <td>{formatMoneyCents(r.equityCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        <p>Payoff timeline: {summary.paymentsMade} of {schedule.payoffMonths} scheduled payments due ·{' '}
          {summary.paymentsRemaining} remaining · estimated payoff {schedule.payoffDateLabel}. Estimates for
          planning, not a loan offer.</p>
      </div>
    </section>
  );
}
