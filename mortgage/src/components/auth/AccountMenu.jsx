import { useEffect, useRef, useState } from 'react';
import { LogIn, LogOut, Settings, User } from 'lucide-react';
import { useAuth } from './AuthContext.jsx';
import { supabase } from '../../lib/supabaseClient.js';
import { signOut } from '../../lib/authApi.js';

// Header account control. Renders nothing while AUTH_ENABLED is false.
// Signed out: a "Sign in" button. Signed in: the account email (or
// display name) with a small menu — Account settings, Sign out.
// Sign-in is never required to use the calculator; this is the doorway
// to saving, not a gate.
export function AccountMenu({ onOpenAuth, onOpenSettings }) {
  const { enabled, user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [menuOpen]);

  if (!enabled) return null;

  if (!user) {
    return (
      <button type="button" className="auth-btn" data-testid="button-sign-in" onClick={() => onOpenAuth('signin')}>
        <LogIn size={14} aria-hidden="true" /> Sign in
      </button>
    );
  }

  const label = user.user_metadata?.display_name || user.email;

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut(supabase);
    setSigningOut(false);
    setMenuOpen(false);
  };

  return (
    <div className="auth-menu-wrap" ref={menuRef}>
      <button
        type="button"
        className="auth-btn auth-user-btn"
        data-testid="button-account-menu"
        aria-haspopup="true"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <User size={14} aria-hidden="true" /> <span className="auth-user-label">{label}</span>
      </button>
      {menuOpen ? (
        <div className="auth-menu" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onOpenSettings();
            }}
          >
            <Settings size={14} aria-hidden="true" /> Account settings
          </button>
          <button type="button" role="menuitem" disabled={signingOut} onClick={handleSignOut}>
            <LogOut size={14} aria-hidden="true" /> {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
