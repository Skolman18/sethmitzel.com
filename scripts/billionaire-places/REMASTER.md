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
| 6 Movement | Done for standing, talking, drinking, working the till, running to a car. Ten people stroll the harbor and the Washington Street path. Not done: people sitting |
| 7 Vehicles | Not started in this pass. Bodies are from the earlier work |
| 8 Other interiors | Light, floors, wood, softened edges and people are done in all nine rooms. Chairs, table bases, booths and bottles have real shapes. Kitchen pieces and some food are still simple |
| 9 Exteriors | Fuel pumps have screens, grades, hoses and nozzles; canopy has lights; patio sets are real furniture; home windows have rooms behind them. Building fronts otherwise as before |
| 10 Roads and landscaping | Sand has ripples and grains, concrete is cut in squares. Lawns and asphalt as before |
| 11 Water and docks | Sand is dark and wet at the water line. Every boat can be driven. Water itself as before |
| 12 Outdoor light and shadow | v100 scales contact offsets with shadow resolution and balances sky and ground fill outdoors. |
| 13 Speed | People have three levels of detail. Measure again after each step |
| 14 Look, compare, fix | Pass 1 done on steps 2 to 6 |
| 15 Layout check | Passing |

## Biggest things still wrong, worst first

1. Hair is one solid shape from the side
2. Kitchen equipment and some food are simple shapes
3. The backs of people's shirts have few folds
4. Spirit Shop cooler doors are a picture, not shelves
5. Tree leaves are large and few up close
6. Rock wall repeats the same few stones
7. Asphalt cracks repeat
8. Umbrella and sign cloth never moves
9. Boat glass does not reflect
10. Ceiling over the checkout has faint light streaks
11. Room corners show a little uneven light
12. Nobody sits down

## How the pieces are made

- People: `bay2/look/people.py` builds bodies, `people_cast.py` says who they are, `clips.py` cuts the motion, `people.js` draws them. Needs numpy, opencv-python, bpy, the mpfb2 repository and the npm package makehuman-data.
- Room light: `bay2/look/rooms.c` and `rooms.py`. Run again whenever something big in a room changes. About ten minutes on two cores; set `ROOMS=gas` to redo one room.
- `bay2/look/roomlight.js` applies the light. `bay2/look/goods.js` has softened boxes and price tags.
- Random placement in the rooms starts at `seed.s=1701277513` in `inside.js`. Leave it, or people and dishes jump to new spots.
- The character you control: `bay2/look/actor.js` is the body (walk, run, sit, two hands that can reach), `hero.js` is the camera behind him and the short scenes (`hands.js` is how the store asks for one), `deli.js` is ordering at Jersey Mike's. V switches between behind him and his eyes. `W.canopy`, `W.pump` and `W.tables` in `main.js` and `scene.js` tell the cameras and his feet what to keep clear of.
- Speed: what costs time is the number of separate drawing orders, not triangles. `bay2/pool.js` sends everything that shares a shape and a surface out together, picked fresh from what is in view (13,400 orders from the air became about 800). The squares from `split.js` stay in the scene unseen, on layer 5, because boats and crashes look things up in them. `sheet` in `split.js` puts one building's signs on one picture. New repeated things should be InstancedMesh; new signs plain canvas textures. Anything that moves needs `userData.move`.
- The bay itself never moves. When the real ground is still coarse, the ground is lowered under it (`land.position.y` in `viewer.js`). Moving the bay by even a hair recalculates 33,000 parts, all shadows and the grass picture, every frame. Local tests have no Google ground, so time changes on the live page.
- Keys all live in `walk.js` (`more`), are listed in the Keys window in `index.html`, and show on buttons through `data-key`. The backpack set down is `spot` in `hero.js`; food left in it is `stash.left`.
- Lighter copies: `bay2/lod.js` asks `bay2/worker.js` (a second file, `work.js`, built next to `bay2.js`) for copies of every repeated shape with 12% and 3% of its triangles. `pool.js` gives each single thing the lightest copy that strays less than a dot on the screen, and shadows always use a light one. Meshoptimizer, MIT.
- No freezes: everything is made ready from the air (`ready` in `viewer.js`), store shelves are filled a few products at a time, room light is unpacked in the worker and sent to the chip in slices, and map pieces are leveled with the height rules directly (`quick` in `viewer.js`).
- Build both files: `bay2/main.js` to `bay2.js`, `bay2/worker.js` to `work.js`. Bump the `v` in `lod.js` too.
- Lake homes have a joined light copy (`farhome`) past 170 m. Grass is two layers of blades in `look.js`, colored from a picture of the ground taken from above.
- Car windows: nothing is behind the glass. `CABIN` in `models.js` follows the line of sight into a cabin fitted to each kind of car. `cockpit.js` is the driver's seat view (View button or V while driving).
- Rocks: `tidy` in `scene.js` moves every rock off paving and below every ramp, dock and bridge when the page is built.
- `bay2/look/pumps.js` is the detail on the fuel pumps, `bay2/look/strollers.js` the people out walking.
- `stash.js` is the player's stash, and holds the game cash. Nothing is saved between games.

## Checks

- Layout: compare collision every 5 m over the whole map and every 20 cm in the rooms, ground heights, rooms, people, parked cars and buttons against the backup branch.
- Boats: board 150 of the 886 and see that each gets away.
- Reduce Motion: test with it on too. Seth’s Mac has it on, and nothing in the game may depend on it.
- Play: buy something, fish, drive, crash, get in and out, on a wide screen and a phone.


## v79: the person you play
He is now his own character (`bay2/look/hero/README.md`), 53,000 triangles, loaded beside people.bin; if hero.bin is missing the old body p0 stands in. The backpack straps in `actor.js` are cut for the hoodie. Counting the cars moved into the warm-up, so the first step no longer waits for it.

## v80: shelves never wait
Work cut into slices waits a whole frame per slice, so on a slow device the shelf filling of v77 took minutes and nothing showed until the end. Now each product shows as soon as it is placed, slices are long when someone is in the room (`near` in `market.js`, `hurry` in `roomlight.js`), downloads and pictures are tried again, and one missing picture only takes that product off the shelf. Test new loading work at real speed on a slow page, not only with the clock stepped by hand.

## v81: weaker computers
`lite.js` spots graphics built into the processor (`LITE.on`; try it anywhere with `?lite=1`). Those get half-size sign sheets, a smaller shadow picture redrawn less often, 1.5 instead of 2.7 million dots, coarser Google ground, simpler far shapes, and nothing is made ready for places not visited yet: the whole bay's pictures are 300 megapixels, 1.6 GB of graphics memory, which such a laptop does not have. For everyone: the first picture waits for its shading programs to be made in the background (`shaders` in `viewer.js`) instead of freezing the page, shadows of moving things are redrawn every third frame, the sharpness control needs two slow spells in a row and also works below 8 frames a second, and a lost graphics chip reloads the page once.

## v82: mini games, free roam shootout
`shoot.js` holds the whole mode; Mini games on the opening panel starts it. It hooks in as `GAME` in `walk.js`, `gun` in `hero.js` (hands on the gun), `S.limp` in `actor.js` (knees give way), `gone` in `people.js` (take someone off the map and put them back a minute later), `shot` in `crash.js` (one bullet on a car) and `ZOOM` in `lite.js` (things seen through the scope are drawn as if you stood nearer). Rules to keep: no gore, nobody small is a target, the guns are made up, and they only work around the imagined bay (`inBay`), because the streets to the north follow real people's homes. One shot lists what can be hit nearby and keeps the list for 2.5 seconds.

## v83: windows, scope, blood, people never black
- Broken glass in `shoot.js`: about half the first shots only leave a hole with cracks (`thru`), and every hole makes the pane weaker. Eight break shapes sit on one sheet (`EIGHT`), picked by where the pane is. A storefront's glass is one long strip; `cut` splits it into the panes between its frames at the first hit. Rooms you can enter get a real hole. Other windows show a furnished room worked out in the shader (`roomM`), there is nothing modelled. Bullets carry on through clear glass (`trace`).
- Storefronts have two panes, one for near and one for far. The one not shown has `material.visible=false`; shots must skip it.
- Blood is a short spray and a stain on the ground. No wounds.
- `pics.js`: pictures that must not be missing are asked for again. People wear a plain stand-in until theirs arrive. On a filtered work network they had failed once and stayed black.

## v84: the gun wave (Dec 28, 2026)

Plan, rules and sources: `gun/GAME.md`, `gun/ARCHITECTURE.md`, `gun/NOTES.md`.
- Both guns remodelled in Blender with a moving slide, bolt and trigger, worn edges and real reflections (`real/guns.bin`, 785 KB, loaded only when the game starts).
- The player's own hands close around each grip, in both views. Through his eyes the same body is hung from the camera with the head left out (`bare` in `actor.js`).
- Springs for recoil, view climb that comes back, flash, smoke, tracers, brass that bounces, and a different hit for metal, ground, wall, wood, water and people. Handgun: right-click or Z aims down the sights.
- New sound: layered shots with an echo off the bay, bolt, brass, and hits that arrive late from far away.
- People near a shot run (16, or 6 on lighter computers and phones) and can be hit while running.
- A shot went from 50 to 75 ms down to about 6 (`gun/ray.js`).

## v85: one block at film quality (Dec 28, 2026)

A trial Seth asked for, to compare with an Unreal game: only the harbor plaza around Beer & Fish (x 929 to 1029, z -772 to -644). Outside it nothing changes; the look fades in over the last 16 m.
- `bay2/look/block.js` adds to the one program all lit surfaces share: bounced light from `real/block.webp`, wear and dirt, live reflections (one side of a small box a frame), sun through umbrellas. `#define CLEAN` keeps people, leaves and guns free of dirt.
- `look.js`, last pass: haze, glow, film color, darker rim, grain. Its strength is `LOOK.block.w`. The phone version has no last pass, so it gets the light and wear only. Lighter computers skip the glow and the live reflections.
- The light is traced by `block.c` + `block.py` from the page's own triangles (13 numbers each: 9 place, 3 color, 1 kind).
- `?block=0` shows the old look. To do another block: new box in `block.js` and `block.c`, export, trace.

## v100 — Source recovery and daylight

- Keep both index files identical. Gas, interiors, homes and riprap are standalone scripts. The scene calls bayHomes after spreading hedges and bayRiprap after seating rocks. Forward player height to the rock collision check in main.js.
- The riprap bed now shares the wetness curve and texture images of the rocks. Use /billionaire-list/bay-shore-preview/ to compare materials in the same scene.
- Daylight in look/look.js adjusts existing hemisphere lighting and close shadow bias without extra shadow maps or postprocessing. The room detector restores the original indoor parameters.
