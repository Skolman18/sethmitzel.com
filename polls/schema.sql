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
