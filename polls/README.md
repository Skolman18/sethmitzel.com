# Polls

Election polls on sethmitzel.com.

- `index.html` + `vote.js`: the voter page. On the first visit, people answer five
  questions (gender, age group, voted in 2024, voted in 2026, education). They answer
  these once; the answers are saved in their browser. Then they see the open polls.
- `manage.html` + `manage.js`: the poll manager (sign-in required). Make, edit, open,
  close and delete polls; see results with breakdowns; export to Excel; make PNG
  graphics for social media.
- `common.js`: Supabase connection and the five intro questions.
- `vendor/`: copies of supabase-js 2.120.0 and SheetJS 0.18.5 (Excel export), so the
  pages don't depend on a CDN.

## Backend
Supabase project `sethmitzel-polls` (ref `yrkwfjhmlueelbqxveqo`). `schema.sql` is the setup
that was applied. The publishable key in `common.js` is safe to be public: row level
security decides what anyone can do.

- Voters never write to tables directly. They call `submit_response`, which checks the
  poll is open, that every question has a valid answer, one response per voter per poll
  (unique constraint), a per-poll cap of answers per internet connection (salted hash of
  the IP; the IP itself is not stored), and a rate limit of 60 answers per hour per connection.
- Only the manager can read responses or change polls. The manager is the account whose
  confirmed email matches `admin_email` in the private `private.config` table. That table
  is not reachable through the API.
