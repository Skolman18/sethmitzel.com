# Southport and Sunrise 3D pages

Source for `billionaire-list/southport/` and `billionaire-list/sunrise/`. `kit.js` is the shared building kit and `viewer.js` is the shared page code. Same setup and versions as `scripts/billionaire-bay` (see its README):

    npx esbuild southport/main.js --bundle --minify --format=iife --outfile=../../billionaire-list/southport/southport.js
    npx esbuild sunrise/main.js --bundle --minify --format=iife --loader:.json=json --outfile=../../billionaire-list/sunrise/sunrise.js

Bump the `?v=` number in the page's `index.html` after each build. `sunrise/grid.json` holds U.S. Geological Survey ground heights (public domain). Add `#photo` to a page address to see the backup photo version.

`city/` is the "Explore Bismarck" page, which puts all four places on one map (it also uses the scenes in `scripts/billionaire-bay` and `scripts/billionaire-downtown`):

    npx esbuild city/main.js --bundle --minify --format=iife --loader:.json=json --outfile=../../billionaire-list/city/city.js

Add `?photo` to its address to see the backup photo version, and `#downtown/hotel` style links to open at a spot.
