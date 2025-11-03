import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: [
      '6103-2401-4900-8816-571e-4d0d-3806-692a-6b70.ngrok-free.app',
      'lipotropic-madden-quadrantlike.ngrok-free.dev'
    ],
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
