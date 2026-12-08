# Privacy Policy — Mortgage Planning Platform

**Effective:** December 8, 2026
**Product:** the Mortgage Planning Platform at sethmitzel.com/mortgage.html
**Owner:** Seth Mitzel (sethmitzel.com)

Plain version first: this tool helps you plan a mortgage. You can use the whole calculator without an account, and when you do, nothing you type leaves your browser. If you create an account so you can save your work, we store only the mortgage details you enter — never your Social Security number, bank or lender account numbers, lender logins, or mortgage statements.

## Two ways to use it

### Guests — no account, nothing leaves your browser

- You can use the full calculator without signing in or creating an account.
- Your inputs (home price, down payment, rate, term, taxes, insurance, extra payments, scenarios) are kept in your own browser's local storage, under one versioned key (`mortgage-platform/v1`). Nothing is sent to any server.
- Clearing your browser data erases it. We cannot see it, recover it, or delete it for you — it was never on our side.
- If you later create an account, you will be offered a one-click import of your browser-saved work into your first saved mortgage. It never merges or overwrites silently — you choose.

### Signed-in users — your data is saved to your account

Creating an account is optional, and is only needed to save mortgages, scenarios, and payment history across devices.

**What we store, and why:**

| What | Why |
|---|---|
| Account email and display name | To identify your account, sign you in, and send password-reset emails |
| Mortgage inputs (purchase price, down payment, rate, term, start and first-payment dates, property tax, homeowners insurance, PMI, HOA) | So your saved mortgages load the way you left them |
| Extra-payment rules (monthly, annual, biweekly, lump-sum, per-year) | So your payoff plans are saved |
| Scenarios (named what-if copies of a mortgage) | So your comparisons are saved |
| Payment records (actual payments you log: date, principal/interest/escrow/extra split, late fees, notes, verified balances) | So your actual-vs-planned tracking works |
| Home-value assumptions (current estimated value, appreciation assumptions) | So your equity projections are saved |

**What we never ask for or store:** Social Security numbers, bank or lender account numbers, lender usernames or passwords, mortgage statements or documents, income, or credit information. The product never asks for any of these. Do not send them to us.

**What we never store at all:** schedules, payoff dates, interest totals, and equity projections are recomputed in your browser every time from the inputs above. They are outputs, not stored data.

## Where your data lives

- Signed-in data lives in a Supabase Postgres database, in a dedicated project (`sethmitzel-mortgage`) used only for this product — never mixed with any other project on the site.
- Row-level security (RLS) is enabled on every table: you can only read, change, or delete rows that belong to your account. Anonymous (not signed in) access gets nothing.
- Passwords are handled by Supabase Auth. We never see or store your password. Optional authenticator-app (TOTP) two-factor sign-in is offered; it is not required.

## Export and deletion

- **Export:** download all of your data as JSON from your account settings at any time. This is your backup and your way out — the data is yours.
- **Delete your account:** in account settings, choose delete account. You will be prompted to export your data first. Deleting removes your profile and all of your mortgages, rules, scenarios, payment records, and home-value assumptions. There is no recovery after deletion.
- **Can't sign in to delete?** Contact the site owner through sethmitzel.com and ask for your account to be deleted. We will confirm the request belongs to you before acting on it.

## Logs

- Database and auth logs are kept for 7 days (the Supabase Pro retention period), then dropped. They exist to spot abuse and fix sign-in problems, not to profile you.

## Analytics

- None that sends your financial inputs anywhere. The calculator runs no third-party analytics that receive mortgage data. If that ever changes, this policy will be updated first.

## Estimates, not advice

- Everything the tool shows is a planning estimate, not a loan offer, not underwriting, and not financial advice. Verify rates, payoff figures, and prepayment rules with your lender.

## Changes to this policy

- The date at the top changes when this policy changes. Material changes will be noted in the app. Continued use after a change means you accept the updated policy.
