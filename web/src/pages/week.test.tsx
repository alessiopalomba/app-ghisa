import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MonthCalendar } from '../components/MonthCalendar'
import { TodayPlan } from '../components/TodayPlan'
import { addDays, dayKey } from '../lib/calendar'
import type { AgendaItem, Session } from '../lib/types'
import { pace, withQueued } from '../lib/week'
import { readOutbox } from '../lib/workoutStore'
import { MorningPage } from './MorningPage'
import { RunPage } from './RunPage'
import { WeekPage } from './WeekPage'

const today = dayKey(new Date())
const session = (over: Partial<Session>): Session => ({
  id: 's-1',
  weekday: null,
  time: '18:00:00',
  kind: 'ROUTINE',
  routineId: 'r-1',
  runKind: null,
  durationSeconds: null,
  distanceMeters: null,
  notes: null,
  ...over,
})
const item = (over: Partial<AgendaItem>): AgendaItem => ({
  date: today,
  session: session({}),
  title: 'Spinta',
  status: 'PENDING',
  movedTo: null,
  recovery: false,
  recoverOn: null,
  recover: null,
  ...over,
})
const morning = session({ id: 's-2', kind: 'MORNING', routineId: null, time: '07:00:00' })

interface Call {
  method: string
  path: string
  body: unknown
}

/** Answers by path without the query; writes succeed, or the network is down. */
function backend(answers: Record<string, unknown>, offline = false) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const path = url.split('?')[0]
      const method = init?.method ?? 'GET'
      calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined })
      if (method !== 'GET' && offline) return Promise.reject(new TypeError('offline'))
      const answer = method === 'GET' ? (answers[path] ?? []) : {}
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(answer) } as Response)
    }),
  )
  return calls
}

const show = (page: React.ReactNode, at = '/') => render(<MemoryRouter initialEntries={[at]}>{page}</MemoryRouter>)

afterEach(() => vi.unstubAllGlobals())

describe('today plan', () => {
  it('lists the day in order of time, says what slid and starts it', async () => {
    const tomorrow = addDays(today, 1)
    backend({
      '/api/week/agenda': {
        today,
        items: [
          item({ date: addDays(today, -1), title: 'Gambe', status: 'MOVED', movedTo: tomorrow }),
          item({ session: morning, title: null }),
          item({}),
        ],
      },
    })
    show(<TodayPlan />)

    expect(await screen.findByText('«Gambe» spostata a domani.')).toBeInTheDocument()
    const rows = screen.getAllByRole('listitem')
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual(['Routine del mattino', 'Spinta'])
    expect(screen.getByRole('link', { name: 'Inizia: Spinta' })).toHaveAttribute('href', '/allenati/r-1')
  })

  it('asks whether a missed session can be made up, and lets the answer change', async () => {
    const recoverOn = addDays(today, 1)
    const missed = item({ date: addDays(today, -1), status: 'MOVED', recoverOn })
    const calls = backend({ '/api/week/agenda': { today, items: [missed] } })
    const user = userEvent.setup()
    const view = show(<TodayPlan />)

    expect(await screen.findByText('Riesci a recuperare domani?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sì, la recupero domani' }))
    expect(calls.find((c) => c.method === 'PUT')).toEqual({
      method: 'PUT',
      path: `/api/week/days/${missed.date}/s-1/recovery`,
      body: { on: recoverOn },
    })

    view.unmount()
    const again = backend({ '/api/week/agenda': { today, items: [{ ...missed, recover: true }] } })
    show(<TodayPlan />)
    await user.click(await screen.findByRole('button', { name: 'Cambia: non la recupero' }))
    expect(again.find((c) => c.method === 'PUT')?.body).toEqual({ on: null })
  })

  it('marks the morning done with one tap even without network, and skips a session', async () => {
    const calls = backend({ '/api/week/agenda': { today, items: [item({ session: morning, title: null })] } }, true)
    const user = userEvent.setup()
    show(<TodayPlan />)

    await user.click(await screen.findByRole('button', { name: 'Salto: Routine del mattino' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non salvato')
    await user.click(screen.getByRole('button', { name: 'Fatta' }))

    expect(screen.getByText('Fatta', { selector: 'p' })).toBeInTheDocument()
    expect(readOutbox()[0].path).toContain(`/api/week/morning/days/${today}`)
    await user.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(readOutbox()).toEqual([])
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
  })

  it('invites to set the program up when there is none', async () => {
    backend({ '/api/week/agenda': { today, items: [] } })
    show(<TodayPlan />)

    expect(await screen.findByRole('link', { name: 'Imposta il programma settimanale' })).toBeInTheDocument()
  })
})

describe('week page', () => {
  it('reads the program, adds the routine asked for and saves the whole of it', async () => {
    const calls = backend({
      '/api/week/schedule': { sessions: [morning] },
      '/api/own-routines': [{ id: 'r-1', title: 'Spinta', sourceHevyId: null, exercises: [] }],
    })
    const user = userEvent.setup()
    show(<WeekPage />, '/piano/settimana?routine=r-1')

    await user.selectOptions(await screen.findByDisplayValue('Lunedì'), '3')
    await user.click(screen.getByRole('button', { name: 'Salva' }))

    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    const sent = calls.find((c) => c.method === 'PUT')?.body as { sessions: Session[] }
    expect(sent.sessions).toEqual([
      expect.objectContaining({ kind: 'MORNING', weekday: null, time: '07:00' }),
      expect.objectContaining({ kind: 'ROUTINE', weekday: 3, time: '18:00', routineId: 'r-1' }),
    ])
    expect(await screen.findByText('Programma salvato.')).toBeInTheDocument()
  })

  it('refuses a strength session without a routine and discards on cancel', async () => {
    backend({ '/api/week/schedule': { sessions: [] } })
    const user = userEvent.setup()
    show(<WeekPage />)

    await user.click(await screen.findByRole('button', { name: 'Modifica' }))
    await user.click(screen.getByRole('button', { name: 'Aggiungi una sessione' }))
    await user.click(screen.getByRole('button', { name: 'Salva' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Scegli la scheda')
    await user.selectOptions(screen.getByLabelText('Cosa'), 'RUN')
    await user.type(screen.getByLabelText('Chilometri'), '0')
    await user.click(screen.getByRole('button', { name: 'Salva' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Chilometri')
    await user.click(screen.getByRole('button', { name: 'Annulla' }))

    expect(screen.getByRole('button', { name: 'Modifica' })).toBeInTheDocument()
  })
})

describe('morning page', () => {
  it('writes the routine, then ticks it and marks it done', async () => {
    const calls = backend({ '/api/week/morning': { exercises: [] } })
    const user = userEvent.setup()
    const view = show(<MorningPage />)

    await user.click(await screen.findByRole('button', { name: 'Modifica' }))
    await user.type(screen.getByLabelText('Esercizio'), 'Plank')
    await user.selectOptions(screen.getByLabelText('Si conta in'), 'seconds')
    await user.click(screen.getByRole('button', { name: 'Salva' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Secondi')
    await user.type(screen.getByLabelText('Quanti secondi'), '30')
    await user.click(screen.getByRole('button', { name: 'Salva' }))
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
      exercises: [{ name: 'Plank', sets: 1, reps: null, seconds: 30 }],
    })

    view.unmount()
    backend({ '/api/week/morning': { exercises: [{ name: 'Gatto', sets: 2, reps: 10, seconds: null }] } }, true)
    show(<MorningPage />)
    const exercise = await screen.findByRole('button', { name: /Gatto/ })
    await user.click(exercise)
    expect(exercise).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Segna come fatta' }))
    expect(screen.getByText('Fatta per oggi.')).toBeInTheDocument()
  })
})

describe('run page', () => {
  it('keeps the run on the phone without network, with the pace shown while typing', async () => {
    backend({ '/api/week/runs': [] }, true)
    const user = userEvent.setup()
    show(<RunPage />, '/corsa?tipo=LONG&km=5')

    await user.type(await screen.findByLabelText('Minuti'), '30')
    expect(screen.getByText('Passo: 6:00 /km')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salva la corsa' }))

    expect(screen.getByText('Corsa salvata.')).toBeInTheDocument()
    expect(readOutbox()[0].body).toMatchObject({ kind: 'LONG', distanceMeters: 5000, durationSeconds: 1800 })
  })

  it('asks for a duration or a distance, and lists the runs', async () => {
    backend({
      '/api/week/runs': [
        {
          id: 'x',
          date: today,
          kind: 'EASY',
          durationSeconds: 1500,
          distanceMeters: 5000,
          effort: 4,
          notes: 'bene',
        },
      ],
    })
    const user = userEvent.setup()
    show(<RunPage />)

    await user.click(screen.getByRole('button', { name: 'Salva la corsa' }))
    expect(screen.getByRole('alert')).toHaveTextContent('minuti o quanti chilometri')
    expect(await screen.findByText(/5:00 \/km · sforzo 4 · bene/)).toBeInTheDocument()
  })
})

describe('calendar', () => {
  it('shows what is planned on the day and what was skipped', async () => {
    backend({
      '/api/week/agenda': { today, items: [item({ status: 'SKIPPED' })] },
      '/api/week/runs': [{ id: 'x', date: today, kind: 'EASY', durationSeconds: 600, distanceMeters: null }],
    })
    show(<MonthCalendar />)

    const detail = (await screen.findByRole('heading', { name: 'In programma' })).parentElement!
    expect(within(detail).getByText('· saltata')).toBeInTheDocument()
    expect(within(detail).getByText('· Lento · 10 min')).toBeInTheDocument()
  })
})

describe('week helpers', () => {
  it('counts what still waits on the phone as done', () => {
    const run = item({ session: session({ id: 'r', kind: 'RUN', routineId: null }), title: null })
    const items = withQueued(
      [run, item({})],
      [
        { id: 'a', owner: null, path: '/api/week/runs/a?zone=x', body: { date: today } as never },
        { id: 'b', owner: null, body: { startTime: new Date().toISOString(), routineId: 'r-1' } as never },
      ],
    )

    expect(items.map((i) => i.status)).toEqual(['DONE', 'DONE'])
    expect(pace(null, 1000)).toBeNull()
  })
})
