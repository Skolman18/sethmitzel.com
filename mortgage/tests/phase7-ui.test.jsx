// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AuthProvider } from '../src/components/auth/AuthContext.jsx';
import App from '../src/App.jsx';

// Phase 7 UI, config-off (no Supabase project yet): the Refinance &
// Tools tab is built and enabled; Payments & Reports is built in
// Phase 8. Defaults: $425,000 / $340,000 at 6.625%, 30 yr, start
// today (Dec 2026). Refinance defaults are whole dollars ($2,177/mo
// payment), so its goldens differ by cents from the engine goldens in
// tests/tools.test.js, which use the exact $2,177.06 payment — see
// GOLDEN.md Phase 7.
function renderApp() {
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
}

function openRefinance() {
  fireEvent.click(screen.getByTestId('tab-refinance'));
}

function openTool(id) {
  fireEvent.click(screen.getByTestId(`tool-nav-${id}`));
}

describe('Phase 7 Refinance & Tools tab', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it('enables the Refinance tab; Payments is built in Phase 8', () => {
    renderApp();
    const tab = screen.getByTestId('tab-refinance');
    expect(tab.disabled).toBe(false);
    expect(tab.textContent).not.toMatch(/Planned/);
    const payments = screen.getByTestId('tab-payments');
    expect(payments.disabled).toBe(false);
    expect(payments.textContent).not.toMatch(/Planned/);
  });

  it('refinance at the defaults: $1,930.48 new payment, $246.52/mo saved, total-interest comparison on screen', () => {
    renderApp();
    openRefinance();
    expect(screen.getByTestId('tool-refinance')).toBeTruthy();
    expect(screen.getByTestId('value-refinance-new-payment').textContent).toMatch(/\$1,930/);
    expect(screen.getByTestId('value-refinance-monthly-savings').textContent).toMatch(/\$247/);
    expect(screen.getByTestId('value-refinance-break-even').textContent).toMatch(/21 mo/);
    // The total-interest comparison sits next to the monthly savings.
    const table = screen.getByTestId('table-refinance-comparison');
    expect(table.textContent).toMatch(/Stay with current loan/);
    expect(screen.getByTestId('value-refinance-staying-interest').textContent).toMatch(/\$443,720/);
    expect(screen.getByTestId('value-refinance-restart-interest').textContent).toMatch(/\$354,973/);
    expect(screen.getByTestId('value-refinance-restart-saved').textContent).toMatch(/\$88,747/);
    // At the defaults the remaining term IS 30 years, so keep-term and
    // restart agree.
    expect(screen.getByTestId('value-refinance-keep-interest').textContent).toMatch(/\$354,973/);
    expect(screen.getByTestId('text-refinance-total-interest-note').textContent).toMatch(
      /A lower monthly payment is not automatically better/,
    );
  });

  it('refinance restart vs keep-term: restarting costs more total interest (year-5 loan)', () => {
    renderApp();
    openRefinance();
    // Year-5 loan: $318,731 balance, 300 months left.
    fireEvent.change(screen.getByTestId('input-refinance-balance'), { target: { value: '318,731' } });
    fireEvent.change(screen.getByTestId('input-refinance-remaining'), { target: { value: '300' } });
    expect(screen.getByTestId('value-refinance-restart-payment').textContent).toMatch(/\$1,810/);
    expect(screen.getByTestId('value-refinance-keep-payment').textContent).toMatch(/\$1,957/);
    expect(screen.getByTestId('value-refinance-restart-interest').textContent).toMatch(/\$332,768/);
    expect(screen.getByTestId('value-refinance-keep-interest').textContent).toMatch(/\$268,456/);
    expect(screen.getByTestId('text-refinance-total-interest-note').textContent).toMatch(
      /Keeping the remaining term saves \$64,312 more interest than restarting it/,
    );
  });

  it('refinance with a higher new rate: no savings, break-even never, negative interest saved', () => {
    renderApp();
    openRefinance();
    fireEvent.change(screen.getByTestId('input-refinance-new-rate'), { target: { value: '7.5' } });
    expect(screen.getByTestId('value-refinance-monthly-savings').textContent).toMatch(/-\$|−\$/);
    expect(screen.getByTestId('value-refinance-break-even').textContent).toMatch(/Never/);
    expect(screen.getByTestId('value-refinance-restart-saved').textContent).toMatch(/-\$|−\$/);
  });

  it('"Use current loan" prefills the refinance fields from the live loan', () => {
    renderApp();
    openRefinance();
    fireEvent.change(screen.getByTestId('input-refinance-balance'), { target: { value: '100,000' } });
    fireEvent.click(screen.getByTestId('button-refinance-use-current'));
    expect(screen.getByTestId('input-refinance-balance').value).toBe('340,000');
    expect(screen.getByTestId('input-refinance-payment').value).toBe('2,177');
    expect(screen.getByTestId('input-refinance-remaining').value).toBe('360');
  });

  it('affordability at the defaults: max price $385,115, front-end DTI binds', () => {
    renderApp();
    openRefinance();
    openTool('affordability');
    expect(screen.getByTestId('value-afford-max-price').textContent).toMatch(/\$385,115/);
    expect(screen.getByTestId('value-afford-max-loan').textContent).toMatch(/\$300,115/);
    expect(screen.getByTestId('value-afford-payment').textContent).toMatch(/\$2,497/);
    expect(screen.getByTestId('value-afford-front-dti').textContent).toMatch(/28\.0%/);
    expect(screen.getByTestId('value-afford-back-dti').textContent).toMatch(/34\.0%/);
    expect(screen.getByTestId('value-afford-binding-cap').textContent).toMatch(/Front-end DTI/);
  });

  it('affordability with a $2,000/mo budget: the budget binds, max price $307,548', () => {
    renderApp();
    openRefinance();
    openTool('affordability');
    fireEvent.change(screen.getByTestId('input-afford-budget'), { target: { value: '2,000' } });
    expect(screen.getByTestId('value-afford-max-price').textContent).toMatch(/\$307,548/);
    expect(screen.getByTestId('value-afford-max-loan').textContent).toMatch(/\$222,548/);
    expect(screen.getByTestId('value-afford-binding-cap').textContent).toMatch(/Your budget/);
  });

  it('payoff target 20 years: $382.98/mo extra, Dec 2046, $169,335 saved', () => {
    renderApp();
    openRefinance();
    openTool('payoff-target');
    expect(screen.getByTestId('value-payoff-target-extra').textContent).toMatch(/\$383/);
    expect(screen.getByTestId('value-payoff-target-date').textContent).toMatch(/Dec 2046/);
    expect(screen.getByTestId('value-payoff-target-saved').textContent).toMatch(/\$169,335/);
  });

  it('PMI removal: no PMI at 20% down; at 10% down it drops Dec 2034 after $10,752', () => {
    renderApp();
    openRefinance();
    openTool('pmi');
    expect(screen.getByTestId('status-pmi-none').textContent).toMatch(/No PMI is charged/);
    // Drop to 10% down on the Calculator tab.
    fireEvent.click(screen.getByTestId('tab-calculator'));
    fireEvent.change(screen.getByTestId('input-down-payment'), { target: { value: '42,500' } });
    openRefinance();
    openTool('pmi');
    expect(screen.getByTestId('value-pmi-monthly').textContent).toMatch(/\$112/);
    expect(screen.getByTestId('value-pmi-removal-date').textContent).toMatch(/Dec 2034/);
    expect(screen.getByTestId('value-pmi-months-left').textContent).toMatch(/96/);
    expect(screen.getByTestId('value-pmi-total').textContent).toMatch(/\$10,752/);
  });

  it('biweekly: $1,088.53 half-payment, Nov 2050 payoff, $106,229 saved', () => {
    renderApp();
    // Biweekly figures depend on the start DAY — pin it to Dec 8, 2026
    // (see the Phase 4 biweekly test) instead of assuming the run date.
    fireEvent.click(screen.getByTestId('tab-calculator'));
    fireEvent.change(screen.getByTestId('input-start-date'), { target: { value: '2026-12-08' } });
    openRefinance();
    openTool('biweekly');
    expect(screen.getByTestId('value-biweekly-half').textContent).toMatch(/\$1,089/);
    expect(screen.getByTestId('value-biweekly-payoff').textContent).toMatch(/Nov 2050/);
    expect(screen.getByTestId('value-biweekly-saved').textContent).toMatch(/\$106,229/);
  });

  it('recast $10,000: new payment $2,113.03, $64.03/mo saved, $13,051 total interest saved', () => {
    renderApp();
    openRefinance();
    openTool('recast');
    expect(screen.getByTestId('value-recast-balance').textContent).toMatch(/\$330,000/);
    expect(screen.getByTestId('value-recast-payment').textContent).toMatch(/\$2,113/);
    expect(screen.getByTestId('value-recast-savings').textContent).toMatch(/\$64/);
    expect(screen.getByTestId('value-recast-interest-saved').textContent).toMatch(/\$13,051/);
  });

  it('closing costs: $6,000 of line items, $91,000 cash to close; adding a line item moves the totals', () => {
    renderApp();
    openRefinance();
    openTool('closing');
    expect(screen.getByTestId('value-closing-total').textContent).toMatch(/\$6,000/);
    expect(screen.getByTestId('value-closing-cash').textContent).toMatch(/\$91,000/);
    fireEvent.click(screen.getByTestId('button-closing-add'));
    fireEvent.change(screen.getByTestId('input-closing-name-5'), { target: { value: 'Flood certification' } });
    fireEvent.change(screen.getByTestId('input-closing-amount-5'), { target: { value: '25' } });
    expect(screen.getByTestId('value-closing-total').textContent).toMatch(/\$6,025/);
    expect(screen.getByTestId('value-closing-cash').textContent).toMatch(/\$91,025/);
  });

  it('property tax $5,100 -> $5,610: payment $2,752.06 -> $2,794.56, +$42.50/mo', () => {
    renderApp();
    openRefinance();
    openTool('tax');
    expect(screen.getByTestId('value-tax-old-total').textContent).toMatch(/\$2,752/);
    expect(screen.getByTestId('value-tax-new-total').textContent).toMatch(/\$2,795/);
    expect(screen.getByTestId('value-tax-monthly-increase').textContent).toMatch(/\$43/);
    expect(screen.getByTestId('value-tax-annual-increase').textContent).toMatch(/\$510/);
  });

  it('rate & down payment comparison: lower rate saves $79,137; 10% down costs $55,468 more interest', () => {
    renderApp();
    openRefinance();
    openTool('compare');
    const table = screen.getByTestId('table-compare');
    expect(table.textContent).toMatch(/Rate 5.625%/);
    expect(screen.getByTestId('value-compare-1-payment').textContent).toMatch(/\$1,957/);
    expect(screen.getByTestId('value-compare-1-saved').textContent).toMatch(/\$79,137/);
    expect(screen.getByTestId('value-compare-2-payment').textContent).toMatch(/\$2,449/);
    expect(screen.getByTestId('value-compare-2-saved').textContent).toMatch(/-\$55,468|−\$55,468/);
  });

  it('ARM simulator: $2,011.23 initial, $2,059.50 after the first adjustment, $2,775.65 highest', () => {
    renderApp();
    openRefinance();
    openTool('arm');
    expect(screen.getByTestId('value-arm-initial').textContent).toMatch(/\$2,011/);
    expect(screen.getByTestId('value-arm-after-first').textContent).toMatch(/\$2,060/);
    expect(screen.getByTestId('value-arm-max').textContent).toMatch(/\$2,776/);
    expect(screen.getByTestId('value-arm-interest').textContent).toMatch(/\$532,248/);
    expect(screen.getByTestId('value-arm-fixed-interest').textContent).toMatch(/\$443,741/);
  });

  it('interest summary: $443,741 total interest, 130.5% of the loan, $14,791/yr', () => {
    renderApp();
    openRefinance();
    openTool('interest');
    expect(screen.getByTestId('value-interest-total').textContent).toMatch(/\$443,741/);
    expect(screen.getByTestId('value-interest-total-pi').textContent).toMatch(/\$783,741/);
    expect(screen.getByTestId('value-interest-pct').textContent).toMatch(/130\.5%/);
    expect(screen.getByTestId('value-interest-per-year').textContent).toMatch(/\$14,791/);
  });

  it('calculator defaults are unchanged with the new tab live', () => {
    renderApp();
    fireEvent.click(screen.getByTestId('tab-calculator'));
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
    expect(screen.getByTestId('value-monthly-pi').textContent).toMatch(/\$2,177/);
    expect(screen.getByTestId('value-loan-amount').textContent).toMatch(/\$340,000/);
    expect(screen.getByTestId('value-payoff-date').textContent).toMatch(/Dec 2056/);
  });
});
