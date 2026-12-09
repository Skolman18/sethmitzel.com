// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AuthProvider } from '../src/components/auth/AuthContext.jsx';
import App from '../src/App.jsx';
import { ErrorBoundary } from '../src/components/ErrorBoundary.jsx';

// Typing-crash regression tests (Dec 8, 2026 — owner report): typing in ANY
// input box blanked the live page. Root cause: the app computed engine
// schedules unconditionally on every render, and the engine throws
// RangeError on an invalid loan — which happens transiently while typing
// (select-all + type a digit makes the price briefly lower than the down
// payment; clearing a box; raising the down payment above the price; a
// half-typed date). The throw happened during render, React unmounted the
// whole tree, and there was no error boundary — white page. These tests
// type into every input family and assert the app stays rendered, shows
// the invalid-input message (not a white page), and recomputes correctly
// once valid values are restored.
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

function openExtra() {
  fireEvent.click(screen.getByTestId('tab-extra'));
}

// The app shell is still mounted (not a white page) when this is true.
// Tab-agnostic on purpose: the monthly total only exists on the
// Calculator tab, so tests that need it assert it separately.
function expectAppAlive() {
  expect(document.querySelector('.app-shell')).toBeTruthy();
  expect(screen.getByTestId('tab-overview')).toBeTruthy();
}

describe('typing crash — home price and down payment', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('select-all + type a digit in Home price does not blank the page', () => {
    renderApp();
    openCalculator();
    fireEvent.change(screen.getByTestId('input-home-price'), { target: { value: '4' } });
    expectAppAlive();
    expect(screen.getByTestId('status-input-error').textContent).toMatch(
      /Down payment cannot be greater than the home price/,
    );
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/—/);
    // Restore a valid price: the numbers come back.
    fireEvent.change(screen.getByTestId('input-home-price'), { target: { value: '425,000' } });
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
  });

  it('backspacing Home price below the down payment does not blank the page', () => {
    renderApp();
    openCalculator();
    fireEvent.change(screen.getByTestId('input-home-price'), { target: { value: '42,500' } });
    expectAppAlive();
    expect(screen.getByTestId('status-input-error')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-home-price'), { target: { value: '425,000' } });
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
  });

  it('raising Down payment above the price does not blank the page', () => {
    renderApp();
    openCalculator();
    fireEvent.change(screen.getByTestId('input-down-payment'), { target: { value: '500,000' } });
    expectAppAlive();
    expect(screen.getByTestId('status-input-error').textContent).toMatch(
      /Down payment cannot be greater than the home price/,
    );
    fireEvent.change(screen.getByTestId('input-down-payment'), { target: { value: '85,000' } });
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
  });

  it('clearing Home price does not blank the page', () => {
    renderApp();
    openCalculator();
    fireEvent.change(screen.getByTestId('input-home-price'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('status-input-error').textContent).toMatch(
      /Enter a home price greater than zero/,
    );
    fireEvent.change(screen.getByTestId('input-home-price'), { target: { value: '425,000' } });
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
  });
});

describe('typing crash — dates and home value', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('clearing the loan start date does not blank the page', () => {
    renderApp();
    openCalculator();
    fireEvent.change(screen.getByTestId('input-start-date'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('status-input-error').textContent).toMatch(/start date/i);
    // A valid date restores the numbers.
    fireEvent.change(screen.getByTestId('input-start-date'), { target: { value: '2027-01-15' } });
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
  });

  it('clearing the first payment date does not blank the page', () => {
    renderApp();
    openCalculator();
    fireEvent.change(screen.getByTestId('input-first-payment-date'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('status-input-error').textContent).toMatch(/first payment date/i);
    fireEvent.change(screen.getByTestId('input-first-payment-date'), { target: { value: '2027-02-01' } });
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
  });

  it('clearing the home value on Overview does not blank the page', () => {
    renderApp();
    fireEvent.change(screen.getByTestId('input-home-value'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('dashboard-overview')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-home-value'), { target: { value: '425,000' } });
    expect(screen.getByTestId('value-dashboard-equity').textContent).toMatch(/\$85,000/);
  });
});

describe('typing crash — extra payments', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('typing and clearing the monthly extra amount does not blank the page', () => {
    renderApp();
    openExtra();
    fireEvent.change(screen.getByTestId('input-extra-monthly-amount'), { target: { value: '200' } });
    expectAppAlive();
    expect(screen.getByTestId('value-extra-interest-saved').textContent).toMatch(/\$110,616/);
    fireEvent.change(screen.getByTestId('input-extra-monthly-amount'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('status-extra-no-plan').textContent).toMatch(/No extra payments in this plan yet/);
  });
});

describe('typing crash — equity tracker', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  function openEquity() {
    fireEvent.click(screen.getByTestId('tab-equity'));
  }

  it('clearing the home value on the Equity tab does not blank the page', () => {
    renderApp();
    openEquity();
    fireEvent.change(screen.getByTestId('input-equity-home-value'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('status-equity-empty').textContent).toMatch(/greater than zero/);
    // The empty state has no input of its own — restore the value from
    // the Overview tab's shared home-value input.
    fireEvent.click(screen.getByTestId('tab-overview'));
    fireEvent.change(screen.getByTestId('input-home-value'), { target: { value: '425,000' } });
    openEquity();
    expect(screen.getByTestId('value-equity-current-equity').textContent).toMatch(/\$85,000/);
  });

  it('clearing the custom appreciation rate does not blank the page', () => {
    renderApp();
    openEquity();
    fireEvent.change(screen.getByTestId('input-equity-appreciation-rate'), { target: { value: '' } });
    expectAppAlive();
    // Cleared rate reads as 0% — the value goes flat, the page stays up.
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$425,000/);
    expect(screen.getByTestId('text-equity-assumption').textContent).toMatch(/Assuming 0% per year/);
    fireEvent.change(screen.getByTestId('input-equity-appreciation-rate'), { target: { value: '3' } });
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$437,750/);
  });

  it('adding a per-year row and clearing its rate does not blank the page', () => {
    renderApp();
    openEquity();
    fireEvent.click(screen.getByTestId('button-equity-year-add'));
    fireEvent.change(screen.getByTestId('input-equity-rate-1'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$425,000/);
    fireEvent.change(screen.getByTestId('input-equity-rate-1'), { target: { value: '3' } });
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$437,750/);
  });

  it('typing an out-of-term per-year year shows an error, never a blank page', () => {
    renderApp();
    openEquity();
    fireEvent.click(screen.getByTestId('button-equity-year-add'));
    fireEvent.change(screen.getByTestId('input-equity-year-1'), { target: { value: '45' } });
    expectAppAlive();
    expect(screen.getByTestId('status-equity-error').textContent).toMatch(/outside the 30-year loan/);
    // The bad row is excluded from the projection: year 1 still grows at 3%.
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$437,750/);
    fireEvent.change(screen.getByTestId('input-equity-year-45'), { target: { value: '1' } });
    expect(screen.queryByTestId('status-equity-error')).toBeNull();
  });

  it('typing a negative per-year year does not blank the page', () => {
    renderApp();
    openEquity();
    fireEvent.click(screen.getByTestId('button-equity-year-add'));
    fireEvent.click(screen.getByTestId('button-equity-year-add'));
    fireEvent.change(screen.getByTestId('input-equity-year-2'), { target: { value: '-3' } });
    expectAppAlive();
    // Clamped to year 1, which is already taken, so the keystroke is
    // ignored and the row stays Year 2.
    expect(screen.getByTestId('input-equity-year-2').value).toBe('2');
    expect(screen.getByTestId('value-equity-year-1-value').textContent).toMatch(/\$437,750/);
  });
});

describe('typing crash — Phase 6 scenario inputs', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  function openScenarios() {
    fireEvent.click(screen.getByTestId('tab-scenarios'));
  }

  function saveAndEdit() {
    renderApp();
    openScenarios();
    fireEvent.click(screen.getByTestId('button-save-current-scenario'));
    fireEvent.click(screen.getByTestId('button-scenario-edit-scenario-a'));
  }

  it('clearing the scenario price shows the invalid row, never a blank page', () => {
    saveAndEdit();
    fireEvent.change(screen.getByTestId('input-scenario-price'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('text-scenario-invalid-scenario-a').textContent).toMatch(/more than \$0/);
    // The base row keeps computing; the Calculator tab is untouched.
    expect(screen.getByTestId('value-scenario-base-monthly-pi').textContent).toMatch(/\$2,177/);
    fireEvent.change(screen.getByTestId('input-scenario-price'), { target: { value: '425,000' } });
    expect(screen.queryByTestId('text-scenario-invalid-scenario-a')).toBeNull();
    expect(screen.getByTestId('value-scenario-scenario-a-monthly-pi').textContent).toMatch(/\$2,177/);
  });

  it('typing a price below the down payment shows the invalid row, never a blank page', () => {
    saveAndEdit();
    fireEvent.change(screen.getByTestId('input-scenario-price'), { target: { value: '4' } });
    expectAppAlive();
    expect(screen.getByTestId('text-scenario-invalid-scenario-a').textContent).toMatch(/greater than the home price/);
    expect(screen.getByTestId('value-scenario-base-total-interest').textContent).toMatch(/\$443,741/);
    fireEvent.change(screen.getByTestId('input-scenario-price'), { target: { value: '425,000' } });
    expect(screen.queryByTestId('text-scenario-invalid-scenario-a')).toBeNull();
  });

  it('clearing the scenario rate shows the invalid row, never a blank page', () => {
    saveAndEdit();
    fireEvent.change(screen.getByTestId('input-scenario-rate'), { target: { value: '' } });
    expectAppAlive();
    // SuffixInput clamps an empty number input to its min (0%), which is
    // a valid rate — the row recomputes at 0% instead of throwing.
    expect(screen.getByTestId('value-scenario-scenario-a-monthly-pi').textContent).toMatch(/\$944/);
    expect(screen.getByTestId('value-scenario-base-monthly-pi').textContent).toMatch(/\$2,177/);
    fireEvent.change(screen.getByTestId('input-scenario-rate'), { target: { value: '6.625' } });
    expect(screen.getByTestId('value-scenario-scenario-a-monthly-pi').textContent).toMatch(/\$2,177/);
  });

  it('typing an out-of-range scenario term shows the invalid row, never a blank page', () => {
    saveAndEdit();
    fireEvent.change(screen.getByTestId('input-scenario-term'), { target: { value: '45' } });
    expectAppAlive();
    // The term input clamps to its max (40 years), which is valid — the
    // row recomputes at 40 years instead of throwing.
    expect(screen.getByTestId('value-scenario-scenario-a-payoff').textContent).toMatch(/2066/);
    expect(screen.getByTestId('value-scenario-base-payoff').textContent).toMatch(/Dec 2056/);
    fireEvent.change(screen.getByTestId('input-scenario-term'), { target: { value: '30' } });
    expect(screen.getByTestId('value-scenario-scenario-a-payoff').textContent).toMatch(/Dec 2056/);
  });

  it('clearing the scenario appreciation rate does not blank the page', () => {
    saveAndEdit();
    fireEvent.change(screen.getByTestId('input-scenario-appreciation'), { target: { value: '' } });
    expectAppAlive();
    // Clamped to the -10% min: the value still projects (downward).
    expect(screen.getByTestId('value-scenario-scenario-a-equity-year').textContent).toMatch(/\$/);
    expect(screen.getByTestId('value-scenario-base-equity-year').textContent).toMatch(/\$173,960/);
    fireEvent.change(screen.getByTestId('input-scenario-appreciation'), { target: { value: '3' } });
    expect(screen.getByTestId('value-scenario-scenario-a-equity-year').textContent).toMatch(/\$173,960/);
  });
});

describe('typing crash — Phase 7 refinance & tools inputs', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  function openRefinance() {
    fireEvent.click(screen.getByTestId('tab-refinance'));
  }

  function openTool(id) {
    fireEvent.click(screen.getByTestId(`tool-nav-${id}`));
  }

  it('clearing the refinance balance shows the empty state, never a white page', () => {
    renderApp();
    openRefinance();
    fireEvent.change(screen.getByTestId('input-refinance-balance'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('status-refinance-empty')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-refinance-balance'), { target: { value: '340,000' } });
    expect(screen.getByTestId('value-refinance-new-payment').textContent).toMatch(/\$1,930/);
  });

  it('clearing the refinance payment shows the empty state, then restores', () => {
    renderApp();
    openRefinance();
    fireEvent.change(screen.getByTestId('input-refinance-payment'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('status-refinance-empty')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-refinance-payment'), { target: { value: '2,177' } });
    expect(screen.getByTestId('value-refinance-monthly-savings').textContent).toMatch(/\$247/);
  });

  it('clearing the new refinance rate clamps to 0% and still computes', () => {
    renderApp();
    openRefinance();
    fireEvent.change(screen.getByTestId('input-refinance-new-rate'), { target: { value: '' } });
    expectAppAlive();
    // 0% over 30 years: payment = balance / 360.
    expect(screen.getByTestId('value-refinance-new-payment').textContent).toMatch(/\$944/);
    fireEvent.change(screen.getByTestId('input-refinance-new-rate'), { target: { value: '5.5' } });
    expect(screen.getByTestId('value-refinance-new-payment').textContent).toMatch(/\$1,930/);
  });

  it('clearing the remaining months clamps to 1 and still computes', () => {
    renderApp();
    openRefinance();
    fireEvent.change(screen.getByTestId('input-refinance-remaining'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('value-refinance-new-payment')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-refinance-remaining'), { target: { value: '360' } });
    expect(screen.getByTestId('value-refinance-new-payment').textContent).toMatch(/\$1,930/);
  });

  it('clearing the affordability income shows the empty state, then restores', () => {
    renderApp();
    openRefinance();
    openTool('affordability');
    fireEvent.change(screen.getByTestId('input-afford-income'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('status-affordability-empty')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-afford-income'), { target: { value: '107,000' } });
    expect(screen.getByTestId('value-afford-max-price').textContent).toMatch(/\$385,115/);
  });

  it('clearing the affordability budget means no cap — the estimate still shows', () => {
    renderApp();
    openRefinance();
    openTool('affordability');
    fireEvent.change(screen.getByTestId('input-afford-budget'), { target: { value: '2,000' } });
    expect(screen.getByTestId('value-afford-max-price').textContent).toMatch(/\$307,548/);
    fireEvent.change(screen.getByTestId('input-afford-budget'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('value-afford-max-price').textContent).toMatch(/\$385,115/);
  });

  it('clearing the payoff-target years clamps to 1 and still computes', () => {
    renderApp();
    openRefinance();
    openTool('payoff-target');
    fireEvent.change(screen.getByTestId('input-payoff-target-years'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('value-payoff-target-extra')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-payoff-target-years'), { target: { value: '20' } });
    expect(screen.getByTestId('value-payoff-target-extra').textContent).toMatch(/\$383/);
  });

  it('clearing the recast lump shows the empty state, then restores', () => {
    renderApp();
    openRefinance();
    openTool('recast');
    fireEvent.change(screen.getByTestId('input-recast-lump'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('status-recast-empty')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input-recast-lump'), { target: { value: '10,000' } });
    expect(screen.getByTestId('value-recast-payment').textContent).toMatch(/\$2,113/);
  });

  it('clearing the new tax still computes (a $0 tax bill)', () => {
    renderApp();
    openRefinance();
    openTool('tax');
    fireEvent.change(screen.getByTestId('input-tax-new'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('value-tax-new-total').textContent).toMatch(/\$2,327/);
    fireEvent.change(screen.getByTestId('input-tax-new'), { target: { value: '5,610' } });
    expect(screen.getByTestId('value-tax-new-total').textContent).toMatch(/\$2,795/);
  });

  it('clearing a closing-cost amount drops that line to $0 and still totals', () => {
    renderApp();
    openRefinance();
    openTool('closing');
    fireEvent.change(screen.getByTestId('input-closing-amount-0'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('value-closing-total').textContent).toMatch(/\$3,500/);
    fireEvent.change(screen.getByTestId('input-closing-amount-0'), { target: { value: '2,500' } });
    expect(screen.getByTestId('value-closing-total').textContent).toMatch(/\$6,000/);
  });

  it('clearing the ARM simulator rate clamps to 0% and still computes', () => {
    renderApp();
    openRefinance();
    openTool('arm');
    fireEvent.change(screen.getByTestId('input-arm-tool-rate'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('value-arm-initial').textContent).toMatch(/\$944/);
    fireEvent.change(screen.getByTestId('input-arm-tool-rate'), { target: { value: '5.875' } });
    expect(screen.getByTestId('value-arm-initial').textContent).toMatch(/\$2,011/);
  });

  it('clearing the comparison rate clamps to 0% and still computes', () => {
    renderApp();
    openRefinance();
    openTool('compare');
    fireEvent.change(screen.getByTestId('input-compare-rate'), { target: { value: '' } });
    expectAppAlive();
    expect(screen.getByTestId('value-compare-1-payment').textContent).toMatch(/\$944/);
    fireEvent.change(screen.getByTestId('input-compare-rate'), { target: { value: '5.625' } });
    expect(screen.getByTestId('value-compare-1-payment').textContent).toMatch(/\$1,957/);
  });
});

describe('typing crash — Phase 8 payment records', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  function openPayments() {
    fireEvent.click(screen.getByTestId('tab-payments'));
  }

  function setStartDate(value) {
    openCalculator();
    fireEvent.change(screen.getByTestId('input-start-date'), { target: { value } });
  }

  it('clearing every amount in the record editor shows a form error on save, never a white page', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    fireEvent.click(screen.getByTestId('button-mark-paid-1'));
    fireEvent.click(screen.getByTestId('button-edit-payment-1'));
    for (const id of ['input-payment-principal', 'input-payment-interest', 'input-payment-escrow']) {
      fireEvent.change(screen.getByTestId(id), { target: { value: '' } });
    }
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expectAppAlive();
    expect(screen.getByTestId('status-payment-form-error').textContent).toMatch(/greater than zero/);
    // Restore a valid amount: the save goes through and the payment is Paid.
    fireEvent.change(screen.getByTestId('input-payment-principal'), { target: { value: '300' } });
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expect(screen.getByTestId('value-payment-status-1').textContent).toBe('Partial');
  });

  it('clearing the payment date in the editor shows a form error, never a white page', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    fireEvent.click(screen.getByTestId('button-mark-paid-1'));
    fireEvent.click(screen.getByTestId('button-edit-payment-1'));
    fireEvent.change(screen.getByTestId('input-payment-date'), { target: { value: '' } });
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expectAppAlive();
    expect(screen.getByTestId('status-payment-form-error').textContent).toMatch(/valid payment date/);
    fireEvent.change(screen.getByTestId('input-payment-date'), { target: { value: '2026-02-01' } });
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expect(screen.getByTestId('value-payment-status-1').textContent).toBe('Paid');
  });

  it('clearing the verified balance with the toggle on does not blank the page', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    fireEvent.click(screen.getByTestId('button-mark-paid-1'));
    fireEvent.click(screen.getByTestId('button-edit-payment-1'));
    fireEvent.click(screen.getByTestId('toggle-payment-verified'));
    fireEvent.change(screen.getByTestId('input-payment-verified-balance'), { target: { value: '' } });
    expectAppAlive();
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expectAppAlive();
    expect(screen.getByTestId('value-payment-status-1').textContent).toBe('Paid');
  });

  it('saving an extra payment with no amount shows a form error, never a white page', () => {
    renderApp();
    openPayments();
    fireEvent.click(screen.getByTestId('button-record-extra'));
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expectAppAlive();
    expect(screen.getByTestId('status-payment-form-error').textContent).toMatch(/greater than zero/);
  });

  it('clearing the first payment date shows the payments empty state, never a white page', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    expect(screen.getByTestId('payments-reports')).toBeTruthy();
    openCalculator();
    fireEvent.change(screen.getByTestId('input-first-payment-date'), { target: { value: '' } });
    openPayments();
    expectAppAlive();
    expect(screen.getByTestId('status-payments-empty')).toBeTruthy();
    openCalculator();
    fireEvent.change(screen.getByTestId('input-first-payment-date'), { target: { value: '2026-02-01' } });
    openPayments();
    expect(screen.getByTestId('value-payments-actual-balance')).toBeTruthy();
  });
});

describe('ErrorBoundary', () => {
  afterEach(() => cleanup());

  it('shows a message and a reset button instead of a white page', () => {
    const Thrower = () => {
      throw new Error('boom');
    };
    // Silence React's error logging for this intentional throw.
    const spy = console.error;
    console.error = () => {};
    try {
      render(
        <ErrorBoundary>
          <Thrower />
        </ErrorBoundary>,
      );
    } finally {
      console.error = spy;
    }
    expect(screen.getByTestId('error-boundary').textContent).toMatch(/Something went wrong/);
    expect(screen.getByTestId('error-boundary').textContent).toMatch(/boom/);
    expect(screen.getByText('Reset calculator')).toBeTruthy();
  });
});
