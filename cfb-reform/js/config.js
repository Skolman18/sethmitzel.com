/* Supabase connection for the petition (project sethmitzel-polls).
   The publishable key is meant to be public: the petition table lives in a
   private schema the API can't reach, and the only things anyone can call are
   the cfb_* functions, which validate everything server-side. */
(function () {
  const URL = 'https://yrkwfjhmlueelbqxveqo.supabase.co';
  const KEY = 'sb_publishable_Jx1K4mdzIDw4Wn8odLGXLw_caAsZb3f';
  window.CFB_DB = window.supabase
    ? window.supabase.createClient(URL, KEY, {
        // Same storage key as the polls manager, so the administrator's
        // sign-in carries over between the two admin pages.
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'sm-polls-auth' }
      })
    : null;

  // Proof-of-work bot check, shared with the polls (../polls/pow-worker.js).
  // Returns { challenge, nonce } or throws.
  window.CFB_POW = async function () {
    const { data, error } = await window.CFB_DB.rpc('get_challenge');
    if (error || !data) throw new Error('challenge');
    const issued = Date.now();
    const nonce = await new Promise((resolve, reject) => {
      let w;
      try { w = new Worker('../polls/pow-worker.js'); } catch (e) { return reject(e); }
      w.onmessage = e => { w.terminate(); e.data && e.data.nonce ? resolve(e.data.nonce) : reject(new Error('pow')); };
      w.onerror = err => { w.terminate(); reject(err); };
      w.postMessage({ salt: data.salt, voter: data.id, bits: data.bits });
    });
    // The server requires the challenge to be at least 3 seconds old.
    const wait = 3300 - (Date.now() - issued);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    return { challenge: data.id, nonce };
  };
})();
