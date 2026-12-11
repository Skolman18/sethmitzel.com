/* Petition form + live counter.
   Everything is checked again on the server (public.cfb_sign); the checks here
   are only for quick, friendly feedback. */
(function () {
  const db = window.CFB_DB;
  const form = document.getElementById('pet-form');
  const msg = document.getElementById('pet-msg');
  const btn = document.getElementById('pet-btn');
  const nf = new Intl.NumberFormat('en-US');

  /* ---------------- live counter ---------------- */
  async function loadCount() {
    const n = document.getElementById('count-n'), sub = document.getElementById('count-sub');
    if (!db) { n.textContent = '—'; sub.textContent = 'The live count could not load.'; return; }
    try {
      const { data, error } = await db.rpc('cfb_stats');
      if (error || !data) throw error || new Error('no data');
      n.textContent = nf.format(data.total);
      const z = data.zips;
      sub.textContent = data.total === 0
        ? 'No signatures yet. Be the first.'
        : `${data.total === 1 ? 'signature' : 'signatures'} from ${nf.format(z)} ${z === 1 ? 'ZIP code' : 'ZIP codes'} · live from the petition database`;
    } catch (e) {
      n.textContent = '—';
      sub.textContent = 'The live count could not load right now.';
    }
  }
  loadCount();
  setInterval(() => { if (!document.hidden) loadCount(); }, 60000);

  /* ---------------- bot check, started early ---------------- */
  let pow = null, powAt = 0;
  function startPow() {
    if (!db || (pow && Date.now() - powAt < 45 * 60 * 1000)) return;
    powAt = Date.now();
    pow = window.CFB_POW();
    pow.catch(() => { pow = null; });
  }
  form.addEventListener('focusin', startPow, { once: false });

  /* ---------------- validation ---------------- */
  const NAME = /^[\p{L}][\p{L} .'’-]*$/u;
  const EMAIL = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
  const ZIP = /^\d{5}(-\d{4})?$/;
  function setBad(id, bad, text) {
    const el = document.getElementById(id);
    el.classList.toggle('bad', bad);
    const input = el.querySelector('input');
    input.setAttribute('aria-invalid', String(bad));
    const err = el.querySelector('.err');
    if (err && text) err.textContent = text;
    return bad;
  }
  function validate() {
    const v = {
      first: form.first.value.trim().replace(/\s+/g, ' '),
      last: form.last.value.trim().replace(/\s+/g, ' '),
      email: form.email.value.trim(),
      zip: form.zip.value.trim(),
      consent: form.consent.checked,
      followup: form.followup.checked,
      hp: form.website.value
    };
    let bad = false;
    bad = setBad('f-first', !v.first || v.first.length > 60 || !NAME.test(v.first), v.first ? 'Use letters only (spaces, hyphens, apostrophes and periods are fine).' : 'Enter your first name.') || bad;
    bad = setBad('f-last', !v.last || v.last.length > 60 || !NAME.test(v.last), v.last ? 'Use letters only (spaces, hyphens, apostrophes and periods are fine).' : 'Enter your last name.') || bad;
    bad = setBad('f-email', !EMAIL.test(v.email) || v.email.length > 254) || bad;
    bad = setBad('f-zip', !ZIP.test(v.zip) || v.zip.startsWith('00000')) || bad;
    const c = document.getElementById('f-consent');
    c.classList.toggle('bad', !v.consent);
    if (!v.consent) bad = true;
    return bad ? null : v;
  }
  ['first', 'last', 'email', 'zip'].forEach(k => form[k].addEventListener('blur', () => {
    if (form[k].value.trim()) validate();
  }));
  form.zip.addEventListener('input', () => { form.zip.value = form.zip.value.replace(/[^\d-]/g, ''); });

  function show(text, kind) {
    msg.textContent = text;
    msg.className = 'form-msg show ' + (kind || 'err');
  }
  const ERRORS = {
    already_signed: 'It looks like this email address has already signed. Thank you — your support is already counted. Each person can sign once.',
    bad_first: 'Please check your first name.',
    bad_last: 'Please check your last name.',
    bad_email: 'Please check your email address.',
    bad_zip: 'Please enter a valid 5-digit ZIP code.',
    consent_required: 'Please check the box to confirm your signature.',
    rate_limited: 'Too many signatures have come from this connection in the last hour. Please try again later.',
    bot_check: 'Our automated-signature check didn’t complete. Please press the button again.'
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    msg.className = 'form-msg';
    const v = validate();
    if (!v) {
      show('Please fix the highlighted fields.');
      const first = form.querySelector('.bad input');
      if (first) first.focus();
      return;
    }
    if (!db) { show('The petition can’t connect right now. Please try again in a few minutes.'); return; }
    btn.disabled = true;
    btn.textContent = 'Signing…';
    try {
      startPow();
      let p;
      try { p = await pow; } catch (err) { pow = null; startPow(); p = await pow; }
      pow = null; // single use
      const { data, error } = await db.rpc('cfb_sign', {
        p_first: v.first, p_last: v.last, p_email: v.email, p_zip: v.zip,
        p_consent: v.consent, p_followup: v.followup,
        p_challenge: p.challenge, p_nonce: p.nonce, p_hp: v.hp
      });
      if (error) {
        const code = (error.message || '').trim();
        if (code === 'already_signed') show(ERRORS.already_signed, 'info');
        else show(ERRORS[code] || 'Something went wrong and your signature was not saved. Please try again.');
        return;
      }
      if (data === 'ok') success(v.first);
    } catch (err) {
      show('We couldn’t reach the petition server. Check your connection and try again — your signature has not been saved yet.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign the Petition';
    }
  });

  function success(first) {
    const card = document.getElementById('form-card');
    const url = location.origin + location.pathname;
    card.innerHTML = `<div class="success" tabindex="-1" id="success">
      <div class="check-big" aria-hidden="true">✓</div>
      <h3>Thank you, ${first.replace(/[&<>"']/g, '')}.</h3>
      <p>Your signature has been added in support of the College Football Reform Plan. Your name, email and ZIP code stay private.</p>
      <p class="fine">Want your signature removed later? Use the form on the <a href="privacy.html#remove">privacy page</a>.</p>
      <div class="share">
        <button type="button" class="btn btn-dark" id="share-btn">Share the plan</button>
        <a class="btn btn-line" href="#plan">Keep reading</a>
      </div>
      <p class="fine" id="share-note" style="margin-top:10px"></p>
    </div>`;
    document.getElementById('success').focus();
    document.getElementById('share-btn').addEventListener('click', async () => {
      const data = { title: 'It’s Time to Fix College Football', text: 'I signed the petition for the College Football Reform Plan.', url };
      try {
        if (navigator.share) await navigator.share(data);
        else { await navigator.clipboard.writeText(url); document.getElementById('share-note').textContent = 'Link copied.'; }
      } catch (e) { /* share sheet closed */ }
    });
    loadCount();
  }
})();
