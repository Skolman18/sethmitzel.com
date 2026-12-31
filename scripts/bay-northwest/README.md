# The country northwest of 48th and South Washington

Real ground, streets, ditches, homes, driveways, pond and trees from x 297 to Washington, z -1738 to 48th, and the ditches along both sides of 48th from x -133 to Washington. One game metre is one real metre. `bay-glenwood/build.js` draws this and the block east of Washington.

| What | From | Terms |
|---|---|---|
| Ground every 3 m, buildings (footprint, eave, roof slope), trees (place, height), pavement | USGS 3DEP lidar, ND Phase 11 C24 | public domain |
| Roof colors, which trees are evergreen, the pond's shore | ND GIS Hub, 2020 Bismarck-Mandan aerial | looked at only, not bundled |

Google's scenery was not traced or measured.

- Measured: 125 buildings, 4,199 trees (498 evergreen), 98 driveways (3.3 km), 11 streets. Ground against 1.56 million laser returns: middle 0.1 cm, 95% within 9 cm, worst 2.3 m at a steep edge.
- Estimated: walls, windows, siding colors, tree kinds, driveway widths, 18 roof colors (homes newer than the aerial).
- Changed on purpose: the ground rises over 30 m to Washington and over 8 m to the bay's lawns, both higher in the game than the land is. 48th is 20 cm higher than measured. The pipes under the bay's streets are additions.
- West of x 297 there is no laser survey: the ditches along 48th repeat what they are at x 300 to 360. North of 48th there it is still Google's photo.

`extract.py` reads the lidar in game coordinates, `finish.py` adds colors, evergreens and driveways (it follows the darkest way over the laser's picture of the ground from each home to its street). Hand edits after that: driveways cut off at the survey's west edge were dropped, three lanes were added by hand. `lines.json` holds the streets as they are in `meadows.js`.

Look: `bay-wild/lawn.js` breaks up the grass picture so it does not show as squares. Google's photo mesh is held 1.1 m under the lowest ground close by along 48th, so it cannot bridge a ditch.
