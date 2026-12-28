# Testing

```sh
node scripts/agent/agent.mjs verify
```

This looks at what the task changed and runs only the checks that apply. They're listed in `agent.config.json`.

| Changed | What runs |
| --- | --- |
| Anything | JavaScript and JSON can be read, no leftover merge marks, pages don't point at missing files |
| Sibley Bay | The live files match their source, and version numbers went up |
| Casino, Elf Defense, Book Club, NFL Multiverse, Mortgage | That tool's own tests |
| Congress scripts | `scripts/tests/test_congress.py` |

On December 28, 2026 all of these passed on `main`.

## By eye

Most pages have no automated test, so look at them. From the repo's folder, run `python3 -m http.server 8000`, open the page and check:

- no errors in the browser's console
- it looks right on a wide screen and at phone width
- the thing you changed works, and so does the main thing the page is for

Say in the handoff what you looked at. Raise the `?v=` number on any CSS or JavaScript link you changed.

After Seth has a change merged, check the live page too. GitHub Pages can take a few minutes.
