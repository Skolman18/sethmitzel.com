-- Book Club (sethmitzel.com/book-club/) — applied to Supabase project sethmitzel-polls (yrkwfjhmlueelbqxveqo)
-- as migration "book_club_schema".
-- This is the ORIGINAL schema. Later changes are versioned migrations in sql/book-club-migrations/ (0006 onward);
-- read that folder's README before changing anything here.
--
-- Uses the same username + password accounts as the Playoff Predictor (pp.accounts / pp._account(token)).
-- All Book Club tables live in the private `bc` schema: not exposed by the API, RLS on with no policies.
-- The page only talks to the SECURITY DEFINER functions at the bottom (bc_*), and every one of them
-- resolves the session token to an account first and only ever touches that account's rows.
-- Scanned page photos are never uploaded; only the text you confirm is saved, tied to its page number.

create schema if not exists bc;
revoke all on schema bc from public, anon, authenticated;

create table if not exists bc.books (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  title text not null check (length(title) between 1 and 300),
  subtitle text, authors text[] not null default '{}', isbn text, publisher text, pub_year int,
  edition_note text, cover_url text, description text,
  total_pages int check (total_pages is null or total_pages between 1 and 20000),
  current_page int, current_chapter_id uuid,
  status text not null default 'reading' check (status in ('reading','finished','paused','want')),
  started_on date, finished_on date, subjects text[] not null default '{}',
  central_argument text, about text, questions_it_answers text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists books_dedupe on bc.books(account_id, lower(title), coalesce(isbn,''));

create table if not exists bc.chapters (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  book_id uuid not null references bc.books(id) on delete cascade,
  ord int not null default 0, part text, label text, title text not null,
  start_page int, end_page int, summary text, summary_source text,
  takeaways jsonb not null default '[]', causes jsonb not null default '[]', deep_questions jsonb not null default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists chapters_book on bc.chapters(book_id, ord);

-- Text read off a photographed page. The photo itself stays on the phone.
create table if not exists bc.pages (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  book_id uuid not null references bc.books(id) on delete cascade,
  chapter_id uuid references bc.chapters(id) on delete set null,
  page_number int, body text not null default '', ocr_confidence numeric, verified boolean not null default false,
  scan_batch uuid, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists pages_unique on bc.pages(book_id, page_number) where page_number is not null;

create table if not exists bc.pathways (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  title text not null, goal text, level text, overview text, prerequisites jsonb not null default '[]',
  status text not null default 'active', subjects text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table if not exists bc.modules (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  pathway_id uuid not null references bc.pathways(id) on delete cascade,
  ord int not null default 0, title text not null, objectives jsonb not null default '[]',
  lesson text, sources jsonb not null default '[]', status text not null default 'todo',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- A concept, term, person or event. Everything you learn ends up here, book or not.
create table if not exists bc.concepts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  book_id uuid references bc.books(id) on delete set null,
  chapter_id uuid references bc.chapters(id) on delete set null,
  pathway_id uuid references bc.pathways(id) on delete set null,
  module_id uuid references bc.modules(id) on delete set null,
  kind text not null default 'concept' check (kind in ('concept','term','person','event','date','place')),
  name text not null check (length(name) between 1 and 200),
  definition text, explanation text, why_matters text, example text,
  page_ref text,                      -- e.g. "p. 34" or "pp. 32-38"; only filled from real pages
  source_kind text not null default 'me' check (source_kind in ('book','ai_from_pages','ai_general','research','me')),
  source_note text, subjects text[] not null default '{}', tags text[] not null default '{}',
  in_review boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists concepts_acc on bc.concepts(account_id, book_id);

-- Spaced-repetition state, one row per concept (the scheduler lives in book-club/js/srs.js and is unit-tested).
create table if not exists bc.memory (
  concept_id uuid primary key references bc.concepts(id) on delete cascade,
  account_id uuid not null references pp.accounts(id) on delete cascade,
  due_at timestamptz not null default now(), stability numeric not null default 0, difficulty numeric not null default 5,
  reps int not null default 0, lapses int not null default 0, streak int not null default 0,
  last_review timestamptz, first_seen timestamptz not null default now(), explained_ok boolean not null default false,
  applied_ok boolean not null default false, level int not null default 2,
  updated_at timestamptz not null default now()
);
create index if not exists memory_due on bc.memory(account_id, due_at);

-- Every review/answer is kept (history is never overwritten).
create table if not exists bc.reviews (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  concept_id uuid not null references bc.concepts(id) on delete cascade,
  at timestamptz not null default now(), kind text not null default 'review',
  score numeric not null check (score between 0 and 1), confidence int check (confidence between 1 and 3),
  hinted boolean not null default false, interval_before numeric, interval_after numeric, detail jsonb
);
create index if not exists reviews_concept on bc.reviews(concept_id, at);

create table if not exists bc.concept_links (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  a uuid not null references bc.concepts(id) on delete cascade,
  b uuid not null references bc.concepts(id) on delete cascade,
  relation text not null default 'related', why text not null, evidence text,
  created_by text not null default 'me', created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (a <> b)
);
create unique index if not exists links_pair on bc.concept_links(least(a,b), greatest(a,b));

create table if not exists bc.notes (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  book_id uuid references bc.books(id) on delete cascade,
  chapter_id uuid references bc.chapters(id) on delete set null,
  concept_id uuid references bc.concepts(id) on delete set null,
  pathway_id uuid references bc.pathways(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note','highlight','question','observation','explanation','journal','voice')),
  body text not null check (length(body) between 1 and 20000), page_ref text,
  source text not null default 'me' check (source in ('me','ai','book')),
  resolved boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table if not exists bc.questions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  concept_id uuid references bc.concepts(id) on delete cascade,
  book_id uuid references bc.books(id) on delete cascade,
  chapter_id uuid references bc.chapters(id) on delete set null,
  pathway_id uuid references bc.pathways(id) on delete cascade,
  type text not null check (type in ('free','short','mc','tf','blank','scenario','explain','why')),
  prompt text not null, choices jsonb, answer text, rubric jsonb not null default '[]',
  hint text, difficulty int not null default 2 check (difficulty between 1 and 4),
  skill text, source_ref text, created_by text not null default 'ai',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table if not exists bc.quizzes (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  book_id uuid references bc.books(id) on delete set null,
  pathway_id uuid references bc.pathways(id) on delete set null,
  title text not null, kind text not null default 'quick', question_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table if not exists bc.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  quiz_id uuid references bc.quizzes(id) on delete cascade,
  started_at timestamptz not null default now(), finished_at timestamptz, score numeric, summary jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists bc.quiz_responses (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  attempt_id uuid not null references bc.quiz_attempts(id) on delete cascade,
  question_id uuid references bc.questions(id) on delete set null,
  response text, confidence int, score numeric, feedback jsonb, graded_by text, hinted boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table if not exists bc.teachbacks (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  concept_id uuid references bc.concepts(id) on delete cascade,
  mode text not null default 'teach', transcript text not null, evaluation jsonb, score numeric,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table if not exists bc.conversations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  book_id uuid references bc.books(id) on delete cascade,
  concept_id uuid references bc.concepts(id) on delete set null,
  mode text not null default 'tutor', title text, messages jsonb not null default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table if not exists bc.activity (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references pp.accounts(id) on delete cascade,
  at timestamptz not null default now(), kind text not null, minutes numeric not null default 0, detail jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists activity_acc on bc.activity(account_id, at);

create table if not exists bc.prefs (
  account_id uuid primary key references pp.accounts(id) on delete cascade,
  data jsonb not null default '{}', updated_at timestamptz not null default now()
);

create table if not exists bc.ai_usage (
  account_id uuid not null references pp.accounts(id) on delete cascade,
  at timestamptz not null default now(), task text not null
);
create index if not exists ai_usage_acc on bc.ai_usage(account_id, at);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'bc' loop
    execute format('alter table bc.%I enable row level security', t);
  end loop;
end $$;

-- ---------- helpers (private) ----------
create or replace function bc._acc(p_token text) returns uuid language plpgsql security definer set search_path = '' as $$
declare a uuid := pp._account(p_token);
begin
  if a is null then raise exception 'Signed out. Sign in again.'; end if;
  return a;
end $$;

-- Tables the page may read and write, and which columns point at other Book Club rows.
create or replace function bc._fk_map() returns jsonb language sql immutable as $$
  select '{"book_id":"books","chapter_id":"chapters","concept_id":"concepts","pathway_id":"pathways","module_id":"modules",
           "quiz_id":"quizzes","attempt_id":"quiz_attempts","question_id":"questions","a":"concepts","b":"concepts",
           "current_chapter_id":"chapters"}'::jsonb
$$;
create or replace function bc._tables() returns text[] language sql immutable as $$
  select array['books','chapters','pages','pathways','modules','concepts','memory','reviews','concept_links','notes',
               'questions','quizzes','quiz_attempts','quiz_responses','teachbacks','conversations','activity']
$$;

create or replace function bc._check_refs(acc uuid, p_row jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare k text; tbl text; ok boolean; m jsonb := bc._fk_map();
begin
  for k in select jsonb_object_keys(p_row) loop
    if m ? k and p_row->>k is not null then
      tbl := m->>k;
      execute format('select exists(select 1 from bc.%I where id = $1 and account_id = $2)', tbl) into ok using (p_row->>k)::uuid, acc;
      if not ok then raise exception 'Not found: %', k; end if;
    end if;
  end loop;
  if p_row->>'question_ids' is not null and exists (
       select 1 from jsonb_array_elements_text(p_row->'question_ids') q
       where not exists (select 1 from bc.questions where id = q::uuid and account_id = acc)) then
    raise exception 'Not found: question';
  end if;
end $$;

-- ---------- the API ----------
-- List rows of one table, filtered by exact-match fields, e.g. bc_list(token, 'concepts', '{"book_id":"..."}')
create or replace function public.bc_list(p_token text, p_table text, p_filter jsonb default '{}', p_limit int default 2000)
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token); r json;
begin
  if not p_table = any(bc._tables()) then raise exception 'Unknown table'; end if;
  execute format('select coalesce(json_agg(t), ''[]'') from (select * from bc.%I x where x.account_id = $1 and to_jsonb(x) @> $2 order by %s limit $3) t',
                 p_table, case when p_table = 'memory' then 'x.due_at' when p_table in ('reviews','activity') then 'x.at desc' when p_table = 'quiz_attempts' then 'x.started_at desc' else 'x.created_at' end)
    into r using acc, coalesce(p_filter, '{}'::jsonb), least(greatest(coalesce(p_limit, 2000), 1), 5000);
  return r;
end $$;

-- Insert or update rows. account_id always comes from the token; a row owned by someone else is never touched.
create or replace function public.bc_save(p_token text, p_table text, p_rows jsonb)
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token); rw jsonb; sets text; pk text; out jsonb := '[]'; res jsonb; given text;
begin
  if not p_table = any(bc._tables()) then raise exception 'Unknown table'; end if;
  if jsonb_typeof(p_rows) <> 'array' then p_rows := jsonb_build_array(p_rows); end if;
  if jsonb_array_length(p_rows) > 500 then raise exception 'Too many rows at once'; end if;
  pk := case when p_table = 'memory' then 'concept_id' else 'id' end;
  for rw in select * from jsonb_array_elements(p_rows) loop
    rw := (rw - 'account_id' - 'created_at') || jsonb_build_object('account_id', acc);
    if p_table <> 'memory' and (rw->>'id') is null then rw := rw || jsonb_build_object('id', gen_random_uuid()); end if;
    if exists (select 1 from information_schema.columns where table_schema='bc' and table_name=p_table and column_name='updated_at') then
      rw := rw || jsonb_build_object('updated_at', now());
    end if;
    perform bc._check_refs(acc, rw);
    select string_agg(format('%1$I = excluded.%1$I', c.column_name), ',')
      into sets
      from information_schema.columns c
     where c.table_schema = 'bc' and c.table_name = p_table and rw ? c.column_name and c.column_name <> pk;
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
  execute format('delete from bc.%I where account_id = $1 and %I = any($2)', p_table, case when p_table='memory' then 'concept_id' else 'id' end)
    using acc, p_ids;
  get diagnostics n = row_count;
  return n;
end $$;

-- Everything at once for the home screen and offline cache (small personal datasets).
create or replace function public.bc_snapshot(p_token text) returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token);
begin
  return json_build_object(
    'username', (select username from pp.accounts where id = acc),
    'books', coalesce((select json_agg(b order by b.updated_at desc) from bc.books b where account_id = acc), '[]'),
    'chapters', coalesce((select json_agg(c order by c.ord) from bc.chapters c where account_id = acc), '[]'),
    'concepts', coalesce((select json_agg(c order by c.created_at) from bc.concepts c where account_id = acc), '[]'),
    'memory', coalesce((select json_agg(m) from bc.memory m where account_id = acc), '[]'),
    'links', coalesce((select json_agg(l) from bc.concept_links l where account_id = acc), '[]'),
    'pathways', coalesce((select json_agg(p order by p.updated_at desc) from bc.pathways p where account_id = acc), '[]'),
    'modules', coalesce((select json_agg(m order by m.ord) from bc.modules m where account_id = acc), '[]'),
    'notes', coalesce((select json_agg(n order by n.created_at desc) from bc.notes n where account_id = acc), '[]'),
    'questions', coalesce((select json_agg(q) from bc.questions q where account_id = acc), '[]'),
    'pages', coalesce((select json_agg(json_build_object('id',p.id,'book_id',p.book_id,'chapter_id',p.chapter_id,'page_number',p.page_number,'verified',p.verified,'chars',length(p.body)) order by p.page_number) from bc.pages p where account_id = acc), '[]'),
    'reviews', coalesce((select json_agg(r order by r.at) from (select * from bc.reviews where account_id = acc order by at desc limit 3000) r), '[]'),
    'teachbacks', coalesce((select json_agg(t order by t.created_at) from bc.teachbacks t where account_id = acc), '[]'),
    'attempts', coalesce((select json_agg(a order by a.started_at desc) from bc.quiz_attempts a where account_id = acc), '[]'),
    'activity', coalesce((select json_agg(a order by a.at desc) from (select * from bc.activity where account_id = acc order by at desc limit 1000) a), '[]'),
    'prefs', coalesce((select data from bc.prefs where account_id = acc), '{}'::jsonb)
  );
end $$;

create or replace function public.bc_save_prefs(p_token text, p_data jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token);
begin
  insert into bc.prefs(account_id, data) values (acc, coalesce(p_data,'{}')) on conflict (account_id) do update set data = excluded.data, updated_at = now();
end $$;

-- Full export of every Book Club row for this account (Settings → Export).
create or replace function public.bc_export(p_token text) returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token); t text; out jsonb := jsonb_build_object('exported_at', now());
        r jsonb;
begin
  foreach t in array bc._tables() loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - ''account_id''), ''[]'') from bc.%I x where account_id = $1', t) into r using acc;
    out := out || jsonb_build_object(t, r);
  end loop;
  return out;
end $$;

-- Settings → Delete all Book Club data (keeps the login itself).
create or replace function public.bc_delete_everything(p_token text, p_confirm text) returns void language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token);
begin
  if p_confirm <> 'DELETE' then raise exception 'Type DELETE to confirm.'; end if;
  delete from bc.books where account_id = acc; delete from bc.pathways where account_id = acc;
  delete from bc.concepts where account_id = acc; delete from bc.notes where account_id = acc;
  delete from bc.questions where account_id = acc; delete from bc.quizzes where account_id = acc;
  delete from bc.quiz_attempts where account_id = acc; delete from bc.teachbacks where account_id = acc;
  delete from bc.conversations where account_id = acc; delete from bc.activity where account_id = acc;
  delete from bc.prefs where account_id = acc; delete from bc.ai_usage where account_id = acc;
end $$;

-- Read one scanned page's text (bodies are left out of the snapshot to keep it small).
create or replace function public.bc_page_text(p_token text, p_book uuid, p_chapter uuid default null)
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := bc._acc(p_token);
begin
  return coalesce((select json_agg(json_build_object('id',id,'page_number',page_number,'chapter_id',chapter_id,'body',body,'verified',verified) order by page_number)
    from bc.pages where account_id = acc and book_id = p_book and (p_chapter is null or chapter_id = p_chapter)), '[]');
end $$;

-- Used only by the book-club-ai edge function (service role) to check a token and count AI calls.
create or replace function public.bc_ai_gate(p_token text, p_task text, p_per_hour int default 120, p_per_day int default 600)
returns json language plpgsql security definer set search_path = '' as $$
declare acc uuid := pp._account(p_token); h int; d int;
begin
  if acc is null then return json_build_object('ok', false, 'error', 'Signed out. Sign in again.'); end if;
  delete from bc.ai_usage where at < now() - interval '2 days';
  select count(*) filter (where at > now() - interval '1 hour'), count(*) into h, d from bc.ai_usage where account_id = acc and at > now() - interval '1 day';
  if h >= p_per_hour or d >= p_per_day then return json_build_object('ok', false, 'error', 'AI limit reached for now. Try again in a bit.'); end if;
  insert into bc.ai_usage(account_id, task) values (acc, left(p_task, 40));
  return json_build_object('ok', true, 'account', acc);
end $$;
revoke execute on function public.bc_ai_gate(text, text, int, int) from public, anon, authenticated;

revoke all on all functions in schema bc from public, anon, authenticated;
revoke execute on function public.bc_list(text,text,jsonb,int), public.bc_save(text,text,jsonb), public.bc_delete(text,text,uuid[]),
  public.bc_snapshot(text), public.bc_save_prefs(text,jsonb), public.bc_export(text), public.bc_delete_everything(text,text),
  public.bc_page_text(text,uuid,uuid) from public;
grant execute on function public.bc_list(text,text,jsonb,int), public.bc_save(text,text,jsonb), public.bc_delete(text,text,uuid[]),
  public.bc_snapshot(text), public.bc_save_prefs(text,jsonb), public.bc_export(text), public.bc_delete_everything(text,text),
  public.bc_page_text(text,uuid,uuid) to anon, authenticated;
grant execute on function public.bc_ai_gate(text, text, int, int) to service_role;

-- migration "book_club_about_source": who wrote a book's overview text (ai_general / ai_from_pages / me)
alter table bc.books add column if not exists about_source text;
-- migration "book_club_helper_search_path"
alter function bc._fk_map() set search_path = '';
alter function bc._tables() set search_path = '';
