# The corner twin home

A home in South Meadows you can walk into: both floors, the stairs, the garage, the patio and the yard.

- `blender/kit.py` small tools (walls with openings, doors, windows, cushions). `shell.py` the building. `rooms.py` what stands in it. `house.py` puts it together.
- `blender/bake.c` works out how much daylight and lamp light reaches every corner. `pack.py` joins it all into `real/home.bin` and writes `plan.js` (what is solid).
- `mats.json` color, roughness, glow and metal of each surface. `home.js` draws it. `where.js` floors, walls and camera.
- `home.test.mjs` walks to every room from the front door.

Build it again (needs Python 3.13 with `pip install bpy`, and gcc; about 20 minutes, nearly all of it light):

    cd scripts/bay-home/blender
    gcc -O3 -march=native -fopenmp bake.c -lm -o /tmp/bake
    python3 house.py /tmp/house.npz && python3 pack.py /tmp/house.npz 40 ../../../billionaire-list/bay2/real/home.bin

Then raise `home.bin?v=` in `home.js`. `look.py` makes a quick Blender picture from any spot.

Rules: no house numbers, street addresses or names, and no reference photos in the repo.

To save time: pack with 4 rays instead of 36 while checking (a few minutes), fix everything together, then pack once with 36. The light step (`bake.c`) needs only gcc, so it can run on any faster computer: give it `b.in`, take back `b.out`.

Size: `SIZE` in `where.js` draws the whole house a quarter larger, because rooms feel small from behind a shoulder. Furniture is shrunk to match with `smaller(...)` in `rooms.py`.
`sh blender/build.sh 20 out.bin` does everything in order. `space.py` measures where a body and the camera fit (`room.js` and a grid inside `home.bin`). `look_for.py` looks round from everywhere the camera can be and reports cracks, flicker and things in the air; whatever it sees is never left out of the file.
