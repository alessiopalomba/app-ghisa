import { describe, expect, it, vi } from 'vitest'
import source from '../../../public/sw.js?raw'

/** Runs the worker against a fake browser; `answer` returns what it responds with, or null if it leaves the request alone. */
function worker(network: () => Promise<Response>, stored: Record<string, Response>) {
  const listeners: Record<string, (event: unknown) => void> = {}
  const cache = (name: string) => ({
    match: (key: string) => Promise.resolve(stored[`${name} ${key}`]?.clone()),
    put: () => Promise.resolve(),
    keys: () => Promise.resolve([]),
  })
  new Function('self', 'caches', 'fetch', source)(
    {
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        listeners[type] = listener
      },
      location: { origin: 'http://app' },
    },
    { open: (name: string) => Promise.resolve(cache(name)) },
    vi.fn(network),
  )
  return (path: string, mode = 'navigate') => {
    let answer: Promise<Response> | null = null
    listeners.fetch({
      request: { url: `http://app${path}`, method: 'GET', mode },
      respondWith: (r: Promise<Response>) => {
        answer = r
      },
      waitUntil: () => {},
    })
    return answer as Promise<Response> | null
  }
}
const html = (text: string, status = 200) => new Response(text, { status, headers: { 'content-type': 'text/html' } })
const kept = { 'ghisa-shell-v1 /': html('kept') }

describe('service worker', () => {
  it('never touches /api', () => {
    const answer = worker(() => Promise.reject(new TypeError()), kept)
    expect(answer('/api/me', 'cors')).toBeNull()
    expect(answer('/api/auth/google')).toBeNull()
  })

  it('takes the page from the network, else the kept one', async () => {
    expect(await (await worker(() => Promise.resolve(html('new')), kept)('/schede'))!.text()).toBe('new')
    expect(await (await worker(() => Promise.reject(new TypeError()), kept)('/schede'))!.text()).toBe('kept')
    expect(await (await worker(() => Promise.resolve(html('down', 502)), kept)('/'))!.text()).toBe('kept')
  })

  it('does not change version during a workout', async () => {
    const answer = worker(() => Promise.resolve(html('new')), { ...kept, 'ghisa-flags /workout': new Response('') })
    expect(await (await answer('/'))!.text()).toBe('kept')
  })
})
