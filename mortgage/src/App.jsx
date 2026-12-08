import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, BadgeCheck, Landmark, CircleDollarSign, SlidersHorizontal } from 'lucide-react';
import { monthlyPayment, buildSchedule } from './engine/mortgage-engine.js';
import { Field } from './components/Field.jsx';
import { MoneyInput } from './components/MoneyInput.jsx';
import { SuffixInput } from './components/SuffixInput.jsx';
import { BalanceChart } from './components/BalanceChart.jsx';
import { AmortizationTable } from './components/AmortizationTable.jsx';
import { CompareCards } from './components/CompareCards.jsx';
import { clampNumber, formatMoney, formatMoneyCents, dollarsToCents, centsToDollars } from './components/format.js';
// Phase 2 — auth foundation (guest mode kept). Everything below is inert
// while AUTH_ENABLED is false: no sign-in button, no guest banner, no
// local persistence, no import offer — the app behaves exactly as Phase 1.
import { AUTH_ENABLED } from './lib/authConfig.js';
import { loadGuestInputs, saveGuestInputs } from './lib/guestStorage.js';
import { useAuth } from './components/auth/AuthContext.jsx';
import { AccountMenu } from './components/auth/AccountMenu.jsx';
import { AuthModal } from './components/auth/AuthModal.jsx';
import { AccountSettings } from './components/auth/AccountSettings.jsx';
import { GuestBanner } from './components/auth/GuestBanner.jsx';
import { ImportOffer } from './components/auth/ImportOffer.jsx';

// Defaults exactly as the live app (§1.2). Do not change.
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
};

export default function App() {
  const { user } = useAuth();
  // Phase 2 guest persistence: when AUTH_ENABLED, a guest's inputs are
  // restored from the versioned localStorage key (guestStorage.js) and
  // saved back on every change — guest tier only, nothing leaves the
  // browser. When AUTH_ENABLED is false this initializer returns the
  // Phase 1 defaults untouched, and nothing is ever saved.
  const [inputs, setInputs] = useState(() => {
    if (!AUTH_ENABLED || typeof window === 'undefined') return DEFAULTS;
    return loadGuestInputs(window.localStorage, DEFAULTS) ?? DEFAULTS;
  });
  // Auth screens: null (closed) | 'signin' | 'signup' | 'reset' |
  // 'new-password' | 'mfa'. The calculator is never blocked by these —
  // there is no sign-in gate; the modal is a doorway to saving, not a wall.
  const [authView, setAuthView] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Scenario for the WHOLE results column (Phase 1 fix (b), see BUILD-NOTES.md).
  const [scenario, setScenario] = useState('current');
  // Payoff dates are anchored to today (no loan start date input in Phase 1).
  const [startDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Guest persistence, write side: guests only. Once signed in, the local
  // key is left alone — it holds the guest's pre-sign-in work for the
  // one-click import offer, and signed-in saves arrive in Phase 3.
  useEffect(() => {
    if (!AUTH_ENABLED || user || typeof window === 'undefined') return;
    saveGuestInputs(window.localStorage, inputs);
  }, [inputs, user]);

  // Password-recovery links land back on mortgage.html with a recovery
  // hash (type=recovery); Supabase sets the session from it. Open the
  // set-a-new-password screen for them.
  useEffect(() => {
    if (!AUTH_ENABLED || typeof window === 'undefined') return;
    if (window.location.hash.includes('type=recovery')) setAuthView('new-password');
  }, []);

  const set = (key, value) => setInputs((prev) => ({ ...prev, [key]: value }));

  const downPct = inputs.price > 0 ? Math.min(100, (inputs.down / inputs.price) * 100) : 0;
  const loan = Math.max(0, inputs.price - inputs.down);
  const pmiApplies = inputs.price > 0 && downPct < 20;
  const invalid = inputs.price <= 0 || inputs.down > inputs.price || loan <= 0;

  const pmiMonthlyCents = pmiApplies ? dollarsToCents(inputs.pmi) : 0;
  const escrowPlusPmi = (inputs.tax + inputs.insurance) / 12 + (pmiApplies ? inputs.pmi : 0);

  const baseInput = {
    principalCents: dollarsToCents(loan),
    taxAnnualCents: dollarsToCents(inputs.tax),
    insuranceAnnualCents: dollarsToCents(inputs.insurance),
    pmiMonthlyCents,
    homePriceCents: dollarsToCents(inputs.price),
    startDate,
  };

  // Active scenario parameters: the selector drives hero, at-a-glance,
  // compare cards, chart, and table — all of them, together.
  const activeParams = useMemo(() => {
    if (scenario === '15') return { termYears: 15, annualRatePct: inputs.rate, arm: null };
    if (scenario === '30') return { termYears: 30, annualRatePct: inputs.rate, arm: null };
    if (scenario === 'arm' && inputs.armEnabled) {
      return {
        termYears: inputs.term,
        annualRatePct: inputs.armRate,
        arm: { fixedMonths: inputs.armFixed * 12, interval: inputs.armInterval, change: inputs.armChange, cap: inputs.armCap },
      };
    }
    return { termYears: inputs.term, annualRatePct: inputs.rate, arm: null };
  }, [scenario, inputs.term, inputs.rate, inputs.armEnabled, inputs.armRate, inputs.armFixed, inputs.armInterval, inputs.armChange, inputs.armCap]);

  // Active schedule (with extra) and its no-extra baseline for the same scenario.
  const activeSchedule = useMemo(
    () => buildSchedule({ ...baseInput, ...activeParams, extraAnnualCents: dollarsToCents(inputs.extra) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, activeParams, inputs.extra, startDate],
  );
  const activeBaseline = useMemo(
    () => buildSchedule({ ...baseInput, ...activeParams, extraAnnualCents: 0 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, activeParams, startDate],
  );

  // ARM schedule (with extra, current term) for the compare card.
  const armSchedule = useMemo(
    () =>
      inputs.armEnabled
        ? buildSchedule({
            ...baseInput,
            termYears: inputs.term,
            annualRatePct: inputs.armRate,
            extraAnnualCents: dollarsToCents(inputs.extra),
            arm: { fixedMonths: inputs.armFixed * 12, interval: inputs.armInterval, change: inputs.armChange, cap: inputs.armCap },
          })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inputs.armEnabled, baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, inputs.term, inputs.armRate, inputs.extra, inputs.armFixed, inputs.armInterval, inputs.armChange, inputs.armCap, startDate],
  );

  // Hero: P&I for the ACTIVE scenario (initial payment for ARM) + escrow + PMI.
  const heroPiCents = monthlyPayment(dollarsToCents(loan), activeParams.annualRatePct, activeParams.termYears * 12);
  const heroTotal = centsToDollars(heroPiCents) + escrowPlusPmi;

  // Savings strip, measured against the ACTIVE scenario's no-extra baseline.
  const interestSavedCents = Math.max(0, activeBaseline.totalInterestCents - activeSchedule.totalInterestCents);
  const monthsSaved = Math.max(0, activeBaseline.payoffMonths - activeSchedule.payoffMonths);
  const soonerLabel = `${Math.floor(monthsSaved / 12)} yr${Math.floor(monthsSaved / 12) === 1 ? '' : 's'} ${monthsSaved % 12} mo`;

  // Which compare card carries the "Current" marker.
  const activeCard =
    scenario === '15' ? '15' : scenario === '30' ? '30' : scenario === 'arm' && inputs.armEnabled ? 'arm' : String(inputs.term);
  const scenarioValue = scenario === 'arm' && !inputs.armEnabled ? 'current' : scenario;

  return (
    <div className="app-shell">
      <header className="topbar">
        {/* Phase 2 copy note: "Your numbers stay on this device" is still
            true for everyone — guests save only to this browser, and
            signed-in users save nothing to their account yet (account
            saving lands in Phase 3). Revisit this line when Phase 3 ships. */}
        <div className="topbar-note">
          <ShieldCheck size={15} /> Your numbers stay on this device
        </div>
        <div className="topbar-actions">
          <AccountMenu onOpenAuth={setAuthView} onOpenSettings={() => setSettingsOpen(true)} />
        </div>
      </header>
      <GuestBanner onSignIn={() => setAuthView('signin')} />
      <ImportOffer defaults={DEFAULTS} />
      <AuthModal view={authView} onViewChange={setAuthView} onClose={() => setAuthView(null)} />
      <AccountSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <main className="page-wrap">
        <div className="page-heading">
          <div>
            <div className="eyebrow">A clearer way home</div>
            <h1>Mortgage calculator</h1>
            <p>Build a realistic picture of your monthly costs, then see how a different term or extra payments could change the journey.</p>
          </div>
          <div className="trust-note">
            <BadgeCheck size={16} /> Estimates for planning, not a loan offer
          </div>
        </div>

        <div className="layout">
          <section className="panel input-panel" aria-label="Mortgage assumptions">
            <div className="panel-title">
              <h2>Your home &amp; loan</h2>
              <small>Update any value</small>
            </div>

            <div className="field-grid">
              <Field id="home-price" label="Home price">
                <MoneyInput id="home-price" value={inputs.price} onChange={(value) => set('price', value)} step={5000} />
              </Field>

              <Field id="down-payment" label="Down payment" full>
                <div className="down-payment-pair">
                  <div className="input-wrap has-prefix">
                    <span className="input-affix">$</span>
                    <input
                      id="down-payment"
                      data-testid="input-down-payment"
                      type="text"
                      min="0"
                      max={inputs.price}
                      step="1000"
                      value={Number.isFinite(inputs.down) ? inputs.down.toLocaleString('en-US') : 0}
                      onChange={(event) =>
                        set('down', clampNumber(parseFloat(String(event.target.value).replace(/[^0-9.-]/g, '')) || 0))
                      }
                      inputMode="decimal"
                    />
                  </div>
                  <div className="inline-control">
                    <input
                      aria-label="Down payment percentage"
                      data-testid="input-down-payment-percent"
                      type="number"
                      min="0"
                      max="100"
                      step=".5"
                      value={downPct.toFixed(1)}
                      onChange={(event) =>
                        set('down', Math.round((inputs.price * clampNumber(event.target.valueAsNumber, 0, 100)) / 100))
                      }
                      inputMode="decimal"
                    />
                    <span>%</span>
                  </div>
                </div>
                <div className="range-line">
                  <input
                    aria-label="Down payment slider"
                    data-testid="input-down-payment-slider"
                    type="range"
                    min="0"
                    max={Math.max(inputs.price, 1)}
                    step="1000"
                    value={Math.min(inputs.down, inputs.price)}
                    onChange={(event) => set('down', Number(event.target.value))}
                  />
                  <span>{downPct.toFixed(1)}%</span>
                </div>
              </Field>

              <SuffixInput
                id="fixed-rate"
                label="Annual fixed rate"
                value={inputs.rate}
                onChange={(value) => set('rate', value)}
                suffix="%"
                step={0.125}
                max={25}
              />

              <Field id="loan-term" label="Loan term">
                <div className="select-wrap">
                  <select
                    id="loan-term"
                    data-testid="select-loan-term"
                    value={inputs.term}
                    onChange={(event) => set('term', Number(event.target.value))}
                  >
                    <option value="30">30 years</option>
                    <option value="15">15 years</option>
                  </select>
                </div>
              </Field>
            </div>

            <div className="section-label">
              <Landmark size={14} /> Estimated escrow
            </div>
            <div className="field-grid">
              <Field id="property-tax" label="Annual property tax">
                <MoneyInput id="property-tax" value={inputs.tax} onChange={(value) => set('tax', value)} step={100} />
              </Field>
              <Field id="home-insurance" label="Annual homeowners insurance">
                <MoneyInput id="home-insurance" value={inputs.insurance} onChange={(value) => set('insurance', value)} step={100} />
              </Field>
              {pmiApplies ? (
                <Field id="monthly-pmi" label="Monthly PMI" hint="Estimated">
                  <MoneyInput id="monthly-pmi" value={inputs.pmi} onChange={(value) => set('pmi', value)} step={10} />
                </Field>
              ) : (
                <div className="field full">
                  <div className="switchline">
                    <ShieldCheck size={15} /> Down payment is at least 20%; PMI is excluded from this estimate.
                  </div>
                </div>
              )}
            </div>

            <div className="section-label">
              <CircleDollarSign size={14} /> Payoff strategy
            </div>
            <div className="field-grid">
              <Field id="annual-extra" label="Annual extra principal" hint="Paid once at month 12">
                <MoneyInput id="annual-extra" value={inputs.extra} onChange={(value) => set('extra', value)} step={250} />
              </Field>
              <div className="field">
                <label htmlFor="annual-extra">Payment cadence</label>
                <div className="switchline">
                  <span>Applied every 12 months, starting after year one. Extra principal cannot exceed the remaining balance.</span>
                </div>
              </div>
            </div>

            <div className="section-label">
              <SlidersHorizontal size={14} /> Compare an adjustable rate
            </div>
            <div className="field-grid">
              <div className="field full">
                <label className="switchline" htmlFor="arm-enable">
                  <input
                    id="arm-enable"
                    data-testid="toggle-arm"
                    type="checkbox"
                    checked={inputs.armEnabled}
                    onChange={(event) => set('armEnabled', event.target.checked)}
                  />
                  Include an ARM estimate alongside fixed-rate scenarios
                </label>
              </div>
              {inputs.armEnabled ? (
                <>
                  <SuffixInput
                    id="arm-initial-rate"
                    label="Initial ARM rate"
                    value={inputs.armRate}
                    onChange={(value) => {
                      set('armRate', value);
                      if (value > inputs.armCap) set('armCap', value);
                    }}
                    suffix="%"
                    step={0.125}
                    max={25}
                  />
                  <Field id="arm-fixed-period" label="Initial fixed period">
                    <div className="select-wrap">
                      <select
                        id="arm-fixed-period"
                        data-testid="select-arm-fixed-period"
                        value={inputs.armFixed}
                        onChange={(event) => set('armFixed', Number(event.target.value))}
                      >
                        <option value="3">3 years</option>
                        <option value="5">5 years</option>
                        <option value="7">7 years</option>
                        <option value="10">10 years</option>
                      </select>
                    </div>
                  </Field>
                  <Field id="arm-interval" label="Adjustment interval">
                    <div className="select-wrap">
                      <select
                        id="arm-interval"
                        data-testid="select-arm-interval"
                        value={inputs.armInterval}
                        onChange={(event) => set('armInterval', Number(event.target.value))}
                      >
                        <option value="6">Every 6 months</option>
                        <option value="12">Every 12 months</option>
                      </select>
                    </div>
                  </Field>
                  <SuffixInput
                    id="arm-change"
                    label="Estimated rate change / reset"
                    value={inputs.armChange}
                    onChange={(value) => set('armChange', value)}
                    suffix="pp"
                    step={0.125}
                    min={-10}
                    max={10}
                  />
                  <SuffixInput
                    id="arm-lifetime-cap"
                    label="Maximum lifetime rate"
                    value={inputs.armCap}
                    onChange={(value) => set('armCap', Math.max(value, inputs.armRate))}
                    suffix="%"
                    step={0.125}
                    max={30}
                  />
                  <div className="field full">
                    <span className="field-hint">
                      A negative change models a rate decrease. The estimated rate is held between reset dates and capped at the maximum rate.
                    </span>
                  </div>
                </>
              ) : null}
            </div>

            {invalid ? (
              <div className="error-text" role="alert" data-testid="status-input-error">
                {inputs.price <= 0
                  ? 'Enter a home price greater than zero.'
                  : inputs.down > inputs.price
                    ? 'Down payment cannot be greater than the home price.'
                    : 'Enter a loan amount greater than zero.'}
              </div>
            ) : null}
          </section>

          <div className="results-column">
            <section className="hero-result" aria-label="Estimated monthly payment">
              <div className="result-kicker">Estimated total monthly payment</div>
              <div className="main-payment" data-testid="value-monthly-total">
                {invalid ? '—' : formatMoney(heroTotal)}
                <span> / month</span>
              </div>
              <div className="result-caption">
                Principal &amp; interest plus estimated taxes, insurance{pmiApplies ? ' and PMI' : ''}
              </div>
              <div className="hero-detail-row">
                <div className="hero-detail">
                  <strong data-testid="value-monthly-pi">{invalid ? '—' : formatMoneyCents(heroPiCents)}</strong>
                  <span>Principal &amp; interest</span>
                </div>
                <div className="hero-detail">
                  <strong data-testid="value-monthly-escrow">{invalid ? '—' : formatMoney(escrowPlusPmi)}</strong>
                  <span>Estimated escrow</span>
                </div>
                <div className="hero-detail">
                  <strong data-testid="value-loan-amount">{invalid ? '—' : formatMoney(loan)}</strong>
                  <span>Starting loan amount</span>
                </div>
              </div>
            </section>

            <section className="panel metric-panel">
              <div className="metric-heading">
                <h2>At a glance</h2>
                <span>Based on your current fixed-rate selection</span>
              </div>
              {invalid ? (
                <div className="empty-state" data-testid="status-calculator-empty">
                  Enter a valid home price and down payment to see estimates.
                </div>
              ) : (
                <div className="metric-grid">
                  <div className="metric-item">
                    <div className="metric-label">Total principal &amp; interest</div>
                    <div className="metric-value" data-testid="value-total-pi">
                      {formatMoneyCents(activeSchedule.totalPrincipalCents + activeSchedule.totalInterestCents)}
                    </div>
                    <div className="metric-sub">Over {activeSchedule.payoffMonths} monthly payments</div>
                  </div>
                  <div className="metric-item">
                    <div className="metric-label">Total interest</div>
                    <div className="metric-value" data-testid="value-total-interest">
                      {formatMoneyCents(activeSchedule.totalInterestCents)}
                    </div>
                    <div className="metric-sub">Principal: {formatMoney(loan)}</div>
                  </div>
                  <div className="metric-item">
                    <div className="metric-label">Estimated payoff</div>
                    <div className="metric-value" data-testid="value-payoff-date">
                      {activeSchedule.payoffDateLabel}
                    </div>
                    <div className="metric-sub">
                      {Math.floor(activeSchedule.payoffMonths / 12)} yr {activeSchedule.payoffMonths % 12} mo from now
                    </div>
                  </div>
                </div>
              )}
              {!invalid && inputs.extra > 0 ? (
                <>
                  <div className="baseline-note" data-testid="summary-baseline-comparison">
                    <strong>Baseline (no extra principal):</strong> total principal &amp; interest{' '}
                    {formatMoneyCents(activeBaseline.totalPrincipalCents + activeBaseline.totalInterestCents)} · total
                    interest {formatMoneyCents(activeBaseline.totalInterestCents)} · payoff{' '}
                    {activeBaseline.payoffDateLabel}.
                  </div>
                  <div className="savings-strip" data-testid="summary-extra-savings">
                    <span>With {formatMoney(inputs.extra)} extra principal each year</span>
                    <strong>{formatMoneyCents(interestSavedCents)} less interest</strong>
                    <em>{soonerLabel} sooner</em>
                  </div>
                </>
              ) : null}
            </section>

            <section className="panel comparison-panel">
              <div className="metric-heading">
                <h2>Compare payoff paths</h2>
                <span>Same loan amount &amp; fees</span>
              </div>
              {invalid ? (
                <div className="empty-state">Valid loan details are needed to compare payment scenarios.</div>
              ) : (
                <>
                  <CompareCards
                    loanCents={dollarsToCents(loan)}
                    rate={inputs.rate}
                    termYears={inputs.term}
                    escrowPlusPmiDollars={escrowPlusPmi}
                    pmiCents={pmiMonthlyCents}
                    taxCents={dollarsToCents(inputs.tax)}
                    insuranceCents={dollarsToCents(inputs.insurance)}
                    homePriceCents={dollarsToCents(inputs.price)}
                    extraAnnualCents={dollarsToCents(inputs.extra)}
                    armEnabled={inputs.armEnabled}
                    armSchedule={armSchedule}
                    armRate={inputs.armRate}
                    activeCard={activeCard}
                  />
                  <div className="arm-note" data-testid="text-comparison-note">
                    {inputs.armEnabled
                      ? 'ARM results are estimates only. Future rates, adjustment limits, index values, and contract terms vary; actual payments may differ.'
                      : 'Fixed-rate comparisons show scheduled monthly principal and interest with the same estimated escrow. Extra payments are reflected in interest and payoff estimates.'}
                  </div>
                </>
              )}
            </section>

            <section className="panel chart-panel">
              <div className="chart-title-row">
                <div>
                  <h2>Balance over time</h2>
                  <p>See how the loan balance changes as principal is paid down.</p>
                </div>
                <div className="legend">
                  <span className="legend-item">
                    <i className="legend-dot" /> Scheduled
                  </span>
                  {inputs.extra > 0 ? (
                    <span className="legend-item">
                      <i className="legend-dot extra" /> With extra
                    </span>
                  ) : null}
                </div>
              </div>
              {!invalid ? (
                <BalanceChart standard={activeBaseline} accelerated={activeSchedule} showExtra={inputs.extra > 0} />
              ) : null}
            </section>

            <section className="panel schedule-panel">
              <div className="schedule-head">
                <div>
                  <h2>Annual amortization schedule</h2>
                  <p>Principal &amp; interest amortize the loan; housing costs are estimates and not part of the loan balance.</p>
                </div>
                <div className="schedule-control">
                  <label htmlFor="schedule-scenario" className="field-hint">
                    Scenario
                  </label>
                  <select
                    id="schedule-scenario"
                    data-testid="select-schedule-scenario"
                    value={scenarioValue}
                    onChange={(event) => setScenario(event.target.value)}
                  >
                    <option value="current">Current term</option>
                    <option value="15">15-year fixed</option>
                    <option value="30">30-year fixed</option>
                    {inputs.armEnabled ? <option value="arm">ARM estimate</option> : null}
                  </select>
                </div>
              </div>
              {invalid ? (
                <div className="empty-state" style={{ margin: '0 16px 16px' }}>
                  A valid loan is needed to build the annual schedule.
                </div>
              ) : (
                <AmortizationTable rows={activeSchedule.yearly} scenarioKey={scenarioValue} />
              )}
              <div className="disclaimer">
                <strong>About these estimates:</strong> Scheduled payments use standard monthly amortization. Taxes,
                homeowners insurance, and PMI are estimated separately, can change over time, and are excluded from loan
                principal and interest. PMI is modeled while the balance is above 80% of home price. Actual lender terms,
                fees, escrow amounts, and payoff timing may differ.
              </div>
            </section>
          </div>
        </div>

        <div className="footer-note">A planning estimate to help you ask better questions.</div>
      </main>
    </div>
  );
}
