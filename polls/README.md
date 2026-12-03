# Polls

Election polls on sethmitzel.com.

- `index.html` + `vote.js`: the voter page. On the first visit, people answer five
  questions (gender, age group, voted in 2024, voted in 2026, education). They answer
  these once; the answers are saved in their browser. Then they see the open polls.
- `manage.html` + `manage.js`: the poll manager (sign-in required). Make, edit, open,
  close and delete polls; see results with breakdowns; export to Excel; make PNG
  graphics for social media. Sign-in is password + authenticator-app code (TOTP,
  required every time); see "Manager sign-in" below.
- `mfa-enforcement.sql`: second migration — makes the database itself require the
  second factor for all manager access, adds the sign-in activity log, and lets
  the sign-in page hide account creation once a manager exists.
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
