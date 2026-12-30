import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RoutinesPage } from './RoutinesPage'

const routine = (id: string, title: string, folderId: number | null) => ({ id, title, folderId, exercises: [] })
const routines = [
  routine('r-1', 'Gambe A', 7),
  routine('r-2', 'Spinta', 7),
  routine('r-3', 'Vecchia', 42),
  routine('r-4', 'Libera', null),
  routine('r-5', 'Nascosta', null),
  routine('r-6', 'Persa', 42),
]
const folders = [
  { id: 7, title: 'Rientro', index: 0 },
  { id: 42, title: 'Archivio', index: 1 },
]
const plan = {
  id: 'p-1',
  name: 'Anno',
  goal: null,
  daysPerWeek: 4,
  startsOn: '2026-12-01',
  endsOn: '2027-01-01',
  status: 'ACTIVE',
  phases: [
    {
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
      routineIds: ['r-1'],
    },
    {
      id: 'f-2',
      position: 1,
      kind: 'DELOAD',
      name: 'Scarico',
      weeks: 1,
      notes: null,
      startsOn: '2026-12-29',
      endsOn: '2027-01-04',
      state: 'UPCOMING',
      daysLeft: 11,
      routineIds: ['r-2'],
    },
  ],
}
let withPlan = false
const archived = [
  {
    id: 'a-1',
    routineId: 'r-3',
    title: 'Vecchia',
    folderTitle: 'Vecchio',
    archivedAt: '2026-12-24T10:00:00Z',
    movedOnHevy: true,
    hiddenInGhisa: false,
    exercises: [],
  },
  {
    id: 'a-2',
    routineId: 'r-5',
    title: 'Nascosta',
    folderTitle: null,
    archivedAt: '2026-12-24T10:00:00Z',
    movedOnHevy: false,
    hiddenInGhisa: true,
    exercises: [],
  },
]

function backend() {
  withPlan = false
  const calls: { method: string; url: string }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      calls.push({ method: init?.method ?? 'GET', url })
      if (url === '/api/plans/active')
        return Promise.resolve({
          ok: withPlan,
          status: withPlan ? 200 : 404,
          json: () => Promise.resolve(withPlan ? plan : { message: 'No' }),
        } as Response)
      const answer =
        url === '/api/routines'
          ? routines
          : url === '/api/routine-folders'
            ? folders
            : url === '/api/routine-archive'
              ? archived
              : {
                  folderId: 42,
                  routines: [
                    { routineId: 'r-1', title: 'Gambe A', movedOnHevy: true, message: null },
                    { routineId: 'r-2', title: 'Spinta', movedOnHevy: true, message: null },
                  ],
                }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(answer) } as Response)
    }),
  )
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('routines page', () => {
  it('hides the routines Hevy has moved to Archivio, and offers to archive a real folder only', async () => {
    backend()
    render(
      <MemoryRouter>
        <RoutinesPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Gambe A' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Vecchia' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Archivia la cartella' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Archivio' })).toHaveAttribute('href', '/schede/archivio')
  })

  it('archives the whole folder after the user confirms', async () => {
    const calls = backend()
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RoutinesPage />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Archivia la cartella' }))
    expect(screen.getByText(/Salvo la copia di 2 schede/)).toBeInTheDocument()
    expect(calls.some((c) => c.url.endsWith('/archive'))).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sì, archivia' }))

    expect(await screen.findByText('✓ Gambe A: copia salvata e spostata su Hevy')).toBeInTheDocument()
    expect(calls.filter((c) => c.url === '/api/routine-folders/7/archive' && c.method === 'POST')).toHaveLength(1)
  })

  it('with a plan shows only the routines of the phase followed and those in no phase', async () => {
    backend()
    withPlan = true
    render(
      <MemoryRouter>
        <RoutinesPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Gambe A' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Libera' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Spinta' })).not.toBeInTheDocument()
    expect(screen.getByText(/ti mostro le schede della fase «Volume»/)).toBeInTheDocument()
  })
})

describe('routines page: hide', () => {
  it('does not list a routine hidden in Ghisa nor one left in the Archivio folder of Hevy', async () => {
    backend()
    render(
      <MemoryRouter>
        <RoutinesPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Gambe A' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Nascosta' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Persa' })).not.toBeInTheDocument()
  })

  it('hides a routine only after the user confirms, and says Hevy is not touched', async () => {
    const calls = backend()
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RoutinesPage />
      </MemoryRouter>,
    )

    await user.click((await screen.findAllByRole('button', { name: 'Nascondi scheda' }))[0])
    expect(screen.getByText(/Su Hevy la scheda resta dov'è/)).toBeInTheDocument()
    expect(calls.some((c) => c.url.endsWith('/hide'))).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sì, nascondila' }))

    await vi.waitFor(() =>
      expect(calls.filter((c) => c.method === 'POST' && c.url === '/api/routines/r-1/hide')).toHaveLength(1),
    )
  })
})
