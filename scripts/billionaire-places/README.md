# Southport and Sunrise 3D pages

Source for `billionaire-list/southport/` and `billionaire-list/sunrise/`. `kit.js` is the shared building kit and `viewer.js` is the shared page code. Same setup and versions as `scripts/billionaire-bay` (see its README):

    npx esbuild southport/main.js --bundle --minify --format=iife --outfile=../../billionaire-list/southport/southport.js
    npx esbuild sunrise/main.js --bundle --minify --format=iife --loader:.json=json --outfile=../../billionaire-list/sunrise/sunrise.js

Bump the `?v=` number in the page's `index.html` after each build. `sunrise/grid.json` holds U.S. Geological Survey ground heights (public domain). Add `#photo` to a page address to see the backup photo version.

`city/` is the "Explore Bismarck" page, which puts all four places on one map (it also uses the scenes in `scripts/billionaire-bay` and `scripts/billionaire-downtown`):

    npx esbuild city/main.js --bundle --minify --format=iife --loader:.json=json --outfile=../../billionaire-list/city/city.js

Add `?photo` to its address to see the backup photo version, and `#downtown/hotel` style links to open at a spot.

## Sibley Bay realistic homes (pilot)

`bay2/realistic/` makes the six detailed homes behind the "See realistic homes" button. Everything is original or CC0; see `LICENSES.md` there. In a folder with Blender's Python module (`pip install bpy`):

    python textures.py
    python lots.py ../layout.json lots.json      # copy to ../pilot.json
    python build.py lots.json raw.glb
    npx gltf-transform optimize raw.glb pilot.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify false --flatten false --join false --instance false --palette false

Put `pilot.glb` in `billionaire-list/bay2/real/`. The button is off by default and nothing extra downloads until it is pressed. To roll back, remove the `#rb` button from `bay2/index.html`.

## Paradise Valley

`paradise/` is a real neighborhood under construction north of Sibley Bay. `trace.py` and `data.py` read the streets, building spots, lake and park off a screenshot of the developer's public plan (the picture itself is not kept here) and write `plan.json`. `bay2/main.js` puts it on the same map as Sibley Bay, and the city page adds it too.

## Walk mode and the car

`walk.js` runs the eye-level view behind the "Walk around" button (1x to 6x speeds). `drive.js` is the truck: it stays on the streets listed in `roads` in `bay2/main.js`, and the chase camera is in `walk.js`. New streets in `layout.json` or `plan.json` are picked up on their own; new parking lots need a rectangle in `roads.rects`.

## Streets around the bay

`bay2/meadows.js` is South Meadows, Glenwood, Ashlee and 48th Avenue. `bay2/around.js` is every other street, from `bay2/around.json`: `r` holds streets (U.S. Census TIGERweb local roads, public domain) as x, z and height x10; `b` holds buildings (Microsoft US Building Footprints, ODbL, credit kept on the page) as x, z, width, depth, angle, area, height x10. Heights are USGS 3DEP elevation minus 494.5 m. Building styles and colors are guesses. No house numbers.

`bay2/split.js` cuts the big batches (trees, rocks, cars) into 200 m squares so only what is near a walker is drawn.

## The realistic look

`bay2/look/` makes everything you walk or drive past look real. Nothing in it comes from an outside picture or model.

- `tex.py` draws the surfaces (siding, shingles, asphalt, concrete, grass, stone, bark, leaves) into `billionaire-list/bay2/real/tex/` and writes `means.json`. It needs `bay2/realistic/textures.py` run first; see the top of the file.
- `models.py` builds the cars, the truck and the people in Blender (`pip install bpy`) into `real/models.bin`. `models.js` loads and places them.
- `plants.js` grows the trees, spruces and shrubs in the browser.
- `look.js` puts surfaces on by material name (the table at the top), and does the sky, light, contact shadows and grass blades. Give a new material a name from that table and it is covered.

`paradise/homes.js` holds the house models, sized from the homes on Meridian Drive and Nina Lane. Phones skip the contact shadows and grass blades. A slow computer drops sharpness first, then those.

`boat.js` is the boat: B or the "Hop in a boat" button puts it on the closest open water, and "Back to shore" steps off onto the closest dock, beach or path. The first time it is used it reads what is really drawn on the water (docks, posts, moored boats, ropes, rocks) into a 1 m grid, so new docks are picked up on their own. The boat stays in the bay: the river side is closed by the tunnel. The hull comes from `bay2/look/models.py`.

Yards: `HIT` in `bay2/scene.js` holds the true outline of every bay home, garage, hedge and pool (keep it in step with the house shapes above it), and `hit` in `paradise/scene.js` does the same for Paradise Valley. Beaches and the river bank can be walked right to the water.

South Washington: `bay2/road.js` sets its center, width and height (four lanes from the Burleigh roundabout to the harbor). Rooms: `bay2/inside.js` builds the inside of the market and the seven restaurants, and `room`/`shell` in `bay2/scene.js` cut their walls. Fishing: `fish.js`.
Fish: `fishbody.js` wraps the photos from `fish_photos.py` around a solid body and bends it along a backbone every frame.

`bay2/docks.js` builds every dock, gangway, pipe post, canopy lift and jet ski float; `bay2/fleet.js` builds the pontoons, fishing boats, wake boats and jet skis (original shapes, no maker's marks). `LOCAL` in `kit.js` sets the mix of boats. If a dock changes shape, change its walkable area in `at()` / `DK` in `bay2/scene.js` too. The splitter draws full detail only for pieces near the walker (`dyn` is that distance). The Livewell (fish log) lives in `fish.js` and is saved in the browser only.

`billionaire-list/bay2/storefronts.js`, `interiors.js` and the pictures beside them are plain files loaded before `bay2.js`. The source calls them through `window.harborStores`, `subShop`, `fishFacade`, `fishRoom`, `cornerWindow`, `storeArt` and `stockRooms`. Always change the source and rebuild; an edit made only in the built `bay2.js` is lost on the next build.

`tackle.js` is the fishing rod and line: the blank bends toward the pull of the line, and the line is a chain of points with weight, slack, drag and a light breeze.

Keeping it fast: shadows are drawn once and kept (`SHADE()` in `viewer.js` asks for a fresh set; call it after changing anything that casts one). `pack()` in `bay2/split.js` joins small still pieces, `freeze()` stops still branches from being recalculated (anything that moves needs `userData.move=1`), and from high up `fuse()` draws all pieces of a kind together. `bay2/look/look.js` caps the picture at about 3.2 million pixels and trades sharpness for speed only when a computer falls behind.

The day: a sunny July afternoon in Bismarck, about 3 PM and 90 degrees. `sunDir` in `bay2/main.js` is where the sun sits (degrees from straight up, then the compass angle for three.js). Sky, clouds, light and the heat shimmer (`ht`, on foot only) are in `bay2/look/look.js`. People's summer clothes are in `bay2/look/models.py`.

Cars: every parked car is on the `LOT` list in `bay2/look/models.js` and can be driven (`drive.js`). Taking or hitting one lifts it out of the batches it is drawn in, and it stays where it ends up until the page is reloaded. Cars go anywhere there is ground except water, docks and inside stores (`nocar` in `bay2/main.js`). Holding a turn slows the car to `CORNER`, and with no steering it follows the street. Bump the `?v=` on `models.bin` in `models.js` when that file changes.

Crashes are in `crash.js` (how a car looks and breaks) and `drive.js` (the push between cars). Every car that is driven or hit gets its own body, which can be dented, scratched (a small painted sheet per car), lose glass, bumpers, fenders, hood, doors, mirrors or a wheel, and get a flat. Nothing is saved: a reload resets it all. Part numbers come from `bay2/look/models.py`.

Kinds of cars: `models.py` builds the base chassis. `bay2/look/fleetVariants.js` adapts those to named models, sets their frequency and scales their damage anchors. Paint palettes are in `bay2/look/models.js`; sizes, weight and speed are written to `bay2/look/kinds.json`. Getting out, running over and getting in is `hop` and `play` in `walk.js` (`WLK.quick=true` skips it for tests).

Parking lots: `WAYIN` in `bay2/scene.js` places the ways into the two harbor lots (no stalls there, so they run through to both aisles) and `DRIVES` in `paradise/scene.js` the driveways into the Paradise Valley and Old 10 lots. Trees and stalls keep clear of both, and `bay2/main.js` counts every lot as pavement.

Traffic is `traffic.js`: the cars that used to sit in the lanes drive around instead, up to 18 near you at once. They keep right, slow for corners, stop for people and cars, and turn from street to street. A hard hit makes one an ordinary wreck. Damage adds up in `dmg` (`crash.js`): a car gets slower, drifts and shakes, and at 1, or with three bad wheels, it will not drive (`step` in `drive.js`).

