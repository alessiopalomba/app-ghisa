/// <reference types="vitest/config" />

import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// In development the UI talks to the local backend through this proxy: same origin, so no CORS and the
// backend can stay bound to 127.0.0.1 (ADR 0015).
// GHISA_UI_HOST: the .ts.net name of this machine, so the phone can open the page through Tailscale (ADR 0021).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'GHISA_')
  const uiHost = env.GHISA_UI_HOST
  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      allowedHosts: uiHost ? [uiHost] : [],
      proxy: { '/api': env.GHISA_API_URL || 'http://127.0.0.1:8080' }, // GHISA_API_URL: another backend, for tries
    },
    test: { globals: true, environment: 'jsdom', setupFiles: ['./src/setupTests.ts'], css: false },
  }
})
