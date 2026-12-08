// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { AuthContext } from './AuthContext.jsx';
import { GuestBanner } from './GuestBanner.jsx';
import { AccountMenu } from './AccountMenu.jsx';
import { AuthModal } from './AuthModal.jsx';
import { ImportOffer } from './ImportOffer.jsx';
import { GUEST_STORAGE_KEY, GUEST_IMPORT_CHOICE_KEY } from '../../lib/authConfig.js';

// These tests cover the auth UI contract with auth ENABLED: the guest
// banner copy, the sign-in button, the password policy, and the import
// offer. The Supabase client is mocked — no network, no project — and
// the context is provided directly, so no real session is needed.
//
// The AUTH_ENABLED=false behavior (the state the live site ships in
// until the project exists) is covered by the App test at the bottom:
// the calculator renders exactly as Phase 1, with no banner and no
// sign-in button anywhere.

const mockAuth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(async () => ({ data: { session: { user: { id: 'user-1' } } }, error: null })),
  signUp: vi.fn(async () => ({ data: { session: null }, error: null })),
  signInWithOAuth: vi.fn(async () => ({ data: {}, error: null })),
  resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null })),
  updateUser: vi.fn(async () => ({ data: {}, error: null })),
  signOut: vi.fn(async () => ({ error: null })),
  mfa: {
    listFactors: vi.fn(async () => ({ data: { totp: [] }, error: null })),
    getAuthenticatorAssuranceLevel: vi.fn(async () => ({ data: { currentLevel: 'aal2', nextLevel: 'aal2' }, error: null })),
    enroll: vi.fn(async () => ({ data: { id: 'f-1', qr_code: '<svg></svg>', secret: 'SECRET' }, error: null })),
    challenge: vi.fn(async () => ({ data: { id: 'c-1' }, error: null })),
    verify: vi.fn(async () => ({ data: {}, error: null })),
    unenroll: vi.fn(async () => ({ data: {}, error: null })),
  },
}));

vi.mock('../../lib/supabaseClient.js', () => ({ supabase: { auth: mockAuth } }));
vi.mock('../../lib/authConfig.js', async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, AUTH_ENABLED: true };
});

const guestCtx = { enabled: true, user: null, session: null, loading: false };
const signedInCtx = {
  enabled: true,
  user: { id: 'user-1', email: 'seth@example.com', user_metadata: {} },
  session: { user: { id: 'user-1' } },
  loading: false,
};

const DEFAULTS = {
  price: 425000,
  down: 85000,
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
};

function renderWithCtx(ui, ctx) {
  return render(<AuthContext.Provider value={ctx}>{ui}</AuthContext.Provider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
});

describe('GuestBanner', () => {
  it('shows the guest copy + sign-in prompt when signed out', () => {
    const onSignIn = vi.fn();
    renderWithCtx(<GuestBanner onSignIn={onSignIn} />, guestCtx);
    const banner = screen.getByTestId('guest-banner');
    expect(banner.textContent).toMatch(/using the calculator as a guest/i);
    expect(banner.textContent).toMatch(/saved only in this browser/i);
    expect(banner.textContent).toMatch(/Sign in to save mortgages, scenarios, and payment history/i);
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(onSignIn).toHaveBeenCalled();
  });

  it('renders nothing when signed in', () => {
    renderWithCtx(<GuestBanner onSignIn={() => {}} />, signedInCtx);
    expect(screen.queryByTestId('guest-banner')).toBeNull();
  });

  it('renders nothing when auth is disabled', () => {
    renderWithCtx(<GuestBanner onSignIn={() => {}} />, { ...guestCtx, enabled: false });
    expect(screen.queryByTestId('guest-banner')).toBeNull();
  });
});

describe('AccountMenu', () => {
  it('shows a Sign in button when signed out', () => {
    renderWithCtx(<AccountMenu onOpenAuth={() => {}} onOpenSettings={() => {}} />, guestCtx);
    expect(screen.getByTestId('button-sign-in').textContent).toMatch(/Sign in/);
  });

  it('shows the account email and menu when signed in', () => {
    renderWithCtx(<AccountMenu onOpenAuth={() => {}} onOpenSettings={() => {}} />, signedInCtx);
    fireEvent.click(screen.getByTestId('button-account-menu'));
    expect(screen.getByRole('menuitem', { name: /account settings/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /sign out/i })).toBeTruthy();
  });

  it('renders nothing when auth is disabled', () => {
    renderWithCtx(<AccountMenu onOpenAuth={() => {}} onOpenSettings={() => {}} />, { ...guestCtx, enabled: false });
    expect(screen.queryByTestId('button-sign-in')).toBeNull();
  });
});

describe('AuthModal', () => {
  it('sign-up enforces the 8-character minimum before any network call', async () => {
    const onClose = vi.fn();
    renderWithCtx(
      <AuthModal view="signup" onViewChange={() => {}} onClose={onClose} onSignedIn={() => {}} />,
      guestCtx,
    );
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'seth@example.com' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect((await screen.findByTestId('auth-error')).textContent).toMatch(/at least 8 characters/);
    expect(mockAuth.signUp).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('sign-in with valid credentials calls the client and closes', async () => {
    const onClose = vi.fn();
    const onSignedIn = vi.fn();
    renderWithCtx(
      <AuthModal view="signin" onViewChange={() => {}} onClose={onClose} onSignedIn={onSignedIn} />,
      guestCtx,
    );
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'seth@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-horse' } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    await waitFor(() => expect(mockAuth.signInWithPassword).toHaveBeenCalled());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSignedIn).toHaveBeenCalled();
  });

  it('sign-in shows the friendly error on bad credentials', async () => {
    mockAuth.signInWithPassword.mockResolvedValueOnce({ data: null, error: new Error('Invalid login credentials') });
    renderWithCtx(
      <AuthModal view="signin" onViewChange={() => {}} onClose={() => {}} onSignedIn={() => {}} />,
      guestCtx,
    );
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'seth@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect((await screen.findByTestId('auth-error')).textContent).toMatch(/did not match/);
  });

  it('renders nothing when no view is open', () => {
    renderWithCtx(<AuthModal view={null} onViewChange={() => {}} onClose={() => {}} />, guestCtx);
    expect(screen.queryByTestId('auth-modal')).toBeNull();
  });
});

describe('ImportOffer', () => {
  function seedGuestState() {
    window.localStorage.setItem(
      GUEST_STORAGE_KEY,
      JSON.stringify({ version: 1, savedAt: new Date().toISOString(), inputs: DEFAULTS }),
    );
  }

  it('renders nothing when signed out, even with guest state saved', () => {
    seedGuestState();
    renderWithCtx(<ImportOffer defaults={DEFAULTS} />, guestCtx);
    expect(screen.queryByTestId('import-offer')).toBeNull();
  });

  it('renders nothing when signed in but no guest state exists', () => {
    renderWithCtx(<ImportOffer defaults={DEFAULTS} />, signedInCtx);
    expect(screen.queryByTestId('import-offer')).toBeNull();
  });

  it('offers the import once, and Not now records the choice', () => {
    seedGuestState();
    renderWithCtx(<ImportOffer defaults={DEFAULTS} />, signedInCtx);
    expect(screen.getByTestId('import-offer').textContent).toMatch(/Save your guest numbers to your account/i);
    expect(screen.getByTestId('import-offer').textContent).toMatch(/nothing is merged or overwritten/i);
    fireEvent.click(screen.getByRole('button', { name: /not now/i }));
    expect(window.localStorage.getItem(GUEST_IMPORT_CHOICE_KEY)).toBe('dismissed');
  });
});
// The config-off contract, end to end, lives in its own file
// (app-auth-off.test.jsx): with AUTH_ENABLED false — the state the live
// site ships in until the project exists — the app is exactly Phase 1.
// It must NOT share this file's vi.mock of authConfig/supabaseClient,
// which forces auth on.

