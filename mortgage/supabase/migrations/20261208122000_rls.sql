-- ============================================================================
-- Mortgage Planning Platform — Supabase migration 0003
-- Row Level Security. RLS is enabled on EVERY table, no exceptions.
--
-- Rules (plan §3 Phase 2 item 4):
--   * A user can SELECT / INSERT / UPDATE / DELETE only rows where
--     owner_id = auth.uid() (directly on profiles and mortgages, or via
--     the parent mortgage's owner for child tables).
--   * anon gets NOTHING. Every policy below is `to authenticated` only —
--     no policy names anon, and no policy uses the default PUBLIC role.
--   * profiles has NO client INSERT policy: rows are created only by the
--     handle_new_user() trigger (migration 0002). A client INSERT attempt
--     on profiles is denied.
--   * security_events is covered by migration 0004, not here.
--
-- This is the highest-severity surface in the platform: a policy wrong
-- in the permissive direction exposes one user's mortgage data to another
-- user or to the public internet. The owner's EasyToGive project was
-- flagged three times for exactly this failure mode (publicly accessible
-- table, RLS never enabled — Oct 6, Nov 3, Dec 8, 2026). Every policy
-- change must pass the negative tests in ../tests/rls-negative-tests.sql
-- and the checklist in ../../docs/rls-checklist.md before deploy.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Enable RLS on every table. (Enabling is part of the policy work, not
-- an afterthought — a table with policies but RLS disabled is wide open,
-- and a table with RLS enabled but no policy denies everyone.)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.mortgages enable row level security;
alter table public.extra_payment_rules enable row level security;
alter table public.scenarios enable row level security;
alter table public.payment_records enable row level security;
alter table public.home_value_assumptions enable row level security;

-- ----------------------------------------------------------------------------
-- profiles: a user owns exactly their own row (id = auth.uid()).
-- No INSERT policy — inserts happen only via handle_new_user().
-- ----------------------------------------------------------------------------
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated
  using (id = auth.uid());

-- ----------------------------------------------------------------------------
-- mortgages: owner only, all operations.
-- ----------------------------------------------------------------------------
drop policy if exists "mortgages_owner_all" on public.mortgages;
create policy "mortgages_owner_all" on public.mortgages
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ----------------------------------------------------------------------------
-- Child tables: ownership resolved through the parent mortgage.
-- One policy per table, same shape: the row is visible / writable only
-- when a mortgage exists with this row's mortgage_id AND that mortgage's
-- owner_id is the caller. A user who does not own the parent mortgage
-- cannot read, insert, update, or delete the child row — and cannot
-- learn whether the parent mortgage_id exists at all (the EXISTS check
-- returns false either way).
-- ----------------------------------------------------------------------------
drop policy if exists "extra_payment_rules_owner_all" on public.extra_payment_rules;
create policy "extra_payment_rules_owner_all" on public.extra_payment_rules
  for all to authenticated
  using (
    exists (select 1 from public.mortgages m
            where m.id = extra_payment_rules.mortgage_id
              and m.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.mortgages m
            where m.id = extra_payment_rules.mortgage_id
              and m.owner_id = auth.uid())
  );

drop policy if exists "scenarios_owner_all" on public.scenarios;
create policy "scenarios_owner_all" on public.scenarios
  for all to authenticated
  using (
    exists (select 1 from public.mortgages m
            where m.id = scenarios.mortgage_id
              and m.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.mortgages m
            where m.id = scenarios.mortgage_id
              and m.owner_id = auth.uid())
  );

drop policy if exists "payment_records_owner_all" on public.payment_records;
create policy "payment_records_owner_all" on public.payment_records
  for all to authenticated
  using (
    exists (select 1 from public.mortgages m
            where m.id = payment_records.mortgage_id
              and m.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.mortgages m
            where m.id = payment_records.mortgage_id
              and m.owner_id = auth.uid())
  );

drop policy if exists "home_value_assumptions_owner_all" on public.home_value_assumptions;
create policy "home_value_assumptions_owner_all" on public.home_value_assumptions
  for all to authenticated
  using (
    exists (select 1 from public.mortgages m
            where m.id = home_value_assumptions.mortgage_id
              and m.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.mortgages m
            where m.id = home_value_assumptions.mortgage_id
              and m.owner_id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- anon: no policy grants anything to anon on any table. This is verified
-- by the negative test (anon SELECT returns zero rows), not assumed from
-- the absence of a policy — see ../tests/rls-negative-tests.sql.
-- ----------------------------------------------------------------------------
