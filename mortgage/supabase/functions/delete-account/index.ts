// delete-account — Supabase Edge Function (Deno).
//
// READY TO DEPLOY, NOT DEPLOYED. Deploying needs a Supabase project,
// which does not exist yet for this product (runbook step (a)):
//   supabase functions deploy delete-account
//   --project-ref <sethmitzel-mortgage project ref>
//
// WHY THIS EXISTS: fully deleting an account means deleting the
// auth.users row. That requires the service_role key, which must never
// be in the browser. The client-side delete (authApi.deleteAllUserRows)
// removes the user's data rows only — profiles, mortgages, rules,
// scenarios, payment records, home-value assumptions — and signs the
// user out. This function does the part the browser cannot: it verifies
// the caller's JWT, deletes their data rows again as a safety net, and
// then deletes the auth user itself via the Admin API (which cascades
// the profiles row). Until this function is deployed and the client
// calls it, account deletion is data-rows-only and the UI says so
// plainly; do not present the client-side delete as complete.
//
// Auth: the caller must send their own access token in the Authorization
// header. The function verifies it with auth.getUser() and deletes ONLY
// that user — there is no way to pass another user's id.
//
// Environment (set in the Supabase dashboard, never in the repo):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const CHILD_TABLES = ['extra_payment_rules', 'scenarios', 'payment_records', 'home_value_assumptions'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  // Verify the caller's own token — never trust a user id from the body.
  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer /i, '');
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser(token);
  if (userError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Safety net: delete data rows again (the client already did this).
  // Child rows first; mortgages cascade the rest, profiles cascades
  // from auth.users below.
  const { data: mortgages, error: mortgagesError } = await supabase
    .from('mortgages')
    .select('id')
    .eq('owner_id', user.id);
  if (mortgagesError) {
    return new Response(JSON.stringify({ error: mortgagesError.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  const mortgageIds = (mortgages ?? []).map((m) => m.id);
  for (const table of CHILD_TABLES) {
    if (mortgageIds.length === 0) break;
    const { error } = await supabase.from(table).delete().in('mortgage_id', mortgageIds);
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  }
  const { error: deleteMortgagesError } = await supabase.from('mortgages').delete().eq('owner_id', user.id);
  if (deleteMortgagesError) {
    return new Response(JSON.stringify({ error: deleteMortgagesError.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // The part only the server can do: delete the auth user. The profiles
  // row is removed by the ON DELETE CASCADE from auth.users.
  const { error: deleteUserError } = await supabase.auth.admin.deleteUser(user.id);
  if (deleteUserError) {
    return new Response(JSON.stringify({ error: deleteUserError.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ deleted: true, user_id: user.id }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
