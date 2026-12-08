import { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useAuth } from './AuthContext.jsx';
import { supabase } from '../../lib/supabaseClient.js';
import {
  getMfaStatus,
  enrollTotp,
  verifyTotpEnrollment,
  unenrollTotp,
  updateDisplayName,
  deleteAllUserRows,
  signOut,
} from '../../lib/authApi.js';
import { exportUserData, downloadJson } from '../../lib/exportUserData.js';

// Account settings — display name, optional TOTP MFA, account deletion.
//
// MFA policy (owner decision, plan §4 decision 4): OFFERED, never
// required. Enrollment follows the polls project's pattern: scan the QR
// code (or type the secret) into an authenticator app, then verify one
// code. Once verified, the factor gates sign-in (AAL2) and is listed
// here with a disable option.
//
// Deletion is export-first, per the privacy policy: the user downloads
// a JSON of everything held for them BEFORE the delete button works.
// Deleting removes their profile and all of their mortgages, rules,
// scenarios, payment records, and home-value assumptions, then signs
// them out. LIMITATION, stated in the UI as well as in authApi.js: the
// client-side delete removes data rows only. The auth.users row itself
// can only be removed with the service_role key, via the delete-account
// Edge Function (mortgage/supabase/functions/delete-account/) once it is
// deployed — blocked on project creation. Until then the auth user
// remains and must be removed from the dashboard. This panel never
// claims the deletion is complete when it is not.
export function AccountSettings({ open, onClose }) {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState(user?.user_metadata?.display_name ?? '');
  const [nameSaved, setNameSaved] = useState('');
  const [mfa, setMfa] = useState(null);
  const [mfaLoading, setMfaLoading] = useState(true);
  const [enroll, setEnroll] = useState(null);
  const [mfaCode, setMfaCode] = useState('');
  const [exported, setExported] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open || !supabase) return undefined;
    let mounted = true;
    setMfaLoading(true);
    getMfaStatus(supabase).then(({ totp, error: statusError }) => {
      if (!mounted) return;
      if (statusError) setError(statusError.message);
      else setMfa(totp);
      setMfaLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [open ]);

  if (!open || !user) return null;

  const handleSaveName = async () => {
    setBusy(true);
    setError('');
    const { error: nameError } = await updateDisplayName(supabase, user.id, displayName);
    setBusy(false);
    if (nameError) setError(nameError.message);
    else setNameSaved('Display name saved.');
  };

  const handleStartEnroll = async () => {
    setBusy(true);
    setError('');
    const { data, error: enrollError } = await enrollTotp(supabase);
    setBusy(false);
    if (enrollError) {
      setError(enrollError.message);
      return;
    }
    // data: { id, qr_code (SVG), secret, uri }. The secret is shown as
    // text as well so a user without a camera can type it in.
    setEnroll(data);
  };

  const handleVerifyEnroll = async (event) => {
    event.preventDefault();
    if (!enroll || mfaCode.trim().length < 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    setError('');
    const { error: verifyError } = await verifyTotpEnrollment(supabase, enroll.id, mfaCode);
    setBusy(false);
    if (verifyError) {
      setError(verifyError.message || 'That code did not work. Try the current code from your authenticator app.');
      return;
    }
    setEnroll(null);
    setMfaCode('');
    setNotice('Two-factor authentication is on. Your next sign-in will ask for an authenticator code.');
    const { totp } = await getMfaStatus(supabase);
    setMfa(totp);
  };

  const handleDisableMfa = async () => {
    if (!mfa) return;
    setBusy(true);
    setError('');
    const { error: unenrollError } = await unenrollTotp(supabase, mfa.id);
    setBusy(false);
    if (unenrollError) {
      setError(unenrollError.message);
      return;
    }
    setMfa(null);
    setNotice('Two-factor authentication is off.');
  };

  const handleExport = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await exportUserData(supabase, user.id);
      downloadJson(`mortgage-account-export-${user.id.slice(0, 8)}.json`, data);
      setExported(true);
      setNotice('Your data has been downloaded. Keep the file — deletion cannot be undone.');
    } catch (exportError) {
      setError(exportError.message || 'The export failed. Try again before deleting.');
    }
    setBusy(false);
  };

  const handleDelete = async () => {
    if (!exported || !confirmDelete) return;
    setBusy(true);
    setError('');
    try {
      await deleteAllUserRows(supabase, user.id);
      await signOut(supabase);
      onClose();
      // The auth user itself is removed by the delete-account Edge
      // Function once deployed (see the header comment). Until then the
      // user is signed out, their data rows are gone, and the remaining
      // auth row is a dashboard step — not something this panel can do
      // from the browser, and not something it pretends to do.
      window.alert(
        'Your mortgages and saved data have been deleted and you have been signed out.\n\n' +
          'One step remains on our side: removing the sign-in account itself requires a server step ' +
          '(the delete-account function) that is not deployed yet. Your data is gone; the empty ' +
          'sign-in account will be removed once that step is ready. Contact the site owner if you ' +
          'want it removed sooner.',
      );
    } catch (deleteError) {
      setError(deleteError.message || 'Deletion failed partway. Your data may be partially deleted — contact the site owner.');
    }
    setBusy(false);
  };

  return (
    <div className="auth-modal-overlay" role="dialog" aria-modal="true" aria-label="Account settings" data-testid="account-settings">
      <div className="auth-modal">
        <div className="auth-modal-head">
          <h2>Account settings</h2>
          <button type="button" className="auth-modal-close" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="auth-account-email">{user.email}</div>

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

        <div className="auth-section">
          <h3>Display name</h3>
          <div className="field">
            <label htmlFor="auth-display-name-setting">Display name</label>
            <div className="input-wrap">
              <input
                id="auth-display-name-setting"
                type="text"
                value={displayName}
                onChange={(event) => {
                  setDisplayName(event.target.value);
                  setNameSaved('');
                }}
                autoComplete="nickname"
              />
            </div>
          </div>
          <button type="button" className="auth-btn" disabled={busy} onClick={handleSaveName}>
            Save display name
          </button>
          {nameSaved ? <span className="auth-inline-note">{nameSaved}</span> : null}
        </div>

        <div className="auth-section">
          <h3>Two-factor authentication</h3>
          <p className="auth-note">
            Optional, recommended. With it on, signing in also asks for a 6-digit code from your authenticator app.
            It follows the same pattern as the site&rsquo;s polls manager.
          </p>
          {mfaLoading ? (
            <p className="auth-note">Checking…</p>
          ) : mfa ? (
            <div className="auth-mfa-on">
              <ShieldCheck size={15} aria-hidden="true" /> Two-factor authentication is on for this account.
              <button type="button" className="auth-btn" disabled={busy} onClick={handleDisableMfa}>
                Turn off
              </button>
            </div>
          ) : enroll ? (
            <form onSubmit={handleVerifyEnroll}>
              <p className="auth-note">
                Scan this code with your authenticator app (Google Authenticator, Authy, 1Password, or similar), or
                enter the secret by hand:
              </p>
              <div className="auth-qr" dangerouslySetInnerHTML={{ __html: enroll.qr_code }} />
              <p className="auth-secret">
                Secret: <code>{enroll.secret}</code>
              </p>
              <div className="field">
                <label htmlFor="auth-mfa-enroll-code">Authenticator code</label>
                <div className="input-wrap">
                  <input
                    id="auth-mfa-enroll-code"
                    type="text"
                    inputMode="numeric"
                    value={mfaCode}
                    onChange={(event) => setMfaCode(event.target.value)}
                    autoComplete="one-time-code"
                  />
                </div>
              </div>
              <button type="submit" className="auth-btn auth-btn-primary" disabled={busy}>
                {busy ? 'Verifying…' : 'Verify and turn on'}
              </button>
              <button
                type="button"
                className="auth-btn"
                disabled={busy}
                onClick={() => {
                  setEnroll(null);
                  setMfaCode('');
                }}
              >
                Cancel
              </button>
            </form>
          ) : (
            <button type="button" className="auth-btn" disabled={busy} onClick={handleStartEnroll}>
              Set up two-factor authentication
            </button>
          )}
        </div>

        <div className="auth-section auth-danger-zone">
          <h3>Delete your account</h3>
          <p className="auth-note">
            Deleting removes your profile and all of your mortgages, extra-payment rules, scenarios, payment records,
            and home-value assumptions. There is no recovery after deletion. Export your data first — the delete
            button stays disabled until you have.
          </p>
          <button type="button" className="auth-btn" disabled={busy} onClick={handleExport}>
            Download my data (JSON)
          </button>
          {exported ? <span className="auth-inline-note">Export downloaded.</span> : null}
          <label className="auth-confirm-delete">
            <input
              type="checkbox"
              checked={confirmDelete}
              disabled={!exported}
              onChange={(event) => setConfirmDelete(event.target.checked)}
            />
            I understand this cannot be undone.
          </label>
          <button
            type="button"
            className="auth-btn auth-btn-danger"
            disabled={busy || !exported || !confirmDelete}
            onClick={handleDelete}
          >
            {busy ? 'Deleting…' : 'Delete my account and all my data'}
          </button>
          <p className="auth-note">
            This deletes your saved data and signs you out. Fully removing the sign-in account itself needs a server
            step (the delete-account function) that is deployed once the project exists; until then the empty
            sign-in account is removed from the dashboard.
          </p>
        </div>
      </div>
    </div>
  );
}
