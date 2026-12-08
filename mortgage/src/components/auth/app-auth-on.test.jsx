// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AuthProvider } from './AuthContext.jsx';
import App from '../../App.jsx';
import { GUEST_STORAGE_KEY } from '../../lib/authConfig.js';

// Guest persistence with auth ENABLED (mocked env vars + mocked client).
// No network, no project: the Supabase client is a stub whose session
// is always null, so the app runs as a guest — the exact state the live
// site will be in for a signed-out visitor once the project exists.
//
// Covers the plan's Persistence design, guest tier: inputs save to the
// versioned localStorage key on change and restore on the next visit,
// and nothing is sent anywhere.
vi.mock('../../lib/authConfig.js', async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, AUTH_ENABLED: true };
});

vi.mock('../../lib/supabaseClient.js', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithPassword: async () => ({ data: {}, error: null }),
      signUp: async () => ({ data: {}, error: null }),
      signInWithOAuth: async () => ({ data: {}, error: null }),
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
      updateUser: async () => ({ data: {}, error: null }),
      signOut: async () => ({ error: null }),
      mfa: {
        listFactors: async () => ({ data: { totp: [] }, error: null }),
        getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal2', nextLevel: 'aal2' }, error: null }),
        enroll: async () => ({ data: {}, error: null }),
        challenge: async () => ({ data: {}, error: null }),
        verify: async () => ({ data: {}, error: null }),
        unenroll: async () => ({ data: {}, error: null }),
      },
    },
    from: () => ({ select: () => ({ eq: async () => ({ data: [], error: null }) }) }),
  },
}));

function renderApp() {
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
}

describe('App with auth enabled, as a guest', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    cleanup();
  });

  it('shows the guest banner and sign-in button, calculator fully usable', () => {
    renderApp();
    expect(screen.getByTestId('guest-banner').textContent).toMatch(/using the calculator as a guest/i);
    expect(screen.getByTestId('button-sign-in')).toBeTruthy();
    fireEvent.click(screen.getByTestId('tab-calculator'));
    expect(screen.getByTestId('value-monthly-total').textContent).toMatch(/\$2,752/);
  });

  it('saves guest inputs to the versioned key on change', () => {
    renderApp();
    fireEvent.click(screen.getByTestId('tab-calculator'));
    fireEvent.change(screen.getByTestId('input-home-price'), { target: { value: '500,000' } });
    const saved = JSON.parse(window.localStorage.getItem(GUEST_STORAGE_KEY));
    expect(saved.version).toBe(1);
    expect(saved.inputs.price).toBe(500000);
    expect(screen.getByTestId('value-loan-amount').textContent).toMatch(/\$415,000/);
  });

  it('restores saved guest inputs on the next visit', () => {
    window.localStorage.setItem(
      GUEST_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: new Date().toISOString(),
        inputs: {
          price: 500000,
          down: 100000,
          rate: 6.625,
          term: 30,
          tax: 5100,
          insurance: 1800,
          pmi: 112,
          extra: 0,
          armEnabled: false,
          armRate: 5.875,
          armFixed: 5,
          armInterval: 12,
          armChange: 0.25,
          armCap: 11.875,
        },
      }),
    );
    renderApp();
    fireEvent.click(screen.getByTestId('tab-calculator'));
    expect(screen.getByTestId('input-home-price').value).toBe('500,000');
    expect(screen.getByTestId('value-loan-amount').textContent).toMatch(/\$400,000/);
  });
});
