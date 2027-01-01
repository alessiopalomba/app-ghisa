import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WeekStrip } from '../../features/today/components/WeekStrip'
import { clearApiCache } from '../hooks/useApi'
import type { Plan } from '../types/types'
import { Suggestion } from './TodayCard'

const iso = (offsetDays: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
// A 4-week phase that started today.
const phase = (over: object) => ({
  id: 'f-1',
  position: 0,
  kind: 'ACCUMULATION',
  name: 'Volume',
  weeks: 4,
  notes: null,
  startsOn: iso(0),
  endsOn: iso(27),
  state: 'CURRENT',
  daysLeft: 27,
  routineIds: ['r-1', 'r-2'],
  ...over,
})
const plan = (phases: object[]) =>
  ({
    id: 'p-1',
    name: 'Anno',
    goal: null,
    daysPerWeek: 4,
    startsOn: '2026-12-01',
    endsOn: '2099-12-28',
    status: 'ACTIVE',
    phases,
  }) as Plan
const routines = [
  { id: 'r-1', title: 'Upper A', folder: null, sourceHevyId: null, exercises: [] },
  { id: 'r-2', title: 'Lower', folder: null, sourceHevyId: null, exercises: [] },
]
const workouts = [{ id: 'w-1', title: 'Upper A', routineId: 'r-1', startTime: '2026-12-20T10:00:00Z' }]

function backend(active: Plan | null) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const answer =
        url === '/api/plans/active'
          ? (active ?? { message: 'No' })
          : url === '/api/own-routines'
            ? routines
            : url === '/api/workouts'
              ? workouts
              : []
      const ok = url !== '/api/plans/active' || active != null
      return Promise.resolve({ ok, status: ok ? 200 : 404, json: () => Promise.resolve(answer) } as Response)
    }),
  )
}

afterEach(() => vi.unstubAllGlobals())

const show = () =>
  render(
    <MemoryRouter>
      <Suggestion primary />
      <WeekStrip />
    </MemoryRouter>,
  )

describe('today suggestion', () => {
  it('invites the administrator too to make the first routine', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('[]'))),
    )
    render(
      <MemoryRouter>
        <Suggestion primary />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('link', { name: 'Prepara tutto' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Crea una scheda a mano' })).toHaveAttribute('href', '/schede/mie/nuova')
  })

  it('says the phase in one line and offers its routine done longest ago', async () => {
    backend(plan([phase({})]))
    show()

    expect(await screen.findByText('Volume · settimana 1 di 4')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Inizia Lower' })).toHaveAttribute('href', '/allenati/r-2')
  })

  it('without a plan offers a routine all the same, and the week invites to create one', async () => {
    backend(null)
    show()

    expect(await screen.findByRole('link', { name: 'Inizia Lower' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Crea il piano' })).toHaveAttribute('href', '/piano')
  })

  it('invites to create the routines of a phase that has none', async () => {
    backend(plan([phase({ routineIds: [] })]))
    show()

    expect(await screen.findByText('La fase «Volume» non ha ancora schede.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Crea le schede' })).toHaveAttribute(
      'href',
      '/schede/programma?plan=p-1&phase=f-1',
    )
  })

  it('says when a phase starts later, and when its weeks are over', async () => {
    backend(plan([phase({ state: 'UPCOMING', startsOn: '2099-01-05' })]))
    const first = show()
    expect(await screen.findByText(/Volume: parte il/)).toBeInTheDocument()
    first.unmount()
    clearApiCache()

    backend(plan([phase({ state: 'DUE', daysLeft: -3 })]))
    show()
    expect(await screen.findByText('Volume: le settimane previste sono finite')).toBeInTheDocument()
  })

  it('when the plan is over, or the answer is not a plan, still offers a workout', async () => {
    backend(plan([phase({ state: 'ENDED' })]))
    const over = show()
    expect(await screen.findByRole('link', { name: 'Inizia Lower' })).toBeInTheDocument()
    over.unmount()
    clearApiCache()

    backend({} as Plan)
    show()
    expect(await screen.findByRole('link', { name: 'Inizia Lower' })).toBeInTheDocument()
  })
})

describe('routines not imported yet', () => {
  it('still starts the Hevy routine of the phase', async () => {
    const pending = {
      count: 1,
      routines: [{ id: 'h-1', title: 'Gambe di Hevy', folderId: null, exercises: [] }],
      referenced: ['h-1'],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const answer =
          url === '/api/plans/active'
            ? plan([phase({ routineIds: ['h-1'] })])
            : url === '/api/own-routines/pending'
              ? pending
              : []
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(answer) } as Response)
      }),
    )
    clearApiCache()
    show()

    expect(await screen.findByRole('link', { name: 'Inizia Gambe di Hevy' })).toHaveAttribute('href', '/allenati/h-1')
  })
})
