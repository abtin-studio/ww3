import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (
            norm.includes('node_modules/world-atlas') ||
            norm.includes('node_modules/topojson-client') ||
            norm.includes('node_modules/d3-geo')
          ) {
            return 'map-geo';
          }
          if (
            norm.includes('node_modules/react/') ||
            norm.includes('node_modules/react-dom/') ||
            norm.includes('node_modules/scheduler/') ||
            norm.includes('node_modules/socket.io-client') ||
            norm.includes('node_modules/engine.io-client') ||
            norm.includes('node_modules/lucide-react')
          ) {
            return 'vendor';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
      },
      '/api': {
        target: 'http://localhost:3001',
      },
    },
  },
});
