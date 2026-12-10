// Applies the saved theme before the page paints (kept out of the HTML so the page can run under a strict Content-Security-Policy).
try { var t = localStorage.getItem('bc-theme'); if (t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches && localStorage.getItem('bc-theme-auto') === '1')) document.documentElement.dataset.theme = 'dark'; } catch (e) { /* storage off */ }
