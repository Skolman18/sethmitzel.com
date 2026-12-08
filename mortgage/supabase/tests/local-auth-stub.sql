-- ============================================================================
-- LOCAL TESTING ONLY — never apply to a real Supabase project.
--
-- Minimal stub of the Supabase `auth` schema so the mortgage migrations
-- and rls-negative-tests.sql can run on a plain local Postgres (no
-- Supabase project, no CLI, no Docker). Run this file BEFORE the
-- migrations in this directory:
--
--   psql -d <db> -f tests/local-auth-stub.sql
--   psql -d <db> -f migrations/20261208120000_tables.sql
--   ... (all four migrations, in order)
--   psql -d <db> -f tests/rls-negative-tests.sql
--
-- What it stubs:
--   * schema auth + auth.users (id, email, raw_user_meta_data) — the
--     migrations' foreign keys reference auth.users(id).
--   * auth.uid() — the Supabase function the RLS policies call. Reads
--     request.jwt.claims ->> 'sub', exactly like the real one.
--   * roles anon / authenticated / service_role (no login), as Supabase
--     has them. No passwords, no network, local socket only.
--   * two test users, A and B, with the fixed UUIDs the negative-test
--     script uses.
--
-- It does NOT stub GoTrue, JWT signing, PostgREST, or anything else.
-- The API-level checks (rls-api-tests.mjs) need a real project.
-- ============================================================================

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

-- Mirrors Supabase's auth.uid(): the 'sub' claim of the current JWT.
create or replace function auth.uid()
returns uuid
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
    nullif(current_setting('request.jwt.claim.sub', true), '')
  )::uuid;
$$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end $$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Test users. These UUIDs must match the A_UUID / B_UUID constants at the
-- top of rls-negative-tests.sql. On a real project these rows come from
-- real sign-ups instead — never insert fake users into auth.users there.
insert into auth.users (id, email, raw_user_meta_data)
values
  ('11111111-1111-1111-1111-111111111111', 'test-a@test.invalid',
   '{"display_name": "Test User A"}'::jsonb),
  ('22222222-2222-2222-2222-222222222222', 'test-b@test.invalid',
   '{"display_name": "Test User B"}'::jsonb)
on conflict (id) do nothing;
