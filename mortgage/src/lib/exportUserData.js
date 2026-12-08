// Account export — the "export first" half of account deletion.
//
// Before deleting an account, the user is offered a download of everything
// the product holds for them: their profile, mortgages, extra-payment
// rules, scenarios, payment records, and home-value assumptions. Derived
// data (schedules, projections, payoff dates) is never stored, so there
// is nothing else to export — the engine recomputes it from these inputs.
//
// Reads go through the Supabase client with the anon key, so RLS applies
// exactly as it does everywhere else: a user can only ever export their
// own rows. Table/column names follow the draft schema
// (mortgage/sql/phase2-schema-draft.sql).
//
// The JSON shape is the same one the import path understands per table,
// so the file is a usable backup, not just a receipt.

const USER_TABLES = ['profiles', 'mortgages', 'extra_payment_rules', 'scenarios', 'payment_records', 'home_value_assumptions'];

export async function exportUserData(client, userId) {
  const { data: mortgages, error: mortgagesError } = await client
    .from('mortgages')
    .select('*')
    .eq('owner_id', userId);
  if (mortgagesError) throw mortgagesError;

  const mortgageIds = (mortgages ?? []).map((m) => m.id);

  const { data: profiles, error: profilesError } = await client.from('profiles').select('*').eq('id', userId);
  if (profilesError) throw profilesError;

  // Child tables resolve ownership through the parent mortgage, so they
  // are fetched by mortgage id. With no mortgages there is nothing to
  // fetch — skip the query rather than sending an empty IN list.
  const child = {};
  for (const table of ['extra_payment_rules', 'scenarios', 'payment_records', 'home_value_assumptions']) {
    if (mortgageIds.length === 0) {
      child[table] = [];
      continue;
    }
    const { data, error } = await client.from(table).select('*').in('mortgage_id', mortgageIds);
    if (error) throw error;
    child[table] = data ?? [];
  }

  return {
    product: 'mortgage-planning-platform',
    exported_at: new Date().toISOString(),
    user_id: userId,
    tables: USER_TABLES,
    data: {
      profiles: profiles ?? [],
      mortgages: mortgages ?? [],
      extra_payment_rules: child.extra_payment_rules,
      scenarios: child.scenarios,
      payment_records: child.payment_records,
      home_value_assumptions: child.home_value_assumptions,
    },
  };
}

// Triggers a browser download of the export JSON. Kept separate from the
// fetch so tests can assert on the data without touching the DOM.
export function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
