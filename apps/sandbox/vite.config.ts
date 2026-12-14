import { defineConfig } from 'vite';

// Project Pages serves the site at https://mitulamin.github.io/3PE/
export default defineConfig({
  base: '/3PE/',
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
  },
});
