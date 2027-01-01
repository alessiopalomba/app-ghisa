import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseTemplate, RoutineEdit } from '../../../shared/types/types'
import { HevyActions } from '../../../shared/ui/HevyActions'
import { RoutineEditor } from './RoutineEditor'

const original: RoutineEdit = {
  id: 'r-1',
  title: 'Gambe A',
  updatedAt: '2026-12-01T10:00:00Z',
  exercises: [
    {
      templateId: 'tmpl-squat',
      title: 'Squat (Barbell)',
      supersetId: null,
      restSeconds: 120,
      notes: ['Pausa in buca'],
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
}
const templates: ExerciseTemplate[] = [
  {
    id: 'tmpl-squat',
    title: 'Squat (Barbell)',
    type: 'weight_reps',
    primaryMuscleGroup: 'quadriceps',
    secondaryMuscleGroups: [],
    equipment: 'barbell',
    custom: false,
    selectable: true,
    aliases: [],
  },
  {
    id: 'tmpl-plank',
    title: 'Plank',
    type: 'duration',
    primaryMuscleGroup: 'abdominals',
    secondaryMuscleGroups: [],
    equipment: 'none',
    custom: false,
    selectable: true,
    aliases: [],
  },
]

afterEach(() => vi.unstubAllGlobals())

describe('routine editor', () => {
  it('adds an exercise from the catalogue, reorders and removes exercises and sets', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RoutineEditor mode="own" original={original} templates={templates} onSaved={() => {}} />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Aggiungi un esercizio' }))
    await user.type(screen.getByRole('searchbox'), 'plan')
    await user.click(screen.getByRole('button', { name: 'Aggiungi Plank' }))
    expect(screen.getByRole('region', { name: 'Plank' })).toBeInTheDocument()
    expect(screen.getByLabelText('Serie 1: durata (s)')).toBeInTheDocument()
    expect(screen.queryAllByLabelText('Serie 1: peso (kg)')).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Sposta su Plank' }))
    expect(screen.getByRole('button', { name: 'Sposta su Plank' })).toBeDisabled()
    const plank = within(screen.getByRole('region', { name: 'Plank' }))
    await user.click(plank.getByRole('button', { name: /Aggiungi serie/ }))
    expect(plank.getByLabelText('Serie 4: durata (s)')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Rimuovi Plank' }))
    expect(screen.queryByRole('region', { name: 'Plank' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Aggiungi un esercizio' }))
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText('Nessun esercizio con questo nome.')).toBeInTheDocument()
  })
})

describe('routines page', () => {
  it('syncs with Hevy now, and says when it cannot', async () => {
    let syncStatus = 200
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: syncStatus < 400,
          status: syncStatus,
          json: () =>
            Promise.resolve({ message: syncStatus < 400 ? 'Sincronizzazione completata.' : 'Manca HEVY_API_KEY.' }),
        } as Response),
      ),
    )
    const user = userEvent.setup()
    render(<HevyActions />)

    await user.click(await screen.findByRole('button', { name: /Sincronizza ora/ }))
    expect(await screen.findByText('Sincronizzazione completata.')).toBeInTheDocument()

    syncStatus = 503
    await user.click(screen.getByRole('button', { name: /Sincronizza ora/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Manca HEVY_API_KEY.')
  })
  it('before the first import offers only the import, and says what it brings', async () => {
    let imported = false
    let syncStatus = 502
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET'
        calls.push(`${method} ${url}`)
        const reply = (status: number, body: unknown) =>
          Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response)
        if (url === '/api/sync' && method === 'POST') {
          imported = syncStatus < 400
          return reply(syncStatus, { message: imported ? 'Ok' : 'Hevy non risponde.' })
        }
        if (url === '/api/sync') return reply(200, { imported })
        if (url === '/api/own-routines/pending') return reply(200, { count: 0, routines: [], referenced: [] })
        return reply(200, { imported: 0 })
      }),
    )
    const user = userEvent.setup()
    render(<HevyActions />)

    const button = await screen.findByRole('button', { name: 'Importa da Hevy' })
    expect(screen.getByText(/storico degli allenamenti e le schede/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sincronizza ora/ })).not.toBeInTheDocument()

    await user.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('Hevy non risponde.')
    expect(calls).not.toContain('POST /api/own-routines/import')

    syncStatus = 200
    await user.click(screen.getByRole('button', { name: 'Importa da Hevy' }))
    expect(await screen.findByText('Storico importato da Hevy.')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Sincronizza ora/ })).toBeInTheDocument()
  })
  it('says the history arrived when the first import fails only on the routines', async () => {
    let imported = false
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const reply = (status: number, body: unknown) =>
          Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response)
        if (url === '/api/sync' && init?.method === 'POST') {
          imported = true
          return reply(502, { message: 'Hevy non risponde.' })
        }
        if (url === '/api/sync') return reply(200, { imported })
        return reply(200, { count: 0, routines: [], referenced: [] })
      }),
    )
    const user = userEvent.setup()
    render(<HevyActions />)

    await user.click(await screen.findByRole('button', { name: 'Importa da Hevy' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Hevy non risponde. Lo storico')
    expect(screen.getByRole('alert')).toHaveTextContent('si aggiorna da solo')
    expect(await screen.findByRole('button', { name: /Sincronizza ora/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Importa da Hevy' })).not.toBeInTheDocument()
  })
})
