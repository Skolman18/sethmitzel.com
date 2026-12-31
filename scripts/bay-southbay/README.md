# The lake neighborhood, the basin behind South Meadows, and the country down to 48th

Everything from the river road to Washington and from Burleigh to 48th that `bay-northwest/` does not cover. One game metre is one real metre.

| What | From | Terms |
|---|---|---|
| Ground, 2 m points kept every 4 m; shore of the lake | USGS 3DEP elevation service (made from the newest laser survey) | public domain |
| 160-odd building outlines | OpenStreetMap contributors | ODbL |
| Newer buildings, roof colors, docks, evergreens, where the woods are | ND GIS Hub, 2023 Bismarck-Mandan aerial | looked at only, not bundled |

Google's scenery was not traced or measured.

- Measured: the ground (read off to about 3 cm; the basin's floor is 3.4 m under the street beside it, as it is in life), the lake's shore, building outlines from OpenStreetMap.
- Read off the aerial by eye, good to a metre or two: about 100 newer buildings, 85 docks, tree rows.
- Estimated: every height, roof shape, wall, window and siding color, all driveways (straight from the garage to the street), single trees in the woods and yards, dock lengths, parked cars, the lake's depth.
- Changed on purpose: South Meadows and Washington stand 0.75 m higher in the game than they do, so the basin does too, and keeps its depth. Streets and yards there are level. The land comes back to its true height within 25 m.
- South Meadows' own homes and streets are the ones that were already there.

`make.py` writes `survey.json` from the height points (`dem.npz`), the outlines (`all.txt`) and what was read off the aerial, which is in the script.
