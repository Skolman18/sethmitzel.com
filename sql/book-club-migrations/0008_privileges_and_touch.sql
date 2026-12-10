-- Book Club migration 0008 — applied as "book_club_0008_privileges_and_touch" (+ "0008b" below).
-- Found by the database test suite:
--  * updated_at used now() (frozen per transaction); clock_timestamp() makes stale-edit detection reliable.
--  * helper functions created in the private bc schema picked up PostgreSQL's default PUBLIC execute grant.
--    (They were not reachable — anon has no USAGE on schema bc — but they are now explicitly locked.)
create or replace function bc._touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
revoke execute on all functions in schema bc from public, anon, authenticated;
alter default privileges in schema bc revoke execute on functions from public;
grant execute on function public.bc_list(text,text,jsonb,int), public.bc_save(text,text,jsonb), public.bc_delete(text,text,uuid[]),
  public.bc_snapshot(text), public.bc_save_prefs(text,jsonb), public.bc_export(text), public.bc_delete_everything(text,text),
  public.bc_page_text(text,uuid,uuid), public.bc_record_review(text, uuid, numeric, int, boolean, text, jsonb, text), public.bc_introduce(text, uuid[]),
  public.bc_record_answer(text, uuid, numeric, int, boolean, text, jsonb, text, jsonb), public.bc_start_quiz(text, text, text, uuid, uuid, uuid[]) to anon, authenticated;

-- 0008b: an intermediate statement briefly changed the public schema's default function privileges;
-- this restores PostgreSQL's default so the site's other tools are unaffected.
alter default privileges in schema public grant execute on functions to public;
