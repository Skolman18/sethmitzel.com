import { useMemo } from 'react';
import { dashboardSummary } from '../engine/mortgage-engine.js';
import { isValidISODate } from '../lib/extraPlan.js';
import { formatMoney, formatMoneyCents, formatMonthLabel } from './format.js';
import { MoneyInput } from './MoneyInput.jsx';

/**
 * Dashboard (Overview) — the landing view.
 *
 * Every figure comes from the engine (dashboardSummary); the component
 * only formats. "Paid to date" is SCHEDULED, not actual: no payment
 * history exists yet (payment records arrive in Phase 8), so the
 * dashboard counts scheduled payments due on/before today from the
 * first payment date. The projected banner says so in plain language
 * instead of letting the numbers imply verified payments.
 *
 * Props: { schedule, loanCents, priceCents, homeValue, onHomeValueChange,
 *   startDate, firstPaymentDate, invalid }.
 * homeValue is a manual input for now (appreciation modeling is Phase 5).
 */
export function Dashboard({
  schedule,
  loanCents,
  priceCents,
  homeValue,
  onHomeValueChange,
  startDate,
  firstPaymentDate,
  invalid,
}) {
  // Typing guard (Dec 8, 2026): dashboardSummary throws on a null
  // schedule or an invalid first-payment date, both of which happen
  // transiently while typing. Show the empty state instead.
  const summary = useMemo(
    () =>
      invalid || !schedule || !isValidISODate(firstPaymentDate)
        ? null
        : dashboardSummary({
            schedule,
            homeValueCents: Math.max(1, Math.round(homeValue * 100)),
            firstPaymentDateISO: firstPaymentDate,
          }),
    [invalid, schedule, homeValue, firstPaymentDate],
  );

  if (invalid || !summary) {
    return (
      <section className="panel dashboard-panel" data-testid="dashboard-overview">
        <div className="empty-state" data-testid="status-dashboard-empty">
          Enter a valid home price and down payment to see your dashboard.
        </div>
      </section>
    );
  }

  const totalMonthly = summary.monthlyPaymentCents + summary.escrowMonthlyCents + summary.currentPmiCents;
  const equityPct = summary.homeValueCents > 0 ? (summary.equityCents / summary.homeValueCents) * 100 : 0;

  return (
    <section className="panel dashboard-panel" data-testid="dashboard-overview">
      <div className="metric-heading">
        <h2>Overview</h2>
        <span>Your loan at a glance</span>
      </div>

      <div className="projected-note" data-testid="text-dashboard-projected">
        <strong>Projected figures.</strong> No payments have been recorded yet — paid-to-date counts the scheduled
        payments due on or before today, starting from your first payment date (
        {formatMonthLabel(firstPaymentDate)}). Actual payments, and a payoff date that moves with them, arrive with
        payment tracking.
      </div>

      <div className="dashboard-grid">
        <div className="metric-item">
          <div className="metric-label">Original home price</div>
          <div className="metric-value" data-testid="value-dashboard-price">{formatMoneyCents(priceCents)}</div>
          <div className="metric-sub">Loan started {formatMonthLabel(startDate)}</div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Starting loan amount</div>
          <div className="metric-value" data-testid="value-dashboard-loan">{formatMoneyCents(loanCents)}</div>
          <div className="metric-sub">Original principal</div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Current balance (projected)</div>
          <div className="metric-value" data-testid="value-dashboard-balance">
            {formatMoneyCents(summary.balanceCents)}
          </div>
          <div className="metric-sub">
            After {summary.paymentsMade} of {summary.payoffMonths} scheduled payments
          </div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Estimated home value</div>
          <div className="metric-value" data-testid="value-dashboard-home-value">
            {formatMoneyCents(summary.homeValueCents)}
          </div>
          <div className="metric-sub">Your estimate — edit it below</div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Equity (projected)</div>
          <div className="metric-value" data-testid="value-dashboard-equity">
            {formatMoneyCents(summary.equityCents)}
          </div>
          <div className="metric-sub">{equityPct.toFixed(1)}% of estimated value</div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Principal paid (scheduled)</div>
          <div className="metric-value" data-testid="value-dashboard-principal-paid">
            {formatMoneyCents(summary.principalPaidToDateCents)}
          </div>
          <div className="metric-sub">{summary.principalPaidPct.toFixed(2)}% of principal paid off</div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Interest paid (scheduled)</div>
          <div className="metric-value" data-testid="value-dashboard-interest-paid">
            {formatMoneyCents(summary.interestPaidToDateCents)}
          </div>
          <div className="metric-sub">Total paid to date {formatMoneyCents(summary.totalPaidToDateCents)}</div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Monthly payment</div>
          <div className="metric-value" data-testid="value-dashboard-monthly">
            {formatMoneyCents(totalMonthly)}
          </div>
          <div className="metric-sub">
            P&amp;I {formatMoneyCents(summary.monthlyPaymentCents)} + escrow{' '}
            {formatMoneyCents(summary.escrowMonthlyCents)}
            {summary.currentPmiCents > 0 ? ` + PMI ${formatMoneyCents(summary.currentPmiCents)}` : ''}
          </div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Payoff date</div>
          <div className="metric-value" data-testid="value-dashboard-payoff">
            {summary.updatedPayoffDateLabel}
          </div>
          <div className="metric-sub">
            Original {summary.originalPayoffDateLabel} · {summary.paymentsRemaining} payments remaining
          </div>
        </div>
      </div>

      <div className="progress-block">
        <div className="progress-row">
          <span>Payoff progress</span>
          <strong data-testid="value-dashboard-progress">
            {summary.paymentsMade} of {summary.payoffMonths} payments · {summary.payoffProgressPct.toFixed(1)}%
          </strong>
        </div>
        <div className="progress-bar" role="progressbar" aria-valuenow={summary.payoffProgressPct} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress-fill" style={{ width: `${summary.payoffProgressPct}%` }} />
        </div>
        <div className="progress-row">
          <span>Equity vs balance</span>
          <strong>
            {formatMoney(summary.equityCents / 100)} equity · {formatMoney(summary.balanceCents / 100)} owed
          </strong>
        </div>
        <div className="progress-bar equity-bar" role="img" aria-label={`Equity ${equityPct.toFixed(1)} percent of estimated home value`}>
          <div className="progress-fill equity-fill" style={{ width: `${Math.max(0, Math.min(100, equityPct))}%` }} />
        </div>
        <div className="progress-caption">Equity is estimated home value minus projected balance.</div>
      </div>

      <div className="field-grid dashboard-home-value">
        <div className="field">
          <label htmlFor="home-value">Current estimated home value</label>
          <MoneyInput id="home-value" value={homeValue} onChange={onHomeValueChange} step={5000} />
          <span className="field-hint">
            Your estimate for today — appreciation modeling arrives in a later phase, so future values are not
            projected from this yet.
          </span>
        </div>
        <div className="field">
          <label htmlFor="first-payment-date">First payment date</label>
          <div className="switchline">
            <span>
              {formatMonthLabel(firstPaymentDate)} — set it under Calculator → Loan dates. Paid-to-date counts
              scheduled payments from this date.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
