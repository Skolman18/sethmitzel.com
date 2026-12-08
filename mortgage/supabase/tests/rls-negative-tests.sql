-- ============================================================================
-- Mortgage Planning Platform — RLS negative tests (SQL)
--
-- Proves, on every table, that user A sees only A's rows, user B cannot
-- read / insert / update / delete A's rows, and anon sees nothing.
--
-- RUN IT:
--   * Local Postgres (no Supabase project yet): apply
--     tests/local-auth-stub.sql, then the four migrations in order, then
--     this file. All with psql.
--   * Real Supabase project: paste into the SQL Editor (runs as postgres)
--     AFTER the migrations are applied. The migrations' RLS policies do
--     the work; this script only probes them.
--
-- TEST ACCOUNTS — READ THIS before running on a real project:
--   The script uses two fixed UUIDs, A_UUID and B_UUID below. Locally
--   they are seeded by local-auth-stub.sql. On a real project you must:
--     1. Create two real accounts (sign up in the app, or Auth > Users).
--     2. Replace the two UUID literals below with those accounts' real
--        UUIDs (find them in Auth > Users). Both accounts must have
--        signed up already, so their profiles rows exist.
--   The script seeds test mortgages/child rows for A and B itself (as
--   postgres, which bypasses RLS) and deletes them again at the end.
--   It never touches auth.users.
--
-- HOW IT WORKS:
--   Each probe is a DO block that switches identity for one transaction
--   with set_config('role', ...) + set_config('request.jwt.claims', ...)
--   — the same two settings PostgREST/Supabase set per request — then
--   runs the probe as that identity and records pass/fail in
--   public.rls_test_results. RLS applies because the probes run as
--   authenticated / anon, not as the table owner.
--   Expected-failure INSERTs are caught on SQLSTATE 42501
--   (insufficient_privilege — the code RLS violations raise). Expected
--   no-op UPDATE/DELETEs are checked with GET DIAGNOSTICS row_count = 0.
--
-- RESULT: the final SELECT lists every assertion (passed = true/false)
--   and a summary line. If ANY row is false, the policies are wrong —
--   do not deploy. Re-run the whole file to re-test; it cleans up after
--   itself (seed rows + results table are dropped at the end).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Test identities. EDIT THESE TWO UUIDs on a real project (see header).
-- ---------------------------------------------------------------------------
-- A_UUID = 11111111-1111-1111-1111-111111111111  (Test User A)
-- B_UUID = 22222222-2222-2222-2222-222222222222  (Test User B)
-- MORT_A = aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa  (A's seeded mortgage)
-- MORT_B = bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb  (B's seeded mortgage)

-- ---------------------------------------------------------------------------
-- Setup (runs as postgres / table owner: bypasses RLS by design).
-- Grants are idempotent no-ops on a real Supabase project (Supabase
-- grants anon/authenticated on public tables by default). They are
-- needed on local Postgres so the probes test RLS, not missing grants:
-- anon/authenticated get FULL grants here on purpose, so that when a
-- probe is blocked, it is RLS blocking it — never the grant.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to anon;
grant execute on function public.log_auth_attempt(text, text) to anon, authenticated;

drop table if exists public.rls_test_results;
create table public.rls_test_results (
  test_name text primary key,
  passed boolean not null,
  detail text not null default ''
);
grant all on public.rls_test_results to authenticated, anon;

-- Clean slate, then seed. (Re-runnable: a previous run's rows are gone.)
delete from public.mortgages
  where owner_id in ('11111111-1111-1111-1111-111111111111',
                     '22222222-2222-2222-2222-222222222222');
delete from public.profiles
  where id in ('11111111-1111-1111-1111-111111111111',
               '22222222-2222-2222-2222-222222222222');
delete from public.security_events where email like '%@test.invalid';

insert into public.profiles (id, display_name) values
  ('11111111-1111-1111-1111-111111111111', 'Test User A'),
  ('22222222-2222-2222-2222-222222222222', 'Test User B')
on conflict (id) do nothing;

insert into public.mortgages
  (id, owner_id, name, purchase_price_cents, down_payment_cents,
   loan_amount_cents, annual_rate, term_years,
   annual_tax_cents, annual_insurance_cents, monthly_pmi_cents, status)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   '11111111-1111-1111-1111-111111111111', 'Test home A',
   42500000, 8500000, 34000000, 6.625, 30, 510000, 180000, 11200, 'active'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   '22222222-2222-2222-2222-222222222222', 'Test home B',
   30000000, 6000000, 24000000, 5.500, 30, 360000, 120000, 0, 'active');

insert into public.extra_payment_rules
  (mortgage_id, kind, amount_cents, start_month, month_of_year)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'monthly', 20000, 1, null),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'annual', 100000, null, 12);

insert into public.scenarios (mortgage_id, name, overrides)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '15-year',
        '{"term_years": 15}'::jsonb);

insert into public.payment_records
  (mortgage_id, scheduled_payment_number, actual_payment_date,
   principal_cents, interest_cents, escrow_cents, extra_cents)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 1, '2026-12-01',
        50000, 187500, 57500, 0);

insert into public.home_value_assumptions
  (mortgage_id, current_value_cents, appreciation_rules)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 42500000,
        '{"default_percent": 3.0}'::jsonb);

-- updated_at trigger probe: pin A's profile updated_at in the past; the
-- probe later updates the profile as A and checks updated_at moved.
update public.profiles set updated_at = '2000-01-01 00:00:00+00'
  where id = '11111111-1111-1111-1111-111111111111';

-- ---------------------------------------------------------------------------
-- Probes. One DO block per assertion; each switches identity, probes,
-- and records into public.rls_test_results. Order matters: all read
-- counts run before any write probe that could change them, and the
-- expected-failure INSERT probes run last (a wrongly-succeeding insert
-- would otherwise pollute later counts).
-- ---------------------------------------------------------------------------

-- === A reads only A's rows (6 tables) ===
do $$
declare c int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  select count(*) into c from public.mortgages;
  insert into public.rls_test_results values ('A reads mortgages: only own (1)', c = 1, 'count=' || c);
  select count(*) into c from public.extra_payment_rules;
  insert into public.rls_test_results values ('A reads extra_payment_rules: only own (1)', c = 1, 'count=' || c);
  select count(*) into c from public.scenarios;
  insert into public.rls_test_results values ('A reads scenarios: only own (1)', c = 1, 'count=' || c);
  select count(*) into c from public.payment_records;
  insert into public.rls_test_results values ('A reads payment_records: only own (1)', c = 1, 'count=' || c);
  select count(*) into c from public.home_value_assumptions;
  insert into public.rls_test_results values ('A reads home_value_assumptions: only own (1)', c = 1, 'count=' || c);
  select count(*) into c from public.profiles;
  insert into public.rls_test_results values ('A reads profiles: only own (1)', c = 1, 'count=' || c);
end $$;

-- === B reads only B's rows (B has a mortgage + 1 rule; nothing else) ===
do $$
declare c int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
  select count(*) into c from public.mortgages;
  insert into public.rls_test_results values ('B reads mortgages: only own (1)', c = 1, 'count=' || c);
  select count(*) into c from public.extra_payment_rules;
  insert into public.rls_test_results values ('B reads extra_payment_rules: only own (1)', c = 1, 'count=' || c);
  select count(*) into c from public.scenarios;
  insert into public.rls_test_results values ('B reads scenarios: none of A''s (0)', c = 0, 'count=' || c);
  select count(*) into c from public.payment_records;
  insert into public.rls_test_results values ('B reads payment_records: none of A''s (0)', c = 0, 'count=' || c);
  select count(*) into c from public.home_value_assumptions;
  insert into public.rls_test_results values ('B reads home_value_assumptions: none of A''s (0)', c = 0, 'count=' || c);
  select count(*) into c from public.profiles;
  insert into public.rls_test_results values ('B reads profiles: only own (1)', c = 1, 'count=' || c);
end $$;

-- === anon reads nothing on any table ===
do $$
declare c int;
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{}', true);
  select count(*) into c from public.mortgages;
  insert into public.rls_test_results values ('anon reads mortgages: 0', c = 0, 'count=' || c);
  select count(*) into c from public.extra_payment_rules;
  insert into public.rls_test_results values ('anon reads extra_payment_rules: 0', c = 0, 'count=' || c);
  select count(*) into c from public.scenarios;
  insert into public.rls_test_results values ('anon reads scenarios: 0', c = 0, 'count=' || c);
  select count(*) into c from public.payment_records;
  insert into public.rls_test_results values ('anon reads payment_records: 0', c = 0, 'count=' || c);
  select count(*) into c from public.home_value_assumptions;
  insert into public.rls_test_results values ('anon reads home_value_assumptions: 0', c = 0, 'count=' || c);
  select count(*) into c from public.profiles;
  insert into public.rls_test_results values ('anon reads profiles: 0', c = 0, 'count=' || c);
  select count(*) into c from public.security_events;
  insert into public.rls_test_results values ('anon reads security_events: 0', c = 0, 'count=' || c);
end $$;

-- === A positive writes: insert / update / delete own rows ===
do $$
declare new_id uuid; n int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  -- insert own mortgage, then delete it again (self-cleaning)
  insert into public.mortgages (owner_id, name, purchase_price_cents, down_payment_cents,
    loan_amount_cents, annual_rate, term_years)
  values ('11111111-1111-1111-1111-111111111111', 'Disposable', 10000000, 2000000,
    8000000, 6.000, 15)
  returning id into new_id;
  delete from public.mortgages where id = new_id;
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('A inserts + deletes own mortgage', n = 1, 'deleted=' || n);
  -- insert own child rule, then delete it
  insert into public.extra_payment_rules (mortgage_id, kind, amount_cents, start_month)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'monthly', 5000, 1)
  returning id into new_id;
  delete from public.extra_payment_rules where id = new_id;
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('A inserts + deletes own extra_payment_rule', n = 1, 'deleted=' || n);
  -- update own mortgage
  update public.mortgages set name = 'Test home A (renamed)'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('A updates own mortgage', n = 1, 'rows=' || n);
  update public.mortgages set name = 'Test home A'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  -- insert + delete own disposable scenario
  insert into public.scenarios (mortgage_id, name, overrides)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Disposable', '{}'::jsonb)
  returning id into new_id;
  delete from public.scenarios where id = new_id;
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('A inserts + deletes own scenario', n = 1, 'deleted=' || n);
end $$;

-- === A profile write: own update works, and the updated_at trigger fires ===
do $$
declare n int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  update public.profiles set display_name = 'Test User A (renamed)'
    where id = '11111111-1111-1111-1111-111111111111';
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('A updates own profile', n = 1, 'rows=' || n);
end $$;
do $$
declare u timestamptz;
begin
  -- runs as postgres (owner): bypasses RLS, reads the real value
  select updated_at into u from public.profiles
    where id = '11111111-1111-1111-1111-111111111111';
  insert into public.rls_test_results values
    ('updated_at trigger fires on profile update', u > '2000-01-01 00:00:00+00', 'updated_at=' || u);
  update public.profiles set display_name = 'Test User A'
    where id = '11111111-1111-1111-1111-111111111111';
end $$;

-- === B cannot update / delete A's rows (0 rows affected, no error) ===
do $$
declare n int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
  update public.mortgages set name = 'Hacked'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('B updates A''s mortgage: 0 rows', n = 0, 'rows=' || n);
  delete from public.scenarios
    where mortgage_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('B deletes A''s scenario: 0 rows', n = 0, 'rows=' || n);
  update public.profiles set display_name = 'Hacked'
    where id = '11111111-1111-1111-1111-111111111111';
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('B updates A''s profile: 0 rows', n = 0, 'rows=' || n);
  delete from public.payment_records
    where mortgage_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  get diagnostics n = row_count;
  insert into public.rls_test_results values ('B deletes A''s payment_record: 0 rows', n = 0, 'rows=' || n);
end $$;

-- === Expected-failure INSERTs: B and anon under A's data, A into profiles ===
-- These run LAST: a wrongly-succeeding insert would pollute later counts.
do $$
declare ok boolean := false; detail text := 'no error raised';
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
  begin
    insert into public.extra_payment_rules (mortgage_id, kind, amount_cents, start_month)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'monthly', 10000, 1);
    ok := false; detail := 'insert unexpectedly succeeded';
  exception when insufficient_privilege then
    ok := true; detail := 'blocked with 42501 as expected';
  end;
  insert into public.rls_test_results values ('B inserts rule under A''s mortgage: blocked', ok, detail);
  begin
    insert into public.mortgages (owner_id, name, purchase_price_cents, down_payment_cents,
      loan_amount_cents, annual_rate, term_years)
    values ('11111111-1111-1111-1111-111111111111', 'Hacked', 10000000, 0,
      10000000, 6.000, 30);
    ok := false; detail := 'insert unexpectedly succeeded';
  exception when insufficient_privilege then
    ok := true; detail := 'blocked with 42501 as expected';
  end;
  insert into public.rls_test_results values ('B inserts mortgage owned by A: blocked', ok, detail);
end $$;

do $$
declare ok boolean := false; detail text := 'no error raised';
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{}', true);
  begin
    insert into public.mortgages (owner_id, name, purchase_price_cents, down_payment_cents,
      loan_amount_cents, annual_rate, term_years)
    values ('11111111-1111-1111-1111-111111111111', 'Hacked', 10000000, 0,
      10000000, 6.000, 30);
    ok := false; detail := 'insert unexpectedly succeeded';
  exception when insufficient_privilege then
    ok := true; detail := 'blocked with 42501 as expected';
  end;
  insert into public.rls_test_results values ('anon inserts mortgage: blocked', ok, detail);
  begin
    insert into public.scenarios (mortgage_id, name, overrides)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Hacked', '{}'::jsonb);
    ok := false; detail := 'insert unexpectedly succeeded';
  exception when insufficient_privilege then
    ok := true; detail := 'blocked with 42501 as expected';
  end;
  insert into public.rls_test_results values ('anon inserts scenario under A''s mortgage: blocked', ok, detail);
end $$;

do $$
declare ok boolean := false; detail text := 'no error raised';
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  begin
    -- profiles has NO client INSERT policy by design (trigger only)
    insert into public.profiles (id, display_name)
    values ('11111111-1111-1111-1111-111111111111', 'Forged');
    ok := false; detail := 'insert unexpectedly succeeded';
  exception when insufficient_privilege then
    ok := true; detail := 'blocked with 42501 as expected';
  end;
  insert into public.rls_test_results values ('A inserts into profiles (no policy): blocked', ok, detail);
end $$;

-- === security_events: function writes, owners read only their own ===
do $$
declare c int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  perform public.log_auth_attempt('a@test.invalid', 'signin_failed');
  select count(*) into c from public.security_events;
  insert into public.rls_test_results values ('A logs event + reads own security_events (1)', c = 1, 'count=' || c);
  -- unknown event type is a no-op, not an error
  perform public.log_auth_attempt('a@test.invalid', 'not_a_real_event');
  select count(*) into c from public.security_events;
  insert into public.rls_test_results values ('log_auth_attempt ignores unknown event type', c = 1, 'count=' || c);
end $$;
do $$
declare c int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
  perform public.log_auth_attempt('b@test.invalid', 'signin_failed');
  select count(*) into c from public.security_events;
  insert into public.rls_test_results values ('B logs event + reads own security_events (1)', c = 1, 'count=' || c);
end $$;
do $$
declare c int;
begin
  -- A still sees only their own 1 event, not B's
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  select count(*) into c from public.security_events;
  insert into public.rls_test_results values ('A reads security_events: still only own (1)', c = 1, 'count=' || c);
end $$;
do $$
declare c int; ok boolean := false; detail text := 'no error raised';
begin
  -- anon can CALL the log function (failed sign-ins have no session),
  -- but the resulting row has user_id NULL and anon cannot read it back.
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{}', true);
  perform public.log_auth_attempt('anon@test.invalid', 'signup');
  select count(*) into c from public.security_events;
  insert into public.rls_test_results values ('anon logs event but reads back 0', c = 0, 'count=' || c);
  begin
    insert into public.security_events (event_type, email) values ('signup', 'forged@test.invalid');
    ok := false; detail := 'insert unexpectedly succeeded';
  exception when insufficient_privilege then
    ok := true; detail := 'blocked with 42501 as expected';
  end;
  insert into public.rls_test_results values ('anon direct insert into security_events: blocked', ok, detail);
end $$;

-- ---------------------------------------------------------------------------
-- Results.
-- ---------------------------------------------------------------------------
select test_name, passed, detail
from public.rls_test_results
order by test_name;

select
  count(*) filter (where passed) as passed,
  count(*) filter (where not passed) as failed,
  count(*) as total,
  case when count(*) filter (where not passed) = 0
    then 'RLS NEGATIVE TESTS: ALL PASS'
    else 'RLS NEGATIVE TESTS: FAILURES — DO NOT DEPLOY' end as verdict
from public.rls_test_results;

do $$
declare f int;
begin
  select count(*) into f from public.rls_test_results where not passed;
  if f = 0 then
    raise notice 'RLS NEGATIVE TESTS: ALL PASS';
  else
    raise notice 'RLS NEGATIVE TESTS: % FAILURE(S) — DO NOT DEPLOY', f;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Cleanup: remove seeded rows and the results table. Re-run the file to
-- re-test; it rebuilds everything from scratch.
-- ---------------------------------------------------------------------------
delete from public.mortgages
  where owner_id in ('11111111-1111-1111-1111-111111111111',
                     '22222222-2222-2222-2222-222222222222');
delete from public.profiles
  where id in ('11111111-1111-1111-1111-111111111111',
               '22222222-2222-2222-2222-222222222222');
delete from public.security_events where email like '%@test.invalid';
drop table public.rls_test_results;
