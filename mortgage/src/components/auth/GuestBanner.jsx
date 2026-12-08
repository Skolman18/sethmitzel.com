import { ShieldCheck } from 'lucide-react';
import { useAuth } from './AuthContext.jsx';

// Guest banner — shown ONLY when auth is enabled AND the visitor is not
// signed in. Guests can use the whole calculator; the banner says plainly
// where their numbers live (this browser only) and that signing in is
// what unlocks saving. No banner when signed in, none at all while
// AUTH_ENABLED is false.
export function GuestBanner({ onSignIn }) {
  const { enabled, user } = useAuth();
  if (!enabled || user) return null;
  return (
    <div className="guest-banner" data-testid="guest-banner" role="note">
      <ShieldCheck size={15} aria-hidden="true" />
      <span>
        You&rsquo;re using the calculator as a guest — your numbers are saved only in this browser. Sign in to save
        mortgages, scenarios, and payment history.
      </span>
      <button type="button" className="auth-btn auth-btn-small" onClick={onSignIn}>
        Sign in
      </button>
    </div>
  );
}
