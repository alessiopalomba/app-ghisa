import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearApiCache } from '../../../shared/hooks/useApi'
import type { Plan } from '../../../shared/types/types'
import { TopSignal } from '../../../shared/ui/Signals'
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

afterEach(() => {
  vi.unstubAllGlobals()
  clearApiCache()
})

describe('phase due banner', () => {
  it('asks to import first when the phase has routines still only on Hevy', async () => {
    const pending = {
      count: 1,
      routines: [{ id: 'r-1', title: 'Di Hevy', exercises: [] }],
      referenced: ['r-1'],
    }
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

  const two = (first: object, second: object = {}) =>
    plan([
      phase(first),
      phase({
        id: 'f-2',
        position: 1,
        name: 'Scarico',
        state: 'UPCOMING',
        routineIds: [],
        ...second,
      }),
    ])
  const open = () =>
    render(
      <MemoryRouter>
        <PhaseDueBanner />
      </MemoryRouter>,
    )

  it('puts the change off by a week, saying the length on screen, and says the new end', async () => {
    const later = two({
      state: 'CURRENT',
      daysLeft: 9,
      weeks: 4,
      endsOn: '2027-01-09',
    })
    let now = two({})
    let fail = true
    const posts: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          posts.push(url)
          if (fail) {
            fail = false
            return Promise.resolve(new Response('{"detail":"Occupato."}', { status: 500 }))
          }
          now = later
          return Promise.resolve(new Response(JSON.stringify(later)))
        }
        return Promise.resolve(new Response(JSON.stringify(url === '/api/plans/active' ? now : [])))
      }),
    )
    const user = userEvent.setup()
    open()

    await user.click(await screen.findByRole('button', { name: 'Rimanda di una settimana' }))
    expect(await screen.findByRole('alert')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Rimanda di una settimana' }))

    expect(await screen.findByText(/Rimandato: «Volume» ora finisce il/)).toHaveFocus()
    expect(posts).toEqual(Array(2).fill('/api/plans/p-1/phases/f-1/postpone?weeks=3'))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows a refusal as the server says it, without doubting it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) =>
        Promise.resolve(
          init?.method === 'POST'
            ? new Response('{"message":"Un piano dura al massimo 60 settimane."}', { status: 400 })
            : new Response(JSON.stringify(url === '/api/plans/active' ? two({}) : [])),
        ),
      ),
    )
    const user = userEvent.setup()
    open()

    await user.click(await screen.findByRole('button', { name: 'Rimanda di una settimana' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Un piano dura al massimo 60 settimane.')
  })

  it('does not say on Oggi twice that the phase is ending', async () => {
    const signals = [
      { code: 'PHASE_DUE', level: 'WARN', title: 'Fase finita', detail: 'Passa oltre.', templateId: null },
      { code: 'VOLUME', level: 'INFO', title: 'Altro', detail: 'Da sapere.', templateId: null },
    ]
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(new Response(JSON.stringify(url === '/api/summary' ? { signals } : two({})))),
      ),
    )
    render(
      <MemoryRouter>
        <TopSignal />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Altro')).toBeInTheDocument()
    expect(screen.queryByText('Fase finita')).not.toBeInTheDocument()
  })

  it('in the last week sends to the coach for the next phase, writing nothing', async () => {
    backend(two({ state: 'CURRENT', daysLeft: 2 }))
    open()

    expect(await screen.findByText('La fase «Volume» finisce tra 2 giorni')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cambia ora' })).toHaveAttribute(
      'href',
      '/schede/programma?plan=p-1&phase=f-2&from=f-1',
    )
    expect(screen.getByRole('button', { name: 'Cambia senza il coach' })).toBeInTheDocument()
  })

  it('passes on after a confirm when the next phase already has its routines', async () => {
    backend(two({ state: 'CURRENT', daysLeft: 0 }, { routineIds: ['r-2'] }))
    const user = userEvent.setup()
    open()

    await user.click(await screen.findByRole('button', { name: 'Cambia ora' }))

    expect(screen.getByRole('button', { name: 'Sì, passa oltre' })).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('stays silent with no plan and before the last week', async () => {
    backend(null)
    const { unmount } = open()
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    unmount()

    backend(two({ state: 'CURRENT', daysLeft: 7 }))
    open()
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('offers to conclude the plan when the due phase is the last', async () => {
    backend(plan([phase({})]))
    open()

    expect(await screen.findByRole('button', { name: 'Concludi il piano' })).toBeInTheDocument()
  })
})
