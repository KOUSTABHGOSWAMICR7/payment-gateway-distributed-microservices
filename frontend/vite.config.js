import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The browser only ever talks to this app's own address. /v1 is forwarded to the
// API gateway, so the backend needs no CORS settings. Set GATEWAY_URL to change it.
const proxy = {
  '/v1': { target: process.env.GATEWAY_URL ?? 'http://localhost:8080', changeOrigin: true },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    restoreMocks: true,
  },
});
