import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Plan } from '../lib/types'
import { PhaseDueBanner } from './PhaseDueBanner'

const phase = (over: object) => ({
  id: 'f-1',
  position: 0,
  kind: 'ACCUMULATION',
  name: 'Volume',
  weeks: 3,
  notes: null,
  startsOn: '2026-12-01',
  endsOn: '2026-12-21',
  state: 'DUE',
  daysLeft: -3,
  routineIds: ['r-1'],
  ...over,
})
const plan = (phases: object[]) =>
  ({
    id: 'p-1',
    name: 'Anno',
    goal: null,
    daysPerWeek: 4,
    startsOn: '2026-12-01',
    endsOn: '2027-01-01',
    status: 'ACTIVE',
    phases,
  }) as Plan

function backend(answer: Plan | null) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve({
        ok: answer != null,
        status: answer ? 200 : 404,
        json: () => Promise.resolve(answer),
      } as Response),
    ),
  )
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('phase due banner', () => {
  it('asks to import first when the phase has routines still only on Hevy', async () => {
    const pending = { count: 1, routines: [{ id: 'r-1', title: 'Di Hevy', exercises: [] }], referenced: ['r-1'] }
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              url === '/api/plans/active' ? plan([phase({})]) : url === '/api/own-routines' ? [] : pending,
            ),
          ),
        ),
      ),
    )
    render(
      <MemoryRouter>
        <PhaseDueBanner />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Prima di passare oltre porta in Ghisa/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Concludi il piano' })).not.toBeInTheDocument()
  })

  it('asks to pass on when a phase is over by its dates, and "Non ancora" silences it for today', async () => {
    backend(plan([phase({}), phase({ id: 'f-2', position: 1, name: 'Scarico', state: 'UPCOMING', routineIds: [] })]))
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <PhaseDueBanner />
      </MemoryRouter>,
    )

    expect(await screen.findByText('La fase «Volume» è finita secondo le date')).toBeInTheDocument()
    expect(screen.getByText(/Passi a «Scarico»\?/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Non ancora' }))

    expect(screen.queryByText('La fase «Volume» è finita secondo le date')).not.toBeInTheDocument()
  })

  it('stays silent with no plan, with a phase in progress, and after "Non ancora" earlier today', async () => {
    backend(null)
    const { unmount } = render(
      <MemoryRouter>
        <PhaseDueBanner />
      </MemoryRouter>,
    )
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    unmount()

    backend(plan([phase({ state: 'CURRENT', daysLeft: 5 })]))
    const second = render(
      <MemoryRouter>
        <PhaseDueBanner />
      </MemoryRouter>,
    )
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    second.unmount()

    localStorage.setItem('ghisa.phaseDue.f-1', new Date().toISOString().slice(0, 10))
    backend(plan([phase({})]))
    render(
      <MemoryRouter>
        <PhaseDueBanner />
      </MemoryRouter>,
    )
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('offers to conclude the plan when the due phase is the last', async () => {
    backend(plan([phase({})]))
    render(
      <MemoryRouter>
        <PhaseDueBanner />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('button', { name: 'Concludi il piano' })).toBeInTheDocument()
  })
})
