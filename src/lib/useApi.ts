import { useEffect, useState, useSyncExternalStore } from 'react'

/** The backend answered, but with an error: unlike a network failure, no hint about the backend being off. */
class HttpError extends Error {}

/** The message of a 404: lets a page treat "nothing there yet" as an answer, not a failure. */
export const NOT_FOUND = 'Non trovato'

/** The message of a 401: the session is missing or over, the login page takes over (ADR 0021). */
export const NEEDS_LOGIN = 'Accesso richiesto'

export type ApiState<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; data: T }

/**
 * The last good answer of each path. A page that was seen before opens at once with it and refreshes in the background, so
 * moving between sections does not wait for the backend again. It lives in memory only: a reload starts clean.
 */
const cache = new Map<string, unknown>()

/** Counts the writes made through the app: every page on screen reloads its data when it changes. */
let writes = 0
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Tells every page on screen that something was written: they reload in the background and keep showing the old data until the new arrives. */
export function invalidateApi(): void {
  writes += 1
  listeners.forEach((listener) => listener())
}

/** Forgets every answer: after a logout, and between tests. */
export function clearApiCache(): void {
  cache.clear()
}

/** GET a JSON path of the backend; shows the last answer for it (if any) while it reloads, and reloads when the path or reloadKey changes. */
export function useApi<T>(path: string, reloadKey = 0): ApiState<T> {
  const written = useSyncExternalStore(subscribe, () => writes)
  const [state, setState] = useState<ApiState<T>>(() => (cache.has(path) ? { status: 'ok', data: cache.get(path) as T } : { status: 'loading' }))
  useEffect(() => {
    let cancelled = false
    setState(cache.has(path) ? { status: 'ok', data: cache.get(path) as T } : { status: 'loading' })
    fetch(path)
      .then((response) => {
        if (response.status === 401) throw new HttpError(NEEDS_LOGIN)
        if (!response.ok) throw new HttpError(response.status === 404 ? NOT_FOUND : `Errore del server (${response.status})`)
        return response.json() as Promise<T>
      })
      .then((data) => {
        cache.set(path, data)
        if (!cancelled) setState({ status: 'ok', data })
      })
      .catch((error: unknown) => {
        // A 404 or a login request makes the old answer wrong; any other failure keeps showing what we had.
        const stale = error instanceof Error && (error.message === NOT_FOUND || error.message === NEEDS_LOGIN) ? false : cache.has(path)
        if (!stale) cache.delete(path)
        if (!cancelled && !stale) {
          setState({
            status: 'error',
            message: error instanceof HttpError ? error.message : 'Il backend non risponde: controlla la connessione e riprova.',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [path, reloadKey, written])
  return state
}
