-- Book Club migration 0007 — source verification, connection review, atomic answers, integrity.
-- Applied to production as migration "book_club_0007_sources_integrity". Additive and backward-compatible
-- with the previous frontend. Rollback: drop the new triggers/functions/columns; no existing values change
-- except concept_links.status (backfilled from created_by) and the computed citation_status columns.

-- ---------- 1. updated_at maintained by the database ----------
create or replace function bc._touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
do $$ declare t text; begin
  for t in select c.table_name from information_schema.columns c where c.table_schema = 'bc' and c.column_name = 'updated_at' loop
    execute format('drop trigger if exists touch on bc.%I', t);
    execute format('create trigger touch before update on bc.%I for each row execute function bc._touch()', t);
  end loop;
end $$;

-- ---------- 2. indexes for every foreign key that is queried ----------
create index if not exists questions_concept on bc.questions(concept_id);
create index if not exists questions_book on bc.questions(book_id);
create index if not exists questions_chapter on bc.questions(chapter_id);
create index if not exists notes_acc_book on bc.notes(account_id, book_id);
create index if not exists notes_concept on bc.notes(concept_id);
create index if not exists concepts_chapter on bc.concepts(chapter_id);
create index if not exists concepts_pathway on bc.concepts(pathway_id);
create index if not exists concepts_module on bc.concepts(module_id);
create index if not exists modules_pathway on bc.modules(pathway_id, ord);
create index if not exists responses_attempt on bc.quiz_responses(attempt_id);
create index if not exists teachbacks_concept on bc.teachbacks(concept_id, created_at);
create index if not exists conversations_acc on bc.conversations(account_id, updated_at);
create index if not exists pages_acc_book on bc.pages(account_id, book_id);
create index if not exists links_b on bc.concept_links(b);
create index if not exists attempts_quiz on bc.quiz_attempts(quiz_id);

-- ---------- 3. JSON shape checks (existing rows already conform; validated below) ----------
do $$ declare c record; begin
  for c in select * from (values
    ('chapters', 'takeaways', 'array'), ('chapters', 'causes', 'array'), ('chapters', 'deep_questions', 'array'),
    ('questions', 'rubric', 'array'), ('modules', 'objectives', 'array'), ('modules', 'sources', 'array'),
    ('pathways', 'prerequisites', 'array'), ('conversations', 'messages', 'array'), ('prefs', 'data', 'object')) v(tbl, col, typ) loop
    if not exists (select 1 from pg_constraint where conname = c.tbl || '_' || c.col || '_shape') then
      execute format('alter table bc.%I add constraint %I check (jsonb_typeof(%I) = %L) not valid', c.tbl, c.tbl || '_' || c.col || '_shape', c.col, c.typ);
      execute format('alter table bc.%I validate constraint %I', c.tbl, c.tbl || '_' || c.col || '_shape');
    end if;
  end loop;
end $$;
alter table bc.pages drop constraint if exists pages_body_size;
alter table bc.pages add constraint pages_body_size check (length(body) <= 60000);

-- ---------- 4. citations: the database decides what counts as verified ----------
-- A page reference is "verified" only when every page it names is scanned in the same book AND the learner
-- confirmed that page's text. The client cannot set citation_status; the triggers below overwrite it.
alter table bc.concepts add column if not exists citation_status text not null default 'none'
  check (citation_status in ('verified', 'unverified', 'outside', 'none'));
alter table bc.questions add column if not exists citation_status text not null default 'none'
  check (citation_status in ('verified', 'unverified', 'outside', 'none'));
alter table bc.notes add column if not exists citation_status text not null default 'none'
  check (citation_status in ('verified', 'unverified', 'outside', 'none'));

-- "p. 32", "pp. 32–38", "32, 35" → {32,33,…}. Ranges expand (max 60 pages); anything else → empty.
create or replace function bc._ref_pages(p_ref text) returns int[] language plpgsql immutable set search_path = '' as $$
declare m text[]; out int[] := '{}'; a int; b int;
begin
  if p_ref is null or btrim(p_ref) = '' then return out; end if;
  for m in select regexp_matches(p_ref, '(\d{1,5})(?:\s*[-–—]\s*(\d{1,5}))?', 'g') loop
    a := m[1]::int; b := coalesce(m[2]::int, a);
    if b < a or b - a > 60 then return '{}'; end if;
    out := out || array(select generate_series(a, b));
  end loop;
  return out;
end $$;

create or replace function bc._ref_status(p_acc uuid, p_book uuid, p_ref text) returns text language sql stable set search_path = '' as $$
  select case
    when p_ref is null or btrim(p_ref) = '' then 'none'
    when p_book is null or cardinality(bc._ref_pages(p_ref)) = 0 then 'unverified'
    when not exists (select 1 from unnest(bc._ref_pages(p_ref)) n
                     where not exists (select 1 from bc.pages p where p.account_id = p_acc and p.book_id = p_book
                                         and p.page_number = n and p.verified and length(p.body) > 0)) then 'verified'
    else 'unverified' end
$$;

-- Normalised text for quotation matching: case, curly quotes, dashes, whitespace and line-break hyphens.
create or replace function bc._norm(p text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(translate(lower(coalesce(p, '')), '‘’“”–—', '''''""--'), '(\w)-\s+(\w)', '\1\2', 'g'), '\s+', ' ', 'g'))
$$;

create or replace function bc._cite_concept() returns trigger language plpgsql set search_path = '' as $$
begin
  new.citation_status := case when coalesce(btrim(new.page_ref), '') = ''
                              then case when new.source_kind in ('research', 'ai_general') then 'outside' else 'none' end
                              else bc._ref_status(new.account_id, new.book_id, new.page_ref) end;
  return new;
end $$;
create or replace function bc._cite_question() returns trigger language plpgsql set search_path = '' as $$
begin new.citation_status := bc._ref_status(new.account_id, new.book_id, new.source_ref); return new; end $$;
-- A quotation (a highlight marked as coming from the book) is verified only if its words appear on that page.
create or replace function bc._cite_note() returns trigger language plpgsql set search_path = '' as $$
declare pages int[]; ok boolean := false;
begin
  if new.source = 'book' and coalesce(btrim(new.page_ref), '') <> '' and new.book_id is not null then
    pages := bc._ref_pages(new.page_ref);
    select exists (select 1 from bc.pages p where p.account_id = new.account_id and p.book_id = new.book_id and p.verified
                     and p.page_number = any(pages) and position(bc._norm(new.body) in bc._norm(p.body)) > 0) into ok;
    new.citation_status := case when ok then 'verified' else 'unverified' end;
  else
    new.citation_status := case when new.source = 'book' then 'unverified' else 'none' end;
  end if;
  return new;
end $$;
drop trigger if exists cite on bc.concepts;
create trigger cite before insert or update of page_ref, book_id, source_kind, citation_status on bc.concepts for each row execute function bc._cite_concept();
drop trigger if exists cite on bc.questions;
create trigger cite before insert or update of source_ref, book_id, citation_status on bc.questions for each row execute function bc._cite_question();
drop trigger if exists cite on bc.notes;
create trigger cite before insert or update of body, page_ref, book_id, source, citation_status on bc.notes for each row execute function bc._cite_note();

-- When a page is added, confirmed, edited or removed, re-check citations in that book.
create or replace function bc._pages_changed() returns trigger language plpgsql set search_path = '' as $$
declare acc uuid := coalesce(new.account_id, old.account_id); bk uuid := coalesce(new.book_id, old.book_id);
begin
  update bc.concepts set citation_status = citation_status where account_id = acc and book_id = bk and coalesce(page_ref, '') <> '';
  update bc.questions set citation_status = citation_status where account_id = acc and book_id = bk and coalesce(source_ref, '') <> '';
  update bc.notes set citation_status = citation_status where account_id = acc and book_id = bk and source = 'book';
  return null;
end $$;
drop trigger if exists recite on bc.pages;
create trigger recite after insert or update of verified, body, page_number or delete on bc.pages for each row execute function bc._pages_changed();

-- compute for existing rows
update bc.concepts set citation_status = citation_status;
update bc.questions set citation_status = citation_status;
update bc.notes set citation_status = citation_status;

-- ---------- 5. connections: suggested → accepted / rejected, with sources and confidence ----------
alter table bc.concept_links add column if not exists status text not null default 'suggested' check (status in ('suggested', 'accepted', 'rejected'));
alter table bc.concept_links add column if not exists confidence text check (confidence in ('low', 'medium', 'high'));
alter table bc.concept_links add column if not exists sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array');
alter table bc.concept_links add column if not exists reviewed_at timestamptz;
update bc.concept_links set status = 'accepted', reviewed_at = coalesce(reviewed_at, created_at) where created_by = 'me' and status = 'suggested';

-- ---------- 6. atomic answers: review + memory + (teach-back | quiz response) in one transaction ----------
alter table bc.teachbacks add column if not exists client_key text;
alter table bc.quiz_responses add column if not exists client_key text;
create unique index if not exists teachbacks_key on bc.teachbacks(account_id, client_key) where client_key is not null;
create unique index if not exists responses_key on bc.quiz_responses(account_id, client_key) where client_key is not null;

create or replace function public.bc_record_answer(p_token text, p_concept uuid, p_score numeric, p_confidence int default null,
  p_hinted boolean default false, p_kind text default 'review', p_detail jsonb default '{}', p_client_key text default null, p_extra jsonb default null)
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token); q jsonb; tb jsonb; tbid uuid; res json;
begin
  if p_client_key is null then raise exception 'A request key is required.'; end if;
  if p_extra is not null and (jsonb_typeof(p_extra) <> 'object' or octet_length(p_extra::text) > 60000) then raise exception 'Invalid answer details.'; end if;
  -- a retry of something already saved: return the original result, insert nothing
  if exists (select 1 from bc.reviews where account_id = acc and client_key = p_client_key) then
    return public.bc_record_review(p_token, p_concept, p_score, p_confidence, p_hinted, p_kind, p_detail, p_client_key);
  end if;
  q := p_extra->'quiz_response'; tb := p_extra->'teachback';
  if q is not null then
    if not exists (select 1 from bc.quiz_attempts where id = (q->>'attempt_id')::uuid and account_id = acc) then raise exception 'Not found: attempt'; end if;
    if q->>'question_id' is not null and not exists (select 1 from bc.questions where id = (q->>'question_id')::uuid and account_id = acc) then raise exception 'Not found: question'; end if;
    insert into bc.quiz_responses(account_id, attempt_id, question_id, response, confidence, score, feedback, graded_by, hinted, client_key)
    values (acc, (q->>'attempt_id')::uuid, (q->>'question_id')::uuid, left(q->>'response', 20000), p_confidence, p_score,
            case when jsonb_typeof(q->'feedback') = 'object' then q->'feedback' end, left(q->>'graded_by', 20), coalesce(p_hinted, false), p_client_key);
  end if;
  if tb is not null then
    if coalesce(length(tb->>'transcript'), 0) not between 1 and 30000 then raise exception 'Explanation is empty or too long.'; end if;
    insert into bc.teachbacks(account_id, concept_id, mode, transcript, evaluation, score, client_key)
    values (acc, p_concept, coalesce(nullif(left(tb->>'mode', 20), ''), 'teach'), tb->>'transcript',
            case when jsonb_typeof(tb->'evaluation') = 'object' then tb->'evaluation' end, p_score * 100, p_client_key)
    returning id into tbid;
    p_detail := coalesce(p_detail, '{}') || jsonb_build_object('teachback', tbid);
  end if;
  res := public.bc_record_review(p_token, p_concept, p_score, p_confidence, p_hinted, p_kind, p_detail, p_client_key);
  return (res::jsonb || jsonb_build_object('teachback_id', tbid))::json;
end $$;

-- Start a quiz: the quiz and its attempt are created together.
create or replace function public.bc_start_quiz(p_token text, p_title text, p_kind text, p_book uuid, p_pathway uuid, p_question_ids uuid[])
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token); qz bc.quizzes; at bc.quiz_attempts;
begin
  if coalesce(length(p_title), 0) not between 1 and 300 then raise exception 'Invalid quiz title.'; end if;
  if cardinality(coalesce(p_question_ids, '{}')) > 60 then raise exception 'Too many questions.'; end if;
  if p_book is not null and not exists (select 1 from bc.books where id = p_book and account_id = acc) then raise exception 'Not found: book'; end if;
  if p_pathway is not null and not exists (select 1 from bc.pathways where id = p_pathway and account_id = acc) then raise exception 'Not found: pathway'; end if;
  if exists (select 1 from unnest(coalesce(p_question_ids, '{}')) i where not exists (select 1 from bc.questions q where q.id = i and q.account_id = acc)) then raise exception 'Not found: question'; end if;
  insert into bc.quizzes(account_id, title, kind, book_id, pathway_id, question_ids) values (acc, p_title, left(coalesce(p_kind, 'mixed'), 20), p_book, p_pathway, coalesce(p_question_ids, '{}')) returning * into qz;
  insert into bc.quiz_attempts(account_id, quiz_id) values (acc, qz.id) returning * into at;
  return json_build_object('quiz', to_jsonb(qz) - 'account_id', 'attempt', to_jsonb(at) - 'account_id');
end $$;

revoke all on function public.bc_record_answer(text, uuid, numeric, int, boolean, text, jsonb, text, jsonb) from public;
revoke all on function public.bc_start_quiz(text, text, text, uuid, uuid, uuid[]) from public;
grant execute on function public.bc_record_answer(text, uuid, numeric, int, boolean, text, jsonb, text, jsonb), public.bc_start_quiz(text, text, text, uuid, uuid, uuid[]) to anon, authenticated;
revoke all on function bc._touch(), bc._cite_concept(), bc._cite_question(), bc._cite_note(), bc._pages_changed() from public, anon, authenticated;

-- ---------- 7. bc_save: size limits + optional optimistic concurrency (_expect_updated_at) ----------
create or replace function public.bc_save(p_token text, p_table text, p_rows jsonb)
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token); rw jsonb; sets text; pk text; out jsonb := '[]'; res jsonb; given text; expect timestamptz; cur timestamptz;
begin
  if not p_table = any(bc._tables()) then raise exception 'Unknown table'; end if;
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

-- ---------- 8. AI gate: also a per-minute burst limit ----------
create or replace function public.bc_ai_gate(p_token text, p_task text, p_per_hour int default 120, p_per_day int default 600)
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := pp._account(p_token); mi int; h int; d int;
begin
  if acc is null then return json_build_object('ok', false, 'error', 'Signed out. Sign in again.'); end if;
  delete from bc.ai_usage where at < now() - interval '2 days';
  select count(*) filter (where at > now() - interval '1 minute'), count(*) filter (where at > now() - interval '1 hour'), count(*)
    into mi, h, d from bc.ai_usage where account_id = acc and at > now() - interval '1 day';
  if mi >= 15 then return json_build_object('ok', false, 'error', 'That''s a lot of AI requests at once. Wait a minute and try again.'); end if;
  if h >= p_per_hour or d >= p_per_day then return json_build_object('ok', false, 'error', 'AI limit reached for now. Try again in a bit.'); end if;
  insert into bc.ai_usage(account_id, task) values (acc, left(p_task, 40));
  return json_build_object('ok', true, 'account', acc);
end $$;
revoke execute on function public.bc_ai_gate(text, text, int, int) from public, anon, authenticated;
grant execute on function public.bc_ai_gate(text, text, int, int) to service_role;
