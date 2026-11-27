import { defineConfig } from 'vite';

// base './' keeps asset paths relative so the build works on GitHub Pages
// (https://<user>.github.io/<repo>/) and from any static host.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
