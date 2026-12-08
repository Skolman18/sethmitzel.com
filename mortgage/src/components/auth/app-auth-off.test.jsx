// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AuthProvider } from './AuthContext.jsx';
import App from '../../App.jsx';

// The config-off contract, end to end. NO mocks in this file: the real
// authConfig evaluates AUTH_ENABLED from import.meta.env, and in the
// test/build environment neither VITE_SUPABASE_URL nor
// VITE_SUPABASE_ANON_KEY is set — exactly the pre-launch state the live
// site ships in until the Supabase project exists and the vars are set
// at build time.
//
// The assertion: the app is EXACTLY Phase 1. Full calculator at the
// defaults, correct numbers, no guest banner, no sign-in button, no
// import offer, no auth modal, and nothing written to localStorage.
describe('App with auth disabled (pre-launch state)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    cleanup();
  });

  it('renders the calculator at the defaults with no auth UI at all', () => {
    render(
      <AuthProvider>
        <App />
      </AuthProvider>,
    );
    // Phase 3: Overview is the landing tab; the calculator lives under
    // the Calculator tab.
    expect(screen.getByTestId('dashboard-overview')).toBeTruthy();
    fireEvent.click(screen.getByTestId('tab-calculator'));
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
    expect(screen.getByTestId('value-monthly-pi').textContent).toMatch(/\$2,177/);
    expect(screen.getByTestId('value-loan-amount').textContent).toMatch(/\$340,000/);
    expect(screen.getByTestId('value-payoff-date').textContent).toMatch(/Dec 2056/);
    expect(screen.queryByTestId('guest-banner')).toBeNull();
    expect(screen.queryByTestId('button-sign-in')).toBeNull();
    expect(screen.queryByTestId('import-offer')).toBeNull();
    expect(screen.queryByTestId('auth-modal')).toBeNull();
    expect(screen.queryByTestId('account-settings')).toBeNull();
  });

  it('guest use writes nothing to localStorage while auth is disabled', () => {
    render(
      <AuthProvider>
        <App />
      </AuthProvider>,
    );
    fireEvent.click(screen.getByTestId('tab-calculator'));
    // Change an input — the guest key must NOT appear.
    fireEvent.change(screen.getByTestId('input-home-price'), { target: { value: '500,000' } });
    expect(window.localStorage.getItem('mortgage-platform/v1')).toBeNull();
    expect(window.localStorage.length).toBe(0);
    // …and the calculator still recomputes (guest mode kept, fully usable).
    expect(screen.getByTestId('value-loan-amount').textContent).toMatch(/\$415,000/);
  });
});
