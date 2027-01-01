import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useApi } from '../hooks/useApi'
import { sendJson } from './api'

afterEach(() => vi.unstubAllGlobals())

const answer = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response)

describe('sendJson', () => {
  it('makes the pages on screen reload after a write, but not after asking Claude', async () => {
    let name = 'prima'
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        name = 'dopo'
        return answer(200, {})
      }
      if (url === '/api/chat') return answer(200, { reply: 'ok' })
      return answer(200, { name })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useApi<{ name: string }>('/api/x'))
    await waitFor(() => expect(result.current).toEqual({ status: 'ok', data: { name: 'prima' } }))

    await sendJson('POST', '/api/chat', { messages: [] })
    expect(fetchMock.mock.calls.filter(([u]) => u === '/api/x')).toHaveLength(1)

    await sendJson('PUT', '/api/x', {})
    await waitFor(() => expect(result.current).toEqual({ status: 'ok', data: { name: 'dopo' } }))
  })

  it('sends DELETE with no body and accepts an empty answer', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, status: 204 } as Response))
    vi.stubGlobal('fetch', fetchMock)

    await expect(sendJson('DELETE', '/api/injuries/1')).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/injuries/1',
      expect.objectContaining({ method: 'DELETE', body: undefined }),
    )
  })
})
