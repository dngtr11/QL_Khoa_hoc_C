import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Build output goes straight into the ASP.NET wwwroot; in dev, /api and /uploads
// are proxied to the ASP.NET http port (Properties/launchSettings.json).
const backend = 'http://localhost:5227'

// The React app is served under /app (MVC pages own the site root), so assets and routes are prefixed.
export default defineConfig({
  base: '/app/',
  plugins: [react()],
  build: {
    outDir: '../wwwroot/app',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': backend,
      '/uploads': backend,
    },
  },
})
