# Open-world Bismarck

The city around Sibley Bay, loaded in 256 m squares. Not connected to the game yet: nothing here runs on the live page.

- `park.mjs` sets the bay's shapes aside when nobody can see them and puts the same bytes back. Tried on the live page in Seth's browser on January 2, 2027 (M3 Max): 9,240 lists, 822 MB; all came back identical and two still pictures matched exactly. About 780 MB really left memory. Leaving took 0.6 s, coming back 0.6 s, longest slice 9 ms.
- Still to solve: the first picture after coming back took 0.9 s, because everything goes back to the graphics chip at once. Spread it over many frames before the bay is in sight.
- `squares.mjs` picks which squares to hold and fetch. The bay's leave and return distances in it are a first guess.
- The bay's own movement (traffic, people, water) must be stopped while its shapes are away.

Waiting on: ground heights, aerial, streets and riverbed from USGS, ND GIS Hub and OpenStreetMap. The cloud workspace isn't allowed to reach those sites yet.
Southport (LAT 46.7871, LON -100.8160) is at x -404, z -4851 in game metres.
