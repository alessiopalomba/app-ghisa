/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development the UI talks to the local backend through this proxy: same origin, so no CORS and the
// backend can stay bound to 127.0.0.1 (ADR 0015).
export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173, proxy: { '/api': 'http://127.0.0.1:8080' } },
  test: { globals: true, environment: 'jsdom', setupFiles: ['./src/setupTests.ts'], css: false },
})