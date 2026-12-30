import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RoutineArchiveEntry } from '../lib/types'
import { ArchivePage } from './ArchivePage'

const entry = (over: Partial<RoutineArchiveEntry>): RoutineArchiveEntry => ({
  id: 'a-1',
  routineId: 'r-1',
  title: 'Gambe A',
  folderTitle: 'Rientro',
  archivedAt: '2026-12-24T10:00:00Z',
  movedOnHevy: true,
  hiddenInGhisa: false,
  exercises: [
    {
      templateId: 't-1',
      title: 'Squat (Barbell)',
      supersetId: null,
      restSeconds: 120,
      notes: [],
      sets: [
        {
          type: 'normal',
          weightKg: 90,
          reps: 6,
          repRangeStart: null,
          repRangeEnd: null,
          distanceMeters: null,
          durationSeconds: null,
          customMetric: null,
        },
      ],
    },
  ],
  ...over,
})

function backend(list: RoutineArchiveEntry[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(list) } as Response)),
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('archive page', () => {
  it('shows each kept copy with its exercises and whether Hevy has it too', async () => {
    backend([entry({}), entry({ id: 'a-2', routineId: 'r-2', title: 'Spinta', movedOnHevy: false })])
    render(
      <MemoryRouter>
        <ArchivePage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Gambe A' })).toBeInTheDocument()
    expect(screen.getByText('Anche su Hevy, in «Archivio»', { exact: false })).toBeInTheDocument()
    expect(screen.getByText('Solo la copia in Ghisa', { exact: false })).toBeInTheDocument()
    expect(screen.getAllByText('Squat (Barbell)', { exact: false }).length).toBeGreaterThan(0)
    expect(screen.getAllByText('2:00').length).toBeGreaterThan(0)
  })

  it('groups the copies by the Hevy folder they came from', async () => {
    backend([entry({}), entry({ id: 'a-2', routineId: 'r-2', title: 'Spinta', folderTitle: null })])
    render(
      <MemoryRouter>
        <ArchivePage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: /Rientro/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Senza cartella/ })).toBeInTheDocument()
  })

  it('says how to archive when there is nothing yet', async () => {
    backend([])
    render(
      <MemoryRouter>
        <ArchivePage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Si archivia dalla pagina Piano/)).toBeInTheDocument()
  })
})

describe('archive page: delete and show again', () => {
  it('offers to delete a copy for good, and to show a hidden routine again', async () => {
    backend([
      entry({}),
      entry({ id: 'a-2', routineId: 'r-2', title: 'Spinta', movedOnHevy: false, hiddenInGhisa: true }),
    ])
    render(
      <MemoryRouter>
        <ArchivePage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Nascosta in Ghisa', { exact: false })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Cancella la copia' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Mostra di nuovo tra le schede' })).toBeInTheDocument()
  })
})
