# sethmitzel.com

Seth Mitzel's central hub — one page linking to everything I have built.

## How it works

- Static site: `index.html` + `styles.css` + `projects.js`. No backend, no database, no build step.
- To add or change a project, edit one line in `projects.js`. Use `"#"` as the URL until you have the live link.
- Hosted free on GitHub Pages from the `main` branch.

## Local preview

Open `index.html` in a browser, or run:

```bash
python3 -m http.server 8000
```

then visit http://localhost:8000

## Deploy

GitHub Pages is enabled on this repo (Settings → Pages → Deploy from a branch → `main` / `/ (root)`).

Custom domain (when ready): add `sethmitzel.com` in Settings → Pages → Custom domain, then point the domain's DNS at GitHub Pages and turn on Enforce HTTPS.
