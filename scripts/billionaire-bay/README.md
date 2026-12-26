# Bismarck Bay 3D page

Source for `billionaire-list/bay/bay.js`. To rebuild:

    npm i three@0.170.0 3d-tiles-renderer@0.4.12 esbuild@0.24.0
    npx esbuild main.js --bundle --minify --format=iife --outfile=../../billionaire-list/bay/bay.js

`index.html` here is a copy of the page. Layout points in `scene.js` are pixels on the 994x852 aerial photo. Add `#photo` to the page address to see the backup photo version.
