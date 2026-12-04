import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During development, /api requests are proxied to the FastAPI service so the
// browser only talks to one origin. Set VITE_API_BASE for a separate backend.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
      },
    },
  },
})
