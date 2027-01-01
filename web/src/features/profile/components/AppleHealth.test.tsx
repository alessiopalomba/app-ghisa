/// <reference types="vite/client" />
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import docs from '../../../../../docs/salute-apple.md?raw'
import { clearApiCache } from '../../../shared/hooks/useApi'
import { AppleHealth } from './AppleHealth'
import copy from './salute-apple.md?raw'

beforeEach(() => clearApiCache())
afterEach(() => vi.unstubAllGlobals())

function backend(createdAt: string | null) {
  const fetch = vi.fn((_path: string, init?: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(init?.method === 'POST' ? { key: 'segreta-123' } : { createdAt }))),
  )
  vi.stubGlobal('fetch', fetch)
  return fetch
}

describe('AppleHealth', () => {
  it('shows a new key once and copies it', async () => {
    backend(null)
    const user = userEvent.setup()
    render(<AppleHealth />)

    await user.click(await screen.findByRole('button', { name: 'Crea la chiave' }))
    expect(await screen.findByText('segreta-123')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copia la chiave' }))
    expect(await navigator.clipboard.readText()).toBe('segreta-123')
  })

  it('revokes an existing key only after a second tap', async () => {
    const fetch = backend('2027-01-01T10:00:00Z')
    const user = userEvent.setup()
    render(<AppleHealth />)

    await user.click(await screen.findByRole('button', { name: 'Revoca la chiave' }))
    expect(fetch.mock.calls.every(([, init]) => init?.method !== 'DELETE')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Sì, revoca' }))
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(true)
  })

  it('carries the same guide as docs/salute-apple.md, and never names the model', () => {
    expect(copy).toBe(docs)
    expect(copy).not.toMatch(/claude/i)
  })
})
