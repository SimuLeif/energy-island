import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// base './' makes the built site work from any folder: GitHub Pages
// (/energy-island/) now, and your own server later, without changes.
// Each page of the website is its own HTML file.
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: {
        start: resolve(__dirname, 'index.html'),
        drift: resolve(__dirname, 'drift/index.html'),
        teknik: resolve(__dirname, 'teknik/index.html'),
        spel: resolve(__dirname, 'spel/index.html'),
      },
    },
  },
});
