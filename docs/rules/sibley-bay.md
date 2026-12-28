# Sibley Bay

Covers: `billionaire-list/bay2/**`, `scripts/billionaire-places/**`

The 3D world at sethmitzel.com/billionaire-list/bay2/: walk, drive, boat, fish and shop around Seth's imagined bay south of Bismarck, joined to the real streets and Paradise Valley. `agent.mjs brief` lists this file when a task touches it.

**Read next, only the part you need:** `scripts/billionaire-places/REMASTER.md` has where the work stands, what's still wrong and how each piece is made. `scripts/billionaire-places/README.md` explains the source files.

## Source and built files

- **Never edit `bay2.js` or `work.js`.** They're built from `scripts/billionaire-places/`. A direct edit is erased by the next build. Change the source, then run `node scripts/billionaire-places/check-build.mjs --write`.
- After a build, raise the `?v=` number for `bay2.js` in both copies of `index.html` (they must stay identical), and for `work.js` in `lod.js`. Without it, visitors keep the old version. `verify` checks all of this.
- `storefronts.js`, `interiors.js` and `old10.js` in `billionaire-list/bay2/` aren't built. They're edited directly, and each has its own `?v=` number in `index.html`. List them in your task before touching them. `REMASTER.md` calls them another tool's files; now they belong to whoever has claimed them.
- Two tools can work on Sibley Bay at once if their tasks list different source files. When the first one merges, the second runs `sync`, which rebuilds `bay2.js` from both changes.

## What Seth wants to stay true

- Everything is true to life in size next to the real houses, roads and water around it, and every road connects.
- Sibley Bay is mostly nice homes. No campground. Cottonwoods go in yards, not in a forest.
- The layout, sizes, places, controls and game play stay as they are unless the task says otherwise.
- Nothing a player does is saved between visits.
- It has to run well on a normal computer and a phone. Test with Reduce Motion on, too: Seth's Mac uses it.
- Free only. No paid models, pictures, keys or trials. List every outside asset in `billionaire-list/bay2/real/LICENSES.md`.
- The page is public: no landowners' names, parcel numbers or street addresses.

## Before handing off

Open the page from a local server and walk, drive, board a boat, buy something and fish, on a wide screen and at phone width. `REMASTER.md` lists the layout check. Say in the handoff what you tried and what you couldn't: a local copy has no Google ground, so real speed can only be judged on the live page.
