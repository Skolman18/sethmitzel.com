# Downtown and hotel 3D page

Source for `billionaire-list/downtown/town.js`. Same setup and versions as `scripts/billionaire-bay` (see its README):

    npx esbuild main.js --bundle --minify --format=iife --outfile=../../billionaire-list/downtown/town.js

`index.html` here is a copy of the page. It reuses the Draco files in `billionaire-list/bay/draco/`. Building spots and ground heights are in `SITES` in `scene.js`. Add `#photo` to the page address to see the backup photo version.
