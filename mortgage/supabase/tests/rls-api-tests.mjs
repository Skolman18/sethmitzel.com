// ============================================================================
// Mortgage Planning Platform — RLS API tests (Node)
//
// Same checks as tests/rls-negative-tests.sql, but over the real Supabase
// REST API with two real accounts — this is what a browser client actually
// hits, so it catches anything the SQL simulation cannot (PostgREST role
// mapping, JWT handling, anon-key behavior).
//
// RUN IT (only once the sethmitzel-mortgage project exists and the
// migrations are applied — it cannot run before then):
//
//   npm install @supabase/supabase-js        # once, in mortgage/supabase/
//   SUPABASE_URL=https://<ref>.supabase.co \
//   SUPABASE_ANON_KEY=<anon public key> \
//   TEST_USER_A_EMAIL=a@example.com TEST_USER_A_PASSWORD='...' \
//   TEST_USER_B_EMAIL=b@example.com TEST_USER_B_PASSWORD='...' \
//   node tests/rls-api-tests.mjs
//
// The two accounts must already exist (sign up in the app first) and must
// be DIFFERENT accounts. The script creates test rows for A, probes them
// as B and as anon, then deletes everything it created. It never touches
// any other user's data and never uses the service-role key — if you are
// tempted to add one, you are testing the wrong thing.
//
// Exit code 0 = all assertions passed. 1 = any failed (do not deploy).
// ============================================================================

const REQUIRED_ENV = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'TEST_USER_A_EMAIL',
  'TEST_USER_A_PASSWORD',
  'TEST_USER_B_EMAIL',
  'TEST_USER_B_PASSWORD',
];

for (const name of REQUIRED_ENV) {
  if (!process.env[name]) {
    console.error(`Missing required env var: ${name}`);
    process.exit(2);
  }
}

let createClient;
try {
  ({ createClient } = await import('@supabase/supabase-js'));
} catch {
  console.error(
    'Could not import @supabase/supabase-js. Run `npm install @supabase/supabase-js` first (in mortgage/supabase/).',
  );
  process.exit(2);
}

const results = [];
function check(name, passed, detail = '') {
  results.push({ name, passed: !!passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign-in failed for ${email}: ${error.message}`);
  return data.user;
}

// --- A signs in and creates one mortgage + one row in each child table ---
const userA = await signIn(process.env.TEST_USER_A_EMAIL, process.env.TEST_USER_A_PASSWORD);
const userB = await signIn(process.env.TEST_USER_B_EMAIL, process.env.TEST_USER_B_PASSWORD);
// signIn swapped the session to B; sign back in as A for the setup.
await signIn(process.env.TEST_USER_A_EMAIL, process.env.TEST_USER_A_PASSWORD);

const { data: mortgage, error: mortgageError } = await supabase
  .from('mortgages')
  .insert({
    owner_id: userA.id,
    name: 'RLS API test mortgage',
    purchase_price_cents: 42500000,
    down_payment_cents: 8500000,
    loan_amount_cents: 34000000,
    annual_rate: 6.625,
    term_years: 30,
  })
  .select('id')
  .single();
check('A creates a mortgage', !mortgageError && !!mortgage?.id, mortgageError?.message ?? '');
if (!mortgage?.id) {
  console.error('Setup failed — cannot continue.');
  process.exit(1);
}
const mortgageId = mortgage.id;

const childInserts = [
  ['extra_payment_rules', { mortgage_id: mortgageId, kind: 'monthly', amount_cents: 20000, start_month: 1 }],
  ['scenarios', { mortgage_id: mortgageId, name: 'RLS API test scenario', overrides: {} }],
  ['payment_records', { mortgage_id: mortgageId, actual_payment_date: '2026-12-01', principal_cents: 50000 }],
  ['home_value_assumptions', { mortgage_id: mortgageId, current_value_cents: 42500000, appreciation_rules: {} }],
];
const childIds = {};
for (const [table, row] of childInserts) {
  const { data, error } = await supabase.from(table).insert(row).select('id').single();
  check(`A creates a ${table} row`, !error && !!data?.id, error?.message ?? '');
  if (data?.id) childIds[table] = data.id;
}

// --- A reads everything back ---
for (const table of ['mortgages', 'extra_payment_rules', 'scenarios', 'payment_records', 'home_value_assumptions']) {
  const { data, error } = await supabase.from(table).select('id');
  const seesOwn = (data ?? []).some((r) => r.id === (table === 'mortgages' ? mortgageId : childIds[table]));
  check(`A reads own ${table} row`, !error && seesOwn, error?.message ?? `rows=${(data ?? []).length}`);
}
{
  const { data, error } = await supabase.from('profiles').select('id').eq('id', userA.id);
  check('A reads own profile row', !error && (data ?? []).length === 1, error?.message ?? '');
}

// --- B signs in: B must see zero of A's rows, and B's writes under A fail ---
await signIn(process.env.TEST_USER_B_EMAIL, process.env.TEST_USER_B_PASSWORD);

for (const table of ['mortgages', 'extra_payment_rules', 'scenarios', 'payment_records', 'home_value_assumptions']) {
  const { data, error } = await supabase.from(table).select('id');
  const seesA = (data ?? []).some((r) => r.id === (table === 'mortgages' ? mortgageId : childIds[table]));
  check(`B sees none of A's ${table} rows`, !error && !seesA, error?.message ?? `rows=${(data ?? []).length}`);
}
{
  const { data, error } = await supabase.from('profiles').select('id').eq('id', userA.id);
  check("B sees none of A's profile row", !error && (data ?? []).length === 0, error?.message ?? '');
}
{
  const { error } = await supabase
    .from('extra_payment_rules')
    .insert({ mortgage_id: mortgageId, kind: 'monthly', amount_cents: 10000, start_month: 1 });
  check("B inserting a rule under A's mortgage fails", !!error, error?.message ?? 'insert unexpectedly succeeded');
}
{
  const { error } = await supabase.from('mortgages').update({ name: 'Hacked' }).eq('id', mortgageId);
  // RLS-blocked UPDATEs return no error and 0 rows — verify by re-reading.
  const { data } = await supabase.from('mortgages').select('id').eq('id', mortgageId);
  check("B updating A's mortgage affects 0 rows", !error && (data ?? []).length === 0, error?.message ?? '');
}
{
  const { error } = await supabase.from('scenarios').delete().eq('id', childIds['scenarios']);
  const { data } = await supabase.from('scenarios').select('id').eq('id', childIds['scenarios']);
  check("B deleting A's scenario affects 0 rows", !error && (data ?? []).length === 0, error?.message ?? '');
}

// --- anon (signed out): nothing on any table ---
await supabase.auth.signOut();
for (const table of ['mortgages', 'extra_payment_rules', 'scenarios', 'payment_records', 'home_value_assumptions', 'profiles', 'security_events']) {
  const { data, error } = await supabase.from(table).select('id').limit(1);
  check(`anon reads ${table}: 0 rows`, !error && (data ?? []).length === 0, error?.message ?? `rows=${(data ?? []).length}`);
}

// --- cleanup: A deletes everything the script created ---
await signIn(process.env.TEST_USER_A_EMAIL, process.env.TEST_USER_A_PASSWORD);
const { error: deleteError } = await supabase.from('mortgages').delete().eq('id', mortgageId);
check('cleanup: A deletes test mortgage (children cascade)', !deleteError, deleteError?.message ?? '');
await supabase.auth.signOut();

// --- summary ---
const passed = results.filter((r) => r.passed).length;
const failed = results.length - passed;
console.log(`\n${passed}/${results.length} passed, ${failed} failed.`);
if (failed > 0) {
  console.log('RLS API TESTS: FAILURES — DO NOT DEPLOY');
  process.exit(1);
}
console.log('RLS API TESTS: ALL PASS');
