import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// During development requests to /api are proxied to the NestJS server so the
// SPA and the API share an origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
