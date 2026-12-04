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
  Sign-in is password + authenticator-app code (TOTP, required every time); see
  "Manager sign-in" below.
- `mfa-enforcement.sql`: makes the database itself require the second factor for all
  manager access, adds the sign-in activity log, and lets the sign-in page hide account
  creation once a manager exists.
- `voter-answers.sql`: `my_answers`, so voters can look back at their own answers.
- `share/` + `generate-share-page.py`: per-poll share pages (see "Sharing a poll").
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

## Looking back at a poll you answered

A poll you already answered can be opened again from its card ("View your
answers") or its link. It shows the questions with your answers highlighted
and the options disabled — there is no submit button and a second vote is
rejected by the database, so a vote can't be changed.

Your answers are kept in your own browser (localStorage) when you vote, so
the highlights show on that computer right away. To see them on a different
computer, run `voter-answers.sql` in the Supabase SQL Editor once — it adds
a `my_answers` function that returns only your own answers for a poll, and
nothing else about anyone's responses.

## Sharing a poll (per-poll preview)

Each open poll has a share page, `polls/share/<poll-id>.html`, whose Open
Graph / Twitter tags are that poll — its title and description — so pasting
its link into X, Facebook or a text shows the poll itself, not the generic
Polls page. A browser opening the link is redirected by JavaScript to the
real poll (`polls/#poll=<id>`); a social crawler that doesn't run JavaScript
stays on the share page and reads its tags. The preview image is still the
generic Polls image (`og.png`); the title and text are per-poll.

The Share buttons, X/Facebook links and copied links all point at the share
page, not at the `#poll=` link directly.

New poll? Make its share page before (or right after) opening it:
`python3 polls/generate-share-page.py <poll-id> "<title>" "<description>"`,
then push the new file and `polls/share/index.json` to main. Without that file, sharing
the poll uses the plain `polls/#poll=<id>` link (the page checks
`share/index.json`, which the script keeps up to date), so the link still works; it just shows the generic
Polls preview instead of the poll's own title.

## Manager sign-in (only the owner gets in)

Voters need no account and no email to vote — that has not changed. The manager is
different: password (at least 16 characters) **plus** a 6-digit code from an
authenticator app, every sign-in. A password alone never opens the manager, and
`mfa-enforcement.sql` makes the database enforce the same rule, so bypassing the
page's JavaScript does not help.

Setup, in order:
1. In Supabase: Authentication > Multi-Factor Authentication — turn on TOTP.
   Also turn on Authentication > Providers > Email > "Leaked password protection"
   if it is off.
2. In the Supabase SQL Editor, run `mfa-enforcement.sql` (project
   `sethmitzel-polls`).
3. Go to sethmitzel.com/polls/manage.html and sign in with the manager email.
   If no manager account exists yet, use "First time? Create the manager account"
   — that link disappears once a manager exists. Then scan the QR code with an
   authenticator app (Google Authenticator, 1Password, Authy) and enter the code.
4. Optional, after the manager account exists: Authentication > Providers >
   Email — turn off "Allow new users to sign up". The page already hides the
   signup link at that point; this closes the door in Supabase too.

If the authenticator is lost: in Supabase, Authentication > Users > the manager
account > MFA factors — remove the factor, then sign in again and set up a new
one. Only the Supabase project owner can do that step.

Sign-in activity: failed sign-ins, signup attempts and password-reset requests
are logged with the email that was tried, in `security_events` (only the
manager can read it). The manager dashboard shows the last 20 under
"Sign-in activity". Signups are also listed in Supabase Authentication > Users
— that is the database where an account-creation email is gathered.
