import { defineConfig } from 'vite';

// GitHub Pages serves the game from a sub path (/<repo>/), so every asset
// reference has to be relative rather than rooted at "/".
export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  build: {
    outDir: 'docs',
    assetsDir: 'assets',
    target: 'es2019',
    sourcemap: false,
    emptyOutDir: true,
  },
});
