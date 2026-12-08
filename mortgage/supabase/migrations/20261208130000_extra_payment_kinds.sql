-- Phase 4 — Extra Payment Planner: new extra_payment_rules kinds.
--
-- The Phase 2 table accepted only 'monthly' | 'annual' | 'lump'. Phase 4
-- adds 'biweekly' and 'per-year' (the engine learns them at the same
-- time; storing a kind the engine cannot consume would silently drop
-- user data from schedules — see the 20261208120000_tables.sql comment).
--
-- Column -> engine rule field mapping (engine: normalizeExtraRule):
--   kind            -> kind ('monthly' | 'annual' | 'lump' | 'biweekly' | 'per-year')
--   amount_cents    -> amountCents (monthly / annual / lump amount;
--                      per-year: the MONTHLY extra for that loan year;
--                      biweekly: always 0 — the extra is derived from
--                      the regular payment, half of it in months with a
--                      third biweekly due date)
--   start_month     -> startMonth (1-based payment number; for 'lump' this
--                      IS the payment month the lump sum fires in)
--   end_month       -> endMonth (1-based payment number, nullable)
--   month_of_year   -> month (annual: 1-12; per-year: the lump's month,
--                      default 12; null for other kinds)
--   loan_year       -> year (per-year only: 1-based loan year)
--   lump_cents      -> lumpCents (per-year only: the year's one-time lump)
--
-- RLS is unchanged: the owner policy on this table (20261208122000_rls.sql)
-- already scopes every row through its parent mortgage's owner, so the
-- new kinds and columns inherit the same protection. No new policy needed.
--
-- This file is additive only: it never edits an earlier migration.

alter table public.extra_payment_rules
  add column if not exists loan_year integer,
  add column if not exists lump_cents bigint;

-- Kind check: add 'biweekly' and 'per-year'. (Inline checks get
-- auto-generated names: extra_payment_rules_kind_check.)
alter table public.extra_payment_rules
  drop constraint if exists extra_payment_rules_kind_check;
alter table public.extra_payment_rules
  add constraint extra_payment_rules_kind_check
  check (kind in ('monthly', 'annual', 'lump', 'biweekly', 'per-year'));

-- amount_cents: biweekly rows store 0 (derived amount); every other kind
-- still needs a positive amount, except per-year where 0 means "lump only".
alter table public.extra_payment_rules
  drop constraint if exists extra_payment_rules_amount_cents_check;
alter table public.extra_payment_rules
  add constraint extra_payment_rules_amount_cents_check
  check (amount_cents >= 0);
alter table public.extra_payment_rules
  add constraint extra_rule_biweekly_amount_zero
  check (kind <> 'biweekly' or amount_cents = 0);

-- month_of_year: required for annual and per-year (the lump month),
-- forbidden for the other kinds.
alter table public.extra_payment_rules
  drop constraint if exists extra_rule_annual_needs_month;
alter table public.extra_payment_rules
  drop constraint if exists extra_rule_non_annual_no_month;
alter table public.extra_payment_rules
  add constraint extra_rule_annual_peryear_needs_month
  check (kind not in ('annual', 'per-year') or month_of_year is not null);
alter table public.extra_payment_rules
  add constraint extra_rule_other_kinds_no_month
  check (kind in ('annual', 'per-year') or month_of_year is null);

-- loan_year / lump_cents belong to per-year rows only.
alter table public.extra_payment_rules
  add constraint extra_rule_peryear_needs_year
  check (kind <> 'per-year' or loan_year is not null);
alter table public.extra_payment_rules
  add constraint extra_rule_other_kinds_no_year
  check (kind = 'per-year' or loan_year is null);
alter table public.extra_payment_rules
  add constraint extra_rule_other_kinds_no_lump
  check (kind = 'per-year' or lump_cents is null);
alter table public.extra_payment_rules
  add constraint extra_rule_lump_cents_nonnegative
  check (lump_cents is null or lump_cents >= 0);
alter table public.extra_payment_rules
  add constraint extra_rule_loan_year_positive
  check (loan_year is null or loan_year >= 1);
