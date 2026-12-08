// Thin wrappers over supabase.auth — one place for every auth call the
// UI makes, so components stay presentational and the calls are mockable
// in tests. Every function takes the client as its first argument and
// returns the raw Supabase result ({ data, error }) unless noted.
//
// Password policy: the UI enforces MIN_PASSWORD_LENGTH (8) before the
// call, and the dashboard must also enforce it with leaked-password
// protection (runbook step (d)). The UI check is user feedback, not the
// security boundary.
//
// MFA follows the polls project's proven pattern (password +
// authenticator-app TOTP code) but the policy here is offer, don't
// require: enrollment is optional, and AAL2 is asked for only when the
// user enrolled a factor (sign-in) or for the sensitive account-deletion
// step. See mortgage/docs/phase2-runbook.md step (d).

import { MIN_PASSWORD_LENGTH } from './authConfig.js';

function passwordError(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  return null;
}

function friendlyAuthError(error) {
  if (!error) return null;
  // Supabase's raw messages leak implementation detail ("Invalid login
  // credentials" is fine; anything else gets a plain rewrite).
  if (/invalid login credentials/i.test(error.message)) {
    return new Error('That email and password did not match. Check both and try again.');
  }
  if (/user already registered|already exists/i.test(error.message)) {
    return new Error('An account with that email already exists. Try signing in instead.');
  }
  if (/email.*confirm/i.test(error.message)) {
    return new Error('Please confirm your email first — check your inbox for the confirmation link.');
  }
  return error;
}

export async function signInWithPassword(client, email, password) {
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  return { data, error: friendlyAuthError(error) };
}

export async function signUp(client, email, password, displayName) {
  const policyError = passwordError(password);
  if (policyError) return { data: null, error: policyError };
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName?.trim() ? displayName.trim() : null },
      // Lands back on the calculator after email confirmation.
      emailRedirectTo: `${window.location.origin}/mortgage.html`,
    },
  });
  return { data, error: friendlyAuthError(error) };
}

export async function signInWithGoogle(client) {
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/mortgage.html` },
  });
  return { data, error };
}

export async function sendPasswordReset(client, email) {
  const { data, error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/mortgage.html`,
  });
  return { data, error };
}

export async function updatePassword(client, newPassword) {
  const policyError = passwordError(newPassword);
  if (policyError) return { data: null, error: policyError };
  const { data, error } = await client.auth.updateUser({ password: newPassword });
  return { data, error: friendlyAuthError(error) };
}

export async function signOut(client) {
  const { error } = await client.auth.signOut();
  return { error };
}

// --- TOTP MFA (authenticator app) ------------------------------------------
// Supabase MFA API: listFactors → enroll → challenge → verify. A factor
// is 'verified' only after the first code is accepted; until then it is
// 'unverified' and does not gate sign-in.

export async function getMfaStatus(client) {
  const { data, error } = await client.auth.mfa.listFactors();
  if (error) return { totp: null, error };
  const totp = (data?.totp ?? []).find((f) => f.status === 'verified') ?? null;
  return { totp, error: null };
}

export async function enrollTotp(client) {
  const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp' });
  return { data, error };
}

export async function verifyTotpEnrollment(client, factorId, code) {
  const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({ factorId });
  if (challengeError) return { data: null, error: challengeError };
  const { data, error } = await client.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code: code.trim(),
  });
  return { data, error };
}

export async function unenrollTotp(client, factorId) {
  const { data, error } = await client.auth.mfa.unenroll({ factorId });
  return { data, error };
}

// After password sign-in, Supabase reports the assurance levels. When a
// user enrolled TOTP, nextLevel is 'aal2' while currentLevel is 'aal1' —
// the sign-in is not complete until a code is verified.
export async function getAssuranceLevel(client) {
  const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  return { data, error };
}

export async function verifyMfaSignIn(client, factorId, code) {
  return verifyTotpEnrollment(client, factorId, code);
}

// --- Account deletion (client-side half) -----------------------------------
// Deletes every row the user owns, in child-first order (children cascade
// from mortgages, but explicit deletes keep the operation visible and
// auditable). The profiles row is attempted and its failure tolerated:
// the draft RLS shapes grant profiles SELECT/UPDATE only, so a client
// delete may be refused — the row is still removed by cascade when the
// auth user is deleted (see below).
//
// LIMITATION — read before calling this complete: deleting rows is NOT
// deleting the account. The auth.users row (email, password hash, MFA
// factors) can only be removed with the service_role key, which must
// never be in the browser. Full removal needs the delete-account Edge
// Function (mortgage/supabase/functions/delete-account/) deployed, which
// is blocked on project creation. Until that function is deployed and
// called, the user is signed out and their data rows are gone, but the
// auth user remains and must be removed from the dashboard (or by the
// Edge Function once it exists). The UI says exactly this; do not present
// the row deletion as a complete account deletion.
export async function deleteAllUserRows(client, userId) {
  const { data: mortgages, error: mortgagesError } = await client
    .from('mortgages')
    .select('id')
    .eq('owner_id', userId);
  if (mortgagesError) throw mortgagesError;
  const mortgageIds = (mortgages ?? []).map((m) => m.id);

  if (mortgageIds.length > 0) {
    for (const table of ['extra_payment_rules', 'scenarios', 'payment_records', 'home_value_assumptions']) {
      const { error } = await client.from(table).delete().in('mortgage_id', mortgageIds);
      if (error) throw error;
    }
  }
  const { error: deleteMortgagesError } = await client.from('mortgages').delete().eq('owner_id', userId);
  if (deleteMortgagesError) throw deleteMortgagesError;

  // Best-effort (see the limitation note above): ignore a refusal here.
  await client.from('profiles').delete().eq('id', userId);
}

// Display name lives on profiles (and in user metadata at sign-up).
export async function updateDisplayName(client, userId, displayName) {
  const name = displayName?.trim() ? displayName.trim() : null;
  const { data, error } = await client.from('profiles').update({ display_name: name }).eq('id', userId).select('id');
  if (error) return { data: null, error };
  await client.auth.updateUser({ data: { display_name: name } });
  return { data, error: null };
}
