// Book Club — app shell, sign-in, navigation and routing.
import { auth, db, whenSignedOut, aiStatus, aiState } from './api.js';
import { html, raw, $, $$, toast, icon, esc } from './ui.js';
import { S, load, loadCached, clearCache, resetState, savePrefs } from './store.js';
import * as Home from './views/home.js';
import * as Books from './views/books.js';
import * as Owned from './views/owned.js';
import * as Scan from './views/scan.js';
import * as Study from './views/study.js';
import * as Teach from './views/teach.js';
import * as Library from './views/library.js';
import * as Learn from './views/learn.js';
import * as Progress from './views/progress.js';

const NAV = [
  { href: '#/', label: 'Home', icon: 'home', match: /^#?\/?$/ },
  { href: '#/books', label: 'My Books', short: 'Books', icon: 'books', match: /^#\/(books|book|scan)/ },
  { href: '#/owned', label: 'Personal Library', icon: 'shelf', match: /^#\/owned/, desktopOnly: true },
  { href: '#/learn', label: 'Learn Anything', short: 'Learn', icon: 'compass', match: /^#\/learn/ },
  { href: '#/library', label: 'Knowledge Library', short: 'Library', icon: 'library', match: /^#\/(library|concept|questions|journal)/ },
  { href: '#/study', label: 'Study & Review', short: 'Study', icon: 'study', match: /^#\/(study|quiz|teach|tutor|apply)/ },
  { href: '#/progress', label: 'Progress', icon: 'progress', match: /^#\/progress/ },
];

// route pattern → view.render(main, params, query)
const ROUTES = [
  [/^\/?$/, Home.render],
  [/^\/books$/, Books.list],
  [/^\/books\/add$/, Books.add],
  [/^\/book\/([\w-]+)$/, Books.book],
  [/^\/book\/([\w-]+)\/chapter\/([\w-]+)$/, Books.chapter],
  [/^\/concept\/([\w-]+)$/, Books.concept],
  [/^\/owned$/, Owned.render],
  [/^\/owned\/add$/, Owned.add],
  [/^\/scan$/, Scan.render],
  [/^\/study$/, Study.hub],
  [/^\/study\/session$/, Study.session],
  [/^\/quiz$/, Study.quiz],
  [/^\/quiz\/results\/([\w-]+)$/, Study.results],
  [/^\/teach$/, Teach.render],
  [/^\/tutor$/, Teach.tutor],
  [/^\/apply$/, Teach.apply],
  [/^\/library$/, Library.render],
  [/^\/library\/map$/, Library.map],
  [/^\/questions$/, Library.questions],
  [/^\/journal$/, Library.journal],
  [/^\/learn$/, Learn.render],
  [/^\/learn\/([\w-]+)$/, Learn.pathway],
  [/^\/learn\/([\w-]+)\/module\/([\w-]+)$/, Learn.module],
  [/^\/progress$/, Progress.render],
  [/^\/method$/, Progress.method],
  [/^\/settings$/, Progress.settings],
];

export function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

let cleanup = null;
export function onLeave(fn) { cleanup = fn; }

async function route() {
  if (cleanup) { try { cleanup(); } catch { /* ignore */ } cleanup = null; }
  const [path, qs] = (location.hash.replace(/^#/, '') || '/').split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  $$('.bc-nav a, .bc-tabs a').forEach(a => a.classList.toggle('on', NAV.find(n => n.href === a.getAttribute('href'))?.match.test('#' + path) || false));
  const main = $('#main');
  if (!main) return;
  for (const [re, view] of ROUTES) {
    const m = path.match(re);
    if (m) {
      window.scrollTo(0, 0);
      try { await view(main, m.slice(1), query); }
      catch (e) { console.error(e); main.innerHTML = String(html`<div class="bc-card"><h2>Something went wrong</h2><p>${e.message}</p><a class="bc-btn" href="#/">Back to Home</a></div>`); }
      return;
    }
  }
  main.innerHTML = String(html`<div class="bc-empty"><h2>Not found</h2><a class="bc-btn" href="#/">Home</a></div>`);
}

function shell() {
  const dark = document.documentElement.dataset.theme === 'dark';
  return html`
  <div class="bc-shell">
    <aside class="bc-side" aria-label="Book Club">
      <a class="bc-brand" href="#/"><b>BOOK CLUB</b><small>Read deeply. Think clearly.<br>Remember everything.</small><i class="bc-rule-b"></i></a>
      <nav class="bc-nav">${NAV.map(n => html`<a href="${n.href}">${icon(n.icon)} ${n.label}</a>`)}</nav>
      <div class="bc-side-foot">
        <a href="#/method">${icon('bulb', 18)} Research &amp; Methodology</a>
        <a href="#/settings">${icon('gear', 18)} Settings</a>
        <button data-theme-toggle>${icon('moon', 18)} ${dark ? 'Light mode' : 'Dark mode'}</button>
        <a href="../">← SethMitzel.com</a>
      </div>
    </aside>
    <header class="bc-topbar">
      <a class="bc-brand" href="#/"><b>BOOK CLUB</b></a>
      <div class="bc-topbar-actions">
        <a class="bc-iconbtn" href="#/scan" aria-label="Scan pages">${icon('camera')}</a>
        <a class="bc-iconbtn" href="#/settings" aria-label="Settings">${icon('gear')}</a>
      </div>
    </header>
    <main class="bc-main" id="main"></main>
    <nav class="bc-tabs" aria-label="Book Club">${NAV.filter(n => !n.desktopOnly).map(n => html`<a href="${n.href}">${icon(n.icon, 22)}<span>${n.short || n.label}</span></a>`)}</nav>
  </div>`;
}

export function toggleTheme() {
  const d = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = d === 'dark' ? 'dark' : '';
  try { localStorage.setItem('bc-theme', d); } catch { /* off */ }
  $$('[data-theme-toggle]').forEach(b => { b.innerHTML = `${icon('moon', 18)} ${d === 'dark' ? 'Light mode' : 'Dark mode'}`; });
}

function gate(msg = '') {
  const app = $('#app');
  app.innerHTML = String(html`
  <div class="bc-gate">
    <div class="bc-gate-art"><div class="bc-eyebrow">A private library</div><h1>BOOK CLUB</h1><p>Read deeply. Think clearly. Remember everything.</p></div>
    <div class="bc-gate-form">
      <form id="gate" autocomplete="on">
        <h2>Welcome back to your library.</h2>
        <p class="bc-muted">Sign in with the same username and password you use for the other tools on this site.</p>
        <label class="bc-field"><span>Username</span><input name="u" autocomplete="username" required minlength="3" maxlength="30" autocapitalize="none" spellcheck="false"></label>
        <label class="bc-field"><span>Password</span><input name="p" type="password" autocomplete="current-password" required minlength="6"></label>
        <p class="bc-note bad" id="gate-msg" ${msg ? '' : raw('hidden')}>${msg}</p>
        <button class="bc-btn big block" type="submit">Sign in</button>
        <p class="bc-small bc-muted" style="margin-top:14px">New here? <a href="#" id="gate-new">Create an account</a> (username and password, no email). Your notes and learning records are private to your account.</p>
      </form>
    </div>
  </div>`);
  let mode = 'in';
  $('#gate-new').onclick = e => { e.preventDefault(); mode = mode === 'in' ? 'up' : 'in'; $('#gate button[type=submit]').textContent = mode === 'up' ? 'Create account' : 'Sign in'; e.target.textContent = mode === 'up' ? 'I already have one' : 'Create an account'; };
  $('#gate').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), btn = $('#gate button[type=submit]');
    btn.disabled = true;
    try {
      const r = await (mode === 'up' ? db.signup : db.login)(String(f.get('u')).trim(), String(f.get('p')));
      if (auth.user && auth.user !== r.username) clearCache();
      resetState();
      auth.set(r.token, r.username);
      await start();
    } catch (err) {
      const m = $('#gate-msg'); m.hidden = false; m.textContent = err.message; btn.disabled = false;
    }
  };
}

async function start() {
  if (!auth.token) return gate();
  const app = $('#app');
  const cached = loadCached(auth.user);
  app.innerHTML = String(shell());
  app.onclick = e => { if (e.target.closest('[data-theme-toggle]')) toggleTheme(); };
  if (!cached) $('#main').innerHTML = '<div class="bc-loading"><span class="bc-spin"></span> Opening your library…</div>';
  else route();
  try { await load(); }
  catch (e) {
    if (!auth.token) return gate('You were signed out. Sign in again.');
    if (!cached) { $('#main').innerHTML = String(html`<div class="bc-card"><h2>Can't reach your library</h2><p>${e.message}</p><button class="bc-btn" id="reload">Try again</button></div>`); $('#reload').onclick = () => location.reload(); return; }
    toast('Offline — showing your last saved copy. Changes can\u2019t be saved until you reconnect.', 'error');
    document.body.classList.add('bc-offline');
  }
  // remember the learner's time zone so "today" and due dates follow their clock
  try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (tz && !S.cached && S.prefs.tz !== tz) savePrefs({ tz }).catch(() => {}); } catch { /* old browser */ }
  window.removeEventListener('hashchange', route);
  window.addEventListener('hashchange', route);
  route();
  aiStatus();
}

whenSignedOut(() => { clearCache(); resetState(); gate('You were signed out. Sign in again.'); });
export async function signOut() { try { await db.logout(); } catch { /* signed out locally anyway */ } auth.clear(); clearCache(); resetState(); location.hash = ''; gate(); }

// broken / placeholder cover images fall back to the drawn cloth cover
document.addEventListener('error', e => { if (e.target?.classList?.contains('bc-cover-img')) e.target.remove(); }, true);
document.addEventListener('load', e => { if (e.target?.classList?.contains('bc-cover-img') && e.target.naturalWidth < 20) e.target.remove(); }, true);
export { aiState };
start();
