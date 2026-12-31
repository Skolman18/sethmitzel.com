# The block northeast of 48th and South Washington

One game metre is one real metre. `boundary.geojson` holds the marked area and the area that was built.
The build goes past the mark, to Washington, 48th, Paradise Valley and the farm's east lane, so it meets finished ground on every
side and no stretched photo scenery is left between them.

## Sources
| What | From | Terms |
|---|---|---|
| Ground, building outlines and roof slopes, trees, lanes | USGS 3DEP lidar, ND Phase 11 C24, tile 14tls620780, about 2.8 points a square metre | public domain |
| Roof colors, which trees are evergreen, a second look at the lanes | ND GIS Hub, 2020 Bismarck-Mandan aerial | looked at only, not bundled |
| Checks only | USGS point elevations, Microsoft building footprints, ND GIS Hub and Census road lines | |

Google's scenery was not traced or measured. The marked picture stays out of the repository.

## Measured, estimated, missing
- Measured: ground every 3 m, 42 buildings (footprint, eave height, roof slope), 4,000 trees (place and height), driveways, lanes.
- Estimated: walls, windows, doors, siding colors, tree kinds, 8 parked cars. Two homes are newer than the aerial, so their roof color is a guess.
- Changed on purpose: the ground rises over about 13 m to Washington, which the game built higher than it is today, and over 14 to 28 m
  to Paradise Valley. The east lane runs up to 4 m west of its real place beside Paradise Valley. The fence along it is an addition.
- Missing: a small pond near x 1930, z -1297 (it is grass), fences between yards, mailboxes, anything indoors.

## Accuracy
| Check | Typical | Worst |
|---|---|---|
| Ground against 1.35 million lidar ground points (same source) | 5 cm | 0.99 m at a steep bank |
| Ground against 60 USGS point elevations | 3 cm | 0.30 m |
| Street middles against the state's road lines | 0.4 to 0.6 m | 4.4 m, where 48th bends to meet the crossing |
| Building middles against 19 Microsoft footprints, themselves only good to a metre or two | 2.6 m | 10 m on a small shed, 20 m where Microsoft joins two buildings |

## Rebuild
`extract.py` reads `pts.npy` (the lidar in game coordinates) and `finish.py` adds colors, evergreens and driveways and writes `survey.json`.
