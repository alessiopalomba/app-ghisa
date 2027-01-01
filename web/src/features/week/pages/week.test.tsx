import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addDays, dayKey } from '../../../shared/model/calendar'
import { pace, withQueued } from '../../../shared/model/week'
import { queuePut, readOutbox } from '../../../shared/offline/workoutStore'
import type { AgendaItem, Session } from '../../../shared/types/types'
import { TodayPlan } from '../../../shared/ui/TodayPlan'
import { MonthCalendar } from '../../history/components/MonthCalendar'
import { RoutinesPage } from '../../routines/pages/RoutinesPage'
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
  movedFrom: null,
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

describe('the week page', () => {
  it('shows on a day the routine the next seven days give it, not the one written there', async () => {
    const weekday = ((new Date().getDay() + 6) % 7) + 1
    // A mid-week start: the rotation begins with the first routine of the week, not with today's.
    const written = session({ weekday, routineId: 'r-2' })
    backend({
      '/api/week/schedule': { sessions: [written] },
      '/api/own-routines': [
        { id: 'r-1', title: 'Spinta', sourceHevyId: null, exercises: [] },
        { id: 'r-2', title: 'Tirata', sourceHevyId: null, exercises: [] },
      ],
      '/api/week/agenda': { today, items: [item({ session: session({ weekday }) })] },
    })
    show(<WeekPage />)

    const grid = await screen.findByText(/Le schede vanno a rotazione/)
    const days = grid.parentElement!.querySelector('dl')!
    await waitFor(() => expect(within(days).getByRole('button', { name: /Spinta/ })).toBeInTheDocument())
    expect(within(days).queryByRole('button', { name: /Tirata/ })).toBeNull()
    expect(screen.getByRole('button', { name: /^Sposta: Spinta/ })).toBeInTheDocument()
  })

  const planned = { sessions: [session({ weekday: 2 })] }

  it('says it holds every week, and opens the row tapped', async () => {
    backend({
      '/api/week/schedule': planned,
      '/api/own-routines': [{ id: 'r-1', title: 'Spinta', sourceHevyId: null, exercises: [] }],
    })
    const user = userEvent.setup()
    show(<WeekPage />)

    await user.click(await screen.findByRole('button', { name: /18:00 Spinta/ }))
    expect(screen.getByText('Vale per tutte le settimane.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Martedì 18:00 · Spinta/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('lists what moved or is made up this week', async () => {
    backend({
      '/api/week/schedule': planned,
      '/api/week/agenda': {
        today,
        items: [item({ title: 'Gambe', status: 'MOVED', movedTo: addDays(today, 1) }), item({ recovery: true })],
      },
    })
    show(<WeekPage />)

    expect(await screen.findByText('«Gambe» spostata a domani.')).toBeInTheDocument()
    expect(screen.getByText('Oggi recuperi «Spinta».')).toBeInTheDocument()
  })
})

describe('today plan', () => {
  it('says the day is over, with the undo as a small link', async () => {
    backend({ '/api/week/agenda': { today, items: [item({ session: morning, title: null, status: 'DONE' })] } })
    show(<TodayPlan />)

    expect(await screen.findByText('Per oggi hai finito.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "Non l'ho fatta" })).toHaveClass('link')
  })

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

    await user.click(await screen.findByRole('button', { name: 'La salto: Routine del mattino' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Non salvato')
    await user.click(screen.getByRole('button', { name: 'Segna fatta' }))

    expect(screen.getByText('Fatta', { selector: 'p' })).toBeInTheDocument()
    expect(readOutbox()[0].path).toContain(`/api/week/morning/days/${today}`)
    await user.click(screen.getByRole('button', { name: "Non l'ho fatta" }))
    expect(readOutbox()).toEqual([])
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
  })

  it('keeps the queued morning of another account apart: read, replaced and cancelled only by its owner', async () => {
    queuePut(`morning-${today}`, 'b@example.com', `/api/week/morning/days/${today}`, { title: 'di B' })
    backend({ '/api/week/agenda': { today, items: [item({ session: morning, title: null })] } }, true)
    const user = userEvent.setup()
    show(<TodayPlan />)

    // Login off: the owner here is null, so B's entry neither counts as done nor is touched.
    await user.click(await screen.findByRole('button', { name: 'Segna fatta' }))
    expect(readOutbox().map((p) => p.owner)).toEqual(['b@example.com', null])
    await user.click(screen.getByRole('button', { name: "Non l'ho fatta" }))
    expect(readOutbox().map((p) => p.owner)).toEqual(['b@example.com'])
  })

  it('invites to set the program up when there is none', async () => {
    backend({ '/api/week/agenda': { today, items: [] } })
    show(<TodayPlan />)

    expect(await screen.findByRole('link', { name: 'Imposta la settimana' })).toHaveAttribute(
      'href',
      '/piano/settimana',
    )
  })

  it('suggests a routine, the one full button, when the week has no strength session', async () => {
    backend({
      '/api/week/agenda': { today, items: [] },
      '/api/own-routines': [{ id: 'r-9', title: 'Gambe', folder: null, sourceHevyId: null, exercises: [] }],
    })
    show(<TodayPlan />)

    const start = await screen.findByRole('link', { name: 'Inizia Gambe' })
    expect(start).toHaveClass('btn')
    expect(start).not.toHaveClass('btn-ghost')
    expect(screen.getByRole('link', { name: 'Scegli una scheda' })).toHaveAttribute('href', '/schede')
  })
})

describe('week page', () => {
  const routines = { '/api/own-routines': [{ id: 'r-1', title: 'Spinta', sourceHevyId: null, exercises: [] }] }
  const save = () => screen.getByRole('button', { name: 'Salva' })

  it('adds the routine asked for, also to a draft already open, and saves the whole week', async () => {
    localStorage.setItem(
      'ghisa.draft.week',
      JSON.stringify([
        {
          id: 'k',
          weekday: '1',
          time: '08:00',
          kind: 'REST',
          routineId: '',
          runKind: 'EASY',
          minutes: '',
          km: '',
          notes: '',
        },
      ]),
    )
    const calls = backend({ '/api/week/schedule': { sessions: [morning] }, ...routines })
    const user = userEvent.setup()
    show(<WeekPage />, '/piano/settimana?routine=r-1')

    expect(await screen.findByText('Aggiunta: controlla giorno e ora, poi Salva.')).toBeInTheDocument()
    const added = screen.getByRole('button', { name: 'Lunedì 18:00 · Spinta' })
    expect(added).toHaveFocus()
    expect(added).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Lunedì 08:00 · Riposo' })).toHaveAttribute('aria-expanded', 'false')
    await user.selectOptions(screen.getByLabelText('Giorno'), '3')
    await user.click(save())

    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    const sent = calls.find((c) => c.method === 'PUT')?.body as { sessions: Session[] }
    expect(sent.sessions).toEqual([
      expect.objectContaining({ kind: 'REST', weekday: 1 }),
      expect.objectContaining({ kind: 'ROUTINE', weekday: 3, time: '18:00', routineId: 'r-1' }),
    ])
    expect(await screen.findByText('Programma salvato.')).toBeInTheDocument()
  })

  it('guides the first use, shows the error on its session and discards on cancel', async () => {
    backend({ '/api/week/schedule': { sessions: [] } })
    const user = userEvent.setup()
    show(<WeekPage />)

    await user.click(await screen.findByRole('button', { name: 'Aggiungi il primo allenamento' }))
    await user.click(screen.getByRole('button', { name: 'Lunedì 18:00 · Scheda da scegliere' }))
    await user.click(save())
    const day = screen.getByRole('region', { name: 'Lunedì' })
    expect(within(day).getByRole('alert')).toHaveTextContent('Scegli la scheda')
    await user.selectOptions(screen.getByLabelText('Cosa'), 'RUN')
    await user.type(screen.getByLabelText('Chilometri'), '0')
    await user.click(save())
    expect(within(day).getByRole('alert')).toHaveTextContent('Chilometri')
    // «Salva» moves the focus to the wrong row at once, so it cannot take it back from Friday later.
    expect(within(day).getByRole('button', { name: /Lunedì 18:00/ })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Aggiungi a venerdì' }))
    expect(screen.getByRole('button', { name: 'Venerdì 18:00 · Scheda da scegliere' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Annulla' }))

    expect(screen.getByRole('button', { name: 'Aggiungi il primo allenamento' })).toBeInTheDocument()
  })

  it('calls the changes unsaved only once there are any, and reads only the days with something', async () => {
    backend({ '/api/week/schedule': { sessions: [morning] } })
    const user = userEvent.setup()
    show(<WeekPage />)

    await user.click(await screen.findByRole('button', { name: 'Modifica' }))
    expect(screen.queryByText('Modifiche non salvate')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Aggiungi a lunedì' }))
    expect(screen.getByText('Modifiche non salvate')).toBeInTheDocument()
    expect(screen.queryByText(/due schede di forza/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Aggiungi a lunedì' }))
    expect(screen.getByText(/ci sono due schede di forza/)).toBeInTheDocument()
    const monday = screen.getByRole('region', { name: 'Lunedì' })
    expect(within(monday).getByText('Due schede di forza in questo giorno.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Annulla' }))
    expect(screen.queryByText('Niente')).not.toBeInTheDocument()
  })
})

describe('deleting a planned routine', () => {
  it('says it leaves the program', async () => {
    backend({
      '/api/own-routines': [{ id: 'r-1', title: 'Spinta', folder: null, sourceHevyId: null, exercises: [] }],
      '/api/week/schedule': { sessions: [session({})] },
    })
    const user = userEvent.setup()
    show(<RoutinesPage />)

    await user.click(await screen.findByRole('button', { name: 'Elimina scheda' }))

    expect(screen.getByText(/È nel programma settimanale/)).toBeInTheDocument()
  })
})

describe('morning page', () => {
  it('writes the routine, then ticks it and marks it done', async () => {
    const calls = backend({ '/api/week/morning': { exercises: [] } })
    const user = userEvent.setup()
    const view = show(<MorningPage />)

    await user.click(await screen.findByRole('button', { name: 'Aggiungi un esercizio' }))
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
    // The tick is kept on the phone for the day.
    expect(Object.keys(localStorage).some((k) => k.startsWith('ghisa.draft.morning-ticks.'))).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Segna fatta' }))
    expect(screen.getByText('Fatta per oggi.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: "Non l'ho fatta" }))
    expect(screen.getByRole('button', { name: 'Segna fatta' })).toBeInTheDocument()
  })

  it('knows a routine out of the program was done, after a reload too', async () => {
    const calls = backend({
      '/api/week/morning': { exercises: [{ name: 'Gatto', sets: 1, reps: 10, seconds: null }] },
      '/api/week/morning/days': [today],
    })
    const user = userEvent.setup()
    show(<MorningPage />)

    await user.click(await screen.findByRole('button', { name: "Non l'ho fatta" }))

    expect(calls.find((c) => c.method === 'DELETE')?.path).toBe(`/api/week/morning/days/${today}`)
  })

  it('does not say done when the phone cannot keep it', async () => {
    backend({ '/api/week/morning': { exercises: [{ name: 'Gatto', sets: 1, reps: 10, seconds: null }] } })
    const user = userEvent.setup()
    show(<MorningPage />)
    await screen.findByRole('button', { name: 'Segna fatta' })
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })

    await user.click(screen.getByRole('button', { name: 'Segna fatta' }))

    expect(screen.getByRole('alert')).toHaveTextContent('non riesce a salvare')
    expect(screen.queryByText('Fatta per oggi.')).not.toBeInTheDocument()
    full.mockRestore()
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

  it('takes a double tap for one and lists what is still to send', async () => {
    backend({ '/api/week/runs': [] }, true)
    const user = userEvent.setup()
    show(<RunPage />)

    await user.type(await screen.findByLabelText('Minuti'), '20')
    await user.dblClick(screen.getByRole('button', { name: 'Salva la corsa' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(readOutbox()).toHaveLength(1)
    expect(screen.getByText('Lento · 20 min · da inviare')).toBeInTheDocument()
  })

  it('starts from the program even with an older draft', async () => {
    localStorage.setItem(
      'ghisa.draft.run',
      JSON.stringify({ from: '', date: '2020-01-01', kind: 'EASY', minutes: '', km: '', effort: '', notes: 'x' }),
    )
    backend({ '/api/week/runs': [] })
    show(<RunPage />, '/corsa?tipo=LONG&minuti=45')

    expect(await screen.findByLabelText('Minuti')).toHaveValue('45')
    expect(screen.getByLabelText('Giorno')).toHaveValue(today)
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

describe('after a «No»', () => {
  it('lists the next strength sessions, and keeps one full button', async () => {
    const missed = item({ date: addDays(today, -1), status: 'MOVED', recoverOn: today, recover: false })
    backend({
      '/api/week/agenda': { today, items: [missed, item({}), item({ date: addDays(today, 1), title: 'Gambe' })] },
    })
    show(<TodayPlan />)

    const next = await screen.findByRole('list', { name: 'I prossimi allenamenti' })
    expect(
      within(next)
        .getAllByRole('listitem')
        .map((l) => l.textContent),
    ).toEqual(['oggi: Spinta', 'domani: Gambe'])
    expect(screen.getByRole('link', { name: 'Inizia: Spinta' })).not.toHaveClass('btn-ghost')
  })

  it('says on its row that a skip did not go through', async () => {
    backend({ '/api/week/agenda': { today, items: [item({})] } }, true)
    const user = userEvent.setup()
    show(<TodayPlan />)

    await user.click(await screen.findByRole('button', { name: 'La salto: Spinta' }))

    expect(await within(screen.getByRole('listitem')).findByRole('alert')).toHaveTextContent('Non salvato')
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
