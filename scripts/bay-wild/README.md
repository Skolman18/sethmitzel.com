# Field grass, brush and fallen leaves

Seth's three pictures (Dec 31, 2026) set the target for light and texture: a sunset over water, a tree-lined street, open grassland. They are not in the repo and nothing was copied from them.

- `field.js` says where the pasture is wild (0 to 1). Lawns, streets, driveways, the plowed field, the sandy channel and the pond are 0. It covers only the surveyed ground (scripts/bay-glenwood).
- `grass.js` draws three rings of clumps around you: 0-13 m, 10-46 m, 42-105 m. Medium goes 60% as far. Low draws none. Still with Reduce Motion.
- `leaves.js` lays leaves (Codex's leaf-litter atlas) along street edges within 11 m of a leafy tree. Phones get none, and no brush.
- The late sky in `bay-pilot/light.js` is now the sky everywhere, so the river reflects it. `look.js` adds the water's late color over the river's own program; it throws at load if that program's lines change.

Frame time, ms, middle of 30, Seth's Mac, same page and size, live v142 then draft: High field 13.2 to 17.7, High street 19.4 to 20.6, High river 19.0 to 18.3, Medium field 12.4 to 12.6, Medium street 17.2 to 15.7, Low field 10.3 to 11.9. Each frame was forced to finish, so noise is about 1.5 ms.

Checked: phone width car, boat, walk; shop on the Mac at full width. Shop at phone width ran out of memory in the cloud workspace. Not tried on a real phone.
Open: curbs and brick, dappled shade on streets with few trees, worn dirt trails, brush can be walked through.
