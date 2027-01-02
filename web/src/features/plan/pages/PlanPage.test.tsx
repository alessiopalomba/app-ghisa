import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Plan, PlanProposal } from '../../../shared/types/types'
import { PlanPage } from './PlanPage'

const proposal: PlanProposal = {
  title: 'Anno 2027',
  rationale: 'Blocchi con scarico.',
  costUsd: 0.1,
  phases: [
    { kind: 'RETURN', name: 'Rientro', weeks: 3, notes: 'Carichi leggeri' },
    { kind: 'ACCUMULATION', name: 'Volume', weeks: 6, notes: null },
  ],
}
const plan: Plan = {
  id: 'p-1',
  name: 'Anno 2027',
  goal: 'massa',
  daysPerWeek: 4,
  startsOn: '2026-12-01',
  endsOn: '2027-02-06',
  status: 'ACTIVE',
  phases: [
    {
      id: 'f-1',
      position: 0,
      kind: 'RETURN',
      name: 'Rientro',
      weeks: 3,
      notes: 'Carichi leggeri',
      startsOn: '2026-12-01',
      endsOn: '2026-12-21',
      state: 'ENDED',
      daysLeft: -2,
      routineIds: ['r-1', 'r-2'],
    },
    {
      id: 'f-2',
      position: 1,
      kind: 'ACCUMULATION',
      name: 'Volume',
      weeks: 6,
      notes: null,
      startsOn: '2026-12-22',
      endsOn: '2027-02-01',
      state: 'CURRENT',
      daysLeft: 40,
      routineIds: [],
    },
  ],
}

const duePlan: Plan = {
  ...plan,
  phases: [
    {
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
      routineIds: ['r-1', 'r-2'],
    },
    {
      id: 'f-2',
      position: 1,
      kind: 'DELOAD',
      name: 'Scarico',
      weeks: 1,
      notes: null,
      startsOn: '2026-12-25',
      endsOn: '2026-12-31',
      state: 'UPCOMING',
      daysLeft: 7,
      routineIds: [],
    },
  ],
}
const advanceAnswer = { titles: ['Gambe A', 'Spinta'] }
const own = ['r-1', 'r-2'].map((id) => ({ id, title: id, folder: null, sourceHevyId: null, exercises: [] }))

interface Call {
  method: string
  url: string
  body: unknown
}

function backend(first: Plan | null, profile: unknown = {}) {
  const calls: Call[] = []
  let active = first
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method: init?.method ?? 'GET', url, body })
      let status = 200
      let answer: unknown
      if (url === '/api/plans/active') {
        status = active ? 200 : 404
        answer = active ?? { message: 'No active plan' }
      } else if (url === '/api/plan-proposals') answer = proposal
      else if (url === '/api/profile') answer = profile
      else if (url === '/api/plans') {
        status = 201
        answer = plan
        active = plan
      } else if (url === '/api/plans/p-1/advance') answer = advanceAnswer
      else if (url === '/api/own-routines') answer = own
      return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(answer) } as Response)
    }),
  )
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('plan page', () => {
  it('from the coach button, a new plan starts from the days and duration of this one, and asks nothing yet', async () => {
    const calls = backend({ ...plan, daysPerWeek: 5, endsOn: '2027-06-01' })
    render(
      <MemoryRouter initialEntries={[{ pathname: '/piano', state: { request: 'Adegua il piano' } }]}>
        <PlanPage />
      </MemoryRouter>,
    )
    expect(await screen.findByDisplayValue('Adegua il piano')).toBeInTheDocument()
    const pressed = screen.getAllByRole('button', { pressed: true }).map((b) => b.textContent)
    expect(pressed.join(' ')).toMatch(/5.*6/)
    expect(calls.every((c) => c.method === 'GET')).toBe(true)
  })

  it('a new plan starts from the days and goal the profile already knows', async () => {
    const calls = backend(null, { goal: 'Perdere grasso', daysPerWeek: null, trainingWeekdays: [1, 3, 5] })
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    await waitFor(() => expect(screen.getByLabelText('Obiettivo (facoltativo)')).toHaveValue('Perdere grasso'))
    await userEvent.click(screen.getByRole('button', { name: 'Chiedi al coach' }))

    expect(calls.find((c) => c.url === '/api/plan-proposals')?.body).toMatchObject({
      daysPerWeek: 3,
      goal: 'Perdere grasso',
    })
  })

  it('writes one week in the singular', async () => {
    backend(duePlan)
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )
    expect(await screen.findByText(/· 1 settimana(?!\w)/)).toBeInTheDocument()
  })

  it('without a plan asks Claude, lets the user change the phases and creates the plan only on confirmation', async () => {
    const calls = backend(null)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Chiedi al coach' }))

    expect(await screen.findByText('Blocchi con scarico.')).toBeInTheDocument()
    expect(calls.find((c) => c.url === '/api/plan-proposals')?.body).toEqual({
      daysPerWeek: 4,
      months: 12,
      goal: '',
      request: '',
    })
    expect(screen.getByText('In tutto 9 settimane.')).toBeInTheDocument()
    expect(calls.some((c) => c.url === '/api/plans' && c.method === 'POST')).toBe(false)

    await user.clear(screen.getByLabelText('Settimane fase 2'))
    await user.type(screen.getByLabelText('Settimane fase 2'), '8')
    await user.click(screen.getByRole('button', { name: 'Togli la fase 1' }))
    expect(screen.getByText('In tutto 8 settimane.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Crea il piano' }))

    const post = calls.find((c) => c.url === '/api/plans' && c.method === 'POST')!
    expect(post.body).toMatchObject({
      name: 'Anno 2027',
      daysPerWeek: 4,
      phases: [{ kind: 'ACCUMULATION', name: 'Volume', weeks: 8 }],
    })
    expect(await screen.findByRole('heading', { name: 'Anno 2027' })).toBeInTheDocument()
  })

  it('does not let the user create a plan the server would refuse', async () => {
    backend(null)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Chiedi al coach' }))
    await screen.findByText('Blocchi con scarico.')
    await user.clear(screen.getByLabelText('Settimane fase 2'))
    await user.type(screen.getByLabelText('Settimane fase 2'), '12')
    expect(screen.getByRole('button', { name: 'Crea il piano' })).toBeEnabled()
    await user.clear(screen.getByLabelText('Nome del piano'))

    expect(screen.getByRole('button', { name: 'Crea il piano' })).toBeDisabled()
    await user.type(screen.getByLabelText('Nome del piano'), 'X')
    expect(screen.getByRole('button', { name: 'Crea il piano' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Togli la fase 1' }))
    await user.click(screen.getByRole('button', { name: 'Togli la fase 1' }))
    expect(screen.getByRole('button', { name: 'Crea il piano' })).toBeDisabled()
  })

  it('shows the active plan with the dates of the phases and a way to make the routines of the ones to come', async () => {
    backend(plan)
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Anno 2027' })).toBeInTheDocument()
    expect(screen.getByText(/4 giorni a settimana/)).toBeInTheDocument()
    expect(screen.getByText('Finita')).toBeInTheDocument()
    expect(screen.getByText('In corso')).toBeInTheDocument()
    expect(screen.getByText(/restano 40 giorni/)).toBeInTheDocument()
    expect(screen.getByText('2 schede create.')).toBeInTheDocument()
    expect(screen.getByText('Nessuna scheda ancora.')).toBeInTheDocument()
    // Only the phase to come offers its routines.
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute('href', '/schede/programma?plan=p-1&phase=f-2')
    expect(links[0]).toHaveTextContent('Crea le schede di questa fase')
  })

  it('a new plan over an active one says the old one goes to history', async () => {
    const calls = backend(plan)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Un piano nuovo' }))

    expect(screen.getByText(/finisce nello storico/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chiedi al coach' })).toBeInTheDocument()
    expect(calls.some((c) => c.url === '/api/plans' && c.method === 'POST')).toBe(false)
  })

  it('passes on from a due phase only after the user confirms, and says which routines were archived', async () => {
    const calls = backend(duePlan)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Le settimane previste sono finite/)).toBeInTheDocument()
    expect(screen.getByText('Da confermare')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Passa alla fase successiva' }))

    expect(screen.getByText(/Passo oltre: metto in archivio 2 schede/)).toBeInTheDocument()
    expect(calls.some((c) => c.url.endsWith('/advance'))).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Sì, passa oltre' }))

    expect(await screen.findByText('Fase chiusa. In archivio: Gambe A, Spinta.')).toBeInTheDocument()
    expect(calls.filter((c) => c.url === '/api/plans/p-1/advance' && c.method === 'POST')).toHaveLength(1)
    expect(calls.filter((c) => c.url === '/api/plans/active').length).toBeGreaterThan(1)
  })

  it('does not offer to pass on while the phase has routines still only on Hevy, and says why', async () => {
    backend(duePlan)
    const fetched = vi.mocked(fetch).getMockImplementation()!
    const id = duePlan.phases[0].routineIds[0]
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) =>
        url === '/api/own-routines/pending'
          ? Promise.resolve(
              new Response(
                JSON.stringify({ count: 1, routines: [{ id, title: 'Di Hevy', exercises: [] }], referenced: [id] }),
              ),
            )
          : fetched(url, init),
      ),
    )
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Prima di passare oltre porta in Ghisa/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Passa alla fase successiva' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Apri Schede' })).toHaveAttribute('href', '/schede')
  })

  it('lets the user cancel, and offers passing on only on the phase being followed', async () => {
    const calls = backend(duePlan)
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    expect(await screen.findAllByRole('button', { name: 'Passa alla fase successiva' })).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Passa alla fase successiva' }))
    await user.click(screen.getByRole('button', { name: 'Annulla' }))

    expect(screen.getByRole('button', { name: 'Passa alla fase successiva' })).toBeInTheDocument()
    expect(calls.some((c) => c.url.endsWith('/advance'))).toBe(false)
  })

  it('offers to conclude the plan on the last phase', async () => {
    backend({ ...duePlan, phases: [{ ...duePlan.phases[0], position: 0 }] })
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('button', { name: 'Concludi il piano' })).toBeInTheDocument()
  })

  it('shows the error when passing on fails', async () => {
    backend(duePlan)
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const advance = url.endsWith('/advance')
        return Promise.resolve({
          ok: !advance,
          status: advance ? 403 : 200,
          json: () => Promise.resolve(advance ? { message: 'Non c’è una fase in corso da chiudere.' } : duePlan),
        } as Response)
      }),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Passa alla fase successiva' }))
    await user.click(screen.getByRole('button', { name: 'Sì, passa oltre' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Non c’è una fase in corso da chiudere.')
  })

  it('says that nothing is archived when a later phase uses the same routines', async () => {
    backend({
      ...duePlan,
      phases: [duePlan.phases[0], { ...duePlan.phases[1], routineIds: ['r-1', 'r-2'] }],
    })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <PlanPage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Passa alla fase successiva' }))

    expect(screen.getByText('Passo oltre: nessuna scheda va in archivio.')).toBeInTheDocument()
  })
})
