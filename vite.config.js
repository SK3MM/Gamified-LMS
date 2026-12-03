import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // the UNFORM server (MongoDB + AI) — start it with `npm run server`
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
