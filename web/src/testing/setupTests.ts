import { configure } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { clearApiCache } from '../shared/hooks/useApi'

// Coverage slows every render: one second is not always enough for findBy and waitFor.
configure({ asyncUtilTimeout: 3000 })

// Each test starts without the answers a previous one cached.
afterEach(() => {
  clearApiCache()
  localStorage.clear()
})
