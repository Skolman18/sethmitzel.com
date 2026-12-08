// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AuthProvider } from '../src/components/auth/AuthContext.jsx';
import App from '../src/App.jsx';

// Phase 5 UI, config-off (no Supabase project yet): the Equity tab is
// built and enabled; the remaining not-yet-built sections are still
// disabled "Planned" tabs. Defaults: $425,000 value, 3% appreciation,
// $340,000 loan, Dec-2026 start — so Year 1 is $437,750 / $336,289 /
// $101,461 and Year 30 is $1,031,587 / $0 / $1,031,587.
function renderApp() {
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
}

function openEquity() {
  fireEvent.click(screen.getByTestId('tab-equity'));
}

describe('Phase 5 tabs', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('enables the Equity tab; Payments stays Planned (Refinance is built in Phase 7)', () => {
    renderApp();
    expect(screen.getByTestId('tab-equity').disabled).toBe(false);
    expect(screen.getByTestId('tab-equity').textContent).not.toMatch(/Planned/);
    expect(screen.getByTestId('tab-refinance').disabled).toBe(false);
    for (const id of ['payments']) {
      const tab = screen.getByTestId(`tab-${id}`);
      expect(tab.disabled).toBe(true);
      expect(tab.textContent).toMatch(/Planned/);
    }
  });

  it('shows current value / balance / equity at the defaults', () => {
    renderApp();
    openEquity();
    expect(screen.getByTestId('equity-tracker')).toBeTruthy();
    expect(screen.getByTestId('value-equity-current-value').textContent).toMatch(/\$425,000/);
    expect(screen.getByTestId('value-equity-current-balance').textContent).toMatch(/\$340,000/);
    expect(screen.getByTestId('value-equity-current-equity').textContent).toMatch(/\$85,000/);
    expect(screen.getByTestId('text-equity-assumption').textContent).toMatch(/Assuming 3% per year/);
  });

  it('shows the milestone projections at 1/5/10/15/20/30 years', () => {
    renderApp();
    openEquity();
    const y1 = screen.getByTestId('equity-milestone-1');
    expect(y1.textContent).toMatch(/Year 1 · 2027/);
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$437,750/);
    expect(screen.getByTestId('value-equity-year-1-balance').textContent).toMatch(/\$336,289/);
    expect(screen.getByTestId('value-equity-year-1-equity').textContent).toMatch(/\$101,461/);
    // The split is shown separately, never blended: $3,711 of principal
    // paydown + $12,750 of appreciation = $16,461 of equity growth.
    expect(screen.getByTestId('text-equity-year-1-split').textContent).toMatch(/Equity up \$16,461/);
    expect(screen.getByTestId('value-equity-year-1-principal').textContent).toMatch(/\$3,711/);
    expect(screen.getByTestId('value-equity-year-1-appreciation').textContent).toMatch(/\$12,750/);

    expect(screen.getByTestId('value-equity-year-5-equity').textContent).toMatch(/\$173,960/);
    expect(screen.getByTestId('value-equity-year-10-equity').textContent).toMatch(/\$282,028/);
    expect(screen.getByTestId('value-equity-year-15-equity').textContent).toMatch(/\$414,178/);
    expect(screen.getByTestId('value-equity-year-20-equity').textContent).toMatch(/\$576,937/);
    expect(screen.getByTestId('value-equity-year-30-value').textContent).toMatch(/\$1,031,587/);
    expect(screen.getByTestId('value-equity-year-30-balance').textContent).toMatch(/\$0/);
    expect(screen.getByTestId('value-equity-year-30-equity').textContent).toMatch(/\$1,031,587/);
  });

  it('labels appreciation as an assumption, never a guarantee', () => {
    renderApp();
    openEquity();
    const disclaimer = screen.getByTestId('text-equity-disclaimer').textContent;
    expect(disclaimer).toMatch(/Appreciation is an assumption, not a guarantee/);
    expect(disclaimer).toMatch(/never changes your mortgage balance/);
    expect(disclaimer).toMatch(/not a promise of future value/);
  });

  it('charts value, balance, and equity as three lines', () => {
    renderApp();
    openEquity();
    const chart = screen.getByTestId('equity-chart');
    expect(chart.querySelectorAll('polyline')).toHaveLength(3);
    expect(chart.querySelector('.chart-equity-value')).toBeTruthy();
    expect(chart.querySelector('.chart-main')).toBeTruthy();
    expect(chart.querySelector('.chart-equity')).toBeTruthy();
  });

  it('renders the full yearly equity table with the split columns', () => {
    renderApp();
    openEquity();
    const row1 = screen.getByTestId('row-equity-1');
    expect(row1.textContent).toMatch(/Year 1 · 2027/);
    expect(row1.textContent).toMatch(/\$437,750/);
    expect(row1.textContent).toMatch(/\$336,289/);
    expect(row1.textContent).toMatch(/\$101,461/);
    expect(row1.textContent).toMatch(/\$3,711/); // principal reduction from origination
    expect(row1.textContent).toMatch(/\$12,750/); // appreciation from current value
    expect(screen.getByTestId('row-equity-30').textContent).toMatch(/\$1,031,587/);
  });
});

describe('Phase 5 appreciation inputs', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('the 0% preset flattens the value', () => {
    renderApp();
    openEquity();
    fireEvent.click(screen.getByTestId('equity-preset-0'));
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$425,000/);
    expect(screen.getByTestId('value-equity-year-1-equity').textContent).toMatch(/\$88,711/);
    expect(screen.getByTestId('text-equity-assumption').textContent).toMatch(/Assuming 0% per year/);
  });

  it('a custom rate compounds from the current value', () => {
    renderApp();
    openEquity();
    fireEvent.change(screen.getByTestId('input-equity-appreciation-rate'), { target: { value: '5' } });
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$446,250/);
    expect(screen.getByTestId('text-equity-assumption').textContent).toMatch(/Assuming 5% per year/);
  });

  it('editing the home value on the Equity tab moves current equity', () => {
    renderApp();
    openEquity();
    fireEvent.change(screen.getByTestId('input-equity-home-value'), { target: { value: '500,000' } });
    expect(screen.getByTestId('value-equity-current-value').textContent).toMatch(/\$500,000/);
    expect(screen.getByTestId('value-equity-current-equity').textContent).toMatch(/\$160,000/);
    // Year 1 grows from the new value: $500,000 × 1.03 = $515,000.
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$515,000/);
  });

  it('per-year overrides apply only in their own year', () => {
    renderApp();
    openEquity();
    fireEvent.click(screen.getByTestId('button-equity-year-add'));
    // Year 1 added at the base rate (3%); set it to 0%.
    fireEvent.change(screen.getByTestId('input-equity-rate-1'), { target: { value: '0' } });
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$425,000/);
    expect(screen.getByTestId('text-equity-assumption').textContent).toMatch(
      /3% per year, with Year 1 at 0%/,
    );
    // Add Year 2 at 6%: $425,000 × 1.06 = $450,500 in the yearly table.
    fireEvent.click(screen.getByTestId('button-equity-year-add'));
    fireEvent.change(screen.getByTestId('input-equity-rate-2'), { target: { value: '6' } });
    expect(screen.getByTestId('row-equity-2').textContent).toMatch(/\$450,500/);
    // Year 3 is back to the base rate: $450,500 × 1.03 = $464,015.
    expect(screen.getByTestId('row-equity-3').textContent).toMatch(/\$464,015/);
    // Removing Year 1 restores the base rate there.
    fireEvent.click(screen.getByTestId('button-equity-year-remove-1'));
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$437,750/);
  });

  it('a negative per-year rate models the value falling', () => {
    renderApp();
    openEquity();
    fireEvent.click(screen.getByTestId('button-equity-year-add'));
    fireEvent.change(screen.getByTestId('input-equity-rate-1'), { target: { value: '-5' } });
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$403,750/);
  });
});

describe('Phase 5 — the shared assumption drives the other tabs', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('the Yearly Breakdown grows the estimated value at 3%', () => {
    renderApp();
    fireEvent.click(screen.getByTestId('tab-yearly'));
    const y1 = screen.getByTestId('row-amortization-current-2026');
    expect(y1.textContent).toMatch(/\$437,750/); // est. home value, year 1
    expect(y1.textContent).toMatch(/\$101,461/); // equity, year 1
  });

  it('changing the assumption on the Equity tab moves the Yearly Breakdown', () => {
    renderApp();
    openEquity();
    fireEvent.click(screen.getByTestId('equity-preset-0'));
    fireEvent.click(screen.getByTestId('tab-yearly'));
    const y1 = screen.getByTestId('row-amortization-current-2026');
    expect(y1.textContent).toMatch(/\$425,000/);
    expect(y1.textContent).toMatch(/\$88,711/);
  });

  it('the Extra Payments yearly table uses the same assumption', () => {
    renderApp();
    fireEvent.click(screen.getByTestId('tab-extra'));
    fireEvent.change(screen.getByTestId('input-extra-monthly-amount'), { target: { value: '200' } });
    expect(screen.getByTestId('extra-yearly-table')).toBeTruthy();
    expect(screen.getByText(/grown at your appreciation assumption from the Equity tab/)).toBeTruthy();
  });
});
