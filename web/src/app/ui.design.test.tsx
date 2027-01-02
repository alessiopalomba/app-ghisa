import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { afterEach, vi } from 'vitest'
import { AuthGate } from '../shared/api/AuthGate'
import { clearApiCache } from '../shared/hooks/useApi'
import { saveActive } from '../shared/offline/workoutStore'
import { Menu } from '../shared/ui/ui'
import { App } from './App'

function RouteControls() {
  const navigate = useNavigate()
  return (
    <>
      <button type="button" onClick={() => navigate('/panoramica')}>
        Apri progressi
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Indietro
      </button>
      <App />
    </>
  )
}

/** Behaviours asked by the design review. */

const routine = { id: 'own-1', title: 'Forza', folder: null, updatedAt: '2026-01-01', exercises: [] }
const workout = {
  summary: { id: 'w1', title: 'Gambe', startTime: '2026-01-02T10:00:00Z', source: 'HEVY', exercises: 1, sets: 1 },
  sets: [{ exerciseIndex: 0, exerciseTitle: 'Squat (Barbell)', templateId: 't1', setIndex: 0, type: 'normal' }],
}

function backend(answers: Record<string, unknown>) {
  const fetch = vi.fn((path: string) =>
    Promise.resolve(
      path in answers
        ? new Response(JSON.stringify(answers[path]), { status: 200 })
        : new Response('{}', { status: 404 }),
    ),
  )
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  clearApiCache()
})

it('reports the expanded state of the compact menu button', async () => {
  render(
    <MemoryRouter>
      <Menu label="Altre azioni" compact>
        <button type="button">Azione</button>
      </Menu>
    </MemoryRouter>,
  )
  const toggle = screen.getByRole('button', { name: 'Altre azioni' })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
})

it('resets scroll on forward route changes and leaves browser back alone', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  render(
    <MemoryRouter initialEntries={['/allenamenti']}>
      <RouteControls />
    </MemoryRouter>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Apri progressi' }))
  await waitFor(() => expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0 }))
  scroll.mockClear()
  await userEvent.click(screen.getByRole('button', { name: 'Indietro' }))
  expect(scroll).not.toHaveBeenCalled()
})

it('says a server failure in plain words, and «Riprova» reads again', async () => {
  let down = true
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        down ? new Response('{}', { status: 500 }) : new Response(JSON.stringify(workout), { status: 200 }),
      ),
    ),
  )
  at('/allenamenti/w1')
  expect(await screen.findByRole('heading', { name: 'Allenamento non caricato' })).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Qualcosa è andato storto. Riprova tra poco.')
  down = false
  await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
  expect(await screen.findByRole('cell', { name: 'Normale' })).toBeInTheDocument()
  expect(screen.getByRole('columnheader', { name: 'Carico' })).toBeInTheDocument()
})

it('offers «Riprova» on the login page when the backend answers 500', async () => {
  let down = true
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        down
          ? new Response('{}', { status: 500 })
          : new Response(JSON.stringify({ login: false, email: null, name: null, role: null }), { status: 200 }),
      ),
    ),
  )
  render(
    <MemoryRouter>
      <AuthGate>
        <p>app</p>
      </AuthGate>
    </MemoryRouter>,
  )
  const retry = await screen.findByRole('button', { name: 'Riprova' })
  expect(screen.getByRole('alert')).toHaveClass('gate-error')
  down = false
  await userEvent.click(retry)
  expect(await screen.findByText('app')).toBeInTheDocument()
})

it('does not save an empty routine, and says why', async () => {
  backend({ '/api/own-routines': [], '/api/exercise-templates': [{ id: 't', title: 'Squat', custom: false }] })
  at('/schede/mie/nuova')
  const save = await screen.findByRole('button', { name: 'Salva scheda' })
  expect(save).toBeDisabled()
  expect(save).toHaveAccessibleDescription('Per salvare serve un nome e almeno un esercizio.')
})

it('leaves «Riprendi» as the only primary button while a workout is under way', async () => {
  saveActive({
    id: 'a',
    owner: null,
    routineId: 'own-1',
    title: 'Forza',
    restUntil: null,
    exercises: [
      {
        key: 'e',
        templateId: 't1',
        title: 'Squat (Barbell)',
        sets: [{ type: 'normal', completedAt: '2026-01-01T10:00:00Z' }],
      },
    ],
  } as unknown as Parameters<typeof saveActive>[0])
  backend({
    '/api/own-routines': [routine],
    '/api/routines': [],
    '/api/routine-folders': [],
    '/api/routine-archive': [],
    '/api/workouts': [],
  })
  const { container } = at('/schede')
  expect(await screen.findByRole('heading', { name: 'Forza' })).toBeInTheDocument()
  await waitFor(() =>
    expect([...container.querySelectorAll('main .btn:not(.btn-ghost)')].map((b) => b.textContent)).toEqual([
      'Riprendi',
    ]),
  )
})

it('starts from Schede only the routine to do, at the top; the others are closed', async () => {
  backend({
    '/api/own-routines': [routine, { ...routine, id: 'own-2', title: 'Spinta' }],
    '/api/routines': [],
    '/api/routine-folders': [],
    '/api/routine-archive': [],
    '/api/workouts': [],
  })
  const { container } = at('/schede')
  await screen.findByRole('heading', { name: 'Forza' })
  const primary = container.querySelectorAll('main .btn:not(.btn-ghost)')
  expect([...primary].map((b) => b.getAttribute('href'))).toEqual(['/allenati/own-1'])
  const closed = container.querySelectorAll('.routine-closed')
  expect(closed).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Spinta' })).toHaveAttribute('aria-expanded', 'false')
  expect(closed[0].querySelector('a[href="/allenati/own-2"]')).not.toBeNull()
  expect(closed[0].querySelector('table')).toBeNull()
  expect(closed[0]).toHaveTextContent('Spinta')
})

it('invites someone with no routine once, with the button that makes it', async () => {
  backend({
    '/api/me': { login: true, email: 'u@example.com', name: 'U', role: 'USER' },
    '/api/own-routines': [],
    '/api/routines': [],
    '/api/routine-folders': [],
    '/api/routine-archive': [],
    '/api/workouts': [],
  })
  render(
    <MemoryRouter initialEntries={['/schede']}>
      <AuthGate>
        <App />
      </AuthGate>
    </MemoryRouter>,
  )
  expect(await screen.findByRole('link', { name: 'Crea la prima scheda' })).toHaveAttribute('href', '/schede/mie/nuova')
  expect(screen.queryByRole('link', { name: 'Nuova scheda' })).toBeNull()
  expect(screen.queryByText(/amministratore|Hevy/)).toBeNull()
})

it('keeps «Chiedi» in the header, but not on the workout screen', async () => {
  backend({})
  const first = at('/schede')
  expect(await screen.findByRole('link', { name: 'Chiedi al coach' })).toHaveAttribute('href', '/chiedi')
  first.unmount()
  at('/allenati/own-1')
  expect(screen.queryByRole('link', { name: 'Chiedi al coach' })).toBeNull()
})

it('offers no dead end in Piano to someone who cannot make a plan', async () => {
  backend({ '/api/me': { login: true, email: 'u@example.com', name: 'U', role: 'USER' }, '/api/workouts': [] })
  render(
    <MemoryRouter initialEntries={['/piano']}>
      <AuthGate>
        <App />
      </AuthGate>
    </MemoryRouter>,
  )
  expect(await screen.findByRole('link', { name: 'Apri le schede' })).toHaveAttribute('href', '/schede')
  expect(screen.queryByText(/amministratore|Claude che/)).toBeNull()
})

it('shows one error in Cibo when the diary cannot be read', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response('{}', { status: 500 }))),
  )
  at('/cibo')
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Riprova' })).toHaveLength(1))
  await waitFor(() => expect(screen.queryByText('Integratori di oggi')).toBeNull())
  expect(screen.getAllByRole('alert')).toHaveLength(1)
})

it('names a custom activity factor with the comma', async () => {
  backend({
    '/api/nutrition/goal': { goal: { goal: 'CUT', activityFactor: 1.5 }, targets: null, missing: [], notes: [] },
  })
  at('/cibo/obiettivo')
  // In reading too, then in the field.
  expect(await screen.findByText('1,5')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Modifica' }))
  expect(screen.getByRole('option', { name: 'Personalizzato (1,5)' })).toBeInTheDocument()
})
