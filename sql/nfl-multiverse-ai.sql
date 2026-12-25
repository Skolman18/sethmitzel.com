-- Call limits for the NFL Multiverse AI box (Edge Function "nfl-multiverse-ai").
-- Holds counts only: an hour, a scrambled visitor id and a number. No text is stored.
create table if not exists public.mv_ai_usage (
  hour timestamptz not null,
  who text not null,
  n integer not null default 0,
  primary key (hour, who)
);
alter table public.mv_ai_usage enable row level security;
revoke all on public.mv_ai_usage from anon, authenticated;

create or replace function public.mv_ai_gate(p_who text, p_hour integer, p_day integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hour timestamptz := date_trunc('hour', now());
  v_mine integer;
  v_all integer;
begin
  -- One caller at a time, so parallel requests can't slip past the daily cap.
  perform pg_advisory_xact_lock(hashtext('mv_ai_gate'));
  delete from public.mv_ai_usage where hour < now() - interval '2 days';
  select coalesce(sum(n), 0) into v_all from public.mv_ai_usage where hour > now() - interval '24 hours';
  select coalesce(sum(n), 0) into v_mine from public.mv_ai_usage where hour = v_hour and who = p_who;
  if v_all >= p_day or v_mine >= p_hour then
    return false;
  end if;
  insert into public.mv_ai_usage (hour, who, n) values (v_hour, left(p_who, 64), 1)
  on conflict (hour, who) do update set n = public.mv_ai_usage.n + 1;
  return true;
end;
$$;
revoke all on function public.mv_ai_gate(text, integer, integer) from public, anon, authenticated;
grant execute on function public.mv_ai_gate(text, integer, integer) to service_role;
