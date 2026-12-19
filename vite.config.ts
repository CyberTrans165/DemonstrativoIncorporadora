import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// SITE_BASE vem do GitHub Actions (/DemonstrativoIncorporadora/); em casa fica "/"
export default defineConfig({
  base: process.env.SITE_BASE || '/',
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
  // duas páginas: a inicial (leve, sem three.js) e a visão 3D
  build: {
    rolldownOptions: {
      input: {
        inicio: resolve(import.meta.dirname, 'index.html'),
        visao3d: resolve(import.meta.dirname, 'visao-3d/index.html'),
      },
    },
  },
});
