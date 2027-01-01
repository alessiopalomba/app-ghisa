import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearApiCache } from '../../../shared/hooks/useApi'
import type { ArchivedRoutine, RoutineArchiveEntry } from '../../../shared/types/types'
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

const mine: ArchivedRoutine = {
  archivedAt: '2026-12-30T10:00:00Z',
  routine: {
    id: 'o-1',
    title: 'Tirata',
    folder: 'Forza',
    sourceHevyId: null,
    updatedAt: '2026-12-29T10:00:00Z',
    exercises: [],
  },
}

function backend(copies: RoutineArchiveEntry[], archived: ArchivedRoutine[] = []) {
  const calls: { method: string; url: string }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push({ method, url })
      if (method !== 'GET') return Promise.resolve(new Response(null, { status: 204 }))
      return Promise.resolve(new Response(JSON.stringify(url === '/api/own-routines/archived' ? archived : copies)))
    }),
  )
  return calls
}

const show = () =>
  render(
    <MemoryRouter>
      <ArchivePage />
    </MemoryRouter>,
  )

afterEach(() => {
  vi.unstubAllGlobals()
  clearApiCache()
})

describe('archive page', () => {
  it('puts an archived routine back after a yes', async () => {
    const calls = backend([], [mine])
    const user = userEvent.setup()
    show()

    expect(await screen.findByRole('heading', { name: 'Tirata' })).toBeInTheDocument()
    expect(screen.getByText(/cartella «Forza»/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Rimetti tra le schede' }))
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sì, rimettila' }))

    await vi.waitFor(() => expect(calls.some((c) => c.url === '/api/own-routines/o-1/restore')).toBe(true))
  })

  it('keeps the old copies readable, grouped by the folder they came from, without naming Hevy', async () => {
    backend([entry({}), entry({ id: 'a-2', routineId: 'r-2', title: 'Spinta', folderTitle: null })])
    show()

    expect(await screen.findByRole('heading', { name: /Rientro/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Senza cartella/ })).toBeInTheDocument()
    expect(screen.getAllByText('Squat (Barbell)', { exact: false }).length).toBeGreaterThan(0)
    expect(screen.getAllByText('2:00').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'Elimina la copia' })).toHaveLength(2)
    expect(document.body.textContent).not.toContain('Hevy')
  })

  it('says what ends up there when there is nothing yet', async () => {
    backend([])
    show()

    expect(await screen.findByText(/Nessuna scheda in archivio/)).toBeInTheDocument()
  })
})
