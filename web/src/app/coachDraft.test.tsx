import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MorningPage } from '../features/week/pages/MorningPage'
import { RunPage } from '../features/week/pages/RunPage'
import { AuthGate } from '../shared/api/AuthGate'
import { dayKey } from '../shared/model/calendar'

const morningAdvice = {
  answer: 'Due minuti di mobilità.',
  exercises: [{ name: 'Gatto', sets: 1, reps: 10, seconds: null }],
  costUsd: 0,
}
const runAdvice = {
  answer: 'Domattina, lento.',
  rest: false,
  kind: 'LONG',
  durationSeconds: 1800,
  distanceMeters: 5500,
  costUsd: 0,
}

/** Answers by path without the query; `down` paths lose the network. */
function backend(answers: Record<string, unknown>, down: string[] = []) {
  const calls: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const path = url.split('?')[0]
      const method = init?.method ?? 'GET'
      calls.push({
        method,
        path,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      })
      if (down.includes(path)) return Promise.reject(new TypeError('offline'))
      const answer = answers[path] ?? (method === 'GET' ? [] : {})
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(answer),
      } as Response)
    }),
  )
  return calls
}

const show = (page: React.ReactNode) => render(<MemoryRouter>{page}</MemoryRouter>)
const ask = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: /^Proponi una (routine|corsa)$/ }))

afterEach(() => vi.unstubAllGlobals())

describe('the coach on the morning routine', () => {
  const routine = {
    exercises: [{ name: 'Plank', sets: 2, reps: null, seconds: 30 }],
  }

  it('opens the form with the draft, and saves nothing', async () => {
    const calls = backend({
      '/api/week/morning': routine,
      '/api/coach/morning': morningAdvice,
    })
    const user = userEvent.setup()
    show(<MorningPage />)
    await screen.findByRole('button', { name: 'Modifica' })

    await user.type(screen.getByLabelText('Richiesta per il coach (facoltativa)'), 'ho fretta')
    await ask(user)

    expect(await screen.findByDisplayValue('Gatto')).toBeInTheDocument()
    expect(screen.getByText(/Proposta inserita nel modulo/)).toBeInTheDocument()
    expect(screen.getByText(/non sono un medico/)).toBeInTheDocument()
    expect(calls.filter((c) => c.method !== 'GET')).toEqual([
      {
        method: 'POST',
        path: '/api/coach/morning',
        body: { request: 'ho fretta' },
      },
    ])
  })

  it('keeps the keyboard on the answer, above the form it opened', async () => {
    const scrolled: Element[] = []
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this)
    }
    backend({ '/api/week/morning': routine, '/api/coach/morning': morningAdvice })
    const user = userEvent.setup()
    show(<MorningPage />)
    await screen.findByRole('button', { name: 'Modifica' })

    screen.getByRole('button', { name: 'Proponi una routine' }).focus()
    await user.keyboard('{Enter}')
    await screen.findByDisplayValue('Gatto')

    const answer = screen.getByRole('region', { name: 'Risposta del coach' })
    await waitFor(() => expect(answer).toHaveFocus())
    expect(scrolled.at(-1)).toBe(answer)
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  it('replaces what was typed only when told to', async () => {
    backend({
      '/api/week/morning': routine,
      '/api/coach/morning': morningAdvice,
    })
    const user = userEvent.setup()
    show(<MorningPage />)
    await user.click(await screen.findByRole('button', { name: 'Modifica' }))
    const name = screen.getByLabelText('Esercizio')
    await user.clear(name)
    await user.type(name, 'Mio')

    await ask(user)

    const use = await screen.findByRole('button', { name: 'Usa la proposta' })
    expect(screen.getByDisplayValue('Mio')).toBeInTheDocument()
    // The buttons come first: a long answer must not push them off the screen.
    expect(use.compareDocumentPosition(screen.getByText(morningAdvice.answer))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    await user.click(use)
    expect(screen.getByDisplayValue('Gatto')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Risposta del coach' })).toHaveFocus()
  })

  it('leaves the form as it is with no exercises or without network', async () => {
    backend({
      '/api/week/morning': routine,
      '/api/coach/morning': { ...morningAdvice, exercises: [] },
    })
    const user = userEvent.setup()
    show(<MorningPage />)
    await user.click(await screen.findByRole('button', { name: 'Modifica' }))

    await ask(user)
    await screen.findByText(morningAdvice.answer)
    expect(screen.getByDisplayValue('Plank')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Usa la proposta' })).not.toBeInTheDocument()

    backend({}, ['/api/coach/morning'])
    await ask(user)
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeInTheDocument()
    expect(screen.getByDisplayValue('Plank')).toBeInTheDocument()
  })
})

describe('the coach on a run', () => {
  const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name)

  it('fills the day, the kind, the minutes and the kilometres', async () => {
    backend({ '/api/coach/run': runAdvice })
    const user = userEvent.setup()
    show(<RunPage />)

    await ask(user)

    await screen.findByText(runAdvice.answer)
    expect(field('Giorno').value).toBe(dayKey(new Date()))
    expect(field('Tipo').value).toBe('LONG')
    expect(field('Minuti').value).toBe('30')
    expect(field('Chilometri').value).toBe('5,5')
  })

  it('keeps what was typed until «Usa la proposta»', async () => {
    backend({ '/api/coach/run': runAdvice })
    const user = userEvent.setup()
    show(<RunPage />)
    await user.type(field('Minuti'), '12')

    await ask(user)

    const use = await screen.findByRole('button', { name: 'Usa la proposta' })
    expect(field('Minuti').value).toBe('12')
    await user.click(use)
    expect(field('Minuti').value).toBe('30')
  })

  it('says to rest and skips the run planned today with one tap', async () => {
    const planned = {
      date: dayKey(new Date()),
      session: { id: 's-1', kind: 'RUN', time: '07:00:00', routineId: null },
      status: 'PENDING',
    }
    const calls = backend({
      '/api/week/agenda': { today: planned.date, items: [planned] },
      '/api/coach/run': {
        ...runAdvice,
        rest: true,
        kind: null,
        durationSeconds: null,
        distanceMeters: null,
      },
    })
    const user = userEvent.setup()
    show(<RunPage />)

    await ask(user)
    const answer = await screen.findByRole('region', {
      name: 'Risposta del coach',
    })
    await user.click(
      await within(answer).findByRole('button', {
        name: 'Salta la corsa di oggi',
      }),
    )

    expect(await screen.findByText(/Corsa di oggi saltata/)).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PUT')?.path).toBe(`/api/week/days/${planned.date}/s-1/skip`)
    expect(field('Minuti').value).toBe('')
  })

  it('asks before replacing a draft kept from another start', async () => {
    backend({ '/api/coach/run': runAdvice })
    const user = userEvent.setup()
    const first = show(<RunPage />)
    await user.type(field('Minuti'), '12')
    first.unmount()

    render(
      <MemoryRouter initialEntries={['/corsa?tipo=TEMPO']}>
        <RunPage />
      </MemoryRouter>,
    )
    await ask(user)

    expect(await screen.findByRole('button', { name: 'Usa la proposta' })).toBeInTheDocument()
    expect(localStorage.getItem('ghisa.draft.run')).toContain('"minutes":"12"')
  })

  it('drops an answer that arrives after the page was left', async () => {
    let answer = (_: Response) => {}
    vi.stubGlobal(
      'fetch',
      vi.fn((_: string, init?: RequestInit) =>
        init?.method === 'POST'
          ? new Promise<Response>((resolve) => {
              answer = resolve
            })
          : Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([]) } as Response),
      ),
    )
    const user = userEvent.setup()
    const first = show(<RunPage />)
    await ask(user)
    first.unmount()
    show(<RunPage />)
    await user.type(field('Minuti'), '12')

    await act(async () => {
      answer({ ok: true, status: 200, json: () => Promise.resolve(runAdvice) } as Response)
    })

    expect(field('Minuti').value).toBe('12')
    expect(localStorage.getItem('ghisa.draft.run')).toContain('"minutes":"12"')
  })

  it('is not there for who is not the administrator', async () => {
    backend({
      '/api/me': { login: true, role: 'USER', email: 'u@example.com' },
    })
    show(
      <AuthGate>
        <RunPage />
      </AuthGate>,
    )

    await screen.findByRole('button', { name: 'Salva la corsa' })
    expect(screen.queryByRole('button', { name: /^Proponi/ })).not.toBeInTheDocument()
  })
})
