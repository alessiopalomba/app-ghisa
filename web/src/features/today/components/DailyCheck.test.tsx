import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthGate } from '../../../shared/api/AuthGate'
import { clearApiCache } from '../../../shared/hooks/useApi'
import { dayKey, parseDay } from '../../../shared/model/calendar'
import { sendWorkouts } from '../../../shared/offline/sendWorkouts'
import { queuePut, readOutbox, saveOutbox } from '../../../shared/offline/workoutStore'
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
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const rate = async (user: ReturnType<typeof userEvent.setup>) => {
  for (const name of ['Sonno: 5 su 5', 'Energia: 5 su 5', 'Dolori muscolari: 1 su 5'])
    await user.click(screen.getByRole('button', { name }))
  await user.click(screen.getByRole('button', { name: 'Salva' }))
}
/** The app left open past midnight and brought back. */
const nextDay = () => {
  vi.setSystemTime(parseDay(inDays(1)))
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

describe('the morning check', () => {
  it('is kept on the phone without network, and the focus stays in the card', async () => {
    backend({}, new Set(['/api/week/checks', '/api/week/agenda']))
    const user = userEvent.setup()
    show()

    await user.click(await screen.findByRole('button', { name: 'Salva' }))
    expect(screen.getByRole('alert')).toHaveTextContent('tutte e tre')
    for (const name of ['Sonno: 2 su 5', 'Energia: 3 su 5', 'Dolori muscolari: 1 su 5'])
      await user.click(screen.getByRole('button', { name }))
    await user.click(screen.getByRole('button', { name: 'Aggiungi nota' }))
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

  it('keeps the optional note closed until asked for, and shows an existing note', async () => {
    backend({ '/api/week/checks': [{ ...check, note: 'Notte corta' }] })
    const user = userEvent.setup()
    show()

    expect(await screen.findByText(/Notte corta/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Nota (facoltativa)')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Modifica il check' }))
    expect(screen.getByLabelText('Nota (facoltativa)')).toHaveValue('Notte corta')
  })

  it('shows last night as the phone measured it, and leaves the vote to the person', async () => {
    backend({ '/api/health/summary': { nights: [{ date: today, sleepMinutes: 425 }], weight: null } })
    show()

    expect(await screen.findByText(/7 h 5 min di sonno/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sonno: 4 su 5' })).toHaveAttribute('aria-pressed', 'false')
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

  it('does not show the ratings of yesterday as those of today', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    backend({}, new Set(['/api/week/checks', '/api/week/agenda']))
    const user = userEvent.setup()
    show()
    await screen.findByRole('button', { name: 'Salva' })
    await rate(user)
    act(() => {
      saveOutbox([])
    })
    expect(screen.getByText(/Sonno 5/)).toBeInTheDocument()

    nextDay()

    expect(screen.queryByText(/Sonno 5/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sonno: 5 su 5' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('does not apply the proposals of yesterday', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const writes = backend({
      '/api/me': me,
      '/api/week/checks': [check],
      '/api/week/agenda': agenda,
      '/api/coach/today': advice,
    })
    const user = userEvent.setup()
    admin()
    await user.click(await screen.findByRole('button', { name: 'Rivedi la giornata' }))
    await screen.findByRole('button', { name: 'Applica' })

    // Midnight passes with the page still in front: nothing has drawn it again.
    vi.setSystemTime(parseDay(inDays(1)))
    await user.click(screen.getByRole('button', { name: 'Applica' }))

    expect(screen.queryByText('Oggi poco.', { exact: false })).not.toBeInTheDocument()
    expect(writes).toHaveLength(1)
  })

  it('keeps the check just sent when reading again fails', async () => {
    const down = new Set<string>()
    backend(
      {
        '/api/me': me,
        '/api/week/checks': [check],
        [`/api/week/checks/${today}`]: { ...check, sleep: 5, energy: 5, verdict: 'NORMAL' },
      },
      down,
    )
    const user = userEvent.setup()
    const page = show()
    await user.click(await screen.findByRole('button', { name: 'Modifica il check' }))
    await rate(user)
    down.add('/api/week/checks')
    await act(() => sendWorkouts())

    expect(await screen.findByText(/Sonno 5/)).toBeInTheDocument()
    page.unmount()
    clearApiCache()
    show()
    expect(await screen.findByText(/Sonno 5/)).toBeInTheDocument()
  })
})

describe('the card around a saved check', () => {
  it('lets the change be dropped, and offers the review only once a check is saved', async () => {
    backend({ '/api/me': me, '/api/week/checks': [check] })
    const user = userEvent.setup()
    admin()
    await screen.findByRole('button', { name: 'Rivedi la giornata' })
    await user.click(screen.getByRole('button', { name: 'Modifica il check' }))
    expect(screen.queryByRole('button', { name: 'Rivedi la giornata' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Annulla' }))

    expect(screen.getByText('Vai leggero.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rivedi la giornata' })).toBeInTheDocument()
  })

  it('offers neither over an empty form', async () => {
    backend({ '/api/me': me })
    admin()

    await screen.findByRole('button', { name: 'Salva' })

    expect(screen.queryByRole('button', { name: /Annulla|Rivedi/ })).not.toBeInTheDocument()
  })

  it('brings into view what was just saved, and the answer of the coach', async () => {
    const shown: string[] = []
    Element.prototype.scrollIntoView = function (this: Element) {
      shown.push(this.className)
    }
    const sent = { ...check, sleep: 5, energy: 5 }
    backend({ '/api/me': me, '/api/week/checks': [sent], '/api/coach/today': advice })
    const user = userEvent.setup()
    admin()
    await user.click(await screen.findByRole('button', { name: 'Modifica il check' }))
    await rate(user)
    expect(shown.some((c) => c.includes('check-summary'))).toBe(true)
    act(() => {
      saveOutbox([])
    })

    await user.click(screen.getByRole('button', { name: 'Rivedi la giornata' }))

    await screen.findByText('Meglio riposare.')
    expect(shown.at(-1)).toBe('coach-advice')
  })
})

describe('a check saved again while the first one is going', () => {
  it('stays in the queue and goes too', async () => {
    const sent: unknown[] = []
    let first: (response: Response) => void = () => {}
    const ok = { ok: true, status: 200, json: () => Promise.resolve({ email: null }) } as Response
    vi.stubGlobal('fetch', (_: string, init?: RequestInit) => {
      if (init?.method !== 'PUT') return Promise.resolve(ok)
      sent.push(JSON.parse(String(init.body)).sleep)
      return sent.length === 1 ? new Promise<Response>((resolve) => (first = resolve)) : Promise.resolve(ok)
    })
    const save = (sleep: number) => queuePut('check-x', null, '/api/week/checks/x', { title: 'Check', sleep })

    save(1)
    const run = sendWorkouts()
    await vi.waitFor(() => expect(sent).toEqual([1]))
    save(2)
    first(ok)
    await run

    expect(sent).toEqual([1, 2])
    expect(readOutbox()).toEqual([])
  })
})
