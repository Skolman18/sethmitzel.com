import { useState } from 'react';
import { AUTH_ENABLED, GUEST_IMPORT_CHOICE_KEY } from '../../lib/authConfig.js';
import { useAuth } from './AuthContext.jsx';
import { supabase } from '../../lib/supabaseClient.js';
import { hasGuestInputs, loadGuestInputs, clearGuestInputs } from '../../lib/guestStorage.js';
import { importGuestState } from '../../lib/importGuestState.js';

// One-click guest → account import offer.
//
// Shown once per device, only when auth is enabled, the visitor is signed
// in, browser-saved guest work exists, and they have not already answered
// the offer. The choice is recorded in localStorage so it is asked once,
// not on every sign-in.
//
// Explicit by design: nothing merges silently and nothing is overwritten.
// "Save to my account" creates ONE new mortgage from the guest's current
// numbers (plus the annual-extra rule when set) and only then clears the
// local copy. "Not now" leaves the local copy alone — the guest's numbers
// stay in this browser exactly as they were.
// `defaults` is used only to sanitize the stored guest entry on load;
// the import reads the stored guest inputs, not the live calculator state,
// because App stops writing the guest key once the user is signed in.
// `onImported` (optional) is called with the new mortgage id after a
// successful import so App can adopt the imported row.
export function ImportOffer({ defaults, onImported }) {
  const { enabled, user } = useAuth();
  const [choice, setChoice] = useState(() => {
    try {
      return window.localStorage.getItem(GUEST_IMPORT_CHOICE_KEY);
    } catch {
      return null;
    }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!enabled || !AUTH_ENABLED || !user || choice || done) return null;
  if (!hasGuestInputs(window.localStorage)) return null;

  const recordChoice = (value) => {
    try {
      window.localStorage.setItem(GUEST_IMPORT_CHOICE_KEY, value);
    } catch {
      // Best-effort; the offer simply reappears next visit if unset.
    }
    setChoice(value);
  };

  const handleImport = async () => {
    setBusy(true);
    setError('');
    const guestInputs = loadGuestInputs(window.localStorage, defaults);
    if (!guestInputs) {
      recordChoice('dismissed');
      setBusy(false);
      return;
    }
    try {
      const mortgageId = await importGuestState(supabase, user.id, guestInputs);
      clearGuestInputs(window.localStorage);
      recordChoice('imported');
      setDone(true);
      if (onImported) onImported(mortgageId);
    } catch (importError) {
      setError(importError.message || 'The import failed. Your browser-saved numbers are untouched — try again later.');
    }
    setBusy(false);
  };

  return (
    <div className="import-offer" data-testid="import-offer" role="note">
      <div>
        <strong>Save your guest numbers to your account?</strong>
        <span>
          You have calculator numbers saved in this browser. Import them as your first saved mortgage — nothing is
          merged or overwritten, and your browser copy is cleared only after the import succeeds.
        </span>
        {error ? (
          <span className="auth-error" role="alert">
            {error}
          </span>
        ) : null}
      </div>
      <div className="import-offer-actions">
        <button type="button" className="auth-btn auth-btn-primary" disabled={busy} onClick={handleImport}>
          {busy ? 'Importing…' : 'Save to my account'}
        </button>
        <button type="button" className="auth-btn" disabled={busy} onClick={() => recordChoice('dismissed')}>
          Not now
        </button>
      </div>
    </div>
  );
}
