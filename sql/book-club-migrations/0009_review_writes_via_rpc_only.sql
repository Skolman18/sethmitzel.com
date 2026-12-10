-- Book Club 0009 — close the old direct-write path for review history (applied 2026-12-10 as "book_club_0009_review_writes_via_rpc_only")
--
-- Apply ONLY after the new frontend (the one that saves answers through bc_record_answer) is live on
-- sethmitzel.com. The frontend live before that writes memory/reviews/teachbacks/quiz_responses directly
-- through bc_save; applying this first would make its answers fail to save.
--
-- What it does: bc_save refuses rows for memory, reviews, teachbacks and quiz_responses, and bc_delete
-- refuses to delete reviews/memory, so scheduling state can only change through the atomic, account-checked
-- bc_record_answer / bc_introduce functions. No data is changed or deleted. Reads (snapshot, list, export)
-- are unaffected, and "Delete everything" (bc_delete_everything) still works.
--
-- Rollback: re-run section 7 (bc_save) of 0007_sources_integrity.sql and the bc_delete definition in
-- sql/book-club.sql. Both are plain `create or replace function`, no data involved.

create or replace function public.bc_save(p_token text, p_table text, p_rows jsonb)
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token); rw jsonb; sets text; pk text; out jsonb := '[]'; res jsonb; given text; expect timestamptz; cur timestamptz;
begin
  if not p_table = any(bc._tables()) then raise exception 'Unknown table'; end if;
  if p_table in ('memory', 'reviews', 'teachbacks', 'quiz_responses') then
    raise exception 'Answers and review history are saved through bc_record_answer only. Reload the page to get the latest version of Book Club.';
  end if;
  if jsonb_typeof(p_rows) <> 'array' then p_rows := jsonb_build_array(p_rows); end if;
  if jsonb_array_length(p_rows) > 500 then raise exception 'Too many rows at once'; end if;
  if octet_length(p_rows::text) > 2000000 then raise exception 'Too much data at once.'; end if;
  pk := case when p_table = 'memory' then 'concept_id' else 'id' end;
  for rw in select * from jsonb_array_elements(p_rows) loop
    if jsonb_typeof(rw) <> 'object' then raise exception 'Invalid row'; end if;
    if octet_length(rw::text) > 200000 then raise exception 'A record is too large.'; end if;
    expect := nullif(rw->>'_expect_updated_at', '')::timestamptz;
    rw := (rw - 'account_id' - 'created_at' - 'updated_at' - 'citation_status' - '_expect_updated_at') || jsonb_build_object('account_id', acc);
    if p_table <> 'memory' and (rw->>'id') is null then rw := rw || jsonb_build_object('id', gen_random_uuid()); end if;
    if expect is not null then
      execute format('select updated_at from bc.%I where %I = $1 and account_id = $2', p_table, pk) into cur using (rw->>pk)::uuid, acc;
      if cur is not null and cur > expect + interval '1 millisecond' then
        raise exception 'This was changed somewhere else since you opened it. Reload to see the latest version.';
      end if;
    end if;
    perform bc._check_refs(acc, rw);
    select string_agg(format('%1$I = excluded.%1$I', c.column_name), ',') into sets
      from information_schema.columns c where c.table_schema = 'bc' and c.table_name = p_table and rw ? c.column_name and c.column_name <> pk;
    given := (select string_agg(quote_ident(c.column_name), ',') from information_schema.columns c
               where c.table_schema = 'bc' and c.table_name = p_table and rw ? c.column_name);
    execute format('insert into bc.%1$I as t (%2$s) select %2$s from jsonb_populate_record(null::bc.%1$I, $1)
                    on conflict (%3$I) do update set %4$s where t.account_id = $2 returning to_jsonb(t)',
                   p_table, given, pk, coalesce(sets, 'account_id = excluded.account_id'))
      into res using rw, acc;
    if res is null then raise exception 'Not found'; end if;
    out := out || jsonb_build_array(res - 'account_id');
  end loop;
  return out;
end $$;

create or replace function public.bc_delete(p_token text, p_table text, p_ids uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token); n int;
begin
  if not p_table = any(bc._tables()) then raise exception 'Unknown table'; end if;
  if p_table in ('memory', 'reviews') then raise exception 'Review history can''t be deleted one record at a time. Delete the concept instead.'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 500 then raise exception 'Too many at once'; end if;
  execute format('delete from bc.%I where account_id = $1 and %I = any($2)', p_table, case when p_table='memory' then 'concept_id' else 'id' end)
    using acc, p_ids;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.bc_save(text, text, jsonb), public.bc_delete(text, text, uuid[]) from public;
grant execute on function public.bc_save(text, text, jsonb), public.bc_delete(text, text, uuid[]) to anon, authenticated;
