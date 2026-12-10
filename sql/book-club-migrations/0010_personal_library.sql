-- Book Club 0010 — Personal Library: mark which books you own, and keep owned books you aren't studying
-- out of My Books.
--
-- Additive and backward-compatible. Every existing book keeps showing in My Books (studying defaults to true)
-- and is not marked as owned (owned defaults to false). No data is changed or deleted.
-- The old frontend ignores the new columns; bc_save / bc_snapshot / bc_export pick them up automatically.
--
-- Rollback: alter table bc.books drop column owned, drop column studying, drop column format,
--           drop column shelf, drop column owned_note, drop column acquired_on;  (drops only these values)

alter table bc.books add column if not exists owned boolean not null default false;
alter table bc.books add column if not exists studying boolean not null default true;
alter table bc.books add column if not exists format text;
alter table bc.books add column if not exists shelf text;
alter table bc.books add column if not exists owned_note text;
alter table bc.books add column if not exists acquired_on date;

alter table bc.books drop constraint if exists books_format_check;
alter table bc.books add constraint books_format_check check (format is null or format in ('hardcover', 'paperback', 'ebook', 'audiobook', 'other'));
alter table bc.books drop constraint if exists books_owned_text_size;
alter table bc.books add constraint books_owned_text_size check (coalesce(length(shelf), 0) <= 200 and coalesce(length(owned_note), 0) <= 4000);
-- a book has to be on at least one of the two shelves
alter table bc.books drop constraint if exists books_somewhere;
alter table bc.books add constraint books_somewhere check (owned or studying);

create index if not exists books_owned on bc.books(account_id) where owned;
