import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { clearApiCache } from './lib/useApi'

// Each test starts without the answers a previous one cached.
afterEach(() => {
  clearApiCache()
  localStorage.clear()
})
