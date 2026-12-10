-- Book Club migration 0006 — FSRS-6 scheduler in the database + atomic review recording.
-- Applied to production as migration "book_club_0006_fsrs6_atomic_reviews".
--
-- Additive and backward-compatible: new columns have defaults, new functions are new names, and the
-- previous frontend (which wrote reviews + memory with two bc_save calls) keeps working; any review it
-- writes is detected later and the concept's schedule is rebuilt from history (bc._replay).
--
-- Rollback / recovery: the new columns and functions can be dropped without touching existing data.
-- The pre-migration memory values of every existing row are kept in bc.memory.legacy, so the old
-- custom-scheduler state can be restored with:
--   update bc.memory set stability=(legacy->>'stability')::numeric, difficulty=(legacy->>'difficulty')::numeric,
--     due_at=(legacy->>'due_at')::timestamptz, scheduler='custom-v1' where legacy is not null;

-- ---------- columns ----------
alter table bc.reviews add column if not exists rating smallint check (rating between 1 and 4);
alter table bc.reviews add column if not exists elapsed_days int check (elapsed_days >= 0);
alter table bc.reviews add column if not exists retrievability numeric check (retrievability between 0 and 1);
alter table bc.reviews add column if not exists stability_after numeric;
alter table bc.reviews add column if not exists difficulty_after numeric;
alter table bc.reviews add column if not exists due_after timestamptz;
alter table bc.reviews add column if not exists scheduler text;          -- null = written by the old client
alter table bc.reviews add column if not exists client_key text check (client_key is null or length(client_key) between 8 and 80);
create unique index if not exists reviews_client_key on bc.reviews(account_id, client_key) where client_key is not null;
create index if not exists reviews_account_at on bc.reviews(account_id, at);

alter table bc.memory add column if not exists scheduler text not null default 'custom-v1';
alter table bc.memory alter column scheduler set default 'fsrs-6';
alter table bc.memory add column if not exists legacy jsonb;              -- values before the FSRS-6 switch
alter table bc.memory add column if not exists replayed_through timestamptz;
alter table bc.memory alter column difficulty set default 0;
alter table bc.memory alter column stability set default 0;

-- ---------- FSRS-6 maths (mirrors book-club/js/fsrs.js; arrays here are 1-based, so JS w[i] = SQL w[i+1]) ----------
create or replace function bc._r8(x float8) returns float8 language sql immutable set search_path = '' as $$ select round(x::numeric, 8)::float8 $$;

create or replace function bc._fsrs_w() returns float8[] language sql immutable set search_path = '' as $$
  select array[0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
               1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542]::float8[]
$$;

create or replace function bc._fsrs_factor() returns float8 language sql immutable set search_path = '' as $$
  select bc._r8(exp(ln(0.9) / (-(bc._fsrs_w())[21])) - 1)
$$;

create or replace function bc._fsrs_r(p_t float8, p_s float8) returns float8 language sql immutable set search_path = '' as $$
  select case when p_s is null or p_s <= 0 then 0::float8
              else bc._r8(power(1 + bc._fsrs_factor() * greatest(p_t, 0) / p_s, -(bc._fsrs_w())[21])) end
$$;

create or replace function bc._fsrs_ivl_mod(p_r float8) returns float8 language sql immutable set search_path = '' as $$
  select bc._r8((power(p_r, 1 / (-(bc._fsrs_w())[21])) - 1) / bc._fsrs_factor())
$$;

create or replace function bc._fsrs_next(p_s float8, p_d float8, p_t int, p_g int, out s float8, out d float8)
language plpgsql immutable set search_path = '' as $$
declare w float8[] := bc._fsrs_w(); r float8; sinc float8; fs float8; nx float8;
begin
  if p_g is null or p_g not in (1, 2, 3, 4) then raise exception 'invalid rating %', p_g; end if;
  if p_t is null or p_t < 0 then raise exception 'invalid elapsed days %', p_t; end if;
  if coalesce(p_d, 0) = 0 and coalesce(p_s, 0) = 0 then
    s := greatest(w[p_g], 0.1);
    d := least(greatest(bc._r8(w[5] - exp((p_g - 1) * w[6]) + 1), 1), 10);
    return;
  end if;
  if p_d < 1 or p_s < 0.001 then raise exception 'invalid memory state'; end if;
  r := bc._fsrs_r(p_t, p_s);
  if p_t = 0 then
    sinc := power(p_s, -w[20]) * exp(w[18] * (p_g - 3 + w[19]));
    if p_g >= 2 then sinc := greatest(sinc, 1); end if;
    s := bc._r8(least(greatest(p_s * sinc, 0.001), 36500));
  elsif p_g = 1 then
    fs := bc._r8(least(greatest(w[12] * power(p_d, -w[13]) * (power(p_s + 1, w[14]) - 1) * exp((1 - r) * w[15]), 0.001), 36500));
    s := least(greatest(bc._r8(p_s / exp(w[18] * w[19])), 0.001), fs);
  else
    s := bc._r8(least(greatest(p_s * (1 + exp(w[9]) * (11 - p_d) * power(p_s, -w[10]) * (exp((1 - r) * w[11]) - 1)
              * (case when p_g = 2 then w[16] else 1 end) * (case when p_g = 4 then w[17] else 1 end)), 0.001), 36500));
  end if;
  nx := p_d + bc._r8(-w[7] * (p_g - 3) * (10 - p_d) / 9);
  d := least(greatest(bc._r8(w[8] * bc._r8(w[5] - exp(3 * w[6]) + 1) + (1 - w[8]) * nx), 1), 10);
end $$;

-- ---------- Book Club policy (mirrors book-club/js/srs.js) ----------
-- Answer → FSRS rating. Book Club's own mapping, not part of FSRS.
create or replace function bc._rating(p_score numeric, p_conf int, p_hinted boolean) returns int language sql immutable set search_path = '' as $$
  select case when p_score < 0.5 then 1
              when p_score < 0.8 or coalesce(p_hinted, false) then 2
              when coalesce(p_conf, 2) = 1 then 2
              when p_score >= 0.95 and p_conf = 3 then 4
              else 3 end
$$;

-- Learning day: local date in the learner's time zone, with the day starting at 4:00 a.m.
create or replace function bc._lday(p_ts timestamptz, p_tz text) returns int language sql stable set search_path = '' as $$
  select (((p_ts at time zone p_tz) - interval '4 hours')::date - date '1970-01-01')
$$;
create or replace function bc._day_start(p_ts timestamptz, p_days int, p_tz text) returns timestamptz language sql stable set search_path = '' as $$
  select ((date '1970-01-01' + (bc._lday(p_ts, p_tz) + p_days))::timestamp + time '04:00') at time zone p_tz
$$;

create or replace function bc._tz(p_acc uuid) returns text language sql stable set search_path = '' as $$
  select coalesce((select n.name from pg_catalog.pg_timezone_names n
                    where n.name = (select data->>'tz' from bc.prefs where account_id = p_acc) limit 1), 'UTC')
$$;
create or replace function bc._retention(p_acc uuid) returns float8 language sql stable set search_path = '' as $$
  select least(0.97, greatest(0.75, coalesce(
    (select case when (data->>'retention') ~ '^[0-9.]+$' then (data->>'retention')::float8 end from bc.prefs where account_id = p_acc), 0.9)))
$$;

-- Rebuild one concept's schedule from its full review history with FSRS-6 (used for records written
-- before the switch, or by the old client). History rows are read, never changed.
create or replace function bc._replay(p_concept uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m bc.memory; rv record; s float8 := 0; d float8 := 0; prev timestamptz; t int; g int; tz text; ret float8;
        v_n int := 0; v_lapses int := 0; v_streak int := 0; ivl int; due timestamptz; expl boolean := false; appl boolean := false;
begin
  select * into m from bc.memory where concept_id = p_concept for update;
  if not found then return; end if;
  tz := bc._tz(m.account_id); ret := bc._retention(m.account_id);
  for rv in select * from bc.reviews where concept_id = p_concept order by at, id loop
    g := coalesce(rv.rating, bc._rating(rv.score, rv.confidence, rv.hinted));
    t := case when prev is null then 0 else greatest(0, bc._lday(rv.at, tz) - bc._lday(prev, tz)) end;
    if prev is not null and g = 1 then v_lapses := v_lapses + 1; end if;
    select x.s, x.d into s, d from bc._fsrs_next(case when prev is null then 0 else s end, case when prev is null then 0 else d end, t, g) x;
    v_streak := case when g = 1 then 0 else v_streak + 1 end;
    v_n := v_n + 1;
    if rv.kind = 'teachback' and rv.score >= 0.8 then expl := true; end if;
    if rv.kind = 'apply' and rv.score >= 0.8 then appl := true; end if;
    if g = 1 then due := rv.at + interval '10 minutes';
    else ivl := least(3650, greatest(1, round(s * bc._fsrs_ivl_mod(ret))::int)); due := bc._day_start(rv.at, ivl, tz); end if;
    prev := rv.at;
  end loop;
  update bc.memory set
    legacy = coalesce(legacy, case when m.scheduler <> 'fsrs-6' then jsonb_build_object('scheduler', m.scheduler, 'stability', m.stability, 'difficulty', m.difficulty, 'due_at', m.due_at, 'reps', m.reps, 'lapses', m.lapses, 'level', m.level, 'saved_at', now()) end),
    stability = case when v_n > 0 then s else 0 end, difficulty = case when v_n > 0 then d else 0 end,
    reps = v_n, lapses = v_lapses, streak = v_streak, last_review = prev,
    due_at = case when v_n > 0 then due else memory.due_at end,
    explained_ok = expl or memory.explained_ok, applied_ok = appl or memory.applied_ok,
    scheduler = 'fsrs-6', replayed_through = prev, updated_at = now()
  where concept_id = p_concept;
end $$;

-- ---------- the atomic review ----------
-- Validates everything, locks the concept's memory row, schedules with FSRS-6, inserts the review and
-- updates memory in one transaction. A repeated call with the same p_client_key returns the first result.
create or replace function public.bc_record_review(p_token text, p_concept uuid, p_score numeric, p_confidence int default null,
  p_hinted boolean default false, p_kind text default 'review', p_detail jsonb default '{}', p_client_key text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token); m bc.memory; ex bc.reviews; rv bc.reviews; g int; t int; s float8; d float8; r float8;
        tz text; ret float8; ivl numeric; due timestamptz; first boolean; now_ timestamptz := now();
begin
  if p_score is null or p_score < 0 or p_score > 1 then raise exception 'Invalid score.'; end if;
  if p_confidence is not null and p_confidence not in (1, 2, 3) then raise exception 'Invalid confidence.'; end if;
  if coalesce(p_kind, '') not in ('review', 'teachback', 'apply') then raise exception 'Invalid review type.'; end if;
  if p_client_key is not null and (length(p_client_key) < 8 or length(p_client_key) > 80) then raise exception 'Invalid request key.'; end if;
  if p_detail is not null and (jsonb_typeof(p_detail) <> 'object' or octet_length(p_detail::text) > 4000) then raise exception 'Invalid review detail.'; end if;
  if p_concept is null or not exists (select 1 from bc.concepts where id = p_concept and account_id = acc) then raise exception 'Not found: concept'; end if;

  perform pg_advisory_xact_lock(hashtextextended('bc-review:' || p_concept::text, 0));
  if p_client_key is not null then
    select * into ex from bc.reviews where account_id = acc and client_key = p_client_key;
    if found then
      return json_build_object('duplicate', true, 'review', to_jsonb(ex) - 'account_id',
        'memory', (select to_jsonb(x) - 'account_id' from bc.memory x where x.concept_id = ex.concept_id),
        'rating', ex.rating, 'interval_days', ex.interval_after, 'retrievability', ex.retrievability);
    end if;
  end if;

  insert into bc.memory(concept_id, account_id, stability, difficulty, due_at, scheduler) values (p_concept, acc, 0, 0, now_, 'fsrs-6')
    on conflict (concept_id) do nothing;
  select * into m from bc.memory where concept_id = p_concept for update;
  if m.account_id <> acc then raise exception 'Not found: concept'; end if;
  if m.scheduler is distinct from 'fsrs-6'
     or exists (select 1 from bc.reviews x where x.concept_id = p_concept and x.scheduler is null and x.at > coalesce(m.replayed_through, '-infinity')) then
    perform bc._replay(p_concept);
    select * into m from bc.memory where concept_id = p_concept;
  end if;

  tz := bc._tz(acc); ret := bc._retention(acc);
  g := bc._rating(p_score, p_confidence, coalesce(p_hinted, false));
  first := coalesce(m.stability, 0) <= 0 or m.last_review is null;
  t := case when first then 0 else greatest(0, bc._lday(now_, tz) - bc._lday(m.last_review, tz)) end;
  r := case when first then null else bc._fsrs_r(t, m.stability) end;
  select x.s, x.d into s, d from bc._fsrs_next(case when first then 0 else m.stability end, case when first then 0 else m.difficulty end, t, g) x;
  if g = 1 then ivl := round(10.0 / 1440, 6); due := now_ + interval '10 minutes';
  else ivl := least(3650, greatest(1, round(s * bc._fsrs_ivl_mod(ret)))); due := bc._day_start(now_, ivl::int, tz); end if;

  insert into bc.reviews(account_id, concept_id, at, kind, score, confidence, hinted, interval_before, interval_after, detail,
                         rating, elapsed_days, retrievability, stability_after, difficulty_after, due_after, scheduler, client_key)
  values (acc, p_concept, now_, p_kind, p_score, p_confidence, coalesce(p_hinted, false), m.stability, ivl, coalesce(p_detail, '{}'),
          g, t, r, s, d, due, 'fsrs-6', p_client_key)
  returning * into rv;

  update bc.memory set stability = s, difficulty = d, reps = reps + 1,
    lapses = lapses + case when g = 1 and not first then 1 else 0 end,
    streak = case when g = 1 then 0 else streak + 1 end, last_review = now_, due_at = due,
    explained_ok = explained_ok or (p_kind = 'teachback' and p_score >= 0.8),
    applied_ok = applied_ok or (p_kind = 'apply' and p_score >= 0.8),
    scheduler = 'fsrs-6', updated_at = now_
  where concept_id = p_concept returning * into m;

  return json_build_object('duplicate', false, 'review', to_jsonb(rv) - 'account_id', 'memory', to_jsonb(m) - 'account_id',
                           'rating', g, 'interval_days', ivl, 'retrievability', r);
end $$;

-- Introduce concepts: they enter the schedule and come back later in the same session. Idempotent.
create or replace function public.bc_introduce(p_token text, p_ids uuid[]) returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token);
begin
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 50 then raise exception 'Invalid concept list.'; end if;
  if exists (select 1 from unnest(p_ids) i where not exists (select 1 from bc.concepts c where c.id = i and c.account_id = acc)) then
    raise exception 'Not found: concept';
  end if;
  insert into bc.memory(concept_id, account_id, stability, difficulty, due_at, first_seen, scheduler)
    select i, acc, 0, 0, now() + interval '5 minutes', now(), 'fsrs-6' from unnest(p_ids) i
  on conflict (concept_id) do nothing;
  return coalesce((select json_agg(to_jsonb(m) - 'account_id') from bc.memory m where m.account_id = acc and m.concept_id = any(p_ids)), '[]');
end $$;

revoke all on function bc._replay(uuid) from public, anon, authenticated;
revoke all on function public.bc_record_review(text, uuid, numeric, int, boolean, text, jsonb, text) from public;
revoke all on function public.bc_introduce(text, uuid[]) from public;
grant execute on function public.bc_record_review(text, uuid, numeric, int, boolean, text, jsonb, text), public.bc_introduce(text, uuid[]) to anon, authenticated;

-- ---------- move existing records onto FSRS-6 by replaying their history ----------
-- (the existing account is in Chicago; the app stores each learner's browser time zone from now on)
update bc.prefs set data = data || '{"tz":"America/Chicago"}'::jsonb where account_id = (select id from pp.accounts where username = 'sethmitzel') and not (data ? 'tz');
do $$ declare c uuid; begin
  for c in select concept_id from bc.memory where scheduler <> 'fsrs-6' loop perform bc._replay(c); end loop;
end $$;
