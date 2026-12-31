# The ground around 48th and South Washington: the block northeast of it, the farm, and the neighborhood south of 48th

One game metre is one real metre. `boundary.geojson` holds the marked area and the area that was built.
The build goes past the mark, to Washington, 48th, Paradise Valley and east over the farm and its neighbor's field to where the
survey tile ends (x 2284). South of 48th it runs from Washington to Willow Oaks Road and down past the dry channel.

## Sources
| What | From | Terms |
|---|---|---|
| Ground, building outlines and roof slopes, trees, lanes | USGS 3DEP lidar, ND Phase 11 C24, tile 14tls620780, about 2.8 points a square metre | public domain |
| Roof colors, which trees are evergreen, a second look at the lanes | ND GIS Hub, 2020 Bismarck-Mandan aerial | looked at only, not bundled |
| Ground south of 48th and east of x 2284, a point every 10 m | USGS 3DEP elevation service (`dem.txt`) | public domain |
| Checks only | USGS point elevations, Microsoft building footprints, ND GIS Hub and Census road lines | |

Google's scenery was not traced or measured. The marked picture stays out of the repository.

## Measured, estimated, missing
- Measured: ground every 3 m, 124 buildings (footprint, eave height, roof slope), 7,600 trees (place and height), driveways, lanes, the pond's basin.
- Estimated: walls, windows, doors, siding colors, tree kinds, 8 parked cars, the pond's water level (set to match its size in the aerial), the stubble color of the field. Two homes are newer than the aerial, so their roof color is a guess.
- Changed on purpose: the ground rises over about 13 m to Washington, which the game built higher than it is today, and over 14 to 28 m
  to Paradise Valley. The east lane runs up to 4 m west of its real place beside Paradise Valley. The fences at the far side of
  the field and past the dry channel are additions. South of 48th the ground rises over about 22 m to Washington.
- East of x 2296 homes and trees are the older ones, only the ground is measured. A small shed near x 2177, z -771 gave the laser no return and is missing.
- Missing: fences between yards, mailboxes, anything indoors.

## Accuracy
| Check | Typical | Worst |
|---|---|---|
| Ground against 1.64 million lidar ground points (same source) | 5 cm | 0.99 m at a steep bank |
| Ground against 89 USGS point elevations | 3 cm | 0.30 m |
| Street middles against the state's road lines | 0.4 to 0.6 m | 4.4 m, where 48th bends to meet the crossing |
| Building middles against Microsoft footprints: 19 north of 48th, 38 south. South of 48th those footprints sit about 4 m east of the laser survey, which agrees with the streets | 2.6 m north, 4.4 m south | 10 m on a small shed, 20 m where Microsoft joins two buildings |

## Rebuild
`extract.py` reads `pts.npy` (the lidar in game coordinates) and `finish.py` adds colors and evergreens (`look.json`, read off the aerial), and driveways, and writes `survey.json`.
