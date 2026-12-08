import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build outputs a hashed JS bundle + CSS into dist/.
// The coordinator copies dist/assets/* into the repo's assets/ and updates
// the <script>/<link> tags in mortgage.html to the new hashed filenames.
// See BUILD-NOTES.md for the emitted filenames of the current build.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: 'assets',
  },
})
