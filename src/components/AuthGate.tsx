import { LogOut } from 'lucide-react'
import { createContext, useContext, type ReactNode } from 'react'
import { csrfHeaders } from '../lib/csrf'
import { NEEDS_LOGIN, useApi } from '../lib/useApi'
import { forgetPersonalData } from '../lib/offlineCopy'
import { hasUnsent } from '../lib/workoutStore'

type Me = { login: boolean; email: string | null; name: string | null; role: string | null }

const MeContext = createContext<Me | null>(null)

/** Who is logged in; null while the login is off (development) or not known yet. */
export function useMe(): Me | null {
  return useContext(MeContext)
}

/** Shows the login page until the backend knows who is using the app (ADR 0021); then the app. */
export function AuthGate({ children }: { children: ReactNode }) {
  const me = useApi<Me>('/api/me')
  if (me.status === 'loading') return <p className="gate-note">Carico…</p>
  if (me.status === 'error') return <LoginPage message={me.message} offerLogin={me.message === NEEDS_LOGIN} />
  return <MeContext.Provider value={me.data}>{children}</MeContext.Provider>
}

function LoginPage({ message, offerLogin }: { message: string; offerLogin: boolean }) {
  const denied = new URLSearchParams(window.location.search).get('accesso') === 'negato'
  return (
    <main className="gate">
      <h1 className="brand">GHISA</h1>
      <p>I tuoi allenamenti, in un posto solo.</p>
      {denied && <p role="alert" className="gate-error">Questo account Google non è tra quelli invitati.</p>}
      {offerLogin ? (
        <a className="btn" href="/api/auth/google">Accedi con Google</a>
      ) : (
        <p role="alert" className="gate-error">{message}</p>
      )}
    </main>
  )
}

/** Ends the session on the backend and goes back to the login page. Not shown when there is no login. */
export function LogoutButton() {
  const me = useMe()
  if (!me?.login) return null
  const logout = () => {
    if (hasUnsent() && !window.confirm('Hai un allenamento non ancora inviato: uscendo lo cancello dal telefono. Esco?')) return
    void fetch('/api/logout', { method: 'POST', headers: csrfHeaders() })
      // Only once the session is really over: offline the user stays logged in, and keeps the workouts.
      .then((response) => {
        if (response.ok || response.status === 401) forgetPersonalData()
        window.location.assign('/')
      })
      .catch(() => window.alert('Per uscire serve la connessione: sei ancora dentro.'))
  }
  return (
    <button type="button" className="icon-btn" onClick={logout} aria-label={`Esci (${me.email ?? ''})`} title="Esci">
      <LogOut size={18} aria-hidden="true" />
    </button>
  )
}
