import { useMemo, useState } from 'react';
import { scenarioComparison } from '../engine/mortgage-engine.js';
import { Field } from './Field.jsx';
import { MoneyInput } from './MoneyInput.jsx';
import { SuffixInput } from './SuffixInput.jsx';
import { formatMoneyCents, dollarsToCents, clampNumber } from './format.js';
import {
  makeScenarioFromInputs,
  baseAsScenario,
  nextScenarioName,
  uniqueName,
  validateScenarioName,
  validateScenario,
  scenarioPmiApplies,
  scenarioToEngineInput,
  scenarioToEngineRules,
  describeScenario,
  buildPresetScenarios,
  PRESETS,
} from '../lib/scenarios.js';
import { describePlan } from '../lib/extraPlan.js';

/**
 * Scenario Comparison (Phase 6).
 *
 * Scenarios are named COPIES of the current loan — price, down payment,
 * rate, term, tax, insurance, PMI, the Extra Payment Planner rule set,
 * and the Equity Tracker appreciation assumption all travel with the
 * copy. Editing a scenario never changes the original mortgage: the
 * Calculator, Overview, and schedule tabs always show the original.
 *
 * Every figure in the table comes from the engine (scenarioComparison),
 * with balance/equity in the selected year from the Phase 5 equity
 * projections — the current loan uses the Equity tab's assumption and
 * each scenario uses its own, so the comparison reflects both.
 * whose values are transiently invalid (mid-keystroke) is shown as an
 * invalid row, never passed to the engine, so it can never blank the
 * page (the Dec 8 typing-crash rule, commit 43da7c2).
 *
 * Props: { scenarios, onScenariosChange, base, invalid }.
 * `base` is the App inputs object (the original mortgage). `invalid`
 * is the App-level `blocked` flag (bad loan inputs / bad dates).
 */

const COMPARE_YEARS = [1, 5, 10, 15, 20, 30];

function formatYearsSaved(years) {
  const n = Number(years) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

// Stable testid key for a row: the base row is 'base', scenario rows use
// a slug of the (unique) name. Scenario ids are random, so tests and the
// coordinator cannot address rows by id. Two names that slug identically
// ("15-year" vs "15 year") would share a key — names are unique, but the
// slug is not guaranteed unique; keep names slug-distinct in practice.
function rowKey(row) {
  if (row.isBase) return 'base';
  return String(row.name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'scenario';
}

export function Scenarios({ scenarios = [], onScenariosChange, base, invalid }) {
  const [compareYear, setCompareYear] = useState(5);
  const [selectedId, setSelectedId] = useState(null);
  const [notice, setNotice] = useState('');
  const [nameError, setNameError] = useState('');

  const updateScenario = (id, patch) => {
    onScenariosChange(scenarios.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const selected = scenarios.find((s) => s.id === selectedId) ?? null;

  // Comparison, memoized. The multi-scenario engine call is the fast
  // path; if it throws (a scenario the validator missed), each scenario
  // is retried on its own so one bad copy can never take the table down.
  const { rows, baseEntry } = useMemo(() => {
    if (invalid) return { rows: [], baseEntry: null };
    const baseScn = baseAsScenario(base);
    const baseInput = {
      ...scenarioToEngineInput(baseScn, base.startDate),
      extraRules: scenarioToEngineRules(baseScn, base.startDate),
    };
    const opts = {
      homeValueCents: Math.max(1, dollarsToCents(base.homeValue)),
      appreciationPct: Number.isFinite(base.appreciationRate) ? base.appreciationRate : 0,
      appreciationByYear: base.appreciationPerYear,
      compareYear,
    };
    const toEntry = (scn) => ({
      name: scn.name,
      overrides: scenarioToEngineInput(scn, base.startDate),
      extraRules: scenarioToEngineRules(scn, base.startDate),
      homeValueCents: dollarsToCents(Number(scn.price)),
      appreciationPct: scn.appreciationRate,
      appreciationByYear: scn.appreciationPerYear,
    });
    const entryByName = new Map();
    let baseRow = null;
    try {
      const entries = scenarioComparison(baseInput, scenarios.filter((s) => validateScenario(s) === null).map(toEntry), opts);
      baseRow = entries[0];
      for (const entry of entries.slice(1)) entryByName.set(entry.name, entry);
    } catch {
      try {
        baseRow = scenarioComparison(baseInput, [], opts)[0];
      } catch {
        return { rows: [], baseEntry: null };
      }
      for (const scn of scenarios) {
        if (validateScenario(scn) !== null) continue;
        try {
          entryByName.set(scn.name, scenarioComparison(baseInput, [toEntry(scn)], opts)[1]);
        } catch {
          // Left out of entryByName — the row renders as invalid below.
        }
      }
    }
    const built = [
      { id: 'base', name: 'Current loan', isBase: true, entry: baseRow, invalidReason: null },
      ...scenarios.map((scn) => {
        const reason = validateScenario(scn);
        return {
          id: scn.id,
          name: scn.name,
          scn,
          entry: reason === null ? entryByName.get(scn.name) ?? null : null,
          invalidReason: reason ?? (entryByName.has(scn.name) ? null : 'Could not compare this scenario — check its values.'),
        };
      }),
    ];
    return { rows: built, baseEntry: baseRow };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invalid, scenarios, base.price, base.down, base.rate, base.term, base.tax, base.insurance, base.pmi, base.startDate, base.homeValue, base.appreciationRate, base.appreciationPerYear, base.extraRules, compareYear]);

  const saveCurrent = () => {
    const name = nextScenarioName(scenarios);
    const scn = makeScenarioFromInputs(name, base);
    onScenariosChange([...scenarios, scn]);
    setSelectedId(scn.id);
    setNotice(`Saved "${name}" — a copy of your current loan. Edit it below; your original mortgage is unchanged.`);
  };

  const applyPreset = (presetId) => {
    const built = buildPresetScenarios(presetId, base);
    const taken = new Set(scenarios.map((s) => s.name.trim().toLowerCase()));
    const fresh = [];
    const skipped = [];
    for (const scn of built) {
      if (taken.has(scn.name.trim().toLowerCase())) skipped.push(scn.name);
      else {
        fresh.push(scn);
        taken.add(scn.name.trim().toLowerCase());
      }
    }
    if (fresh.length > 0) {
      onScenariosChange([...scenarios, ...fresh]);
      setSelectedId(fresh[0].id);
    }
    setNotice(
      skipped.length > 0
        ? `Already saved, skipped: ${skipped.join(', ')}.`
        : `${fresh.length} scenario${fresh.length === 1 ? '' : 's'} added — edit any of them below.`,
    );
  };

  const duplicateScenario = (scn) => {
    const copy = {
      ...scn,
      id: `scenario-${Date.now()}-${Math.floor(Math.random() * 1e9)}`,
      name: uniqueName(scn.name, scenarios),
      extraRules: scn.extraRules.map((r) => ({ ...r })),
      appreciationPerYear: { ...(scn.appreciationPerYear ?? {}) },
    };
    onScenariosChange([...scenarios, copy]);
    setSelectedId(copy.id);
    setNotice(`Duplicated as "${copy.name}".`);
  };

  const deleteScenario = (id) => {
    onScenariosChange(scenarios.filter((s) => s.id !== id));
    if (selectedId === id) setSelectedId(null);
    setNotice('');
  };

  const handleNameChange = (value) => {
    if (!selected) return;
    const error = validateScenarioName(value, scenarios, selected.id);
    if (error) {
      setNameError(error);
      return;
    }
    setNameError('');
    updateScenario(selected.id, { name: value.trim() === '' ? value : value });
  };

  const editorError = selected ? validateScenario(selected) : null;

  return (
    <section className="panel scenario-panel" data-testid="scenarios-panel" aria-label="Scenario comparison">
      <div className="panel-title">
        <h2>Scenario comparison</h2>
        <small>What-if copies of your loan</small>
      </div>
      <p className="scenario-intro">
        Scenarios are copies of your current loan. Editing one never changes your original mortgage — the
        Calculator, Overview, and schedule tabs always show the original. Each scenario keeps its own price,
        rate, term, extra-payment plan, and appreciation assumption.
      </p>

      <div className="scenario-actions">
        <button type="button" className="scenario-action-btn" data-testid="button-save-current-scenario" onClick={saveCurrent}>
          Save current loan as a scenario
        </button>
      </div>

      <div className="scenario-presets" aria-label="Preset comparisons">
        {PRESETS.map((preset) =>
          preset.comingSoon ? (
            <button
              key={preset.id}
              type="button"
              className="scenario-preset scenario-preset-planned"
              data-testid="button-preset-refinance"
              disabled
              aria-disabled="true"
              title="Planned — coming with Phase 7"
            >
              <strong>{preset.label}</strong>
              <span>{preset.hint} — compare your current loan with a new rate, term, and closing costs.</span>
              <em>Coming with Phase 7</em>
            </button>
          ) : (
            <button
              key={preset.id}
              type="button"
              className="scenario-preset"
              data-testid={`button-preset-${preset.id}`}
              onClick={() => applyPreset(preset.id)}
            >
              <strong>{preset.label}</strong>
              <span>{preset.hint}</span>
            </button>
          ),
        )}
      </div>

      {notice ? (
        <div className="scenario-notice" data-testid="text-scenario-notice">
          {notice}
        </div>
      ) : null}

      {invalid || !baseEntry ? (
        <div className="empty-state" data-testid="status-scenarios-empty">
          Enter a valid home price and down payment to compare scenarios.
        </div>
      ) : (
        <>
          <div className="scenario-year-row">
            <label htmlFor="scenario-year">Balance &amp; equity in year</label>
            <select
              id="scenario-year"
              data-testid="select-scenario-year"
              value={compareYear}
              onChange={(event) => setCompareYear(Number(event.target.value))}
            >
              {COMPARE_YEARS.map((year) => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
            </select>
          </div>

          <div className="table-wrap">
            <table className="schedule-table scenario-table" data-testid="scenario-table">
              <thead>
                <tr>
                  <th>Scenario</th>
                  <th>Monthly P&amp;I</th>
                  <th>Total / mo</th>
                  <th>Total principal</th>
                  <th>Total interest</th>
                  <th>Interest saved</th>
                  <th>Extra paid</th>
                  <th>Payoff</th>
                  <th>Years saved</th>
                  <th>Balance yr {compareYear}</th>
                  <th>Equity yr {compareYear}</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} data-testid={`scenario-row-${rowKey(row)}`}>
                    <td className="year-cell">
                      {row.name}
                      {row.scn ? <div className="scenario-sub">{describeScenario(row.scn)}</div> : <div className="scenario-sub">Your original mortgage</div>}
                      {row.invalidReason ? (
                        <div className="scenario-invalid" data-testid={`text-scenario-invalid-${rowKey(row)}`}>
                          {row.invalidReason}
                        </div>
                      ) : null}
                    </td>
                    {row.entry ? (
                      <>
                        <td data-testid={`value-scenario-${rowKey(row)}-monthly-pi`}>{formatMoneyCents(row.entry.monthlyPaymentCents)}</td>
                        <td data-testid={`value-scenario-${rowKey(row)}-monthly-total`}>{formatMoneyCents(row.entry.monthlyTotalCents)}</td>
                        <td data-testid={`value-scenario-${rowKey(row)}-total-principal`}>{formatMoneyCents(row.entry.totalPrincipalCents)}</td>
                        <td data-testid={`value-scenario-${rowKey(row)}-total-interest`}>{formatMoneyCents(row.entry.totalInterestCents)}</td>
                        <td data-testid={`value-scenario-${rowKey(row)}-interest-saved`}>{formatMoneyCents(row.entry.interestSavedCents)}</td>
                        <td data-testid={`value-scenario-${rowKey(row)}-extra`}>{formatMoneyCents(row.entry.extraContributedCents)}</td>
                        <td data-testid={`value-scenario-${rowKey(row)}-payoff`}>{row.entry.payoffDateLabel}</td>
                        <td data-testid={`value-scenario-${rowKey(row)}-years-saved`}>{formatYearsSaved(row.entry.yearsSaved)}</td>
                        <td data-testid={`value-scenario-${rowKey(row)}-balance-year`}>{formatMoneyCents(row.entry.balanceAtYearCents)}</td>
                        <td data-testid={`value-scenario-${rowKey(row)}-equity-year`}>{formatMoneyCents(row.entry.equityAtYearCents)}</td>
                      </>
                    ) : (
                      <td colSpan={10} className="scenario-invalid-cell">
                        —
                      </td>
                    )}
                    <td>
                      {row.scn ? (
                        <span className="scenario-row-actions">
                          <button type="button" className="auth-link-btn" data-testid={`button-scenario-edit-${rowKey(row)}`} onClick={() => setSelectedId(row.id)}>
                            Edit
                          </button>{' '}
                          <button type="button" className="auth-link-btn" data-testid={`button-scenario-duplicate-${rowKey(row)}`} onClick={() => duplicateScenario(row.scn)}>
                            Duplicate
                          </button>{' '}
                          <button type="button" className="auth-link-btn" data-testid={`button-scenario-delete-${rowKey(row)}`} onClick={() => deleteScenario(row.id)}>
                            Delete
                          </button>
                        </span>
                      ) : (
                        <span className="scenario-sub">Base</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="field-hint">
            Monthly P&amp;I is the scheduled principal-and-interest payment; Total / mo adds estimated escrow and
            the first month&rsquo;s PMI. Interest saved and years saved are measured against the current loan.
            Balance and equity use each scenario&rsquo;s own appreciation assumption (the current loan uses the
            Equity tab&rsquo;s assumption) — appreciation never changes the balance.
          </p>
        </>
      )}

      {scenarios.length === 0 && !invalid ? (
        <div className="empty-state" data-testid="status-scenarios-none">
          No scenarios yet. Save your current loan as a scenario, or try a preset above — then edit any copy to
          see how the numbers move.
        </div>
      ) : null}

      {selected ? (
        <div className="scenario-editor" data-testid="scenario-editor">
          <div className="panel-title">
            <h3>Edit scenario</h3>
            <small>{describeScenario(selected)}</small>
          </div>
          {editorError ? (
            <div className="error-text" role="alert" data-testid="text-scenario-editor-error">
              {editorError}
            </div>
          ) : null}
          {nameError ? (
            <div className="error-text" role="alert" data-testid="text-scenario-name-error">
              {nameError}
            </div>
          ) : null}
          <div className="field-grid">
            <Field id="scenario-name" label="Scenario name">
              <div className="input-wrap">
                <input
                  id="scenario-name"
                  data-testid="input-scenario-name"
                  type="text"
                  value={selected.name}
                  onChange={(event) => handleNameChange(event.target.value)}
                />
              </div>
            </Field>
            <Field id="scenario-price" label="Home price">
              <MoneyInput id="scenario-price" value={selected.price} onChange={(value) => updateScenario(selected.id, { price: value })} step={5000} />
            </Field>
            <Field id="scenario-down" label="Down payment">
              <MoneyInput id="scenario-down" value={selected.down} onChange={(value) => updateScenario(selected.id, { down: value })} step={1000} />
            </Field>
            <SuffixInput
              id="scenario-rate"
              label="Annual rate"
              value={selected.rate}
              onChange={(value) => updateScenario(selected.id, { rate: value })}
              suffix="%"
              step={0.125}
              max={25}
            />
            <Field id="scenario-term" label="Loan term (years)">
              <div className="input-wrap">
                <input
                  id="scenario-term"
                  data-testid="input-scenario-term"
                  type="number"
                  min="1"
                  max="40"
                  step="1"
                  value={Number.isFinite(selected.term) ? selected.term : 0}
                  onChange={(event) => updateScenario(selected.id, { term: clampNumber(event.target.valueAsNumber, 1, 40) })}
                  inputMode="numeric"
                />
              </div>
            </Field>
            <Field id="scenario-tax" label="Annual property tax">
              <MoneyInput id="scenario-tax" value={selected.tax} onChange={(value) => updateScenario(selected.id, { tax: value })} step={100} />
            </Field>
            <Field id="scenario-insurance" label="Annual homeowners insurance">
              <MoneyInput id="scenario-insurance" value={selected.insurance} onChange={(value) => updateScenario(selected.id, { insurance: value })} step={100} />
            </Field>
            {scenarioPmiApplies(selected) ? (
              <Field id="scenario-pmi" label="Monthly PMI">
                <MoneyInput id="scenario-pmi" value={selected.pmi} onChange={(value) => updateScenario(selected.id, { pmi: value })} step={10} />
              </Field>
            ) : null}
            <SuffixInput
              id="scenario-appreciation"
              label="Appreciation / yr"
              value={selected.appreciationRate}
              onChange={(value) => updateScenario(selected.id, { appreciationRate: clampNumber(value, -10, 20) })}
              suffix="%"
              step={0.25}
              min={-10}
              max={20}
            />
          </div>

          <div className="scenario-plan-row">
            <span>
              <strong>Extra-payment plan:</strong> {describePlan(selected.extraRules ?? [])}
            </span>
            <span className="scenario-row-actions">
              <button
                type="button"
                className="auth-link-btn"
                data-testid="button-scenario-use-current-plan"
                onClick={() => updateScenario(selected.id, { extraRules: (base.extraRules ?? []).map((r) => ({ ...r })) })}
              >
                Use current extra plan
              </button>{' '}
              <button
                type="button"
                className="auth-link-btn"
                data-testid="button-scenario-clear-plan"
                onClick={() => updateScenario(selected.id, { extraRules: [] })}
              >
                Clear extra plan
              </button>
            </span>
          </div>
          <div className="scenario-plan-row">
            <span>
              <strong>Appreciation:</strong> {selected.appreciationRate}% per year
              {selected.appreciationPerYear && Object.keys(selected.appreciationPerYear).length > 0
                ? `, with ${Object.entries(selected.appreciationPerYear).map(([y, r]) => `Year ${y} at ${r}%`).join(', ')}`
                : ''}
            </span>
            <span className="scenario-row-actions">
              <button
                type="button"
                className="auth-link-btn"
                data-testid="button-scenario-use-current-appreciation"
                onClick={() =>
                  updateScenario(selected.id, {
                    appreciationRate: base.appreciationRate,
                    appreciationPerYear: { ...(base.appreciationPerYear ?? {}) },
                  })
                }
              >
                Use current appreciation
              </button>
            </span>
          </div>

          <div className="scenario-actions">
            <button type="button" className="scenario-action-btn" data-testid="button-scenario-duplicate-selected" onClick={() => duplicateScenario(selected)}>
              Duplicate this scenario
            </button>
            <button type="button" className="scenario-action-btn" data-testid="button-scenario-delete-selected" onClick={() => deleteScenario(selected.id)}>
              Delete this scenario
            </button>
            <button type="button" className="scenario-action-btn" data-testid="button-scenario-done" onClick={() => setSelectedId(null)}>
              Done
            </button>
          </div>
        </div>
      ) : null}

      <div className="disclaimer">
        <strong>About these estimates:</strong> Scenario figures are planning estimates from the same engine as
        the rest of the calculator — same amortization, same escrow and PMI rules. They are not loan offers, and
        a lower monthly payment does not always mean a lower total cost: check total interest and years saved
        before judging a scenario. Appreciation is an assumption, not a guarantee.
      </div>
    </section>
  );
}
