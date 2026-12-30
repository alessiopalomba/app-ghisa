import { render, screen } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { AuthGate, LogoutButton } from './AuthGate'

function answer(status: number, body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))),
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('AuthGate', () => {
  it('shows the login page when the backend says 401', async () => {
    answer(401, {})
    render(
      <AuthGate>
        <p>segreto</p>
      </AuthGate>,
    )
    expect(await screen.findByRole('link', { name: 'Accedi con Google' })).toHaveAttribute('href', '/api/auth/google')
    expect(screen.queryByText('segreto')).toBeNull()
  })

  it('shows the app and a logout button once logged in', async () => {
    answer(200, { login: true, email: 'a@example.com', name: 'A', role: 'ADMIN' })
    render(
      <AuthGate>
        <p>app</p>
        <LogoutButton />
      </AuthGate>,
    )
    expect(await screen.findByText('app')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Esci (a@example.com)' })).toBeInTheDocument()
  })

  it('shows the app with no logout button when the login is off', async () => {
    answer(200, { login: false, email: null, name: null, role: null })
    render(
      <AuthGate>
        <p>app</p>
        <LogoutButton />
      </AuthGate>,
    )
    expect(await screen.findByText('app')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Esci/ })).toBeNull()
  })

  it('does not offer the login when the backend is simply down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('down'))),
    )
    render(
      <AuthGate>
        <p>app</p>
      </AuthGate>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Il backend non risponde')
    expect(screen.queryByRole('link', { name: 'Accedi con Google' })).toBeNull()
  })
})
