import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    basicSsl()
  ],
  server: {
    host: true, // Broadcast on the local network (allows phone connection)
    https: true, // Serve over HTTPS (required for mobile camera permission)
    proxy: {
      // Proxy socket connections from HTTPS port 5173 to HTTP port 5000
      '/socket.io': {
        target: 'http://localhost:5000',
        ws: true,
        changeOrigin: true,
        secure: false
      }
    }
  }
})
