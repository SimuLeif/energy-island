import { defineConfig } from 'vite';

// base './' makes the built game work from any folder: GitHub Pages
// (/energy-island/) now, and your own server later, without changes.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1500 },
});
