import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  server: { host: 'localhost', proxy: { '/api/ai': { target: 'http://127.0.0.1:8765', changeOrigin: true } } },
  preview: { host: 'localhost', proxy: { '/api/ai': { target: 'http://127.0.0.1:8765', changeOrigin: true } } },
})
