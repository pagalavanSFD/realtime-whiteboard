// vite.config.js
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 3000,
    strictPort: true,
    proxy: {
      '/yjs': {
        target: 'ws://localhost:1234',
        ws: true,
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
