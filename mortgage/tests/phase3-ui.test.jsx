// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AuthProvider } from '../src/components/auth/AuthContext.jsx';
import App from '../src/App.jsx';

// Phase 3 UI, config-off (no Supabase project yet): Overview is the
// landing tab, the Calculator tab holds the Phase 1/2 calculator,
// Payment Schedule and Yearly Breakdown are the new schedule views,
// and the not-yet-built sections are disabled "Planned" tabs.
function renderApp() {
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
}

function openCalculator() {
  fireEvent.click(screen.getByTestId('tab-calculator'));
}

describe('Phase 3 tabs', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('lands on Overview with the projected dashboard', () => {
    renderApp();
    expect(screen.getByTestId('tab-overview').className).toMatch(/active/);
    expect(screen.getByTestId('dashboard-overview')).toBeTruthy();
    expect(screen.getByTestId('text-dashboard-projected').textContent).toMatch(/Projected figures/);
    expect(screen.getByTestId('value-dashboard-loan').textContent).toMatch(/\$340,000/);
    expect(screen.getByTestId('value-dashboard-home-value').textContent).toMatch(/\$425,000/);
    expect(screen.getByTestId('value-dashboard-equity').textContent).toMatch(/\$85,000/);
    expect(screen.getByTestId('value-dashboard-balance').textContent).toMatch(/\$340,000/);
    expect(screen.getByTestId('value-dashboard-payoff').textContent).toMatch(/Dec 2056/);
    expect(screen.getByTestId('value-dashboard-progress').textContent).toMatch(/0 of 360 payments/);
  });

  it('shows not-yet-built sections as disabled Planned tabs, not dead buttons', () => {
    renderApp();
    for (const id of ['equity', 'scenarios', 'refinance', 'payments']) {
      const tab = screen.getByTestId(`tab-${id}`);
      expect(tab.disabled).toBe(true);
      expect(tab.textContent).toMatch(/Planned/);
    }
    for (const id of ['overview', 'calculator', 'schedule', 'yearly', 'extra']) {
      expect(screen.getByTestId(`tab-${id}`).disabled).toBe(false);
    }
  });

  it('editing the home value on the dashboard moves equity', () => {
    renderApp();
    fireEvent.change(screen.getByTestId('input-home-value'), { target: { value: '500,000' } });
    expect(screen.getByTestId('value-dashboard-home-value').textContent).toMatch(/\$500,000/);
    expect(screen.getByTestId('value-dashboard-equity').textContent).toMatch(/\$160,000/);
  });

  it('the scenario selector drives the dashboard payoff', () => {
    renderApp();
    fireEvent.change(screen.getByTestId('select-schedule-scenario'), { target: { value: '15' } });
    expect(screen.getByTestId('value-dashboard-payoff').textContent).toMatch(/Dec 2041/);
  });
});

describe('Phase 3 calculator inputs', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('offers 10/20/25-year terms and a custom term', () => {
    renderApp();
    openCalculator();
    const select = screen.getByTestId('select-loan-term');
    expect(select.textContent).toMatch(/10 years/);
    expect(select.textContent).toMatch(/20 years/);
    expect(select.textContent).toMatch(/25 years/);
    expect(select.textContent).toMatch(/Custom/);

    fireEvent.change(select, { target: { value: '20' } });
    expect(screen.getByTestId('value-payoff-date').textContent).toMatch(/Dec 2046/);

    fireEvent.change(select, { target: { value: 'custom' } });
    const custom = screen.getByTestId('input-custom-term');
    expect(custom).toBeTruthy();
    fireEvent.change(custom, { target: { value: '7' } });
    expect(screen.getByTestId('value-payoff-date').textContent).toMatch(/Dec 2033/);
  });

  it('has loan start and first payment date inputs; start date moves the first payment', () => {
    renderApp();
    openCalculator();
    const start = screen.getByTestId('input-start-date');
    const first = screen.getByTestId('input-first-payment-date');
    expect(start.value).toBe(new Date().toISOString().slice(0, 10));
    expect(first.value).toBe('2027-01-01');
    fireEvent.change(start, { target: { value: '2020-03-15' } });
    expect(screen.getByTestId('input-first-payment-date').value).toBe('2020-04-01');
    // Editing the first payment directly pins it; the start date stops moving it.
    fireEvent.change(first, { target: { value: '2020-05-01' } });
    fireEvent.change(start, { target: { value: '2020-06-15' } });
    expect(screen.getByTestId('input-first-payment-date').value).toBe('2020-05-01');
  });

  it('the ARM toggle no longer crashes (Phase 1/2 shape bug, fixed in Phase 3)', () => {
    renderApp();
    openCalculator();
    fireEvent.click(screen.getByTestId('toggle-arm'));
    expect(screen.getByTestId('card-comparison-arm')).toBeTruthy();
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
    fireEvent.change(screen.getByTestId('select-schedule-scenario'), { target: { value: 'arm' } });
    expect(screen.getByTestId('value-payoff-date').textContent).toMatch(/Dec 2056/);
  });
});

describe('Phase 3 monthly schedule', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('renders year 1 expanded with monthly rows and cumulative columns', () => {
    renderApp();
    fireEvent.click(screen.getByTestId('tab-schedule'));
    expect(screen.getByTestId('monthly-schedule')).toBeTruthy();
    expect(screen.getByTestId('monthly-year-1')).toBeTruthy();
    const row1 = screen.getByTestId('row-monthly-current-1');
    expect(row1.textContent).toMatch(/Dec 2026/);
    expect(row1.textContent).toMatch(/\$2,177/);
    expect(row1.textContent).toMatch(/\$339,700/);
    expect(screen.getByTestId('row-monthly-current-12')).toBeTruthy();
    // Year 2 is collapsed by default: no month rows rendered.
    expect(screen.queryByTestId('row-monthly-current-13')).toBeNull();
  });

  it('filters to one year and expands/collapses years', () => {
    renderApp();
    fireEvent.click(screen.getByTestId('tab-schedule'));
    fireEvent.change(screen.getByTestId('select-schedule-year'), { target: { value: '2' } });
    expect(screen.getByTestId('monthly-year-2')).toBeTruthy();
    expect(screen.queryByTestId('monthly-year-1')).toBeNull();
    fireEvent.click(screen.getByTestId('button-expand-monthly-year-2'));
    expect(screen.getByTestId('row-monthly-current-13')).toBeTruthy();
    fireEvent.click(screen.getByTestId('button-expand-monthly-year-2'));
    expect(screen.queryByTestId('row-monthly-current-13')).toBeNull();
  });

  it('offers a CSV download of the full schedule', () => {
    const createObjectURL = vi.fn(() => 'blob:fake');
    const revokeObjectURL = vi.fn();
    const anchorClick = vi.fn();
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    const origClick = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    HTMLAnchorElement.prototype.click = anchorClick;
    try {
      renderApp();
      fireEvent.click(screen.getByTestId('tab-schedule'));
      fireEvent.click(screen.getByTestId('button-export-csv'));
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      const blob = createObjectURL.mock.calls[0][0];
      expect(blob.type).toMatch(/text\/csv/);
      expect(anchorClick).toHaveBeenCalledTimes(1);
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
      HTMLAnchorElement.prototype.click = origClick;
    }
  });
});

describe('Phase 3 yearly breakdown', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('renders the full column set and expands a year to its months', () => {
    renderApp();
    fireEvent.click(screen.getByTestId('tab-yearly'));
    expect(screen.getByTestId('yearly-breakdown')).toBeTruthy();
    const y1 = screen.getByTestId('row-amortization-current-2026');
    expect(y1.textContent).toMatch(/\$340,000/); // beginning balance
    expect(y1.textContent).toMatch(/98\.91%/); // balance % of original
    expect(y1.textContent).toMatch(/348/); // payments remaining
    fireEvent.click(screen.getByTestId('button-expand-year-1'));
    expect(screen.getByTestId('row-yearly-month-current-1')).toBeTruthy();
    expect(screen.getByTestId('row-yearly-month-current-12')).toBeTruthy();
    expect(screen.queryByTestId('row-yearly-month-current-13')).toBeNull();
  });
});
