import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` → normal multi-file build in /dist (deploy this).
//   dist/index.html  → the public portfolio
//   dist/admin.html  → the project management dashboard
// `vite build --mode single` → one self-contained HTML file of the public site (quick previews).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile({ removeViteModuleLoader: true })] : [])],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    chunkSizeWarningLimit: 1200,
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    rollupOptions: {
      input:
        mode === 'single'
          ? resolve(__dirname, 'index.html')
          : { main: resolve(__dirname, 'index.html'), admin: resolve(__dirname, 'admin.html') },
    },
  },
}));
