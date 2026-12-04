-- Polls: let a voter look back at their own answers.
--
-- Run in the Supabase SQL Editor on project sethmitzel-polls.
--
-- my_answers(p_poll_id, p_voter_id) returns only that voter's own answers
-- for that poll ({ answers, write_ins, answered_at }), or null. It is the only way a
-- voter can read a response row — the responses table itself is still
-- readable only by the manager (row level security is unchanged).
--
-- The voter page also keeps a copy of your answers in your own browser
-- (localStorage), so the read-only view works even before this is applied
-- or on the computer you voted from. This function is what makes your
-- answers show up on a different computer.
create or replace function public.my_answers(p_poll_id uuid, p_voter_id uuid)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('answers', answers, 'write_ins', write_ins, 'answered_at', created_at)
  from public.responses
  where poll_id = p_poll_id and voter_id = p_voter_id
  limit 1;
$$;
revoke all on function public.my_answers(uuid, uuid) from public, anon, authenticated;
grant execute on function public.my_answers(uuid, uuid) to anon, authenticated;
