/* Voter page: a few intro questions once, then the list of open polls.
   One answer per poll is enforced by the database (submit_response), not here;
   this page only keeps the experience tidy. */
(function () {
  const { client, PROFILE, profileSteps, profileComplete, optionLabel, PIN_RE, errorText, esc, isOpen } = window.Polls;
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

  // Keep only valid saved answers; people from before new questions were
  // added are asked just the new ones.
  function cleanProfile(p) {
    const out = {};
    if (!p || typeof p !== 'object') return out;
    PROFILE.forEach(q => { if (q.options.some(o => o[0] === p[q.key])) out[q.key] = p[q.key]; });
    if (out.voted_2024 !== 'yes') delete out.vote_2024_choice;
    return out;
  }
  let saved = cleanProfile(load(KEY_PROFILE, null));
  let profile = profileComplete(saved) ? saved : null;

  let voted = new Set(load(KEY_VOTED, []));
  let polls = [];
  function markVoted(id) { voted.add(id); save(KEY_VOTED, [...voted]); }

  // Your own answers, kept in this browser so you can look back at a poll
  // you already answered. The database copy (my_answers) is the fallback
  // for another computer; if neither has them, the questions still show,
  // just without your answers highlighted. Stored as { answers, write_ins }.
  let myAnswers = load(KEY_ANSWERS, {});
  function saveAnswers(id, a) { myAnswers[id] = a; save(KEY_ANSWERS, myAnswers); }
  async function fetchMyAnswers(p) {
    const local = myAnswers[p.id];
    if (local) return local.answers ? local : { answers: local, write_ins: {} };
    try {
      const { data, error } = await client.rpc('my_answers', { p_poll_id: p.id, p_voter_id: voterId });
      if (!error && data && data.answers) {
        const a = { answers: data.answers, write_ins: data.write_ins || {} };
        saveAnswers(p.id, a);
        return a;
      }
    } catch (e) { /* function not installed yet: show questions without highlights */ }
    return null;
  }

  function pollFromHash() {
    const m = location.hash.match(/poll=([0-9a-f-]{36})/i);
    return m ? m[1] : null;
  }

  // ---------- Sharing ----------
  // A poll's link is its share page, polls/share/<id>.html, whose preview
  // tags are that poll (title + description), so X/Facebook show the poll
  // itself. A browser opening it is sent straight to the poll. If a poll has
  // no share page yet, the plain #poll= link is used instead, so a shared
  // link never leads to a missing page.
  const directUrl = id => `${location.origin}${location.pathname}#poll=${id}`;
  const sharePage = id => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}share/${id}.html`;
  let sharePages = null; // ids listed in share/index.json
  async function pollUrl(id) {
    if (!sharePages) {
      try { const r = await fetch(sharePage('index').replace(/index\.html$/, 'index.json'), { cache: 'no-cache' }); sharePages = r.ok ? await r.json() : []; }
      catch (e) { sharePages = []; }
    }
    return Array.isArray(sharePages) && sharePages.includes(id) ? sharePage(id) : directUrl(id);
  }
  async function sharePoll(p, btn) {
    const url = await pollUrl(p.id);
    if (navigator.share) {
      try { await navigator.share({ title: p.title, text: `Take this poll: ${p.title}`, url }); return; }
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
  // X and Facebook buttons get their link once the share URL is known
  function shareRow(p) {
    return `<div class="pl-share-row" data-sharerow="${esc(p.id)}">
      <button type="button" class="pl-btn pl-btn-quiet" data-share="${esc(p.id)}">Share this poll</button>
      <a class="pl-btn pl-btn-quiet" data-x href="#" target="_blank" rel="noopener">Post on X</a>
      <a class="pl-btn pl-btn-quiet" data-fb href="#" target="_blank" rel="noopener">Share on Facebook</a>
    </div>`;
  }
  async function fillShareRow(p) {
    const url = await pollUrl(p.id);
    const row = app.querySelector(`[data-sharerow="${CSS.escape(p.id)}"]`);
    if (!row) return;
    row.querySelector('[data-x]').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(p.title + ' — Seth Mitzel Polls') + '&url=' + encodeURIComponent(url);
    row.querySelector('[data-fb]').href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
  }
  // One listener, so Share buttons work in the list, on a poll page, and in
  // lists re-rendered after voting.
  app.addEventListener('click', e => {
    const b = e.target.closest('[data-share]');
    if (!b) return;
    const p = polls.find(x => x.id === b.dataset.share);
    if (p) sharePoll(p, b);
  });

  const fmtClose = d => new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  // ---------- Intro questions ----------
  let draft = {};
  let askKeys = new Set(); // which questions this person still needs to answer
  let comingPoll = null;   // title of the poll a direct link points to

  function steps() {
    return profileSteps(draft).filter(q => askKeys.has(q.key) || (q.key === 'vote_2024_choice' && askKeys.has('voted_2024')));
  }

  function startIntake() {
    draft = { ...saved };
    askKeys = new Set(profileSteps(saved).concat(PROFILE.filter(q => q.when)).filter(q => !saved[q.key]).map(q => q.key));
    if (askKeys.has('voted_2024')) askKeys.add('vote_2024_choice');
    showIntake(0);
    const id = pollFromHash();
    if (id && !comingPoll) {
      client.from('polls').select('title').eq('id', id).maybeSingle().then(({ data }) => {
        if (data && data.title) { comingPoll = data.title; const b = app.querySelector('.pl-coming'); if (b) b.outerHTML = comingBanner(); }
      });
    }
  }

  function comingBanner() {
    const n = steps().length;
    const what = Object.keys(saved).length ? `${n} quick new question${n === 1 ? '' : 's'}` : `${n} quick questions about you`;
    return comingPoll
      ? `<p class="pl-coming"><span>Next up</span> <b>${esc(comingPoll)}</b><br>First, ${what}. Then you vote.</p>`
      : `<p class="pl-coming"><span>Before you start</span> ${what}, then you'll see the polls.</p>`;
  }

  function showIntake(i) {
    const list = steps();
    if (i >= list.length) return showConfirm();
    const q = list[i];
    const returning = Object.keys(saved).length > 0;
    app.innerHTML = `
      ${i === 0 ? comingBanner() : ''}
      <section class="pl-card pl-intake">
        <p class="pl-step">${returning ? 'New question' : 'About you'} · ${i + 1} of ${list.length}</p>
        <div class="pl-progress" aria-hidden="true"><span style="width:${(i / list.length) * 100}%"></span></div>
        <h2 id="iq">${esc(q.question)}</h2>
        ${q.select ? `
          <label class="pl-field"><span class="sr-only">${esc(q.label)}</span>
            <select id="isel"><option value="">Choose…</option>${q.options.map(([v, l]) => `<option value="${esc(v)}"${draft[q.key] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
          </label>
          <button type="button" class="pl-btn pl-continue" data-next ${draft[q.key] ? '' : 'disabled'}>Continue</button>`
        : `<div class="pl-choices" role="group" aria-labelledby="iq">
          ${q.options.map(([v, l]) => `<button type="button" class="pl-choice" data-v="${esc(v)}" aria-pressed="${draft[q.key] === v}">${esc(l)}</button>`).join('')}
        </div>`}
        ${i > 0 ? '<button type="button" class="pl-link" data-back>Back</button>' : '<p class="pl-fine">You answer these once. They help break down the results, and they are never tied to your name.</p>'}
      </section>`;
    const pick = v => {
      draft[q.key] = v;
      if (q.key === 'voted_2024' && v !== 'yes') delete draft.vote_2024_choice;
      showIntake(i + 1);
    };
    const choices = app.querySelector('.pl-choices');
    if (choices) choices.addEventListener('click', e => { const b = e.target.closest('.pl-choice'); if (b) pick(b.dataset.v); });
    const sel = app.querySelector('#isel');
    if (sel) {
      const next = app.querySelector('[data-next]');
      sel.addEventListener('change', () => { next.disabled = !sel.value; });
      next.addEventListener('click', () => { if (sel.value) pick(sel.value); });
    }
    const back = app.querySelector('[data-back]');
    if (back) back.addEventListener('click', () => showIntake(i - 1));
    focusTop();
  }

  function showConfirm() {
    const list = profileSteps(draft);
    app.innerHTML = `
      <section class="pl-card pl-intake">
        <p class="pl-step">Check your answers</p>
        <div class="pl-progress" aria-hidden="true"><span style="width:100%"></span></div>
        <h2>Does this look right?</h2>
        <p class="pl-fine">You can't change these later, so take a second to check.</p>
        <dl class="pl-review">
          ${list.map(q => {
            const idx = steps().findIndex(s => s.key === q.key);
            return `<div><dt>${esc(q.label)}</dt><dd>${esc(optionLabel(q.key, draft[q.key]))}</dd><dd>${idx >= 0 ? `<button type="button" class="pl-link" data-edit="${idx}">Change</button>` : ''}</dd></div>`;
          }).join('')}
        </dl>
        <button type="button" class="pl-btn" data-ok>${comingPoll ? 'Yes, take the poll' : 'Yes, show me the polls'}</button>
      </section>`;
    app.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => showIntake(+b.dataset.edit)));
    app.querySelector('[data-ok]').addEventListener('click', () => {
      saved = cleanProfile(draft);
      if (!profileComplete(saved)) { startIntake(); return; }
      profile = saved; save(KEY_PROFILE, profile);
      route();
    });
    focusTop();
  }

  // ---------- Poll list ----------
  async function loadPolls() {
    const [{ data, error }, mine] = await Promise.all([
      client.from('polls').select('id,title,description,questions,status,closes_at,updated_at').eq('status', 'open').order('created_at', { ascending: false }),
      client.rpc('my_votes', { p_voter_id: voterId })
    ]);
    if (error) throw error;
    if (!mine.error && Array.isArray(mine.data)) mine.data.forEach(id => markVoted(typeof id === 'string' ? id : id.my_votes));
    polls = (data || []).filter(isOpen);
  }

  function showList(note, sharePoll) {
    const open = polls.filter(p => !voted.has(p.id));
    const done = polls.filter(p => voted.has(p.id));
    // Cards like the home page tools: a cover on top, then the text below
    // it, with the buttons at the bottom of the card.
    const card = p => {
      const n = (p.questions || []).length;
      const isDone = voted.has(p.id);
      return `<li class="pl-poll${isDone ? ' is-done' : ''}">
        <div class="pl-poll-shot"><p class="pl-poll-eyebrow">Poll · ${n} question${n === 1 ? '' : 's'}</p><h3>${esc(p.title)}</h3></div>
        <div class="pl-poll-body">
          ${p.description ? `<p>${esc(p.description)}</p>` : ''}
          ${p.closes_at ? `<small>Closes ${esc(fmtClose(p.closes_at))}</small>` : ''}
          ${isDone
            ? `<span class="pl-badge">Answered</span><a class="pl-btn pl-btn-quiet" href="#poll=${p.id}">View your answers</a>`
            : `<a class="pl-btn" href="#poll=${p.id}">Take poll</a>`}
          <button type="button" class="pl-btn pl-btn-quiet" data-share="${esc(p.id)}">Share</button>
        </div>
      </li>`;
    };
    app.innerHTML = `
      ${note ? `<div class="pl-ok pl-thanks" role="status"><p>${esc(note)}</p>${sharePoll ? `<button type="button" class="pl-btn" data-share="${sharePoll.id}">Share this poll</button>` : ''}</div>` : ''}
      <h2 class="pl-h2">Open polls</h2>
      ${open.length ? `<ul class="pl-list pl-voter-list">${open.map(card).join('')}</ul>`
        : `<p class="pl-empty">${done.length ? "You've answered every open poll. Thanks! Check back for new ones." : 'No polls are open right now. Check back soon.'}</p>`}
      ${done.length ? `<h2 class="pl-h2 pl-h2-quiet">Already answered</h2><ul class="pl-list pl-voter-list">${done.map(card).join('')}</ul>` : ''}`;
  }

  // ---------- Bot check ----------
  // Started when a poll opens, so it's done by the time someone submits.
  function startBotCheck() {
    const started = Date.now();
    const promise = (async () => {
      const { data, error } = await client.rpc('get_challenge');
      if (error) throw error;
      const nonce = await new Promise((resolve, reject) => {
        const w = new Worker('pow-worker.js?v=2');
        w.onmessage = e => { w.terminate(); e.data.nonce ? resolve(e.data.nonce) : reject(new Error('bot_check')); };
        w.onerror = () => { w.terminate(); reject(new Error('bot_check')); };
        w.postMessage({ salt: data.salt, voter: voterId, bits: data.bits });
      });
      return { id: data.id, nonce };
    })();
    promise.catch(() => {});
    return { promise, started };
  }

  // Same shuffle every time for this voter and question
  function seededShuffle(arr, seedText) {
    let h = 2166136261;
    for (let i = 0; i < seedText.length; i++) { h ^= seedText.charCodeAt(i); h = Math.imul(h, 16777619); }
    const rand = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function orderedOptions(q) {
    const opts = q.options || [];
    if (!q.shuffle || q.type === 'scale') return opts;
    const pinned = opts.filter(o => o.write_in || PIN_RE.test(o.label.trim()));
    const rest = opts.filter(o => !pinned.includes(o));
    return seededShuffle(rest, voterId + q.id).concat(pinned);
  }

  // ---------- One poll ----------
  function questionHtml(q, i) {
    const type = q.type || 'single';
    const name = esc(q.id);
    let body;
    if (type === 'scale') {
      body = `<div class="pl-scale">${(q.options || []).map(o => `<label class="pl-scale-opt"><input type="radio" name="${name}" value="${esc(o.id)}"><span>${esc(o.label)}</span></label>`).join('')}</div>
        ${q.low || q.high ? `<div class="pl-scale-ends"><span>${esc(q.low || '')}</span><span>${esc(q.high || '')}</span></div>` : ''}`;
    } else {
      const input = type === 'multi' ? 'checkbox' : 'radio';
      body = `<div class="pl-opts">${orderedOptions(q).map(o => `
        <label class="pl-opt"><input type="${input}" name="${name}" value="${esc(o.id)}"${o.write_in ? ' data-writein' : ''}> <span>${esc(o.label)}</span></label>
        ${o.write_in ? `<input class="pl-writein" type="text" maxlength="200" data-for="${name}" placeholder="Type your answer" aria-label="Write in your answer" hidden>` : ''}`).join('')}</div>`;
    }
    const hint = type === 'multi' ? `<small class="pl-hint">${q.max ? `Pick up to ${q.max}.` : 'Pick all that apply.'}</small>` : '';
    return `<fieldset class="pl-q" data-q="${name}" data-type="${type}">
      <legend><span>${i + 1}.</span> ${esc(q.text)}</legend>${hint}${body}</fieldset>`;
  }

  function showPoll(p) {
    const qs = p.questions || [];
    const check = startBotCheck();
    app.innerHTML = `
      <a class="back" href="#">← All polls</a>
      <form class="pl-card pl-take" novalidate>
        <h2>${esc(p.title)}</h2>
        ${p.description ? `<p class="pl-desc">${esc(p.description)}</p>` : ''}
        ${p.closes_at ? `<p class="pl-fine">Closes ${esc(fmtClose(p.closes_at))}</p>` : ''}
        ${qs.map(questionHtml).join('')}
        <p class="pl-error" role="alert" hidden></p>
        <button class="pl-btn" type="submit" disabled>Submit my answers</button>
        <p class="pl-fine">You can answer each poll once. Once you submit, your answers can't be changed.</p>
      </form>
      ${shareRow(p)}`;
    fillShareRow(p);
    const form = app.querySelector('form');
    const btn = form.querySelector('button[type=submit]');
    const errEl = form.querySelector('.pl-error');

    function collect() {
      const answers = {}, writeIns = {};
      let complete = true;
      qs.forEach(q => {
        const fs = form.querySelector(`[data-q="${CSS.escape(q.id)}"]`);
        const checked = [...fs.querySelectorAll('input[type=radio]:checked, input[type=checkbox]:checked')];
        if (!checked.length) { complete = false; return; }
        answers[q.id] = (q.type === 'multi') ? checked.map(c => c.value) : checked[0].value;
        if (checked.some(c => c.hasAttribute('data-writein'))) {
          const t = fs.querySelector('.pl-writein').value.trim();
          if (!t) complete = false; else writeIns[q.id] = t;
        }
      });
      return { answers, writeIns, complete };
    }

    function sync() {
      qs.forEach(q => {
        const fs = form.querySelector(`[data-q="${CSS.escape(q.id)}"]`);
        const w = fs.querySelector('[data-writein]');
        if (w) {
          const box = fs.querySelector('.pl-writein');
          const wasHidden = box.hidden;
          box.hidden = !w.checked;
          if (w.checked && wasHidden) box.focus();
        }
        if (q.type === 'multi' && q.max) {
          const boxes = [...fs.querySelectorAll('input[type=checkbox]')];
          const n = boxes.filter(b => b.checked).length;
          boxes.forEach(b => { if (!b.checked) { b.disabled = n >= q.max; b.closest('.pl-opt').classList.toggle('is-off', n >= q.max); } });
        }
      });
      btn.disabled = !collect().complete;
    }
    form.addEventListener('change', sync);
    form.addEventListener('input', e => { if (e.target.classList.contains('pl-writein')) sync(); });

    let attempt = check;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const { answers, writeIns, complete } = collect();
      if (!complete) return;
      btn.disabled = true; errEl.hidden = true;
      btn.textContent = 'Sending…';
      let result;
      for (let tries = 0; tries < 2; tries++) {
        let solved;
        try { solved = await attempt.promise; }
        catch (err) { result = { error: err }; attempt = startBotCheck(); continue; }
        const wait = attempt.started + 3500 - Date.now();
        if (wait > 0) await new Promise(r => setTimeout(r, wait));
        result = await client.rpc('submit_response', {
          p_poll_id: p.id, p_voter_id: voterId, p_profile: profile, p_answers: answers,
          p_write_ins: writeIns, p_challenge: solved.id, p_nonce: solved.nonce
        });
        if (!result.error || !/bot_check/.test(result.error.message || '')) break;
        attempt = startBotCheck(); // a used or expired check: get a fresh one and try once more
      }
      const { error } = result;
      if (error) {
        const msg = errorText(error);
        if (/already_voted|poll_closed|network_limit/.test(error.message || '')) {
          if (/already_voted/.test(error.message)) markVoted(p.id);
          history.replaceState(null, '', location.pathname + location.search);
          await refreshAndList(msg);
          return;
        }
        if (/bad_profile/.test(error.message || '')) {
          // saved intro answers are out of date: ask again
          saved = {}; profile = null; save(KEY_PROFILE, null);
          startIntake();
          return;
        }
        errEl.textContent = msg; errEl.hidden = false;
        btn.disabled = false; btn.textContent = 'Submit my answers';
        attempt = startBotCheck();
        return;
      }
      markVoted(p.id);
      saveAnswers(p.id, { answers, write_ins: writeIns });
      history.replaceState(null, '', location.pathname + location.search);
      showList(`Thanks! Your answers to "${p.title}" are in. Know someone who'd want to weigh in?`, p);
      focusTop();
    });
    focusTop();
  }

  // ---------- A poll already answered: look, don't touch ----------
  // Shows the questions with your answers marked. The options are disabled
  // and there is no submit button; the database rejects a second vote anyway.
  async function showPollReadOnly(p) {
    const qs = p.questions || [];
    app.innerHTML = '<p class="pl-loading">Loading your answers…</p>';
    const mine = await fetchMyAnswers(p);
    const block = (q, i) => {
      const a = mine && mine.answers ? mine.answers[q.id] : null;
      const picked = a == null ? [] : [].concat(a);
      const w = mine && mine.write_ins ? mine.write_ins[q.id] : '';
      const input = q.type === 'multi' ? 'checkbox' : 'radio';
      const opts = (q.options || []).map(o => {
        const isMine = picked.includes(o.id);
        const label = (window.Polls.choiceLabel(q, o)) + (isMine && o.write_in && w ? `: ${w}` : '');
        return `<label class="pl-opt${isMine ? ' is-mine' : ''}"><input type="${input}" name="${esc(q.id)}" value="${esc(o.id)}" disabled${isMine ? ' checked' : ''}> <span>${esc(label)}</span>${isMine ? '<span class="pl-mine">Your answer</span>' : ''}</label>`;
      }).join('');
      return `<fieldset class="pl-q"><legend><span>${i + 1}.</span> ${esc(q.text)}</legend><div class="pl-opts">${opts}</div></fieldset>`;
    };
    app.innerHTML = `
      <a class="back" href="#">← All polls</a>
      <section class="pl-card pl-take" aria-label="Your answers">
        <h2>${esc(p.title)}</h2>
        ${p.description ? `<p class="pl-desc">${esc(p.description)}</p>` : ''}
        <p class="pl-ok" role="status">You answered this poll${mine ? '. Your answers are marked below' : ''}. You can't change your vote.</p>
        ${qs.map(block).join('')}
      </section>
      ${shareRow(p)}`;
    fillShareRow(p);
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
    if (!profile) { startIntake(); return; }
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
