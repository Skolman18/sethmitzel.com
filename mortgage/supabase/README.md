# Mortgage Platform — Supabase backend

**Status:** migrations ready, **no project exists yet.** Nothing here has been
applied anywhere. The owner still has to confirm the Pro/billing decision
and create the project — see `../docs/phase2-runbook.md` step (a), which is
the procedure that uses these files. Do not create a project, enable
billing, or touch the polls / EasyToGive / FinFeed projects from this
directory.

**Guest mode note (owner decision, Dec 8, 2026):** guest mode is KEPT — the
calculator works without an account, and guest data lives only in that
browser (localStorage). Guests never touch this database: every table here
is reachable only by a signed-in user, through RLS. There is no guest or
anonymous row anywhere in this schema.

## What lives here

| Path | Contents |
|---|---|
| `migrations/` | Versioned SQL migrations, applied in filename order. The only schema source of truth. |
| `tests/rls-negative-tests.sql` | SQL RLS test: user A vs user B vs anon, on every table. Run before every deploy that touches policies. |
| `tests/rls-api-tests.mjs` | Same checks over the real REST API with two real accounts. Run once the project exists, before launch. |
| `tests/local-auth-stub.sql` | Minimal `auth` schema stub — **local testing only**. Lets the migrations + SQL test run on a plain local Postgres with no Supabase project. Never apply to a real project. |

## Migrations (apply in order)

| File | Contents |
|---|---|
| `20261208120000_tables.sql` | `profiles`, `mortgages`, `extra_payment_rules`, `scenarios`, `payment_records`, `home_value_assumptions` + indexes + checks. No RLS yet. |
| `20261208121000_functions_triggers.sql` | `handle_new_user()` (profiles row on sign-up) + `set_updated_at()` + triggers on all six tables. |
| `20261208122000_rls.sql` | RLS enabled on all six tables + all policies. `anon` gets nothing. |
| `20261208123000_security_events.sql` | `security_events` audit log + `log_auth_attempt()` (polls precedent, adapted: per-user reads). |

## How to apply (once the project exists)

Pick one method and use it for all four files, in order:

**SQL Editor (simplest):** Supabase Dashboard → SQL Editor → New query →
paste one file's contents → Run. Confirm success before the next file.

**Supabase CLI:**
```bash
supabase link --project-ref <project-ref>
supabase db push        # from the repo root; applies migrations/ in order
```

Verify after applying:
```sql
select table_name from information_schema.tables
where table_schema = 'public' order by table_name;
-- expect: profiles, mortgages, extra_payment_rules, scenarios,
--   payment_records, home_value_assumptions, security_events
select schemaname, tablename, rowsecurity from pg_tables
where schemaname = 'public' order by tablename;
-- expect: rowsecurity = true on EVERY row
```

**Never hand-edit the schema in the dashboard without committing the
matching migration file.** The files here are the source of truth; the
dashboard is where they get applied. A new change means a new migration
file — never edit an applied migration in place.

## Schema changes vs the Phase 1 draft

The draft (`../sql/phase2-schema-draft.sql`) is kept as-is for history and
must NOT be applied. The migrations supersede it. Changes made while
finalizing, and why:

1. **Extra-payment rule kinds aligned to the engine.** The draft allowed
   `'monthly' | 'annual' | 'biweekly' | 'lump-sum' | 'per-year'`. The
   Phase 1 engine (`mortgage/src/engine/mortgage-engine.js`,
   `normalizeExtraRule`) accepts only `'monthly' | 'annual' | 'lump'` and
   throws on anything else — so a `biweekly` or `per-year` row would be
   silently unusable and a `lump-sum` row would be rejected outright.
   The migrations use the engine's kinds. `biweekly` / `per-year` are
   Phase 4 features: add them in a later migration at the same time the
   engine learns them.
2. **Date/year rule columns removed.** The draft had `start_date`,
   `end_date`, and `year` on `extra_payment_rules`; the engine has no
   date concept for rules — it works in 1-based payment-month numbers
   (`start_month` / `end_month`, `month` 1–12 for annual rules). The
   migrations keep the month-number columns only. Mapping DB → engine
   rule is documented in the table comment in `20261208120000_tables.sql`:
   `start_month` is the payment month a `lump` rule fires in.
3. **Kind-specific CHECK constraints added** (`annual` requires
   `month_of_year`; `monthly`/`lump` forbid it; `lump` requires
   `start_month`), so a malformed rule is rejected at write time instead
   of failing inside the engine.
4. **`updated_at` maintenance triggers added.** The draft declared
   `updated_at` columns but had no trigger updating them — they would
   have stayed at creation time forever. `set_updated_at()` + triggers on
   all six tables (migration 0002).
5. **`mortgages.name` added** (nullable text). The plan says one user can
   have several mortgages; the dashboard needs a label per mortgage.
6. **`home_value_assumptions`: one row per mortgage** (`unique
   (mortgage_id)`). This is the *current* assumption set, not a history.
7. **`scenarios`: `unique (mortgage_id, name)`** — two scenarios with the
   same name under one mortgage are an ambiguity, not a feature.
8. **`security_events` + `log_auth_attempt()` added** (migration 0004),
   following the polls project's precedent, adapted for many users:
   events carry `user_id` and each user reads only their own events;
   anonymous attempts (`user_id` NULL) are readable by nobody via the
   API. Plus one extra event type, `account_deleted`.
9. **RLS finalized from the draft's commented shapes** (migration 0003):
   policies are `to authenticated` only (the draft shapes used the
   default PUBLIC role, which includes `anon`); `profiles` has SELECT /
   UPDATE / DELETE for the owner and no client INSERT (trigger only).

## Derived data is never stored

Monthly schedules, yearly rollups, equity projections, payoff dates,
interest totals, and scenario comparisons are recomputed by the engine
from the inputs in these tables. Only inputs, assumptions, actual payment
records, and verified balances are stored. If a column looks like
something the engine can recompute, it does not belong here.

## RLS summary (per table)

| Table | Who can do what |
|---|---|
| `profiles` | Owner only: SELECT / UPDATE / DELETE own row (`id = auth.uid()`). No client INSERT (trigger creates the row). |
| `mortgages` | Owner only: all operations (`owner_id = auth.uid()`). |
| `extra_payment_rules` | Owner of the parent mortgage only, all operations (EXISTS on `mortgages`). |
| `scenarios` | Owner of the parent mortgage only, all operations (EXISTS on `mortgages`). |
| `payment_records` | Owner of the parent mortgage only, all operations (EXISTS on `mortgages`). |
| `home_value_assumptions` | Owner of the parent mortgage only, all operations (EXISTS on `mortgages`). |
| `security_events` | Owner only: SELECT own rows (`user_id = auth.uid()`). No INSERT / UPDATE / DELETE policy — only `log_auth_attempt()` writes. |
| `anon` | Nothing, on every table. No policy names `anon`. |

## Before every deploy that touches policies

Run `../docs/rls-checklist.md` end to end — including the negative tests
in `tests/`. A failed box means no deploy.
