import { defineConfig } from 'vite';

// Relative base so the build works on GitHub Pages under any repo path.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 5199 },
  build: { outDir: 'dist', assetsInlineLimit: 0 },
});
