-- ============================================================================
-- Mortgage Planning Platform — Supabase migration 0004
-- Auth-failure audit log (security_events + log_auth_attempt()).
--
-- Follows the polls project's precedent (polls/mfa-enforcement.sql):
-- same table shape, same event names, same log function, same 180-day
-- pruning, same "only the function writes" rule. Adapted for this
-- product in exactly two ways:
--   1. Polls has ONE admin who reads all events. This product has many
--      users, so events carry user_id and RLS lets each user read ONLY
--      their own events (user_id = auth.uid()). There is no admin reader.
--      Events from anonymous attempts (failed sign-in with no session)
--      have user_id NULL and are readable by nobody through the API —
--      they are visible only to the database owner in the dashboard.
--   2. One extra event type: 'account_deleted' (account deletion is a
--      Phase 2 auth-UI action and is worth logging alongside the failures).
--
-- What this is NOT: it is not a general activity log and not a place for
-- mortgage data. Only auth attempts go here. Do not overbuild it.
-- ============================================================================

create table public.security_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- Owner of the event when known. NULL for anonymous attempts (no
  -- session existed to attribute). Set by log_auth_attempt() from
  -- auth.uid() at insert time — never supplied by the caller.
  user_id uuid references auth.users (id) on delete set null,
  event_type text not null check (event_type in (
    'signin_failed', 'signup', 'signup_failed',
    'password_reset_requested', 'mfa_failed', 'account_deleted')),
  email text not null default '' check (char_length(email) <= 320)
);

alter table public.security_events enable row level security;

-- A user reads only their own events. No INSERT / UPDATE / DELETE
-- policy: nobody writes directly — only log_auth_attempt() below can,
-- and it only inserts.
drop policy if exists "security_events_select_own" on public.security_events;
create policy "security_events_select_own" on public.security_events
  for select to authenticated
  using (user_id = auth.uid());

-- Polls precedent: revoke broad grants, grant only the read the policy
-- allows. The function below is SECURITY DEFINER, so it can still insert
-- despite the revoke.
revoke all on public.security_events from anon, authenticated;
grant select on public.security_events to authenticated;

-- ----------------------------------------------------------------------------
-- log_auth_attempt(p_email, p_event)
-- Called by the app's auth UI on sign-in failure, sign-up (success and
-- failure), password-reset request, MFA failure, and account deletion.
-- Inserts one row and prunes events older than 180 days. Unknown event
-- types are silently ignored (a typo must not break sign-in).
-- ----------------------------------------------------------------------------
create or replace function public.log_auth_attempt(p_email text, p_event text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_event not in ('signin_failed', 'signup', 'signup_failed',
                     'password_reset_requested', 'mfa_failed',
                     'account_deleted') then
    return;
  end if;
  insert into public.security_events (user_id, event_type, email)
  values (auth.uid(), p_event, left(coalesce(p_email, ''), 320));
  -- Keep the table small: drop events older than 180 days.
  delete from public.security_events where created_at < now() - interval '180 days';
end; $$;

revoke all on function public.log_auth_attempt(text, text) from public, anon, authenticated;
grant execute on function public.log_auth_attempt(text, text) to anon, authenticated;
