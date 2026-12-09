// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AuthProvider } from '../src/components/auth/AuthContext.jsx';
import App from '../src/App.jsx';

// Phase 8 UI, config-off (no Supabase project yet): the Payments &
// Reports tab is built and enabled — the last tab, so the navigation
// is complete and no tab is Planned any more. Defaults: $425,000 /
// $340,000 at 6.625%, 30 yr, start today (Dec 2026), first payment
// Jan 1, 2027 — so with no records every payment is Upcoming.
// Setting the start date to 2026-01-01 makes Feb–Dec 2026 due (11
// payments); the projected balance after those 11 is $336,607.68.
function renderApp() {
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
}

function openPayments() {
  fireEvent.click(screen.getByTestId('tab-payments'));
}

function openCalculator() {
  fireEvent.click(screen.getByTestId('tab-calculator'));
}

function openOverview() {
  fireEvent.click(screen.getByTestId('tab-overview'));
}

function setStartDate(value) {
  openCalculator();
  fireEvent.change(screen.getByTestId('input-start-date'), { target: { value } });
}

function markPaid(n) {
  fireEvent.click(screen.getByTestId(`button-mark-paid-${n}`));
}

describe('Phase 8 Payments & Reports tab', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('enables the Payments tab and every tab is live — no Planned tab remains', () => {
    renderApp();
    for (const id of ['overview', 'calculator', 'schedule', 'yearly', 'extra', 'equity', 'scenarios', 'refinance', 'payments']) {
      const tab = screen.getByTestId(`tab-${id}`);
      expect(tab.disabled).toBe(false);
      expect(tab.textContent).not.toMatch(/Planned/);
    }
  });

  it('with no records: actual balance is the loan, everything is Upcoming, exports are offered', () => {
    renderApp();
    openPayments();
    expect(screen.getByTestId('payments-reports')).toBeTruthy();
    expect(screen.getByTestId('value-payments-actual-balance').textContent).toMatch(/\$340,000/);
    expect(screen.getByTestId('value-payments-projected-balance').textContent).toMatch(/\$340,000/);
    expect(screen.getByTestId('text-payments-difference').textContent).toMatch(/On track/);
    expect(screen.getByTestId('text-payments-counts').textContent).toMatch(/Paid 0/);
    expect(screen.getByTestId('text-payments-counts').textContent).toMatch(/Upcoming 360/);
    expect(screen.getByTestId('text-payments-shown').textContent).toMatch(/Showing 60 of 360 payments/);
    for (const id of ['button-export-schedule-csv', 'button-export-payments-csv', 'button-export-yearly-csv', 'button-export-excel', 'button-print-report']) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
    expect(screen.getByTestId('print-report')).toBeTruthy();
  });

  it('marking all 11 due payments paid reconciles actual to projected exactly', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    expect(screen.getByTestId('text-payments-counts').textContent).toMatch(/Missed 11/);
    for (let n = 1; n <= 11; n += 1) markPaid(n);
    expect(screen.getByTestId('value-payments-actual-balance').textContent).toMatch(/\$336,608/);
    expect(screen.getByTestId('value-payments-projected-balance').textContent).toMatch(/\$336,608/);
    expect(screen.getByTestId('value-payments-difference').textContent).toMatch(/\$0/);
    expect(screen.getByTestId('text-payments-difference').textContent).toMatch(/On track — actual matches projected/);
    expect(screen.getByTestId('value-payment-status-1').textContent).toBe('Paid');
    expect(screen.getByTestId('text-payments-counts').textContent).toMatch(/Paid 11/);
    expect(screen.getByTestId('text-payments-counts').textContent).toMatch(/Missed 0/);
  });

  it('a halved first payment is Partial and the balance falls behind projected', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    markPaid(1);
    fireEvent.click(screen.getByTestId('button-edit-payment-1'));
    fireEvent.change(screen.getByTestId('input-payment-principal'), { target: { value: '150' } });
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expect(screen.getByTestId('value-payment-status-1').textContent).toBe('Partial');
    expect(screen.getByTestId('value-payments-actual-balance').textContent).toMatch(/\$339,850/);
    expect(screen.getByTestId('text-payments-difference').textContent).toMatch(/behind projected/);
  });

  it('a full payment dated after the due date is Paid late; before it is Paid early', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    // Payment 1 is due Feb 1, 2026.
    markPaid(1);
    fireEvent.click(screen.getByTestId('button-edit-payment-1'));
    fireEvent.change(screen.getByTestId('input-payment-date'), { target: { value: '2026-02-15' } });
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expect(screen.getByTestId('value-payment-status-1').textContent).toBe('Paid late');
    fireEvent.click(screen.getByTestId('button-edit-payment-1'));
    fireEvent.change(screen.getByTestId('input-payment-date'), { target: { value: '2026-01-20' } });
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expect(screen.getByTestId('value-payment-status-1').textContent).toBe('Paid early');
  });

  it('an unscheduled extra payment drops the actual balance by exactly that amount', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    fireEvent.click(screen.getByTestId('button-record-extra'));
    fireEvent.change(screen.getByTestId('input-payment-extra'), { target: { value: '5,000' } });
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expect(screen.getByTestId('value-payments-actual-balance').textContent).toMatch(/\$335,000/);
    expect(screen.getByTestId('text-payments-shown').textContent).toMatch(/1 unscheduled extra payment/);
    expect(screen.getByTestId('text-payments-difference').textContent).toMatch(/ahead of projected/);
  });

  it('a verified balance that matches the actual balance says so', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    markPaid(1);
    fireEvent.click(screen.getByTestId('button-edit-payment-1'));
    fireEvent.click(screen.getByTestId('toggle-payment-verified'));
    // Payment 1 principal is $299.97, so the actual balance on Feb 1
    // is $339,700.03.
    fireEvent.change(screen.getByTestId('input-payment-verified-balance'), { target: { value: '339,700.03' } });
    fireEvent.click(screen.getByTestId('button-save-payment'));
    expect(screen.getByTestId('text-payments-counts').textContent).toMatch(/matches the actual balance exactly/);
  });

  it('deleting a record returns the payment to Missed and the balance to the loan', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    markPaid(1);
    expect(screen.getByTestId('value-payments-actual-balance').textContent).toMatch(/\$339,700/);
    fireEvent.click(screen.getByTestId('button-delete-payment-1'));
    expect(screen.getByTestId('value-payment-status-1').textContent).toBe('Missed');
    expect(screen.getByTestId('value-payments-actual-balance').textContent).toMatch(/\$340,000/);
  });

  it('the Overdue filter shows only the missed payments', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    fireEvent.change(screen.getByTestId('select-payments-filter'), { target: { value: 'overdue' } });
    expect(screen.getByTestId('text-payments-shown').textContent).toMatch(/Showing 11 of 11 payments/);
    fireEvent.change(screen.getByTestId('select-payments-filter'), { target: { value: 'upcoming' } });
    expect(screen.getByTestId('text-payments-shown').textContent).toMatch(/Showing 60 of 349 payments/);
  });

  it('recording a payment moves the Overview to actual figures', () => {
    renderApp();
    setStartDate('2026-01-01');
    openPayments();
    markPaid(1);
    openOverview();
    expect(screen.getByTestId('text-dashboard-actual').textContent).toMatch(/Actual payments recorded/);
    expect(screen.getByTestId('value-dashboard-balance').textContent).toMatch(/\$339,700/);
    expect(screen.getByTestId('value-dashboard-principal-paid').textContent).toMatch(/\$300/);
  });

  it('calculator defaults are unchanged with the new tab live', () => {
    renderApp();
    openCalculator();
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
    expect(screen.getByTestId('value-monthly-pi').textContent).toMatch(/\$2,177/);
    expect(screen.getByTestId('value-loan-amount').textContent).toMatch(/\$340,000/);
    expect(screen.getByTestId('value-payoff-date').textContent).toMatch(/Dec 2056/);
  });
});
