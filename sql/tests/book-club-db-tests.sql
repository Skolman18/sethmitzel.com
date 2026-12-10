-- Book Club database tests. Run inside a transaction that is rolled back:
--   begin;  <this file>;  -- read the results;  rollback;
-- Creates throwaway accounts, exercises every bc_* function, and records PASS/FAIL rows in bc_test_log.
create temp table if not exists bc_test_log(n serial, ok boolean, name text, detail text);
create or replace function pg_temp.t(ok boolean, name text, detail text default null) returns void language sql as
  $$ insert into bc_test_log(ok, name, detail) values (coalesce(ok, false), name, detail) $$;

-- 1. FSRS-6 in SQL matches the reference vectors (generated from ts-fsrs)
do $t$ declare v jsonb := '[[0,0,0,3,2.3065,2.11810397,null],[2.3065,2.11810397,8,2,14.61215456,4.75285849,0.79574728],[14.61215456,4.75285849,13,4,68.749103,2.98473668,0.90782851],[68.749103,2.98473668,90,3,245.5372458,2.97698031,0.88045519],[245.5372458,2.97698031,0,4,308.98654388,1,1],[320.22655979,1,400,1,6.39542514,7.02698957,0.8840051],[6.39542514,7.02698957,3,1,1.0002132,9.00802006,0.94332844],[0,0,0,1,0.212,6.4133,null],[0.14881558,8.80630447,90,4,3.67962604,8.39265542,0.37350343],[3.67962604,8.39265542,0,3,3.67962604,8.37949113,1],[3.67962604,8.37949113,5,3,8.84457286,8.36634001,0.87759186],[0.84386896,9.80387369,0,1,0.30297288,9.92076299,1],[437.98966921,6.00336144,90,2,507.76773191,7.33207345,0.97209703],[0,0,0,2,1.2931,5.11217071,null],[0,0,0,4,8.2956,1,null],[6.43066116,9.67975321,0,2,6.43066116,9.77263363,1]]'::jsonb; m jsonb := '[[0.75,5.56954625],[0.8,3.3159598],[0.85,1.90642614],[0.9,1],[0.95,0.40255869],[0.97,0.22276844]]'::jsonb; e jsonb; bad int := 0; o record; badm int := 0; badr int := 0;
begin
  -- [s, d, t, g, expected S, expected D, expected R] — a diverse sample of the 320 reference transitions the JS tests check
  for e in select * from jsonb_array_elements(v) loop
    select * into o from bc._fsrs_next((e->>0)::float8, (e->>1)::float8, (e->>2)::int, (e->>3)::int);
    if abs(o.s - (e->>4)::float8) > 1e-6 or abs(o.d - (e->>5)::float8) > 1e-6 then bad := bad + 1; end if;
    if e->>6 is not null and abs(bc._fsrs_r((e->>2)::float8, (e->>0)::float8) - (e->>6)::float8) > 1e-8 then badr := badr + 1; end if;
  end loop;
  for e in select * from jsonb_array_elements(m) loop
    if abs(bc._fsrs_ivl_mod((e->>0)::float8) - (e->>1)::float8) > 1e-7 then badm := badm + 1; end if;
  end loop;
  perform pg_temp.t(bad = 0, 'SQL FSRS-6 state transitions match ts-fsrs', bad || ' mismatches of ' || jsonb_array_length(v));
  perform pg_temp.t(badr = 0, 'SQL retrievability matches ts-fsrs', badr || ' mismatches');
  perform pg_temp.t(badm = 0, 'SQL interval modifier matches ts-fsrs', badm || ' mismatches');
  perform pg_temp.t(bc._rating(0.2, 3, false) = 1 and bc._rating(1, 1, false) = 2 and bc._rating(1, 3, true) = 2 and bc._rating(0.85, 2, false) = 3 and bc._rating(1, 3, false) = 4, 'SQL rating mapping matches JS policy');
  perform pg_temp.t(bc._lday('2026-12-10T10:30:00Z', 'America/Chicago') - bc._lday('2026-12-10T09:30:00Z', 'America/Chicago') = 1, 'learning day starts 4 a.m. local');
  perform pg_temp.t(bc._day_start('2026-12-10T18:00:00Z', 3, 'America/Chicago') = '2026-12-13T10:00:00Z'::timestamptz, 'due lands on 4 a.m. local');
  perform pg_temp.t(bc._day_start('2027-03-13T18:00:00Z', 2, 'America/Chicago') = '2027-03-15T09:00:00Z'::timestamptz, 'due correct across DST');
end $t$;

-- 2. Accounts, ownership, atomic reviews
do $t$
declare a1 uuid; a2 uuid; t1 text; t2 text; b jsonb; bid uuid; cid uuid; cid2 uuid; r json; r2 json; n int; ok boolean; m record; e text;
begin
  insert into pp.accounts(username, pass_hash) values ('zz_bctest_a', 'x') returning id into a1;
  insert into pp.accounts(username, pass_hash) values ('zz_bctest_b', 'x') returning id into a2;
  t1 := pp._new_session(a1); t2 := pp._new_session(a2);
  insert into bc.prefs(account_id, data) values (a1, '{"tz":"America/Chicago","retention":0.9}');

  b := public.bc_save(t1, 'books', '{"title":"Test Book","authors":["A"]}')::jsonb; bid := (b->0->>'id')::uuid;
  perform pg_temp.t(bid is not null, 'create book');
  perform pg_temp.t(json_array_length(public.bc_list(t1, 'books')) = 1 and json_array_length(public.bc_list(t2, 'books')) = 0, 'books are private to their account');
  perform public.bc_save(t1, 'chapters', jsonb_build_object('book_id', bid, 'title', 'Ch 1', 'ord', 0, 'start_page', 1, 'end_page', 20));
  perform pg_temp.t((select count(*) from bc.chapters where book_id = bid) = 1, 'save chapter');
  perform public.bc_save(t1, 'pages', jsonb_build_object('book_id', bid, 'page_number', 5, 'body', 'Replacement fertility is about 2.1 children per woman.', 'verified', true));
  perform pg_temp.t(json_array_length(public.bc_page_text(t1, bid)) = 1 and json_array_length(public.bc_page_text(t2, bid)) = 0, 'page text saved and private');
  r := public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid, 'name', 'Replacement fertility')); cid := (r->0->>'id')::uuid;
  r := public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid, 'name', 'TFR')); cid2 := (r->0->>'id')::uuid;
  perform public.bc_save(t1, 'questions', jsonb_build_object('concept_id', cid, 'type', 'short', 'prompt', 'What is it?', 'answer', '2.1'));
  perform pg_temp.t((select count(*) from bc.questions where concept_id = cid) = 1, 'save question');

  -- atomic review
  r := public.bc_record_review(t1, cid, 0.9, 2, false, 'review', '{"qid":"x"}', 'key-0000001');
  perform pg_temp.t((r->>'duplicate')::boolean = false and (r->'review'->>'rating')::int = 3, 'record review returns review + rating');
  select * into m from bc.memory where concept_id = cid;
  perform pg_temp.t(m.scheduler = 'fsrs-6' and abs(m.stability - 2.3065) < 1e-6 and m.reps = 1, 'memory updated with FSRS-6 initial stability');
  perform pg_temp.t((select count(*) from bc.reviews where concept_id = cid) = 1, 'exactly one review row');
  perform pg_temp.t(m.due_at = (r->'review'->>'due_after')::timestamptz, 'memory due date equals the review''s recorded due date');
  r2 := public.bc_record_review(t1, cid, 0.9, 2, false, 'review', '{"qid":"x"}', 'key-0000001');
  perform pg_temp.t((r2->>'duplicate')::boolean and (select count(*) from bc.reviews where concept_id = cid) = 1 and (select reps from bc.memory where concept_id = cid) = 1, 'retry with same key is not double-counted');
  r := public.bc_record_review(t1, cid, 0.0, 3, false, 'review', '{}', 'key-0000002');
  perform pg_temp.t((r->'review'->>'rating')::int = 1 and (select due_at from bc.memory where concept_id = cid) <= now() + interval '11 minutes', 'miss → back in 10 minutes');

  -- rollback: invalid input leaves nothing behind
  n := (select count(*) from bc.reviews);
  begin perform public.bc_record_review(t1, cid, 1.5, 2); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok and n = (select count(*) from bc.reviews), 'score > 1 rejected, nothing written');
  begin perform public.bc_record_review(t1, cid, 0.5, 9); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'confidence 9 rejected');
  begin perform public.bc_record_review(t1, cid, 0.5, 2, false, 'mastered'); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'unknown review type rejected');
  begin perform public.bc_record_review(t1, cid, 0.5, 2, false, 'review', ('{"x":"' || repeat('a', 5000) || '"}')::jsonb); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'oversized detail rejected');

  -- security: other account
  begin perform public.bc_record_review(t2, cid, 1, 3); ok := false; exception when others then ok := true; e := sqlerrm; end;
  perform pg_temp.t(ok and (select count(*) from bc.reviews where account_id = a2) = 0, 'cannot record a review on another account''s concept', e);
  begin perform public.bc_record_review('not-a-token', cid, 1, 3); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'no session → rejected');
  begin perform public.bc_introduce(t2, array[cid]); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'cannot introduce another account''s concept');
  begin perform public.bc_save(t2, 'books', jsonb_build_object('id', bid, 'title', 'HACKED')); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok and (select title from bc.books where id = bid) = 'Test Book', 'cannot overwrite another account''s book');
  begin perform public.bc_save(t2, 'concepts', jsonb_build_object('name', 'x', 'book_id', bid)); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'cannot attach a concept to another account''s book');
  perform pg_temp.t(public.bc_delete(t2, 'concepts', array[cid]) = 0 and exists (select 1 from bc.concepts where id = cid), 'cannot delete another account''s concept');
  perform pg_temp.t(json_array_length(public.bc_list(t2, 'memory')) = 0 and json_array_length(public.bc_list(t2, 'reviews')) = 0, 'cannot read another account''s memory or reviews');
  begin perform public.bc_list(t1, 'ai_usage'); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'internal tables are not listable');

  -- introduce
  r := public.bc_introduce(t1, array[cid2]);
  perform pg_temp.t(json_array_length(r) = 1 and (select stability from bc.memory where concept_id = cid2) = 0, 'introduce creates a fresh schedule');
  r := public.bc_introduce(t1, array[cid2]);
  perform pg_temp.t((select count(*) from bc.memory where concept_id = cid2) = 1, 'introduce is idempotent');

  -- legacy replay: simulate the old client writing directly
  insert into bc.reviews(account_id, concept_id, at, kind, score, confidence) values (a1, cid2, now() - interval '3 days', 'review', 0.9, 2);
  update bc.memory set stability = 99, difficulty = 9, scheduler = 'custom-v1' where concept_id = cid2;
  r := public.bc_record_review(t1, cid2, 0.9, 2, false, 'review', '{}', 'key-0000003');
  select * into m from bc.memory where concept_id = cid2;
  perform pg_temp.t(m.legacy is not null and (m.legacy->>'stability')::numeric = 99 and m.reps = 2 and m.stability < 99, 'legacy schedule replayed from history; old values kept in legacy');

  -- teach-back / apply flags
  perform public.bc_record_review(t1, cid, 0.85, 2, false, 'teachback', '{}', 'key-0000004');
  perform public.bc_record_review(t1, cid, 0.85, 2, false, 'apply', '{}', 'key-0000005');
  select * into m from bc.memory where concept_id = cid;
  perform pg_temp.t(m.explained_ok and m.applied_ok, 'teach-back and application tracked separately');

  -- teachbacks, links, pathways, export, delete-everything
  perform public.bc_save(t1, 'teachbacks', jsonb_build_object('concept_id', cid, 'transcript', 'it is about 2.1', 'score', 70));
  perform pg_temp.t((select count(*) from bc.teachbacks where concept_id = cid) = 1, 'save teach-back');
  perform public.bc_save(t1, 'concept_links', jsonb_build_object('a', cid, 'b', cid2, 'relation', 'related', 'why', 'TFR is how replacement fertility is measured'));
  perform pg_temp.t((select count(*) from bc.concept_links where a = cid) = 1, 'save concept link');
  r := public.bc_save(t1, 'pathways', '{"title":"Fed"}');
  perform public.bc_save(t1, 'modules', jsonb_build_object('pathway_id', (r->0->>'id')::uuid, 'title', 'M1'));
  perform pg_temp.t((select count(*) from bc.modules mm join bc.pathways p on p.id = mm.pathway_id where p.account_id = a1) = 1, 'create pathway + module');
  perform pg_temp.t((public.bc_export(t1)::jsonb->'reviews') is not null and jsonb_array_length(public.bc_export(t1)::jsonb->'reviews') >= 5, 'export includes review history');
  perform pg_temp.t(jsonb_array_length(public.bc_export(t2)::jsonb->'books') = 0, 'export contains only your own data');
  begin perform public.bc_delete_everything(t1, 'nope'); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok and exists (select 1 from bc.books where account_id = a1), 'delete-everything needs the confirmation word');
  perform public.bc_delete_everything(t1, 'DELETE');
  perform pg_temp.t(not exists (select 1 from bc.concepts where account_id = a1) and not exists (select 1 from bc.reviews where account_id = a1) and exists (select 1 from pp.accounts where id = a1), 'delete-everything removes data but keeps the login');
end $t$;

-- 3. Source verification, atomic answers, concurrency, limits (migration 0007)
do $t$
declare a1 uuid; a2 uuid; t1 text; t2 text; bid uuid; bid2 uuid; cid uuid; r json; ok boolean; st text; att uuid; n int; tb int; upd timestamptz; e text;
begin
  insert into pp.accounts(username, pass_hash) values ('zz_bctest_c', 'x') returning id into a1;
  insert into pp.accounts(username, pass_hash) values ('zz_bctest_d', 'x') returning id into a2;
  t1 := pp._new_session(a1); t2 := pp._new_session(a2);
  bid := ((public.bc_save(t1, 'books', '{"title":"Source Book"}'))->0->>'id')::uuid;
  bid2 := ((public.bc_save(t1, 'books', '{"title":"Other Book"}'))->0->>'id')::uuid;
  perform public.bc_save(t1, 'pages', jsonb_build_object('book_id', bid, 'page_number', 32, 'body', 'The replacement rate is near two point one children per woman.', 'verified', true));
  perform public.bc_save(t1, 'pages', jsonb_build_object('book_id', bid, 'page_number', 33, 'body', 'Unchecked OCR text.', 'verified', false));

  cid := ((public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid, 'name', 'A', 'page_ref', 'p. 32', 'source_kind', 'ai_from_pages')))->0->>'id')::uuid;
  perform pg_temp.t((select citation_status from bc.concepts where id = cid) = 'verified', 'citation to a scanned, confirmed page is verified');
  st := (public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid, 'name', 'B', 'page_ref', 'p. 999', 'source_kind', 'ai_from_pages')))->0->>'citation_status';
  perform pg_temp.t(st = 'unverified', 'fabricated page number is unverified');
  st := (public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid, 'name', 'C', 'page_ref', 'p. 33')))->0->>'citation_status';
  perform pg_temp.t(st = 'unverified', 'page whose OCR was not confirmed is unverified');
  st := (public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid2, 'name', 'D', 'page_ref', 'p. 32')))->0->>'citation_status';
  perform pg_temp.t(st = 'unverified', 'right page number, wrong book → unverified');
  st := (public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid, 'name', 'E', 'page_ref', 'pp. 32–33')))->0->>'citation_status';
  perform pg_temp.t(st = 'unverified', 'range including an unconfirmed page is unverified');
  st := (public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid, 'name', 'F', 'page_ref', 'p. 32', 'citation_status', 'verified', 'source_kind', 'me')))->0->>'citation_status';
  perform pg_temp.t(st = 'verified', 'client-sent status ignored (recomputed)');
  st := (public.bc_save(t1, 'concepts', jsonb_build_object('book_id', bid, 'name', 'G', 'page_ref', 'p. 999', 'citation_status', 'verified')))->0->>'citation_status';
  perform pg_temp.t(st = 'unverified', 'client cannot mark a fake citation verified');
  st := (public.bc_save(t1, 'concepts', jsonb_build_object('name', 'H', 'source_kind', 'ai_general')))->0->>'citation_status';
  perform pg_temp.t(st = 'outside', 'no page + outside source → outside knowledge');
  update bc.pages set verified = true where book_id = bid and page_number = 33;
  perform pg_temp.t((select citation_status from bc.concepts where account_id = a1 and name = 'C') = 'verified', 'confirming a page upgrades its citations');
  delete from bc.pages where book_id = bid and page_number = 32;
  perform pg_temp.t((select citation_status from bc.concepts where id = cid) = 'unverified', 'deleting a page downgrades its citations');
  perform public.bc_save(t1, 'pages', jsonb_build_object('book_id', bid, 'page_number', 32, 'body', 'The replacement rate is near two point one children per woman.', 'verified', true));
  st := (public.bc_save(t1, 'notes', jsonb_build_object('book_id', bid, 'kind', 'highlight', 'source', 'book', 'page_ref', 'p. 32', 'body', 'replacement rate is near two point one')))->0->>'citation_status';
  perform pg_temp.t(st = 'verified', 'exact quotation found on the cited page is verified');
  st := (public.bc_save(t1, 'notes', jsonb_build_object('book_id', bid, 'kind', 'highlight', 'source', 'book', 'page_ref', 'p. 32', 'body', 'birth rates are collapsing everywhere')))->0->>'citation_status';
  perform pg_temp.t(st = 'unverified', 'invented quotation is unverified');
  st := (public.bc_save(t1, 'notes', jsonb_build_object('book_id', bid, 'kind', 'highlight', 'source', 'book', 'page_ref', 'p. 33', 'body', 'replacement rate is near two point one')))->0->>'citation_status';
  perform pg_temp.t(st = 'unverified', 'real quotation attributed to the wrong page is unverified');
  st := (public.bc_save(t1, 'questions', jsonb_build_object('concept_id', cid, 'book_id', bid, 'type', 'short', 'prompt', 'q', 'answer', 'a', 'source_ref', 'p. 31')))->0->>'citation_status';
  perform pg_temp.t(st = 'unverified', 'question citing an unscanned page is unverified');

  -- atomic answer with teach-back
  r := public.bc_record_answer(t1, cid, 0.85, 2, false, 'teachback', '{}', 'tb-key-0001', '{"teachback":{"mode":"teach","transcript":"It is about 2.1.","evaluation":{"overall":85}}}');
  perform pg_temp.t((select count(*) from bc.teachbacks where client_key = 'tb-key-0001') = 1 and (select count(*) from bc.reviews where client_key = 'tb-key-0001') = 1, 'teach-back + review saved together');
  r := public.bc_record_answer(t1, cid, 0.85, 2, false, 'teachback', '{}', 'tb-key-0001', '{"teachback":{"mode":"teach","transcript":"It is about 2.1."}}');
  perform pg_temp.t((select count(*) from bc.teachbacks where client_key = 'tb-key-0001') = 1 and (r->>'duplicate')::boolean, 'retrying a teach-back does not duplicate it');
  tb := (select count(*) from bc.teachbacks);
  begin perform public.bc_record_answer(t1, cid, 7, 2, false, 'teachback', '{}', 'tb-key-0002', '{"teachback":{"transcript":"x"}}'); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok and tb = (select count(*) from bc.teachbacks), 'invalid score rolls back the teach-back insert too');

  -- quiz start + atomic quiz response
  r := public.bc_start_quiz(t1, 'Quiz', 'mixed', bid, null, array[]::uuid[]);
  att := (r->'attempt'->>'id')::uuid;
  perform pg_temp.t(att is not null and exists (select 1 from bc.quizzes where id = (r->'quiz'->>'id')::uuid), 'quiz and attempt created together');
  begin perform public.bc_start_quiz(t2, 'Quiz', 'mixed', bid, null, null); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'cannot start a quiz on another account''s book');
  r := public.bc_record_answer(t1, cid, 1, 3, false, 'review', '{}', 'qz-key-0001', jsonb_build_object('quiz_response', jsonb_build_object('attempt_id', att, 'response', 'two point one', 'graded_by', 'auto')));
  perform pg_temp.t((select count(*) from bc.quiz_responses where attempt_id = att) = 1, 'quiz response + review saved together');
  begin perform public.bc_record_answer(t2, cid, 1, 3, false, 'review', '{}', 'qz-key-0002', jsonb_build_object('quiz_response', jsonb_build_object('attempt_id', att))); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok and (select count(*) from bc.quiz_responses where attempt_id = att) = 1, 'cannot add a response to another account''s quiz');

  -- optimistic concurrency + limits
  perform public.bc_save(t1, 'books', jsonb_build_object('id', bid, 'title', 'v1'));
  upd := (select updated_at from bc.books where id = bid);
  perform public.bc_save(t1, 'books', jsonb_build_object('id', bid, 'title', 'Edited once'));
  begin perform public.bc_save(t1, 'books', jsonb_build_object('id', bid, 'title', 'Stale edit', '_expect_updated_at', upd)); ok := false; exception when others then ok := true; e := sqlerrm; end;
  perform pg_temp.t(ok and (select title from bc.books where id = bid) = 'Edited once', 'stale edit cannot overwrite a newer one', e);
  perform public.bc_save(t1, 'books', jsonb_build_object('id', bid, 'title', 'Fresh edit', '_expect_updated_at', (select updated_at from bc.books where id = bid)));
  perform pg_temp.t((select title from bc.books where id = bid) = 'Fresh edit', 'edit based on the latest version is accepted');
  begin perform public.bc_save(t1, 'pages', jsonb_build_object('book_id', bid, 'page_number', 40, 'body', repeat('x', 70000))); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'oversized page text rejected');
  begin perform public.bc_save(t1, 'chapters', jsonb_build_object('book_id', bid, 'title', 'x', 'takeaways', '{"not":"an array"}'::jsonb)); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'malformed JSON field rejected');
  begin perform public.bc_save(t1, 'concepts', '"just a string"'::jsonb); ok := false; exception when others then ok := true; end;
  perform pg_temp.t(ok, 'non-object row rejected');
  perform pg_temp.t((select updated_at from bc.books where id = bid) > upd, 'updated_at maintained by the database');
  -- AI limits are enforced server-side
  for n in 1..15 loop perform public.bc_ai_gate(t1, 'test', 120, 600); end loop;
  perform pg_temp.t(not (public.bc_ai_gate(t1, 'test', 120, 600)->>'ok')::boolean, 'AI burst limit (15/min) enforced');
  perform pg_temp.t(not (public.bc_ai_gate('bad-token', 'test')->>'ok')::boolean, 'AI gate rejects a bad session');
  perform pg_temp.t(not has_function_privilege('anon', 'public.bc_ai_gate(text, text, int, int)', 'execute'), 'browser cannot call the AI gate directly (limits cannot be changed client-side)');
  perform pg_temp.t(not exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace where (s.nspname = 'bc' or p.proname like 'bc\_%') and p.prosecdef and (p.proconfig is null or not ('search_path=""' = any(p.proconfig)))), 'every SECURITY DEFINER function pins search_path');
  perform pg_temp.t(not exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'bc' and has_function_privilege('anon', p.oid, 'execute')), 'no private bc.* function is callable from the browser');
  perform pg_temp.t(has_function_privilege('anon', 'public.bc_record_review(text, uuid, numeric, int, boolean, text, jsonb, text)', 'execute') and has_function_privilege('anon', 'public.pp_login(text,text)', 'execute'), 'public API functions (and other site tools) still callable');
end $t$;


-- summary first (one row), then the details
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed,
       coalesce(string_agg(name || coalesce(' — ' || detail, ''), ' | ') filter (where not ok), '') as failures
  from bc_test_log;
-- select n, case when ok then 'PASS' else 'FAIL' end as result, name, detail from bc_test_log order by n;
