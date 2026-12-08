import { monthlyPayment, applyExtraPayments } from '../engine/mortgage-engine.js';
import { formatMoney, formatMoneyCents, formatRate, dollarsToCents, centsToDollars } from './format.js';

/**
 * Compare payoff paths — display-only cards (Phase 1 fix (b): the scenario
 * selector in the schedule panel is the only scenario switcher; these cards
 * do not switch anything, they only reflect the active scenario with a
 * "Current" marker). "Same loan amount & fees."
 *
 * Phase 4: the 15/30 cards apply the Extra Payment Planner's rule set
 * (extraRules, engine shape) so they agree with the rest of the page —
 * the old single-annual-extra input is gone; the plan is the rule set.
 */
export function CompareCards({ loanCents, rate, termYears, escrowPlusPmiDollars, pmiCents, taxCents, insuranceCents, homePriceCents, extraRules, startDate, armEnabled, armSchedule, armRate, activeCard }) {
  const scenarios = [15, 30].map((term) => {
    const schedule = applyExtraPayments({
      principalCents: loanCents,
      annualRatePct: rate,
      termYears: term,
      taxAnnualCents: taxCents,
      insuranceAnnualCents: insuranceCents,
      pmiMonthlyCents: pmiCents,
      homePriceCents,
      arm: null,
      startDate,
    }, extraRules ?? []);
    const monthlyTotalDollars = centsToDollars(monthlyPayment(loanCents, rate, term * 12)) + escrowPlusPmiDollars;
    return { term, schedule, monthlyTotalDollars };
  });

  return (
    <div className="compare-cards">
      {scenarios.map(({ term, schedule, monthlyTotalDollars }) => (
        <div
          key={term}
          className={`compare-card${activeCard === String(term) ? ' active' : ''}`}
          data-testid={`card-comparison-${term}`}
        >
          <div className="compare-name">
            {term}-year fixed
            {activeCard === String(term) ? <span>Current</span> : null}
          </div>
          <div className="compare-price">
            {formatMoney(monthlyTotalDollars)}
            <span style={{ fontSize: 10, fontWeight: 500 }}>/mo</span>
          </div>
          <div className="compare-caption">Interest {formatMoneyCents(schedule.totalInterestCents)}</div>
          <div className="compare-diff">Payoff {schedule.payoffDateLabel}</div>
        </div>
      ))}
      {armEnabled && armSchedule ? (
        <div className="compare-card arm" data-testid="card-comparison-arm">
          <div className="compare-name">ARM estimate</div>
          <div className="compare-price">
            {formatMoney(centsToDollars(monthlyPayment(loanCents, armRate, termYears * 12)) + escrowPlusPmiDollars)}
            <span style={{ fontSize: 10, fontWeight: 500 }}>/mo</span>
          </div>
          <div className="compare-caption">Starts at {formatRate(armRate)}</div>
          <div className="compare-diff">Payoff {armSchedule.payoffDateLabel}</div>
          <div className="compare-caption">Interest {formatMoneyCents(armSchedule.totalInterestCents)}</div>
        </div>
      ) : null}
    </div>
  );
}
