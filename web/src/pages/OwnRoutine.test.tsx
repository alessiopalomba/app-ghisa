import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { AuthGate } from '../components/AuthGate'
import { keepOffline } from '../lib/keepOffline'
import { toEdit, toOwnBody } from '../lib/ownRoutine'
import { leastRecent } from '../lib/today'
import type { OwnRoutine, WorkoutSummary } from '../lib/types'
import { clearApiCache } from '../lib/useApi'
import { readActive } from '../lib/workoutStore'

const set = { type: 'normal', weightKg: 40, reps: 8, durationSeconds: null, distanceMeters: null }
const mine: OwnRoutine = {
  id: 'own-1',
  title: 'Spinta mia',
  folder: 'Rientro',
  sourceHevyId: 'r-1',
  updatedAt: '2026-12-29T10:00:00Z',
  exercises: [{ templateId: 'T1', title: 'Bench Press', restSeconds: 120, notes: 'Piano\nStretto', sets: [set] }],
}
const answers: Record<string, unknown> = {
  '/api/me': { login: true, email: 'a@example.com', name: 'A', role: 'ADMIN' }, // the import from Hevy is the administrator's
  '/api/own-routines': [mine],
  '/api/routines': [
    { id: 'r-1', title: 'Spinta Hevy', folderId: null, exercises: [] },
    { id: 'r-2', title: 'Gambe', folderId: null, exercises: [] },
  ],
  '/api/exercise-templates': [
    { id: 'T1', title: 'Bench Press', type: 'weight_reps' },
    { id: 'T2', title: 'Squat', type: 'weight_reps' },
  ],
  '/api/last-sets': [],
}

function online() {
  const calls: { method: string; url: string; body?: string }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push({ method, url, body: init?.body as string | undefined })
      if (method === 'DELETE') return Promise.resolve(new Response(null, { status: 204 }))
      const answer = url.endsWith('/import') ? { imported: 2 } : (answers[url] ?? [])
      return Promise.resolve(new Response(JSON.stringify(answer), { status: url === '/api/plans/active' ? 404 : 200 }))
    }),
  )
  return calls
}
const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthGate>
        <App />
      </AuthGate>
    </MemoryRouter>,
  )

afterEach(() => {
  vi.unstubAllGlobals()
  clearApiCache()
  localStorage.clear()
})

describe('own routines', () => {
  it('lists them by folder, hides the imported Hevy one and deletes after a yes', async () => {
    const calls = online()
    open('/schede')
    const folder = await screen.findByRole('region', { name: 'Rientro' })
    expect(within(folder).getByRole('link', { name: 'Inizia' })).toHaveAttribute('href', '/allenati/own-1')
    expect(await screen.findByText('Gambe')).toBeInTheDocument()
    expect(screen.queryByText('Spinta Hevy')).not.toBeInTheDocument()
    await userEvent.click(within(folder).getByRole('button', { name: 'Elimina scheda' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Sì, eliminala' }))
    expect(calls.find((c) => c.method === 'DELETE')?.url).toBe('/api/own-routines/own-1')
  })

  it('imports the routines from Profilo', async () => {
    online()
    open('/profilo')
    await userEvent.click(await screen.findByRole('button', { name: 'Importa da Hevy' }))
    expect(await screen.findByText('Schede importate: 2.')).toBeInTheDocument()
  })

  it('creates a routine with a client id and keeps what was typed when saving fails', async () => {
    const calls = online()
    open('/schede/mie/nuova')
    await userEvent.type(await screen.findByLabelText('Nome della scheda'), 'Tirata')
    await userEvent.type(screen.getByLabelText('Aggiungi un esercizio'), 'squat')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi Squat' }))
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Salva scheda' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ghisa non risponde')
    expect(screen.getByLabelText('Nome della scheda')).toHaveValue('Tirata')
    const after = online()
    await userEvent.click(screen.getByRole('button', { name: 'Salva scheda' }))
    await vi.waitFor(() => expect(after.some((c) => c.method === 'PUT')).toBe(true))
    const put = after.find((c) => c.method === 'PUT')!
    expect(put.url).toMatch(/^\/api\/own-routines\/[0-9a-f-]{36}$/)
    expect(JSON.parse(put.body!)).toMatchObject({
      title: 'Tirata',
      folder: null,
      exercises: [{ templateId: 'T2', restSeconds: 90 }],
    })
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('replaces an exercise keeping sets and rest, without Hevy-only fields', async () => {
    const calls = online()
    open('/schede/mie/own-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Sostituisci Bench Press' }))
    expect(screen.queryByLabelText(/Superserie/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Serie 1: ripetizioni da')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Sostituisci con'), 'squat')
    await userEvent.click(screen.getByRole('button', { name: 'Scegli Squat' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva scheda' }))
    await vi.waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    expect(JSON.parse(calls.find((c) => c.method === 'PUT')!.body!).exercises).toEqual([
      { templateId: 'T2', title: 'Squat', restSeconds: 120, notes: null, sets: [{ ...set, weightKg: null }] },
    ])
  })

  it('starts a workout from an own routine without network, with its rest', async () => {
    online()
    const first = render(
      <AuthGate>
        <p>app</p>
      </AuthGate>,
    )
    await screen.findByText('app')
    await keepOffline()
    first.unmount()
    clearApiCache()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    )
    open('/allenati/own-1')
    expect(await screen.findByRole('button', { name: 'Serie 1 fatta' })).toBeInTheDocument()
    expect(readActive()?.exercises[0].restSeconds).toBe(120)
  })

  it('survives the round trip and counts the history of the Hevy routine it came from', () => {
    expect(toOwnBody(toEdit(mine))).toEqual({ title: mine.title, folder: mine.folder, exercises: mine.exercises })
    const done = [{ routineId: 'r-1', startTime: '2026-12-20T10:00:00Z' }] as WorkoutSummary[]
    const routine = (id: string, sourceHevyId: string | null) => ({
      id,
      title: id,
      folderId: null,
      exercises: [],
      sourceHevyId,
    })
    expect(leastRecent([routine('own-1', 'r-1'), routine('own-2', null)], done)?.id).toBe('own-2')
  })
})

describe('own routines, defects found by the tester', () => {
  /** The fetch of `online()`, with some answers changed. */
  function changed(over: Record<string, unknown>, put = 200) {
    const calls: { method: string; url: string; body?: string }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET'
        calls.push({ method, url, body: init?.body as string | undefined })
        if (method === 'PUT' && put !== 200)
          return Promise.resolve(
            new Response(JSON.stringify({ message: 'Modificata nel frattempo.' }), { status: put }),
          )
        const all: Record<string, unknown> = { ...answers, ...over }
        return Promise.resolve(
          new Response(JSON.stringify(all[url] ?? []), {
            status: url === '/api/plans/active' && !all[url] ? 404 : 200,
          }),
        )
      }),
    )
    return calls
  }

  it('edits freshly downloaded data, and on a 409 keeps the draft until told to reload', async () => {
    changed({})
    const first = open('/schede')
    await screen.findByRole('region', { name: 'Rientro' })
    first.unmount()
    const newer = { ...mine, title: 'Cambiata altrove', updatedAt: '2026-12-29T11:00:00.123Z' }
    const calls = changed({ '/api/own-routines': [newer] }, 409)
    open('/schede/mie/own-1')
    const name = await screen.findByDisplayValue('Cambiata altrove')
    await userEvent.type(name, '!')
    await userEvent.click(screen.getByRole('button', { name: 'Salva scheda' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Modificata nel frattempo.')
    expect(JSON.parse(calls.find((c) => c.method === 'PUT')!.body!).expectedUpdatedAt).toBe('2026-12-29T11:00:00.123Z')
    expect(name).toHaveValue('Cambiata altrove!')
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    )
    await userEvent.click(screen.getByRole('button', { name: /Ricarica la scheda/ }))
    expect(await screen.findByText(/Non riesco a scaricare/)).toBeInTheDocument()
    expect(screen.getByLabelText('Nome della scheda')).toHaveValue('Cambiata altrove!')
    changed({ '/api/own-routines': [{ ...newer, title: 'Ultima' }] })
    await userEvent.click(screen.getByRole('button', { name: /Ricarica la scheda/ }))
    expect(await screen.findByDisplayValue('Ultima')).toBeInTheDocument()
  })

  const copy = (id: string, title: string, sourceHevyId: string | null, folder: string | null = null): OwnRoutine => ({
    ...mine,
    id,
    title,
    sourceHevyId,
    folder,
  })

  it('shows an imported copy only when its Hevy original would show', async () => {
    const phase = (id: string, state: string, routineIds: string[]) => ({
      id,
      state,
      routineIds,
      name: id,
      kind: 'OTHER',
      weeks: 1,
      notes: null,
      startsOn: '2026-12-29',
      endsOn: '2027-01-05',
      daysLeft: 3,
      position: 0,
    })
    changed({
      '/api/plans/active': {
        id: 'p',
        name: 'Anno',
        phases: [phase('a', 'CURRENT', ['r-1']), phase('b', 'UPCOMING', ['r-2'])],
      },
      '/api/own-routines': [
        copy('o1', 'Copia in corso', 'r-1'),
        copy('o2', 'Copia futura', 'r-2'),
        copy('o3', 'Copia archiviata', 'r-3'),
        copy('o4', 'Nata qui', null),
        copy('o5', 'Originale sparito', 'r-9'),
      ],
      '/api/routine-archive': [{ id: 'a1', routineId: 'r-3', movedOnHevy: true, hiddenInGhisa: false }],
    })
    open('/schede')
    expect(await screen.findByRole('heading', { name: 'Copia in corso' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nata qui' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Originale sparito' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Copia futura' })).not.toBeInTheDocument()
    // Archived but in no phase: the copy holds the user's changes, it stays.
    expect(screen.getByRole('heading', { name: 'Copia archiviata' })).toBeInTheDocument()
  })

  it('has one section per folder name, and one without folder', async () => {
    changed({
      '/api/own-routines': [copy('o1', 'Mia', null, 'rientro'), copy('o2', 'Sciolta mia', null)],
      '/api/routines': [
        { id: 'h1', title: 'Di Hevy', folderId: 7, exercises: [] },
        { id: 'h2', title: 'Sciolta Hevy', folderId: null, exercises: [] },
      ],
      '/api/routine-folders': [{ id: 7, title: 'Rientro', index: 0 }],
    })
    open('/schede')
    await screen.findByRole('heading', { name: 'Di Hevy' })
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual([
      'Rientro',
      'Senza cartella',
    ])
    expect(screen.getAllByRole('region')[0]).toHaveTextContent('2 schede')
  })

  it('keeps the routines of folders that differ only by case', async () => {
    changed({ '/api/own-routines': [copy('o1', 'Prima', null, 'Gambe'), copy('o2', 'Seconda', null, 'gambe')] })
    open('/schede')
    expect(await screen.findByRole('heading', { name: 'Prima' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Seconda' })).toBeInTheDocument()
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toHaveLength(2)
  })

  it('keeps the list on screen after a write when there is no plan', async () => {
    online()
    // The second request for the plan never answers, so a list waiting for it would stay gone.
    const first = globalThis.fetch
    let asked = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) =>
        url === '/api/plans/active' && asked++ > 0 ? new Promise<Response>(() => {}) : first(url, init),
      ),
    )
    open('/schede')
    const folder = await screen.findByRole('region', { name: 'Rientro' })
    await userEvent.click(within(folder).getByRole('button', { name: 'Elimina scheda' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sì, eliminala' }))
    await vi.waitFor(() => expect(asked).toBeGreaterThan(1))
    expect(folder).toBeInTheDocument() // the same node: the list never went back to loading
  })

  it('drops the values the replacing exercise does not use, and stops at 50 exercises', async () => {
    const calls = changed({
      '/api/exercise-templates': [
        { id: 'T1', title: 'Bench Press', type: 'weight_reps' },
        { id: 'P', title: 'Plank', type: 'duration' },
      ],
    })
    const first = open('/schede/mie/own-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Sostituisci Bench Press' }))
    await userEvent.type(screen.getByLabelText('Sostituisci con'), 'plank')
    await userEvent.click(screen.getByRole('button', { name: 'Scegli Plank' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salva scheda' }))
    await vi.waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    expect(JSON.parse(calls.find((c) => c.method === 'PUT')!.body!).exercises[0].sets).toMatchObject([
      { reps: null, weightKg: null },
    ])
    first.unmount()
    clearApiCache()
    changed({ '/api/own-routines': [{ ...mine, exercises: Array.from({ length: 50 }, () => mine.exercises[0]) }] })
    open('/schede/mie/own-1')
    expect(await screen.findByText(/al massimo 50 esercizi/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Aggiungi un esercizio')).not.toBeInTheDocument()
  }, 20000)

  it('says when the import skipped routines', async () => {
    changed({ '/api/own-routines/import': { imported: 1, skipped: 2 } })
    open('/profilo')
    await userEvent.click(await screen.findByRole('button', { name: 'Importa da Hevy' }))
    expect(await screen.findByText('Schede importate: 1. Non importate perché non leggibili: 2.')).toBeInTheDocument()
  })
})
