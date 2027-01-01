import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthGate, LogoutButton } from '../shared/api/AuthGate'
import { clearApiCache } from '../shared/hooks/useApi'
import { withQueued } from '../shared/model/workout'
import { keepOffline } from '../shared/offline/keepOffline'
import { readActive, readOutbox } from '../shared/offline/workoutStore'
import { App } from './App'

const set = {
  type: 'normal',
  weightKg: 40,
  reps: 8,
  repRangeStart: null,
  repRangeEnd: null,
  distanceMeters: null,
  durationSeconds: null,
  customMetric: null,
}
const answers: Record<string, unknown> = {
  '/api/me': { login: true, email: 'a@example.com', name: 'A', role: 'USER' },
  '/api/own-routines': [
    {
      id: 'r-1',
      title: 'Spinta',
      folder: null,
      sourceHevyId: null,
      updatedAt: '',
      exercises: [{ templateId: 'T1', title: 'Bench Press', restSeconds: 90, notes: null, sets: [set] }],
    },
  ],
  '/api/exercise-templates': [{ id: 'T1', title: 'Bench Press', type: 'weight_reps' }],
  '/api/last-sets': [],
}

const online = () =>
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(JSON.stringify(answers[url] ?? []), { status: url === '/api/plans/active' ? 404 : 200 }),
      ),
    ),
  )
const offline = () =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  )
const status = (code: number) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response('{}', { status: code }))),
  )
const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthGate>
        <App />
      </AuthGate>
    </MemoryRouter>,
  )

/** A first opening with network, then the page is closed. */
async function openedOnce() {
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
}

afterEach(() => vi.unstubAllGlobals())

describe('without network', () => {
  it('starts and finishes a workout, and keeps it queued across a reload', async () => {
    await openedOnce()
    offline()
    const page = open('/allenati/r-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Serie 1 fatta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Termina allenamento' }))
    expect(readActive()).toBeNull()
    page.unmount()
    clearApiCache()
    open('/')
    expect(await screen.findByText('Allenamento salvato sul telefono, da inviare.')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Inizia Spinta' })).toBeInTheDocument()
    expect(readOutbox()).toHaveLength(1)
  })

  it('lets the last user in when the proxy says the backend is down, never on a 401', async () => {
    await openedOnce()
    status(502)
    const down = render(
      <AuthGate>
        <p>app</p>
      </AuthGate>,
    )
    expect(await screen.findByText('app')).toBeInTheDocument()
    down.unmount()
    clearApiCache()

    status(401)
    const out = render(
      <AuthGate>
        <p>app</p>
      </AuthGate>,
    )
    expect(await screen.findByRole('link', { name: 'Accedi con Google' })).toBeInTheDocument()
    out.unmount()
    clearApiCache()

    offline()
    render(
      <AuthGate>
        <p>app</p>
      </AuthGate>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Ghisa non risponde')
  })

  it('leaves nothing personal after logout', async () => {
    await openedOnce()
    localStorage.setItem('ghisa-theme', 'dark')
    sessionStorage.setItem('ghisa.chat', '[]')
    online()
    vi.stubGlobal('location', { ...window.location, assign: vi.fn() })
    render(
      <AuthGate>
        <LogoutButton />
      </AuthGate>,
    )
    await userEvent.click(await screen.findByRole('button', { name: /Esci/ }))
    await vi.waitFor(() => expect(window.location.assign).toHaveBeenCalled())
    expect(Object.keys(localStorage)).toEqual(['ghisa-theme'])
    expect(sessionStorage.length).toBe(0)
    localStorage.clear()
  })

  it('prefills from a workout still in the queue when it is the latest', () => {
    const sent = [{ templateId: 'T1', workoutId: 'w', startTime: '2026-12-01T10:00:00Z', sets: [] }]
    const queued = (startTime: string) => ({
      title: 't',
      routineId: 'r',
      startTime,
      endTime: startTime,
      sets: [
        {
          exerciseIndex: 0,
          templateId: 'T1',
          exerciseTitle: 'B',
          setIndex: 0,
          type: 'normal',
          weightKg: 45,
          reps: 8,
          durationSeconds: null,
          distanceMeters: null,
          completedAt: startTime,
        },
      ],
    })
    expect(withQueued(sent, [queued('2026-12-02T10:00:00Z')])[0].sets[0].weightKg).toBe(45)
    expect(withQueued(sent, [queued('2026-11-01T10:00:00Z')])[0].sets).toEqual([])
  })
})
