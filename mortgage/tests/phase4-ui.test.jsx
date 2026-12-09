// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AuthProvider } from '../src/components/auth/AuthContext.jsx';
import App from '../src/App.jsx';

// Phase 4 UI, config-off (no Supabase project yet): the Extra Payments
// tab is enabled and the planner drives the whole app — the Calculator
// savings strip, chart, dashboard, and schedule views all run on the
// same plan schedule.
//
// Date note (same convention as the Phase 3 UI tests): App defaults the
// loan start to today, so payoff labels assume a December 2026 run
// (Dec 2026 + N months). The engine tests carry the day-independent
// goldens; these tests assert what the live page shows. Biweekly figures
// also depend on the start DAY (the 14-day cadence anchors there), so
// the biweekly test pins the start date to Dec 8, 2026 instead of
// assuming the run happens that day.
function renderApp() {
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
}

function openExtra() {
  fireEvent.click(screen.getByTestId('tab-extra'));
}

function openCalculator() {
  fireEvent.click(screen.getByTestId('tab-calculator'));
}

describe('Phase 4 Extra Payments tab', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('is enabled (no longer a Planned tab) and lands on the monthly form', () => {
    renderApp();
    const tab = screen.getByTestId('tab-extra');
    expect(tab.disabled).toBe(false);
    expect(tab.textContent).not.toMatch(/Planned/);
    openExtra();
    expect(screen.getByTestId('extra-planner')).toBeTruthy();
    expect(screen.getByTestId('extra-form-monthly')).toBeTruthy();
    expect(screen.getByTestId('extra-shape-monthly').className).toMatch(/active/);
    expect(screen.getByTestId('text-extra-lender-note').textContent).toMatch(/Check with your lender/);
    expect(screen.getByTestId('status-extra-no-plan').textContent).toMatch(/No extra payments in this plan yet/);
  });

  it('monthly $200/mo preset: $110,616 saved, Aug 2050 payoff, 76 payments eliminated', () => {
    renderApp();
    openExtra();
    fireEvent.click(screen.getByTestId('extra-preset-200'));
    expect(screen.getByTestId('value-extra-interest-saved').textContent).toMatch(/\$110,616/);
    expect(screen.getByTestId('value-extra-payoff').textContent).toMatch(/Aug 2050/);
    expect(screen.getByTestId('value-extra-payments-saved').textContent).toMatch(/^76$/);
    expect(screen.getByTestId('value-extra-total').textContent).toMatch(/\$56,600/);
    expect(screen.getByTestId('text-extra-explanation').textContent).toMatch(
      /Paying an extra \$200 every month would pay off your loan in Aug 2050/,
    );
    expect(screen.getByTestId('text-extra-explanation').textContent).toMatch(/6 years 4 months sooner/);
    // The yearly table shows the plan beating the baseline.
    const table = screen.getByTestId('extra-yearly-table');
    expect(table.textContent).toMatch(/Balance with plan/);
    expect(table.textContent).toMatch(/Equity with plan/);
  });

  it('the monthly plan moves the dashboard payoff and the savings strip', () => {
    renderApp();
    openExtra();
    fireEvent.click(screen.getByTestId('extra-preset-200'));
    fireEvent.click(screen.getByTestId('tab-overview'));
    expect(screen.getByTestId('value-dashboard-payoff').textContent).toMatch(/Aug 2050/);
    openCalculator();
    expect(screen.getByTestId('summary-extra-savings').textContent).toMatch(/\$110,616 less interest/);
    // A non-simple plan replaces the annual input with a note + a way back.
    expect(screen.queryByTestId('input-annual-extra')).toBeNull();
    expect(screen.getByText(/custom extra-payment plan/i)).toBeTruthy();
  });

  it('biweekly: half-payment shown, Nov 2050 payoff, $106,229 saved', () => {
    renderApp();
    // Biweekly figures depend on the start DAY (the 14-day cadence
    // anchors there), so pin the start date instead of assuming the
    // run happens on Dec 8, 2026 (the UTC date can already be Dec 9).
    openCalculator();
    fireEvent.change(screen.getByTestId('input-start-date'), { target: { value: '2026-12-08' } });
    openExtra();
    fireEvent.click(screen.getByTestId('extra-shape-biweekly'));
    expect(screen.getByTestId('text-extra-biweekly').textContent).toMatch(/\$1,088.53/);
    expect(screen.getByTestId('text-extra-biweekly').textContent).toMatch(/26 half-payments a year/);
    expect(screen.getByTestId('value-extra-payoff').textContent).toMatch(/Nov 2050/);
    expect(screen.getByTestId('value-extra-interest-saved').textContent).toMatch(/\$106,229/);
    expect(screen.getByTestId('value-extra-payments-saved').textContent).toMatch(/^73$/);
    expect(screen.getByTestId('text-extra-explanation').textContent).toMatch(
      /Paying half your monthly payment every two weeks/,
    );
  });

  it('annual simple mode stays in sync both ways with the Calculator tab', () => {
    renderApp();
    openCalculator();
    fireEvent.change(screen.getByTestId('input-annual-extra'), { target: { value: '1,000' } });
    expect(screen.getByTestId('summary-extra-savings').textContent).toMatch(/\$52,987 less interest/);
    openExtra();
    // The planner opened on the annual form, same amount, December.
    expect(screen.getByTestId('extra-form-annual')).toBeTruthy();
    expect(screen.getByTestId('input-extra-annual-amount').value).toBe('1,000');
    expect(screen.getByTestId('select-extra-annual-month').value).toBe('12');
    expect(screen.getByTestId('value-extra-payoff').textContent).toMatch(/Dec 2053/);
    // Edit the month in the planner: the Calculator annual input still
    // shows the same $1,000 (simple mode keeps the amount).
    fireEvent.change(screen.getByTestId('select-extra-annual-month'), { target: { value: '6' } });
    openCalculator();
    expect(screen.getByTestId('input-annual-extra').value).toBe('1,000');
  });

  it('lump sums: add one, results show the $5,000 total and a sooner payoff', () => {
    renderApp();
    openExtra();
    fireEvent.click(screen.getByTestId('extra-shape-lump'));
    const rows = screen.getAllByTestId(/^input-extra-lump-date-/);
    fireEvent.change(rows[0], { target: { value: '2027-06-15' } });
    expect(screen.getByTestId('value-extra-total').textContent).toMatch(/\$5,000/);
    expect(screen.getByTestId('value-extra-payoff').textContent).toMatch(/Sep 2055/);
    expect(screen.getByTestId('value-extra-interest-saved').textContent).toMatch(/\$28,546/);
    fireEvent.click(screen.getByTestId('button-extra-lump-add'));
    expect(screen.getAllByTestId(/^input-extra-lump-date-/)).toHaveLength(2);
  });

  it('per-year table: two custom years move the payoff to Jan 2055', () => {
    renderApp();
    openExtra();
    fireEvent.click(screen.getByTestId('extra-shape-per-year'));
    fireEvent.click(screen.getByTestId('button-extra-year-add'));
    const yearRows = screen.getByTestId('extra-form-per-year').querySelectorAll('tbody tr');
    expect(yearRows).toHaveLength(2);
    // Row 1 is year 1 at $100/mo; row 2 is year 2 — set $500/mo + $1,000 lump in June.
    const row2 = yearRows[1];
    const monthlyInput = row2.querySelector('[data-testid^="input-extra-year-monthly-"]');
    fireEvent.change(monthlyInput, { target: { value: '500' } });
    const lumpInput = row2.querySelector('[data-testid^="input-extra-year-lump-"]');
    fireEvent.change(lumpInput, { target: { value: '1,000' } });
    const lumpMonth = row2.querySelector('[data-testid^="select-extra-year-lump-month-"]');
    fireEvent.change(lumpMonth, { target: { value: '6' } });
    expect(screen.getByTestId('value-extra-total').textContent).toMatch(/\$8,200/);
    expect(screen.getByTestId('value-extra-payoff').textContent).toMatch(/Jan 2055/);
    expect(screen.getByTestId('text-extra-explanation').textContent).toMatch(/custom per-year plan/);
  });

  it('switching strategies replaces the plan; clearing the annual input clears it', () => {
    renderApp();
    openExtra();
    fireEvent.click(screen.getByTestId('extra-preset-500'));
    expect(screen.getByTestId('value-extra-total').textContent).toMatch(/\$109,500/);
    expect(screen.getByTestId('value-extra-payoff').textContent).toMatch(/Apr 2045/);
    fireEvent.click(screen.getByTestId('extra-shape-annual'));
    expect(screen.getByTestId('value-extra-total').textContent).toMatch(/\$26,000/);
    openCalculator();
    fireEvent.change(screen.getByTestId('input-annual-extra'), { target: { value: '0' } });
    openExtra();
    expect(screen.getByTestId('status-extra-no-plan')).toBeTruthy();
  });
});
