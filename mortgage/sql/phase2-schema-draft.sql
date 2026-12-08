-- ============================================================================
-- DRAFT — DO NOT APPLY — Phase 2 only.
-- This file must NEVER be applied in Phase 1. There is no database in
-- Phase 1, no Supabase project for this product yet, and no auth.
-- This is a design draft so the Phase 1 engine's input/output types match
-- the future tables and Phase 2 needs no engine rework.
-- ============================================================================
--
-- Source: ~/workspace/your_files/mortgage-platform-audit-plan.md
--   §3 Phase 1 item 10 (draft the data model alongside the engine),
--   §3 Phase 2 item 3 (schema + migrations), §3.0 (Supabase backend).
--
-- ENGINE CONTRACT THIS DDL MATCHES
--   The engine works in integer cents (bigint) for all money and in
--   numeric percent (e.g. 6.625) for rates, per plan §3 Phase 1 items 4–5.
--   Column types below mirror those engine types exactly:
--     money            -> bigint (integer cents; $340,000 = 34000000)
--     annual rate      -> numeric(6,3) (percent, e.g. 6.625; range 0–25
--                         matches the current UI clamp, plan §1.2)
--     term             -> integer years (15/30 today; 10/20/25/custom in
--                         Phase 3, plan §3 Phase 3 item 5)
--     dates            -> date / timestamptz as appropriate
--     overrides/rules  -> jsonb (engine consumes plain JSON objects)
--   Engine functions that consume these rows: monthlyPayment,
--   buildSchedule, yearlySummary, applyExtraPayments, payoffDate,
--   equityProjection, compareScenarios, refinance, affordability,
--   payoffTargetPayment (plan §3 Phase 1 item 4).
--
-- DERIVED VS STORED — applies to every table below
--   DERIVED (never stored; recomputed by the engine from the inputs):
--     monthly amortization schedules, yearly rollups, equity projections,
--     payoff dates, interest totals, scenario comparison figures.
--   STORED AS FACT (inputs + actuals + verified balances only):
--     mortgage inputs, extra-payment rules, scenario snapshots,
--     actual payment records, home-value assumptions.
--   A row in this schema is a fact the user entered or verified. Anything
--   the engine can recompute deterministically is not a row.
--
-- RLS — READ THE COMMENT BLOCK AT THE END OF THIS FILE BEFORE ANYTHING ELSE.
--   The policy shapes in this draft are COMMENTED OUT. They are not
--   reviewed, not tested, and not to be applied. RLS policies + negative
--   tests are Phase 2 work (plan §3 Phase 2 item 4).
--
-- Money convention: integer cents everywhere. The engine rounds half away
-- from zero at each payment step; the final payment absorbs the remainder
-- (plan §3 Phase 1 item 5). Do NOT store dollars as float/numeric.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- profiles
-- One row per auth.users id, created by trigger on sign-up.
-- DERIVED: nothing. STORED AS FACT: the user's display name + signup time.
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trigger: create the profile row automatically when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', null))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- mortgages
-- One row per saved mortgage. One user may have several (current home,
-- past home, what-if copies). This is the ownership root: every child
-- table references mortgages.id, and RLS on child tables resolves
-- ownership through this table's owner_id.
-- DERIVED: nothing — no schedules, balances, payoff dates, or equity are
--   stored here. STORED AS FACT: the inputs the engine needs plus status.
-- Money: bigint cents. Rate: numeric percent (6.625 = 6.625%).
-- ----------------------------------------------------------------------------
create table public.mortgages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  -- Purchase / loan inputs (engine inputs, plain values)
  purchase_price_cents bigint not null check (purchase_price_cents > 0),
  down_payment_cents bigint not null default 0
    check (down_payment_cents >= 0),
  down_payment_percent numeric(5,2) check (down_payment_percent >= 0 and down_payment_percent <= 100),
  loan_amount_cents bigint not null check (loan_amount_cents > 0),
  annual_rate numeric(6,3) not null check (annual_rate >= 0 and annual_rate <= 25),
  term_years integer not null check (term_years > 0 and term_years <= 40),
  start_date date,
  first_payment_date date,
  -- Recurring housing costs (engine inputs)
  annual_tax_cents bigint not null default 0 check (annual_tax_cents >= 0),
  annual_insurance_cents bigint not null default 0 check (annual_insurance_cents >= 0),
  monthly_pmi_cents bigint not null default 0 check (monthly_pmi_cents >= 0),
  monthly_hoa_cents bigint not null default 0 check (monthly_hoa_cents >= 0),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint down_payment_not_above_price
    check (down_payment_cents <= purchase_price_cents),
  constraint loan_matches_price_minus_down
    check (loan_amount_cents = purchase_price_cents - down_payment_cents)
);

create index idx_mortgages_owner_id on public.mortgages (owner_id);
create index idx_mortgages_owner_status on public.mortgages (owner_id, status);

-- ----------------------------------------------------------------------------
-- extra_payment_rules
-- Extra-principal rules attached to a mortgage. The engine's
-- applyExtraPayments consumes these; the current app's single annual-extra
-- input is the "simple mode" of this table (plan §3 Phase 4 item 5).
-- DERIVED: nothing — interest saved / payoff shift are engine outputs.
-- STORED AS FACT: the rules themselves.
-- kind: monthly | annual | biweekly | lump-sum | per-year
--   monthly   : amount applied every month from start_month to end_month
--   annual    : amount applied once per year in month_of_year (1–12)
--   biweekly  : amount applied every 2 weeks (26 half-payments/yr model)
--   lump-sum  : one-off amount on start_date
--   per-year  : amount for a single year; year is the loan year (1-based)
-- amount: bigint cents. Months are 1-based payment numbers (start_month
--   1 = first scheduled payment). Dates bound the rule's active window.
-- ----------------------------------------------------------------------------
create table public.extra_payment_rules (
  id uuid primary key default gen_random_uuid(),
  mortgage_id uuid not null references public.mortgages (id) on delete cascade,
  kind text not null check (kind in ('monthly', 'annual', 'biweekly', 'lump-sum', 'per-year')),
  amount_cents bigint not null check (amount_cents > 0),
  start_date date,
  end_date date,
  start_month integer check (start_month is null or start_month >= 1),
  end_month integer check (end_month is null or end_month >= 1),
  year integer check (year is null or year >= 1),
  month_of_year integer check (month_of_year is null or (month_of_year >= 1 and month_of_year <= 12)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint extra_rule_dates_ordered
    check (start_date is null or end_date is null or start_date <= end_date),
  constraint extra_rule_months_ordered
    check (start_month is null or end_month is null or start_month <= end_month)
);

create index idx_extra_rules_mortgage_id on public.extra_payment_rules (mortgage_id);

-- ----------------------------------------------------------------------------
-- scenarios
-- Named what-if copies of a mortgage's inputs. The original mortgage is
-- never mutated by experimenting (plan §3 Phase 6 item 4): a scenario
-- holds a full overrides snapshot, and compareScenarios runs the engine
-- against each snapshot.
-- DERIVED: nothing — comparison figures are computed, not stored.
-- STORED AS FACT: the snapshot itself (rate/term/extra-rules snapshot).
-- overrides jsonb shape (keys are engine input names, values in engine
-- units — cents for money, numeric percent for rates):
--   { "annual_rate": 5.5, "term_years": 15,
--     "extra_payment_rules": [ { "kind": "monthly", "amount_cents": 20000 } ],
--     "down_payment_cents": 10000000, "purchase_price_cents": 42500000 }
-- ----------------------------------------------------------------------------
create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  mortgage_id uuid not null references public.mortgages (id) on delete cascade,
  name text not null,
  overrides jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_scenarios_mortgage_id on public.scenarios (mortgage_id);

-- ----------------------------------------------------------------------------
-- payment_records
-- Actual payments the user made, vs the engine's scheduled payments.
-- This is the one table that records reality rather than a plan, and it
-- is what Phase 8 (actual vs projected balance) is built on.
-- DERIVED: nothing — scheduled figures come from buildSchedule at read
--   time; this table holds only what actually happened.
-- STORED AS FACT: actual date + actual split + late fees + notes, and
--   verified balances when the user enters one from a statement.
-- scheduled_payment_number: 1-based number of the scheduled payment
--   this actual payment corresponds to (null if it matches none, e.g.
--   an unscheduled extra payment).
-- ----------------------------------------------------------------------------
create table public.payment_records (
  id uuid primary key default gen_random_uuid(),
  mortgage_id uuid not null references public.mortgages (id) on delete cascade,
  scheduled_payment_number integer check (scheduled_payment_number is null or scheduled_payment_number >= 1),
  actual_payment_date date not null,
  principal_cents bigint not null default 0 check (principal_cents >= 0),
  interest_cents bigint not null default 0 check (interest_cents >= 0),
  escrow_cents bigint not null default 0 check (escrow_cents >= 0),
  extra_cents bigint not null default 0 check (extra_cents >= 0),
  late_fees_cents bigint not null default 0 check (late_fees_cents >= 0),
  verified_balance_cents bigint check (verified_balance_cents is null or verified_balance_cents >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_payment_records_mortgage_id on public.payment_records (mortgage_id);
create index idx_payment_records_mortgage_date on public.payment_records (mortgage_id, actual_payment_date);

-- ----------------------------------------------------------------------------
-- home_value_assumptions
-- Current estimated home value + appreciation assumptions. Feeds the
-- engine's equityProjection. Appreciation never changes the mortgage
-- balance (plan §3 Phase 5 item 4) — it only moves the value side.
-- DERIVED: nothing — future values / equity are engine outputs.
-- STORED AS FACT: the user's current-value estimate and their
--   appreciation assumptions.
-- appreciation_rules jsonb: per-year annual appreciation percent, e.g.
--   { "default_percent": 3.0, "per_year": { "1": 2.0, "2": 4.0 } }
--   (percent, numeric — same unit as annual_rate).
-- ----------------------------------------------------------------------------
create table public.home_value_assumptions (
  id uuid primary key default gen_random_uuid(),
  mortgage_id uuid not null references public.mortgages (id) on delete cascade,
  current_value_cents bigint not null check (current_value_cents > 0),
  appreciation_rules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_home_value_mortgage_id on public.home_value_assumptions (mortgage_id);

-- ============================================================================
-- RLS POLICY SHAPES — COMMENTED OUT, NOT ACTIVE, NOT REVIEWED, NOT APPLIED.
-- ============================================================================
--
-- Everything below is a SHAPE ONLY. It is commented out on purpose.
-- RLS policies + negative tests are Phase 2 work (plan §3 Phase 2 item 4),
-- and no policy in this draft is to be treated as reviewed or applied.
--
-- Intended shape, per plan §3 Phase 2 item 4:
--   * A user can SELECT / INSERT / UPDATE / DELETE only rows where
--     owner_id = auth.uid() (directly on profiles and mortgages, or via
--     the parent mortgage's owner for child tables).
--   * anon gets nothing on any table.
--   * RLS must be ENABLED on every table — a table with RLS never
--     enabled is the exact failure mode that hit the owner's EasyToGive
--     project three times (Oct 6, Nov 3, Dec 8, 2026: public.rate_limits,
--     flagged publicly accessible). Enabling RLS is part of the policy
--     work, not an afterthought.
--   * Negative tests are mandatory before any deploy that touches
--     policies: a second account must be proven unable to read user A's
--     rows, and anon must be proven unable to read anything.
--   * An auth-failure audit log (security_events-style, following the
--     polls project's log_auth_attempt() precedent) is Phase 2 scope.
--
-- Draft shapes (DO NOT UNCOMMENT AND APPLY WITHOUT PHASE 2 REVIEW):
--
--   alter table public.profiles enable row level security;
--   alter table public.mortgages enable row level security;
--   alter table public.extra_payment_rules enable row level security;
--   alter table public.scenarios enable row level security;
--   alter table public.payment_records enable row level security;
--   alter table public.home_value_assumptions enable row level security;
--
--   -- profiles: a user owns exactly their own row.
--   create policy "profiles_select_own" on public.profiles
--     for select using (id = auth.uid());
--   create policy "profiles_update_own" on public.profiles
--     for update using (id = auth.uid()) with check (id = auth.uid());
--   -- (INSERT on profiles is via the handle_new_user() trigger, not the
--   --  client; no client INSERT policy is intended.)
--
--   -- mortgages: owner only, all operations.
--   create policy "mortgages_owner_all" on public.mortgages
--     for all using (owner_id = auth.uid())
--     with check (owner_id = auth.uid());
--
--   -- Child tables: ownership resolved through the parent mortgage.
--   -- (One shape per table; extra_payment_rules shown, others identical
--   --  with their table name substituted.)
--   create policy "extra_payment_rules_owner_all" on public.extra_payment_rules
--     for all using (
--       exists (select 1 from public.mortgages m
--               where m.id = extra_payment_rules.mortgage_id
--                 and m.owner_id = auth.uid())
--     )
--     with check (
--       exists (select 1 from public.mortgages m
--               where m.id = extra_payment_rules.mortgage_id
--                 and m.owner_id = auth.uid())
--     );
--
--   -- scenarios / payment_records / home_value_assumptions: same shape
--   -- as extra_payment_rules, with the table name substituted.
--
--   -- anon: no policy grants anything to anon. Verify with a negative
--   -- test (anon SELECT returns zero rows / permission denied), do not
--   -- assume it from the absence of a policy.
--
-- ============================================================================
-- END OF DRAFT — DO NOT APPLY — Phase 2 only.
-- ============================================================================
