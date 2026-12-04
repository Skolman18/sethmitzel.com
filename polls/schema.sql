-- Applied to Supabase project sethmitzel-polls as migration "polls_schema".
-- The manager email lives in private.config (key 'admin_email') and was set separately:
--   insert into private.config(key, value) values ('admin_email', '<manager email>');

create extension if not exists pgcrypto with schema extensions;

-- Private schema: not exposed through the API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.config (key text primary key, value text not null);
insert into private.config(key, value) values
  ('salt', encode(extensions.gen_random_bytes(32), 'hex'));

-- Who is the manager
create table public.poll_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Polls
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  status text not null default 'draft' check (status in ('draft','open','closed')),
  max_per_network int not null default 5 check (max_per_network between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Responses: one per voter per poll
create table public.responses (
  id bigint generated always as identity primary key,
  poll_id uuid not null references public.polls(id) on delete cascade,
  voter_id uuid not null,
  ip_hash text,
  gender text not null check (gender in ('male','female','other','no_answer')),
  age_group text not null check (age_group in ('under_18','18_24','25_34','35_44','45_54','55_64','65_plus')),
  voted_2024 text not null check (voted_2024 in ('yes','no','not_eligible')),
  voted_2026 text not null check (voted_2026 in ('yes','no','not_eligible')),
  education text not null check (education in ('less_than_hs','hs','some_college','associate','bachelor','graduate')),
  answers jsonb not null,
  created_at timestamptz not null default now(),
  unique (poll_id, voter_id)
);
create index responses_poll_ip_idx on public.responses (poll_id, ip_hash);
create index responses_ip_time_idx on public.responses (ip_hash, created_at);
create index responses_voter_idx on public.responses (voter_id);

-- updated_at
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;
create trigger polls_touch before update on public.polls
for each row execute function public.touch_updated_at();

-- Helpers
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.poll_admins where user_id = auth.uid());
$$;

-- The signed-in user becomes manager only if their confirmed email
-- matches the manager email stored in private.config.
create function public.claim_admin() returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_email text; v_allowed text;
begin
  if auth.uid() is null then return false; end if;
  select email into v_email from auth.users
   where id = auth.uid() and email_confirmed_at is not null;
  select value into v_allowed from private.config where key = 'admin_email';
  if v_email is not null and v_allowed is not null and lower(v_email) = lower(v_allowed) then
    insert into public.poll_admins(user_id) values (auth.uid()) on conflict do nothing;
  end if;
  return public.is_admin();
end; $$;

-- Which polls this browser has already answered
create function public.my_votes(p_voter_id uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select poll_id from public.responses where voter_id = p_voter_id;
$$;

-- The only way to vote. Checks the poll is open, every question has a
-- valid answer, one vote per voter, and a cap per network (hashed IP).
create function public.submit_response(
  p_poll_id uuid, p_voter_id uuid, p_profile jsonb, p_answers jsonb
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_poll public.polls;
  v_q jsonb;
  v_ans text;
  v_clean jsonb := '{}'::jsonb;
  v_headers json;
  v_ip text;
  v_hash text;
begin
  if p_poll_id is null or p_voter_id is null then raise exception 'bad_request'; end if;

  select * into v_poll from public.polls where id = p_poll_id;
  if not found or v_poll.status <> 'open' then raise exception 'poll_closed'; end if;

  if exists (select 1 from public.responses where poll_id = p_poll_id and voter_id = p_voter_id) then
    raise exception 'already_voted';
  end if;

  for v_q in select * from jsonb_array_elements(v_poll.questions) loop
    v_ans := p_answers ->> (v_q ->> 'id');
    if v_ans is null or not exists (
      select 1 from jsonb_array_elements(v_q -> 'options') o where o ->> 'id' = v_ans
    ) then
      raise exception 'missing_answer';
    end if;
    v_clean := v_clean || jsonb_build_object(v_q ->> 'id', v_ans);
  end loop;

  v_headers := nullif(current_setting('request.headers', true), '')::json;
  v_ip := coalesce(
    v_headers ->> 'cf-connecting-ip',
    nullif(trim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), ''),
    v_headers ->> 'x-real-ip'
  );
  if v_ip is not null then
    v_hash := encode(extensions.digest(v_ip || (select value from private.config where key = 'salt'), 'sha256'), 'hex');
    if (select count(*) from public.responses where ip_hash = v_hash and created_at > now() - interval '1 hour') >= 60 then
      raise exception 'rate_limited';
    end if;
    if (select count(*) from public.responses where poll_id = p_poll_id and ip_hash = v_hash) >= v_poll.max_per_network then
      raise exception 'network_limit';
    end if;
  end if;

  insert into public.responses (poll_id, voter_id, ip_hash, gender, age_group, voted_2024, voted_2026, education, answers)
  values (p_poll_id, p_voter_id, v_hash,
          p_profile ->> 'gender', p_profile ->> 'age_group', p_profile ->> 'voted_2024',
          p_profile ->> 'voted_2026', p_profile ->> 'education', v_clean);
  return 'ok';
exception
  when unique_violation then raise exception 'already_voted';
  when check_violation or not_null_violation then raise exception 'bad_profile';
end; $$;

-- Row level security
alter table public.poll_admins enable row level security;
alter table public.polls enable row level security;
alter table public.responses enable row level security;

create policy "admins see self" on public.poll_admins for select to authenticated
  using (user_id = auth.uid());

create policy "anyone reads open polls" on public.polls for select to anon, authenticated
  using (status = 'open' or public.is_admin());
create policy "admin inserts polls" on public.polls for insert to authenticated
  with check (public.is_admin());
create policy "admin updates polls" on public.polls for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes polls" on public.polls for delete to authenticated
  using (public.is_admin());

create policy "admin reads responses" on public.responses for select to authenticated
  using (public.is_admin());
create policy "admin deletes responses" on public.responses for delete to authenticated
  using (public.is_admin());

-- Table grants (explicit)
revoke all on public.poll_admins, public.polls, public.responses from anon, authenticated;
grant select on public.poll_admins to authenticated;
grant select on public.polls to anon, authenticated;
grant insert, update, delete on public.polls to authenticated;
grant select, delete on public.responses to authenticated;

-- Function grants
revoke all on function public.is_admin(), public.claim_admin(), public.my_votes(uuid),
  public.submit_response(uuid, uuid, jsonb, jsonb), public.touch_updated_at() from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.claim_admin() to authenticated;
grant execute on function public.my_votes(uuid) to anon, authenticated;
grant execute on function public.submit_response(uuid, uuid, jsonb, jsonb) to anon, authenticated;

-- ============================================================
-- v2 migration (polls_v2), applied after the setup above.
-- Adds party, state, 2024 vote choice, write-ins, close dates,
-- answer types (single / multi / scale) and the proof-of-work bot check.
-- ============================================================

alter table public.responses
  add column party text check (party in ('republican','democrat','independent','other','none')),
  add column state text check (state in ('AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','non_us')),
  add column vote_2024_choice text check (vote_2024_choice in ('trump','harris','other','no_answer')),
  add column write_ins jsonb not null default '{}'::jsonb;

alter table public.polls add column closes_at timestamptz;

create function public.poll_is_open(p public.polls) returns boolean
language sql stable set search_path = '' as $$
  select p.status = 'open' and (p.closes_at is null or p.closes_at > now());
$$;

drop policy "anyone reads open polls" on public.polls;
create policy "anyone reads open polls" on public.polls for select to anon, authenticated
  using ((status = 'open' and (closes_at is null or closes_at > now())) or public.is_admin());

create table private.challenges (
  id uuid primary key default gen_random_uuid(),
  salt text not null,
  bits int not null,
  ip_hash text,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index challenges_created_idx on private.challenges (created_at);
create index challenges_ip_idx on private.challenges (ip_hash, created_at);
insert into private.config(key, value) values ('pow_bits', '18') on conflict (key) do nothing;

create function private.request_ip_hash() returns text
language plpgsql stable set search_path = '' as $$
declare v_headers json; v_ip text;
begin
  v_headers := nullif(current_setting('request.headers', true), '')::json;
  v_ip := coalesce(
    v_headers ->> 'cf-connecting-ip',
    nullif(trim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), ''),
    v_headers ->> 'x-real-ip');
  if v_ip is null then return null; end if;
  return encode(extensions.digest(v_ip || (select value from private.config where key = 'salt'), 'sha256'), 'hex');
end; $$;

create function private.leading_zero_bits(b bytea, n int) returns boolean
language plpgsql immutable set search_path = '' as $$
declare v_i int := 0; v_full int := n / 8; v_rest int := n % 8;
begin
  while v_i < v_full loop
    if get_byte(b, v_i) <> 0 then return false; end if;
    v_i := v_i + 1;
  end loop;
  if v_rest > 0 and (get_byte(b, v_full) >> (8 - v_rest)) <> 0 then return false; end if;
  return true;
end; $$;

create function public.get_challenge() returns json
language plpgsql volatile security definer set search_path = '' as $$
declare v_hash text := private.request_ip_hash(); v_row private.challenges;
begin
  delete from private.challenges where created_at < now() - interval '1 day';
  if v_hash is not null and (select count(*) from private.challenges
      where ip_hash = v_hash and created_at > now() - interval '1 hour') >= 300 then
    raise exception 'rate_limited';
  end if;
  insert into private.challenges (salt, bits, ip_hash)
  values (encode(extensions.gen_random_bytes(16), 'hex'),
          coalesce((select value::int from private.config where key = 'pow_bits'), 18), v_hash)
  returning * into v_row;
  return json_build_object('id', v_row.id, 'salt', v_row.salt, 'bits', v_row.bits);
end; $$;

drop function public.submit_response(uuid, uuid, jsonb, jsonb);

create function public.submit_response(
  p_poll_id uuid, p_voter_id uuid, p_profile jsonb, p_answers jsonb,
  p_write_ins jsonb, p_challenge uuid, p_nonce text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_poll public.polls;
  v_q jsonb;
  v_type text;
  v_ans jsonb;
  v_ids text[];
  v_id text;
  v_opt jsonb;
  v_clean jsonb := '{}'::jsonb;
  v_writes jsonb := '{}'::jsonb;
  v_text text;
  v_ch private.challenges;
  v_hash text;
  v_choice text;
begin
  if p_poll_id is null or p_voter_id is null then raise exception 'bad_request'; end if;

  select * into v_ch from private.challenges where id = p_challenge for update;
  if not found or v_ch.used_at is not null or v_ch.created_at < now() - interval '1 hour'
     or v_ch.created_at > now() - interval '3 seconds'
     or p_nonce is null or length(p_nonce) > 20
     or not private.leading_zero_bits(
          extensions.digest(v_ch.salt || ':' || p_voter_id::text || ':' || p_nonce, 'sha256'), v_ch.bits) then
    raise exception 'bot_check';
  end if;
  update private.challenges set used_at = now() where id = v_ch.id;

  select * into v_poll from public.polls where id = p_poll_id;
  if not found or not public.poll_is_open(v_poll) then raise exception 'poll_closed'; end if;

  if exists (select 1 from public.responses where poll_id = p_poll_id and voter_id = p_voter_id) then
    raise exception 'already_voted';
  end if;

  if coalesce(p_profile ->> 'party', '') = '' or coalesce(p_profile ->> 'state', '') = '' then
    raise exception 'bad_profile';
  end if;
  v_choice := case when p_profile ->> 'voted_2024' = 'yes' then p_profile ->> 'vote_2024_choice' end;
  if p_profile ->> 'voted_2024' = 'yes' and v_choice is null then raise exception 'bad_profile'; end if;

  for v_q in select * from jsonb_array_elements(v_poll.questions) loop
    v_type := coalesce(v_q ->> 'type', 'single');
    v_ans := p_answers -> (v_q ->> 'id');
    if v_ans is null then raise exception 'missing_answer'; end if;
    if v_type = 'multi' then
      if jsonb_typeof(v_ans) <> 'array' or jsonb_array_length(v_ans) = 0 then raise exception 'missing_answer'; end if;
      select array_agg(distinct x) into v_ids from jsonb_array_elements_text(v_ans) x;
      if array_length(v_ids, 1) <> jsonb_array_length(v_ans) then raise exception 'missing_answer'; end if;
      if (v_q ->> 'max') is not null and array_length(v_ids, 1) > (v_q ->> 'max')::int then raise exception 'missing_answer'; end if;
    else
      if jsonb_typeof(v_ans) <> 'string' then raise exception 'missing_answer'; end if;
      v_ids := array[v_ans #>> '{}'];
    end if;
    foreach v_id in array v_ids loop
      v_opt := null;
      select o into v_opt from jsonb_array_elements(v_q -> 'options') o where o ->> 'id' = v_id;
      if v_opt is null then raise exception 'missing_answer'; end if;
      if coalesce((v_opt ->> 'write_in')::boolean, false) then
        v_text := btrim(coalesce(p_write_ins ->> (v_q ->> 'id'), ''));
        if v_text = '' or length(v_text) > 200 then raise exception 'missing_write_in'; end if;
        v_writes := v_writes || jsonb_build_object(v_q ->> 'id', v_text);
      end if;
    end loop;
    v_clean := v_clean || jsonb_build_object(v_q ->> 'id', v_ans);
  end loop;

  v_hash := private.request_ip_hash();
  if v_hash is not null then
    if (select count(*) from public.responses where ip_hash = v_hash and created_at > now() - interval '1 hour') >= 60 then
      raise exception 'rate_limited';
    end if;
    if (select count(*) from public.responses where poll_id = p_poll_id and ip_hash = v_hash) >= v_poll.max_per_network then
      raise exception 'network_limit';
    end if;
  end if;

  insert into public.responses (poll_id, voter_id, ip_hash, gender, age_group, voted_2024, voted_2026, education,
                                party, state, vote_2024_choice, answers, write_ins)
  values (p_poll_id, p_voter_id, v_hash,
          p_profile ->> 'gender', p_profile ->> 'age_group', p_profile ->> 'voted_2024',
          p_profile ->> 'voted_2026', p_profile ->> 'education',
          p_profile ->> 'party', p_profile ->> 'state', v_choice, v_clean, v_writes);
  return 'ok';
exception
  when unique_violation then raise exception 'already_voted';
  when check_violation or not_null_violation then raise exception 'bad_profile';
end; $$;

revoke all on function public.submit_response(uuid, uuid, jsonb, jsonb, jsonb, uuid, text) from public, anon, authenticated;
grant execute on function public.submit_response(uuid, uuid, jsonb, jsonb, jsonb, uuid, text) to anon, authenticated;
revoke all on function public.get_challenge() from public, anon, authenticated;
grant execute on function public.get_challenge() to anon, authenticated;
revoke all on function public.poll_is_open(public.polls) from public, anon, authenticated;
revoke all on function private.request_ip_hash(), private.leading_zero_bits(bytea, int) from public, anon, authenticated;
