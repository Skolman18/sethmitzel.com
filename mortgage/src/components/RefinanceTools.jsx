import { useMemo, useState } from 'react';
import {
  refinance, affordability, payoffTargetPayment, pmiRemovalEstimate,
  recast, closingCostEstimate, taxIncreaseImpact, buildSchedule,
  compareScenarios, extraPlanSummary,
} from '../engine/mortgage-engine.js';
import { Field } from './Field.jsx';
import { MoneyInput } from './MoneyInput.jsx';
import { SuffixInput } from './SuffixInput.jsx';
import { formatMoney, formatMoneyCents, dollarsToCents, clampNumber, formatMonthLabel } from './format.js';
import { prefillRefinanceFromLoan } from '../lib/toolInputs.js';

/**
 * Refinance & Tools (Phase 7).
 *
 * One tab, eleven small tools on the SAME engine — no tool computes a
 * balance itself. Refinance and Affordability have their own inputs
 * (kept in App state, persisted in the versioned guest key); the rest
 * work from the current loan and take one or two extra inputs each.
 *
 * Typing-crash rule (commit 43da7c2): every engine call below is gated
 * on the validity of the inputs it reads, and each call has a try/catch
 * fallback that renders the empty state instead of throwing during
 * render. Clearing a MoneyInput yields 0, which is invalid for the
 * fields that need a positive value — never a crash.
 *
 * Props: { refinance, onRefinanceChange, affordability,
 *   onAffordabilityChange, tools, onToolsChange, baseInput, loanCents,
 *   rate, termYears, taxAnnualCents, insuranceAnnualCents,
 *   pmiMonthlyCents, homePriceCents, downPayment, firstPaymentDate,
 *   schedule, baseline, monthlyPiCents, invalid }.
 * `schedule`/`baseline` are the active (with-plan) schedule and its
 * no-extra baseline, or null while the loan inputs are invalid.
 * `baseInput` is App's engine input for the current loan (principal /
 * tax / insurance / PMI / home price / start date, cents).
 */

const TOOLS = [
  { id: 'refinance', label: 'Refinance' },
  { id: 'affordability', label: 'Affordability' },
  { id: 'payoff-target', label: 'Payoff target' },
  { id: 'pmi', label: 'PMI removal' },
  { id: 'biweekly', label: 'Biweekly' },
  { id: 'recast', label: 'Recast' },
  { id: 'closing', label: 'Closing costs' },
  { id: 'tax', label: 'Property tax' },
  { id: 'compare', label: 'Rate & down payment' },
  { id: 'arm', label: 'ARM simulator' },
  { id: 'interest', label: 'Interest summary' },
];

function safe(fn) {
  try {
    return fn();
  } catch {
    return null;
  }
}

function Metric({ label, value, sub, testid }) {
  return (
    <div className="metric-item">
      <div className="metric-label">{label}</div>
      <div className="metric-value" data-testid={testid}>
        {value}
      </div>
      {sub ? <div className="metric-sub">{sub}</div> : null}
    </div>
  );
}

export function RefinanceTools({
  refinance: refi, onRefinanceChange,
  affordability: afford, onAffordabilityChange,
  tools, onToolsChange,
  baseInput, loanCents, rate, termYears, taxAnnualCents, insuranceAnnualCents,
  pmiMonthlyCents, homePriceCents, downPayment, firstPaymentDate, schedule, baseline,
  monthlyPiCents, invalid,
}) {
  const [tool, setTool] = useState('refinance');

  const setRefi = (patch) => onRefinanceChange({ ...refi, ...patch });
  const setAfford = (patch) => onAffordabilityChange({ ...afford, ...patch });
  const setTools = (patch) => onToolsChange({ ...tools, ...patch });

  // Current balance and remaining term as of today, read off the active
  // schedule's own rows. A payment counts once its DUE date has passed:
  // due dates start at the first payment date (the month after the
  // start month — the dashboard's convention), not at the first schedule
  // row, so a loan starting mid-month has paid nothing yet. A loan
  // starting today: balance = starting loan.
  const { currentBalanceCents, remainingMonths: remainingFromSchedule } = useMemo(() => {
    if (!schedule) return { currentBalanceCents: loanCents, remainingMonths: termYears * 12 };
    const today = new Date().toISOString().slice(0, 10);
    const paid = schedule.monthly.filter(
      (row) => row.dateISO >= firstPaymentDate && row.dateISO <= today,
    );
    return {
      currentBalanceCents: paid.length > 0 ? paid[paid.length - 1].balanceCents : loanCents,
      remainingMonths: Math.max(1, schedule.payoffMonths - paid.length),
    };
  }, [schedule, loanCents, termYears, firstPaymentDate]);

  // ---- Refinance -------------------------------------------------------
  const refiValid =
    Number.isFinite(refi.balance) && refi.balance > 0
    && Number.isFinite(refi.payment) && refi.payment > 0
    && Number.isFinite(refi.remainingMonths) && refi.remainingMonths >= 1
    && Number.isFinite(refi.newTerm) && refi.newTerm >= 1
    && Number.isFinite(refi.closingCosts) && refi.closingCosts >= 0;
  const refiArgs = {
    currentBalanceCents: dollarsToCents(refi.balance),
    currentRatePct: Number.isFinite(refi.rate) ? refi.rate : 0,
    currentPaymentCents: dollarsToCents(refi.payment),
    remainingMonths: Math.round(refi.remainingMonths),
    newRatePct: Number.isFinite(refi.newRate) ? refi.newRate : 0,
    closingCostsCents: dollarsToCents(refi.closingCosts),
  };
  const refiRestart = useMemo(
    () => (refiValid ? safe(() => refinance({ ...refiArgs, newTermYears: refi.newTerm })) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refiValid, refiArgs.currentBalanceCents, refiArgs.currentPaymentCents, refiArgs.remainingMonths, refiArgs.newRatePct, refiArgs.closingCostsCents, refi.newTerm],
  );
  const refiKeepTerm = useMemo(
    () => (refiValid ? safe(() => refinance({ ...refiArgs, newTermMonths: refiArgs.remainingMonths })) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refiValid, refiArgs.currentBalanceCents, refiArgs.currentPaymentCents, refiArgs.remainingMonths, refiArgs.newRatePct, refiArgs.closingCostsCents],
  );

  // ---- Affordability ---------------------------------------------------
  const affordValid = Number.isFinite(afford.income) && afford.income > 0
    && Number.isFinite(afford.term) && afford.term >= 1;
  const affordResult = useMemo(
    () => (affordValid
      ? safe(() => affordability({
        grossAnnualIncomeCents: dollarsToCents(afford.income),
        monthlyDebtsCents: dollarsToCents(afford.debts),
        downPaymentCents: dollarsToCents(afford.down),
        annualRatePct: Number.isFinite(afford.rate) ? afford.rate : 0,
        termYears: Math.round(afford.term),
        taxAnnualCents: dollarsToCents(afford.tax),
        insuranceAnnualCents: dollarsToCents(afford.insurance),
        pmiMonthlyCents: dollarsToCents(afford.pmi),
        hoaMonthlyCents: dollarsToCents(afford.hoa),
        maxMonthlyBudgetCents: afford.budget > 0 ? dollarsToCents(afford.budget) : null,
      }))
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [affordValid, afford.income, afford.debts, afford.down, afford.rate, afford.term, afford.tax, afford.insurance, afford.pmi, afford.hoa, afford.budget],
  );

  return (
    <section className="panel refinance-panel" data-testid="refinance-panel" aria-label="Refinance and tools">
      <div className="panel-title">
        <h2>Refinance &amp; tools</h2>
        <small>One engine, eleven small calculators</small>
      </div>
      <p className="scenario-intro">
        Refinance and affordability have their own inputs below. The other tools work from your current loan —
        the same loan the Calculator tab shows — plus one or two extra numbers each. Every figure comes from
        the same engine as the rest of the calculator.
      </p>

      <div className="tool-nav" role="tablist" aria-label="Planning tools">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tool === t.id}
            className={`tool-nav-btn${tool === t.id ? ' active' : ''}`}
            data-testid={`tool-nav-${t.id}`}
            onClick={() => setTool(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tool === 'refinance' ? (
        <RefinanceSection
          refi={refi} setRefi={setRefi} valid={refiValid}
          restart={refiRestart} keepTerm={refiKeepTerm}
          loanInvalid={invalid}
          onUseCurrentLoan={() => setRefi(prefillRefinanceFromLoan(refi, currentBalanceCents, remainingFromSchedule, monthlyPiCents, rate))}
        />
      ) : null}

      {tool === 'affordability' ? (
        <AffordabilitySection afford={afford} setAfford={setAfford} valid={affordValid} result={affordResult} />
      ) : null}

      {tool === 'payoff-target' ? (
        <PayoffTargetSection
          tools={tools} setTools={setTools} baseInput={baseInput} rate={rate} termYears={termYears}
          loanCents={loanCents} invalid={invalid}
        />
      ) : null}

      {tool === 'pmi' ? (
        <PmiSection schedule={schedule} homePriceCents={homePriceCents} invalid={invalid} />
      ) : null}

      {tool === 'biweekly' ? (
        <BiweeklySection baseInput={baseInput} rate={rate} termYears={termYears} monthlyPiCents={monthlyPiCents} invalid={invalid} />
      ) : null}

      {tool === 'recast' ? (
        <RecastSection
          tools={tools} setTools={setTools} rate={rate}
          balanceCents={currentBalanceCents} remainingMonths={remainingFromSchedule} invalid={invalid}
        />
      ) : null}

      {tool === 'closing' ? (
        <ClosingSection tools={tools} setTools={setTools} downPayment={downPayment} invalid={invalid} />
      ) : null}

      {tool === 'tax' ? (
        <TaxSection
          tools={tools} setTools={setTools}
          taxAnnualCents={taxAnnualCents} insuranceAnnualCents={insuranceAnnualCents}
          pmiMonthlyCents={pmiMonthlyCents} monthlyPiCents={monthlyPiCents} invalid={invalid}
        />
      ) : null}

      {tool === 'compare' ? (
        <CompareSection
          tools={tools} setTools={setTools} baseInput={baseInput} rate={rate} termYears={termYears}
          loanCents={loanCents} pmiMonthlyCents={pmiMonthlyCents} homePriceCents={homePriceCents} invalid={invalid}
        />
      ) : null}

      {tool === 'arm' ? (
        <ArmSection tools={tools} setTools={setTools} baseInput={baseInput} rate={rate} termYears={termYears} invalid={invalid} />
      ) : null}

      {tool === 'interest' ? (
        <InterestSection schedule={schedule} baseline={baseline} loanCents={loanCents} invalid={invalid} />
      ) : null}
    </section>
  );
}

function RefinanceSection({ refi, setRefi, valid, restart, keepTerm, loanInvalid, onUseCurrentLoan }) {
  return (
    <div data-testid="tool-refinance">
      <div className="panel-title">
        <h3>Refinance calculator</h3>
        <small>Current loan vs a new loan</small>
      </div>
      <div className="scenario-actions">
        <button
          type="button"
          className="scenario-action-btn"
          data-testid="button-refinance-use-current"
          onClick={onUseCurrentLoan}
          disabled={loanInvalid}
          title={loanInvalid ? 'Enter a valid loan on the Calculator tab first' : 'Fill the current-loan fields from your loan as of today'}
        >
          Use current loan
        </button>
      </div>
      <div className="field-grid">
        <Field id="refinance-balance" label="Current balance">
          <MoneyInput id="refinance-balance" value={refi.balance} onChange={(value) => setRefi({ balance: value })} step={1000} />
        </Field>
        <SuffixInput
          id="refinance-rate" label="Current rate" value={refi.rate}
          onChange={(value) => setRefi({ rate: value })} suffix="%" step={0.125} max={25}
        />
        <Field id="refinance-payment" label="Current P&I payment / mo">
          <MoneyInput id="refinance-payment" value={refi.payment} onChange={(value) => setRefi({ payment: value })} step={10} />
        </Field>
        <Field id="refinance-remaining" label="Months remaining">
          <div className="input-wrap">
            <input
              id="refinance-remaining"
              data-testid="input-refinance-remaining"
              type="number" min="1" max="600" step="1"
              value={Number.isFinite(refi.remainingMonths) ? refi.remainingMonths : 0}
              onChange={(event) => setRefi({ remainingMonths: clampNumber(event.target.valueAsNumber, 1, 600) })}
              inputMode="numeric"
            />
          </div>
        </Field>
        <SuffixInput
          id="refinance-new-rate" label="New rate" value={refi.newRate}
          onChange={(value) => setRefi({ newRate: value })} suffix="%" step={0.125} max={25}
        />
        <Field id="refinance-new-term" label="New term (years)">
          <div className="input-wrap">
            <input
              id="refinance-new-term"
              data-testid="input-refinance-new-term"
              type="number" min="1" max="40" step="1"
              value={Number.isFinite(refi.newTerm) ? refi.newTerm : 0}
              onChange={(event) => setRefi({ newTerm: clampNumber(event.target.valueAsNumber, 1, 40) })}
              inputMode="numeric"
            />
          </div>
        </Field>
        <Field id="refinance-closing" label="Closing costs">
          <MoneyInput id="refinance-closing" value={refi.closingCosts} onChange={(value) => setRefi({ closingCosts: value })} step={100} />
        </Field>
      </div>

      {!valid || !restart || !keepTerm ? (
        <div className="empty-state" data-testid="status-refinance-empty">
          Enter a current balance above $0, a payment above $0, and a new term of at least 1 year to compare.
        </div>
      ) : (
        <>
          <div className="metric-grid">
            <Metric label="New payment (restart term)" value={formatMoneyCents(restart.newPaymentCents)} sub={`${refi.newTerm}-year term at ${refi.newRate}%`} testid="value-refinance-new-payment" />
            <Metric
              label="Monthly savings (restart)"
              value={formatMoneyCents(restart.monthlySavingsCents)}
              sub={restart.monthlySavingsCents > 0 ? `vs current ${formatMoney(refi.payment)}/mo` : 'The new payment is not lower'}
              testid="value-refinance-monthly-savings"
            />
            <Metric
              label="Break-even (restart)"
              value={restart.breakEvenMonths === null ? 'Never' : `${restart.breakEvenMonths} mo`}
              sub={restart.breakEvenMonths === null ? 'No monthly saving to recover the closing costs' : `${formatMoney(refi.closingCosts)} in closing costs ÷ ${formatMoneyCents(restart.monthlySavingsCents)}/mo`}
              testid="value-refinance-break-even"
            />
          </div>

          <div className="table-wrap">
            <table className="schedule-table" data-testid="table-refinance-comparison">
              <thead>
                <tr>
                  <th>Option</th>
                  <th>Monthly P&amp;I</th>
                  <th>Total interest</th>
                  <th>Interest saved vs staying</th>
                  <th>Break-even</th>
                </tr>
              </thead>
              <tbody>
                <tr data-testid="refinance-row-staying">
                  <td className="year-cell">Stay with current loan</td>
                  <td data-testid="value-refinance-staying-payment">{formatMoneyCents(dollarsToCents(refi.payment))}</td>
                  <td data-testid="value-refinance-staying-interest">{formatMoneyCents(restart.totalInterestRemainingCents)}</td>
                  <td data-testid="value-refinance-staying-saved">$0</td>
                  <td>—</td>
                </tr>
                <tr data-testid="refinance-row-restart">
                  <td className="year-cell">Refinance — restart the term ({refi.newTerm} yr)</td>
                  <td data-testid="value-refinance-restart-payment">{formatMoneyCents(restart.newPaymentCents)}</td>
                  <td data-testid="value-refinance-restart-interest">{formatMoneyCents(restart.totalInterestNewCents)}</td>
                  <td data-testid="value-refinance-restart-saved">{formatMoneyCents(restart.interestSavedCents)}</td>
                  <td data-testid="value-refinance-restart-break-even">{restart.breakEvenMonths === null ? 'Never' : `${restart.breakEvenMonths} mo`}</td>
                </tr>
                <tr data-testid="refinance-row-keep-term">
                  <td className="year-cell">Refinance — keep the remaining term ({refi.remainingMonths} mo)</td>
                  <td data-testid="value-refinance-keep-payment">{formatMoneyCents(keepTerm.newPaymentCents)}</td>
                  <td data-testid="value-refinance-keep-interest">{formatMoneyCents(keepTerm.totalInterestNewCents)}</td>
                  <td data-testid="value-refinance-keep-saved">{formatMoneyCents(keepTerm.interestSavedCents)}</td>
                  <td data-testid="value-refinance-keep-break-even">{keepTerm.breakEvenMonths === null ? 'Never' : `${keepTerm.breakEvenMonths} mo`}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="field-hint" data-testid="text-refinance-total-interest-note">
            A lower monthly payment is not automatically better: compare total interest, not just the payment.
            Restarting the term stretches payments over {refi.newTerm * 12} months, which usually costs more
            total interest than keeping the {refi.remainingMonths} months you have left — even at a lower rate.
            {restart.monthlySavingsCents > 0 && restart.interestSavedCents < 0
              ? ` Here the restart saves ${formatMoneyCents(restart.monthlySavingsCents)}/mo but costs ${formatMoneyCents(-restart.interestSavedCents)} MORE total interest than staying.`
              : ''}
            {keepTerm.interestSavedCents > restart.interestSavedCents
              ? ` Keeping the remaining term saves ${formatMoneyCents(keepTerm.interestSavedCents - restart.interestSavedCents)} more interest than restarting it.`
              : ''}
          </p>
          <div className="disclaimer">
            <strong>About these estimates:</strong> Total interest on the current loan assumes the current payment
            stays constant for the remaining term. Closing costs are added to the new loan&rsquo;s total cost
            (see the break-even). Actual refinance terms, fees, escrow, and PMI depend on the lender — this is
            a planning estimate, not a loan offer.
          </div>
        </>
      )}
    </div>
  );
}

function AffordabilitySection({ afford, setAfford, valid, result }) {
  return (
    <div data-testid="tool-affordability">
      <div className="panel-title">
        <h3>Affordability calculator</h3>
        <small>What price could fit your income and debts?</small>
      </div>
      <div className="field-grid">
        <Field id="afford-income" label="Gross annual income">
          <MoneyInput id="afford-income" value={afford.income} onChange={(value) => setAfford({ income: value })} step={1000} />
        </Field>
        <Field id="afford-debts" label="Other monthly debts">
          <MoneyInput id="afford-debts" value={afford.debts} onChange={(value) => setAfford({ debts: value })} step={10} />
        </Field>
        <Field id="afford-down" label="Down payment">
          <MoneyInput id="afford-down" value={afford.down} onChange={(value) => setAfford({ down: value })} step={1000} />
        </Field>
        <SuffixInput
          id="afford-rate" label="Annual rate" value={afford.rate}
          onChange={(value) => setAfford({ rate: value })} suffix="%" step={0.125} max={25}
        />
        <Field id="afford-term" label="Loan term (years)">
          <div className="input-wrap">
            <input
              id="afford-term"
              data-testid="input-afford-term"
              type="number" min="1" max="40" step="1"
              value={Number.isFinite(afford.term) ? afford.term : 0}
              onChange={(event) => setAfford({ term: clampNumber(event.target.valueAsNumber, 1, 40) })}
              inputMode="numeric"
            />
          </div>
        </Field>
        <Field id="afford-tax" label="Annual property tax">
          <MoneyInput id="afford-tax" value={afford.tax} onChange={(value) => setAfford({ tax: value })} step={100} />
        </Field>
        <Field id="afford-insurance" label="Annual homeowners insurance">
          <MoneyInput id="afford-insurance" value={afford.insurance} onChange={(value) => setAfford({ insurance: value })} step={100} />
        </Field>
        <Field id="afford-pmi" label="Monthly PMI">
          <MoneyInput id="afford-pmi" value={afford.pmi} onChange={(value) => setAfford({ pmi: value })} step={10} />
        </Field>
        <Field id="afford-hoa" label="Monthly HOA">
          <MoneyInput id="afford-hoa" value={afford.hoa} onChange={(value) => setAfford({ hoa: value })} step={10} />
        </Field>
        <Field id="afford-budget" label="Desired monthly budget (0 = no cap)" hint="Your own ceiling, on top of the DTI caps">
          <MoneyInput id="afford-budget" value={afford.budget} onChange={(value) => setAfford({ budget: value })} step={50} />
        </Field>
      </div>

      {!valid || !result ? (
        <div className="empty-state" data-testid="status-affordability-empty">
          Enter a gross annual income above $0 and a loan term of at least 1 year to estimate affordability.
        </div>
      ) : (
        <>
          <div className="metric-grid">
            <Metric label="Estimated affordable price" value={formatMoneyCents(result.maxPurchasePriceCents)} sub={`With ${formatMoney(afford.down)} down`} testid="value-afford-max-price" />
            <Metric label="Max loan" value={formatMoneyCents(result.maxLoanCents)} sub={`At ${afford.rate}% / ${afford.term} yr`} testid="value-afford-max-loan" />
            <Metric label="Estimated payment" value={formatMoneyCents(result.estimatedPaymentCents)} sub="P&I + escrow + PMI + HOA" testid="value-afford-payment" />
            <Metric label="Front-end DTI" value={`${(result.frontEndDTI * 100).toFixed(1)}%`} sub="Housing ÷ gross monthly income (cap 28%)" testid="value-afford-front-dti" />
            <Metric label="Back-end DTI" value={`${(result.backEndDTI * 100).toFixed(1)}%`} sub="Housing + debts ÷ gross monthly income (cap 36%)" testid="value-afford-back-dti" />
            <Metric
              label="What limits the price"
              value={result.bindingCap === 'front-end' ? 'Front-end DTI' : result.bindingCap === 'back-end' ? 'Back-end DTI' : 'Your budget'}
              sub={result.bindingCap === 'budget' ? `Your ${formatMoney(afford.budget)}/mo budget binds before the DTI caps` : 'Standard 28% / 36% DTI caps'}
              testid="value-afford-binding-cap"
            />
          </div>
          <div className="disclaimer">
            <strong>Estimates, not underwriting:</strong> Lenders use their own DTI limits, credit, reserves,
            and loan-type rules — a price that fits here is not a pre-approval, and a price above it is not
            automatically out of reach. Taxes and insurance are fixed annual amounts for the target home here;
            on a real home they scale with the price.
          </div>
        </>
      )}
    </div>
  );
}

function PayoffTargetSection({ tools, setTools, baseInput, rate, termYears, loanCents, invalid }) {
  const targetMonths = Math.round(tools.payoffTargetYears) * 12;
  const fullMonths = termYears * 12;
  const valid = !invalid && Number.isFinite(tools.payoffTargetYears) && tools.payoffTargetYears >= 1 && targetMonths < fullMonths;
  const extra = useMemo(
    () => (valid
      ? safe(() => payoffTargetPayment({
        principalCents: loanCents, annualRatePct: rate, termYears, targetPayoffMonths: targetMonths,
      }))
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [valid, loanCents, rate, termYears, targetMonths],
  );
  const summary = useMemo(
    () => (valid && extra !== null
      ? safe(() => extraPlanSummary(
        { ...baseInput, termYears, annualRatePct: rate },
        [{ kind: 'monthly', amountCents: extra }],
      ))
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [valid, extra, baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, baseInput.startDate, termYears, rate],
  );
  return (
    <div data-testid="tool-payoff-target">
      <div className="panel-title">
        <h3>Payoff-target calculator</h3>
        <small>How much extra per month to pay off by a year you pick?</small>
      </div>
      <div className="field-grid">
        <Field id="payoff-target-years" label="Pay off the loan in (years)">
          <div className="input-wrap">
            <input
              id="payoff-target-years"
              data-testid="input-payoff-target-years"
              type="number" min="1" max="40" step="1"
              value={Number.isFinite(tools.payoffTargetYears) ? tools.payoffTargetYears : 0}
              onChange={(event) => setTools({ payoffTargetYears: clampNumber(event.target.valueAsNumber, 1, 40) })}
              inputMode="numeric"
            />
          </div>
        </Field>
      </div>
      {invalid ? (
        <div className="empty-state" data-testid="status-payoff-target-empty">
          Enter a valid loan on the Calculator tab first.
        </div>
      ) : targetMonths >= fullMonths ? (
        <div className="empty-state" data-testid="status-payoff-target-no-extra">
          That target is at or after your current {termYears}-year payoff — no extra payment is needed.
        </div>
      ) : !valid || extra === null || !summary ? (
        <div className="empty-state" data-testid="status-payoff-target-empty">
          Enter a target payoff year shorter than your {termYears}-year term.
        </div>
      ) : (
        <>
          <div className="metric-grid">
            <Metric label="Extra principal needed / mo" value={formatMoneyCents(extra)} sub={`On top of your ${formatMoneyCents(monthlyPiFromSummary(summary))} P&I payment`} testid="value-payoff-target-extra" />
            <Metric label="New payoff" value={summary.payoffDateLabel} sub={`${summary.plan.payoffMonths} monthly payments`} testid="value-payoff-target-date" />
            <Metric label="Interest saved" value={formatMoneyCents(summary.interestSavedCents)} sub={`${summary.monthsSaved} months sooner`} testid="value-payoff-target-saved" />
            <Metric label="Total extra contributed" value={formatMoneyCents(summary.totalExtraCents)} sub={`Over ${summary.plan.payoffMonths} months`} testid="value-payoff-target-total-extra" />
          </div>
          <p className="field-hint">
            The extra is rounded up to whole cents so it is enough to hit the target month. Applied as extra
            principal every month, starting with the first payment.
          </p>
        </>
      )}
    </div>
  );
}

function monthlyPiFromSummary(summary) {
  return summary && summary.plan ? summary.plan.monthlyPaymentCents : 0;
}

function PmiSection({ schedule, homePriceCents, invalid }) {
  const result = useMemo(
    () => (!invalid && schedule ? safe(() => pmiRemovalEstimate({ schedule, homeValueCents: homePriceCents })) : null),
    [invalid, schedule, homePriceCents],
  );
  return (
    <div data-testid="tool-pmi">
      <div className="panel-title">
        <h3>PMI removal estimator</h3>
        <small>When does the balance fall to 80% of the home&rsquo;s value?</small>
      </div>
      {invalid || !schedule || !result ? (
        <div className="empty-state" data-testid="status-pmi-empty">
          Enter a valid loan on the Calculator tab first.
        </div>
      ) : !result.pmiApplies ? (
        <div className="empty-state" data-testid="status-pmi-none">
          No PMI is charged on this loan — either the down payment is at least 20% or the monthly PMI is $0.
          There is nothing to remove.
        </div>
      ) : result.removalMonth === null ? (
        <div className="empty-state" data-testid="status-pmi-never">
          PMI is charged every month of this loan&rsquo;s term — the balance never falls to 80% of the home
          value before payoff. You have paid {formatMoneyCents(result.totalPmiCents)} in PMI by then.
        </div>
      ) : (
        <>
          <div className="metric-grid">
            <Metric label="Monthly PMI" value={formatMoneyCents(result.monthlyPmiCents)} sub="While the balance is above 80%" testid="value-pmi-monthly" />
            <Metric label="PMI drops" value={result.removalDateLabel} sub={`Loan month ${result.removalMonth}`} testid="value-pmi-removal-date" />
            <Metric label="Months of PMI left" value={String(result.monthsUntilRemoval)} sub={`From the first payment`} testid="value-pmi-months-left" />
            <Metric label="Total PMI until then" value={formatMoneyCents(result.totalPmiCents)} sub={`${result.monthsUntilRemoval} × ${formatMoneyCents(result.monthlyPmiCents)}`} testid="value-pmi-total" />
          </div>
          <p className="field-hint">
            This uses the original home value, the same basis the calculator models PMI on. A re-appraisal at
            today&rsquo;s value can remove PMI sooner — ask your lender what they require, and whether they
            remove it automatically or only on request.
          </p>
        </>
      )}
    </div>
  );
}

function BiweeklySection({ baseInput, rate, termYears, monthlyPiCents, invalid }) {
  const summary = useMemo(
    () => (!invalid
      ? safe(() => extraPlanSummary(
        { ...baseInput, termYears, annualRatePct: rate },
        [{ kind: 'biweekly', amountCents: 0, startMonth: null, endMonth: null }],
      ))
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invalid, baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, baseInput.startDate, termYears, rate],
  );
  return (
    <div data-testid="tool-biweekly">
      <div className="panel-title">
        <h3>Biweekly calculator</h3>
        <small>Half a payment every two weeks, from the Extra Payments planner&rsquo;s model</small>
      </div>
      {invalid || !summary ? (
        <div className="empty-state" data-testid="status-biweekly-empty">
          Enter a valid loan on the Calculator tab first.
        </div>
      ) : (
        <>
          <div className="metric-grid">
            <Metric label="Half-payment every 2 weeks" value={formatMoneyCents(Math.round(monthlyPiCents / 2))} sub={`Half of your ${formatMoneyCents(monthlyPiCents)} P&I payment`} testid="value-biweekly-half" />
            <Metric label="New payoff" value={summary.payoffDateLabel} sub={`${summary.plan.payoffMonths} monthly payments`} testid="value-biweekly-payoff" />
            <Metric label="Interest saved" value={formatMoneyCents(summary.interestSavedCents)} sub={`${summary.monthsSaved} months sooner`} testid="value-biweekly-saved" />
            <Metric label="Total extra contributed" value={formatMoneyCents(summary.totalExtraCents)} sub="Third half-payments in 3-due-date months" testid="value-biweekly-total-extra" />
          </div>
          <p className="field-hint">
            This is the same biweekly model as the Extra Payments tab: half the regular payment every 14 days
            from the loan start date. In a month where three biweekly due dates land, the third half-payment
            goes to principal. It is modeled explicitly from the cadence, not faked as one extra monthly
            payment a year — so the start day matters.
          </p>
        </>
      )}
    </div>
  );
}

function RecastSection({ tools, setTools, rate, balanceCents, remainingMonths, invalid }) {
  const lumpCents = dollarsToCents(tools.recastLump);
  const valid = !invalid && Number.isFinite(tools.recastLump) && tools.recastLump > 0 && lumpCents < balanceCents;
  const result = useMemo(
    () => (valid
      ? safe(() => recast({ balanceCents, annualRatePct: rate, remainingMonths, lumpSumCents: lumpCents }))
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [valid, balanceCents, rate, remainingMonths, lumpCents],
  );
  return (
    <div data-testid="tool-recast">
      <div className="panel-title">
        <h3>Recast calculator</h3>
        <small>Pay a lump sum, keep the same rate and payoff date, lower the payment</small>
      </div>
      <div className="field-grid">
        <Field id="recast-lump" label="Lump sum toward principal">
          <MoneyInput id="recast-lump" value={tools.recastLump} onChange={(value) => setTools({ recastLump: value })} step={1000} />
        </Field>
      </div>
      {invalid ? (
        <div className="empty-state" data-testid="status-recast-empty">
          Enter a valid loan on the Calculator tab first.
        </div>
      ) : !valid ? (
        <div className="empty-state" data-testid="status-recast-empty">
          Enter a lump sum above $0 and below the current balance ({formatMoneyCents(balanceCents)}).
        </div>
      ) : !result ? (
        <div className="empty-state" data-testid="status-recast-empty">
          Enter a lump sum above $0 and below the current balance.
        </div>
      ) : (
        <>
          <div className="metric-grid">
            <Metric label="New balance" value={formatMoneyCents(result.newBalanceCents)} sub={`After ${formatMoneyCents(lumpCents)} toward principal`} testid="value-recast-balance" />
            <Metric label="New P&I payment" value={formatMoneyCents(result.newPaymentCents)} sub={`Was ${formatMoneyCents(result.oldPaymentCents)}`} testid="value-recast-payment" />
            <Metric label="Monthly savings" value={formatMoneyCents(result.monthlySavingsCents)} sub={`Same ${remainingMonths}-month remaining term`} testid="value-recast-savings" />
            <Metric label="Total interest saved" value={formatMoneyCents(result.interestSavedCents)} sub="Same rate, same payoff date" testid="value-recast-interest-saved" />
          </div>
          <p className="field-hint">
            A recast re-amortizes the smaller balance over the months you have left — the term does not
            restart, unlike a refinance. Not every lender offers recasts, and most charge a small fee — ask
            yours before counting on it.
          </p>
        </>
      )}
    </div>
  );
}

function ClosingSection({ tools, setTools, downPayment, invalid }) {
  const namedItems = (tools.closingItems ?? []).filter((item) => item && String(item.name ?? '').trim() !== '');
  const result = useMemo(
    () => (!invalid
      ? safe(() => closingCostEstimate({
        items: namedItems.map((item) => ({ name: item.name, amountCents: dollarsToCents(item.amount) })),
        downPaymentCents: dollarsToCents(downPayment),
        sellerCreditsCents: dollarsToCents(tools.sellerCredits),
      }))
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invalid, JSON.stringify(namedItems), downPayment, tools.sellerCredits],
  );
  const updateItem = (index, patch) => {
    const items = (tools.closingItems ?? []).map((item, i) => (i === index ? { ...item, ...patch } : item));
    setTools({ closingItems: items });
  };
  return (
    <div data-testid="tool-closing">
      <div className="panel-title">
        <h3>Closing costs &amp; cash to close</h3>
        <small>Line items from the lender&rsquo;s estimate, added up</small>
      </div>
      <div className="field-grid">
        <Field id="closing-credits" label="Seller credits / concessions">
          <MoneyInput id="closing-credits" value={tools.sellerCredits} onChange={(value) => setTools({ sellerCredits: value })} step={100} />
        </Field>
        <div className="field">
          <label>Down payment (from your loan)</label>
          <div className="switchline">
            <span data-testid="value-closing-down">{formatMoney(downPayment)}</span>
          </div>
        </div>
      </div>
      <div className="closing-items" data-testid="closing-items">
        {(tools.closingItems ?? []).map((item, i) => (
          <div className="closing-item-row" key={i}>
            <div className="input-wrap">
              <input
                aria-label={`Closing cost name ${i + 1}`}
                data-testid={`input-closing-name-${i}`}
                type="text"
                value={item.name}
                onChange={(event) => updateItem(i, { name: event.target.value })}
                placeholder="Fee name"
              />
            </div>
            <MoneyInput id={`closing-amount-${i}`} value={item.amount} onChange={(value) => updateItem(i, { amount: value })} step={100} />
            <button
              type="button"
              className="auth-link-btn"
              data-testid={`button-closing-remove-${i}`}
              onClick={() => setTools({ closingItems: (tools.closingItems ?? []).filter((_, j) => j !== i) })}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
      <div className="scenario-actions">
        <button
          type="button"
          className="scenario-action-btn"
          data-testid="button-closing-add"
          onClick={() => setTools({ closingItems: [...(tools.closingItems ?? []), { name: '', amount: 0 }] })}
        >
          Add a line item
        </button>
      </div>
      <p className="field-hint">Rows without a name are ignored until named. Edit the amounts to match your lender&rsquo;s estimate — the defaults are placeholders, not quotes.</p>
      {invalid || !result ? (
        <div className="empty-state" data-testid="status-closing-empty">
          Enter a valid loan on the Calculator tab first.
        </div>
      ) : (
        <div className="metric-grid">
          <Metric label="Closing costs" value={formatMoneyCents(result.closingCostsCents)} sub={`${result.items.length} line item${result.items.length === 1 ? '' : 's'}`} testid="value-closing-total" />
          <Metric label="Cash to close" value={formatMoneyCents(result.cashToCloseCents)} sub={`Down ${formatMoneyCents(result.downPaymentCents)} + closing ${formatMoneyCents(result.closingCostsCents)} − credits ${formatMoneyCents(result.sellerCreditsCents)}`} testid="value-closing-cash" />
        </div>
      )}
    </div>
  );
}

function TaxSection({ tools, setTools, taxAnnualCents, insuranceAnnualCents, pmiMonthlyCents, monthlyPiCents, invalid }) {
  const result = useMemo(
    () => (!invalid
      ? safe(() => taxIncreaseImpact({
        taxAnnualCents, insuranceAnnualCents, pmiMonthlyCents,
        piMonthlyCents: monthlyPiCents, newTaxAnnualCents: dollarsToCents(tools.newTax),
      }))
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invalid, taxAnnualCents, insuranceAnnualCents, pmiMonthlyCents, monthlyPiCents, tools.newTax],
  );
  return (
    <div data-testid="tool-tax">
      <div className="panel-title">
        <h3>Property-tax increase simulator</h3>
        <small>What a higher tax bill does to the monthly payment</small>
      </div>
      <div className="field-grid">
        <Field id="tax-new" label="New annual property tax">
          <MoneyInput id="tax-new" value={tools.newTax} onChange={(value) => setTools({ newTax: value })} step={100} />
        </Field>
      </div>
      {invalid || !result ? (
        <div className="empty-state" data-testid="status-tax-empty">
          Enter a valid loan on the Calculator tab first.
        </div>
      ) : (
        <>
          <div className="metric-grid">
            <Metric label="Monthly payment now" value={formatMoneyCents(result.oldTotalMonthlyCents)} sub={`Escrow ${formatMoneyCents(result.oldEscrowMonthlyCents)}/mo`} testid="value-tax-old-total" />
            <Metric label="Monthly payment after" value={formatMoneyCents(result.newTotalMonthlyCents)} sub={`Escrow ${formatMoneyCents(result.newEscrowMonthlyCents)}/mo`} testid="value-tax-new-total" />
            <Metric label="Monthly increase" value={formatMoneyCents(result.monthlyIncreaseCents)} sub="P&I does not change — only escrow does" testid="value-tax-monthly-increase" />
            <Metric label="Annual increase" value={formatMoneyCents(result.annualIncreaseCents)} sub="Over 12 months" testid="value-tax-annual-increase" />
          </div>
          <p className="field-hint">
            A tax change flows straight into escrow: the increase ÷ 12 lands on the monthly payment. Your
            lender may also adjust the escrow cushion, so the actual change can differ slightly.
          </p>
        </>
      )}
    </div>
  );
}

function CompareSection({ tools, setTools, baseInput, rate, termYears, loanCents, pmiMonthlyCents, homePriceCents, invalid }) {
  const downAltCents = Math.round((homePriceCents / 100) * (tools.compareDownPct / 100)) * 100;
  const rows = useMemo(
    () => (!invalid
      ? safe(() => compareScenarios(
        { ...baseInput, termYears, annualRatePct: rate },
        [
          { name: `Rate ${tools.compareRate}%`, overrides: { annualRatePct: tools.compareRate } },
          {
            name: `Down ${tools.compareDownPct}%`,
            overrides: {
              principalCents: homePriceCents - downAltCents,
              pmiMonthlyCents: tools.compareDownPct < 20 ? pmiMonthlyCents : 0,
            },
          },
        ],
      ))
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invalid, baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, baseInput.startDate, rate, termYears, tools.compareRate, tools.compareDownPct, downAltCents, pmiMonthlyCents, homePriceCents],
  );
  return (
    <div data-testid="tool-compare">
      <div className="panel-title">
        <h3>Rate &amp; down-payment comparison</h3>
        <small>Same home, a different rate or a different down payment</small>
      </div>
      <div className="field-grid">
        <SuffixInput
          id="compare-rate" label="Compare rate" value={tools.compareRate}
          onChange={(value) => setTools({ compareRate: value })} suffix="%" step={0.125} max={25}
        />
        <Field id="compare-down-pct" label="Compare down payment (%)">
          <div className="input-wrap has-suffix">
            <input
              id="compare-down-pct"
              data-testid="input-compare-down-pct"
              type="number" min="0" max="100" step="1"
              value={Number.isFinite(tools.compareDownPct) ? tools.compareDownPct : 0}
              onChange={(event) => setTools({ compareDownPct: clampNumber(event.target.valueAsNumber, 0, 100) })}
              inputMode="decimal"
            />
            <span className="input-affix right">%</span>
          </div>
        </Field>
      </div>
      {invalid || !rows ? (
        <div className="empty-state" data-testid="status-compare-empty">
          Enter a valid loan on the Calculator tab first.
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="schedule-table" data-testid="table-compare">
              <thead>
                <tr>
                  <th>Option</th>
                  <th>Loan</th>
                  <th>Monthly P&amp;I</th>
                  <th>Total interest</th>
                  <th>Interest saved</th>
                  <th>Payoff</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={row.name} data-testid={`compare-row-${i}`}>
                    <td className="year-cell">{row.name}</td>
                    <td data-testid={`value-compare-${i}-loan`}>
                      {i === 0 ? formatMoneyCents(loanCents) : i === 1 ? formatMoneyCents(loanCents) : formatMoneyCents(homePriceCents - downAltCents)}
                    </td>
                    <td data-testid={`value-compare-${i}-payment`}>{formatMoneyCents(row.monthlyPaymentCents)}</td>
                    <td data-testid={`value-compare-${i}-interest`}>{formatMoneyCents(row.totalInterestCents)}</td>
                    <td data-testid={`value-compare-${i}-saved`}>{formatMoneyCents(row.interestSavedCents)}</td>
                    <td data-testid={`value-compare-${i}-payoff`}>{formatMonthLabel(row.payoffDateISO)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="field-hint">
            The down-payment comparison keeps the same home price and changes the loan — and PMI, which applies
            below 20% down. Interest saved is measured against your current loan.
          </p>
        </>
      )}
    </div>
  );
}

function ArmSection({ tools, setTools, baseInput, rate, termYears, invalid }) {
  const armParams = {
    initialRatePct: tools.armRate,
    fixedYears: tools.armFixed,
    adjustEveryMonths: tools.armInterval,
    changePp: tools.armChange,
    lifetimeCapPct: Math.max(tools.armCap, tools.armRate),
  };
  const armSchedule = useMemo(
    () => (!invalid
      ? safe(() => buildSchedule({ ...baseInput, termYears, annualRatePct: tools.armRate, arm: armParams }))
      : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invalid, baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, baseInput.startDate, termYears, tools.armRate, tools.armFixed, tools.armInterval, tools.armChange, tools.armCap],
  );
  const fixedSchedule = useMemo(
    () => (!invalid ? safe(() => buildSchedule({ ...baseInput, termYears, annualRatePct: rate })) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [invalid, baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, baseInput.startDate, termYears, rate],
  );
  const armStats = useMemo(() => {
    if (!armSchedule) return null;
    const payments = armSchedule.monthly.map((r) => r.paymentCents);
    const first = payments[0];
    const firstChangeIndex = payments.findIndex((p) => p !== first);
    return {
      initialCents: first,
      afterFirstAdjustmentCents: firstChangeIndex === -1 ? first : payments[firstChangeIndex],
      afterFirstAdjustmentMonth: firstChangeIndex === -1 ? null : firstChangeIndex + 1,
      maxCents: Math.max(...payments),
    };
  }, [armSchedule]);
  return (
    <div data-testid="tool-arm">
      <div className="panel-title">
        <h3>ARM simulator</h3>
        <small>The same adjustable-rate model as the Calculator tab, on its own</small>
      </div>
      <div className="field-grid">
        <SuffixInput
          id="arm-tool-rate" label="Initial ARM rate" value={tools.armRate}
          onChange={(value) => setTools(value > tools.armCap ? { armRate: value, armCap: value } : { armRate: value })} suffix="%" step={0.125} max={25}
        />
        <Field id="arm-tool-fixed" label="Initial fixed period">
          <div className="select-wrap">
            <select
              id="arm-tool-fixed"
              data-testid="select-arm-tool-fixed"
              value={tools.armFixed}
              onChange={(event) => setTools({ armFixed: Number(event.target.value) })}
            >
              <option value="3">3 years</option>
              <option value="5">5 years</option>
              <option value="7">7 years</option>
              <option value="10">10 years</option>
            </select>
          </div>
        </Field>
        <Field id="arm-tool-interval" label="Adjustment interval">
          <div className="select-wrap">
            <select
              id="arm-tool-interval"
              data-testid="select-arm-tool-interval"
              value={tools.armInterval}
              onChange={(event) => setTools({ armInterval: Number(event.target.value) })}
            >
              <option value="6">Every 6 months</option>
              <option value="12">Every 12 months</option>
            </select>
          </div>
        </Field>
        <SuffixInput
          id="arm-tool-change" label="Rate change / reset" value={tools.armChange}
          onChange={(value) => setTools({ armChange: value })} suffix="pp" step={0.125} min={-10} max={10}
        />
        <SuffixInput
          id="arm-tool-cap" label="Maximum lifetime rate" value={tools.armCap}
          onChange={(value) => setTools({ armCap: Math.max(value, tools.armRate) })} suffix="%" step={0.125} max={30}
        />
      </div>
      {invalid || !armSchedule || !fixedSchedule || !armStats ? (
        <div className="empty-state" data-testid="status-arm-empty">
          Enter a valid loan on the Calculator tab first.
        </div>
      ) : (
        <>
          <div className="metric-grid">
            <Metric label="Initial P&I payment" value={formatMoneyCents(armStats.initialCents)} sub={`First ${tools.armFixed * 12} months at ${tools.armRate}%`} testid="value-arm-initial" />
            <Metric
              label="Payment after first adjustment"
              value={formatMoneyCents(armStats.afterFirstAdjustmentCents)}
              sub={armStats.afterFirstAdjustmentMonth === null ? 'The rate never adjusts within the term' : `Month ${armStats.afterFirstAdjustmentMonth}, rate ${tools.armRate + tools.armChange}%`}
              testid="value-arm-after-first"
            />
            <Metric label="Highest P&I payment" value={formatMoneyCents(armStats.maxCents)} sub={`Capped at ${armParams.lifetimeCapPct}%`} testid="value-arm-max" />
            <Metric label="Total interest (ARM)" value={formatMoneyCents(armSchedule.totalInterestCents)} sub={`Payoff ${armSchedule.payoffDateLabel}`} testid="value-arm-interest" />
            <Metric label="Total interest (fixed)" value={formatMoneyCents(fixedSchedule.totalInterestCents)} sub={`Same loan at ${rate}% fixed`} testid="value-arm-fixed-interest" />
          </div>
          <p className="field-hint">
            ARM results are estimates only. Future rates, adjustment limits, index values, and contract terms
            vary; actual payments may differ. A negative change models a rate decrease.
          </p>
        </>
      )}
    </div>
  );
}

function InterestSection({ schedule, baseline, loanCents, invalid }) {
  if (invalid || !schedule || !baseline) {
    return (
      <div data-testid="tool-interest">
        <div className="panel-title">
          <h3>Interest summary</h3>
          <small>What the loan costs, in total</small>
        </div>
        <div className="empty-state" data-testid="status-interest-empty">
          Enter a valid loan on the Calculator tab first.
        </div>
      </div>
    );
  }
  const years = schedule.payoffMonths / 12;
  const interestPct = loanCents > 0 ? (schedule.totalInterestCents / loanCents) * 100 : 0;
  const saved = Math.max(0, baseline.totalInterestCents - schedule.totalInterestCents);
  return (
    <div data-testid="tool-interest">
      <div className="panel-title">
        <h3>Interest summary</h3>
        <small>What the loan costs, in total</small>
      </div>
      <div className="metric-grid">
        <Metric label="Total interest" value={formatMoneyCents(schedule.totalInterestCents)} sub={`Over ${schedule.payoffMonths} payments`} testid="value-interest-total" />
        <Metric label="Total principal & interest" value={formatMoneyCents(schedule.totalPrincipalCents + schedule.totalInterestCents)} sub={`Principal ${formatMoneyCents(loanCents)}`} testid="value-interest-total-pi" />
        <Metric label="Interest as % of the loan" value={`${interestPct.toFixed(1)}%`} sub="Total interest ÷ starting loan" testid="value-interest-pct" />
        <Metric label="Average interest / year" value={formatMoneyCents(Math.round(schedule.totalInterestCents / years))} sub={`Over ${years.toFixed(1)} years`} testid="value-interest-per-year" />
        {saved > 0 ? (
          <Metric label="Saved by your extra-payment plan" value={formatMoneyCents(saved)} sub={`Payoff ${schedule.payoffDateLabel} vs ${baseline.payoffDateLabel} without extras`} testid="value-interest-saved" />
        ) : null}
      </div>
      <p className="field-hint">
        Total principal &amp; interest here is scheduled P&amp;I only — taxes, insurance, and PMI are estimated
        separately and are not part of the loan.
      </p>
    </div>
  );
}
