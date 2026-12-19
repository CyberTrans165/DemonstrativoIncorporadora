import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// SITE_BASE vem do GitHub Actions (/DemonstrativoIncorporadora/); em casa fica "/"
export default defineConfig({
  base: process.env.SITE_BASE || '/',
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
});
