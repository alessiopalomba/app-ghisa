/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// In development the UI talks to the local backend through this proxy: same origin, so no CORS and the
// backend can stay bound to 127.0.0.1 (ADR 0015).
// GHISA_UI_HOST: the .ts.net name of this machine, so the phone can open the page through Tailscale (ADR 0021).
export default defineConfig(({ mode }) => {
  const uiHost = loadEnv(mode, '.', 'GHISA_').GHISA_UI_HOST
  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      allowedHosts: uiHost ? [uiHost] : [],
      proxy: { '/api': 'http://127.0.0.1:8080' },
    },
    test: { globals: true, environment: 'jsdom', setupFiles: ['./src/setupTests.ts'], css: false },
  }
})
