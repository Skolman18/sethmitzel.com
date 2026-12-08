import { useMemo } from 'react';
import { equityProjection, dashboardSummary } from '../engine/mortgage-engine.js';
import { Field } from './Field.jsx';
import { MoneyInput } from './MoneyInput.jsx';
import { EquityChart } from './EquityChart.jsx';
import { formatMoney, formatMoneyCents, clampNumber, dollarsToCents } from './format.js';
import { isValidISODate } from '../lib/extraPlan.js';
import {
  APPRECIATION_PRESETS,
  APPRECIATION_RATE_MIN,
  APPRECIATION_RATE_MAX,
  describeAppreciation,
  validateAppreciationPerYear,
} from '../lib/equityAssumptions.js';

/**
 * Home Equity Tracker (Phase 5).
 *
 * Inputs: current estimated home value (manual, shared with Overview),
 * an annual appreciation assumption (0/1/2/3/4% presets or a custom
 * rate), and optional per-year custom appreciation — a year listed
 * there uses its own rate instead of the base rate.
 *
 * Outputs: current value / balance / equity (projected, from the
 * active schedule), future value / balance / equity at 1/5/10/15/20/30
 * years, and the principal-reduction vs appreciation split — shown as
 * two separate lines, never blended into one number. A chart plots
 * home value vs balance vs equity over time (the BalanceChart SVG
 * approach, three series).
 *
 * Every figure comes from the engine (equityProjection over the active
 * schedule's year-end balances): the tracker never computes a balance
 * itself, so it agrees with the schedule, Yearly Breakdown, and
 * Overview tabs. Appreciation NEVER changes the mortgage balance — it
 * only moves the estimated value side, and the page says so.
 *
 * Typing guard (Dec 8, 2026): the engine throws on an invalid loan, a
 * bad date, or a home value <= 0 — all of which happen transiently
 * while typing. `invalid` gates every engine call; per-year rows
 * outside the loan term are excluded from the projection and surfaced
 * as a validation error instead of reaching the engine.
 *
 * Props: { schedule, loanCents, homeValue, onHomeValueChange,
 *   appreciationRate, onAppreciationRateChange, appreciationPerYear,
 *   onAppreciationPerYearChange, termYears, firstPaymentDate, invalid }.
 * schedule is the ACTIVE schedule (with the extra-payment plan), so
 * extra principal shows up here as faster equity growth.
 */

const MILESTONES = [1, 5, 10, 15, 20, 30];

export function Equity({
  schedule,
  loanCents,
  homeValue,
  onHomeValueChange,
  appreciationRate,
  onAppreciationRateChange,
  appreciationPerYear,
  onAppreciationPerYearChange,
  termYears,
  firstPaymentDate,
  invalid,
}) {
  // Per-year overrides that can actually fire (years 1..term). Rows
  // outside the term stay visible for editing but never reach the
  // engine — they are reported by perYearError below.
  const cleanPerYear = useMemo(() => {
    const out = {};
    for (const [key, rate] of Object.entries(appreciationPerYear ?? {})) {
      const year = Number(key);
      if (Number.isInteger(year) && year >= 1 && year <= termYears && Number.isFinite(Number(rate))) {
        out[String(year)] = Number(rate);
      }
    }
    return out;
  }, [appreciationPerYear, termYears]);
  const perYearError = validateAppreciationPerYear(appreciationPerYear, termYears);

  const projection = useMemo(
    () =>
      invalid || !schedule
        ? null
        : equityProjection({
            yearlyBalances: schedule.yearly.map((row) => ({ year: row.year, balanceCents: row.endingCents })),
            homeValueCents: Math.max(1, dollarsToCents(homeValue)),
            appreciationPct: Number.isFinite(appreciationRate) ? appreciationRate : 0,
            appreciationByYear: cleanPerYear,
            originalPrincipalCents: loanCents,
          }),
    [invalid, schedule, homeValue, appreciationRate, cleanPerYear, loanCents],
  );
  const current = useMemo(
    () =>
      invalid || !schedule || !isValidISODate(firstPaymentDate)
        ? null
        : dashboardSummary({
            schedule,
            homeValueCents: Math.max(1, dollarsToCents(homeValue)),
            firstPaymentDateISO: firstPaymentDate,
          }),
    [invalid, schedule, homeValue, firstPaymentDate],
  );

  if (invalid || !schedule || !projection || !current || !(homeValue > 0)) {
    return (
      <section className="panel equity-panel" data-testid="equity-tracker">
        <div className="empty-state" data-testid="status-equity-empty">
          {!(homeValue > 0)
            ? 'Enter a current estimated home value greater than zero to track home equity.'
            : 'Enter a valid home price and down payment to track home equity.'}
        </div>
      </section>
    );
  }

  const currentValueCents = Math.max(1, dollarsToCents(homeValue));
  // Calendar year each loan year ends in, from the schedule's own
  // monthly rows (year 1 of a Dec-2026 start ends Nov 2027 → 2027).
  const endYearOf = (yearIndex) => {
    const month = schedule.monthly[Math.min(yearIndex * 12, schedule.monthly.length) - 1];
    return month ? Number(month.dateISO.slice(0, 4)) : null;
  };
  const milestones = MILESTONES.filter((n) => n <= projection.length).map((n) => ({
    yearIndex: n,
    endYear: endYearOf(n),
    row: projection[n - 1],
  }));
  const perYearRows = Object.entries(appreciationPerYear ?? {})
    .map(([year, rate]) => ({ year: Number(year), rate: Number(rate) }))
    .sort((a, b) => a.year - b.year);
  const nextYear = Math.max(0, ...perYearRows.map((r) => r.year)) + 1;

  const changeYear = (oldYear, rawValue) => {
    // Clamp to >= 1: a negative year key would throw inside the engine
    // (see normalizeAppreciationByYear), and a half-typed box yields
    // "" → 0 → 1. Years above the loan term are allowed to be stored —
    // they surface as a validation error and are excluded from the
    // projection — but they can never crash anything.
    const newYear = Math.max(1, Number(rawValue) || 1);
    if (newYear === oldYear) return;
    // A year that already has a row would silently merge two rows —
    // ignore the keystroke instead; the controlled input snaps back.
    if (Object.prototype.hasOwnProperty.call(appreciationPerYear ?? {}, String(newYear))) return;
    const next = {};
    for (const [key, rate] of Object.entries(appreciationPerYear ?? {})) {
      if (Number(key) === oldYear) next[String(newYear)] = rate;
      else next[key] = rate;
    }
    onAppreciationPerYearChange(next);
  };
  const changeRate = (year, rawValue) => {
    const rate = clampNumber(rawValue, APPRECIATION_RATE_MIN, APPRECIATION_RATE_MAX);
    onAppreciationPerYearChange({ ...(appreciationPerYear ?? {}), [String(year)]: rate });
  };

  return (
    <section className="panel equity-panel" data-testid="equity-tracker">
      <div className="metric-heading">
        <h2>Home Equity Tracker</h2>
        <span>What your home could be worth — and what you&rsquo;ll owe</span>
      </div>
      <p className="extra-intro">
        Equity is your estimated home value minus your projected balance. Balances follow your active schedule,
        including any extra-payment plan, so paying extra principal shows up here as faster equity growth. The
        assumption below is yours to set — and it only ever moves the value side, never the balance.
      </p>

      <div className="field-grid">
        <Field id="equity-home-value" label="Current estimated home value">
          <MoneyInput id="equity-home-value" value={homeValue} onChange={onHomeValueChange} step={5000} />
        </Field>
        <div className="field">
          <label htmlFor="equity-appreciation-rate">Annual appreciation assumption</label>
          <div className="extra-preset-row">
            {APPRECIATION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`extra-preset${appreciationRate === preset ? ' active' : ''}`}
                data-testid={`equity-preset-${preset}`}
                onClick={() => onAppreciationRateChange(preset)}
              >
                {preset}%
              </button>
            ))}
            <span className="extra-preset-custom">or custom:</span>
          </div>
          <div className="input-wrap has-suffix">
            <input
              id="equity-appreciation-rate"
              data-testid="input-equity-appreciation-rate"
              type="number"
              min={APPRECIATION_RATE_MIN}
              max={APPRECIATION_RATE_MAX}
              step={0.25}
              value={Number.isFinite(appreciationRate) ? appreciationRate : 0}
              onChange={(event) =>
                onAppreciationRateChange(
                  clampNumber(event.target.valueAsNumber, APPRECIATION_RATE_MIN, APPRECIATION_RATE_MAX),
                )
              }
              inputMode="decimal"
            />
            <span className="input-affix right">%</span>
          </div>
          <span className="field-hint" data-testid="text-equity-assumption">
            Assuming {describeAppreciation({ rate: appreciationRate, perYear: appreciationPerYear })}.
          </span>
        </div>
      </div>

      <div className="extra-form" data-testid="equity-form-per-year">
        <div className="metric-heading">
          <h2>Custom appreciation by year</h2>
          <span>Optional — a year listed here uses its own rate</span>
        </div>
        <p className="extra-form-note">
          Leave this empty to grow the value at the base rate every year. Add a row to override one year — for
          example, 0% in a flat year, or a negative rate if you want to model the value falling.
        </p>
        {perYearRows.length > 0 ? (
          <div className="table-wrap extra-year-wrap">
            <table className="schedule-table extra-year-table">
              <thead>
                <tr>
                  <th>Loan year</th>
                  <th>Appreciation that year</th>
                  <th aria-label="Remove" />
                </tr>
              </thead>
              <tbody>
                {perYearRows.map((r) => (
                  <tr key={r.year}>
                    <td>
                      <input
                        aria-label={`Appreciation year for row ${r.year}`}
                        data-testid={`input-equity-year-${r.year}`}
                        type="number"
                        min="1"
                        max={termYears}
                        step="1"
                        value={r.year}
                        onChange={(event) => changeYear(r.year, event.target.value)}
                        inputMode="numeric"
                      />
                    </td>
                    <td>
                      <div className="input-wrap has-suffix">
                        <input
                          aria-label={`Appreciation rate for year ${r.year}`}
                          data-testid={`input-equity-rate-${r.year}`}
                          type="number"
                          min={APPRECIATION_RATE_MIN}
                          max={APPRECIATION_RATE_MAX}
                          step={0.25}
                          value={Number.isFinite(r.rate) ? r.rate : 0}
                          onChange={(event) => changeRate(r.year, event.target.valueAsNumber)}
                          inputMode="decimal"
                        />
                        <span className="input-affix right">%</span>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="auth-btn auth-btn-small"
                        data-testid={`button-equity-year-remove-${r.year}`}
                        onClick={() => {
                          const next = { ...(appreciationPerYear ?? {}) };
                          delete next[String(r.year)];
                          onAppreciationPerYearChange(next);
                        }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <button
          type="button"
          className="auth-btn"
          data-testid="button-equity-year-add"
          disabled={nextYear > termYears}
          onClick={() =>
            onAppreciationPerYearChange({
              ...(appreciationPerYear ?? {}),
              [String(nextYear)]: appreciationRate,
            })
          }
        >
          + Add year
        </button>
        {perYearError ? (
          <div className="error-text" role="alert" data-testid="status-equity-error">
            {perYearError}
          </div>
        ) : null}
      </div>

      <div className="metric-grid" data-testid="equity-current">
        <div className="metric-item">
          <div className="metric-label">Current estimated value</div>
          <div className="metric-value" data-testid="value-equity-current-value">
            {formatMoneyCents(current.homeValueCents)}
          </div>
          <div className="metric-sub">Your estimate for today</div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Current balance (projected)</div>
          <div className="metric-value" data-testid="value-equity-current-balance">
            {formatMoneyCents(current.balanceCents)}
          </div>
          <div className="metric-sub">
            After {current.paymentsMade} of {current.payoffMonths} scheduled payments
          </div>
        </div>
        <div className="metric-item">
          <div className="metric-label">Current equity (projected)</div>
          <div className="metric-value" data-testid="value-equity-current-equity">
            {formatMoneyCents(current.equityCents)}
          </div>
          <div className="metric-sub">
            {current.homeValueCents > 0
              ? `${((current.equityCents / current.homeValueCents) * 100).toFixed(1)}% of estimated value`
              : '—'}
          </div>
        </div>
      </div>

      <div className="metric-heading" style={{ marginTop: 18 }}>
        <h2>Projections</h2>
        <span>Value, balance, and equity — with the split, not a blend</span>
      </div>
      <div className="equity-milestones">
        {milestones.map(({ yearIndex, endYear, row }) => {
          const principalSinceToday = current.balanceCents - row.balanceCents;
          const appreciationSinceToday = row.homeValueCents - currentValueCents;
          const equityGrowth = row.equityCents - current.equityCents;
          return (
            <div className="equity-milestone" key={yearIndex} data-testid={`equity-milestone-${yearIndex}`}>
              <div className="metric-label">
                Year {yearIndex}
                {endYear ? ` · ${endYear}` : ''}
              </div>
              <div className="metric-value" data-testid={`value-equity-year-${yearIndex}-equity`}>
                {formatMoneyCents(row.equityCents)}
              </div>
              <div className="metric-sub">equity</div>
              <div className="equity-milestone-lines">
                <div>
                  Value{' '}
                  <strong data-testid={`value-equity-year-${yearIndex}-value`}>
                    {formatMoneyCents(row.homeValueCents)}
                  </strong>
                  {' · '}Balance{' '}
                  <strong data-testid={`value-equity-year-${yearIndex}-balance`}>
                    {formatMoneyCents(row.balanceCents)}
                  </strong>
                </div>
                <div data-testid={`text-equity-year-${yearIndex}-split`}>
                  Equity {equityGrowth >= 0 ? 'up' : 'down'} {formatMoney(Math.abs(equityGrowth) / 100)} since
                  today —{' '}
                  <span data-testid={`value-equity-year-${yearIndex}-principal`}>
                    {formatMoneyCents(principalSinceToday)}
                  </span>{' '}
                  from paying down the loan,{' '}
                  <span data-testid={`value-equity-year-${yearIndex}-appreciation`}>
                    {formatMoneyCents(appreciationSinceToday)}
                  </span>{' '}
                  from home value growth.
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="chart-title-row" style={{ marginTop: 18 }}>
        <div>
          <h2>Value, balance, and equity over time</h2>
          <p>Projected from your current estimated value at your appreciation assumption.</p>
        </div>
        <div className="legend">
          <span className="legend-item">
            <i className="legend-dot equity-value" /> Home value
          </span>
          <span className="legend-item">
            <i className="legend-dot" /> Balance
          </span>
          <span className="legend-item">
            <i className="legend-dot equity" /> Equity
          </span>
        </div>
      </div>
      <EquityChart rows={projection} homeValueCents={currentValueCents} loanCents={loanCents} />

      <div className="table-wrap extra-year-wrap" style={{ marginTop: 18 }}>
        <table className="schedule-table" data-testid="equity-yearly-table">
          <thead>
            <tr>
              <th>Year</th>
              <th>Home value</th>
              <th>Balance</th>
              <th>Equity</th>
              <th>Principal reduction</th>
              <th>Appreciation</th>
            </tr>
          </thead>
          <tbody>
            {projection.map((row, i) => (
              <tr key={row.yearIndex ?? i + 1} data-testid={`row-equity-${i + 1}`}>
                <td className="year-cell">
                  Year {i + 1}
                  {endYearOf(i + 1) ? ` · ${endYearOf(i + 1)}` : ''}
                </td>
                <td>{formatMoneyCents(row.homeValueCents)}</td>
                <td>{formatMoneyCents(row.balanceCents)}</td>
                <td>{formatMoneyCents(row.equityCents)}</td>
                <td>{formatMoneyCents(row.principalReductionCents)}</td>
                <td>{formatMoneyCents(row.appreciationCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="extra-form-note">
        Principal reduction is measured from the original loan amount ({formatMoneyCents(loanCents)}); appreciation
        is measured from your current estimated value ({formatMoneyCents(currentValueCents)}). Equity is home value
        minus balance — the two columns always add up to the change in equity from the start.
      </p>

      <div className="disclaimer" data-testid="text-equity-disclaimer">
        <strong>Appreciation is an assumption, not a guarantee.</strong> Home values can stay flat or fall, and
        past growth does not predict future growth. Appreciation never changes your mortgage balance — it only
        changes the estimated value side. These projections are estimates for planning, not a promise of future
        value.
      </div>
    </section>
  );
}
