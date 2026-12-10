-- Tests for migration 0009 (8/8 passed against production after applying, inside a rolled-back transaction).
-- Run as:  begin;  <0009_review_writes_via_rpc_only.sql>;  <this file>;  rollback;
create temp table r9(ok boolean, name text);
do $t$ declare a1 uuid; t1 text; bid uuid; cid uuid; ok boolean; r json; n int;
begin
  insert into pp.accounts(username, pass_hash) values ('zz_bctest_9', 'x') returning id into a1; t1 := pp._new_session(a1);
  bid := ((public.bc_save(t1, 'books', '{"title":"B"}'))->0->>'id')::uuid;
  cid := ((public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid, 'name', 'C')))->0->>'id')::uuid;
  insert into r9 values (cid is not null, 'ordinary saves still work');
  begin perform public.bc_save(t1, 'memory', jsonb_build_object('concept_id', cid, 'stability', 999)); ok := false; exception when others then ok := true; end;
  insert into r9 values (ok and not exists (select 1 from bc.memory where concept_id = cid), 'direct memory write refused');
  begin perform public.bc_save(t1, 'reviews', jsonb_build_object('concept_id', cid, 'score', 1)); ok := false; exception when others then ok := true; end;
  insert into r9 values (ok, 'direct review write refused');
  begin perform public.bc_save(t1, 'teachbacks', jsonb_build_object('concept_id', cid, 'transcript', 'x')); ok := false; exception when others then ok := true; end;
  insert into r9 values (ok, 'direct teach-back write refused');
  r := public.bc_record_answer(t1, cid, 0.9, 2, false, 'teachback', '{}', 'k9-0000001', '{"teachback":{"transcript":"x y z"}}');
  insert into r9 values ((select count(*) from bc.reviews where concept_id = cid) = 1 and (select count(*) from bc.teachbacks where concept_id = cid) = 1, 'bc_record_answer still saves');
  begin perform public.bc_delete(t1, 'reviews', array[(r->'review'->>'id')::uuid]); ok := false; exception when others then ok := true; end;
  insert into r9 values (ok and (select count(*) from bc.reviews where concept_id = cid) = 1, 'deleting a review refused');
  n := public.bc_delete(t1, 'concepts', array[cid]);
  insert into r9 values (n = 1 and not exists (select 1 from bc.reviews where concept_id = cid), 'deleting the concept still removes its history');
  perform public.bc_delete_everything(t1, 'DELETE');
  insert into r9 values (not exists (select 1 from bc.books where account_id = a1), 'delete-everything still works');
end $t$;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, string_agg(name, ' | ') filter (where not ok) as failures from r9;
