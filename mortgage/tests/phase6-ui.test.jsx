// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AuthProvider } from '../src/components/auth/AuthContext.jsx';
import App from '../src/App.jsx';

// Phase 6 UI, config-off (no Supabase project yet): the Scenarios tab
// is built and enabled; Payments & Reports stays a disabled "Planned"
// tab (Refinance & Tools is built in Phase 7). Defaults: $425,000 /
// $340,000 at 6.625%, 30 yr, 3% appreciation, start today (Dec 2026) —
// so the base row reads $2,177 P&I / $2,752 total / $443,741 interest /
// Dec 2056, with Year 5 balance $318,731 and equity $173,960.
function renderApp() {
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
}

function openScenarios() {
  fireEvent.click(screen.getByTestId('tab-scenarios'));
}

function openCalculator() {
  fireEvent.click(screen.getByTestId('tab-calculator'));
}

function openExtra() {
  fireEvent.click(screen.getByTestId('tab-extra'));
}

describe('Phase 6 Scenarios tab', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('enables the Scenarios tab; Payments stays Planned (Refinance is built in Phase 7)', () => {
    renderApp();
    const tab = screen.getByTestId('tab-scenarios');
    expect(tab.disabled).toBe(false);
    expect(tab.textContent).not.toMatch(/Planned/);
    expect(screen.getByTestId('tab-refinance').disabled).toBe(false);
    for (const id of ['payments']) {
      const planned = screen.getByTestId(`tab-${id}`);
      expect(planned.disabled).toBe(true);
      expect(planned.textContent).toMatch(/Planned/);
    }
  });

  it('shows the base row at the defaults with Year 5 balance and equity', () => {
    renderApp();
    openScenarios();
    expect(screen.getByTestId('scenarios-panel')).toBeTruthy();
    expect(screen.getByTestId('status-scenarios-none').textContent).toMatch(/No scenarios yet/);
    const base = screen.getByTestId('scenario-row-base');
    expect(base.textContent).toMatch(/Current loan/);
    expect(screen.getByTestId('value-scenario-base-monthly-pi').textContent).toMatch(/\$2,177/);
    expect(screen.getByTestId('value-scenario-base-monthly-total').textContent).toMatch(/\$2,752/);
    expect(screen.getByTestId('value-scenario-base-total-interest').textContent).toMatch(/\$443,741/);
    expect(screen.getByTestId('value-scenario-base-interest-saved').textContent).toMatch(/\$0/);
    expect(screen.getByTestId('value-scenario-base-payoff').textContent).toMatch(/Dec 2056/);
    expect(screen.getByTestId('value-scenario-base-years-saved').textContent).toBe('0');
    expect(screen.getByTestId('value-scenario-base-balance-year').textContent).toMatch(/\$318,731/);
    expect(screen.getByTestId('value-scenario-base-equity-year').textContent).toMatch(/\$173,960/);
  });

  it('the compare-year selector moves balance and equity (Year 1 goldens)', () => {
    renderApp();
    openScenarios();
    fireEvent.change(screen.getByTestId('select-scenario-year'), { target: { value: '1' } });
    expect(screen.getByTestId('value-scenario-base-balance-year').textContent).toMatch(/\$336,289/);
    expect(screen.getByTestId('value-scenario-base-equity-year').textContent).toMatch(/\$101,461/);
  });

  it('preset 15 vs 30: the 15-year row saves $246,408 and pays off Dec 2041', () => {
    renderApp();
    openScenarios();
    fireEvent.click(screen.getByTestId('button-preset-term'));
    const row = screen.getByTestId('scenario-row-15-year-fixed');
    expect(row.textContent).toMatch(/15-year fixed/);
    expect(screen.getByTestId('value-scenario-15-year-fixed-monthly-pi').textContent).toMatch(/\$2,985/);
    expect(screen.getByTestId('value-scenario-15-year-fixed-monthly-total').textContent).toMatch(/\$3,560/);
    expect(screen.getByTestId('value-scenario-15-year-fixed-total-interest').textContent).toMatch(/\$197,332/);
    expect(screen.getByTestId('value-scenario-15-year-fixed-interest-saved').textContent).toMatch(/\$246,408/);
    expect(screen.getByTestId('value-scenario-15-year-fixed-payoff').textContent).toMatch(/Dec 2041/);
    expect(screen.getByTestId('value-scenario-15-year-fixed-years-saved').textContent).toBe('15');
    expect(screen.getByTestId('value-scenario-15-year-fixed-balance-year').textContent).toMatch(/\$261,43/);
    expect(screen.getByTestId('value-scenario-15-year-fixed-equity-year').textContent).toMatch(/\$231,258/);
    // The 30-year preset is a copy of the base: same numbers as Base.
    expect(screen.getByTestId('value-scenario-30-year-fixed-total-interest').textContent).toMatch(/\$443,741/);
    expect(screen.getByTestId('value-scenario-30-year-fixed-payoff').textContent).toMatch(/Dec 2056/);
  });

  it('preset buttons add rate/down/price rows; applying one twice skips the duplicates', () => {
    renderApp();
    openScenarios();
    fireEvent.click(screen.getByTestId('button-preset-rates'));
    expect(screen.getByTestId('scenario-row-rate-5-63')).toBeTruthy();
    expect(screen.getByTestId('value-scenario-rate-5-63-monthly-pi').textContent).toMatch(/\$1,957/);
    expect(screen.getByTestId('value-scenario-rate-5-63-interest-saved').textContent).toMatch(/\$79,137/);
    fireEvent.click(screen.getByTestId('button-preset-down'));
    expect(screen.getByTestId('scenario-row-down-10')).toBeTruthy();
    expect(screen.getByTestId('value-scenario-down-10-monthly-total').textContent).toMatch(/\$3,136/);
    fireEvent.click(screen.getByTestId('button-preset-prices'));
    expect(screen.getByTestId('scenario-row-price-382-500')).toBeTruthy();
    expect(screen.getByTestId('value-scenario-price-382-500-total-interest').textContent).toMatch(/\$399,367/);
    // Second application of the same preset adds nothing and says so.
    fireEvent.click(screen.getByTestId('button-preset-rates'));
    expect(screen.getByTestId('text-scenario-notice').textContent).toMatch(/Already saved, skipped/);
    expect(screen.queryAllByTestId('scenario-row-rate-5-63')).toHaveLength(1);
  });

  it('the refinance preset opens the Refinance tab (Phase 7), it does not build a scenario', () => {
    renderApp();
    openScenarios();
    const btn = screen.getByTestId('button-preset-refinance');
    expect(btn.disabled).toBe(false);
    fireEvent.click(btn);
    expect(screen.getByTestId('refinance-panel')).toBeTruthy();
    expect(screen.getByTestId('tool-refinance')).toBeTruthy();
    // No scenario was added by the navigation.
    expect(screen.queryByTestId('scenario-row-scenario-a')).toBeNull();
  });

  it('saving the current loan, then editing it, never changes the original mortgage', () => {
    renderApp();
    openScenarios();
    fireEvent.click(screen.getByTestId('button-save-current-scenario'));
    expect(screen.getByTestId('scenario-row-scenario-a')).toBeTruthy();
    expect(screen.getByTestId('value-scenario-scenario-a-monthly-pi').textContent).toMatch(/\$2,177/);
    // Edit the copy: raise its price to $500,000.
    fireEvent.click(screen.getByTestId('button-scenario-edit-scenario-a'));
    expect(screen.getByTestId('scenario-editor')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-scenario-price'), { target: { value: '500,000' } });
    expect(screen.getByTestId('value-scenario-scenario-a-monthly-pi').textContent).toMatch(/\$2,657/);
    // The base row and the Calculator tab are untouched.
    expect(screen.getByTestId('value-scenario-base-monthly-pi').textContent).toMatch(/\$2,177/);
    expect(screen.getByTestId('value-scenario-base-total-interest').textContent).toMatch(/\$443,741/);
    openCalculator();
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
    expect(screen.getByTestId('value-monthly-pi').textContent).toMatch(/\$2,177/);
    expect(screen.getByTestId('value-loan-amount').textContent).toMatch(/\$340,000/);
    expect(screen.getByTestId('value-payoff-date').textContent).toMatch(/Dec 2056/);
  });

  it('a scenario captures the current extra plan — and keeps it after the base plan is cleared', () => {
    renderApp();
    openExtra();
    fireEvent.click(screen.getByTestId('extra-preset-200'));
    expect(screen.getByTestId('value-extra-payoff').textContent).toMatch(/Aug 2050/);
    openScenarios();
    fireEvent.click(screen.getByTestId('button-save-current-scenario'));
    expect(screen.getByTestId('value-scenario-scenario-a-extra').textContent).toMatch(/\$56,600/);
    expect(screen.getByTestId('value-scenario-scenario-a-payoff').textContent).toMatch(/Aug 2050/);
    // Interest saved is measured against the base — and the base IS the
    // current loan with the same plan, so the identical copy saves $0.
    expect(screen.getByTestId('value-scenario-scenario-a-interest-saved').textContent).toMatch(/\$0/);
    // The base row carries the same plan right now — it IS the current loan.
    expect(screen.getByTestId('value-scenario-base-payoff').textContent).toMatch(/Aug 2050/);
    // Clear the plan on the Calculator tab: the base reverts, the copy keeps Aug 2050 —
    // and now the copy's $110,616 saving shows against the no-extra base.
    openCalculator();
    fireEvent.click(screen.getByText(/switch back to the simple annual extra/i));
    openScenarios();
    expect(screen.getByTestId('value-scenario-base-payoff').textContent).toMatch(/Dec 2056/);
    expect(screen.getByTestId('value-scenario-base-extra').textContent).toMatch(/\$0/);
    expect(screen.getByTestId('value-scenario-scenario-a-payoff').textContent).toMatch(/Aug 2050/);
    expect(screen.getByTestId('value-scenario-scenario-a-extra').textContent).toMatch(/\$56,600/);
    expect(screen.getByTestId('value-scenario-scenario-a-interest-saved').textContent).toMatch(/\$110,616/);
  });

  it('duplicate and delete work; duplicate names stay unique', () => {
    renderApp();
    openScenarios();
    fireEvent.click(screen.getByTestId('button-save-current-scenario'));
    fireEvent.click(screen.getByTestId('button-scenario-duplicate-scenario-a'));
    expect(screen.getByTestId('scenario-row-scenario-a-copy')).toBeTruthy();
    expect(screen.getByTestId('text-scenario-notice').textContent).toMatch(/Duplicated as "Scenario A \(copy\)"/);
    fireEvent.click(screen.getByTestId('button-scenario-delete-scenario-a-copy'));
    expect(screen.queryByTestId('scenario-row-scenario-a-copy')).toBeNull();
    expect(screen.getByTestId('scenario-row-scenario-a')).toBeTruthy();
  });

  it('renaming to an existing name shows a clear message and keeps the old name', () => {
    renderApp();
    openScenarios();
    fireEvent.click(screen.getByTestId('button-preset-term'));
    fireEvent.click(screen.getByTestId('button-scenario-edit-15-year-fixed'));
    fireEvent.change(screen.getByTestId('input-scenario-name'), { target: { value: '30-year fixed' } });
    expect(screen.getByTestId('text-scenario-name-error').textContent).toMatch(/already exists/);
    // The rename was rejected: the row still reads 15-year fixed.
    expect(screen.getByTestId('scenario-row-15-year-fixed')).toBeTruthy();
    expect(screen.getByTestId('input-scenario-name').value).toBe('15-year fixed');
    // A free name works.
    fireEvent.change(screen.getByTestId('input-scenario-name'), { target: { value: 'Fifteen' } });
    expect(screen.queryByTestId('text-scenario-name-error')).toBeNull();
    expect(screen.getByTestId('scenario-row-fifteen')).toBeTruthy();
  });

  it('editing a scenario to a lower rate shows the new numbers in its row', () => {
    renderApp();
    openScenarios();
    fireEvent.click(screen.getByTestId('button-save-current-scenario'));
    fireEvent.click(screen.getByTestId('button-scenario-edit-scenario-a'));
    fireEvent.change(screen.getByTestId('input-scenario-rate'), { target: { value: '5.625' } });
    expect(screen.getByTestId('value-scenario-scenario-a-monthly-pi').textContent).toMatch(/\$1,957/);
    expect(screen.getByTestId('value-scenario-scenario-a-interest-saved').textContent).toMatch(/\$79,137/);
    expect(screen.getByTestId('value-scenario-base-monthly-pi').textContent).toMatch(/\$2,177/);
  });
});
