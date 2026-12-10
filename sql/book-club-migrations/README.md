# Book Club database migrations

Supabase project `sethmitzel-polls` (`yrkwfjhmlueelbqxveqo`). The original schema is `../book-club.sql`
(applied as `book_club_tables`, `book_club_functions`, `book_club_ai_gate_grant`, `book_club_about_source`,
`book_club_helper_search_path`). Everything after that is here, in order. All are additive: no table is
dropped or recreated and no existing row is deleted.

| File | Status | What it does | Rollback |
|---|---|---|---|
| 0006_fsrs6_atomic_reviews.sql | **Applied** (`book_club_0006_fsrs6_atomic_reviews`) | FSRS-6 in SQL, `bc_record_answer` (one transaction, row lock, idempotency key, server time), `bc_introduce`, review/memory columns, replay of existing reviews under FSRS-6 (old values kept in `memory.legacy`) | Drop new functions/columns; `memory.legacy` holds the previous values |
| 0007_sources_integrity.sql | **Applied** (`book_club_0007_sources_integrity`) | Computed `citation_status` (triggers), quotation check for book highlights, link status/confidence/sources, JSON shape checks, FKs/indexes, size limits, optimistic concurrency in `bc_save`, `bc_start_quiz`, AI burst limit | Drop triggers/new columns; re-create previous `bc_save` from `../book-club.sql` |
| 0008_privileges_and_touch.sql | **Applied** (`book_club_0008_privileges_and_touch` + `book_club_0008b_restore_public_defaults`) | `updated_at` uses `clock_timestamp()`; private helper functions no longer executable by `anon`. 0008b restored the schema-wide default grant that a step in 0008 had briefly removed (other site tools were checked afterwards) | `grant execute` on the helpers back to public |
| 0009_review_writes_via_rpc_only.sql | **Applied** (`book_club_0009_review_writes_via_rpc_only`, after the new frontend went live; 8/8 tests passed) | Stops `bc_save`/`bc_delete` writing review history directly, so the schedule can only change through `bc_record_answer` | Re-run section 7 of 0007 and `bc_delete` from `../book-club.sql` |
| 0010_personal_library.sql | **Prepared — apply before merging the Personal Library frontend** (tested in a rolled-back transaction: 8/8) | `owned`, `studying`, `format`, `shelf`, `owned_note`, `acquired_on` on books; every existing book stays in My Books | Drop those six columns |

**Order of deployment for 0009:** merge and publish the new frontend first (it no longer writes those tables
directly), then apply 0009. Applying it while the old frontend is live would make its answers fail to save.

Tests: `../tests/book-club-db-tests.sql` (74 checks, last run passed 74/74 against production inside a rolled-back transaction) and `../tests/book-club-0009-tests.sql` (for 0009; 8/8 passed after applying). Always wrap them in `begin; … rollback;` so nothing is kept.
