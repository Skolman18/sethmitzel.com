/* Poll manager: sign in, make and edit polls, see results, export to Excel,
   and make graphics for social media. Only the manager account can read
   results or change polls; the database enforces that (row level security). */
(function () {
  const { client, PROFILE, optionLabel, errorText, esc, newId } = window.Polls;
  const app = document.getElementById('app');
  const signoutLink = document.getElementById('signout');

  let isAdmin = false;
  let recovering = false;
  const cache = { responses: {} }; // poll id -> responses

  // ---------- helpers ----------
  const STATUS = { draft: 'Draft', open: 'Open', closed: 'Closed' };
  const fmtDate = d => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const pct = (n, d) => d ? (n / d) * 100 : 0;
  const pct1 = (n, d) => d ? pct(n, d).toFixed(1) + '%' : '–';

  function dateRange(rows) {
    if (!rows.length) return '';
    const t = rows.map(r => +new Date(r.created_at));
    const a = new Date(Math.min(...t)), b = new Date(Math.max(...t));
    const same = a.toDateString() === b.toDateString();
    const opt = { month: 'short', day: 'numeric' };
    if (same) return a.toLocaleDateString(undefined, { ...opt, year: 'numeric' });
    if (a.getFullYear() === b.getFullYear()) return `${a.toLocaleDateString(undefined, opt)} – ${b.toLocaleDateString(undefined, { ...opt, year: 'numeric' })}`;
    return `${fmtDate(a)} – ${fmtDate(b)}`;
  }

  function msg(text, kind) { return `<p class="${kind === 'ok' ? 'pl-ok' : 'pl-error'}" role="${kind === 'ok' ? 'status' : 'alert'}">${esc(text)}</p>`; }

  async function fetchPolls() {
    const { data, error } = await client.from('polls').select('*, responses(count)').order('created_at', { ascending: false });
    if (error) throw error;
    return data.map(p => ({ ...p, count: (p.responses && p.responses[0] && p.responses[0].count) || 0 }));
  }
  async function fetchPoll(id) {
    const { data, error } = await client.from('polls').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  }
  async function fetchResponses(id, force) {
    if (cache.responses[id] && !force) return cache.responses[id];
    const all = [];
    const size = 1000;
    for (let from = 0; ; from += size) {
      const { data, error } = await client.from('responses')
        .select('id,created_at,ip_hash,gender,age_group,voted_2024,voted_2026,education,answers')
        .eq('poll_id', id).order('id').range(from, from + size - 1);
      if (error) throw error;
      all.push(...data);
      if (data.length < size) break;
    }
    cache.responses[id] = all;
    return all;
  }

  // filter value like "gender:female" or "" for everyone
  function applyFilter(rows, f) {
    if (!f) return rows;
    const [k, v] = f.split(':');
    return rows.filter(r => r[k] === v);
  }
  function filterLabel(f) {
    if (!f) return 'All respondents';
    const [k, v] = f.split(':');
    const p = PROFILE.find(x => x.key === k);
    return `${p.label}: ${optionLabel(k, v, true)}`;
  }
  function filterOptions(selected) {
    return `<option value="">All respondents</option>` + PROFILE.map(p =>
      `<optgroup label="${esc(p.label)}">${p.options.map(([v]) =>
        `<option value="${p.key}:${v}"${selected === `${p.key}:${v}` ? ' selected' : ''}>${esc(optionLabel(p.key, v, true))}</option>`).join('')}</optgroup>`).join('');
  }
  function dimOptions(selected, noneLabel) {
    return `<option value="">${esc(noneLabel)}</option>` + PROFILE.map(p =>
      `<option value="${p.key}"${selected === p.key ? ' selected' : ''}>${esc(p.label)}</option>`).join('');
  }

  function tally(rows, q) {
    const counts = {};
    (q.options || []).forEach(o => { counts[o.id] = 0; });
    let n = 0;
    rows.forEach(r => { const a = r.answers && r.answers[q.id]; if (a in counts) { counts[a]++; n++; } });
    return { counts, n };
  }

  // ---------- auth ----------
  // Security model: the manager signs in with a password AND a 6-digit code
  // from an authenticator app (TOTP). The dashboard is only shown at AAL2
  // (both factors verified). The database enforces the same rule, so the
  // page check alone is not the only gate — see mfa-enforcement.sql.
  // Sign-in attempts are logged (email + outcome) to security_events, which
  // only the manager can read, so a stranger trying the door leaves a trace.
  async function logAttempt(email, event) {
    try { await client.rpc('log_auth_attempt', { p_email: email || '', p_event: event }); } catch (e) { /* log table not installed yet */ }
  }
  async function adminExists() {
    try {
      const { data, error } = await client.rpc('admin_exists');
      if (error) return null; // migration not applied yet — don't hide signup
      return data === true;
    } catch (e) { return null; }
  }
  async function currentAal() {
    try {
      const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error || !data) return null;
      return data.currentLevel || data.currentAuthenticatorAssuranceLevel || null;
    } catch (e) { return null; }
  }

  function showMfaVerify(note) {
    signoutLink.hidden = false;
    app.innerHTML = `
      <section class="pl-card pl-auth">
        <h1>Enter your code</h1>
        <p class="pl-fine">Open your authenticator app and enter the 6-digit code for SethMitzel Polls.</p>
        ${note || ''}
        <form novalidate>
          <label class="pl-field"><span>Authenticator code</span><input type="text" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
          <p class="pl-error" role="alert" hidden></p>
          <button class="pl-btn" type="submit">Verify and sign in</button>
        </form>
        <p class="pl-fine">Lost your authenticator app? You can remove the factor in Supabase (Auth &gt; Users &gt; your account &gt; MFA factors), then sign in again and set up a new one. No one else can do that step for you.</p>
        <p class="pl-auth-links"><button type="button" class="pl-link" id="mfa-signout">Sign out</button></p>
      </section>`;
    document.getElementById('mfa-signout').addEventListener('click', signOut);
    const form = app.querySelector('form');
    const err = form.querySelector('.pl-error');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      err.hidden = true;
      const code = form.code.value.trim();
      if (!/^[0-9]{6}$/.test(code)) { err.textContent = 'Enter the 6-digit code from your authenticator app.'; err.hidden = false; return; }
      const btn = form.querySelector('button'); btn.disabled = true;
      let factorId = null;
      try {
        const { data } = await client.auth.mfa.listFactors();
        const verified = data && data.totp ? data.totp.filter(f => f.status === 'verified') : [];
        if (verified.length) factorId = verified[0].id;
      } catch (e) { /* fall through to the error below */ }
      if (!factorId) { btn.disabled = false; err.textContent = 'No authenticator is set up on this account yet. Sign out and sign in again to set one up.'; err.hidden = false; return; }
      const res = await client.auth.mfa.challengeAndVerify({ factorId, code });
      btn.disabled = false;
      if (res.error) { await logAttempt('', 'mfa_failed'); err.textContent = 'That code did not work. Check the time on your phone and try the current code.'; err.hidden = false; return; }
      afterSignIn();
    });
  }

  async function showMfaEnroll(note) {
    signoutLink.hidden = false;
    app.innerHTML = '<p class="pl-loading">Setting up your authenticator…</p>';
    const res = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app' });
    if (res.error || !res.data || !res.data.totp) {
      app.innerHTML = `<section class="pl-card pl-auth"><h1>Authenticator setup failed</h1>
        <p class="pl-error">${esc(errorText(res.error) || 'Could not start authenticator setup.')}</p>
        <p class="pl-fine">This usually means multi-factor auth is not turned on yet in Supabase: Dashboard &gt; Authentication &gt; Multi-Factor Authentication &gt; turn on TOTP, then reload this page and sign in again.</p>
        <p class="pl-auth-links"><button type="button" class="pl-link" id="mfa-signout">Sign out</button></p></section>`;
      document.getElementById('mfa-signout').addEventListener('click', signOut);
      return;
    }
    const factorId = res.data.id;
    const qr = res.data.totp.qr_code;
    const secret = res.data.totp.secret;
    app.innerHTML = `
      <section class="pl-card pl-auth">
        <h1>Set up your authenticator</h1>
        <p class="pl-fine">This is a one-time setup. From now on, signing in needs your password <em>and</em> a code from this app — a password alone will never open the manager again.</p>
        ${note || ''}
        <ol class="pl-fine" style="margin: 14px 0 0; padding-left: 20px;">
          <li>Open your authenticator app (Google Authenticator, 1Password, Authy) and scan the code below.</li>
          <li>Enter the 6-digit code it shows to finish setup.</li>
        </ol>
        ${qr ? `<p style="text-align:center; margin: 18px 0 6px;"><img class="pl-qr" src="${esc(qr)}" alt="QR code to add SethMitzel Polls to your authenticator app" width="200" height="200"></p>` : ''}
        <p class="pl-fine">Can't scan? Enter this secret by hand:</p>
        <p class="pl-secret">${esc(secret)}</p>
        <form novalidate>
          <label class="pl-field"><span>6-digit code from your app</span><input type="text" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
          <p class="pl-error" role="alert" hidden></p>
          <button class="pl-btn" type="submit">Verify and finish setup</button>
        </form>
        <p class="pl-fine">Keep the authenticator entry safe — if you lose the phone with it, remove the factor in Supabase (Auth &gt; Users &gt; your account &gt; MFA factors) and set it up again. The code expires in a few minutes; if it does, sign out and sign in again for a fresh one.</p>
        <p class="pl-auth-links"><button type="button" class="pl-link" id="mfa-signout">Sign out</button></p>
      </section>`;
    document.getElementById('mfa-signout').addEventListener('click', signOut);
    const form = app.querySelector('form');
    const err = form.querySelector('.pl-error');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      err.hidden = true;
      const code = form.code.value.trim();
      if (!/^[0-9]{6}$/.test(code)) { err.textContent = 'Enter the 6-digit code from your authenticator app.'; err.hidden = false; return; }
      const btn = form.querySelector('button'); btn.disabled = true;
      const verify = await client.auth.mfa.challengeAndVerify({ factorId, code });
      btn.disabled = false;
      if (verify.error) { await logAttempt('', 'mfa_failed'); err.textContent = 'That code did not work. Try the current code from your app.'; err.hidden = false; return; }
      afterSignIn();
    });
  }

  // After a password sign-in, decide whether the manager still needs a
  // second factor. If a verified authenticator exists, ask for its code;
  // if none exists yet, force setup before the dashboard is ever shown.
  async function gateMfa() {
    const aal = await currentAal();
    if (aal === 'aal2') return afterSignIn();
    let verified = [];
    try {
      const { data } = await client.auth.mfa.listFactors();
      verified = data && data.totp ? data.totp.filter(f => f.status === 'verified') : [];
    } catch (e) { /* treat as no factor */ }
    if (verified.length) showMfaVerify();
    else showMfaEnroll();
  }

  function showSignIn(note, mode) {
    mode = mode || 'signin';
    signoutLink.hidden = true;
    const titles = { signin: 'Poll manager', signup: 'Create the manager account', reset: 'Reset your password', newpass: 'Choose a new password' };
    app.innerHTML = `
      <section class="pl-card pl-auth">
        <h1>${titles[mode]}</h1>
        ${mode === 'signup' ? '<p class="pl-fine">Only the manager email can run polls. Use that address, then confirm it from the email you get. After that you will set up an authenticator app — a password alone never opens the manager.</p>' : ''}
        ${mode === 'reset' ? '<p class="pl-fine">We will email you a link to set a new password.</p>' : ''}
        ${mode === 'signin' ? '<p class="pl-fine">Signing in needs your password and a 6-digit code from your authenticator app.</p>' : ''}
        ${note || ''}
        <form novalidate>
          ${mode !== 'newpass' ? `<label class="pl-field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label>` : ''}
          ${mode !== 'reset' ? `<label class="pl-field"><span>Password</span><input type="password" name="password" autocomplete="${mode === 'signin' ? 'current-password' : 'new-password'}" minlength="${mode === 'signin' ? '1' : '16'}" required>${mode !== 'signin' ? '<small>At least 16 characters.</small>' : ''}</label>` : ''}
          <p class="pl-error" role="alert" hidden></p>
          <button class="pl-btn" type="submit">${{ signin: 'Sign in', signup: 'Create account', reset: 'Send reset link', newpass: 'Save new password' }[mode]}</button>
        </form>
        <p class="pl-auth-links">
          ${mode === 'signin' ? '<button type="button" class="pl-link" data-mode="reset">Forgot password?</button><button type="button" class="pl-link" data-mode="signup" id="setup-link">First time? Create the manager account</button>' : ''}
          ${mode === 'signup' || mode === 'reset' ? '<button type="button" class="pl-link" data-mode="signin">Back to sign in</button>' : ''}
        </p>
      </section>`;
    // Once a manager account exists, there is no public way to create
    // another one: hide the setup link. (If the migration that provides
    // admin_exists() is not applied yet, the link stays — first-time setup
    // must not lock the owner out.)
    if (mode === 'signin') {
      adminExists().then(exists => {
        if (exists === true) {
          const link = document.getElementById('setup-link');
          if (link) link.remove();
        }
      });
    }
    app.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => showSignIn('', b.dataset.mode)));
    const form = app.querySelector('form');
    const err = form.querySelector('.pl-error');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      err.hidden = true;
      const email = form.email ? form.email.value.trim() : '';
      const password = form.password ? form.password.value : '';
      if (form.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = 'Enter a valid email address.'; err.hidden = false; return; }
      if (form.password && mode !== 'signin' && password.length < 16) { err.textContent = 'Use at least 16 characters.'; err.hidden = false; return; }
      const btn = form.querySelector('button'); btn.disabled = true;
      const redirect = location.origin + location.pathname;
      let res;
      if (mode === 'signin') res = await client.auth.signInWithPassword({ email, password });
      else if (mode === 'signup') res = await client.auth.signUp({ email, password, options: { emailRedirectTo: redirect } });
      else if (mode === 'reset') res = await client.auth.resetPasswordForEmail(email, { redirectTo: redirect });
      else res = await client.auth.updateUser({ password });
      btn.disabled = false;
      if (res.error) {
        if (mode === 'signin') await logAttempt(email, 'signin_failed');
        if (mode === 'signup') await logAttempt(email, 'signup_failed');
        err.textContent = errorText(res.error); err.hidden = false; return;
      }
      if (mode === 'signup') {
        await logAttempt(email, 'signup');
        if (res.data.session) return gateMfa();
        return showSignIn(msg('Check your email and click the confirmation link, then sign in here.', 'ok'), 'signin');
      }
      if (mode === 'reset') { await logAttempt(email, 'password_reset_requested'); return showSignIn(msg('If that email has an account, a reset link is on its way.', 'ok'), 'signin'); }
      if (mode === 'newpass') recovering = false;
      gateMfa();
    });
  }

  async function afterSignIn() {
    // Never open the dashboard on a password alone. If the second factor
    // has not been verified in this session, send the manager to the MFA
    // gate instead — gateMfa() calls back here once the code checks out.
    const aal = await currentAal();
    if (aal !== 'aal2') return gateMfa();
    const { data, error } = await client.rpc('claim_admin');
    isAdmin = !error && data === true;
    signoutLink.hidden = false;
    if (!isAdmin) {
      app.innerHTML = `<section class="pl-card pl-auth"><h1>Not the manager account</h1>
        <p>You're signed in, but this account can't manage polls. Sign out and use the manager email.</p>
        <button class="pl-btn" type="button" id="so2">Sign out</button></section>`;
      document.getElementById('so2').addEventListener('click', signOut);
      return;
    }
    route();
  }

  async function signOut(e) {
    if (e) e.preventDefault();
    await client.auth.signOut();
    isAdmin = false;
    cache.responses = {};
    location.hash = '';
    showSignIn();
  }
  signoutLink.addEventListener('click', signOut);

  // ---------- dashboard ----------
  async function showDashboard() {
    app.innerHTML = '<p class="pl-loading">Loading polls…</p>';
    let polls;
    try { polls = await fetchPolls(); } catch (e) { app.innerHTML = msg(errorText(e)); return; }
    app.innerHTML = `
      <div class="pl-head">
        <h1>Your polls</h1>
        <a class="pl-btn" href="#/new">New poll</a>
      </div>
      ${polls.length ? `<ul class="pl-list pl-admin-list">${polls.map(p => `
        <li class="pl-poll">
          <div>
            <h3><a href="#/poll/${p.id}">${esc(p.title)}</a></h3>
            <small><span class="pl-status is-${p.status}">${STATUS[p.status]}</span> · ${p.count.toLocaleString()} response${p.count === 1 ? '' : 's'} · ${(p.questions || []).length} question${(p.questions || []).length === 1 ? '' : 's'} · updated ${fmtDate(p.updated_at)}</small>
          </div>
          <div class="pl-actions">
            <a class="pl-btn pl-btn-quiet" href="#/edit/${p.id}">Edit</a>
            <a class="pl-btn" href="#/poll/${p.id}">Results</a>
          </div>
        </li>`).join('')}</ul>`
        : '<p class="pl-empty">No polls yet. Make your first one.</p>'}
      <p class="pl-fine">Voters take polls at <a href="./" target="_blank" rel="noopener">${esc(location.origin + location.pathname.replace(/manage\.html$/, ''))}</a>. Only polls set to Open show up there.</p>
      <section class="pl-card" id="security"><h2>Sign-in activity</h2><p class="pl-fine">Loading…</p></section>
      <p class="pl-fine"><button type="button" class="pl-link" id="signout-others">Sign out everywhere else</button> — ends this account's sessions on other devices. This one stays signed in.</p>`;
    // Sign-in activity: who tried to get in, and when. Only the manager
    // (AAL2) can read this table. If the migration is not applied yet the
    // section quietly disappears instead of breaking the dashboard.
    try {
      const { data, error } = await client.from('security_events')
        .select('created_at,event_type,email').order('created_at', { ascending: false }).limit(20);
      const box = document.getElementById('security');
      if (box && !error && data) {
        box.innerHTML = `<h2>Sign-in activity</h2>` + (data.length
          ? `<ul class="pl-list">${data.map(r => `<li class="pl-poll"><div><strong>${esc(r.event_type.replace(/_/g, ' '))}</strong>${r.email ? ` · ${esc(r.email)}` : ''}</div><small>${new Date(r.created_at).toLocaleString()}</small></li>`).join('')}</ul><p class="pl-fine">Only you can see this. A failed sign-in or a signup attempt from an email you don't recognise is someone trying the door.</p>`
          : '<p class="pl-fine">No sign-in attempts recorded yet.</p>');
      } else if (box) box.remove();
    } catch (e) { const box = document.getElementById('security'); if (box) box.remove(); }
    const soOthers = document.getElementById('signout-others');
    if (soOthers) soOthers.addEventListener('click', async () => {
      soOthers.disabled = true;
      await client.auth.signOut({ scope: 'others' });
      soOthers.textContent = 'Signed out everywhere else.';
    });
  }

  // ---------- editor ----------
  function blankQuestion() {
    return { id: 'q' + newId(), text: '', options: [{ id: 'o' + newId(), label: '' }, { id: 'o' + newId(), label: '' }] };
  }

  async function showEditor(id) {
    let poll, count = 0;
    if (id) {
      app.innerHTML = '<p class="pl-loading">Loading…</p>';
      try {
        poll = await fetchPoll(id);
        if (!poll) { app.innerHTML = msg('That poll was not found.'); return; }
        const { count: c } = await client.from('responses').select('id', { count: 'exact', head: true }).eq('poll_id', id);
        count = c || 0;
      } catch (e) { app.innerHTML = msg(errorText(e)); return; }
    }
    const m = poll ? JSON.parse(JSON.stringify(poll)) : { title: '', description: '', status: 'draft', max_per_network: 5, questions: [blankQuestion()] };
    if (!m.questions.length) m.questions.push(blankQuestion());

    function render(note) {
      app.innerHTML = `
        <a class="back" href="${id ? `#/poll/${id}` : '#/'}">← ${id ? 'Back to results' : 'All polls'}</a>
        <div class="pl-head"><h1>${id ? 'Edit poll' : 'New poll'}</h1></div>
        ${count ? `<p class="pl-warn">This poll already has ${count.toLocaleString()} response${count === 1 ? '' : 's'}. Fixing a typo is fine. Adding or removing questions or choices, or changing their meaning, will make earlier answers not match.</p>` : ''}
        ${note || ''}
        <form class="pl-edit" novalidate>
          <section class="pl-card">
            <label class="pl-field"><span>Poll title</span><input name="title" maxlength="200" value="${esc(m.title)}" placeholder="2028 Republican primary"></label>
            <label class="pl-field"><span>Short description <em>(optional)</em></span><textarea name="description" maxlength="2000" rows="2" placeholder="Shown to voters above the questions.">${esc(m.description)}</textarea></label>
            <div class="pl-row">
              <div class="pl-field"><span>Status</span>
                <div class="tp-toggle" role="radiogroup" aria-label="Status">
                  ${Object.keys(STATUS).map(s => `<label><input type="radio" name="status" value="${s}"${m.status === s ? ' checked' : ''}> ${STATUS[s]}</label>`).join('')}
                </div>
                <small>Draft: only you can see it. Open: voters can answer. Closed: no more answers.</small>
              </div>
              <label class="pl-field pl-field-sm"><span>Answers allowed per internet connection</span><input name="max_per_network" type="number" min="1" max="1000" value="${m.max_per_network}"><small>Stops one person voting again after clearing their browser. A household or office shares one connection, so don't set it too low.</small></label>
            </div>
          </section>

          ${m.questions.map((q, qi) => `
            <section class="pl-card pl-qedit" data-q="${qi}">
              <div class="pl-qhead">
                <h2>Question ${qi + 1}</h2>
                <div class="pl-mini">
                  <button type="button" class="pl-icon" data-act="qup" ${qi === 0 ? 'disabled' : ''} aria-label="Move question up">↑</button>
                  <button type="button" class="pl-icon" data-act="qdown" ${qi === m.questions.length - 1 ? 'disabled' : ''} aria-label="Move question down">↓</button>
                  <button type="button" class="pl-icon" data-act="qdel" ${m.questions.length === 1 ? 'disabled' : ''} aria-label="Delete question">✕</button>
                </div>
              </div>
              <label class="pl-field"><span>Question</span><input data-f="text" maxlength="300" value="${esc(q.text)}" placeholder="If the election were held today, who would you vote for?"></label>
              <div class="pl-field"><span>Choices</span>
                <ol class="pl-optedit">
                  ${q.options.map((o, oi) => `
                    <li data-o="${oi}">
                      <input data-f="label" maxlength="150" value="${esc(o.label)}" placeholder="Choice ${oi + 1}" aria-label="Choice ${oi + 1}">
                      <button type="button" class="pl-icon" data-act="oup" ${oi === 0 ? 'disabled' : ''} aria-label="Move choice up">↑</button>
                      <button type="button" class="pl-icon" data-act="odel" ${q.options.length <= 2 ? 'disabled' : ''} aria-label="Delete choice">✕</button>
                    </li>`).join('')}
                </ol>
                <button type="button" class="pl-link" data-act="oadd">+ Add a choice</button>
              </div>
            </section>`).join('')}

          <button type="button" class="pl-btn pl-btn-quiet" data-act="qadd">+ Add a question</button>
          <p class="pl-error" role="alert" hidden></p>
          <div class="pl-savebar">
            <button class="pl-btn" type="submit">${id ? 'Save changes' : 'Create poll'}</button>
            ${id ? '<button type="button" class="pl-btn pl-btn-danger" data-act="delete">Delete poll</button>' : ''}
          </div>
        </form>`;

      const form = app.querySelector('form');
      form.addEventListener('input', e => {
        const t = e.target;
        if (t.name === 'title') m.title = t.value;
        else if (t.name === 'description') m.description = t.value;
        else if (t.name === 'max_per_network') m.max_per_network = parseInt(t.value, 10) || 1;
        else if (t.name === 'status') m.status = t.value;
        else if (t.dataset.f) {
          const q = m.questions[+t.closest('[data-q]').dataset.q];
          if (t.dataset.f === 'text') q.text = t.value;
          else q.options[+t.closest('[data-o]').dataset.o].label = t.value;
        }
      });
      form.addEventListener('change', e => { if (e.target.name === 'status') m.status = e.target.value; });
      form.addEventListener('click', e => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const act = b.dataset.act;
        const qEl = b.closest('[data-q]');
        const qi = qEl ? +qEl.dataset.q : -1;
        const q = m.questions[qi];
        const oEl = b.closest('[data-o]');
        const oi = oEl ? +oEl.dataset.o : -1;
        const swap = (arr, a, c) => { [arr[a], arr[c]] = [arr[c], arr[a]]; };
        if (act === 'qadd') m.questions.push(blankQuestion());
        else if (act === 'qdel') m.questions.splice(qi, 1);
        else if (act === 'qup') swap(m.questions, qi, qi - 1);
        else if (act === 'qdown') swap(m.questions, qi, qi + 1);
        else if (act === 'oadd') q.options.push({ id: 'o' + newId(), label: '' });
        else if (act === 'odel') q.options.splice(oi, 1);
        else if (act === 'oup') swap(q.options, oi, oi - 1);
        else if (act === 'delete') return deletePoll(id, m.title, count);
        else return;
        render();
        if (act === 'qadd') { const last = app.querySelectorAll('[data-q]'); last[last.length - 1].querySelector('input').focus(); }
        if (act === 'oadd') { const li = app.querySelectorAll(`[data-q="${qi}"] [data-o]`); li[li.length - 1].querySelector('input').focus(); }
      });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const err = form.querySelector('.pl-error');
        err.hidden = true;
        const clean = {
          title: m.title.trim(),
          description: m.description.trim(),
          status: m.status,
          max_per_network: Math.min(1000, Math.max(1, m.max_per_network | 0)),
          questions: m.questions.map(q => ({ id: q.id, text: q.text.trim(), options: q.options.map(o => ({ id: o.id, label: o.label.trim() })).filter(o => o.label) }))
        };
        const problem = !clean.title ? 'Give the poll a title.'
          : clean.questions.some(q => !q.text) ? 'Every question needs text.'
          : clean.questions.some(q => q.options.length < 2) ? 'Every question needs at least two choices.'
          : clean.questions.some(q => new Set(q.options.map(o => o.label.toLowerCase())).size !== q.options.length) ? 'A question has the same choice twice.'
          : '';
        if (problem) { err.textContent = problem; err.hidden = false; return; }
        const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
        const res = id
          ? await client.from('polls').update(clean).eq('id', id).select('id').single()
          : await client.from('polls').insert(clean).select('id').single();
        btn.disabled = false;
        if (res.error) { err.textContent = errorText(res.error); err.hidden = false; return; }
        location.hash = `#/poll/${res.data.id}`;
      });
    }
    render();
  }

  async function deletePoll(id, title, count) {
    const warn = count ? `\n\nThis also deletes its ${count.toLocaleString()} response${count === 1 ? '' : 's'} for good. Export to Excel first if you want to keep them.` : '';
    if (!confirm(`Delete "${title}"?${warn}`)) return;
    const { error } = await client.from('polls').delete().eq('id', id);
    if (error) { alert(errorText(error)); return; }
    delete cache.responses[id];
    location.hash = '#/';
  }

  // ---------- results ----------
  const view = { filter: '', by: '' };

  async function showResults(id, force) {
    app.innerHTML = '<p class="pl-loading">Loading results…</p>';
    let poll, rows;
    try {
      poll = await fetchPoll(id);
      if (!poll) { app.innerHTML = msg('That poll was not found.'); return; }
      rows = await fetchResponses(id, force);
    } catch (e) { app.innerHTML = msg(errorText(e)); return; }

    const sub = applyFilter(rows, view.filter);
    const nets = {};
    rows.forEach(r => { if (r.ip_hash) nets[r.ip_hash] = (nets[r.ip_hash] || 0) + 1; });
    const shared = Object.values(nets).filter(n => n > 1).reduce((a, b) => a + b, 0);

    const questionBlock = (q, qi) => {
      const { counts, n } = tally(sub, q);
      let cross = '';
      if (view.by) {
        const dim = PROFILE.find(p => p.key === view.by);
        const groups = dim.options.map(([v]) => ({ v, rows: sub.filter(r => r[view.by] === v) })).filter(g => g.rows.length);
        cross = `<div class="pl-tablewrap"><table class="pl-table">
          <thead><tr><th scope="col">${esc(dim.label)}</th>${q.options.map(o => `<th scope="col">${esc(o.label)}</th>`).join('')}<th scope="col">n</th></tr></thead>
          <tbody>${groups.map(g => { const t = tally(g.rows, q); return `<tr><th scope="row">${esc(optionLabel(view.by, g.v, true))}</th>${q.options.map(o => `<td>${pct1(t.counts[o.id], t.n)}</td>`).join('')}<td>${t.n}</td></tr>`; }).join('')}</tbody>
        </table></div>`;
      }
      return `<section class="pl-card pl-result">
        <h2><span>${qi + 1}.</span> ${esc(q.text)}</h2>
        <ul class="pl-bars">${q.options.map(o => `
          <li><div class="pl-bar-label"><span>${esc(o.label)}</span><b>${pct1(counts[o.id], n)}</b><small>${counts[o.id].toLocaleString()}</small></div>
          <div class="pl-bar"><span style="width:${pct(counts[o.id], n)}%"></span></div></li>`).join('')}</ul>
        ${cross}
        <a class="pl-link" href="#/graphic/${id}?q=${qi}">Make a graphic of this question</a>
      </section>`;
    };

    app.innerHTML = `
      <a class="back" href="#/">← All polls</a>
      <div class="pl-head">
        <div>
          <h1>${esc(poll.title)}</h1>
          <p class="pl-meta"><span class="pl-status is-${poll.status}">${STATUS[poll.status]}</span> · ${rows.length.toLocaleString()} response${rows.length === 1 ? '' : 's'}${rows.length ? ` · ${esc(dateRange(rows))}` : ''}</p>
        </div>
        <div class="pl-actions">
          <a class="pl-btn pl-btn-quiet" href="#/edit/${id}">Edit</a>
          <button class="pl-btn pl-btn-quiet" type="button" data-act="refresh">Refresh</button>
          <button class="pl-btn" type="button" data-act="excel" ${rows.length ? '' : 'disabled'}>Export to Excel</button>
          <a class="pl-btn" href="#/graphic/${id}">Make a graphic</a>
        </div>
      </div>
      ${poll.status === 'open' ? `<p class="pl-fine">Direct link for voters: <a href="./#poll=${id}" target="_blank" rel="noopener">${esc(location.origin + location.pathname.replace(/manage\.html$/, ''))}#poll=${id}</a> <button type="button" class="pl-link" data-act="copy">Copy</button></p>` : ''}
      ${shared ? `<p class="pl-fine">${shared.toLocaleString()} of these responses came from an internet connection that answered more than once (households, offices, campuses). The limit for this poll is ${poll.max_per_network} per connection.</p>` : ''}
      <div class="pl-controls">
        <label class="pl-field"><span>Show</span><select data-ctl="filter">${filterOptions(view.filter)}</select></label>
        <label class="pl-field"><span>Break down by</span><select data-ctl="by">${dimOptions(view.by, 'No breakdown')}</select></label>
        <p class="pl-meta">${view.filter ? `${sub.length.toLocaleString()} of ${rows.length.toLocaleString()} respondents` : ''}</p>
      </div>
      ${rows.length ? (poll.questions || []).map(questionBlock).join('') : '<p class="pl-empty">No responses yet.</p>'}
      ${rows.length ? profileBlock(sub) : ''}`;

    app.querySelectorAll('[data-ctl]').forEach(s => s.addEventListener('change', () => { view[s.dataset.ctl] = s.value; showResults(id); }));
    app.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', async () => {
      if (b.dataset.act === 'refresh') showResults(id, true);
      if (b.dataset.act === 'excel') exportExcel(poll, rows);
      if (b.dataset.act === 'copy') {
        const url = `${location.origin}${location.pathname.replace(/manage\.html$/, '')}#poll=${id}`;
        try { await navigator.clipboard.writeText(url); b.textContent = 'Copied'; } catch (err) { prompt('Copy this link:', url); }
      }
    }));
  }

  // Who answered: the five intro questions for the current set of respondents
  function profileBlock(rows) {
    return `<section class="pl-card pl-result">
      <h2>Who answered</h2>
      <div class="pl-who">${PROFILE.map(p => {
        const n = rows.length;
        return `<div><h3>${esc(p.label)}</h3><ul class="pl-bars pl-bars-sm">${p.options.map(([v]) => {
          const c = rows.filter(r => r[p.key] === v).length;
          return `<li><div class="pl-bar-label"><span>${esc(optionLabel(p.key, v, true))}</span><b>${pct1(c, n)}</b><small>${c}</small></div><div class="pl-bar"><span style="width:${pct(c, n)}%"></span></div></li>`;
        }).join('')}</ul></div>`;
      }).join('')}</div>
    </section>`;
  }

  // ---------- Excel ----------
  function exportExcel(poll, rows) {
    if (!window.XLSX) { alert('The Excel tool is still loading. Try again in a second.'); return; }
    const X = window.XLSX;
    const wb = X.utils.book_new();
    const qs = poll.questions || [];
    const P = v => ({ t: 'n', v, z: '0.0%' });

    // 1. Summary
    const s = [[poll.title], [`Exported ${new Date().toLocaleString()}`], [`Responses: ${rows.length}`, '', `Fieldwork: ${dateRange(rows)}`], []];
    qs.forEach((q, qi) => {
      const { counts, n } = tally(rows, q);
      s.push([`Q${qi + 1}. ${q.text}`]);
      s.push(['Choice', 'Count', 'Percent']);
      q.options.forEach(o => s.push([o.label, counts[o.id], P(n ? counts[o.id] / n : 0)]));
      s.push(['Total', n, P(n ? 1 : 0)]);
      s.push([]);
    });
    const ws1 = X.utils.aoa_to_sheet(s);
    ws1['!cols'] = [{ wch: 48 }, { wch: 10 }, { wch: 12 }];
    X.utils.book_append_sheet(wb, ws1, 'Summary');

    // 2. Breakdowns: each question by each intro question
    const b = [[`${poll.title}: results by group`], ['Each cell is the percent of that group who picked the choice.'], []];
    qs.forEach((q, qi) => {
      b.push([`Q${qi + 1}. ${q.text}`]);
      PROFILE.forEach(p => {
        const groups = p.options.map(([v]) => ({ v, rows: rows.filter(r => r[p.key] === v) }));
        b.push([p.label, ...q.options.map(o => o.label), 'n']);
        groups.forEach(g => {
          const t = tally(g.rows, q);
          b.push([optionLabel(p.key, g.v, true), ...q.options.map(o => P(t.n ? t.counts[o.id] / t.n : 0)), t.n]);
        });
        b.push([]);
      });
      b.push([]);
    });
    const ws2 = X.utils.aoa_to_sheet(b);
    ws2['!cols'] = [{ wch: 26 }, ...Array(12).fill({ wch: 16 })];
    X.utils.book_append_sheet(wb, ws2, 'By group');

    // 3. Every response
    const head = ['Response', 'Submitted', ...PROFILE.map(p => p.label), ...qs.map((q, i) => `Q${i + 1}. ${q.text}`), 'Same connection count'];
    const nets = {};
    rows.forEach(r => { if (r.ip_hash) nets[r.ip_hash] = (nets[r.ip_hash] || 0) + 1; });
    const data = rows.map((r, i) => [
      i + 1,
      { t: 'd', v: new Date(r.created_at), z: 'yyyy-mm-dd hh:mm' },
      ...PROFILE.map(p => optionLabel(p.key, r[p.key], true)),
      ...qs.map(q => { const o = q.options.find(x => x.id === (r.answers || {})[q.id]); return o ? o.label : ''; }),
      r.ip_hash ? nets[r.ip_hash] : ''
    ]);
    const ws3 = X.utils.aoa_to_sheet([head, ...data], { cellDates: true });
    ws3['!cols'] = [{ wch: 9 }, { wch: 17 }, ...PROFILE.map(() => ({ wch: 16 })), ...qs.map(() => ({ wch: 28 })), { wch: 12 }];
    ws3['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: data.length, c: head.length - 1 } }) };
    X.utils.book_append_sheet(wb, ws3, 'Responses');

    const name = (poll.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'poll') + '-' + new Date().toISOString().slice(0, 10) + '.xlsx';
    X.writeFile(wb, name);
  }

  // ---------- graphics ----------
  const SIZES = {
    square: { w: 1080, h: 1080, label: 'Square 1080×1080 (Instagram, Facebook)' },
    portrait: { w: 1080, h: 1350, label: 'Portrait 1080×1350 (Instagram feed)' },
    story: { w: 1080, h: 1920, label: 'Story 1080×1920 (Stories, TikTok)' },
    wide: { w: 1600, h: 900, label: 'Wide 1600×900 (X, Facebook link)' }
  };
  const THEMES = {
    light: { bg: '#ffffff', panel: '#f2f5fb', ink: '#121e53', soft: '#343d5c', quiet: '#6b7593', track: '#e6eaf3', rule: '#d6ddeb',
      colors: ['#121e53', '#2c5cc5', '#b8322a', '#8aa4d6', '#d99a2b', '#5f6b85', '#2f8f5b', '#7b4fa8'] },
    navy: { bg: '#121e53', panel: '#1b2963', ink: '#ffffff', soft: '#dfe5f3', quiet: '#a8b3d1', track: '#26357a', rule: '#2c3c85',
      colors: ['#7fa6ff', '#ffffff', '#ff6b5e', '#b9c7e6', '#f0b54a', '#8e99b5', '#5fc28e', '#b58ce0'] }
  };
  const monogram = new Image();
  monogram.src = '../monogram.png';

  async function showGraphic(id, params) {
    app.innerHTML = '<p class="pl-loading">Loading…</p>';
    let poll, rows;
    try {
      poll = await fetchPoll(id);
      if (!poll) { app.innerHTML = msg('That poll was not found.'); return; }
      rows = await fetchResponses(id);
    } catch (e) { app.innerHTML = msg(errorText(e)); return; }
    const qs = poll.questions || [];
    const g = {
      q: Math.min(qs.length - 1, Math.max(0, parseInt(params.get('q'), 10) || 0)),
      chart: 'overall', filter: view.filter, size: 'square', theme: 'light', headline: '', note: 'Unscientific online poll. Results are not weighted.'
    };

    app.innerHTML = `
      <a class="back" href="#/poll/${id}">← Back to results</a>
      <div class="pl-head"><h1>Make a graphic</h1></div>
      ${rows.length ? '' : '<p class="pl-warn">This poll has no responses yet, so the chart will be empty.</p>'}
      <div class="pl-graphic">
        <form class="pl-card pl-gform" novalidate>
          <label class="pl-field"><span>Question</span><select name="q">${qs.map((q, i) => `<option value="${i}"${i === g.q ? ' selected' : ''}>${i + 1}. ${esc(q.text)}</option>`).join('')}</select></label>
          <label class="pl-field"><span>Chart</span><select name="chart"><option value="overall">Overall result</option>${PROFILE.map(p => `<option value="by:${p.key}">Split by ${esc(p.label.toLowerCase())}</option>`).join('')}</select></label>
          <label class="pl-field"><span>Who to include</span><select name="filter">${filterOptions(g.filter)}</select></label>
          <label class="pl-field"><span>Size</span><select name="size">${Object.entries(SIZES).map(([k, s]) => `<option value="${k}">${s.label}</option>`).join('')}</select></label>
          <div class="pl-field"><span>Style</span>
            <div class="tp-toggle" role="radiogroup" aria-label="Style">
              <label><input type="radio" name="theme" value="light" checked> Light</label>
              <label><input type="radio" name="theme" value="navy"> Navy</label>
            </div>
          </div>
          <label class="pl-field"><span>Headline</span><textarea name="headline" rows="2" maxlength="200" placeholder="${esc(qs[g.q] ? qs[g.q].text : '')}"></textarea><small>Leave blank to use the question.</small></label>
          <label class="pl-field"><span>Footnote</span><input name="note" maxlength="140" value="${esc(g.note)}"></label>
          <button class="pl-btn" type="button" data-act="download">Download PNG</button>
        </form>
        <div class="pl-preview"><canvas id="gcanvas" aria-label="Graphic preview"></canvas></div>
      </div>`;

    const form = app.querySelector('.pl-gform');
    const canvas = document.getElementById('gcanvas');
    const redraw = () => draw(canvas, poll, rows, g);
    form.addEventListener('input', e => {
      const t = e.target;
      if (t.name === 'q') { g.q = +t.value; form.headline.placeholder = qs[g.q].text; }
      else if (t.name in g) g[t.name] = t.value;
      redraw();
    });
    form.addEventListener('change', e => { if (e.target.name === 'theme') { g.theme = e.target.value; redraw(); } });
    form.querySelector('[data-act=download]').addEventListener('click', () => {
      redraw();
      const a = document.createElement('a');
      a.download = `${(poll.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'poll')}-q${g.q + 1}-${g.size}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    });
    try { await Promise.all([document.fonts.load('500 40px "Source Serif 4"'), document.fonts.load('600 20px "Instrument Sans"'), document.fonts.load('400 20px "Instrument Sans"')]); } catch (e) { /* draw with fallback fonts */ }
    if (!monogram.complete) await new Promise(r => { monogram.onload = monogram.onerror = r; });
    redraw();
  }

  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    words.forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    return lines;
  }
  // fit text in at most maxLines by shrinking the font
  function fitText(ctx, text, maxW, maxLines, size, min, weightFamily) {
    let s = size, lines;
    for (; s >= min; s -= 2) {
      ctx.font = `${weightFamily.replace('{s}', s)}`;
      lines = wrap(ctx, text, maxW);
      if (lines.length <= maxLines) break;
    }
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] += '…'; }
    return { lines, size: Math.max(s, min) };
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // Whole-number percents that add up to 100 (largest remainder)
  function roundTo100(counts, n) {
    if (!n) return counts.map(() => 0);
    const raw = counts.map(c => (c / n) * 100);
    const base = raw.map(Math.floor);
    let left = 100 - base.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - base[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { base[i]++; left--; } });
    return base;
  }

  function draw(canvas, poll, allRows, g) {
    const S = SIZES[g.size], T = THEMES[g.theme];
    const W = S.w, H = S.h;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const q = (poll.questions || [])[g.q];
    const rows = applyFilter(allRows, g.filter);
    const serif = '"Source Serif 4", Georgia, serif';
    const sans = '"Instrument Sans", system-ui, sans-serif';
    const pad = Math.round(Math.min(W, H) * 0.075);
    const u = Math.min(W, H) / 1080; // scale unit

    ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';

    let y = pad;
    // kicker: poll title
    ctx.fillStyle = T.quiet;
    ctx.font = `600 ${Math.round(26 * u)}px ${sans}`;
    const kicker = (poll.title || 'Poll').toUpperCase();
    const kick = wrap(ctx, kicker, W - pad * 2)[0];
    y += 26 * u;
    ctx.fillText(kick + (wrap(ctx, kicker, W - pad * 2).length > 1 ? '…' : ''), pad, y);

    // headline
    const headline = (g.headline || '').trim() || (q ? q.text : '');
    const maxLines = g.size === 'wide' ? 2 : g.size === 'story' ? 5 : 3;
    const hl = fitText(ctx, headline, W - pad * 2, maxLines, Math.round(64 * u), Math.round(38 * u), `500 {s}px ${serif}`);
    ctx.fillStyle = T.ink;
    ctx.font = `500 ${hl.size}px ${serif}`;
    y += hl.size * 0.5;
    hl.lines.forEach(l => { y += hl.size * 1.12; ctx.fillText(l, pad, y); });

    // sub line
    y += 58 * u;
    ctx.fillStyle = T.soft;
    ctx.font = `500 ${Math.round(26 * u)}px ${sans}`;
    const among = g.filter ? `Among ${filterLabel(g.filter).replace(/^[^:]+: /, '').toLowerCase()} respondents` : 'All respondents';
    const answered = q ? tally(rows, q).n : 0;
    ctx.fillText(`${among} · ${answered.toLocaleString()} response${answered === 1 ? '' : 's'}`, pad, y);

    const footerH = Math.round(96 * u);
    const top = y + 40 * u;
    const bottom = H - pad - footerH;

    if (q) {
      if (g.chart === 'overall') drawOverall(ctx, q, rows, T, pad, top, W - pad * 2, bottom - top, u, sans, serif);
      else drawSplit(ctx, q, rows, g.chart.slice(3), T, pad, top, W - pad * 2, bottom - top, u, sans);
    }

    // footer
    const fy = H - pad;
    ctx.strokeStyle = T.rule; ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(pad, fy - footerH + 14 * u); ctx.lineTo(W - pad, fy - footerH + 14 * u); ctx.stroke();
    const mh = Math.round(46 * u);
    let fx = pad;
    if (monogram.complete && monogram.naturalWidth) {
      const mw = mh * monogram.naturalWidth / monogram.naturalHeight;
      if (g.theme === 'navy') {
        // white tile behind the navy monogram so it shows on navy
        ctx.fillStyle = '#ffffff'; roundRect(ctx, fx - 8 * u, fy - mh - 8 * u, mw + 16 * u, mh + 16 * u, 8 * u); ctx.fill();
      }
      ctx.drawImage(monogram, fx, fy - mh, mw, mh);
      fx += mw + 22 * u;
    }
    ctx.fillStyle = T.ink;
    ctx.font = `500 ${Math.round(32 * u)}px ${serif}`;
    ctx.fillText('SethMitzel.com', fx, fy - 12 * u);
    ctx.textAlign = 'right';
    ctx.fillStyle = T.quiet;
    ctx.font = `500 ${Math.round(21 * u)}px ${sans}`;
    const right = [dateRange(rows), (g.note || '').trim()].filter(Boolean);
    if (right.length === 2) {
      ctx.fillText(right[0], W - pad, fy - 34 * u);
      ctx.fillText(fitLine(ctx, right[1], W - pad - fx - 260 * u), W - pad, fy - 6 * u);
    } else if (right.length === 1) ctx.fillText(fitLine(ctx, right[0], W - pad - fx - 260 * u), W - pad, fy - 12 * u);
    ctx.textAlign = 'left';
  }

  function fitLine(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t + '…';
  }

  function drawOverall(ctx, q, rows, T, x, y, w, h, u, sans, serif) {
    const { counts, n } = tally(rows, q);
    const opts = q.options;
    const pcts = roundTo100(opts.map(o => counts[o.id]), n);
    const max = Math.max(1, ...pcts);
    const k = opts.length;
    const slot = Math.min(h / k, 190 * u);
    const barH = Math.max(14 * u, Math.min(60 * u, slot * 0.38));
    const labelSize = Math.round(Math.max(20, Math.min(34, slot * 0.22 / u)) * u);
    const pctW = 150 * u;
    let cy = y + Math.max(0, (h - slot * k) / 2) * 0.6;
    opts.forEach((o, i) => {
      const lead = pcts[i] === max && n > 0;
      ctx.font = `600 ${labelSize}px ${sans}`;
      ctx.fillStyle = T.ink;
      ctx.fillText(fitLine(ctx, o.label, w - pctW - 10 * u), x, cy + labelSize);
      const by = cy + labelSize + 14 * u;
      ctx.fillStyle = T.track; roundRect(ctx, x, by, w - pctW, barH, barH / 2); ctx.fill();
      const bw = (w - pctW) * (pcts[i] / 100);
      if (bw > 0) { ctx.fillStyle = lead ? T.colors[0] : T.colors[3]; roundRect(ctx, x, by, Math.max(bw, barH), barH, barH / 2); ctx.fill(); }
      ctx.textAlign = 'right';
      ctx.fillStyle = lead ? T.ink : T.soft;
      ctx.font = `500 ${Math.round(barH * 1.15)}px ${serif}`;
      ctx.fillText(`${pcts[i]}%`, x + w, by + barH * 0.92);
      ctx.textAlign = 'left';
      cy += slot;
    });
  }

  function drawSplit(ctx, q, rows, dimKey, T, x, y, w, h, u, sans) {
    const dim = PROFILE.find(p => p.key === dimKey);
    const opts = q.options;
    const groups = dim.options.map(([v]) => ({ v, rows: rows.filter(r => r[dimKey] === v) })).filter(gr => tally(gr.rows, q).n > 0);
    // legend
    const ls = Math.round(24 * u);
    ctx.font = `600 ${ls}px ${sans}`;
    let lx = x, ly = y + ls;
    opts.forEach((o, i) => {
      const label = fitLine(ctx, o.label, w * 0.45);
      const iw = ls + 10 * u + ctx.measureText(label).width + 28 * u;
      if (lx + iw > x + w && lx > x) { lx = x; ly += ls * 1.6; }
      ctx.fillStyle = T.colors[i % T.colors.length]; roundRect(ctx, lx, ly - ls * 0.82, ls, ls, 5 * u); ctx.fill();
      ctx.fillStyle = T.ink; ctx.fillText(label, lx + ls + 10 * u, ly);
      lx += iw;
    });
    const top = ly + 34 * u;
    const avail = y + h - top;
    if (!groups.length) {
      ctx.fillStyle = T.quiet; ctx.font = `500 ${Math.round(28 * u)}px ${sans}`;
      ctx.fillText('No responses yet.', x, top + 40 * u);
      return;
    }
    const slot = Math.min(avail / groups.length, 150 * u);
    const barH = Math.max(18 * u, Math.min(64 * u, slot * 0.62));
    const labelW = Math.min(w * 0.3, 300 * u);
    const gs = Math.round(Math.max(18, Math.min(28, barH * 0.5 / u)) * u);
    let cy = top + Math.max(0, avail - slot * groups.length) * 0.3;
    groups.forEach(gr => {
      const t = tally(gr.rows, q);
      const pcts = roundTo100(opts.map(o => t.counts[o.id]), t.n);
      ctx.fillStyle = T.ink; ctx.font = `600 ${gs}px ${sans}`;
      ctx.fillText(fitLine(ctx, optionLabel(dimKey, gr.v, true), labelW - 16 * u), x, cy + barH / 2 + gs * 0.2);
      ctx.fillStyle = T.quiet; ctx.font = `500 ${Math.round(gs * 0.72)}px ${sans}`;
      ctx.fillText(`n = ${t.n}`, x, cy + barH / 2 + gs * 1.05);
      let bx = x + labelW;
      const bw = w - labelW;
      ctx.save(); roundRect(ctx, bx, cy, bw, barH, 8 * u); ctx.clip();
      ctx.fillStyle = T.track; ctx.fillRect(bx, cy, bw, barH);
      pcts.forEach((p, i) => {
        const sw = bw * p / 100;
        if (sw <= 0) return;
        ctx.fillStyle = T.colors[i % T.colors.length]; ctx.fillRect(bx, cy, sw, barH);
        ctx.font = `700 ${Math.round(Math.min(barH * 0.42, 26 * u))}px ${sans}`;
        const txt = `${p}%`;
        if (ctx.measureText(txt).width + 12 * u < sw) {
          ctx.fillStyle = readableOn(T.colors[i % T.colors.length]);
          ctx.textAlign = 'center';
          ctx.fillText(txt, bx + sw / 2, cy + barH / 2 + barH * 0.15);
          ctx.textAlign = 'left';
        }
        bx += sw;
      });
      ctx.restore();
      cy += slot;
    });
  }

  function readableOn(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#121e53' : '#ffffff';
  }

  // ---------- router ----------
  function route() {
    if (recovering) return;
    if (!isAdmin) return;
    const h = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = h.split('?');
    const params = new URLSearchParams(qs || '');
    let m;
    window.scrollTo(0, 0);
    if (path === '/new') showEditor(null);
    else if ((m = path.match(/^\/edit\/([0-9a-f-]{36})$/))) showEditor(m[1]);
    else if ((m = path.match(/^\/poll\/([0-9a-f-]{36})$/))) showResults(m[1]);
    else if ((m = path.match(/^\/graphic\/([0-9a-f-]{36})$/))) showGraphic(m[1], params);
    else showDashboard();
  }
  window.addEventListener('hashchange', route);

  client.auth.onAuthStateChange(event => {
    if (event === 'PASSWORD_RECOVERY') { recovering = true; setTimeout(() => showSignIn('', 'newpass'), 0); }
  });

  (async function start() {
    const { data } = await client.auth.getSession();
    if (recovering) return;
    if (data.session) afterSignIn(); else showSignIn();
  })();
})();
