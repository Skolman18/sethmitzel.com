# Starting fast

The whole map is made in the browser. Until v156 that was done in one go: on an M3 Max the page was frozen for 10.7 s, and the big files were only asked for afterwards. Then came four more stops of up to 1 s while you were already walking.

- `quick.js`: shorter ways to make boxes, take shapes apart and move them, the same to the last decimal that matters. `pause()` ends a turn after 40 ms so the page can draw and answer. `mark()` names each stage (`performance.getEntriesByType('mark')`). With `?debug`, `TURNS` lists every resting place.
- `near.mjs`: "what is close to here" and "is this inside" without asking everything on the map.
- `files.js`: what is downloaded while the map is being built. Addresses must match the ones the parts use; the test checks it.
- `viewer.js` waits for surfaces, cars and people (5 s at most), then makes the shading programs, pictures, shapes and shadows ready for the spot you start from. Only then is the first picture shown.

When you add something big to the build, put an `await pause()` before it. Nothing else may build meanwhile, because the order of the dice (`rnd`) decides where things stand.

Checked on Jan 1, 2027: v156 and v157 stood at the same nine places and every kind of surface had exactly the same number of triangles, apart from traffic and boats, which move. Wild grass matched blade for blade.
