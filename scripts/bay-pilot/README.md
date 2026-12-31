# Photorealism pilot: the harbor plaza (x 929 to 1029, z -772 to -644)

Look only. No layout, collision, control or game change. `?block=0` shows the block without the pilot.

| Round | What was wrong | What changed | Still open |
|---|---|---|---|
| 1 Light and sky | At dusk a hidden sun still threw sharp shadows; late sky was gray; haze washed out everything past 9 m | No sun shadow after sunset in the block, rose and orange horizon, deeper blue above, haze removed (everywhere, on Seth's word) | At dusk the sky's reflection on water keeps its old color |
| 2 Shadow and bounce | Lamps and windows glowed but lit nothing | 12 street lamps and the fish house's two glass walls light people, paving, tables and walls at dusk; soft sky light fills the rest | The building blocks lamp light; people, tables and trees do not |
| 3 Planting | Trees stood in bare concrete | Six mulched beds with two native grasses, 11 trees untouched, slow wind, still with Reduce Motion | Tree leaves themselves are as they were |
| 4 Wear | Spotless paving | Codex's Blender leaf litter and faint wear on the paving | Brick, glass and paint are as they were |
| 5 Film and water | Late color was muddy | Deeper color late in the day | Water in the block is as it was |

Locked cameras (x, z, looking to x, z, eye height, height looked at; 42 degree lens):
plaza (942,-679 to 1000,-690, 6.9, 6.2); over the shoulder (1003,-675.5 to 966,-668, the game's own camera);
bed (941.2,-704.2 to 950,-708.2, 6.7, 5.5); dock (979,-657 to 958,-676, eye 1.7 above the dock, 4.6).
There is no lawn inside the block, so the bed stands in for the lawn edge.

## Frame time, milliseconds, middle of 30 frames (29th of 30), Seth's Mac, same page and size
| | Live v138 | Pilot |
|---|---|---|
| High, midday, plaza | 19.7 (35.8) | 20.9 (33.9) |
| High, dusk, plaza | 20.1 (34.5) | 21.1 (37.3) |
| Medium, midday, plaza | 13.8 (21.9) | 17.4 (21.8) |
| Medium, dusk, plaza | 15.3 (23.4) | 18.2 (30.5) |
| Low, midday, plaza | 11.6 (17.8) | 12.8 (20.5) |
| Low, dusk, plaza | 12.2 (19.0) | 13.0 (17.3) |

Each frame was forced to finish before the next, so these are worst cases, not the frame rate seen in play.
The pilot was measured inside a page that had already loaded the live game once.

The night light is worked out once by `night.js` (about 0.3 s, the first time dusk is chosen) and kept in the daytime light box.

Phone width check: shop did NOT finish in the cloud workspace with the pilot on. The browser went over that workspace's memory cap (kernel log: memory cgroup out of memory; graphics process 3,576 MB, live v139 3,525 MB). Shop passes there with `block=0`, and passes on Seth's Mac at full width with the pilot on. Not tried on a real phone.

Low gets the lamp light but no plants, leaves or richer sky.
`leaf-litter.webp` is made by `build_leaf_litter.py` in Blender 4.3.2 (Codex). Nothing here comes from another game or a photo.
Not used: Blender on the Mac, Unreal, Twinmotion. Seth's three reference pictures had not arrived, so nothing was compared with them.
