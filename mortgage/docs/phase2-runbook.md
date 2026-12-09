# Phase 2 Runbook — Backend & Auth Foundation (Supabase)

**Product:** Mortgage Planning Platform, sethmitzel.com/mortgage.html
**Repo:** `Skolman18/sethmitzel.com`, `main` branch (direct-to-main pushes authorized)
**Date written:** December 8, 2026
**Status:** READY TO RUN once the owner confirms. Nothing in this runbook creates a Supabase project, enables billing, or touches an existing project until the owner says go.

**Decision that shapes this runbook:** guest mode is KEPT. Anyone can use the full calculator without an account; sign-in is required only to save mortgages, scenarios, and payment history. There is no sign-in gate on the calculator itself. (The owner first picked account-gated, then corrected it the same day.)

**Source documents:** the plan at `~/workspace/your_files/mortgage-platform-audit-plan.md` (§3.0, §3 Phase 2, §4, Persistence design) and the draft schema at `mortgage/sql/phase2-schema-draft.sql`.

**Blocker, read first:** as of December 8, 2026, the only SQL in the repo is the **draft** `mortgage/sql/phase2-schema-draft.sql` — marked DO NOT APPLY, with its RLS policies commented out. Step (e) below needs the finished migration files from the schema worker (in `mortgage/supabase/migrations/20261208*.sql`). If those files do not exist yet, stop at step (d) and wait. Do not apply the draft.

---

## (a) Create the Supabase project

1. Sign in at https://supabase.com/dashboard. **Expect a Google 2-Step approval prompt on your phone** — the dashboard sign-in needed it for the EasyToGive fix on December 8, 2026, and it will need it again here.
2. New project → name: `sethmitzel-mortgage`.
3. **Dedicated project. Never co-mingle** mortgage data with the polls project (`sethmitzel-polls`) or any other project.
4. Region: **US East (N. Virginia)**. It is the closest Supabase region to the product's users, and the region **cannot be changed after creation** — pick it once, pick it right.
5. Database password: **you supply it.** Make it long and random (password manager generated). Store it in your password manager. It is needed again for the backup test in step (h). **Never put it in the repo, in a chat message, or in any file that gets committed.**
6. Wait for provisioning to finish, then confirm the project opens and the SQL Editor loads. Note the project ref (the short string in the project URL) — you will need it for the Google OAuth callback in step (d) and the app keys in step (g).

## (b) Upgrade to Pro — $25/month

1. In the new project: **Settings → Billing → Upgrade to Pro** (or the "Upgrade" prompt on the project overview). Confirm the plan shows **Pro, $25/mo**.
2. **Confirm spend caps stay ON.** Settings → Billing → usage/spend-cap section: the cap must remain enabled. Pro has spend caps on by default — check that nobody has turned them off. The cap is what keeps a usage spike from becoming a surprise bill.
3. What the $25 buys, and why it is required from day one:
   - **No 1-week inactivity pause.** Free projects pause after 1 week idle and serve nothing until resumed. A public product cannot pause.
   - **Daily backups, kept 7 days.** Free has no automatic backups.
   - **100,000 monthly active users**, 8 GB database disk, 100 GB storage, 250 GB egress — far above this product's likely use for a long time.
   - The owner already runs two active projects (polls, EasyToGive) — the Free plan's limit. A third project means Pro from the start.
4. Record the billing date and the card on file. The bill is the owner's, $25/mo, for as long as the product runs.

## (c) Custom SMTP for auth emails

The Free auth-email cap (about 2/hour) is too low for a real product — password resets and confirmation emails would silently fail. Set up a real sender before anyone signs up.

1. Dashboard → **Authentication → Configuration → SMTP Settings** → enable **Custom SMTP**.
2. You need these from your email provider (whichever provider you already use for the site — e.g. your domain mail or a transactional sender):
   - SMTP host (e.g. `smtp.example.com`)
   - Port (587 with TLS is the usual one)
   - Username and password (or API key, depending on provider)
   - Sender email address and sender name (what users see as the "from")
3. Enter them, save, and send the test email Supabase offers. Confirm it arrives.
4. If you do not have an SMTP sender yet, that is a separate small setup — pick one, verify the sender address/domain first, then come back to this step. Do not launch sign-up on the Free email cap.

## (d) Auth configuration

1. Dashboard → **Authentication → Configuration → Providers**:
   - **Email:** enabled. Confirm-email **on** (users must verify their address before signing in). Secure email change **on**.
   - **Google:** enabled. This needs a Google Cloud Console step:
     1. https://console.cloud.google.com → create (or open) a project → APIs & Services → Credentials → Create OAuth client ID (Web application).
     2. Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback` (use the project ref from step (a)).
     3. Copy the client ID and client secret into Supabase (Auth → Providers → Google) and save.
     4. Test it once with your own Google account before launch.
   - Leave other providers off.
2. Dashboard → **Authentication → Policies** (password settings):
   - Minimum password length: **8 characters or more** (match or exceed the polls project's 16+ standard where practical — do not go below 8).
   - Turn **on leaked-password protection** (checks new passwords against known breaches). This is a toggle in the same screen.
3. **TOTP MFA:** Dashboard → **Authentication → Configuration → MFA** (or Auth → MFA, depending on dashboard layout) → enable **TOTP** (authenticator app).
   - Policy, per the owner's decision: **offer MFA, do not require it** for all users at launch. It follows the polls project's proven pattern (password + authenticator-app code, AAL2 for sensitive actions such as account deletion). Revisit requiring it only if the product ever stores statements or handles money movement.
4. **Site URL / redirect URLs:** Authentication → Configuration → URL Configuration → Site URL = `https://sethmitzel.com`. Add redirect URLs for `https://sethmitzel.com/mortgage.html` (and `https://sethmitzel.com/privacy.html` if auth emails ever link there). Wrong redirect URLs are the most common reason confirmation emails land users on an error page — check them before launch.

## (e) Apply the migrations

**Do not start this step until the migration files exist** (see the blocker at the top). The draft file `mortgage/sql/phase2-schema-draft.sql` is **not** a migration — do not apply it.

1. Confirm the files are in the repo at `mortgage/supabase/migrations/`, in numeric order (`20261208120000_tables.sql`, `20261208121000_functions_triggers.sql`, `20261208122000_rls.sql`, `20261208123000_security_events.sql`). Read each file once before applying — know what it creates.
2. Apply them **in order**, one of two ways (pick one, use it for all files):
   - **SQL Editor (simplest):** Dashboard → SQL Editor → New query → paste file contents → Run. Repeat per file, in order. Confirm each run reports success before moving on.
   - **Supabase CLI:** `supabase link --project-ref <ref>` then `supabase db push` from the repo. Only if the CLI is already set up; the SQL Editor is fine for a first launch.
3. After all files are applied, verify in the SQL Editor:
   ```sql
   select table_name from information_schema.tables
   where table_schema = 'public'
   order by table_name;
   ```
   Expect: `profiles`, `mortgages`, `extra_payment_rules`, `scenarios`, `payment_records`, `home_value_assumptions`, `security_events`.
4. Verify the `handle_new_user()` trigger exists and fires: create a test account (step (f) does this anyway) and check a `profiles` row appears for it.
5. **Never hand-edit the schema in the dashboard without committing the matching file.** The repo files are the source of truth; the dashboard is where they get applied.

## (f) Run the RLS positive + negative tests

Do not skip this. A policy wrong in the permissive direction is a data leak, and this owner has already been flagged three times for exactly that failure on EasyToGive (`public.rate_limits`, Oct 6 / Nov 3 / Dec 8, 2026).

1. Run the full checklist in `mortgage/docs/rls-checklist.md` — every box, in order.
2. Minimum proof before launch:
   - **Positive:** test account A signs in, creates a mortgage, reads it back.
   - **Negative, second account:** test account B signs in and gets **zero rows** when querying A's mortgages (and every child table).
   - **Negative, anon:** with no session, a REST call to any table returns **zero rows / permission denied**.
3. If any negative test returns another user's data, **stop. Do not deploy.** Fix the policy, re-run the whole checklist, and only then continue.
4. Record the test date, the two test accounts used, and the result in the checklist file or a short note in `mortgage/docs/`.

## (g) Wire the app keys, rebuild, redeploy, turn on sign-in

1. Dashboard → **Settings → API**: copy the **Project URL** and the **anon public key**. (Never use the service-role key in the app — it bypasses RLS.)
2. Set them as build-time environment variables in `mortgage/` (Vite bakes them into the bundle at build time; they are not read at runtime):
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_ANON_KEY` = the anon public key
3. Rebuild from `mortgage/`: `npm run build`. Confirm the build succeeds and the tests pass (`npm test`).
4. The build outputs a new hashed bundle in `assets/` and updates the `mortgage.html` script tag. Commit the rebuilt bundle + shell + any app changes to `main` and push. GitHub Pages deploys in ~1–2.5 minutes.
5. **Verify the live render** at https://sethmitzel.com/mortgage.html — do not trust the commit alone. Confirm:
   - The calculator still works exactly as before for a guest (no account, no sign-in prompt blocking use).
   - The **sign-in button is visible** and the **guest banner** explains guest data lives only in this browser.
   - Sign-up, sign-in, sign-out, and password reset all work end to end with a real email.
   - A guest can use the calculator, then sign up and be offered the one-click import of their local state — and nothing merges silently.
6. **What this step does NOT do:** it does not gate the calculator behind sign-in. Sign-in is optional and required only to save mortgages, scenarios, and payment history. Guest mode stays.

## (h) Backup / restore verification

Do this before launch, not after the first real user signs up.

1. Dashboard → **Database → Backups**: confirm Pro daily backups are listed and a backup exists. If the list is empty, wait a day and check again — do not launch without a confirmed backup.
2. **Test restore to a scratch project:**
   1. Create a throwaway Supabase project (any name, e.g. `mortgage-restore-test`; Free tier is fine for this — it will be deleted).
   2. From your own machine, dump the live project: `pg_dump` with the database password from step (a) (connection string from Dashboard → Settings → Database).
   3. Restore the dump into the scratch project (`psql` or `pg_restore`, matching the dump format).
   4. Verify in the scratch project: all six tables exist, row counts match the live project, and RLS is enabled on every table.
   5. **Delete the scratch project.** It holds a copy of real user data — do not leave it lying around.
3. Document the restore steps you actually used (commands + result) in a short note under `mortgage/docs/` — the next restore should not depend on memory.
4. Ongoing: spot-check Database → Backups monthly. A backup nobody has ever restored from is a hope, not a plan.

## Phase 4 check (once the project exists)

Phase 4 adds a migration (`20261208130000_extra_payment_kinds.sql`) and a
full planner rule set to the signed-in save/load path. Apply it with the
other migrations in step (e), then verify, with the two test accounts
from step (f):

1. Sign in as A, set a biweekly plan and a per-year plan (two rows) on
   the Extra Payments tab, wait for autosave, sign out, sign back in:
   both plans load back exactly.
2. Sign in as B: B sees no trace of A's rules (the owner policy on
   `extra_payment_rules` already covers the new kinds — no new policy —
   but verify it anyway).
3. Sign in as A, switch the plan to monthly $200: the old biweekly and
   per-year rows are gone (replaced wholesale) and exactly one monthly
   row remains.
4. In the SQL Editor, confirm the new check constraints reject bad rows:
   a biweekly row with `amount_cents > 0`, a per-year row without
   `loan_year`, and a `kind = 'weekly'` row must all fail.
5. The RLS negative-test seed (`mortgage/supabase/tests/rls-negative-tests.sql`)
   still inserts only monthly/annual rows (its per-user counts depend on
   that). Do not add biweekly/per-year rows to the seed without updating
   the expected counts in the same file.

## Phase 5 check (once the project exists)

Phase 5 adds NO migration: the Equity Tracker's assumption set lives in
the existing `home_value_assumptions.appreciation_rules` jsonb column
(`{ default_percent, per_year: { "1": 2.0, "2": 4.0 } }`, per the Phase 2
migration `20261208120000_tables.sql`). The app now WRITES that column
on autosave (previously it wrote `{}`) and READS it back on load, and
the guest → account import now inserts the row too (previously the
import saved no home-value row at all). Verify, with the two test
accounts from step (f):

1. Sign in as A, set the appreciation to 2% with a Year 1 override of
   0% on the Equity tab, wait for autosave, sign out, sign back in:
   the 2% rate and the Year 1 override load back exactly, and the
   Year 1 milestone shows $425,000.
2. Sign in as B: B sees no trace of A's assumption row (the owner
   policy on `home_value_assumptions` already covers it — no new
   policy — but verify it anyway).
3. Sign in as A, change the rate to 4% and remove the override: the
   row updates in place (one row per mortgage — the unique
   constraint on `mortgage_id` must hold; a second row must fail).
4. In the SQL Editor, confirm the column rejects bad rows: a
   `current_value_cents <= 0` insert must fail, and a second row for
   the same `mortgage_id` must fail on the unique constraint.
5. The RLS negative-test seed
   (`mortgage/supabase/tests/rls-negative-tests.sql`) does not insert
   `home_value_assumptions` rows; if rows are added to the seed later,
   update the expected per-user counts in the same file.

## Phase 6 check (once the project exists)

Phase 6 adds NO migration: scenarios live in the existing `scenarios`
table (`20261208120000_tables.sql`), with the full snapshot — price,
down, rate, term, tax, insurance, PMI, extra-payment rules, and the
appreciation assumption — in the free-form `overrides` jsonb column
(`{ purchase_price_cents, down_payment_cents, annual_rate, term_years,
annual_tax_cents, annual_insurance_cents, monthly_pmi_cents,
extra_payment_rules: [ { kind, amount_cents, ... } ],
appreciation_rules: { default_percent, per_year: { "1": 2.0 } } }`).
The app now WRITES that table on autosave (delete + insert the full
set, like the extra rules) and READS it back on load, and the guest →
account import now inserts the rows too (previously the import saved
no scenario rows at all). Verify, with the two test accounts from
step (f):

1. Sign in as A, save the current loan as a scenario and apply the
   "15 vs 30" preset, wait for autosave, sign out, sign back in: the
   scenarios load back exactly (names, 15-year term, the captured
   extra plan and appreciation), and the 15-year row shows $197,332
   total interest and Dec 2041 payoff.
2. Sign in as B: B sees no trace of A's scenarios (the owner policy
   on `scenarios` already covers it — no new policy — but verify it
   anyway).
3. Sign in as A, rename a scenario to a name A already uses: the UI
   refuses with a clear message and the row is unchanged (the unique
   constraint on `(mortgage_id, name)` must also hold — a duplicate
   insert in the SQL Editor must fail).
4. In the SQL Editor, confirm the table rejects bad rows: a row with
   a `mortgage_id` that does not exist must fail on the foreign key,
   and deleting A's mortgage must delete its scenarios (ON DELETE
   CASCADE).
5. The RLS negative-test seed
   (`mortgage/supabase/tests/rls-negative-tests.sql`) does not insert
   `scenarios` rows; if rows are added to the seed later, update the
   expected per-user counts in the same file.

## Phase 7 check (once the project exists)

Phase 7 adds NO migration and NO new table: refinance / affordability /
tool inputs are throwaway calculator state, not mortgage records. They
persist in the versioned guest key (`mortgage-platform/v1`) for guests,
and signed-in users keep them locally too — the account save/load path
(`mortgageApi.js`, `importGuestState.js`) deliberately ignores the
`refinance` / `affordability` / `tools` keys, and App preserves them
across the account load instead of letting the row replace them. Verify,
with the two test accounts from step (f):

1. Sign in as A, set a refinance new rate of 4.5% and an affordability
   budget of $2,000, wait, sign out, sign back in: the tool inputs are
   still 4.5% / $2,000 (they were never written to the account, and the
   account load did not reset them).
2. Sign in as A with a pre-sign-in guest entry present: use a tool, then
   confirm the guest key still holds A's guest mortgage numbers (the
   signed-in tool write updates only the tool keys — it never overwrites
   the entry or creates one).
3. Sign in as B on a fresh device (no guest entry): use a tool, sign out,
   sign back in — no import offer appears for the tool use alone (the
   tool write never creates a guest entry).
4. Guest flow: as a guest, set the refinance new rate, reload the page:
   the value loads back from the versioned key (sanitized — a hand-edited
   entry with a negative balance falls back to the defaults, never to a
   crash).
5. The RLS negative-test seed
   (`mortgage/supabase/tests/rls-negative-tests.sql`) is untouched by
   Phase 7 — no table was added, so no seed counts change.

## Phase 8 check (once the project exists)

Phase 8 adds NO migration: actual payment records live in the
existing `payment_records` table (`20261208120000_tables.sql`),
with the full split — principal / interest / escrow / extra /
late fees — plus `verified_balance_cents` and
`scheduled_payment_number`. The app now WRITES that table on
autosave (delete + insert the full record list, like the extra
rules and scenarios) and READS it back on load, and the guest →
account import now inserts the rows too (previously the import
saved no payment rows at all). Verify, with the two test accounts
from step (f):

1. Sign in as A, mark a scheduled payment paid and record an
   unscheduled $5,000 extra on the Payments & Reports tab, wait for
   autosave, sign out, sign back in: the record and the extra load
   back exactly, and the actual balance is $5,000 below the projected
   balance for that payment (plus the scheduled principal).
2. Sign in as B: B sees no trace of A's records (the owner policy
   on `payment_records` already covers it — no new policy — but
   verify it anyway).
3. Sign in as A, delete the record: the row is gone (replaced
   wholesale) and the payment returns to Missed.
4. In the SQL Editor, confirm the table rejects bad rows: a
   `principal_cents < 0` insert must fail, a
   `scheduled_payment_number = 0` insert must fail, and a row with a
   `mortgage_id` that does not exist must fail on the foreign key.
5. The RLS negative-test seed
   (`mortgage/supabase/tests/rls-negative-tests.sql`) already
   inserts one `payment_records` row per test user (A reads 1, B
   reads 0, anon reads 0); if rows are added to the seed later,
   update the expected per-user counts in the same file.
6. Verified balance: sign in as A, record a payment with a verified
   balance from a statement, sign out, sign back in: the verified
   balance loads back and the comparison against the computed balance
   shows the same difference.

---

## Who does what

### Already prepared (no owner action needed)
- Phase 1: real source, framework-free engine, 156 passing tests, live calculator.
- Draft schema (`mortgage/sql/phase2-schema-draft.sql`) — design only, not applied.
- This runbook, the privacy policy (`mortgage/docs/privacy-policy.md` + `privacy.html`), and the RLS checklist (`mortgage/docs/rls-checklist.md`).

### The owner personally must do
- [ ] Create the `sethmitzel-mortgage` project (step a) — needs your Supabase account + phone 2-Step approval.
- [ ] Supply and store the database password (step a).
- [ ] Upgrade to Pro, $25/mo, and confirm spend caps stay ON (step b).
- [ ] Supply SMTP credentials from your email provider (step c).
- [ ] Create the Google OAuth client and paste in the ID/secret (step d).
- [ ] Confirm the migration files exist, then apply them (step e) — or confirm who does.
- [ ] Create the two test accounts and run the RLS negative tests (step f).
- [ ] Approve the final live check: guest calculator works, sign-in button + guest banner present, sign-up/reset work (step g).
- [ ] Run the backup restore test to a scratch project and delete the scratch project (step h).

### Still blocked on project creation
- Everything from step (a) onward. No Supabase project exists for this product yet, no billing is enabled, no migrations are applied, and no auth is configured. The docs above are the complete preparation; the project itself is the first real step.
