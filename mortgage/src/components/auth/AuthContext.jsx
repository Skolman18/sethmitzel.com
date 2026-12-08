import { createContext, useContext, useEffect, useState } from 'react';
import { AUTH_ENABLED } from '../../lib/authConfig.js';
import { supabase } from '../../lib/supabaseClient.js';

// Session state for the whole app. When AUTH_ENABLED is false (no project
// configured yet — the current state), the provider is a pass-through:
// user is always null, no Supabase call is made, and the calculator
// behaves exactly as Phase 1. When enabled, the session comes from
// Supabase's onAuthStateChange with default persistence (see
// supabaseClient.js); the calculator itself is never gated on it —
// guest mode is kept, and sign-in only unlocks saving (later phases).
//
// There is deliberately NO gate component in Phase 2. The owner first
// picked account-gated, then corrected it the same day: anyone can use
// the full calculator without an account.

export const AuthContext = createContext({
  enabled: false,
  user: null,
  session: null,
  loading: false,
});

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(AUTH_ENABLED);

  useEffect(() => {
    if (!AUTH_ENABLED || !supabase) return undefined;
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data?.session ?? null);
        setLoading(false);
      }
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        enabled: AUTH_ENABLED,
        user: session?.user ?? null,
        session,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
