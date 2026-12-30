import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseTemplate, RoutineEdit } from '../lib/types'
import { RoutineEditorPage } from './RoutineEditorPage'
import { RoutinesPage } from './RoutinesPage'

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
  },
  {
    id: 'tmpl-plank',
    title: 'Plank',
    type: 'duration',
    primaryMuscleGroup: 'abdominals',
    secondaryMuscleGroups: [],
    equipment: 'none',
    custom: false,
  },
]

interface Call {
  method: string
  url: string
  body: unknown
}

/** Answers the editor's requests; the PUT answer is chosen by the test. */
function backend(putAnswer: { status: number; body: unknown }) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined })
      const answer =
        method === 'PUT'
          ? putAnswer
          : { status: 200, body: url.startsWith('/api/exercise-templates') ? templates : original }
      return Promise.resolve({
        ok: answer.status < 400,
        status: answer.status,
        json: () => Promise.resolve(answer.body),
      } as Response)
    }),
  )
  return calls
}

function open() {
  render(
    <MemoryRouter initialEntries={['/schede/r-1/modifica']}>
      <Routes>
        <Route path="/schede/:id/modifica" element={<RoutineEditorPage />} />
        <Route path="/schede" element={<p>Elenco schede</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('routine editor', () => {
  it('edits, shows what changes, then saves to Hevy with the version it read', async () => {
    const calls = backend({ status: 200, body: original })
    const user = userEvent.setup()
    open()

    const title = await screen.findByLabelText('Nome della scheda')
    await user.clear(title)
    await user.type(title, 'Gambe B')
    await user.clear(screen.getByLabelText('Serie 1: peso (kg)'))
    await user.type(screen.getByLabelText('Serie 1: peso (kg)'), '95')
    await user.click(screen.getByRole('button', { name: 'Rivedi le modifiche' }))

    expect(screen.getByText('Nome: «Gambe A» → «Gambe B»')).toBeInTheDocument()
    expect(screen.getByText('Squat (Barbell), serie 1: 90 kg × 6 → 95 kg × 6')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Salva su Hevy' }))

    await screen.findByText('Elenco schede') // back to reading
    const put = calls.find((c) => c.method === 'PUT')!
    expect(put.url).toBe('/api/routines/r-1')
    expect(put.body).toMatchObject({ title: 'Gambe B', expectedUpdatedAt: '2026-12-01T10:00:00Z' })
  })

  it('does not offer to save when nothing changed', async () => {
    backend({ status: 200, body: original })
    const user = userEvent.setup()
    open()

    await user.click(await screen.findByRole('button', { name: 'Rivedi le modifiche' }))

    expect(screen.getByText('Nessuna modifica rispetto a Hevy.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salva su Hevy' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Torna alle modifiche' }))
    expect(screen.getByLabelText('Nome della scheda')).toBeInTheDocument()
  })

  it('shows the backend message when Hevy changed meanwhile and offers to reload', async () => {
    const calls = backend({ status: 409, body: { message: 'La scheda è stata modificata su Hevy: ricaricala.' } })
    const user = userEvent.setup()
    open()

    await user.type(await screen.findByLabelText('Nome della scheda'), '!')
    await user.click(screen.getByRole('button', { name: 'Rivedi le modifiche' }))
    await user.click(screen.getByRole('button', { name: 'Salva su Hevy' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('La scheda è stata modificata su Hevy: ricaricala.')
    const gets = () => calls.filter((c) => c.url === '/api/routines/r-1' && c.method === 'GET').length
    expect(gets()).toBe(1)
    await user.click(screen.getByRole('button', { name: 'Ricarica la scheda da Hevy' }))
    await waitFor(() => expect(gets()).toBe(2))
  })

  it('adds an exercise from the catalogue, reorders and removes exercises and sets', async () => {
    backend({ status: 200, body: original })
    const user = userEvent.setup()
    open()

    await user.type(await screen.findByPlaceholderText(/Cerca per nome/), 'plan')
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

    await user.type(screen.getByPlaceholderText(/Cerca per nome/), 'zzz')
    expect(screen.getByText('Nessun esercizio con questo nome.')).toBeInTheDocument()
  })
})

describe('routines page', () => {
  it('syncs now and reloads the list, and says when it cannot', async () => {
    const plans = [{ id: 'r-1', title: 'Gambe A', exercises: [] }]
    let syncStatus = 200
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          return Promise.resolve({
            ok: syncStatus < 400,
            status: syncStatus,
            json: () =>
              Promise.resolve({ message: syncStatus < 400 ? 'Sincronizzazione completata.' : 'Manca HEVY_API_KEY.' }),
          } as Response)
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(url === '/api/own-routines' ? [] : plans),
        } as Response)
      }),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RoutinesPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('link', { name: /Modifica/ })).toHaveAttribute('href', '/schede/r-1/modifica')
    await user.click(screen.getByRole('button', { name: /Sincronizza ora/ }))
    expect(await screen.findByText('Sincronizzazione completata.')).toBeInTheDocument()

    syncStatus = 503
    await user.click(screen.getByRole('button', { name: /Sincronizza ora/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Manca HEVY_API_KEY.')
  })
})

describe('routines page grouped by folder', () => {
  const routine = (id: string, title: string, folderId: number | null) => ({ id, title, folderId, exercises: [] })

  function serve(routines: unknown, folders: unknown) {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve(url === '/api/own-routines' ? [] : url === '/api/routine-folders' ? folders : routines),
        } as Response),
      ),
    )
  }

  it('shows a group for each Hevy folder in its order, then the routines with no folder', async () => {
    serve(
      [
        routine('c', 'Giorno 2 – Gambe', 11),
        routine('b', 'Vecchia scheda', null),
        routine('a', 'Giorno 1 – Spinta', 11),
        routine('d', 'Altra', 12),
      ],
      [
        { id: 12, title: 'Massa', index: 0 },
        { id: 11, title: 'Rientro', index: 1 },
      ],
    )
    render(
      <MemoryRouter>
        <RoutinesPage />
      </MemoryRouter>,
    )

    const groups = await screen.findAllByRole('region')
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual(['Massa', 'Rientro', 'Senza cartella'])
    expect(groups[1]).toHaveTextContent('2 schede')
    expect(groups[0]).toHaveTextContent('1 scheda')
    expect(
      within(groups[1])
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent)
        .slice(1),
    ).toEqual(['Giorno 1 – Spinta', 'Giorno 2 – Gambe'])
    expect(within(groups[2]).getByRole('heading', { name: 'Vecchia scheda' })).toBeInTheDocument()
  })

  it('still groups a folder created on Hevy after the last sync, and skips empty folders', async () => {
    serve([routine('a', 'Nuova', 99)], [{ id: 5, title: 'Vuota', index: 0 }])
    render(
      <MemoryRouter>
        <RoutinesPage />
      </MemoryRouter>,
    )

    const groups = await screen.findAllByRole('region')
    expect(groups).toHaveLength(1)
    expect(groups[0].getAttribute('aria-label')).toMatch(/altra cartella/)
  })

  it('lists the routines anyway when the folders cannot be read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url === '/api/own-routines'
            ? ({ ok: true, status: 200, json: () => Promise.resolve([]) } as Response)
            : url === '/api/routine-folders'
              ? ({ ok: false, status: 500, json: () => Promise.resolve({ message: 'no' }) } as Response)
              : ({
                  ok: true,
                  status: 200,
                  json: () => Promise.resolve([routine('a', 'Gambe A', 7), routine('b', 'Libera', null)]),
                } as Response),
        ),
      ),
    )
    render(
      <MemoryRouter>
        <RoutinesPage />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Gambe A' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Libera' })).toBeInTheDocument()
  })
})
