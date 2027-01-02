import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChatPage, INJURY_STARTERS, STARTERS } from '../../features/coach/pages/ChatPage'
import { AuthGate } from '../../shared/api/AuthGate'
import { addDays, dayKey } from '../../shared/model/calendar'
import { dayName } from '../../shared/model/week'
import { clearFinished, clearWorkouts, readActive, saveFinished } from '../../shared/offline/workoutStore'
import { TodayPlan } from '../../shared/ui/TodayPlan'
import { App } from '../App'
import { SummaryPage } from './SummaryPage'

const today = dayKey(new Date())
const later = addDays(today, 2)
const planned = {
  date: later,
  session: { id: 's-1', weekday: null, time: '18:00:00', kind: 'ROUTINE', routineId: 'r-2' },
  title: 'Tirata',
  status: 'PENDING',
  movedTo: null,
  recovery: false,
  recoverOn: null,
  recover: null,
  movedFrom: null,
}
const set = { type: 'normal', weightKg: 40, reps: 8 }
const routine = {
  id: 'r-1',
  title: 'Spinta',
  updatedAt: '',
  exercises: [
    { templateId: 'T1', title: 'Bench Press', supersetId: null, restSeconds: 90, notes: [], sets: [set, set] },
  ],
}

/** An invented backend; `offline`: writes do not get through. */
function backend(answers: Record<string, unknown>, offline = false) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT' && offline) return Promise.reject(new TypeError('offline'))
      return Promise.resolve(new Response(JSON.stringify(answers[url.split('?')[0]] ?? [])))
    }),
  )
}

afterEach(() => {
  clearWorkouts()
  vi.unstubAllGlobals()
})

it('shows the workout before the daily check on Oggi', async () => {
  backend({ '/api/week/agenda': { today, items: [] }, '/api/week/checks': [] })
  render(
    <MemoryRouter>
      <SummaryPage />
    </MemoryRouter>,
  )

  const workout = await screen.findByRole('heading', { name: 'Cosa fai oggi' })
  const check = await screen.findByRole('heading', { name: 'Come stai oggi?' })
  expect(workout.compareDocumentPosition(check) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

describe('a day without training', () => {
  const show = () =>
    render(
      <MemoryRouter>
        <TodayPlan />
      </MemoryRouter>,
    )

  it('says when the next workout is', async () => {
    backend({ '/api/week/agenda': { today, items: [planned] } })
    show()

    expect(await screen.findByText("Oggi non c'è niente in programma.")).toBeInTheDocument()
    expect(screen.getByText(`Prossimo allenamento: ${dayName(later)}, «Tirata».`)).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Inizia ora «Tirata»' })).toHaveAttribute('href', '/allenati/r-2')
  })

  it('does not offer a routine without a title', async () => {
    backend({ '/api/week/agenda': { today, items: [{ ...planned, title: null }] } })
    show()
    await screen.findByText("Oggi non c'è niente in programma.")
    expect(screen.queryByRole('link', { name: /Inizia ora/ })).toBeNull()
  })

  it('without a program leads to «Prepara tutto»', async () => {
    backend({ '/api/week/agenda': { today, items: [] } })
    show()

    expect(await screen.findByRole('link', { name: 'Prepara tutto' })).toHaveAttribute('href', '/guida/allenamento')
    expect(screen.queryByText(/Prossimo allenamento/)).toBeNull()
  })

  it('puts session actions behind an accessible disclosure and announces a failed skip', async () => {
    backend(
      {
        '/api/week/agenda': {
          today,
          items: [{ ...planned, date: today, session: { ...planned.session, id: 'today-run', kind: 'RUN' } }],
        },
      },
      true,
    )
    const user = userEvent.setup()
    show()

    const menu = (await screen.findByText('⋯')).closest('summary')!
    expect(menu).toHaveAttribute('aria-label', '⋯ Altre azioni per Corsa')
    await user.click(menu)
    await user.click(screen.getByRole('button', { name: 'La salto: Corsa' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Non salvato.')
    expect(menu?.parentElement).toHaveAttribute('open')
  })
})

describe('after a workout', () => {
  const finish = async (role: string, offline: boolean, next = planned) => {
    backend(
      {
        '/api/me': { login: true, email: 'a@example.com', name: 'A', role },
        '/api/routines/r-1': routine,
        '/api/exercise-templates': [{ id: 'T1', title: 'Bench Press', type: 'weight_reps' }],
        '/api/week/agenda': { today, items: [next] },
        '/api/account/data': { empty: false },
      },
      offline,
    )
    render(
      <MemoryRouter initialEntries={['/allenati/r-1']}>
        <AuthGate>
          <App />
        </AuthGate>
      </MemoryRouter>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Serie 1 fatta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Termina allenamento' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, termina' }))
    await screen.findByRole('heading', { name: 'Ben fatto!' })
  }

  it('without network says it is kept on the phone, what was done and what comes next', async () => {
    await finish('USER', true)

    expect(screen.getByText('1 serie, 1 esercizio')).toBeInTheDocument()
    expect(screen.getByText('Salvato sul telefono')).toBeInTheDocument()
    expect(await screen.findByText(`Prossimo: ${dayName(later)}, Tirata`)).toBeInTheDocument()
    // Said once: neither by the send status nor by «Cosa fai oggi».
    expect(screen.queryByText(/da inviare/)).toBeNull()
    expect(screen.queryByText(/Prossimo allenamento/)).toBeNull()
    expect(screen.queryByRole('link', { name: "Chiedi al coach com'è andata" })).toBeNull()
    expect(screen.queryByRole('link', { name: /Inizia ora/ })).toBeNull()
    expect(document.activeElement).not.toBe(document.body)
  })

  it('finishes and shows the card when the phone cannot keep its summary', async () => {
    const setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'ghisa.finished') throw new Error('storage full')
      return setItem.call(this, key, value)
    })
    await finish('USER', true)
    expect(screen.getByRole('heading', { name: 'Ben fatto!' })).toBeInTheDocument()
    vi.restoreAllMocks()
  })

  it('keeps the workout on screen when the phone cannot queue it', async () => {
    const setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'ghisa.outbox') throw new Error('storage full')
      return setItem.call(this, key, value)
    })
    await expect(finish('USER', true)).rejects.toThrow()
    expect(screen.queryByRole('heading', { name: 'Ben fatto!' })).toBeNull()
    expect(readActive()?.exercises[0].sets.some((s) => s.completedAt)).toBe(true)
    vi.restoreAllMocks()
  })

  it('without network does not give as next the routine just done', async () => {
    await finish('USER', true, { ...planned, session: { ...planned.session, routineId: 'r-1' }, title: 'Spinta' })

    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText(/Prossimo/)).toBeNull()
  })

  it('once sent points the administrator to the debrief, and says it once', async () => {
    await finish('ADMIN', false)

    const link = await screen.findByRole('link', { name: "Chiedi al coach com'è andata" })
    expect(link.getAttribute('href')).toMatch(/^\/allenamenti\/[0-9a-f-]{36}$/)
    expect(screen.queryByText('Salvato sul telefono')).toBeNull()
    expect(screen.queryByText('Allenamento inviato.')).toBeNull()
  })
})

describe('the card of a workout', () => {
  const finished = { id: 'w-1', title: 'Spinta', sets: 1, exercises: 1, day: today }

  it('survives leaving Oggi and returning, and a remount', async () => {
    backend({
      '/api/me': { login: true, email: null, name: null, role: null },
      '/api/week/agenda': { today, items: [] },
    })
    saveFinished(finished, null)
    const first = render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <Link to="/altro">Altro</Link>
                <SummaryPage />
              </>
            }
          />
          <Route path="/altro" element={<Link to="/">Oggi</Link>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByRole('heading', { name: 'Ben fatto!' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Altro' }))
    await userEvent.click(screen.getByRole('link', { name: 'Oggi' }))
    expect(await screen.findByRole('heading', { name: 'Ben fatto!' })).toBeInTheDocument()
    first.unmount()
    render(
      <MemoryRouter initialEntries={['/']}>
        <SummaryPage />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('heading', { name: 'Ben fatto!' })).toBeInTheDocument()
    expect(screen.queryByText("Oggi non c'è niente in programma.")).toBeNull()
  })

  it('shows it only to its owner', async () => {
    backend({
      '/api/me': { login: true, email: 'b@example.com', name: 'B', role: 'USER' },
      '/api/week/agenda': { today, items: [] },
    })
    saveFinished(finished, 'a@example.com')
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthGate>
          <App />
        </AuthGate>
      </MemoryRouter>,
    )
    await screen.findByRole('heading', { name: 'Oggi' })
    expect(screen.queryByRole('heading', { name: 'Ben fatto!' })).toBeNull()
  })

  it('clears it when its workout is deleted', () => {
    saveFinished(finished, null)
    clearFinished('w-1', null)
    expect(localStorage.getItem('ghisa.finished')).toBeNull()
  })

  it('does not come back on another day', async () => {
    backend({})
    saveFinished({ ...finished, day: addDays(today, -1) }, null)
    render(
      <MemoryRouter initialEntries={['/']}>
        <SummaryPage />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'Oggi' })
    expect(screen.queryByRole('heading', { name: 'Ben fatto!' })).toBeNull()
  })
})

describe('what «Oggi» says about moved sessions', () => {
  const show = (items: unknown[]) => {
    backend({ '/api/week/agenda': { today, items } })
    render(
      <MemoryRouter>
        <TodayPlan />
      </MemoryRouter>,
    )
  }
  const moved = (to: string) => ({ ...planned, date: addDays(today, -1), status: 'MOVED', movedTo: to })

  it('says the day of a moved routine once', async () => {
    show([moved(later), planned])

    expect(await screen.findByText(`«Tirata» spostata a ${dayName(later)}.`)).toBeInTheDocument()
    expect(screen.queryByText(/Prossimo allenamento/)).toBeNull()
    expect(screen.getByRole('link', { name: 'Inizia ora «Tirata»' })).toBeInTheDocument()
  })

  it('says nothing of one done today', async () => {
    show([moved(today), { ...planned, date: today, status: 'DONE' }])

    expect(await screen.findByText('Per oggi hai finito.')).toBeInTheDocument()
    expect(screen.queryByText(/spostata/)).toBeNull()
  })

  it('offers «Prepara tutto» when strength sessions are only in the past', async () => {
    show([{ ...planned, date: addDays(today, -7), status: 'DONE' }])

    expect(await screen.findByRole('link', { name: 'Prepara tutto' })).toBeInTheDocument()
  })
})

describe('suggested questions', () => {
  const show = (injuries: unknown[]) => {
    backend({ '/api/injuries': injuries, '/api/conversations': [] })
    render(
      <MemoryRouter>
        <ChatPage />
      </MemoryRouter>,
    )
  }

  it('leave injuries out when none is open', async () => {
    show([{ status: 'RESOLVED' }])

    expect(await screen.findByRole('button', { name: STARTERS[0] })).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('button', { name: /infortunio/ })).toBeNull()
  })

  it('ask about the injury while one is open', async () => {
    show([{ status: 'RECOVERING' }])

    expect(await screen.findByRole('button', { name: INJURY_STARTERS[0] })).toBeInTheDocument()
  })
})
