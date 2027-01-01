import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayKey, parseDay } from '../lib/calendar'
import { clearApiCache } from '../lib/useApi'
import { readOutbox, saveOutbox } from '../lib/workoutStore'
import { AuthGate } from './AuthGate'
import { DailyCheckCard } from './DailyCheck'

const today = dayKey(new Date())
const inDays = (n: number) => {
  const day = parseDay(today)
  day.setDate(day.getDate() + n)
  return dayKey(day)
}

const check = {
  date: today,
  sleep: 2,
  energy: 3,
  soreness: 1,
  note: null,
  verdict: 'LIGHT',
  reason: 'Hai dormito poco o male: oggi vai leggero.',
}
const planned = (id: string, kind: string, status = 'PENDING') => ({
  date: today,
  session: { id, weekday: null, time: '18:00:00', kind, routineId: null, runKind: null, notes: null },
  title: null,
  status,
  recovery: false,
  movedFrom: null,
})
const agenda = { today, items: [planned('run', 'RUN'), planned('am', 'MORNING')] }
const advice = {
  answer: 'Oggi poco.',
  verdict: 'REST',
  actions: [
    { sessionId: 'run', date: today, action: 'MOVE', to: inDays(1) },
    { sessionId: 'am', date: today, action: 'SKIP', to: null },
  ],
  costUsd: 0,
}

/** Answers by path without the query; `down` paths lose the network, and may come back. */
function backend(answers: Record<string, unknown>, down = new Set<string>()) {
  const writes: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const path = url.split('?')[0]
      const method = init?.method ?? 'GET'
      if (method !== 'GET') writes.push({ method, path, body: init?.body && JSON.parse(String(init.body)) })
      if (down.has(path)) return Promise.reject(new TypeError('offline'))
      const answer = answers[path] ?? (method === 'GET' ? [] : {})
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(answer) } as Response)
    }),
  )
  return writes
}

const show = () =>
  render(
    <MemoryRouter>
      <DailyCheckCard />
    </MemoryRouter>,
  )
const admin = () =>
  render(
    <MemoryRouter>
      <AuthGate>
        <DailyCheckCard />
      </AuthGate>
    </MemoryRouter>,
  )
const me = { email: 'a@b.it', role: 'ADMIN' }

beforeEach(() => {
  localStorage.clear()
  clearApiCache()
})
afterEach(() => vi.unstubAllGlobals())

describe('the morning check', () => {
  it('is kept on the phone without network, and the focus stays in the card', async () => {
    backend({}, new Set(['/api/week/checks', '/api/week/agenda']))
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: 'Salva' }))
    expect(screen.getByRole('alert')).toHaveTextContent('tutte e tre')
    for (const name of ['Sonno: 2 su 5', 'Energia: 3 su 5', 'Dolori muscolari: 1 su 5'])
      await user.click(screen.getByRole('button', { name }))
    await user.type(screen.getByLabelText('Nota (facoltativa)'), 'notte corta')
    await user.click(screen.getByRole('button', { name: 'Salva' }))

    expect(screen.getByText(/Salvato sul telefono/)).toBeInTheDocument()
    expect(readOutbox()[0].path).toContain(`/api/week/checks/${today}?zone=`)
    expect(readOutbox()[0].body).toMatchObject({ sleep: 2, energy: 3, soreness: 1, note: 'notte corta' })
    expect(document.activeElement).not.toBe(document.body)
    act(() => {
      saveOutbox([])
    })
  })

  it('says the verdict, and skips a session of today only after a second tap', async () => {
    const writes = backend({ '/api/week/checks': [check], '/api/week/agenda': agenda })
    const user = userEvent.setup()
    show()

    expect(await screen.findByText('Vai leggero.')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Salta: Corsa' }))
    expect(writes).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Sì, salta' }))

    expect(writes).toMatchObject([{ method: 'PUT', path: `/api/week/days/${today}/run/skip` }])
    expect(document.activeElement).not.toBe(document.body)
  })

  it('offers no skip on a normal day', async () => {
    backend({ '/api/week/checks': [{ ...check, verdict: 'NORMAL' }], '/api/week/agenda': agenda })
    show()

    expect(await screen.findByText('Giornata normale.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Salta/ })).not.toBeInTheDocument()
  })

  it('applies the proposals with one tap, and retries only what failed', async () => {
    const down = new Set([`/api/week/days/${today}/am/skip`])
    const writes = backend(
      { '/api/me': me, '/api/week/checks': [check], '/api/week/agenda': agenda, '/api/coach/today': advice },
      down,
    )
    const user = userEvent.setup()
    admin()

    await user.click(await screen.findByRole('button', { name: 'Rivedi la giornata' }))
    expect(await screen.findByText('Meglio riposare.')).toBeInTheDocument()
    expect(screen.getByText('Sposta «Corsa» a domani alle 18:00')).toBeInTheDocument()
    expect(writes).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Applica' }))

    expect(await screen.findByText(/Applicate 1 di 2/)).toBeInTheDocument()
    expect(writes[1]).toEqual({
      method: 'PUT',
      path: `/api/week/days/${today}/run/move`,
      body: { on: inDays(1), time: '18:00' },
    })
    down.clear()
    await user.click(screen.getByRole('button', { name: 'Applica' }))

    expect(await screen.findByText('Applicato.')).toBeInTheDocument()
    expect(writes).toHaveLength(4)
    expect(writes[3].path).toBe(`/api/week/days/${today}/am/skip`)
    expect(document.activeElement).not.toBe(document.body)
  })

  it('drops an answer that arrives after the card is gone', async () => {
    let answer: (value: Response) => void = () => {}
    backend({ '/api/me': me, '/api/week/checks': [check] })
    const base = fetch
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      url.startsWith('/api/coach/') ? new Promise<Response>((resolve) => (answer = resolve)) : base(url, init),
    )
    const errors = vi.spyOn(console, 'error')
    const user = userEvent.setup()
    const page = admin()

    await user.click(await screen.findByRole('button', { name: 'Rivedi la giornata' }))
    page.unmount()
    await act(async () => answer({ ok: true, status: 200, json: () => Promise.resolve(advice) } as Response))

    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })
})
