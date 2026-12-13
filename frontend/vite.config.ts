/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Django API runs on :8000. Proxying it makes the app and the API one
// site, so login cookies just work (Netlify does the same in the cloud).
const API = 'http://127.0.0.1:8000'
const proxied = ['/api', '/_allauth', '/accounts', '/admin', '/static']

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: Object.fromEntries(proxied.map((path) => [path, { target: API, changeOrigin: false }])),
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
  },
})
