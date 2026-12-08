-- ============================================================================
-- Mortgage Planning Platform — Supabase migration 0002
-- Functions + triggers.
--
--   handle_new_user()  — creates the profiles row on sign-up.
--   set_updated_at()   — keeps updated_at current on every UPDATE.
--                        (The Phase 1 draft had updated_at columns but NO
--                        trigger maintaining them — this fixes that gap.)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- handle_new_user(): one profiles row per auth.users id, on sign-up.
-- SECURITY DEFINER so it can insert into public.profiles regardless of
-- the caller's RLS (the client has NO INSERT policy on profiles).
-- Runs as the trigger on auth.users; on conflict it does nothing, so a
-- re-run or a manually created profile is never clobbered.
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', null))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- set_updated_at(): generic updated_at maintenance.
-- One function, one trigger per table that carries updated_at.
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_mortgages_updated_at on public.mortgages;
create trigger set_mortgages_updated_at
  before update on public.mortgages
  for each row execute function public.set_updated_at();

drop trigger if exists set_extra_payment_rules_updated_at on public.extra_payment_rules;
create trigger set_extra_payment_rules_updated_at
  before update on public.extra_payment_rules
  for each row execute function public.set_updated_at();

drop trigger if exists set_scenarios_updated_at on public.scenarios;
create trigger set_scenarios_updated_at
  before update on public.scenarios
  for each row execute function public.set_updated_at();

drop trigger if exists set_payment_records_updated_at on public.payment_records;
create trigger set_payment_records_updated_at
  before update on public.payment_records
  for each row execute function public.set_updated_at();

drop trigger if exists set_home_value_assumptions_updated_at on public.home_value_assumptions;
create trigger set_home_value_assumptions_updated_at
  before update on public.home_value_assumptions
  for each row execute function public.set_updated_at();
