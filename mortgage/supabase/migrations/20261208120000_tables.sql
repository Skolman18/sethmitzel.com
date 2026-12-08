-- ============================================================================
-- Mortgage Planning Platform — Supabase migration 0001
-- Tables (no RLS yet — see 20261208122000_rls.sql)
--
-- Applies to a FRESH Supabase project (e.g. sethmitzel-mortgage). Never
-- apply to the polls or EasyToGive projects. Run in order with the other
-- files in this directory (see ../README.md).
--
-- Supersedes mortgage/sql/phase2-schema-draft.sql, which is kept as a
-- historical draft and must NOT be applied. Changes vs the draft are
-- listed in ../README.md ("Schema changes vs the Phase 1 draft").
--
-- ENGINE CONTRACT (mortgage/src/engine/mortgage-engine.js)
--   money -> bigint integer cents ($340,000 = 34000000)
--   rates -> numeric(6,3) percent (6.625 = 6.625%)
--   term  -> integer years
--   extra-payment rules -> the engine's normalizeExtraRule shape:
--     kinds 'monthly' | 'annual' | 'lump'; 1-based payment-month numbers
--     (start_month / end_month); annual rules fire in month_of_year (1-12);
--     lump rules fire in the payment month stored in start_month.
--
-- DERIVED VS STORED — applies to every table below
--   DERIVED (never stored; recomputed by the engine from the inputs):
--     monthly amortization schedules, yearly rollups, equity projections,
--     payoff dates, interest totals, scenario comparison figures.
--   STORED AS FACT (inputs + actuals + verified balances only):
--     mortgage inputs, extra-payment rules, scenario snapshots,
--     actual payment records, home-value assumptions.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- profiles
-- One row per auth.users id, created by the handle_new_user() trigger on
-- sign-up (see 20261208121000_functions_triggers.sql). Never inserted by
-- the client — there is intentionally no client INSERT policy (see RLS).
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
  -- Display label for the dashboard (user has several mortgages).
  -- Nullable: older rows / API inserts may not set it.
  name text,
  -- Purchase / loan inputs (engine inputs, plain values)
  purchase_price_cents bigint not null check (purchase_price_cents > 0),
  down_payment_cents bigint not null default 0
    check (down_payment_cents >= 0),
  down_payment_percent numeric(5,2)
    check (down_payment_percent >= 0 and down_payment_percent <= 100),
  loan_amount_cents bigint not null check (loan_amount_cents > 0),
  annual_rate numeric(6,3) not null
    check (annual_rate >= 0 and annual_rate <= 25),
  term_years integer not null check (term_years > 0 and term_years <= 40),
  start_date date,
  first_payment_date date,
  -- Recurring housing costs (engine inputs)
  annual_tax_cents bigint not null default 0 check (annual_tax_cents >= 0),
  annual_insurance_cents bigint not null default 0
    check (annual_insurance_cents >= 0),
  monthly_pmi_cents bigint not null default 0 check (monthly_pmi_cents >= 0),
  monthly_hoa_cents bigint not null default 0 check (monthly_hoa_cents >= 0),
  status text not null default 'active'
    check (status in ('active', 'archived')),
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
--
-- Column -> engine rule field mapping (engine: normalizeExtraRule):
--   kind            -> kind ('monthly' | 'annual' | 'lump')
--   amount_cents    -> amountCents
--   start_month     -> startMonth (1-based payment number; for 'lump' this
--                      IS the payment month the lump sum fires in)
--   end_month       -> endMonth (1-based payment number, nullable)
--   month_of_year   -> month (1-12, annual rules only; default 12)
--
-- 'biweekly' and 'per-year' kinds are NOT in this migration: the Phase 1
-- engine accepts only 'monthly' | 'annual' | 'lump' and rejects anything
-- else. They are Phase 4 features — add them (kind values + columns) in a
-- later migration at the same time the engine learns them. Storing a kind
-- the engine cannot consume would silently drop user data from schedules.
-- ----------------------------------------------------------------------------
create table public.extra_payment_rules (
  id uuid primary key default gen_random_uuid(),
  mortgage_id uuid not null references public.mortgages (id) on delete cascade,
  kind text not null check (kind in ('monthly', 'annual', 'lump')),
  amount_cents bigint not null check (amount_cents > 0),
  start_month integer check (start_month is null or start_month >= 1),
  end_month integer check (end_month is null or end_month >= 1),
  month_of_year integer
    check (month_of_year is null or (month_of_year >= 1 and month_of_year <= 12)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint extra_rule_months_ordered
    check (start_month is null or end_month is null or start_month <= end_month),
  -- Kind-specific shape, matching what the engine requires:
  --   annual: fires in one month of each year -> month_of_year required.
  --   monthly: fires every month in range -> month_of_year must be null.
  --   lump: fires once, in the payment month in start_month -> start_month
  --     required, month_of_year must be null.
  constraint extra_rule_annual_needs_month
    check (kind <> 'annual' or month_of_year is not null),
  constraint extra_rule_non_annual_no_month
    check (kind = 'annual' or month_of_year is null),
  constraint extra_rule_lump_needs_start_month
    check (kind <> 'lump' or start_month is not null)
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
  updated_at timestamptz not null default now(),
  -- One name per mortgage: two scenarios called "15-year" under the same
  -- mortgage are a UI ambiguity, not a feature.
  constraint scenarios_mortgage_name_unique unique (mortgage_id, name)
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
--   an unscheduled extra payment). No uniqueness on it: a scheduled
--   payment can legitimately be split across two actual payments.
-- ----------------------------------------------------------------------------
create table public.payment_records (
  id uuid primary key default gen_random_uuid(),
  mortgage_id uuid not null references public.mortgages (id) on delete cascade,
  scheduled_payment_number integer
    check (scheduled_payment_number is null or scheduled_payment_number >= 1),
  actual_payment_date date not null,
  principal_cents bigint not null default 0 check (principal_cents >= 0),
  interest_cents bigint not null default 0 check (interest_cents >= 0),
  escrow_cents bigint not null default 0 check (escrow_cents >= 0),
  extra_cents bigint not null default 0 check (extra_cents >= 0),
  late_fees_cents bigint not null default 0 check (late_fees_cents >= 0),
  verified_balance_cents bigint
    check (verified_balance_cents is null or verified_balance_cents >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_payment_records_mortgage_id on public.payment_records (mortgage_id);
create index idx_payment_records_mortgage_date
  on public.payment_records (mortgage_id, actual_payment_date);

-- ----------------------------------------------------------------------------
-- home_value_assumptions
-- Current estimated home value + appreciation assumptions. Feeds the
-- engine's equityProjection. Appreciation never changes the mortgage
-- balance (plan §3 Phase 5 item 4) — it only moves the value side.
-- DERIVED: nothing — future values / equity are engine outputs.
-- STORED AS FACT: the user's current-value estimate and their
--   appreciation assumptions.
-- One row per mortgage (unique): this is the CURRENT assumption set, not
-- a history. Editing it replaces it; past values are not kept.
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
  updated_at timestamptz not null default now(),
  constraint home_value_one_per_mortgage unique (mortgage_id)
);

create index idx_home_value_mortgage_id on public.home_value_assumptions (mortgage_id);
