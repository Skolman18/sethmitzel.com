-- Polls: enforce two-factor sign-in for the manager.
--
-- Apply AFTER turning on MFA in the Supabase dashboard
-- (Authentication > Multi-Factor Authentication > TOTP on).
-- Run in the Supabase SQL Editor on project sethmitzel-polls.
--
-- What this does:
--   1. Admin database access now requires AAL2 — a session where the
--      password was entered but the authenticator code was NOT verified
--      can no longer read responses, read draft/closed polls, or change
--      polls, even if someone bypasses the manager page's JavaScript.
--   2. admin_exists(): lets the sign-in page hide the "create the manager
--      account" link once a manager exists, so there is no public way to
--      make another account. Returns only true/false, no emails.
--   3. security_events + log_auth_attempt(): every sign-in failure, signup
--      attempt and password-reset request is recorded with the email that
--      was tried. Only the manager (AAL2) can read the table; nobody can
--      write to it directly — only the log function can, and it only inserts.
--      This is where "someone created an account, we have their email"
--      lives: signups are also in Supabase Auth > Users, and attempts
--      show up here in the manager dashboard under "Sign-in activity".
--   4. Voters are unchanged: they need no account and no email to vote.
--      Anonymous voting still works exactly as before.

-- 1. AAL2 admin check
create or replace function public.is_admin_aal2() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin()
     and (auth.jwt() ->> 'aal') = 'aal2';
$$;

-- Replace the admin branches of the polls/responses policies so they
-- require AAL2. Open polls (not past their close date) stay readable by anyone.
drop policy if exists "anyone reads open polls" on public.polls;
create policy "anyone reads open polls" on public.polls for select to anon, authenticated
  using ((status = 'open' and (closes_at is null or closes_at > now())) or public.is_admin_aal2());

drop policy if exists "admin inserts polls" on public.polls;
create policy "admin inserts polls" on public.polls for insert to authenticated
  with check (public.is_admin_aal2());

drop policy if exists "admin updates polls" on public.polls;
create policy "admin updates polls" on public.polls for update to authenticated
  using (public.is_admin_aal2()) with check (public.is_admin_aal2());

drop policy if exists "admin deletes polls" on public.polls;
create policy "admin deletes polls" on public.polls for delete to authenticated
  using (public.is_admin_aal2());

drop policy if exists "admin reads responses" on public.responses;
create policy "admin reads responses" on public.responses for select to authenticated
  using (public.is_admin_aal2());

drop policy if exists "admin deletes responses" on public.responses;
create policy "admin deletes responses" on public.responses for delete to authenticated
  using (public.is_admin_aal2());

revoke all on function public.is_admin_aal2() from public, anon, authenticated;
grant execute on function public.is_admin_aal2() to anon, authenticated;

-- 2. Does a manager account exist yet? (sign-in page hides signup if yes)
create or replace function public.admin_exists() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.poll_admins);
$$;
revoke all on function public.admin_exists() from public, anon, authenticated;
grant execute on function public.admin_exists() to anon, authenticated;

-- 3. Sign-in activity log
create table if not exists public.security_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event_type text not null check (event_type in (
    'signin_failed', 'signup', 'signup_failed',
    'password_reset_requested', 'mfa_failed')),
  email text not null default '' check (char_length(email) <= 320)
);
alter table public.security_events enable row level security;
drop policy if exists "admin reads security events" on public.security_events;
create policy "admin reads security events" on public.security_events for select to authenticated
  using (public.is_admin_aal2());
-- No insert/update/delete policy: only the function below can write.
revoke all on public.security_events from anon, authenticated;
grant select on public.security_events to authenticated;

create or replace function public.log_auth_attempt(p_email text, p_event text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_event not in ('signin_failed', 'signup', 'signup_failed',
                     'password_reset_requested', 'mfa_failed') then
    return;
  end if;
  insert into public.security_events (event_type, email)
  values (p_event, left(coalesce(p_email, ''), 320));
  -- Keep the table small: drop events older than 180 days.
  delete from public.security_events where created_at < now() - interval '180 days';
end; $$;
revoke all on function public.log_auth_attempt(text, text) from public, anon, authenticated;
grant execute on function public.log_auth_attempt(text, text) to anon, authenticated;
