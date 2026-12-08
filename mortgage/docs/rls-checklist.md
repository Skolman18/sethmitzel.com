# RLS Checklist — run before every deploy that touches RLS policies

**Product:** Mortgage Planning Platform, sethmitzel.com/mortgage.html
**Why this exists:** a policy wrong in the permissive direction exposes one user's mortgage data to another user or to the public internet. The owner's EasyToGive project was flagged three times for a publicly accessible table (`public.rate_limits`, RLS never enabled — Oct 6, Nov 3, Dec 8, 2026). This checklist is the guard against a fourth time. **A failed box means no deploy.**

**Scope:** run the full checklist before every deploy that touches RLS policies, adds or changes a table, or changes auth settings. A deploy that touches none of those does not need it — but if you are unsure, run it.

**Tables in scope:** `profiles`, `mortgages`, `extra_payment_rules`, `scenarios`, `payment_records`, `home_value_assumptions`, `security_events` — plus any table added later. A new table is in scope the moment it is created.

---

## 1. RLS is enabled on every table

Run in the SQL Editor (as the postgres/database owner):

```sql
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;
```

- [ ] `rowsecurity` is `true` for **every** table listed. No exceptions, no "we'll enable it later."
- [ ] No table exists in the output that you did not expect. An unexpected table is a finding — check what it is and whether it has RLS before continuing.

## 2. No policy grants anything to `anon`

```sql
select schemaname, tablename, policyname, roles, cmd
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

- [ ] No policy lists `anon` in `roles` for any table.
- [ ] Every policy's `using` / `with check` expression is one you recognize. Read each line — do not skim.
- [ ] `profiles` has **no client INSERT policy** (inserts happen only via the `handle_new_user()` trigger). If one exists, find out why before deploying.

## 3. Ownership rule is correct on every policy

- [ ] `profiles`: the policy restricts to `id = auth.uid()` — a user owns exactly their own row.
- [ ] `mortgages`: every policy restricts to `owner_id = auth.uid()`, for SELECT, INSERT, UPDATE, and DELETE (`using` and `with check` both).
- [ ] Child tables (`extra_payment_rules`, `scenarios`, `payment_records`, `home_value_assumptions`): every policy resolves ownership **through the parent mortgage** (`exists (select 1 from public.mortgages m where m.id = <table>.mortgage_id and m.owner_id = auth.uid())`), for all operations, `using` and `with check` both.
- [ ] Policies were reviewed **line-by-line against the migration files in `mortgage/supabase/migrations/`**. The dashboard state and the repo files agree — if they differ, the repo files are the source of truth and the dashboard is wrong until re-applied.

## 4. Positive test — user A can use their own data

With test account A signed in (use the app, or the Supabase client with A's session):

- [ ] A creates a mortgage and reads it back.
- [ ] A creates one row in each child table under that mortgage and reads each back.
- [ ] A updates and deletes their own row successfully.

## 5. Negative test — user B cannot see A's data

With a **second** test account B signed in:

- [ ] B querying `mortgages` gets **zero rows** from A (not an error page — zero rows).
- [ ] B querying each child table gets **zero rows** from A.
- [ ] B attempting to INSERT a child row under A's `mortgage_id` **fails**.
- [ ] B attempting to UPDATE or DELETE A's row **fails** (zero rows affected / permission denied).

## 6. Negative test — anon gets nothing

With no session (signed out, fresh browser / `curl` with only the anon key):

- [ ] A REST call to every table returns **zero rows or permission denied** — not data.
- [ ] This is verified by actually running the call, not assumed from the absence of an anon policy.

## 7. Supabase Advisor is clean

- [ ] Dashboard → Database → Advisors (or the Database Linter): **no** "RLS disabled on table" or "policy exists but RLS is disabled" warnings for any table in this project.
- [ ] Any warning that does appear is read, understood, and either fixed or recorded here with a reason — never ignored silently.

## 8. Auth-failure audit log works (if created)

- [ ] The `security_events` audit log exists (migration `20261208123000_security_events.sql`, following the polls project's `log_auth_attempt()` precedent): a failed sign-in attempt produces a log row, and the SQL negative test (`mortgage/supabase/tests/rls-negative-tests.sql`) proves each user reads only their own events.

## 9. Record the run

- [ ] Date, tester, and the two test accounts used are written below.
- [ ] Result: pass / fail, and which deploy this run clears.
- [ ] If anything failed: what failed, what was changed, and the date of the re-run that passed.

---

## Run log

| Date | Tester | Accounts used | Result | Clears deploy |
|---|---|---|---|---|
| _(none yet — first run is part of Phase 2 step (f))_ | | | | |
