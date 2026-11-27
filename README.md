# sethmitzel.com

Seth Mitzel's central hub — everything Seth Mitzel, all in one place.
Static site, hosted free on GitHub Pages from `main`.

## Pages
- `index.html` — home. Top nav (Home / Sales Tax / Mortgage / Blog / YouTube) and three hover cards: Sales Tax Calculator, Mortgage Calculator, and a "coming soon" third box.
- `mortgage.html` — mortgage calculator (runs in the browser, nothing saved).
- `blog.html` — blog. To add a post, copy a `<article class="post">` block in `blog.html`, newest first.
- `styles.css` — the black / silver / space theme (Orbitron + Rajdhani fonts, starfield background).

## Links
- Sales Tax Calculator: https://sales-tax-ledger.lovable.app
- YouTube: the nav links to a YouTube search for "Mitzel Sound & Music" — swap in the direct channel URL in `index.html`, `mortgage.html`, and `blog.html` when you have it.
- `projects.js` is no longer used — the home-page cards are now written directly in `index.html`, so they're easy to edit by hand.

## Editing
Change the cards, nav, or text by editing the HTML files directly and pushing to `main`. Bump the `?v=` number on the `styles.css` link when you change the theme, so visitors' browsers pick up the new version instead of a cached one.

## Custom domain (not bought yet)
Cheapest: Spaceship, $9.48 first year, then $10.68/year. Point it at GitHub Pages and turn on Enforce HTTPS.
