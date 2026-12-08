// Phase 2 — auth foundation config (guest mode KEPT).
//
// AUTH_ENABLED is true ONLY when both build-time env vars are present
// (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY). Vite bakes them into
// the bundle at build time; they are not read at runtime.
//
// INTERIM BEHAVIOR (pre-launch, the current state): there is NO Supabase
// project for this product yet — the owner still has to confirm Pro/billing
// and create it (see mortgage/docs/phase2-runbook.md). Until the env vars
// are set at build time, AUTH_ENABLED is false and EVERYTHING Phase 2 adds
// (sign-in button, guest banner, guest local persistence, import offer,
// account settings) is switched off. The app then behaves EXACTLY as
// Phase 1: the full calculator, no sign-in, nothing saved anywhere.
// The gate enforces itself the moment the project exists and the vars are
// set — no code change is needed at launch, just a rebuild with env vars.
//
// Guest mode is kept by owner decision (Dec 8, 2026 — the owner first
// picked account-gated, then corrected it the same day): the calculator is
// NEVER gated behind sign-in. Sign-in exists only to save mortgages,
// scenarios, and payment history — those save flows land in later phases.
// In Phase 2 the auth UI is the foundation: the account exists, the profile
// row is created by the handle_new_user() trigger, and Phase 3 builds on it.

export const AUTH_ENABLED = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
);

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

// Guest local persistence — the versioned key from the plan's Persistence
// design and the privacy policy (mortgage/docs/privacy-policy.md). Guest
// calculator inputs live ONLY in this browser key; nothing is sent to any
// server. Clearing browser data erases it. Used ONLY when AUTH_ENABLED
// is true (see the interim-behavior comment above).
export const GUEST_STORAGE_KEY = 'mortgage-platform/v1';

// Records whether the signed-in user has already answered the one-click
// import offer ('imported' | 'dismissed'), so it is asked once per device.
export const GUEST_IMPORT_CHOICE_KEY = 'mortgage-platform/v1-import-choice';

// Password policy (UI minimum). The matching dashboard steps — minimum
// length 8+ and leaked-password protection — are project-setup items in
// mortgage/docs/phase2-runbook.md step (d); the UI check below is not a
// substitute for them.
export const MIN_PASSWORD_LENGTH = 8;
