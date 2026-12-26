# Southport and Sunrise 3D pages

Source for `billionaire-list/southport/` and `billionaire-list/sunrise/`. `kit.js` is the shared building kit and `viewer.js` is the shared page code. Same setup and versions as `scripts/billionaire-bay` (see its README):

    npx esbuild southport/main.js --bundle --minify --format=iife --outfile=../../billionaire-list/southport/southport.js
    npx esbuild sunrise/main.js --bundle --minify --format=iife --loader:.json=json --outfile=../../billionaire-list/sunrise/sunrise.js

Bump the `?v=` number in the page's `index.html` after each build. `sunrise/grid.json` holds U.S. Geological Survey ground heights (public domain). Add `#photo` to a page address to see the backup photo version.
