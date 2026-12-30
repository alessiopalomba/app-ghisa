import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Loaded } from '../components/ui'
import { NEEDS_LOGIN, NOT_FOUND, useApi } from './useApi'

function Probe({ path, reload = 0 }: { path: string; reload?: number }) {
  const state = useApi<{ name: string }>(path, reload)
  return <Loaded state={state}>{(d) => <p>nome: {d.name}</p>}</Loaded>
}

function answer(status: number, body: unknown) {
  return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response)
}

afterEach(() => vi.unstubAllGlobals())

describe('useApi', () => {
  it('shows a skeleton while the first answer is on its way, then the data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => answer(200, { name: 'uno' })),
    )
    render(<Probe path="/api/x" />)

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByText('nome: uno')).toBeInTheDocument()
  })

  it('opens a page seen before with the last answer at once and refreshes it in the background', async () => {
    const fetchMock = vi.fn(() => answer(200, { name: 'vecchio' }))
    vi.stubGlobal('fetch', fetchMock)
    const first = render(<Probe path="/api/y" />)
    await screen.findByText('nome: vecchio')
    first.unmount()

    let release: (value: Response) => void = () => {}
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve
        }),
    )
    render(<Probe path="/api/y" />)

    expect(screen.getByText('nome: vecchio')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    await act(async () =>
      release({ ok: true, status: 200, json: () => Promise.resolve({ name: 'nuovo' }) } as Response),
    )
    expect(await screen.findByText('nome: nuovo')).toBeInTheDocument()
  })

  it('keeps showing the old answer if the refresh fails, but not after a 404 or a login request', async () => {
    const fetchMock = vi.fn(() => answer(200, { name: 'buono' }))
    vi.stubGlobal('fetch', fetchMock)
    const first = render(<Probe path="/api/z" />)
    await screen.findByText('nome: buono')
    first.unmount()

    fetchMock.mockImplementation(() => Promise.reject(new Error('rete')))
    const second = render(<Probe path="/api/z" />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(screen.getByText('nome: buono')).toBeInTheDocument()
    second.unmount()

    fetchMock.mockImplementation(() => answer(404, {}))
    render(<Probe path="/api/z" />)
    expect(await screen.findByRole('alert')).toHaveTextContent(NOT_FOUND)
  })

  it('shows the login request as an error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => answer(401, {})),
    )
    render(<Probe path="/api/l" />)

    expect(await screen.findByRole('alert')).toHaveTextContent(NEEDS_LOGIN)
  })

  it('reloads when the reload key changes', async () => {
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(answer(200, { name: 'a' }))
      .mockReturnValue(answer(200, { name: 'b' }))
    vi.stubGlobal('fetch', fetchMock)
    const { rerender } = render(<Probe path="/api/r" reload={0} />)
    await screen.findByText('nome: a')

    rerender(<Probe path="/api/r" reload={1} />)

    expect(await screen.findByText('nome: b')).toBeInTheDocument()
  })
})
