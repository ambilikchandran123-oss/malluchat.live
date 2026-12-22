import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { staticPages } from './generate-routes'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), staticPages()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/signal': { target: 'http://localhost:3000', ws: true },
      '/ws': {
        target: 'ws://localhost:3000',
        ws: true,
      },
    },
  },
  build: {
    target: 'esnext',
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('/node_modules/mqtt/')) {
              return 'vendor-mqtt';
            }
            if (id.includes('react') || id.includes('react-dom') || id.includes('scheduler')) {
              return 'vendor-react';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('peerjs') || id.includes('socket.io') || id.includes('engine.io')) {
              return 'vendor-webrtc';
            }
          }
        },
      },
    },
  },
})



