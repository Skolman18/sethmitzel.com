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
