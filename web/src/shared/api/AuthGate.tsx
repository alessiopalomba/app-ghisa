import { LogOut } from 'lucide-react'
import { createContext, type ReactNode, useContext } from 'react'
import { Link } from 'react-router-dom'
import { confirmLeave } from '../hooks/unsaved'
import { invalidateApi, NEEDS_LOGIN, useApi } from '../hooks/useApi'
import { forgetPersonalData, wasLoggedIn } from '../offline/offlineCopy'
import { hasUnsent } from '../offline/workoutStore'
import { PrivacyPage } from '../ui/PrivacyPage'
import { PageTitle } from '../ui/ui'
import { csrfHeaders } from './csrf'

type Me = { login: boolean; email: string | null; name: string | null; role: string | null }

const MeContext = createContext<Me | null>(null)

/** Who is logged in; null while the login is off (development) or not known yet. */
export function useMe(): Me | null {
  return useContext(MeContext)
}

/** Claude and Hevy are the administrator's: the others do not get their buttons (the backend refuses them anyway). With the login off, everything shows. */
export function useIsAdmin(): boolean {
  const me = useMe()
  return !me?.login || me.role === 'ADMIN'
}

/** A page that needs Claude or Hevy: the others get a line that says why it is not there. */
export function AdminOnly({ title, children }: { title: string; children: ReactNode }) {
  if (useIsAdmin()) return children
  return (
    <>
      <PageTitle title={title} />
      <p className="state">Questa pagina non è disponibile per il tuo account.</p>
      <Link className="btn" to="/">
        Vai a Oggi
      </Link>
    </>
  )
}

/** Shows the login page until the backend knows who is using the app (ADR 0021); then the app. */
export function AuthGate({ children }: { children: ReactNode }) {
  // Readable before logging in, and while the backend is down.
  return window.location.pathname === '/privacy' ? <PrivacyPage /> : <LoginGate>{children}</LoginGate>
}

function LoginGate({ children }: { children: ReactNode }) {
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
      {denied && (
        <p role="alert" className="gate-error">
          Accesso non riuscito. Serve un account Google con l&apos;email verificata; se le registrazioni sono chiuse o i
          posti sono finiti entrano solo gli account già registrati.
        </p>
      )}
      {!denied && offerLogin && wasLoggedIn() && (
        <p role="status">La sessione è scaduta o è stata chiusa: accedi di nuovo per continuare.</p>
      )}
      {offerLogin ? (
        <>
          <a className="btn" href="/api/auth/google">
            Accedi con Google
          </a>
          <p>La prima volta l&apos;account si crea da solo, con il tuo account Google.</p>
        </>
      ) : (
        <>
          <p role="alert" className="gate-error">
            {message}
          </p>
          <button className="btn" type="button" onClick={invalidateApi}>
            Riprova
          </button>
        </>
      )}
      <a className="link" href="/privacy">
        Privacy: quali dati tiene Ghisa
      </a>
    </main>
  )
}

/** Ends the session on the backend and goes back to the login page. Not shown when there is no login. */
export function LogoutButton() {
  const me = useMe()
  if (!me?.login) return null
  const logout = () => {
    // First, or a form left open could write its draft again after the phone was cleared.
    if (!confirmLeave()) return
    if (
      hasUnsent(me.email) &&
      !window.confirm('Hai un allenamento non ancora inviato: uscendo lo cancello dal telefono. Esco?')
    )
      return
    void fetch('/api/logout', { method: 'POST', headers: csrfHeaders() })
      // Only once the session is really over: offline the user stays logged in, and keeps the workouts.
      .then((response) => {
        if (response.ok || response.status === 401) forgetPersonalData(me.email)
        window.location.assign('/')
      })
      .catch(() => window.alert('Per uscire serve la connessione: sei ancora dentro.'))
  }
  return (
    <button type="button" className="btn btn-ghost" onClick={logout} aria-label={`Esci (${me.email ?? ''})`}>
      <LogOut size={16} aria-hidden="true" />
      Esci
    </button>
  )
}
