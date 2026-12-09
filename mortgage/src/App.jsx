import { useEffect, useMemo, useRef, useState } from 'react';
import { ShieldCheck, BadgeCheck, Landmark, CircleDollarSign, SlidersHorizontal, CalendarDays } from 'lucide-react';
import { monthlyPayment, applyExtraPayments, extraPlanSummary, yearlyBreakdown, firstPaymentDateFor, actualPaymentSummary } from './engine/mortgage-engine.js';
import { Field } from './components/Field.jsx';
import { MoneyInput } from './components/MoneyInput.jsx';
import { SuffixInput } from './components/SuffixInput.jsx';
import { BalanceChart } from './components/BalanceChart.jsx';
import { CompareCards } from './components/CompareCards.jsx';
import { Dashboard } from './components/Dashboard.jsx';
import { MonthlySchedule } from './components/MonthlySchedule.jsx';
import { YearlyBreakdown } from './components/YearlyBreakdown.jsx';
import { ExtraPayments } from './components/ExtraPayments.jsx';
import { Equity } from './components/Equity.jsx';
import { Scenarios } from './components/Scenarios.jsx';
import { RefinanceTools } from './components/RefinanceTools.jsx';
import { PaymentsReports } from './components/PaymentsReports.jsx';
import { paymentRecordToEngine } from './lib/paymentRecords.js';
import { Tabs } from './components/Tabs.jsx';
import { uiRulesToEngineRules, isSimpleAnnualPlan, simpleAnnualAmount, describePlan, makeUiRule, isValidISODate } from './lib/extraPlan.js';
import { DEFAULT_APPRECIATION_RATE } from './lib/equityAssumptions.js';
import { DEFAULT_REFINANCE, DEFAULT_AFFORDABILITY, defaultTools } from './lib/toolInputs.js';
import { clampNumber, formatMoney, formatMoneyCents, dollarsToCents, centsToDollars } from './components/format.js';
// Phase 2 — auth foundation (guest mode kept). Everything below is inert
// while AUTH_ENABLED is false: no sign-in button, no guest banner, no
// local persistence, no import offer — the app behaves exactly as Phase 1.
import { AUTH_ENABLED } from './lib/authConfig.js';
import { loadGuestInputs, saveGuestInputs, saveToolInputs } from './lib/guestStorage.js';
import { supabase } from './lib/supabaseClient.js';
import { loadUserMortgage, saveUserMortgage } from './lib/mortgageApi.js';
import { useAuth } from './components/auth/AuthContext.jsx';
import { AccountMenu } from './components/auth/AccountMenu.jsx';
import { AuthModal } from './components/auth/AuthModal.jsx';
import { AccountSettings } from './components/auth/AccountSettings.jsx';
import { GuestBanner } from './components/auth/GuestBanner.jsx';
import { ImportOffer } from './components/auth/ImportOffer.jsx';

// Defaults exactly as the live app (§1.2). Do not change the money/rate
// defaults. Phase 3 adds: loan start date (today, new-purchase mode),
// first payment date (one month after the start month, day 1 — the
// engine's convention), and a manual current home value (starts at the
// purchase price; appreciation modeling is Phase 5).
function defaultInputs() {
  const startDate = new Date().toISOString().slice(0, 10);
  return {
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
    startDate,
    firstPaymentDate: firstPaymentDateFor(startDate),
    homeValue: 425000,
    // Phase 4 — the Extra Payment Planner rule set (UI rules, dollars +
    // ISO dates; see extraPlan.js). `extra` is the simple-mode mirror:
    // the annual amount when the rules are exactly one annual rule, else
    // 0. The Calculator tab's annual input edits the rules, not `extra`.
    extraRules: [],
    // Phase 5 — the Equity Tracker appreciation assumption (see
    // equityAssumptions.js): the base annual rate, plus optional
    // per-year overrides keyed by 1-based loan year. Default 3%.
    appreciationRate: DEFAULT_APPRECIATION_RATE,
    appreciationPerYear: {},
    // Phase 6 — named scenario copies of the loan (see scenarios.js).
    // Guests persist them in the versioned key; signed-in users in the
    // `scenarios` table. Editing a scenario never touches these inputs.
    scenarios: [],
    // Phase 7 — Refinance & Tools inputs (see toolInputs.js). Guests
    // persist them in the versioned key; signed-in users keep them
    // locally too — no Phase 2 table fits throwaway tool inputs, so the
    // account save/load path ignores these keys and App preserves them
    // across the account load (see below).
    refinance: { ...DEFAULT_REFINANCE },
    affordability: { ...DEFAULT_AFFORDABILITY },
    tools: defaultTools(),
    // Phase 8 — actual payment records (see paymentRecords.js).
    // Guests persist them in the versioned key; signed-in users in
    // the `payment_records` table. The scheduled side is never stored.
    payments: [],
  };
}
const DEFAULTS = defaultInputs();

const TERM_OPTIONS = [10, 15, 20, 25, 30];

export default function App() {
  const { user } = useAuth();
  // Phase 2 guest persistence: when AUTH_ENABLED, a guest's inputs are
  // restored from the versioned localStorage key (guestStorage.js) and
  // saved back on every change — guest tier only, nothing leaves the
  // browser. When AUTH_ENABLED is false this initializer returns the
  // Phase 1 defaults untouched, and nothing is ever saved.
  const [inputs, setInputs] = useState(() => {
    if (!AUTH_ENABLED || typeof window === 'undefined') return DEFAULTS;
    const loaded = loadGuestInputs(window.localStorage, DEFAULTS) ?? DEFAULTS;
    // Phase 3 saved state has only `extra` (annual dollars), no rule set:
    // adopt it as the simple-mode annual rule so nothing is lost.
    if (loaded.extraRules.length === 0 && loaded.extra > 0) {
      return {
        ...loaded,
        extraRules: [makeUiRule('annual', { amount: loaded.extra, month: 12 })],
      };
    }
    // Keep the simple-mode mirror honest with the loaded rule set.
    return { ...loaded, extra: simpleAnnualAmount(loaded.extraRules) };
  });
  // Auth screens: null (closed) | 'signin' | 'signup' | 'reset' |
  // 'new-password' | 'mfa'. The calculator is never blocked by these —
  // there is no sign-in gate; the modal is a doorway to saving, not a wall.
  const [authView, setAuthView] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Scenario for the WHOLE results column (Phase 1 fix (b), see BUILD-NOTES.md).
  const [scenario, setScenario] = useState('current');
  // Phase 3 — tab navigation (§16). Overview is the landing view.
  const [tab, setTab] = useState('overview');
  // Custom term years, remembered when the user switches between the
  // preset terms and "Custom…".
  const [customTermYears, setCustomTermYears] = useState(7);
  // First payment date follows the start date until the user edits it
  // directly; after that, changing the start date leaves it alone.
  const [firstPaymentTouched, setFirstPaymentTouched] = useState(false);
  // Phase 3 — signed-in account persistence. mortgageId is the user's
  // active mortgages row (null until one is loaded or created);
  // accountReady gates autosave so nothing is written before the load
  // has answered (a save from defaults could otherwise create a row
  // that overwrites nothing but duplicates a row the load would find).
  const [mortgageId, setMortgageId] = useState(null);
  const [accountReady, setAccountReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle'); // idle | loading | saving | saved | error
  const lastSavedRef = useRef('');
  // Phase 7 — latest inputs for the sign-in load merge below (the load
  // effect closes over [user] only, so it reads the tool keys through
  // this ref instead of a stale closure).
  const inputsRef = useRef(inputs);
  inputsRef.current = inputs;

  // Guest persistence, write side: guests only. Once signed in, the local
  // key is left alone — it holds the guest's pre-sign-in work for the
  // one-click import offer, and signed-in saves go to the account.
  useEffect(() => {
    if (!AUTH_ENABLED || user || typeof window === 'undefined') return;
    saveGuestInputs(window.localStorage, inputs);
  }, [inputs, user]);

  // Phase 7 — signed-in users keep their tool inputs locally too: the
  // account save never writes them (no table fits), so the tool keys
  // are merge-written into the versioned guest key. saveToolInputs
  // touches only the tool keys of an existing entry and never creates
  // one, so the import offer can never be triggered by tool use.
  useEffect(() => {
    if (!AUTH_ENABLED || !user || typeof window === 'undefined') return;
    saveToolInputs(window.localStorage, {
      refinance: inputs.refinance,
      affordability: inputs.affordability,
      tools: inputs.tools,
    });
  }, [inputs.refinance, inputs.affordability, inputs.tools, user]);

  // Signed-in load: on sign-in, fetch the user's saved mortgage (if any)
  // and adopt it. Never silently merges: the account row replaces the
  // calculator state only when a row exists; with no row, the current
  // state stands and the first autosave creates the row from it.
  useEffect(() => {
    if (!AUTH_ENABLED || !user) {
      setAccountReady(false);
      setMortgageId(null);
      setSaveStatus('idle');
      return;
    }
    let cancelled = false;
    setAccountReady(false);
    setSaveStatus('loading');
    loadUserMortgage(supabase, user.id, DEFAULTS)
      .then((loaded) => {
        if (cancelled) return;
        if (loaded) {
          // Phase 7: the account row carries no tool inputs — keep the
          // ones already in state (guest-loaded or edited this session).
          // The save baseline is the merged state, so adopting the row
          // does not trigger a spurious autosave.
          const prev = inputsRef.current;
          const merged = {
            ...loaded.inputs,
            refinance: prev.refinance,
            affordability: prev.affordability,
            tools: prev.tools,
          };
          setInputs(merged);
          setMortgageId(loaded.mortgageId);
          lastSavedRef.current = JSON.stringify(merged);
        }
        setAccountReady(true);
        setSaveStatus(loaded ? 'saved' : 'idle');
      })
      .catch(() => {
        if (cancelled) return;
        // Load failure: keep the calculator usable on its current state
        // and let autosave retry the write side; never blank the page.
        setAccountReady(true);
        setSaveStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Signed-in autosave: debounced write of the calculator inputs to the
  // user's mortgages row (created on first save). Skips when nothing
  // changed since the last successful save.
  useEffect(() => {
    if (!AUTH_ENABLED || !user || !accountReady) return;
    const serialized = JSON.stringify(inputs);
    if (serialized === lastSavedRef.current) return;
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      saveUserMortgage(supabase, user.id, inputs, mortgageId)
        .then((id) => {
          setMortgageId(id);
          lastSavedRef.current = serialized;
          setSaveStatus('saved');
        })
        .catch(() => setSaveStatus('error'));
    }, 800);
    return () => clearTimeout(timer);
  }, [inputs, user, accountReady, mortgageId]);

  // After a one-click guest import, adopt the imported row: it is the
  // user's newest saved mortgage, and the local copy is already cleared
  // by the import itself.
  const handleImported = async () => {
    if (!AUTH_ENABLED || !user) return;
    try {
      const loaded = await loadUserMortgage(supabase, user.id, DEFAULTS);
      if (loaded) {
        // Phase 7: keep the tool inputs already in state — the imported
        // row carries none, and the local copy is already cleared.
        const prev = inputsRef.current;
        const merged = {
          ...loaded.inputs,
          refinance: prev.refinance,
          affordability: prev.affordability,
          tools: prev.tools,
        };
        setInputs(merged);
        setMortgageId(loaded.mortgageId);
        lastSavedRef.current = JSON.stringify(merged);
        setSaveStatus('saved');
      }
    } catch {
      setSaveStatus('error');
    }
  };

  // Password-recovery links land back on mortgage.html with a recovery
  // hash (type=recovery); Supabase sets the session from it. Open the
  // set-a-new-password screen for them.
  useEffect(() => {
    if (!AUTH_ENABLED || typeof window === 'undefined') return;
    if (window.location.hash.includes('type=recovery')) setAuthView('new-password');
  }, []);

  const set = (key, value) => setInputs((prev) => ({ ...prev, [key]: value }));
  // Phase 4 — replace the planner rule set and keep the simple-mode
  // `extra` mirror in sync (annual amount when the set is exactly one
  // annual rule, else 0). Every schedule in the app derives from these
  // rules, so the planner, Calculator, chart, dashboard, and both
  // schedule views always agree.
  const setExtraRules = (newRules) => {
    setInputs((prev) => ({ ...prev, extraRules: newRules, extra: simpleAnnualAmount(newRules) }));
  };
  const setStartDate = (value) => {
    // A half-typed date box yields "" in Chrome; firstPaymentDateFor
    // throws on that, so only derive the first payment date from a
    // complete YYYY-MM-DD value — otherwise keep the previous one.
    setInputs((prev) => ({
      ...prev,
      startDate: value,
      firstPaymentDate: firstPaymentTouched
        ? prev.firstPaymentDate
        : isValidISODate(value)
          ? firstPaymentDateFor(value)
          : prev.firstPaymentDate,
    }));
  };
  const setFirstPaymentDate = (value) => {
    setFirstPaymentTouched(true);
    set('firstPaymentDate', value);
  };

  const downPct = inputs.price > 0 ? Math.min(100, (inputs.down / inputs.price) * 100) : 0;
  const loan = Math.max(0, inputs.price - inputs.down);
  const pmiApplies = inputs.price > 0 && downPct < 20;
  const invalid = inputs.price <= 0 || inputs.down > inputs.price || loan <= 0;
  // Typing guard (Dec 8, 2026): while the user is mid-keystroke, a date
  // box can hold "" and the price/down payment can make the loan <= 0.
  // The engine throws on those states, and a throw during render used to
  // unmount the whole app (white page). `blocked` gates every engine call
  // below; the UI branches on it exactly like `invalid` and shows the
  // input-error message instead.
  const dateError = !isValidISODate(inputs.startDate)
    ? 'Enter a valid loan start date.'
    : !isValidISODate(inputs.firstPaymentDate)
      ? 'Enter a valid first payment date.'
      : null;
  const blocked = invalid || dateError !== null;
  const isCustomTerm = !TERM_OPTIONS.includes(inputs.term);

  const pmiMonthlyCents = pmiApplies ? dollarsToCents(inputs.pmi) : 0;
  const escrowPlusPmi = (inputs.tax + inputs.insurance) / 12 + (pmiApplies ? inputs.pmi : 0);

  const baseInput = {
    principalCents: dollarsToCents(loan),
    taxAnnualCents: dollarsToCents(inputs.tax),
    insuranceAnnualCents: dollarsToCents(inputs.insurance),
    pmiMonthlyCents,
    homePriceCents: dollarsToCents(inputs.price),
    startDate: inputs.startDate,
  };

  // Active scenario parameters: the selector drives hero, at-a-glance,
  // compare cards, chart, dashboard, and both schedule views — all of
  // them, together. ARM uses the engine's documented shape
  // (initialRatePct / fixedYears / adjustEveryMonths / changePp /
  // lifetimeCapPct); Phase 1/2 passed the wrong keys here, which threw
  // inside buildSchedule whenever ARM was enabled — fixed in Phase 3.
  const armParams = useMemo(
    () => ({
      initialRatePct: inputs.armRate,
      fixedYears: inputs.armFixed,
      adjustEveryMonths: inputs.armInterval,
      changePp: inputs.armChange,
      lifetimeCapPct: inputs.armCap,
    }),
    [inputs.armRate, inputs.armFixed, inputs.armInterval, inputs.armChange, inputs.armCap],
  );
  const activeParams = useMemo(() => {
    if (scenario === '15') return { termYears: 15, annualRatePct: inputs.rate, arm: null };
    if (scenario === '30') return { termYears: 30, annualRatePct: inputs.rate, arm: null };
    if (scenario === 'arm' && inputs.armEnabled) {
      return { termYears: inputs.term, annualRatePct: inputs.armRate, arm: armParams };
    }
    return { termYears: inputs.term, annualRatePct: inputs.rate, arm: null };
  }, [scenario, inputs.term, inputs.rate, inputs.armEnabled, inputs.armRate, armParams]);

  // Phase 4 — engine rules for the planner (cents/months), derived from
  // the UI rule set. The active schedule (with plan) and its no-extra
  // baseline come from one extraPlanSummary call so the planner, hero,
  // at-a-glance, compare cards, chart, dashboard, and both schedule views
  // all run on the same two schedules.
  const engineRules = useMemo(
    () => (blocked ? [] : uiRulesToEngineRules(inputs.extraRules, inputs.startDate)),
    [blocked, inputs.extraRules, inputs.startDate],
  );
  const extraSummary = useMemo(
    () => (blocked ? null : extraPlanSummary({ ...baseInput, ...activeParams }, engineRules)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [blocked, baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, baseInput.startDate, activeParams, engineRules],
  );
  const activeSchedule = extraSummary?.plan ?? null;
  const activeBaseline = extraSummary?.baseline ?? null;
  const activeYearly = useMemo(
    () =>
      blocked || !activeSchedule
        ? null
        : yearlyBreakdown({
            schedule: activeSchedule,
            // Same >= 1-cent clamp the Dashboard uses: clearing the home
            // value box must not throw inside yearlyBreakdown.
            homeValueCents: Math.max(1, dollarsToCents(inputs.homeValue)),
            // Phase 5: the Yearly Breakdown's estimated value and equity
            // now use the same appreciation assumption as the Equity tab,
            // so every tab agrees. (ExtraPayments keeps its own call
            // below, with the same assumption passed in.)
            appreciationPct: Number.isFinite(inputs.appreciationRate) ? inputs.appreciationRate : 0,
            appreciationByYear: inputs.appreciationPerYear,
          }),
    [blocked, activeSchedule, inputs.homeValue, inputs.appreciationRate, inputs.appreciationPerYear],
  );

  // ARM schedule (with the extra-payment plan, current term) for the compare card.
  const armSchedule = useMemo(
    () =>
      inputs.armEnabled && !blocked
        ? applyExtraPayments(
            {
              ...baseInput,
              termYears: inputs.term,
              annualRatePct: inputs.armRate,
              arm: armParams,
            },
            engineRules,
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inputs.armEnabled, blocked, baseInput.principalCents, baseInput.taxAnnualCents, baseInput.insuranceAnnualCents, baseInput.pmiMonthlyCents, baseInput.homePriceCents, baseInput.startDate, inputs.term, inputs.armRate, engineRules, armParams],
  );

  // Phase 8 — actual vs projected payment summary, shared by the
  // Dashboard (actual balance / paid-to-date) and the Payments &
  // Reports tab. Gated on `blocked` and a valid first payment date,
  // with a try/catch fallback: a corrupt record can never blank the
  // page (typing-crash rule, commit 43da7c2).
  const actualSummary = useMemo(() => {
    if (blocked || !activeSchedule || !isValidISODate(inputs.firstPaymentDate)) return null;
    try {
      return actualPaymentSummary({
        schedule: activeSchedule,
        records: (inputs.payments ?? []).map(paymentRecordToEngine),
        firstPaymentDateISO: inputs.firstPaymentDate,
        originalPrincipalCents: dollarsToCents(loan),
      });
    } catch {
      return null;
    }
  }, [blocked, activeSchedule, inputs.payments, inputs.firstPaymentDate, loan]);

  // Hero: P&I for the ACTIVE scenario (initial payment for ARM) + escrow + PMI.
  const heroPiCents = blocked
    ? 0
    : monthlyPayment(dollarsToCents(loan), activeParams.annualRatePct, activeParams.termYears * 12);
  const heroTotal = centsToDollars(heroPiCents) + escrowPlusPmi;

  // Savings strip, measured against the ACTIVE scenario's no-extra baseline.
  const interestSavedCents =
    activeSchedule && activeBaseline
      ? Math.max(0, activeBaseline.totalInterestCents - activeSchedule.totalInterestCents)
      : 0;
  const monthsSaved =
    activeSchedule && activeBaseline ? Math.max(0, activeBaseline.payoffMonths - activeSchedule.payoffMonths) : 0;
  const soonerLabel = `${Math.floor(monthsSaved / 12)} yr${Math.floor(monthsSaved / 12) === 1 ? '' : 's'} ${monthsSaved % 12} mo`;

  // Which compare card carries the "Current" marker.
  const activeCard =
    scenario === '15' ? '15' : scenario === '30' ? '30' : scenario === 'arm' && inputs.armEnabled ? 'arm' : String(inputs.term);
  const scenarioValue = scenario === 'arm' && !inputs.armEnabled ? 'current' : scenario;

  // Phase 3 copy: the line is now true per tier — guests save only to
  // this browser; signed-in users save to their account. (Phase 2 note
  // resolved: account saving landed in Phase 3.)
  const topbarNote = !AUTH_ENABLED
    ? 'Your numbers stay on this device'
    : user
      ? 'Saved to your account'
      : 'Your numbers stay in this browser — sign in to save them to your account';
  const saveStatusLabel =
    saveStatus === 'loading'
      ? 'Loading your saved mortgage…'
      : saveStatus === 'saving'
        ? 'Saving…'
        : saveStatus === 'saved'
          ? 'Saved to your account'
          : saveStatus === 'error'
            ? 'Save failed — your numbers are still here; try editing again'
            : '';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-note">
          <ShieldCheck size={15} /> {topbarNote}
        </div>
        <div className="topbar-actions">
          <AccountMenu onOpenAuth={setAuthView} onOpenSettings={() => setSettingsOpen(true)} />
        </div>
      </header>
      <GuestBanner onSignIn={() => setAuthView('signin')} />
      <ImportOffer defaults={DEFAULTS} onImported={handleImported} />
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

        <Tabs active={tab} onChange={setTab} />
        <div className="tab-bar-row">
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
          {AUTH_ENABLED && user && saveStatusLabel ? (
            <span className="save-status" data-testid="save-status">
              {saveStatusLabel}
            </span>
          ) : null}
        </div>

        {tab === 'overview' ? (
          <div className="results-column">
            <Dashboard
              schedule={activeSchedule}
              loanCents={dollarsToCents(loan)}
              priceCents={dollarsToCents(inputs.price)}
              homeValue={inputs.homeValue}
              onHomeValueChange={(value) => set('homeValue', value)}
              startDate={inputs.startDate}
              firstPaymentDate={inputs.firstPaymentDate}
              invalid={blocked}
              actual={actualSummary}
            />
          </div>
        ) : null}

        {tab === 'calculator' ? (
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
                      value={isCustomTerm ? 'custom' : String(inputs.term)}
                      onChange={(event) => {
                        if (event.target.value === 'custom') set('term', customTermYears);
                        else set('term', Number(event.target.value));
                      }}
                    >
                      <option value="10">10 years</option>
                      <option value="15">15 years</option>
                      <option value="20">20 years</option>
                      <option value="25">25 years</option>
                      <option value="30">30 years</option>
                      <option value="custom">Custom…</option>
                    </select>
                  </div>
                  {isCustomTerm ? (
                    <div className="inline-control" style={{ marginTop: 8 }}>
                      <input
                        aria-label="Custom loan term in years"
                        data-testid="input-custom-term"
                        type="number"
                        min="1"
                        max="40"
                        step="1"
                        value={inputs.term}
                        onChange={(event) => {
                          const years = clampNumber(event.target.valueAsNumber, 1, 40);
                          setCustomTermYears(years);
                          set('term', years);
                        }}
                        inputMode="numeric"
                      />
                      <span>yrs</span>
                    </div>
                  ) : null}
                </Field>
              </div>

              <div className="section-label">
                <CalendarDays size={14} /> Loan dates
              </div>
              <div className="field-grid">
                <Field id="start-date" label="Loan start date">
                  <div className="input-wrap">
                    <input
                      id="start-date"
                      data-testid="input-start-date"
                      type="date"
                      value={inputs.startDate}
                      onChange={(event) => setStartDate(event.target.value)}
                    />
                  </div>
                </Field>
                <Field id="first-payment-date" label="First payment date">
                  <div className="input-wrap">
                    <input
                      id="first-payment-date"
                      data-testid="input-first-payment-date"
                      type="date"
                      value={inputs.firstPaymentDate}
                      onChange={(event) => setFirstPaymentDate(event.target.value)}
                    />
                  </div>
                  <span className="field-hint">
                    First payment follows the start date until you edit it. Paid-to-date on the Overview counts
                    scheduled payments from this date.
                  </span>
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
              {isSimpleAnnualPlan(inputs.extraRules) || inputs.extraRules.length === 0 ? (
                <div className="field-grid">
                  <Field id="annual-extra" label="Annual extra principal" hint="Paid once at month 12">
                    <MoneyInput
                      id="annual-extra"
                      value={inputs.extra}
                      onChange={(value) => {
                        // Simple mode: the annual input IS the plan (one
                        // annual rule). Keep the planner's month when the
                        // plan is already a single annual rule.
                        const month = isSimpleAnnualPlan(inputs.extraRules)
                          ? inputs.extraRules[0].month ?? 12
                          : 12;
                        setExtraRules(value > 0 ? [makeUiRule('annual', { amount: value, month })] : []);
                      }}
                      step={250}
                    />
                  </Field>
                  <div className="field">
                    <label htmlFor="annual-extra">Payment cadence</label>
                    <div className="switchline">
                      <span>
                        Applied every 12 months, starting after year one. Extra principal cannot exceed the
                        remaining balance. For monthly, biweekly, lump-sum, or per-year plans, use the{' '}
                        <button type="button" className="auth-link-btn" onClick={() => setTab('extra')}>
                          Extra Payments tab
                        </button>
                        .
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="field-grid">
                  <div className="field full">
                    <div className="switchline">
                      <span>
                        You&rsquo;re using a custom extra-payment plan: <strong>{describePlan(inputs.extraRules)}</strong>.
                        Edit it on the{' '}
                        <button type="button" className="auth-link-btn" onClick={() => setTab('extra')}>
                          Extra Payments tab
                        </button>
                        , or{' '}
                        <button type="button" className="auth-link-btn" onClick={() => setExtraRules([])}>
                          switch back to the simple annual extra
                        </button>
                        .
                      </span>
                    </div>
                  </div>
                </div>
              )}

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

              {invalid || dateError ? (
                <div className="error-text" role="alert" data-testid="status-input-error">
                  {invalid
                    ? inputs.price <= 0
                      ? 'Enter a home price greater than zero.'
                      : inputs.down > inputs.price
                        ? 'Down payment cannot be greater than the home price.'
                        : 'Enter a loan amount greater than zero.'
                    : dateError}
                </div>
              ) : null}
            </section>

            <div className="results-column">
              <section className="hero-result" aria-label="Estimated monthly payment">
                <div className="result-kicker">Estimated total monthly payment</div>
                <div className="main-payment" data-testid="value-monthly-total">
                  {blocked ? '—' : formatMoney(heroTotal)}
                  <span> / month</span>
                </div>
                <div className="result-caption">
                  Principal &amp; interest plus estimated taxes, insurance{pmiApplies ? ' and PMI' : ''}
                </div>
                <div className="hero-detail-row">
                  <div className="hero-detail">
                    <strong data-testid="value-monthly-pi">{blocked ? '—' : formatMoneyCents(heroPiCents)}</strong>
                    <span>Principal &amp; interest</span>
                  </div>
                  <div className="hero-detail">
                    <strong data-testid="value-monthly-escrow">{blocked ? '—' : formatMoney(escrowPlusPmi)}</strong>
                    <span>Estimated escrow</span>
                  </div>
                  <div className="hero-detail">
                    <strong data-testid="value-loan-amount">{blocked ? '—' : formatMoney(loan)}</strong>
                    <span>Starting loan amount</span>
                  </div>
                </div>
              </section>

              <section className="panel metric-panel">
                <div className="metric-heading">
                  <h2>At a glance</h2>
                  <span>Based on your current fixed-rate selection</span>
                </div>
                {blocked ? (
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
                {!blocked && inputs.extraRules.length > 0 ? (
                  <>
                    <div className="baseline-note" data-testid="summary-baseline-comparison">
                      <strong>Baseline (no extra principal):</strong> total principal &amp; interest{' '}
                      {formatMoneyCents(activeBaseline.totalPrincipalCents + activeBaseline.totalInterestCents)} · total
                      interest {formatMoneyCents(activeBaseline.totalInterestCents)} · payoff{' '}
                      {activeBaseline.payoffDateLabel}.
                    </div>
                    <div className="savings-strip" data-testid="summary-extra-savings">
                      <span>With your extra-payment plan — {describePlan(inputs.extraRules)}</span>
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
                {blocked ? (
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
                      extraRules={engineRules}
                      startDate={inputs.startDate}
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
                    {inputs.extraRules.length > 0 ? (
                      <span className="legend-item">
                        <i className="legend-dot extra" /> With extra
                      </span>
                    ) : null}
                  </div>
                </div>
                {!blocked ? (
                  <BalanceChart standard={activeBaseline} accelerated={activeSchedule} showExtra={inputs.extraRules.length > 0} />
                ) : null}
              </section>
            </div>
          </div>
        ) : null}

        {tab === 'schedule' ? (
          <div className="results-column">
            <section className="panel schedule-panel">
              <div className="schedule-head">
                <div>
                  <h2>Monthly amortization schedule</h2>
                  <p>Every payment, month by month. Expand a year to see its 12 payments, or filter to one year.</p>
                </div>
              </div>
              {blocked ? (
                <div className="empty-state" style={{ margin: '0 16px 16px' }}>
                  A valid loan is needed to build the monthly schedule.
                </div>
              ) : (
                <MonthlySchedule schedule={activeSchedule} scenarioKey={scenarioValue} />
              )}
              <div className="disclaimer">
                <strong>About these estimates:</strong> Scheduled payments use standard monthly amortization. Taxes,
                homeowners insurance, and PMI are estimated separately, can change over time, and are excluded from loan
                principal and interest. PMI is modeled while the balance is above 80% of home price. Actual lender terms,
                fees, escrow amounts, and payoff timing may differ.
              </div>
            </section>
          </div>
        ) : null}

        {tab === 'yearly' ? (
          <div className="results-column">
            <section className="panel schedule-panel">
              <div className="schedule-head">
                <div>
                  <h2>Yearly breakdown</h2>
                  <p>The Mortgage Timeline: each year of the loan, with cumulative totals, equity, and payments remaining. Expand a year to see its 12 months.</p>
                </div>
              </div>
              {blocked || !activeYearly ? (
                <div className="empty-state" style={{ margin: '0 16px 16px' }}>
                  A valid loan is needed to build the yearly breakdown.
                </div>
              ) : (
                <YearlyBreakdown rows={activeYearly} monthly={activeSchedule.monthly} scenarioKey={scenarioValue} />
              )}
            </section>
          </div>
        ) : null}

        {tab === 'extra' ? (
          <div className="results-column">
            <ExtraPayments
              rules={inputs.extraRules}
              onRulesChange={setExtraRules}
              startDate={inputs.startDate}
              termYears={inputs.term}
              summary={blocked ? null : extraSummary}
              homeValueCents={Math.max(1, dollarsToCents(inputs.homeValue))}
              monthlyPiCents={heroPiCents}
              invalid={blocked}
              appreciationRate={inputs.appreciationRate}
              appreciationPerYear={inputs.appreciationPerYear}
            />
          </div>
        ) : null}

        {tab === 'equity' ? (
          <div className="results-column">
            <Equity
              schedule={activeSchedule}
              loanCents={dollarsToCents(loan)}
              homeValue={inputs.homeValue}
              onHomeValueChange={(value) => set('homeValue', value)}
              appreciationRate={inputs.appreciationRate}
              onAppreciationRateChange={(value) => set('appreciationRate', value)}
              appreciationPerYear={inputs.appreciationPerYear}
              onAppreciationPerYearChange={(value) => set('appreciationPerYear', value)}
              termYears={inputs.term}
              firstPaymentDate={inputs.firstPaymentDate}
              invalid={blocked}
            />
          </div>
        ) : null}

        {tab === 'scenarios' ? (
          <div className="results-column">
            <Scenarios
              scenarios={inputs.scenarios}
              onScenariosChange={(scenarios) => set('scenarios', scenarios)}
              base={inputs}
              invalid={blocked}
              onOpenRefinance={() => setTab('refinance')}
            />
          </div>
        ) : null}

        {tab === 'refinance' ? (
          <div className="results-column">
            <RefinanceTools
              refinance={inputs.refinance}
              onRefinanceChange={(value) => set('refinance', value)}
              affordability={inputs.affordability}
              onAffordabilityChange={(value) => set('affordability', value)}
              tools={inputs.tools}
              onToolsChange={(value) => set('tools', value)}
              baseInput={baseInput}
              loanCents={dollarsToCents(loan)}
              rate={inputs.rate}
              termYears={inputs.term}
              taxAnnualCents={dollarsToCents(inputs.tax)}
              insuranceAnnualCents={dollarsToCents(inputs.insurance)}
              pmiMonthlyCents={pmiMonthlyCents}
              homePriceCents={dollarsToCents(inputs.price)}
              downPayment={inputs.down}
              firstPaymentDate={inputs.firstPaymentDate}
              schedule={activeSchedule}
              baseline={activeBaseline}
              monthlyPiCents={heroPiCents}
              invalid={blocked}
            />
          </div>
        ) : null}

        {tab === 'payments' ? (
          <div className="results-column">
            <PaymentsReports
              schedule={activeSchedule}
              firstPaymentDate={inputs.firstPaymentDate}
              invalid={blocked}
              records={inputs.payments}
              onRecordsChange={(payments) => set('payments', payments)}
              loanCents={dollarsToCents(loan)}
              homeValueCents={Math.max(1, dollarsToCents(inputs.homeValue))}
              yearlyRows={activeYearly}
              scenarios={inputs.scenarios}
              base={inputs}
              monthlyPiCents={heroPiCents}
              escrowMonthlyCents={activeSchedule ? activeSchedule.escrowMonthlyCents : 0}
              pmiMonthlyCents={pmiMonthlyCents}
            />
          </div>
        ) : null}

        <div className="footer-note">A planning estimate to help you ask better questions.</div>
      </main>
    </div>
  );
}
