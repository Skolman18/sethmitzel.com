import { useMemo } from 'react';
import { yearlyBreakdown } from '../engine/mortgage-engine.js';
import { Field } from './Field.jsx';
import { MoneyInput } from './MoneyInput.jsx';
import { formatMoney, formatMoneyCents } from './format.js';
import {
  makeUiRule,
  describePlan,
  explainPlan,
  validateUiRule,
  monthName,
  paymentMonthToDate,
} from '../lib/extraPlan.js';

/**
 * Extra Payment Planner (Phase 4).
 *
 * One active strategy at a time — monthly, annual, biweekly, lump sums,
 * or a per-year custom table. Switching strategies replaces the rule set
 * (the results panel updates immediately); the Calculator tab's annual
 * input is the "simple mode" of this planner (one annual rule) and stays
 * in sync both ways.
 *
 * Every figure comes from the engine (extraPlanSummary, passed in as
 * `summary`): the planner never computes a balance itself, so its results
 * reconcile with the schedule and Overview tabs — same schedule, same
 * totals. Extra payments always go to principal.
 *
 * Props: { rules, onRulesChange, startDate, termYears, summary,
 *   homeValueCents, monthlyPiCents, invalid, appreciationRate,
 *   appreciationPerYear }.
 * summary is extraPlanSummary's return ({ baseline, plan,
 * interestSavedCents, monthsSaved, paymentsEliminated, totalExtraCents,
 * payoffDateLabel }); it is null while the loan inputs are invalid.
 * The yearly table's equity uses the shared appreciation assumption
 * from the Equity tab (Phase 5), so it agrees with the Yearly
 * Breakdown tab — appreciation never changes the balance.
 */

const SHAPES = [
  { id: 'monthly', label: 'Monthly extra' },
  { id: 'annual', label: 'Annual extra' },
  { id: 'biweekly', label: 'Biweekly' },
  { id: 'lump', label: 'Lump sum' },
  { id: 'per-year', label: 'Per-year custom' },
];

const MONTHLY_PRESETS = [50, 100, 200, 500];

function shapeOf(rules) {
  if (!Array.isArray(rules) || rules.length === 0) return 'monthly';
  const kinds = [...new Set(rules.map((r) => r.kind))];
  return kinds.length === 1 ? kinds[0] : rules[0].kind;
}

function defaultRulesForShape(shape, startDate, termYears) {
  if (shape === 'monthly') return [makeUiRule('monthly', { amount: 200, startMonth: null, endMonth: null })];
  if (shape === 'annual') return [makeUiRule('annual', { amount: 1000, month: 12 })];
  if (shape === 'biweekly') return [makeUiRule('biweekly', { startMonth: null, endMonth: null })];
  if (shape === 'lump') {
    return [makeUiRule('lump', { amount: 5000, date: paymentMonthToDate(Math.min(13, termYears * 12), startDate) })];
  }
  return [makeUiRule('per-year', { year: 1, amount: 100, lump: 0, lumpMonth: 12 })];
}

function updateRule(rules, id, patch) {
  return rules.map((r) => (r.id === id ? { ...r, ...patch } : r));
}

export function ExtraPayments({ rules, onRulesChange, startDate, termYears, summary, homeValueCents, monthlyPiCents, invalid, appreciationRate = 0, appreciationPerYear = {} }) {
  const shape = shapeOf(rules);
  const hasPlan = summary !== null && summary.totalExtraCents > 0;
  const firstError = useMemo(() => {
    for (const rule of rules || []) {
      const error = validateUiRule(rule, termYears);
      if (error) return error;
    }
    return null;
  }, [rules, termYears]);

  const planYearly = useMemo(() => {
    if (!summary || !hasPlan) return null;
    return yearlyBreakdown({
      schedule: summary.plan,
      homeValueCents,
      appreciationPct: Number.isFinite(appreciationRate) ? appreciationRate : 0,
      appreciationByYear: appreciationPerYear,
    });
  }, [summary, hasPlan, homeValueCents, appreciationRate, appreciationPerYear]);
  const baselineYearly = useMemo(() => {
    if (!summary || !hasPlan) return null;
    return yearlyBreakdown({
      schedule: summary.baseline,
      homeValueCents,
      appreciationPct: Number.isFinite(appreciationRate) ? appreciationRate : 0,
      appreciationByYear: appreciationPerYear,
    });
  }, [summary, hasPlan, homeValueCents, appreciationRate, appreciationPerYear]);

  if (invalid || !summary) {
    return (
      <section className="panel extra-panel" data-testid="extra-planner">
        <div className="empty-state" data-testid="status-extra-empty">
          Enter a valid home price and down payment to plan extra payments.
        </div>
      </section>
    );
  }

  const single = shape !== 'lump' && shape !== 'per-year' ? rules[0] : null;
  const halfPaymentCents = Math.round(monthlyPiCents / 2);

  const switchShape = (next) => {
    if (next !== shape) onRulesChange(defaultRulesForShape(next, startDate, termYears));
  };

  return (
    <section className="panel extra-panel" data-testid="extra-planner">
      <div className="metric-heading">
        <h2>Extra Payments</h2>
        <span>Every extra dollar goes straight to principal</span>
      </div>
      <p className="extra-intro">
        Extra principal shortens the loan and cuts the total interest — the schedule, chart, and Overview all
        update with the plan below, because they all run on the same engine. Pick one strategy at a time;
        switching strategies replaces the current plan.
      </p>

      <div className="extra-shape-picker" role="group" aria-label="Extra payment strategy">
        {SHAPES.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`extra-shape${shape === s.id ? ' active' : ''}`}
            data-testid={`extra-shape-${s.id}`}
            aria-pressed={shape === s.id}
            onClick={() => switchShape(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {shape === 'monthly' ? (
        <div className="extra-form" data-testid="extra-form-monthly">
          <div className="extra-preset-row">
            {MONTHLY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`extra-preset${single && single.amount === preset ? ' active' : ''}`}
                data-testid={`extra-preset-${preset}`}
                onClick={() => onRulesChange([makeUiRule('monthly', { amount: preset, startMonth: single?.startMonth ?? null, endMonth: single?.endMonth ?? null })])}
              >
                ${preset}/mo
              </button>
            ))}
            <span className="extra-preset-custom">or custom:</span>
          </div>
          <div className="field-grid">
            <Field id="extra-monthly-amount" label="Monthly extra principal">
              <MoneyInput
                id="extra-monthly-amount"
                value={single?.amount ?? 0}
                onChange={(value) => onRulesChange([makeUiRule('monthly', { amount: value, startMonth: single?.startMonth ?? null, endMonth: single?.endMonth ?? null })])}
                step={50}
              />
            </Field>
            <Field id="extra-monthly-range" label="Payment range (optional)" hint="Leave blank for the whole loan">
              <div className="extra-range">
                <input
                  aria-label="Start at payment number"
                  data-testid="input-extra-monthly-start"
                  type="number"
                  min="1"
                  placeholder="From #"
                  value={single?.startMonth ?? ''}
                  onChange={(event) => onRulesChange([{
                    ...(single ?? makeUiRule('monthly', { amount: 200 })),
                    startMonth: event.target.value === '' ? null : Number(event.target.value),
                  }])}
                  inputMode="numeric"
                />
                <span>–</span>
                <input
                  aria-label="End at payment number"
                  data-testid="input-extra-monthly-end"
                  type="number"
                  min="1"
                  placeholder="To #"
                  value={single?.endMonth ?? ''}
                  onChange={(event) => onRulesChange([{
                    ...(single ?? makeUiRule('monthly', { amount: 200 })),
                    endMonth: event.target.value === '' ? null : Number(event.target.value),
                  }])}
                  inputMode="numeric"
                />
              </div>
            </Field>
          </div>
          <p className="extra-form-note">Applied every month, after the regular principal, until the loan is paid off.</p>
        </div>
      ) : null}

      {shape === 'annual' ? (
        <div className="extra-form" data-testid="extra-form-annual">
          <div className="field-grid">
            <Field id="extra-annual-amount" label="Annual extra principal">
              <MoneyInput
                id="extra-annual-amount"
                value={single?.amount ?? 0}
                onChange={(value) => onRulesChange([makeUiRule('annual', { amount: value, month: single?.month ?? 12 })])}
                step={250}
              />
            </Field>
            <Field id="extra-annual-month" label="Paid in">
              <div className="select-wrap">
                <select
                  id="extra-annual-month"
                  data-testid="select-extra-annual-month"
                  value={single?.month ?? 12}
                  onChange={(event) => onRulesChange([makeUiRule('annual', { amount: single?.amount ?? 0, month: Number(event.target.value) })])}
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>{monthName(i + 1)}</option>
                  ))}
                </select>
              </div>
            </Field>
          </div>
          <p className="extra-form-note">
            This is the simple mode — the same amount lives on the Calculator tab, and editing it there edits this plan.
          </p>
        </div>
      ) : null}

      {shape === 'biweekly' ? (
        <div className="extra-form" data-testid="extra-form-biweekly">
          <p className="extra-form-note" data-testid="text-extra-biweekly">
            You pay <strong>{formatMoneyCents(halfPaymentCents, 2)}</strong> every two weeks — half of your{' '}
            {formatMoneyCents(monthlyPiCents, 2)} monthly payment — 26 half-payments a year, the same as 13 monthly
            payments. In the two or three months a year where a third biweekly payment lands, that half-payment
            goes straight to principal.
          </p>
          <div className="field-grid">
            <Field id="extra-biweekly-range" label="Payment range (optional)" hint="Leave blank for the whole loan">
              <div className="extra-range">
                <input
                  aria-label="Start at payment number"
                  data-testid="input-extra-biweekly-start"
                  type="number"
                  min="1"
                  placeholder="From #"
                  value={single?.startMonth ?? ''}
                  onChange={(event) => onRulesChange([{
                    ...(single ?? makeUiRule('biweekly')),
                    startMonth: event.target.value === '' ? null : Number(event.target.value),
                  }])}
                  inputMode="numeric"
                />
                <span>–</span>
                <input
                  aria-label="End at payment number"
                  data-testid="input-extra-biweekly-end"
                  type="number"
                  min="1"
                  placeholder="To #"
                  value={single?.endMonth ?? ''}
                  onChange={(event) => onRulesChange([{
                    ...(single ?? makeUiRule('biweekly')),
                    endMonth: event.target.value === '' ? null : Number(event.target.value),
                  }])}
                  inputMode="numeric"
                />
              </div>
            </Field>
          </div>
        </div>
      ) : null}

      {shape === 'lump' ? (
        <div className="extra-form" data-testid="extra-form-lump">
          {rules.filter((r) => r.kind === 'lump').map((rule) => (
            <div className="extra-lump-row" key={rule.id}>
              <Field id={`extra-lump-amount-${rule.id}`} label="Lump sum">
                <MoneyInput
                  id={`extra-lump-amount-${rule.id}`}
                  value={rule.amount ?? 0}
                  onChange={(value) => onRulesChange(updateRule(rules, rule.id, { amount: value }))}
                  step={500}
                />
              </Field>
              <Field id={`extra-lump-date-${rule.id}`} label="Paid on">
                <div className="input-wrap">
                  <input
                    id={`extra-lump-date-${rule.id}`}
                    data-testid={`input-extra-lump-date-${rule.id}`}
                    type="date"
                    value={rule.date ?? ''}
                    onChange={(event) => onRulesChange(updateRule(rules, rule.id, { date: event.target.value }))}
                  />
                </div>
              </Field>
              <button
                type="button"
                className="auth-btn auth-btn-small"
                data-testid={`button-extra-lump-remove-${rule.id}`}
                onClick={() => onRulesChange(rules.filter((r) => r.id !== rule.id))}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="auth-btn"
            data-testid="button-extra-lump-add"
            onClick={() => onRulesChange([
              ...rules,
              makeUiRule('lump', { amount: 5000, date: paymentMonthToDate(Math.min(13, termYears * 12), startDate) }),
            ])}
          >
            + Add lump sum
          </button>
          <p className="extra-form-note">Each lump sum is applied to principal in the month of its date.</p>
        </div>
      ) : null}

      {shape === 'per-year' ? (
        <div className="extra-form" data-testid="extra-form-per-year">
          <div className="table-wrap extra-year-wrap">
            <table className="schedule-table extra-year-table">
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Monthly extra</th>
                  <th>Lump sum</th>
                  <th>Lump month</th>
                  <th aria-label="Remove" />
                </tr>
              </thead>
              <tbody>
                {rules.filter((r) => r.kind === 'per-year').map((rule) => (
                  <tr key={rule.id}>
                    <td>
                      <input
                        aria-label={`Year for row ${rule.id}`}
                        data-testid={`input-extra-year-${rule.id}`}
                        type="number"
                        min="1"
                        max={termYears}
                        step="1"
                        value={rule.year ?? 1}
                        onChange={(event) => onRulesChange(updateRule(rules, rule.id, { year: Number(event.target.value) || 1 }))}
                        inputMode="numeric"
                      />
                    </td>
                    <td>
                      <MoneyInput
                        id={`extra-year-monthly-${rule.id}`}
                        value={rule.amount ?? 0}
                        onChange={(value) => onRulesChange(updateRule(rules, rule.id, { amount: value }))}
                        step={50}
                      />
                    </td>
                    <td>
                      <MoneyInput
                        id={`extra-year-lump-${rule.id}`}
                        value={rule.lump ?? 0}
                        onChange={(value) => onRulesChange(updateRule(rules, rule.id, { lump: value }))}
                        step={500}
                      />
                    </td>
                    <td>
                      <div className="select-wrap">
                        <select
                          aria-label={`Lump month for row ${rule.id}`}
                          data-testid={`select-extra-year-lump-month-${rule.id}`}
                          value={rule.lumpMonth ?? 12}
                          onChange={(event) => onRulesChange(updateRule(rules, rule.id, { lumpMonth: Number(event.target.value) }))}
                        >
                          {Array.from({ length: 12 }, (_, i) => (
                            <option key={i + 1} value={i + 1}>{monthName(i + 1)}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="auth-btn auth-btn-small"
                        data-testid={`button-extra-year-remove-${rule.id}`}
                        onClick={() => onRulesChange(rules.filter((r) => r.id !== rule.id))}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="auth-btn"
            data-testid="button-extra-year-add"
            onClick={() => {
              const nextYear = Math.max(0, ...rules.map((r) => Number(r.year) || 0)) + 1;
              onRulesChange([...rules, makeUiRule('per-year', { year: Math.min(nextYear, termYears), amount: 100, lump: 0, lumpMonth: 12 })]);
            }}
          >
            + Add year
          </button>
          <p className="extra-form-note">
            Each row is one year of the loan: a monthly extra every month of that year, plus one lump sum in the
            chosen month. A row with $0 in both columns does nothing.
          </p>
        </div>
      ) : null}

      {firstError ? (
        <div className="error-text" role="alert" data-testid="status-extra-error">
          {firstError}
        </div>
      ) : null}

      {hasPlan ? (
        <div className="extra-results" data-testid="extra-results">
          <div className="metric-heading">
            <h2>What this plan does</h2>
            <span>vs. no extra payments · {describePlan(rules)}</span>
          </div>
          <div className="metric-grid extra-results-grid">
            <div className="metric-item">
              <div className="metric-label">Interest saved</div>
              <div className="metric-value" data-testid="value-extra-interest-saved">
                {formatMoneyCents(summary.interestSavedCents)}
              </div>
              <div className="metric-sub">vs. {formatMoneyCents(summary.baseline.totalInterestCents)} with no extras</div>
            </div>
            <div className="metric-item">
              <div className="metric-label">New payoff date</div>
              <div className="metric-value" data-testid="value-extra-payoff">
                {summary.payoffDateLabel}
              </div>
              <div className="metric-sub">was {summary.baseline.payoffDateLabel}</div>
            </div>
            <div className="metric-item">
              <div className="metric-label">Payments eliminated</div>
              <div className="metric-value" data-testid="value-extra-payments-saved">
                {summary.paymentsEliminated}
              </div>
              <div className="metric-sub">{summary.plan.payoffMonths} payments instead of {summary.baseline.payoffMonths}</div>
            </div>
            <div className="metric-item">
              <div className="metric-label">Total extra contributed</div>
              <div className="metric-value" data-testid="value-extra-total">
                {formatMoneyCents(summary.totalExtraCents)}
              </div>
              <div className="metric-sub">extra principal over the life of the loan</div>
            </div>
          </div>
          <p className="extra-explanation" data-testid="text-extra-explanation">
            {explainPlan(summary, rules)}
          </p>

          <div className="table-wrap extra-year-wrap">
            <table className="schedule-table" data-testid="extra-yearly-table">
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Balance with plan</th>
                  <th>Balance without extras</th>
                  <th>Equity with plan</th>
                </tr>
              </thead>
              <tbody>
                {planYearly.map((row, i) => (
                  <tr key={row.yearIndex}>
                    <td className="year-cell">{row.year}</td>
                    <td>{formatMoneyCents(row.endingCents)}</td>
                    <td>{formatMoneyCents(baselineYearly[i].endingCents)}</td>
                    <td>{formatMoneyCents(row.equityCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="extra-form-note">
            Balances are year-end; equity uses your current home value ({formatMoney(homeValueCents / 100)}) grown
            at your appreciation assumption from the Equity tab. The full monthly schedule and yearly breakdown on
            their tabs already reflect this plan.
          </p>
        </div>
      ) : (
        <div className="empty-state" data-testid="status-extra-no-plan">
          No extra payments in this plan yet — set an amount above to see what it does.
        </div>
      )}

      <div className="disclaimer" data-testid="text-extra-lender-note">
        <strong>Check with your lender first:</strong> lenders handle extra payments differently — some apply them
        to principal automatically, others may hold them or require you to mark the payment &ldquo;principal
        only.&rdquo; Some loans have prepayment penalties or other restrictions. These figures assume every extra
        dollar goes straight to principal, as modeled here.
      </div>
    </section>
  );
}
