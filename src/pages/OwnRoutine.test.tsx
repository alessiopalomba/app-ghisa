import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { AuthGate } from '../components/AuthGate'
import { keepOffline } from '../lib/keepOffline'
import { toEdit, toOwnBody } from '../lib/ownRoutine'
import { leastRecent } from '../lib/today'
import { clearApiCache } from '../lib/useApi'
import { readActive } from '../lib/workoutStore'
import type { OwnRoutine, WorkoutSummary } from '../lib/types'

const set = { type: 'normal', weightKg: 40, reps: 8, durationSeconds: null, distanceMeters: null }
const mine: OwnRoutine = {
  id: 'own-1', title: 'Spinta mia', folder: 'Rientro', sourceHevyId: 'r-1', updatedAt: '2026-12-29T10:00:00Z',
  exercises: [{ templateId: 'T1', title: 'Bench Press', restSeconds: 120, notes: 'Piano\nStretto', sets: [set] }],
}
const answers: Record<string, unknown> = {
  '/api/me': { login: true, email: 'a@example.com', name: 'A', role: 'USER' },
  '/api/own-routines': [mine],
  '/api/routines': [{ id: 'r-1', title: 'Spinta Hevy', folderId: null, exercises: [] }, { id: 'r-2', title: 'Gambe', folderId: null, exercises: [] }],
  '/api/exercise-templates': [{ id: 'T1', title: 'Bench Press', type: 'weight_reps' }, { id: 'T2', title: 'Squat', type: 'weight_reps' }],
  '/api/last-sets': [],
}

function online() {
  const calls: { method: string; url: string; body?: string }[] = []
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    calls.push({ method, url, body: init?.body as string | undefined })
    if (method === 'DELETE') return Promise.resolve(new Response(null, { status: 204 }))
    const answer = url.endsWith('/import') ? { imported: 2 } : answers[url] ?? []
    return Promise.resolve(new Response(JSON.stringify(answer), { status: url === '/api/plans/active' ? 404 : 200 }))
  }))
  return calls
}
const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><AuthGate><App /></AuthGate></MemoryRouter>)

afterEach(() => {
  vi.unstubAllGlobals()
  clearApiCache()
  localStorage.clear()
})

describe('own routines', () => {
  it('lists them by folder, hides the imported Hevy one, imports and deletes after a yes', async () => {
    const calls = online()
    open('/schede')
    const folder = await screen.findByRole('region', { name: 'Rientro' })
    expect(within(folder).getByRole('link', { name: 'Inizia' })).toHaveAttribute('href', '/allenati/own-1')
    expect(await screen.findByText('Gambe')).toBeInTheDocument()
    expect(screen.queryByText('Spinta Hevy')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Importa da Hevy' }))
    expect(await screen.findByText('Schede importate: 2.')).toBeInTheDocument()
    await userEvent.click(within(folder).getByRole('button', { name: 'Elimina' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Sì, eliminala' }))
    expect(calls.find((c) => c.method === 'DELETE')?.url).toBe('/api/own-routines/own-1')
  })

  it('creates a routine with a client id and keeps what was typed when saving fails', async () => {
    const calls = online()
    open('/schede/mie/nuova')
    await userEvent.type(await screen.findByLabelText('Nome della scheda'), 'Tirata')
    await userEvent.type(screen.getByLabelText('Aggiungi un esercizio'), 'squat')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi Squat' }))
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
    await userEvent.click(screen.getByRole('button', { name: 'Salva scheda' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Il backend non risponde')
    expect(screen.getByLabelText('Nome della scheda')).toHaveValue('Tirata')
    const after = online()
    await userEvent.click(screen.getByRole('button', { name: 'Salva scheda' }))
    await vi.waitFor(() => expect(after.some((c) => c.method === 'PUT')).toBe(true))
    const put = after.find((c) => c.method === 'PUT')!
    expect(put.url).toMatch(/^\/api\/own-routines\/[0-9a-f-]{36}$/)
    expect(JSON.parse(put.body!)).toMatchObject({ title: 'Tirata', folder: null, exercises: [{ templateId: 'T2', restSeconds: 90 }] })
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
    expect(JSON.parse(calls.find((c) => c.method === 'PUT')!.body!).exercises).toEqual(
      [{ templateId: 'T2', title: 'Squat', restSeconds: 120, notes: null, sets: [{ ...set, weightKg: null }] }])
  })

  it('starts a workout from an own routine without network, with its rest', async () => {
    online()
    const first = render(<AuthGate><p>app</p></AuthGate>)
    await screen.findByText('app')
    await keepOffline()
    first.unmount()
    clearApiCache()
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
    open('/allenati/own-1')
    expect(await screen.findByRole('button', { name: 'Serie 1 fatta' })).toBeInTheDocument()
    expect(readActive()?.exercises[0].restSeconds).toBe(120)
  })

  it('survives the round trip and counts the history of the Hevy routine it came from', () => {
    expect(toOwnBody(toEdit(mine))).toEqual({ title: mine.title, folder: mine.folder, exercises: mine.exercises })
    const done = [{ routineId: 'r-1', startTime: '2026-12-20T10:00:00Z' }] as WorkoutSummary[]
    const routine = (id: string, sourceHevyId: string | null) => ({ id, title: id, folderId: null, exercises: [], sourceHevyId })
    expect(leastRecent([routine('own-1', 'r-1'), routine('own-2', null)], done)?.id).toBe('own-2')
  })
})
