import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During development, proxy WebSocket and REST calls to the RPi4 backend.
// In production, set VITE_WS_URL and VITE_API_URL env vars to point at RPi4 directly.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/ws': {
        target: 'ws://raspberrypi.local:8000',
        ws: true,
        changeOrigin: true,
      },
      '/api': {
        target: 'http://raspberrypi.local:8000',
        changeOrigin: true,
      },
    },
  },
})
