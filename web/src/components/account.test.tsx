import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, vi } from 'vitest'
import { App } from '../App'
import { clearApiCache } from '../lib/useApi'
import { AuthGate } from './AuthGate'
import { DeleteAccount } from './DeleteAccount'

const person = (role: string) => ({ login: true, email: 'a@example.com', name: null, role })

/** `/api/me` answers with the given person; a DELETE with 204; everything else is an empty list. */
function backend(me: unknown, status = 200) {
  const fetch = vi.fn((path: string, init?: RequestInit) => Promise.resolve(
    init?.method === 'DELETE' ? new Response(null, { status: 204 })
      : path === '/api/me' ? new Response(JSON.stringify(me), { status }) : new Response('[]', { status: 200 })))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const app = (path: string) => render(<MemoryRouter initialEntries={[path]}><AuthGate><App /></AuthGate></MemoryRouter>)

afterEach(() => {
  vi.unstubAllGlobals()
  clearApiCache()
  localStorage.clear()
  window.history.pushState({}, '', '/')
})

describe('login page', () => {
  it('says the account is made at the first login and links the privacy page', async () => {
    backend({}, 401)
    render(<AuthGate><p>app</p></AuthGate>)
    expect(await screen.findByText(/si crea da solo/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Privacy/ })).toHaveAttribute('href', '/privacy')
    expect(screen.queryByText(/sessione è scaduta/)).toBeNull()
  })

  it('says why it is back when someone was logged in from this browser', async () => {
    localStorage.setItem('ghisa.account', 'a@example.com')
    backend({}, 401)
    render(<AuthGate><p>app</p></AuthGate>)
    expect(await screen.findByText(/sessione è scaduta/)).toBeInTheDocument()
  })

  it('shows the privacy page without asking who you are', () => {
    const fetch = backend({}, 401)
    window.history.pushState({}, '', '/privacy')
    render(<MemoryRouter initialEntries={['/privacy']}><AuthGate><p>app</p></AuthGate></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('an ordinary user', () => {
  it('has no section for Claude, and its page says why', async () => {
    const fetch = backend(person('USER'))
    app('/chiedi')
    expect(await screen.findByText(/collegati solo all'account dell'amministratore/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Claude/ })).toBeNull()
    expect(fetch.mock.calls.map(([path]) => path)).not.toContain('/api/conversations')
  })

  it('has no button that needs Claude or Hevy on the routines page', async () => {
    backend(person('USER'))
    app('/schede')
    expect(await screen.findByRole('link', { name: 'Nuova scheda' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sincronizza|Importa da Hevy/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /Claude|Una sola scheda/ })).toBeNull()
  })

  it('the administrator keeps them', async () => {
    backend(person('ADMIN'))
    app('/schede')
    expect(await screen.findByRole('button', { name: 'Sincronizza ora' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Chiedi a Claude/ })).toBeInTheDocument()
  })
})

describe('deleting the account', () => {
  const show = () => render(<AuthGate><DeleteAccount /></AuthGate>)

  it('warns about unsent workouts, deletes, and clears the phone', async () => {
    localStorage.setItem('ghisa.outbox', JSON.stringify([{ id: '1', owner: 'a@example.com', body: {} }]))
    const fetch = backend(person('USER'))
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign, pathname: '/profilo', search: '' })
    show()
    fireEvent.click(await screen.findByRole('button', { name: "Cancella l'account" }))
    expect(screen.getByText(/non ancora inviato: lo perdi/)).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalledWith('/api/account', expect.anything())
    fireEvent.click(screen.getByRole('button', { name: 'Sì, cancella tutto' }))
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'))
    expect(fetch).toHaveBeenCalledWith('/api/account', expect.objectContaining({ method: 'DELETE' }))
    expect(localStorage.getItem('ghisa.outbox')).toBeNull()
  })

  it('is not offered to the administrator', async () => {
    backend(person('ADMIN'))
    show()
    expect(await screen.findByText(/non si può cancellare/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "Cancella l'account" })).toBeNull()
  })
})
