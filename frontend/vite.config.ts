/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Django API runs on its own port. Proxying it makes the app and the API one
// site, so login cookies just work (Netlify does the same in the cloud).
// Port 8010, because 8000 is often taken. Override with MYDECK_API.
const API = process.env.MYDECK_API ?? 'http://127.0.0.1:8010'
const proxied = ['/api', '/_allauth', '/accounts', '/admin', '/static']

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: Object.fromEntries(proxied.map((path) => [path, { target: API, changeOrigin: false }])),
  },
  // `npm run preview` serves the built app (with its offline service worker) the same way.
  preview: {
    port: 4173,
    proxy: Object.fromEntries(proxied.map((path) => [path, { target: API, changeOrigin: false }])),
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
  },
})
