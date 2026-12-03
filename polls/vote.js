/* Voter page: five intro questions once, then the list of open polls.
   One answer per poll is enforced by the database (submit_response), not here;
   this page only keeps the experience tidy. */
(function () {
  const { client, PROFILE, errorText, esc } = window.Polls;
  const app = document.getElementById('app');
  const KEY_PROFILE = 'sm-polls-profile';
  const KEY_VOTER = 'sm-polls-voter';
  const KEY_VOTED = 'sm-polls-voted';
  const KEY_ANSWERS = 'sm-polls-my-answers';

  function load(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode */ } }

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  let voterId = load(KEY_VOTER, null);
  if (!voterId || !/^[0-9a-f-]{36}$/i.test(voterId)) { voterId = uuid(); save(KEY_VOTER, voterId); }

  function validProfile(p) {
    return p && PROFILE.every(q => q.options.some(o => o[0] === p[q.key]));
  }
  let profile = load(KEY_PROFILE, null);
  if (!validProfile(profile)) profile = null;

  let voted = new Set(load(KEY_VOTED, []));
  let polls = [];

  function markVoted(id) { voted.add(id); save(KEY_VOTED, [...voted]); }

  // Your own answers, kept in this browser so you can look back at a poll
  // you already answered. The database copy (my_answers) is the fallback
  // for another computer; if neither has them, the questions still show,
  // just without your answers highlighted.
  let myAnswers = load(KEY_ANSWERS, {});
  function saveAnswers(id, a) { myAnswers[id] = a; save(KEY_ANSWERS, myAnswers); }
  async function fetchMyAnswers(p) {
    if (myAnswers[p.id]) return myAnswers[p.id];
    try {
      const { data, error } = await client.rpc('my_answers', { p_poll_id: p.id, p_voter_id: voterId });
      if (!error && data && data.answers) { saveAnswers(p.id, data.answers); return data.answers; }
    } catch (e) { /* function not installed yet — show questions without highlights */ }
    return null;
  }

  // ---------- Sharing ----------
  // A poll link is its share page, polls/share/<id>.html. That page's
  // preview tags ARE the poll (title + description), so X/Facebook show
  // the poll itself, not the generic Polls page. A browser opening the
  // link is sent straight to the real poll by that page's JavaScript.
  function pollUrl(p) { return location.origin + '/polls/share/' + p.id + '.html'; }
  async function sharePoll(p, btn) {
    const url = pollUrl(p);
    const text = 'Poll: ' + p.title + ' — Seth Mitzel';
    if (navigator.share) {
      try { await navigator.share({ title: 'Polls — Seth Mitzel', text, url }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); }
    catch (e) { window.prompt('Copy this poll link:', url); return; }
    if (btn) {
      const old = btn.textContent;
      btn.textContent = 'Link copied'; btn.disabled = true;
      setTimeout(() => { btn.textContent = old; btn.disabled = false; }, 2000);
    }
  }
  function xShareUrl(p) {
    return 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(p.title + ' — Seth Mitzel Polls') + '&url=' + encodeURIComponent(pollUrl(p));
  }
  function fbShareUrl(p) {
    return 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(pollUrl(p));
  }
  // One delegated listener, so Share buttons work in the list, on a poll
  // page, and in lists re-rendered after voting.
  app.addEventListener('click', e => {
    const b = e.target.closest('[data-share]');
    if (!b) return;
    const p = polls.find(x => x.id === b.dataset.share);
    if (p) sharePoll(p, b);
  });

  function pollFromHash() {
    const m = location.hash.match(/poll=([0-9a-f-]{36})/i);
    return m ? m[1] : null;
  }

  // ---------- Intro questions ----------
  let draft = {};
  function showIntake(step) {
    const q = PROFILE[step];
    app.innerHTML = `
      <section class="pl-card pl-intake">
        <p class="pl-step">Before you start · ${step + 1} of ${PROFILE.length}</p>
        <div class="pl-progress" aria-hidden="true"><span style="width:${(step / PROFILE.length) * 100}%"></span></div>
        <h2 id="iq">${esc(q.question)}</h2>
        <div class="pl-choices" role="group" aria-labelledby="iq">
          ${q.options.map(([v, l]) => `<button type="button" class="pl-choice" data-v="${esc(v)}" aria-pressed="${draft[q.key] === v}">${esc(l)}</button>`).join('')}
        </div>
        ${step > 0 ? '<button type="button" class="pl-link" data-back>Back</button>' : '<p class="pl-fine">You answer these once. They help break down the results, and they are never tied to your name.</p>'}
      </section>`;
    app.querySelector('.pl-choices').addEventListener('click', e => {
      const b = e.target.closest('.pl-choice'); if (!b) return;
      draft[q.key] = b.dataset.v;
      if (step + 1 < PROFILE.length) showIntake(step + 1); else showConfirm();
    });
    const back = app.querySelector('[data-back]');
    if (back) back.addEventListener('click', () => showIntake(step - 1));
    focusTop();
  }

  function showConfirm() {
    app.innerHTML = `
      <section class="pl-card pl-intake">
        <p class="pl-step">Before you start · check your answers</p>
        <div class="pl-progress" aria-hidden="true"><span style="width:100%"></span></div>
        <h2>Does this look right?</h2>
        <p class="pl-fine">You can't change these later, so take a second to check.</p>
        <dl class="pl-review">
          ${PROFILE.map((q, i) => `<div><dt>${esc(q.label)}</dt><dd>${esc(window.Polls.optionLabel(q.key, draft[q.key]))}</dd><dd><button type="button" class="pl-link" data-edit="${i}">Change</button></dd></div>`).join('')}
        </dl>
        <button type="button" class="pl-btn" data-ok>Yes, show me the polls</button>
      </section>`;
    app.addEventListener('click', confirmClick);
    focusTop();
  }
  function confirmClick(e) {
    const edit = e.target.closest('[data-edit]');
    if (edit) { app.removeEventListener('click', confirmClick); showIntake(+edit.dataset.edit); return; }
    if (e.target.closest('[data-ok]')) {
      app.removeEventListener('click', confirmClick);
      profile = { ...draft }; save(KEY_PROFILE, profile);
      route();
    }
  }

  // ---------- Poll list ----------
  async function loadPolls() {
    const [{ data, error }, mine] = await Promise.all([
      client.from('polls').select('id,title,description,questions,status,updated_at').eq('status', 'open').order('created_at', { ascending: false }),
      client.rpc('my_votes', { p_voter_id: voterId })
    ]);
    if (error) throw error;
    if (!mine.error && Array.isArray(mine.data)) mine.data.forEach(id => markVoted(typeof id === 'string' ? id : id.my_votes));
    polls = data || [];
  }

  function showList(note) {
    const open = polls.filter(p => !voted.has(p.id));
    const done = polls.filter(p => voted.has(p.id));
    // Cards like the home page tools: a cover on top, then the title text
    // below it, with the button at the bottom of the card.
    const card = p => {
      const n = (p.questions || []).length;
      const isDone = voted.has(p.id);
      return `<li class="pl-poll${isDone ? ' is-done' : ''}">
        <div class="pl-poll-shot"><p class="pl-poll-eyebrow">Poll · ${n} question${n === 1 ? '' : 's'}</p><h3>${esc(p.title)}</h3></div>
        <div class="pl-poll-body">
          ${p.description ? `<p>${esc(p.description)}</p>` : ''}
          ${isDone
            ? `<span class="pl-badge">Answered</span><a class="pl-btn pl-btn-quiet" href="#poll=${p.id}">View your answers</a>`
            : `<a class="pl-btn" href="#poll=${p.id}">Take poll</a>`}
          <button type="button" class="pl-btn pl-btn-quiet" data-share="${esc(p.id)}">Share</button>
        </div>
      </li>`;
    };
    app.innerHTML = `
      ${note ? `<p class="pl-ok" role="status">${esc(note)}</p>` : ''}
      <h2 class="pl-h2">Open polls</h2>
      ${open.length ? `<ul class="pl-list pl-voter-list">${open.map(card).join('')}</ul>`
        : `<p class="pl-empty">${done.length ? "You've answered every open poll. Thanks! Check back for new ones." : 'No polls are open right now. Check back soon.'}</p>`}
      ${done.length ? `<h2 class="pl-h2 pl-h2-quiet">Already answered</h2><ul class="pl-list pl-voter-list">${done.map(card).join('')}</ul>` : ''}`;
  }

  // ---------- One poll ----------
  function showPoll(p) {
    const qs = p.questions || [];
    app.innerHTML = `
      <a class="back" href="#">← All polls</a>
      <form class="pl-card pl-take" novalidate>
        <h2>${esc(p.title)}</h2>
        ${p.description ? `<p class="pl-desc">${esc(p.description)}</p>` : ''}
        ${qs.map((q, i) => `
          <fieldset class="pl-q">
            <legend><span>${i + 1}.</span> ${esc(q.text)}</legend>
            <div class="pl-opts">
              ${(q.options || []).map(o => `<label class="pl-opt"><input type="radio" name="${esc(q.id)}" value="${esc(o.id)}"> <span>${esc(o.label)}</span></label>`).join('')}
            </div>
          </fieldset>`).join('')}
        <p class="pl-error" role="alert" hidden></p>
        <button class="pl-btn" type="submit" disabled>Submit my answers</button>
        <p class="pl-fine">You can answer each poll once. Once you submit, your answers can't be changed.</p>
      </form>
      <div class="pl-share-row">
        <button type="button" class="pl-btn pl-btn-quiet" data-share="${esc(p.id)}">Share this poll</button>
        <a class="pl-btn pl-btn-quiet" href="${esc(xShareUrl(p))}" target="_blank" rel="noopener">Post on X</a>
        <a class="pl-btn pl-btn-quiet" href="${esc(fbShareUrl(p))}" target="_blank" rel="noopener">Share on Facebook</a>
      </div>`;
    const form = app.querySelector('form');
    const btn = form.querySelector('button[type=submit]');
    const errEl = form.querySelector('.pl-error');
    const answers = () => {
      const a = {};
      qs.forEach(q => { const c = form.querySelector(`input[name="${CSS.escape(q.id)}"]:checked`); if (c) a[q.id] = c.value; });
      return a;
    };
    form.addEventListener('change', () => { btn.disabled = Object.keys(answers()).length !== qs.length; });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const a = answers();
      if (Object.keys(a).length !== qs.length) return;
      btn.disabled = true; btn.textContent = 'Sending…'; errEl.hidden = true;
      const { error } = await client.rpc('submit_response', { p_poll_id: p.id, p_voter_id: voterId, p_profile: profile, p_answers: a });
      if (error) {
        const msg = errorText(error);
        if (/already_voted|poll_closed|network_limit/.test(error.message || '')) {
          if (/already_voted/.test(error.message)) markVoted(p.id);
          history.replaceState(null, '', location.pathname + location.search);
          await refreshAndList(msg);
          return;
        }
        errEl.textContent = msg; errEl.hidden = false;
        btn.disabled = false; btn.textContent = 'Submit my answers';
        return;
      }
      markVoted(p.id);
      saveAnswers(p.id, a);
      history.replaceState(null, '', location.pathname + location.search);
      showList(`Thanks! Your answers to "${p.title}" are in.`);
      focusTop();
    });
    focusTop();
  }

  // ---------- A poll already answered: look, don't touch ----------
  // Shows the questions with your answers highlighted. The options are
  // disabled and there is no submit button, so a vote can't be changed —
  // the database would reject a second vote anyway.
  async function showPollReadOnly(p) {
    const qs = p.questions || [];
    const mine = await fetchMyAnswers(p);
    app.innerHTML = `
      <a class="back" href="#">← All polls</a>
      <section class="pl-card pl-take" aria-label="Your answers">
        <h2>${esc(p.title)}</h2>
        ${p.description ? `<p class="pl-desc">${esc(p.description)}</p>` : ''}
        <p class="pl-ok" role="status">You answered this poll${mine ? ' — your answers are highlighted below' : ''}. You can't change your vote.</p>
        ${qs.map((q, i) => `
          <fieldset class="pl-q">
            <legend><span>${i + 1}.</span> ${esc(q.text)}</legend>
            <div class="pl-opts">
              ${(q.options || []).map(o => {
                const isMine = mine && mine[q.id] === o.id;
                return `<label class="pl-opt${isMine ? ' is-mine' : ''}"><input type="radio" name="${esc(q.id)}" value="${esc(o.id)}" disabled${isMine ? ' checked' : ''}> <span>${esc(o.label)}</span>${isMine ? '<span class="pl-mine">Your answer</span>' : ''}</label>`;
              }).join('')}
            </div>
          </fieldset>`).join('')}
      </section>
      <div class="pl-share-row">
        <button type="button" class="pl-btn pl-btn-quiet" data-share="${esc(p.id)}">Share this poll</button>
        <a class="pl-btn pl-btn-quiet" href="${esc(xShareUrl(p))}" target="_blank" rel="noopener">Post on X</a>
        <a class="pl-btn pl-btn-quiet" href="${esc(fbShareUrl(p))}" target="_blank" rel="noopener">Share on Facebook</a>
      </div>`;
    focusTop();
  }

  async function refreshAndList(note) {
    try { await loadPolls(); } catch (e) { /* keep what we have */ }
    showList(note);
    focusTop();
  }

  function focusTop() {
    const h = app.querySelector('h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    const top = app.getBoundingClientRect().top + window.scrollY - 24;
    if (window.scrollY > top) window.scrollTo(0, top);
  }

  // ---------- Router ----------
  let loaded = false;
  async function route() {
    if (!profile) { draft = {}; showIntake(0); return; }
    if (!loaded) {
      app.innerHTML = '<p class="pl-loading">Loading polls…</p>';
      try { await loadPolls(); loaded = true; }
      catch (e) { app.innerHTML = `<p class="pl-error">${esc(errorText(e))}</p><button class="pl-btn" type="button" onclick="location.reload()">Try again</button>`; return; }
    }
    const id = pollFromHash();
    if (id) {
      const p = polls.find(x => x.id === id);
      if (!p) { history.replaceState(null, '', location.pathname); showList('That poll is closed or no longer available.'); return; }
      if (voted.has(id)) { showPollReadOnly(p); return; }
      showPoll(p);
      return;
    }
    showList();
  }

  window.addEventListener('hashchange', route);
  route();
})();
