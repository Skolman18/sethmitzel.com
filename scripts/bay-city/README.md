# Open-world Bismarck

The gray mile at Southport and the Missouri River up to it, loaded in 256 m squares. It only exists when the address says `?city=1`.
Without that, the page doesn't ask for any of it.

- `city.js` is the part that runs in the game: squares, river, streets, boxes, and the bay's trip away and back. It's built to `billionaire-list/bay2/city/city.js` by `check-build.mjs`. Raise `?v=` in `bay2/main.js` when it changes.
- `ground.mjs` answers what walking, driving and boats ask of a square. `squares.mjs` picks which squares to hold. `park.mjs` sets the bay's shapes aside and puts the same bytes back.
- `map/` makes the squares. In a folder with the downloads, run `get.py`, `warp.py`, `water.py` (splits the lidar out), `mask.py`, `bld.py`, `snap.py`, `make.py`. Lidar tiles: USGS ND_Phase11_2_C24, 14tls600800, 600820, 600840, 620820, 620840.

## Where things come from

- Ground: USGS lidar, public domain. 97% of survey points within 10 cm in the mile, away from streets and banks.
- Streets: North Dakota GIS Hub, moved sideways (1.5 m typical, 6 m most) onto the pavement in the 2023 aerial.
- Buildings: the survey's own building points, plus 92 roofs in Mandan it never labelled. 284 buildings, 528 boxes, 86% overlap with the roofs.
- River: shoreline from the 2023 aerial. It stands 0.08 m at the bay and about 0.5 m at Southport. Depth is a guess from the distance to shore.
- The last stretch from the footbridge to the real river was opened by hand, because the bay's mouth is a design.

## Known

- No docks, trees, yards or Mandan-side houses along the river. A few Mandan roofs are missing.
- Long memory clean-ups stop the picture on the way back to the bay. The live game does this too. See the task's log.
- The painted ribbon along the bay's river bank is left out west of x -8 when the city is on.
- Pictures stay on the graphics chip while the bay is away. Only its shapes leave memory.
