import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, vi } from 'vitest'
import { DeleteAccount } from '../features/profile/components/DeleteAccount'
import { AuthGate } from '../shared/api/AuthGate'
import { clearApiCache } from '../shared/hooks/useApi'
import { guidance } from '../shared/model/nutrition'
import { forgetPersonalData, keepCopy } from '../shared/offline/offlineCopy'
import { hasUnsent } from '../shared/offline/workoutStore'
import { App } from './App'

const person = (role: string) => ({ login: true, email: 'a@example.com', name: null, role })

/** `/api/me` answers with the given person; a DELETE with 204; everything else is an empty list. */
function backend(me: unknown, status = 200) {
  const fetch = vi.fn((path: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : path === '/api/me'
          ? new Response(JSON.stringify(me), { status })
          : new Response('[]', { status: 200 }),
    ),
  )
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const app = (path: string) =>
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
  window.history.pushState({}, '', '/')
})

describe('login page', () => {
  it('says the account is made at the first login and links the privacy page', async () => {
    backend({}, 401)
    render(
      <AuthGate>
        <p>app</p>
      </AuthGate>,
    )
    expect(await screen.findByText(/si crea da solo/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Privacy/ })).toHaveAttribute('href', '/privacy')
    expect(screen.queryByText(/sessione è scaduta/)).toBeNull()
  })

  it('says why it is back when someone was logged in from this browser', async () => {
    localStorage.setItem('ghisa.account', 'a@example.com')
    backend({}, 401)
    render(
      <AuthGate>
        <p>app</p>
      </AuthGate>,
    )
    expect(await screen.findByText(/sessione è scaduta/)).toBeInTheDocument()
  })

  it('shows the privacy page without asking who you are', () => {
    const fetch = backend({}, 401)
    window.history.pushState({}, '', '/privacy')
    render(
      <MemoryRouter initialEntries={['/privacy']}>
        <AuthGate>
          <p>app</p>
        </AuthGate>
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('an ordinary user', () => {
  it('has no section for Claude or Corpo, and their pages lead back', async () => {
    const fetch = backend(person('USER'))
    app('/chiedi')
    expect(await screen.findByText('Questa pagina non è disponibile per il tuo account.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Vai a Oggi' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('link', { name: 'Corpo' })).toBeNull()
    expect(screen.queryByRole('link', { name: /al coach|Chat/ })).toBeNull()
    expect(fetch.mock.calls.map(([path]) => path)).not.toContain('/api/conversations')
  })

  it('has no button that needs Claude or Hevy on the routines page', async () => {
    backend(person('USER'))
    app('/schede')
    expect(await screen.findByRole('link', { name: 'Nuova scheda' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sincronizza|Porta le schede/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /il coach|Una sola scheda/ })).toBeNull()
  })

  it('the administrator keeps them', async () => {
    backend(person('ADMIN'))
    app('/schede')
    expect(await screen.findByRole('link', { name: 'Chiedi al coach' })).toBeInTheDocument()
    cleanup()
    app('/profilo')
    expect(await screen.findByRole('button', { name: 'Sincronizza ora' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Porta le schede in Ghisa' })).toBeInTheDocument()
  })
})

describe('drafts and accounts', () => {
  it('drops the drafts left on a phone with no account kept', () => {
    localStorage.clear()
    localStorage.setItem('ghisa.draft.profile', '{}')
    keepCopy('/api/me', { email: 'a@example.com' })
    expect(localStorage.getItem('ghisa.draft.profile')).toBeNull()
  })
})

describe('deleting the account', () => {
  const show = () =>
    render(
      <AuthGate>
        <DeleteAccount />
      </AuthGate>,
    )

  it('warns about unsent workouts, deletes, and clears the phone', async () => {
    localStorage.setItem('ghisa.outbox', JSON.stringify([{ id: '1', owner: 'a@example.com', body: {} }]))
    const fetch = backend(person('USER'))
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign, pathname: '/profilo', search: '' })
    show()
    fireEvent.click(await screen.findByRole('button', { name: "Elimina l'account" }))
    expect(screen.getByText(/non ancora inviato: lo perdi/)).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalledWith('/api/account', expect.anything())
    fireEvent.click(screen.getByRole('button', { name: 'Sì, elimina tutto' }))
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'))
    expect(fetch).toHaveBeenCalledWith('/api/account', expect.objectContaining({ method: 'DELETE' }))
    expect(localStorage.getItem('ghisa.outbox')).toBeNull()
  })

  it('is not offered to the administrator', async () => {
    backend(person('ADMIN'))
    show()
    expect(await screen.findByText(/non si può cancellare/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "Elimina l'account" })).toBeNull()
  })
})

describe('a new ordinary user on Oggi', () => {
  it('is invited to make the first routine and offered no plan', async () => {
    const fetch = vi.fn((path: string) =>
      Promise.resolve(
        path === '/api/me'
          ? new Response(JSON.stringify(person('USER')))
          : path === '/api/plans/active'
            ? new Response('{}', { status: 404 })
            : path === '/api/summary'
              ? new Response(JSON.stringify({ lastWorkoutOn: null, daysSinceLastWorkout: null, signals: [] }))
              : new Response('[]'),
      ),
    )
    vi.stubGlobal('fetch', fetch)
    app('/')
    expect(await screen.findByRole('link', { name: 'Crea la prima scheda' })).toHaveAttribute(
      'href',
      '/schede/mie/nuova',
    )
    expect(await screen.findByRole('heading', { name: 'Questa settimana' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Crea il piano/ })).toBeNull()
  })

  it('is not told that anything goes to Claude', () => {
    expect(guidance(false)).not.toMatch(/coach/)
    expect(guidance(true)).toMatch(/servizio esterno/)
  })
})

describe('a shared phone', () => {
  it('keeps the unsent workouts of the other account', () => {
    localStorage.setItem(
      'ghisa.outbox',
      JSON.stringify([
        { id: '1', owner: 'a@example.com' },
        { id: '2', owner: 'b@example.com' },
      ]),
    )
    localStorage.setItem('ghisa.workout', JSON.stringify({ id: '3', owner: 'b@example.com', exercises: [] }))
    localStorage.setItem('ghisa.draft.x', 'mine')

    forgetPersonalData('a@example.com')

    expect(JSON.parse(localStorage.getItem('ghisa.outbox')!)).toEqual([{ id: '2', owner: 'b@example.com' }])
    expect(localStorage.getItem('ghisa.workout')).toContain('b@example.com')
    expect(localStorage.getItem('ghisa.draft.x')).toBeNull()
    expect(hasUnsent('a@example.com')).toBe(false)
    expect(hasUnsent('b@example.com')).toBe(true)
  })
})
