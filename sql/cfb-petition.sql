-- College Football Reform Plan — petition backend.
-- Applied to Supabase project sethmitzel-polls as migration "cfb_petition".
--
-- Design:
--   * Signatures live in the PRIVATE schema, which the API cannot reach.
--     Nobody (signed in or not) can select from the table directly.
--   * The public page calls only two functions:
--       cfb_sign(...)            add a signature (validated + bot-checked here)
--       cfb_stats()              total signatures and number of ZIP codes
--     plus cfb_request_removal(...) for the privacy-page removal form.
--   * Every admin function requires the polls manager account (public.is_admin())
--     signed in with the authenticator-app code (JWT aal = aal2).
--   * Duplicates: one signature per normalized email, enforced by a unique index.
--   * Bot check: the same proof-of-work challenge the polls use
--     (public.get_challenge / private.challenges). The puzzle is
--     sha256(salt || ':' || challenge_id || ':' || nonce) with N leading zero bits,
--     and the challenge must be at least 3 seconds old and unused.
--   * The connection address is never stored — only a salted hash, used for
--     rate limits and the "many signatures from one connection" flag.

create table if not exists private.cfb_signatures (
  id bigint generated always as identity primary key,
  first_name text not null,
  last_name text not null,
  email text not null,
  email_norm text not null,
  zip text not null check (zip ~ '^[0-9]{5}$'),
  consent_at timestamptz not null,
  followup_ok boolean not null default false,
  ip_hash text,
  flagged boolean not null default false,
  flag_reason text,
  created_at timestamptz not null default now()
);
create unique index if not exists cfb_signatures_email_norm_key on private.cfb_signatures (email_norm);
create index if not exists cfb_signatures_created_idx on private.cfb_signatures (created_at);
create index if not exists cfb_signatures_zip_idx on private.cfb_signatures (zip);
create index if not exists cfb_signatures_ip_idx on private.cfb_signatures (ip_hash, created_at);

create table if not exists private.cfb_removal_requests (
  id bigint generated always as identity primary key,
  email_norm text not null,
  note text not null default '',
  ip_hash text,
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  outcome text
);
create index if not exists cfb_removal_ip_idx on private.cfb_removal_requests (ip_hash, created_at);

-- Email normalization: trim + lowercase, drop a "+tag", and for Gmail drop dots.
-- (So jane.doe+cfb@gmail.com and janedoe@gmail.com count as one signer.)
create or replace function private.cfb_norm_email(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := lower(trim(coalesce(p, ''))); v_local text; v_domain text;
begin
  if position('@' in v) = 0 then return v; end if;
  v_local := split_part(v, '@', 1);
  v_domain := split_part(v, '@', 2);
  v_local := split_part(v_local, '+', 1);
  if v_domain in ('gmail.com', 'googlemail.com') then
    v_local := replace(v_local, '.', '');
    v_domain := 'gmail.com';
  end if;
  return v_local || '@' || v_domain;
end; $$;

create or replace function private.cfb_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin() and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

create or replace function private.cfb_check_pow(p_challenge uuid, p_nonce text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ch private.challenges;
begin
  select * into v_ch from private.challenges where id = p_challenge for update;
  if not found or v_ch.used_at is not null or v_ch.created_at < now() - interval '1 hour'
     or v_ch.created_at > now() - interval '3 seconds'
     or p_nonce is null or length(p_nonce) > 20 or p_nonce !~ '^[0-9]+$'
     or not private.leading_zero_bits(
          extensions.digest(v_ch.salt || ':' || p_challenge::text || ':' || p_nonce, 'sha256'), v_ch.bits) then
    raise exception 'bot_check';
  end if;
  update private.challenges set used_at = now() where id = v_ch.id;
end; $$;

-- ---------------------------------------------------------------- public

create or replace function public.cfb_sign(
  p_first text, p_last text, p_email text, p_zip text,
  p_consent boolean, p_followup boolean,
  p_challenge uuid, p_nonce text, p_hp text default ''
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_first text := regexp_replace(trim(coalesce(p_first, '')), '\s+', ' ', 'g');
  v_last  text := regexp_replace(trim(coalesce(p_last, '')), '\s+', ' ', 'g');
  v_email text := lower(trim(coalesce(p_email, '')));
  v_zip   text := trim(coalesce(p_zip, ''));
  v_norm  text;
  v_hash  text := private.request_ip_hash();
  v_flag  boolean := false;
  v_reason text := null;
begin
  -- Honeypot: a hidden field people never see. Bots that fill it are told "ok"
  -- and nothing is stored.
  if coalesce(p_hp, '') <> '' then return 'ok'; end if;

  if p_consent is distinct from true then raise exception 'consent_required'; end if;
  if char_length(v_first) < 1 or char_length(v_first) > 60
     or v_first !~ '^[[:alpha:]][[:alpha:] .''’-]*$' then raise exception 'bad_first'; end if;
  if char_length(v_last) < 1 or char_length(v_last) > 60
     or v_last !~ '^[[:alpha:]][[:alpha:] .''’-]*$' then raise exception 'bad_last'; end if;
  if char_length(v_email) > 254
     or v_email !~ '^[a-z0-9._%+''-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$' then raise exception 'bad_email'; end if;
  if v_zip ~ '^[0-9]{5}-[0-9]{4}$' then v_zip := left(v_zip, 5); end if;
  if v_zip !~ '^[0-9]{5}$' or v_zip = '00000' then raise exception 'bad_zip'; end if;

  perform private.cfb_check_pow(p_challenge, p_nonce);

  if v_hash is not null and (select count(*) from private.cfb_signatures
      where ip_hash = v_hash and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate_limited';
  end if;

  v_norm := private.cfb_norm_email(v_email);
  if exists (select 1 from private.cfb_signatures where email_norm = v_norm) then
    raise exception 'already_signed';
  end if;

  -- Flags for the administrator to review (the signature still counts until removed).
  if v_hash is not null and (select count(*) from private.cfb_signatures
      where ip_hash = v_hash and created_at > now() - interval '24 hours') >= 4 then
    v_flag := true; v_reason := 'Several signatures from one connection in 24 hours';
  elsif exists (select 1 from private.cfb_signatures
      where lower(first_name) = lower(v_first) and lower(last_name) = lower(v_last) and zip = v_zip) then
    v_flag := true; v_reason := 'Same name and ZIP as another signature (different email)';
  end if;

  begin
    insert into private.cfb_signatures (first_name, last_name, email, email_norm, zip, consent_at, followup_ok, ip_hash, flagged, flag_reason)
    values (v_first, v_last, v_email, v_norm, v_zip, now(), coalesce(p_followup, false), v_hash, v_flag, v_reason);
  exception when unique_violation then
    raise exception 'already_signed';
  end;
  return 'ok';
end; $$;

create or replace function public.cfb_stats() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'total', (select count(*) from private.cfb_signatures),
    'zips', (select count(distinct zip) from private.cfb_signatures),
    'as_of', now());
$$;

-- Removal request (privacy page). Always answers "ok" so it can't be used to
-- find out whether an email signed.
create or replace function public.cfb_request_removal(
  p_email text, p_note text, p_challenge uuid, p_nonce text
) returns text
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(trim(coalesce(p_email, ''))); v_hash text := private.request_ip_hash();
begin
  if char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad_email'; end if;
  perform private.cfb_check_pow(p_challenge, p_nonce);
  if v_hash is not null and (select count(*) from private.cfb_removal_requests
      where ip_hash = v_hash and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited';
  end if;
  insert into private.cfb_removal_requests (email_norm, note, ip_hash)
  values (private.cfb_norm_email(v_email), left(coalesce(p_note, ''), 500), v_hash);
  return 'ok';
end; $$;

-- ---------------------------------------------------------------- admin

create or replace function public.cfb_admin_check() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.cfb_is_admin();
$$;

create or replace function public.cfb_admin_summary() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.cfb_is_admin() then raise exception 'not_authorized'; end if;
  return json_build_object(
    'total', (select count(*) from private.cfb_signatures),
    'zips', (select count(distinct zip) from private.cfb_signatures),
    'flagged', (select count(*) from private.cfb_signatures where flagged),
    'followup', (select count(*) from private.cfb_signatures where followup_ok),
    'last24', (select count(*) from private.cfb_signatures where created_at > now() - interval '24 hours'),
    'pending_removals', (select count(*) from private.cfb_removal_requests where handled_at is null),
    'by_day', coalesce((select json_agg(json_build_object('day', d, 'n', n) order by d) from (
        select (created_at at time zone 'America/Chicago')::date d, count(*) n
        from private.cfb_signatures where created_at > now() - interval '60 days' group by 1) x), '[]'::json),
    'top_zips', coalesce((select json_agg(json_build_object('zip', zip, 'n', n) order by n desc, zip) from (
        select zip, count(*) n from private.cfb_signatures group by zip order by count(*) desc, zip limit 10) z), '[]'::json),
    'top_zip3', coalesce((select json_agg(json_build_object('zip3', z3, 'n', n) order by n desc, z3) from (
        select left(zip, 3) z3, count(*) n from private.cfb_signatures group by 1 order by count(*) desc, 1 limit 10) z), '[]'::json)
  );
end; $$;

create or replace function public.cfb_admin_list(
  p_q text default '', p_zip text default '', p_from date default null, p_to date default null,
  p_flagged boolean default false, p_limit int default 100, p_offset int default 0
) returns json
language plpgsql stable security definer set search_path = '' as $$
declare v_q text := '%' || lower(trim(coalesce(p_q, ''))) || '%'; v_zip text := trim(coalesce(p_zip, ''));
begin
  if not private.cfb_is_admin() then raise exception 'not_authorized'; end if;
  return (
    with f as (
      select * from private.cfb_signatures s
      where (v_q = '%%' or lower(s.first_name || ' ' || s.last_name) like v_q or s.email like v_q)
        and (v_zip = '' or s.zip like v_zip || '%')
        and (p_from is null or (s.created_at at time zone 'America/Chicago')::date >= p_from)
        and (p_to is null or (s.created_at at time zone 'America/Chicago')::date <= p_to)
        and (not coalesce(p_flagged, false) or s.flagged)
    )
    select json_build_object(
      'total', (select count(*) from f),
      'rows', coalesce((select json_agg(r order by r.created_at desc) from (
        select id, first_name, last_name, email, zip, followup_ok, flagged, flag_reason, created_at
        from f order by created_at desc
        limit least(greatest(coalesce(p_limit, 100), 1), 50000) offset greatest(coalesce(p_offset, 0), 0)) r), '[]'::json))
  );
end; $$;

create or replace function public.cfb_admin_delete(p_ids bigint[]) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int; v_emails text[];
begin
  if not private.cfb_is_admin() then raise exception 'not_authorized'; end if;
  select array_agg(email_norm) into v_emails from private.cfb_signatures where id = any(p_ids);
  delete from private.cfb_signatures where id = any(p_ids);
  get diagnostics v_n = row_count;
  update private.cfb_removal_requests set handled_at = now(), outcome = 'removed'
   where handled_at is null and email_norm = any(coalesce(v_emails, '{}'));
  return v_n;
end; $$;

create or replace function public.cfb_admin_set_flag(p_id bigint, p_flagged boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.cfb_is_admin() then raise exception 'not_authorized'; end if;
  update private.cfb_signatures
     set flagged = p_flagged, flag_reason = case when p_flagged then coalesce(flag_reason, 'Flagged by administrator') else null end
   where id = p_id;
end; $$;

create or replace function public.cfb_admin_removals() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.cfb_is_admin() then raise exception 'not_authorized'; end if;
  return coalesce((select json_agg(x order by x.created_at) from (
    select r.id, r.email_norm, r.note, r.created_at,
           (select json_agg(json_build_object('id', s.id, 'name', s.first_name || ' ' || s.last_name, 'zip', s.zip))
              from private.cfb_signatures s where s.email_norm = r.email_norm) as matches
    from private.cfb_removal_requests r where r.handled_at is null) x), '[]'::json);
end; $$;

create or replace function public.cfb_admin_close_removal(p_id bigint, p_remove boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_norm text;
begin
  if not private.cfb_is_admin() then raise exception 'not_authorized'; end if;
  select email_norm into v_norm from private.cfb_removal_requests where id = p_id;
  if p_remove then delete from private.cfb_signatures where email_norm = v_norm; end if;
  update private.cfb_removal_requests set handled_at = now(), outcome = case when p_remove then 'removed' else 'dismissed' end
   where id = p_id;
end; $$;

-- ---------------------------------------------------------------- grants

revoke all on table private.cfb_signatures, private.cfb_removal_requests from public, anon, authenticated;
revoke all on function private.cfb_norm_email(text), private.cfb_is_admin(), private.cfb_check_pow(uuid, text)
  from public, anon, authenticated;

revoke all on function public.cfb_sign(text, text, text, text, boolean, boolean, uuid, text, text) from public;
revoke all on function public.cfb_stats() from public;
revoke all on function public.cfb_request_removal(text, text, uuid, text) from public;
grant execute on function public.cfb_sign(text, text, text, text, boolean, boolean, uuid, text, text) to anon, authenticated;
grant execute on function public.cfb_stats() to anon, authenticated;
grant execute on function public.cfb_request_removal(text, text, uuid, text) to anon, authenticated;

revoke all on function public.cfb_admin_check(), public.cfb_admin_summary(),
  public.cfb_admin_list(text, text, date, date, boolean, int, int), public.cfb_admin_delete(bigint[]),
  public.cfb_admin_set_flag(bigint, boolean), public.cfb_admin_removals(), public.cfb_admin_close_removal(bigint, boolean)
  from public, anon;
grant execute on function public.cfb_admin_check(), public.cfb_admin_summary(),
  public.cfb_admin_list(text, text, date, date, boolean, int, int), public.cfb_admin_delete(bigint[]),
  public.cfb_admin_set_flag(bigint, boolean), public.cfb_admin_removals(), public.cfb_admin_close_removal(bigint, boolean)
  to authenticated;
