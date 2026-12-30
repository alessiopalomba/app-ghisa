import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Plan } from '../lib/types'
import { clearApiCache } from '../lib/useApi'
import { TodayCard } from './TodayCard'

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
  { id: 'r-1', title: 'Upper A', folderId: null, exercises: [] },
  { id: 'r-2', title: 'Lower', folderId: null, exercises: [] },
]
const workouts = [{ id: 'w-1', title: 'Upper A', routineId: 'r-1', startTime: '2026-12-20T10:00:00Z' }]

function backend(active: Plan | null) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const answer =
        url === '/api/plans/active'
          ? (active ?? { message: 'No' })
          : url === '/api/routines'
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

describe('today card', () => {
  it('shows the phase, its progress and the routine done longest ago', async () => {
    backend(plan([phase({})]))
    render(
      <MemoryRouter>
        <TodayCard />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Volume')).toBeInTheDocument()
    expect(screen.getByText(/Settimana 1 di 4 · restano 27 giorni/)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Avanzamento della fase' })).toBeInTheDocument()
    expect(await screen.findByText('Lower')).toBeInTheDocument()
  })

  it('invites to create the plan when there is none', async () => {
    backend(null)
    render(
      <MemoryRouter>
        <TodayCard />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('link', { name: 'Crea il piano' })).toHaveAttribute('href', '/piano')
  })

  it('invites to create the routines of a phase that has none', async () => {
    backend(plan([phase({ routineIds: [] })]))
    render(
      <MemoryRouter>
        <TodayCard />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Questa fase non ha ancora schede.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Crea le schede' })).toHaveAttribute(
      'href',
      '/schede/programma?plan=p-1&phase=f-1',
    )
  })

  it('says when a phase starts later, and when its weeks are over', async () => {
    backend(plan([phase({ state: 'UPCOMING', startsOn: '2099-01-05' })]))
    const first = render(
      <MemoryRouter>
        <TodayCard />
      </MemoryRouter>,
    )
    expect(await screen.findByText(/Parte il/)).toBeInTheDocument()
    first.unmount()

    backend(plan([phase({ state: 'DUE', daysLeft: -3 })]))
    render(
      <MemoryRouter>
        <TodayCard />
      </MemoryRouter>,
    )
    expect(await screen.findByText(/le settimane previste sono finite/)).toBeInTheDocument()
  })

  it('when the plan is over still offers a workout; an answer that is not a plan shows nothing', async () => {
    backend(plan([phase({ state: 'ENDED' })]))
    const over = render(
      <MemoryRouter>
        <TodayCard />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('link', { name: 'Inizia Lower' })).toBeInTheDocument()
    over.unmount()
    clearApiCache()

    backend({} as Plan)
    const { container } = render(
      <MemoryRouter>
        <TodayCard />
      </MemoryRouter>,
    )
    await new Promise((r) => setTimeout(r, 30))
    expect(container).toBeEmptyDOMElement()
  })
})

describe('starting from today', () => {
  it('offers the routine done longest ago, with or without a plan', async () => {
    backend(null)
    const first = render(
      <MemoryRouter>
        <TodayCard />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('link', { name: 'Inizia Lower' })).toHaveAttribute('href', '/allenati/r-2')
    first.unmount()

    backend(plan([phase({})]))
    render(
      <MemoryRouter>
        <TodayCard />
      </MemoryRouter>,
    )
    expect(await screen.findByRole('link', { name: 'Inizia Lower' })).toBeInTheDocument()
  })
})
