# Sibley Bay remaster: where it stands

The goal: the same place, looking real. Nothing moves, nothing is added or taken away, everything stays free.
Read this first when picking the work up again.

## Rules that hold for every step

- Layouts, sizes, positions, businesses, controls and game play stay as they are. Run the layout check below before every push.
- No paid assets, keys or trials. Every outside asset goes in `billionaire-list/bay2/real/LICENSES.md`.
- `packaging.js`, `bait.js` and `products.bin` are the other tool's too. `storefronts.js`, `interiors.js`, `old10.js` and the store pictures in `billionaire-list/bay2/` belong to another tool. Work around them, do not edit them.
- Branch `backup-bay2-before-remaster` on GitHub is the page as it was before all this.

## Steps

| Step | State |
|---|---|
| 1 Record and back up | Done. Backup branch, 19 fixed cameras, layout check |
| 2 Rendering | Done for rooms: light is traced through each room and stored; glossy things reflect the room |
| 3 Gas station interior | Done, first full pass. Tile with grout, wood grain, lamps, cooler, checkout, coffee, fountain, hot case |
| 4 Products | Done. The other tool's photo based packages (`packaging.js`, `bait.js`), lit by the room, on shelves with rails and price tags |
| 5 People | Done. Six kinds, same places, same clothes and hair as before |
| 6 Movement | Done for standing, talking, drinking, working the till, running to a car. Not done: people who walk around, sitting |
| 7 Vehicles | Not started in this pass. Bodies are from the earlier work |
| 8 Other interiors | Light, floors, wood, softened edges and people are done in all nine rooms. Tables, chairs, food and kitchen pieces still need real shapes |
| 9 Exteriors | Not started. Fuel pumps and canopy first |
| 10 Roads and landscaping | Not started |
| 11 Water and docks | Not started. Every boat can now be driven |
| 12 Outdoor light and shadow | Not started |
| 13 Speed | People have three levels of detail. Measure again after each step |
| 14 Look, compare, fix | Pass 1 done on steps 2 to 6 |
| 15 Layout check | Passing |

## Biggest things still wrong, worst first

1. Restaurant chairs, tables and booths are plain boxes
2. Old 10 and the restaurants: bottles, glasses and food are simple shapes
3. Fuel pumps and canopy are simple shapes
4. Outdoor patio chairs and umbrellas are thin and flat
5. Lawns look smooth from a few steps away
6. Beach sand has no texture up close
7. Shoreline has no wet edge
8. Nobody outside walks anywhere
9. Car interiors are dark shells
10. Home fronts: windows are flat panes, no rooms behind them
11. Hair is one solid shape from the side
12. The backs of people's shirts have few folds
13. Spirit Shop cooler doors are a picture, not shelves
14. Ceiling over the checkout has faint light streaks
15. Tree leaves are large and few up close
16. Rock wall repeats the same few stones
17. Umbrella and sign cloth never moves
18. Boat glass does not reflect
19. Asphalt cracks repeat
20. Room corners show a little uneven light

## How the pieces are made

- People: `bay2/look/people.py` builds bodies, `people_cast.py` says who they are, `clips.py` cuts the motion, `people.js` draws them. Needs numpy, opencv-python, bpy, the mpfb2 repository and the npm package makehuman-data.
- Room light: `bay2/look/rooms.c` and `rooms.py`. Run again whenever something big in a room changes. About ten minutes on two cores; set `ROOMS=gas` to redo one room.
- `bay2/look/roomlight.js` applies the light. `bay2/look/goods.js` has softened boxes and price tags.
- Random placement in the rooms starts at `seed.s=1701277513` in `inside.js`. Leave it, or people and dishes jump to new spots.
- `stash.js` is the player's stash. Nothing is saved between games.

## Checks

- Layout: compare collision every 5 m over the whole map and every 20 cm in the rooms, ground heights, rooms, people, parked cars and buttons against the backup branch.
- Boats: board 150 of the 886 and see that each gets away.
- Reduce Motion: test with it on too. Seth’s Mac has it on, and nothing in the game may depend on it.
- Play: buy something, fish, drive, crash, get in and out, on a wide screen and a phone.
