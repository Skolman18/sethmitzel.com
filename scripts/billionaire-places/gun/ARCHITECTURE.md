# How it is put together

One file, one job. `../shoot.js` is the lead: it owns the state (which gun, scope, what is broken) and calls the rest. If a part here fails to load, the shot still works.

| File | Job | Called with |
| --- | --- | --- |
| `models.js` | loads `real/guns.bin` and `real/hands.bin`, the gun surface | `loadGuns(url)` gives parts by name |
| `hold.js` | where the gun and both hands are, recoil, slide and bolt | metres in the player's own space: x his left, y up, z ahead |
| `fx.js` | flash, smoke, sparks, dust, splash, tracers, brass cases | world metres, metres a second |
| `sound.js` | every sound, made on the spot | distance in metres |
| `ray.js` | what a bullet meets, fast | world ray, metres |
| `panic.js` | people run from gunfire | world metres |
| `blender/guns.py` | builds the guns. Run: `python3 guns.py <real folder>` | |
| `blender/hands.py` | closes the player's hands around each grip, writes `hands.bin`. Run: `python3 hands.py <real folder>` | |

Rules: no new lights (a light rebuilds every surface in the bay), one drawing order for all particles, nothing gated on Reduce Motion, and check every change with pictures from the game.
