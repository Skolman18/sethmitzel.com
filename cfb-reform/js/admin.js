/* Petition administrator.
   Sign-in = the polls manager account: password + authenticator-app code (TOTP).
   The database enforces the same thing — every cfb_admin_* function checks that the
   caller is the manager AND that the session passed the second factor (aal2). */
(function () {
  const db = window.CFB_DB;
  const app = document.getElementById('app');
  const signoutBtn = document.getElementById('signout');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('en-US');
  const PAGE = 100;
  let filters = { q: '', zip: '', from: '', to: '', flagged: false }, offset = 0, lastRows = [];

  if (!db) { app.innerHTML = '<p class="adm-err">Could not load the database library.</p>'; return; }

  async function aal() {
    try { const { data } = await db.auth.mfa.getAuthenticatorAssuranceLevel(); return data && data.currentLevel; } catch (e) { return null; }
  }
  async function signOut() { await db.auth.signOut(); signoutBtn.hidden = true; showSignIn(); }
  signoutBtn.addEventListener('click', signOut);

  function showSignIn(note, mode) {
    mode = mode || 'signin';
    signoutBtn.hidden = true;
    app.innerHTML = `<section class="adm-card adm-auth">
      <h1>${mode === 'reset' ? 'Reset password' : mode === 'newpass' ? 'New password' : 'Administrator'}</h1>
      <p class="fine">${mode === 'signin' ? 'Use the SethMitzel.com manager account. Signing in needs your password and a 6-digit authenticator code.' : mode === 'reset' ? 'We’ll email you a reset link.' : 'Choose a new password (16+ characters).'}</p>
      ${note || ''}
      <form novalidate>
        ${mode !== 'newpass' ? '<label class="field"><span>Email</span><input type="email" name="email" autocomplete="username" required></label>' : ''}
        ${mode !== 'reset' ? `<label class="field"><span>Password</span><input type="password" name="password" autocomplete="${mode === 'signin' ? 'current-password' : 'new-password'}" required style="width:100%;font:inherit;font-family:var(--sans);padding:12px 14px;border:1.5px solid #b9b2a2;min-height:50px"></label>` : ''}
        <p class="adm-err" hidden></p>
        <button class="btn btn-dark" type="submit" style="width:100%">${mode === 'signin' ? 'Sign in' : mode === 'reset' ? 'Send reset link' : 'Save password'}</button>
      </form>
      <div class="links">${mode === 'signin' ? '<button class="linkbtn" data-m="reset" type="button">Forgot password?</button>' : '<button class="linkbtn" data-m="signin" type="button">Back to sign in</button>'}</div>
    </section>`;
    app.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => showSignIn('', b.dataset.m)));
    const form = app.querySelector('form'), err = form.querySelector('.adm-err');
    form.addEventListener('submit', async e => {
      e.preventDefault(); err.hidden = true;
      const email = form.email ? form.email.value.trim() : '', password = form.password ? form.password.value : '';
      const btn = form.querySelector('button'); btn.disabled = true;
      let res;
      if (mode === 'signin') res = await db.auth.signInWithPassword({ email, password });
      else if (mode === 'reset') res = await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      else {
        if (password.length < 16) { btn.disabled = false; err.textContent = 'Use at least 16 characters.'; err.hidden = false; return; }
        res = await db.auth.updateUser({ password });
      }
      btn.disabled = false;
      if (res.error) {
        if (mode === 'signin') { try { await db.rpc('log_auth_attempt', { p_email: email, p_event: 'signin_failed' }); } catch (x) { /* optional */ } }
        err.textContent = res.error.message || 'That didn’t work.'; err.hidden = false; return;
      }
      if (mode === 'reset') return showSignIn('<p class="adm-ok">If that email has an account, a reset link is on its way.</p>');
      gate();
    });
  }

  async function gate() {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return showSignIn();
    signoutBtn.hidden = false;
    if ((await aal()) !== 'aal2') {
      let factors = [];
      try { const { data } = await db.auth.mfa.listFactors(); factors = (data && data.totp || []).filter(f => f.status === 'verified'); } catch (e) { /* none */ }
      return factors.length ? showVerify(factors[0].id) : showEnroll();
    }
    try { await db.rpc('claim_admin'); } catch (e) { /* already manager */ }
    const { data: ok } = await db.rpc('cfb_admin_check');
    if (ok !== true) {
      app.innerHTML = '<section class="adm-card adm-auth"><h1>Not authorized</h1><p>This account is signed in, but it isn’t the site manager account.</p><button class="btn btn-dark" type="button" id="so">Sign out</button></section>';
      document.getElementById('so').addEventListener('click', signOut);
      return;
    }
    dashboard();
  }

  function codeForm(title, intro, extra, onCode) {
    app.innerHTML = `<section class="adm-card adm-auth"><h1>${title}</h1><p class="fine">${intro}</p>${extra || ''}
      <form novalidate><label class="field"><span>6-digit code</span><input type="text" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
      <p class="adm-err" hidden></p><button class="btn btn-dark" type="submit" style="width:100%">Verify</button></form></section>`;
    const form = app.querySelector('form'), err = form.querySelector('.adm-err');
    form.code.focus();
    form.addEventListener('submit', async e => {
      e.preventDefault(); err.hidden = true;
      const code = form.code.value.trim();
      if (!/^\d{6}$/.test(code)) { err.textContent = 'Enter the 6-digit code.'; err.hidden = false; return; }
      const r = await onCode(code);
      if (r && r.error) { err.textContent = 'That code didn’t work. Try the current one.'; err.hidden = false; return; }
      gate();
    });
  }
  function showVerify(factorId) {
    codeForm('Enter your code', 'Open your authenticator app and enter the code for SethMitzel.com.', '', code => db.auth.mfa.challengeAndVerify({ factorId, code }));
  }
  async function showEnroll() {
    const res = await db.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app' });
    if (res.error || !res.data) {
      app.innerHTML = `<section class="adm-card adm-auth"><h1>Authenticator setup failed</h1><p class="adm-err">${esc(res.error && res.error.message)}</p><p class="fine">Turn on TOTP in Supabase (Authentication &gt; Multi-Factor Authentication), then reload.</p></section>`;
      return;
    }
    const t = res.data.totp;
    codeForm('Set up your authenticator', 'One-time setup: scan this with your authenticator app, then enter the code it shows.',
      `${t.qr_code ? `<img class="qr" src="${esc(t.qr_code)}" width="200" height="200" alt="QR code for your authenticator app">` : ''}<p class="fine">Can’t scan? Enter this secret:</p><p class="secret">${esc(t.secret)}</p>`,
      code => db.auth.mfa.challengeAndVerify({ factorId: res.data.id, code }));
  }

  /* ---------------- dashboard ---------------- */
  async function dashboard() {
    app.innerHTML = '<p class="adm-loading">Loading petition data…</p>';
    const { data: s, error } = await db.rpc('cfb_admin_summary');
    if (error) { app.innerHTML = `<p class="adm-err">Could not load: ${esc(error.message)}</p>`; return; }
    app.innerHTML = `
      <h1 class="title">Petition dashboard</h1>
      <p class="fine">Live from the database. Every signature counts toward the public total until it’s removed here. Email verification is not turned on, so all signatures are unverified submissions.</p>
      <div class="tiles">
        <div class="tile"><span class="label">Total signatures</span><b>${nf.format(s.total)}</b></div>
        <div class="tile"><span class="label">Last 24 hours</span><b>${nf.format(s.last24)}</b></div>
        <div class="tile"><span class="label">ZIP codes</span><b>${nf.format(s.zips)}</b></div>
        <div class="tile ${s.flagged ? 'warn' : ''}"><span class="label">Flagged for review</span><b>${nf.format(s.flagged)}</b></div>
        <div class="tile"><span class="label">Opted in to updates</span><b>${nf.format(s.followup)}</b></div>
        <div class="tile ${s.pending_removals ? 'warn' : ''}"><span class="label">Removal requests</span><b>${nf.format(s.pending_removals)}</b></div>
      </div>
      <div class="adm-grid">
        <div class="adm-card chart"><h2>Signatures per day (last 60 days, Central time)</h2>${chart(s.by_day)}</div>
        <div class="adm-card"><h2>Top ZIP codes</h2><ul class="toplist">${(s.top_zips || []).map(z => `<li><span>${esc(z.zip)}</span><b>${nf.format(z.n)}</b></li>`).join('') || '<li>No signatures yet</li>'}</ul>
          <h2 style="margin-top:18px">Top 3-digit ZIP areas</h2><ul class="toplist">${(s.top_zip3 || []).map(z => `<li><span>${esc(z.zip3)}xx</span><b>${nf.format(z.n)}</b></li>`).join('') || '<li>—</li>'}</ul></div>
      </div>
      <section class="adm-card" id="removals-card" style="margin-bottom:22px"><h2>Removal requests</h2><div id="removals">Loading…</div></section>
      <section class="adm-card">
        <h2>Signatures</h2>
        <form class="fbar" id="fbar">
          <label class="field"><span>Search name or email</span><input type="search" name="q" value="${esc(filters.q)}"></label>
          <label class="field"><span>ZIP (or start of ZIP)</span><input type="text" name="zip" inputmode="numeric" maxlength="5" value="${esc(filters.zip)}"></label>
          <label class="field"><span>From</span><input type="date" name="from" value="${esc(filters.from)}"></label>
          <label class="field"><span>To</span><input type="date" name="to" value="${esc(filters.to)}"></label>
          <div><label class="check"><input type="checkbox" name="flagged" ${filters.flagged ? 'checked' : ''}><span>Flagged only</span></label><button class="btn btn-dark" type="submit" style="min-height:44px;padding:6px 16px">Filter</button></div>
        </form>
        <div class="actions">
          <button class="btn btn-danger" type="button" id="del" disabled>Remove selected</button>
          <button class="btn btn-line" type="button" id="csv">Export CSV (current filter)</button>
          <span class="fine" id="count-line"></span>
        </div>
        <div class="sig-wrap"><table class="sigs"><thead><tr><th><input type="checkbox" id="all" aria-label="Select all on this page"></th><th>Signed</th><th>Name</th><th>Email</th><th>ZIP</th><th>Updates</th><th>Review</th></tr></thead><tbody id="rows"></tbody></table></div>
        <div class="pager"><button class="btn btn-line" type="button" id="prev" style="min-height:38px;padding:4px 12px">Previous</button><span id="pg"></span><button class="btn btn-line" type="button" id="next" style="min-height:38px;padding:4px 12px">Next</button></div>
      </section>`;
    document.getElementById('fbar').addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target;
      filters = { q: f.q.value.trim(), zip: f.zip.value.trim(), from: f.from.value, to: f.to.value, flagged: f.flagged.checked };
      offset = 0; loadRows();
    });
    document.getElementById('prev').addEventListener('click', () => { offset = Math.max(0, offset - PAGE); loadRows(); });
    document.getElementById('next').addEventListener('click', () => { offset += PAGE; loadRows(); });
    document.getElementById('all').addEventListener('change', e => { document.querySelectorAll('#rows input[type=checkbox]').forEach(c => { c.checked = e.target.checked; }); syncDel(); });
    document.getElementById('rows').addEventListener('change', syncDel);
    document.getElementById('rows').addEventListener('click', async e => {
      const b = e.target.closest('[data-flag]');
      if (!b) return;
      await db.rpc('cfb_admin_set_flag', { p_id: +b.dataset.flag, p_flagged: b.dataset.to === '1' });
      loadRows();
    });
    document.getElementById('del').addEventListener('click', async () => {
      const ids = [...document.querySelectorAll('#rows input[type=checkbox]:checked')].map(c => +c.value);
      if (!ids.length || !confirm(`Permanently remove ${ids.length} signature${ids.length === 1 ? '' : 's'}? This can't be undone.`)) return;
      const { error: err } = await db.rpc('cfb_admin_delete', { p_ids: ids });
      if (err) { alert('Remove failed: ' + err.message); return; }
      dashboard();
    });
    document.getElementById('csv').addEventListener('click', exportCsv);
    loadRows();
    loadRemovals();
  }

  function chart(days) {
    const map = {};
    (days || []).forEach(d => { map[d.day] = d.n; });
    const out = [];
    const today = new Date();
    for (let i = 59; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400000);
      const k = d.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
      out.push({ k, n: map[k] || 0 });
    }
    const max = Math.max(1, ...out.map(o => o.n));
    const W = 600, H = 170, bw = W / out.length;
    const bars = out.map((o, i) => { const h = Math.round((o.n / max) * (H - 24)); return `<rect x="${(i * bw + 1).toFixed(1)}" y="${H - 18 - h}" width="${(bw - 2).toFixed(1)}" height="${h}" fill="#0e1b33"><title>${o.k}: ${o.n}</title></rect>`; }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Signatures per day"><line x1="0" y1="${H - 18}" x2="${W}" y2="${H - 18}" stroke="#dcd2be"/>${bars}<text x="0" y="${H - 3}" font-size="11" fill="#6b7280" font-family="Barlow, sans-serif">${out[0].k}</text><text x="${W}" y="${H - 3}" font-size="11" fill="#6b7280" text-anchor="end" font-family="Barlow, sans-serif">${out[out.length - 1].k}</text><text x="0" y="11" font-size="11" fill="#6b7280" font-family="Barlow, sans-serif">max ${max}/day</text></svg>`;
  }

  function args(limit, off) {
    return { p_q: filters.q, p_zip: filters.zip, p_from: filters.from || null, p_to: filters.to || null, p_flagged: filters.flagged, p_limit: limit, p_offset: off };
  }
  async function loadRows() {
    const tb = document.getElementById('rows');
    tb.innerHTML = '<tr><td colspan="7">Loading…</td></tr>';
    const { data, error } = await db.rpc('cfb_admin_list', args(PAGE, offset));
    if (error) { tb.innerHTML = `<tr><td colspan="7" class="adm-err">${esc(error.message)}</td></tr>`; return; }
    lastRows = data.rows;
    tb.innerHTML = data.rows.map(r => `<tr class="${r.flagged ? 'flag' : ''}">
      <td><input type="checkbox" value="${r.id}" aria-label="Select ${esc(r.first_name)} ${esc(r.last_name)}"></td>
      <td>${new Date(r.created_at).toLocaleString('en-US', { timeZone: 'America/Chicago', dateStyle: 'medium', timeStyle: 'short' })}</td>
      <td>${esc(r.first_name)} ${esc(r.last_name)}</td><td>${esc(r.email)}</td><td>${esc(r.zip)}</td><td>${r.followup_ok ? 'Yes' : '—'}</td>
      <td>${r.flagged ? `<span class="reason">${esc(r.flag_reason)}</span><button class="linkbtn" data-flag="${r.id}" data-to="0" type="button">Clear flag</button>` : `<button class="linkbtn" data-flag="${r.id}" data-to="1" type="button">Flag</button>`}</td></tr>`).join('') || '<tr><td colspan="7">No signatures match.</td></tr>';
    document.getElementById('count-line').textContent = `${nf.format(data.total)} matching`;
    document.getElementById('pg').textContent = data.total ? `${offset + 1}–${Math.min(offset + PAGE, data.total)} of ${nf.format(data.total)}` : '';
    document.getElementById('prev').disabled = offset === 0;
    document.getElementById('next').disabled = offset + PAGE >= data.total;
    document.getElementById('all').checked = false;
    syncDel();
  }
  function syncDel() {
    const n = document.querySelectorAll('#rows input[type=checkbox]:checked').length;
    const b = document.getElementById('del');
    b.disabled = !n; b.textContent = n ? `Remove selected (${n})` : 'Remove selected';
  }
  async function exportCsv() {
    const { data, error } = await db.rpc('cfb_admin_list', args(50000, 0));
    if (error) { alert('Export failed: ' + error.message); return; }
    const cell = v => {
      let s = String(v == null ? '' : v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const head = ['id', 'signed_at', 'first_name', 'last_name', 'email', 'zip', 'updates_opt_in', 'flagged', 'flag_reason'];
    const lines = [head.join(',')].concat(data.rows.map(r => [r.id, r.created_at, r.first_name, r.last_name, r.email, r.zip, r.followup_ok, r.flagged, r.flag_reason].map(cell).join(',')));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cfb-petition-signatures-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function loadRemovals() {
    const box = document.getElementById('removals');
    const { data, error } = await db.rpc('cfb_admin_removals');
    if (error) { box.innerHTML = `<p class="adm-err">${esc(error.message)}</p>`; return; }
    if (!data.length) { box.innerHTML = '<p class="fine">No open requests.</p>'; return; }
    box.innerHTML = `<ul class="removals" style="list-style:none;padding:0;margin:0">${data.map(r => `<li>
      <b>${esc(r.email_norm)}</b> <span class="fine">· ${new Date(r.created_at).toLocaleString('en-US', { timeZone: 'America/Chicago' })}</span>
      ${r.note ? `<br><span class="fine">Note: ${esc(r.note)}</span>` : ''}
      <br>${r.matches ? 'Matches: ' + r.matches.map(m => `${esc(m.name)} (${esc(m.zip)})`).join(', ') : '<span class="fine">No matching signature.</span>'}
      <div class="actions">${r.matches ? `<button class="btn btn-danger" type="button" data-rm="${r.id}" data-del="1">Remove signature</button>` : ''}<button class="btn btn-line" type="button" data-rm="${r.id}" data-del="0">${r.matches ? 'Dismiss' : 'Close'}</button></div></li>`).join('')}</ul>`;
    box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', async () => {
      if (b.dataset.del === '1' && !confirm('Remove this signature permanently?')) return;
      const { error: err } = await db.rpc('cfb_admin_close_removal', { p_id: +b.dataset.rm, p_remove: b.dataset.del === '1' });
      if (err) { alert(err.message); return; }
      dashboard();
    }));
  }

  db.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') showSignIn('', 'newpass'); });
  gate();
})();
