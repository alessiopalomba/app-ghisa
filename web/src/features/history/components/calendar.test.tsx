import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WeekStrip } from '../../today/components/WeekStrip'
import { MonthCalendar } from './MonthCalendar'

const FIXED = new Date(2026, 11, 24, 12, 0) // Thursday 24 December 2026
const phase = (over: object) => ({
  id: 'f-1',
  position: 0,
  kind: 'ACCUMULATION',
  name: 'Volume',
  weeks: 4,
  notes: null,
  startsOn: '2026-12-01',
  endsOn: '2026-12-28',
  state: 'CURRENT',
  daysLeft: 4,
  routineIds: [],
  ...over,
})
const plan = {
  id: 'p-1',
  name: 'Anno',
  goal: null,
  daysPerWeek: 4,
  startsOn: '2026-12-01',
  endsOn: '2027-01-04',
  status: 'ACTIVE',
  phases: [
    phase({}),
    phase({ id: 'f-2', kind: 'DELOAD', name: 'Scarico', startsOn: '2026-12-29', endsOn: '2027-01-04' }),
  ],
}
const workout = (id: string, day: Date, title = 'Upper A') => ({
  id,
  title,
  routineId: null,
  startTime: day.toISOString(),
  durationMinutes: 62,
  exercises: 5,
  sets: 20,
  volumeKg: 5000,
})
const workouts = [
  workout('w-1', new Date(2026, 11, 22, 18)),
  workout('w-2', new Date(2026, 11, 24, 7), 'Lower'),
  workout('w-3', new Date(2026, 10, 3, 18), 'Vecchio'),
]

function backend(withPlan = true) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const noPlan = url === '/api/plans/active' && !withPlan
      const answer = url === '/api/plans/active' ? (withPlan ? plan : { message: 'No' }) : workouts
      return Promise.resolve({
        ok: !noPlan,
        status: noPlan ? 404 : 200,
        json: () => Promise.resolve(answer),
      } as Response)
    }),
  )
}

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: FIXED }))
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('month calendar', () => {
  it('shows the month, marks today and the days with workouts, and names the phase of a day', async () => {
    backend()
    render(
      <MemoryRouter>
        <MonthCalendar />
      </MemoryRouter>,
    )

    expect(await screen.findByText('dicembre 2026')).toBeInTheDocument()
    const today = screen.getByRole('button', { name: /giovedì 24 dicembre, 1 allenamento, fase Volume/ })
    expect(today).toHaveAttribute('aria-current', 'date')
    expect(today).toHaveAttribute('data-kind', 'ACCUMULATION')
    expect(screen.getByRole('button', { name: /martedì 22 dicembre, 1 allenamento/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /lunedì 30 novembre/ })).toHaveAttribute('data-out', 'true')
    const legend = within(screen.getByRole('list', { name: 'Fasi del mese' }))
    expect(legend.getByText('Volume')).toBeInTheDocument()
    expect(legend.getByText('Scarico')).toBeInTheDocument()
  })

  it('lists the workouts of the day tapped, linking to each, and says when there are none', async () => {
    backend()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(
      <MemoryRouter>
        <MonthCalendar />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: /martedì 22 dicembre/ }))
    expect(screen.getByRole('link', { name: 'Upper A' })).toHaveAttribute('href', '/allenamenti/w-1')
    await user.click(screen.getByRole('button', { name: /mercoledì 23 dicembre/ }))
    expect(screen.getByText('Nessun allenamento registrato.')).toBeInTheDocument()
  })

  it('moves between months, across the year, and back to today', async () => {
    backend()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(
      <MemoryRouter>
        <MonthCalendar />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Mese successivo' }))
    expect(screen.getByText('gennaio 2027')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /lunedì 4 gennaio, fase Scarico/ })).toHaveAttribute(
      'data-kind',
      'DELOAD',
    )
    await user.click(screen.getByRole('button', { name: 'Mese precedente' }))
    await user.click(screen.getByRole('button', { name: 'Mese precedente' }))
    expect(screen.getByText('novembre 2026')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /mercoledì 4 novembre/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Oggi' }))
    expect(screen.getByText('dicembre 2026')).toBeInTheDocument()
  })

  it('can close and reopen the calendar without using details', async () => {
    backend()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(
      <MemoryRouter>
        <MonthCalendar />
      </MemoryRouter>,
    )
    await screen.findByText('dicembre 2026')
    await user.click(screen.getByRole('button', { name: 'Chiudi calendario' }))
    expect(screen.queryByText('dicembre 2026')).not.toBeInTheDocument()
    const reopen = screen.getByRole('button', { name: 'Apri calendario' })
    expect(reopen).toHaveAttribute('aria-expanded', 'false')
    await user.click(reopen)
    expect(screen.getByText('dicembre 2026')).toBeInTheDocument()
  })

  it('still shows the workouts when there is no plan', async () => {
    backend(false)
    render(
      <MemoryRouter>
        <MonthCalendar />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('button', { name: /martedì 22 dicembre, 1 allenamento$/ })).not.toHaveAttribute(
      'data-kind',
    )
    expect(screen.queryByRole('list', { name: 'Fasi del mese' })).not.toBeInTheDocument()
  })
})

describe('week strip', () => {
  it('marks the days of this week with a workout and counts them against the weekly goal', async () => {
    backend()
    render(
      <MemoryRouter>
        <WeekStrip />
      </MemoryRouter>,
    )

    const week = within(await screen.findByRole('list', { name: 'Giorni della settimana' }))
    expect(week.getAllByRole('listitem')).toHaveLength(7)
    expect(week.getByLabelText('martedì 22: 1 allenamento')).toHaveAttribute('data-done', 'true')
    expect(week.getByLabelText('giovedì 24: 1 allenamento')).toHaveAttribute('data-today', 'true')
    expect(week.getByLabelText('lunedì 21')).not.toHaveAttribute('data-done')
    expect(screen.getByText(/di 4 allenamenti/)).toBeInTheDocument()
    expect(screen.getByText(/ne mancano 2/)).toBeInTheDocument()
  })

  it('keeps the plural in "1 di 4 allenamenti"', async () => {
    backend()
    const real = fetch
    vi.stubGlobal('fetch', (path: string) =>
      path === '/api/workouts'
        ? Promise.resolve(new Response(JSON.stringify([{ id: 'w', startTime: new Date().toISOString() }])))
        : real(path),
    )
    render(
      <MemoryRouter>
        <WeekStrip />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/di 4 allenamenti/, { selector: 'p' })).toHaveTextContent('1 di 4 allenamenti')
  })

  it('without a plan counts the workouts and invites to create one', async () => {
    backend(false)
    render(
      <MemoryRouter>
        <WeekStrip />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/questa settimana/, { selector: 'p' })).toHaveTextContent(
      '2 allenamenti questa settimana',
    )
    expect(await screen.findByRole('link', { name: 'Crea il piano' })).toHaveAttribute('href', '/piano')
  })
})
