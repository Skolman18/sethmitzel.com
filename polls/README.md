# Polls

Election polls on sethmitzel.com.

- `index.html` + `vote.js`: the voter page. On the first visit, people answer the intro
  questions (gender, age group, voted in 2024, who they voted for if they did, voted in
  2026, education, party, state). They answer these once; the answers are saved in their
  browser. People who answered before new intro questions were added are asked only the
  new ones. Then they see the open polls. After voting they can share the poll link.
  Arriving from a poll link shows that poll's title above the intro questions.
- `manage.html` + `manage.js`: the poll manager (sign-in required). Make, edit, open,
  close and delete polls; see results with breakdowns; export to Excel; make PNG
  graphics for social media. Questions can be pick one, pick several (with an optional
  limit) or a 1 to 5 scale, can shuffle their choices for each voter (Undecided, Other,
  None and similar stay last), and can have an "Other (write in)" choice. Polls can close
  automatically at a set time. Results can be shown raw or weighted (raking to U.S.
  Census shares of adults by gender, age and education; under-18 answers left out).
- `common.js`: Supabase connection and the intro questions.
- `pow-worker.js`: the bot check. Before each vote the browser solves a small
  proof-of-work puzzle from `get_challenge` (well under a second on a phone).
- `og.png`: the image shown when the polls link is shared on social media.
- `vendor/`: copies of supabase-js 2.120.0 and SheetJS 0.18.5 (Excel export), so the
  pages don't depend on a CDN.

## Backend
Supabase project `sethmitzel-polls` (ref `yrkwfjhmlueelbqxveqo`). `schema.sql` is the setup
that was applied. The publishable key in `common.js` is safe to be public: row level
security decides what anyone can do.

- Voters never write to tables directly. They call `submit_response`, which checks the
  poll is open, that every question has a valid answer, one response per voter per poll
  (unique constraint), a per-poll cap of answers per internet connection (salted hash of
  the IP; the IP itself is not stored), a rate limit of 60 answers per hour per connection,
  and the bot check: a single-use challenge, solved at least 3 seconds after it was issued.
- Only the manager can read responses or change polls. The manager is the account whose
  confirmed email matches `admin_email` in the private `private.config` table. That table
  is not reachable through the API.
