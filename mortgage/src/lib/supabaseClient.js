import { createClient } from '@supabase/supabase-js';
import { AUTH_ENABLED, SUPABASE_URL, SUPABASE_ANON_KEY } from './authConfig.js';

// Single Supabase client for the mortgage platform.
//
// When AUTH_ENABLED is false (no project configured yet — the current
// state), this is null and no Supabase code runs anywhere in the app.
// All auth UI checks AUTH_ENABLED before touching this module's export,
// so the null client is never dereferenced.
//
// The anon key is safe to ship in the browser bundle: row-level security
// (RLS) on every table is what protects user data, and the anon key alone
// grants nothing. The service_role key must NEVER be in the browser —
// it is used only by the delete-account Edge Function
// (mortgage/supabase/functions/delete-account/).
//
// Session handling: Supabase's defaults — the session persists in
// localStorage, refreshes automatically, and detectSessionInUrl lets
// email-confirmation and password-recovery links land back on
// mortgage.html. Nothing custom is layered on top.
export const supabase = AUTH_ENABLED
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
