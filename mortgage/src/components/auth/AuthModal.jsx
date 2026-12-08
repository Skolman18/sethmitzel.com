import { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';
import { MIN_PASSWORD_LENGTH } from '../../lib/authConfig.js';
import {
  signInWithPassword,
  signUp,
  signInWithGoogle,
  sendPasswordReset,
  updatePassword,
  getAssuranceLevel,
  getMfaStatus,
  verifyMfaSignIn,
} from '../../lib/authApi.js';

// Auth screens — sign-in, sign-up, password reset, and set-a-new-password
// (after following a recovery link). Rendered as a modal over the
// calculator; the calculator underneath stays fully usable, and closing
// the modal never blocks it. There is no sign-in gate in this product.
//
// Views: 'signin' | 'signup' | 'reset' | 'new-password' | 'mfa'
// The 'mfa' view appears after password sign-in when the account has a
// verified TOTP factor: Supabase returns an AAL1 session and the code
// completes it to AAL2. Google sign-in is one button; it works once the
// provider is configured in the dashboard (runbook step (d)) and otherwise
// returns the provider error.
//
// Email confirmation: the dashboard is configured with confirm-email ON,
// so a fresh sign-up usually ends with "check your email" rather than an
// immediate session. That is the intended flow, not an error.

function AuthField({ id, label, type = 'text', value, onChange, autoComplete, hint }) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {hint ? <span className="field-hint">{hint}</span> : null}
      </label>
      <div className="input-wrap">
        <input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} />
      </div>
    </div>
  );
}

export function AuthModal({ view, onViewChange, onClose, onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [code, setCode] = useState('');
  const [factorId, setFactorId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (!view) return null;

  const resetState = () => {
    setError('');
    setNotice('');
  };

  const handleSignIn = async (event) => {
    event.preventDefault();
    resetState();
    setBusy(true);
    const { data, error: signInError } = await signInWithPassword(supabase, email, password);
    if (signInError) {
      setError(signInError.message);
      setBusy(false);
      return;
    }
    // A verified TOTP factor means this password session is only AAL1 —
    // ask for the authenticator code to complete sign-in (AAL2).
    const { data: aal } = await getAssuranceLevel(supabase);
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel === 'aal1') {
      const { totp } = await getMfaStatus(supabase);
      if (totp) {
        setFactorId(totp.id);
        setBusy(false);
        onViewChange('mfa');
        return;
      }
    }
    setBusy(false);
    if (data?.session) onSignedIn?.();
    onClose();
  };

  const handleSignUp = async (event) => {
    event.preventDefault();
    resetState();
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setBusy(true);
    const { data, error: signUpError } = await signUp(supabase, email, password, displayName);
    setBusy(false);
    if (signUpError) {
      setError(signUpError.message);
      return;
    }
    // With confirm-email ON (runbook step (d)), there is no session yet —
    // the user confirms via email first.
    if (data?.session) {
      onSignedIn?.();
      onClose();
    } else {
      setNotice('Account created — check your email for the confirmation link, then sign in.');
    }
  };

  const handleReset = async (event) => {
    event.preventDefault();
    resetState();
    setBusy(true);
    const { error: resetError } = await sendPasswordReset(supabase, email);
    setBusy(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setNotice('If an account uses that email, a password-reset link is on its way.');
  };

  const handleNewPassword = async (event) => {
    event.preventDefault();
    resetState();
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setBusy(true);
    const { error: updateError } = await updatePassword(supabase, password);
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    onSignedIn?.();
    onClose();
  };

  const handleMfa = async (event) => {
    event.preventDefault();
    resetState();
    if (!factorId || code.trim().length < 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    const { error: verifyError } = await verifyMfaSignIn(supabase, factorId, code);
    setBusy(false);
    if (verifyError) {
      setError(verifyError.message || 'That code did not work. Try the current code from your authenticator app.');
      return;
    }
    onSignedIn?.();
    onClose();
  };

  const handleGoogle = async () => {
    resetState();
    setBusy(true);
    const { error: oauthError } = await signInWithGoogle(supabase);
    setBusy(false);
    if (oauthError) setError(oauthError.message);
    // On success Supabase redirects away to Google and back; there is no
    // local session to handle here.
  };

  const titles = {
    signin: 'Sign in',
    signup: 'Create your account',
    reset: 'Reset your password',
    'new-password': 'Choose a new password',
    mfa: 'Two-factor code',
  };

  return (
    <div className="auth-modal-overlay" role="dialog" aria-modal="true" aria-label={titles[view]} data-testid="auth-modal">
      <div className="auth-modal">
        <div className="auth-modal-head">
          <h2>{titles[view]}</h2>
          <button type="button" className="auth-modal-close" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {error ? (
          <div className="auth-error" role="alert" data-testid="auth-error">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div className="auth-notice" role="status" data-testid="auth-notice">
            {notice}
          </div>
        ) : null}

        {view === 'signin' ? (
          <form onSubmit={handleSignIn}>
            <AuthField id="auth-email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
            <AuthField
              id="auth-password"
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />
            <button type="submit" className="auth-btn auth-btn-primary auth-btn-block" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
            <button type="button" className="auth-btn auth-btn-block" disabled={busy} onClick={handleGoogle}>
              Continue with Google
            </button>
            <div className="auth-links">
              <button type="button" className="auth-link-btn" onClick={() => { resetState(); onViewChange('reset'); }}>
                Forgot your password?
              </button>
              <button type="button" className="auth-link-btn" onClick={() => { resetState(); onViewChange('signup'); }}>
                Create an account
              </button>
            </div>
          </form>
        ) : null}

        {view === 'signup' ? (
          <form onSubmit={handleSignUp}>
            <AuthField id="auth-email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
            <AuthField
              id="auth-display-name"
              label="Display name"
              value={displayName}
              onChange={setDisplayName}
              autoComplete="nickname"
              hint="Optional"
            />
            <AuthField
              id="auth-password"
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              hint={`${MIN_PASSWORD_LENGTH}+ characters`}
            />
            <p className="auth-note">
              Creating an account is only needed to save mortgages, scenarios, and payment history. The calculator
              itself is free to use without one.
            </p>
            <button type="submit" className="auth-btn auth-btn-primary auth-btn-block" disabled={busy}>
              {busy ? 'Creating account…' : 'Create account'}
            </button>
            <button type="button" className="auth-btn auth-btn-block" disabled={busy} onClick={handleGoogle}>
              Continue with Google
            </button>
            <div className="auth-links">
              <button type="button" className="auth-link-btn" onClick={() => { resetState(); onViewChange('signin'); }}>
                Already have an account? Sign in
              </button>
            </div>
          </form>
        ) : null}

        {view === 'reset' ? (
          <form onSubmit={handleReset}>
            <AuthField id="auth-email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
            <button type="submit" className="auth-btn auth-btn-primary auth-btn-block" disabled={busy}>
              {busy ? 'Sending…' : 'Send reset link'}
            </button>
            <div className="auth-links">
              <button type="button" className="auth-link-btn" onClick={() => { resetState(); onViewChange('signin'); }}>
                Back to sign in
              </button>
            </div>
          </form>
        ) : null}

        {view === 'new-password' ? (
          <form onSubmit={handleNewPassword}>
            <p className="auth-note">You followed a password-reset link. Choose a new password for your account.</p>
            <AuthField
              id="auth-password"
              label="New password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              hint={`${MIN_PASSWORD_LENGTH}+ characters`}
            />
            <button type="submit" className="auth-btn auth-btn-primary auth-btn-block" disabled={busy}>
              {busy ? 'Saving…' : 'Save new password'}
            </button>
          </form>
        ) : null}

        {view === 'mfa' ? (
          <form onSubmit={handleMfa}>
            <p className="auth-note">
              Your account has two-factor authentication. Enter the 6-digit code from your authenticator app to finish
              signing in.
            </p>
            <AuthField
              id="auth-mfa-code"
              label="Authenticator code"
              value={code}
              onChange={setCode}
              autoComplete="one-time-code"
            />
            <button type="submit" className="auth-btn auth-btn-primary auth-btn-block" disabled={busy}>
              {busy ? 'Verifying…' : 'Verify code'}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
