# Phase 2 — Auth UI (Worker B): Build Notes

**Date:** December 8, 2026
**Decision that shapes this phase:** guest mode is KEPT. The owner first picked
account-gated, then corrected it the same day. There is **no sign-in gate** on
the calculator — anyone can use the full calculator without an account, and
sign-in exists only to save mortgages, scenarios, and payment history (save
flows land in later phases). In Phase 2 the auth UI is the foundation: the
account exists, the profile row is created by the `handle_new_user()`
trigger, and Phase 3 builds on it.

## What was built

| Area | Files |
|---|---|
| Config switch + client | `src/lib/authConfig.js` (`AUTH_ENABLED`, `GUEST_STORAGE_KEY`, `MIN_PASSWORD_LENGTH`), `src/lib/supabaseClient.js` (null when disabled) |
| Guest persistence | `src/lib/guestStorage.js` — versioned `mortgage-platform/v1` localStorage key, validated on load, best-effort on save |
| Guest → account import | `src/lib/importGuestState.js` — maps calculator inputs to a `mortgages` row + annual-extra rule, per `mortgage/sql/phase2-schema-draft.sql` (integer cents) |
| Export (delete flow) | `src/lib/exportUserData.js` — all six tables, RLS-scoped, JSON download |
| Auth calls | `src/lib/authApi.js` — sign-in/up/out, reset, Google OAuth, TOTP MFA enroll/verify/unenroll, AAL check, display name, client-side row deletion |
| Session | `src/components/auth/AuthContext.jsx` — `onAuthStateChange`, Supabase default persistence; pass-through when disabled |
| UI | `src/components/auth/GuestBanner.jsx`, `AccountMenu.jsx` (header sign-in button / account menu), `AuthModal.jsx` (sign-in, sign-up, reset, new password, MFA code), `AccountSettings.jsx` (display name, optional TOTP MFA, delete with export-first), `ImportOffer.jsx` (one-click import, asked once per device) |
| Server-side delete | `mortgage/supabase/functions/delete-account/index.ts` — ready to deploy, NOT deployed (blocked on project creation) |
| Styles | `src/index.css` — auth section appended, same design system |

## The config switch (read this before launch)

`AUTH_ENABLED` is true ONLY when both `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` are set at build time. While they are absent —
the current state, no project exists yet — **every** Phase 2 addition is
off: no sign-in button, no guest banner, no local persistence, no import
offer. The app behaves exactly as Phase 1. The gate enforces itself the
moment the project exists and the vars are set; launch is a rebuild with
env vars, not a code change. See `mortgage/docs/phase2-runbook.md`
step (g).

## Behavior once enabled

- **Guest:** full calculator, inputs saved to `mortgage-platform/v1` on
  this device only, banner explains that + sign-in for saving. Nothing
  leaves the browser.
- **Sign-up / sign-in:** email/password (8+ chars in the UI), Google
  OAuth button (`signInWithOAuth({ provider: 'google' })` — needs the
  dashboard + Google Cloud Console step in runbook step (d)), password
  reset via email, recovery links open the set-a-new-password screen.
  With confirm-email ON (runbook step (d)), a fresh sign-up ends with
  "check your email" until confirmed.
- **MFA:** optional TOTP, offered never required. Enroll = scan QR / type
  secret + verify one code; verified factor gates sign-in (AAL1 → AAL2)
  and can be disabled from settings. Follows the polls pattern.
- **Import offer:** after sign-in, if browser-saved guest work exists and
  the offer was never answered on this device, one explicit offer:
  "Save to my account" creates ONE new mortgage (+ annual-extra rule)
  and clears the local copy only on success; "Not now" leaves it alone.
  Nothing merges silently.
- **Deletion:** export-first (JSON download), then confirm checkbox, then
  delete. Client-side delete removes all data rows and signs out.
  **Limitation:** the auth.users row itself can only be removed with the
  service_role key via the `delete-account` Edge Function, which is
  written but NOT deployed — blocked on project creation. Until then the
  empty sign-in account remains and must be removed from the dashboard.
  The settings panel says this plainly; it never claims deletion is
  complete when it is not.

## Copy

"Your numbers stay on this device" is unchanged and still true for
everyone in Phase 2: guests save only to this browser, and signed-in
users save nothing to their account yet (account saving lands in
Phase 3). Revisit the line when Phase 3 ships — see the comment in
`App.jsx`.

## Dashboard steps this code assumes (runbook step (d))

Email provider enabled with confirm-email ON + secure email change ON;
Google OAuth client with redirect `https://<ref>.supabase.co/auth/v1/callback`;
password minimum 8 + **leaked-password protection ON** (required, not
just the UI check); TOTP MFA enabled; Site URL `https://sethmitzel.com`
with `https://sethmitzel.com/mortgage.html` in redirect URLs; custom
SMTP (the free auth-email cap is too low for a real product).

## Tests

`npm test`: **197 passing** (156 baseline + 41 new). New coverage:
`authConfig` (switch incl. one-var-set), `guestStorage` (round-trip,
corrupt input, clamping, storage failure), `importGuestState` (row
mapping incl. PMI <20% case, rule skip, error paths), `exportUserData`
(scoping, empty case, failure), component tests (banner copy, menu,
password policy, sign-in success/friendly error, import offer once),
`app-auth-off` (config-off = exactly Phase 1, nothing in localStorage),
`app-auth-on` (config-on guest: banner, save, restore).

## Build

`npm install --legacy-peer-deps` (same quirk as Phase 1), plus
`@supabase/supabase-js@2.120.0` (matches the polls vendor bundle),
`jsdom` + `@testing-library/react@16` + `@testing-library/dom` (dev,
for component tests). `npm run build` → `dist/assets/index-DhFQNBGw.js`
(505,491 bytes; 145.25 kB gzip) + `index-B0Cjgqba.css` (37,060 bytes).
Bundle grew from Phase 1's 252 kB because supabase-js ships in it.
Follow-up worth considering (not done here): lazy-load the auth
components so guests don't pay the supabase-js cost on first paint.

## Live verification (Dec 8, 2026)

Built with NO env vars, so the live build is the config-off state.
After push + Pages deploy lag, https://sethmitzel.com/mortgage.html
must render exactly as Phase 1: $2,752/mo total, $2,177 P&I, $340,000
loan, Dec 2056 payoff, no sign-in button, no banner.

## Still blocked on project creation

Everything in runbook steps (a)–(h): no `sethmitzel-mortgage` project,
no Pro/billing, no applied migrations (only the draft schema exists),
no RLS policies, no auth configuration, no deployed Edge Function, no
real end-to-end sign-up/sign-in test. The code is ready for the
project; none of it has run against one.
