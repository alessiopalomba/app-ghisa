import { useEffect, useState, useSyncExternalStore } from 'react'
import { dropCopies, dropCopy, isKept, keepCopy, readCopy } from '../offline/offlineCopy'

/** The backend answered, but with an error: unlike a network failure, no hint about the backend being off. */
export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

/** The message of a 404: lets a page treat "nothing there yet" as an answer, not a failure. */
export const NOT_FOUND = 'Non trovato'

/** The message of a 401: the session is missing or over, the login page takes over (ADR 0021). */
export const NEEDS_LOGIN = 'Accesso richiesto'

export type ApiState<T> =
  | { status: 'loading' }
  | {
      status: 'error'
      message: string
    } /** `stale`: an earlier answer, shown while (or because) the current one has not arrived. */
  | { status: 'ok'; data: T; stale?: boolean }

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
  return () => {
    listeners.delete(listener)
  }
}

/** Tells every page on screen that something was written: they reload in the background and keep showing the old data until the new arrives. */
export function invalidateApi(): void {
  writes += 1
  listeners.forEach((listener) => {
    listener()
  })
}

/** Forgets every answer: after a logout, and between tests. */
export function clearApiCache(): void {
  cache.clear()
}

/** How long to wait for a path whose copy is on the phone. */
const SLOW_MS = 5000

/**
 * GET with the copy kept on the phone as the way out, only when the backend cannot be reached (no network, or the proxy
 * in front answering 5xx). An answer of the backend, a 401 above all, always wins and drops the copy.
 * With `fresh` the copy is never the way out: for what is about to be edited and written back.
 */
export async function load<T>(path: string, fresh = false): Promise<T> {
  const kept = isKept(path)
  const copy = kept && !fresh ? readCopy<T>(path) : undefined
  try {
    const response = await (copy === undefined ? fetch(path) : fetch(path, { signal: AbortSignal.timeout(SLOW_MS) }))
    if (response.status === 401) throw new HttpError(NEEDS_LOGIN, 401)
    if (!response.ok)
      throw new HttpError(
        response.status === 404
          ? NOT_FOUND
          : response.status >= 500
            ? 'Qualcosa è andato storto. Riprova tra poco.'
            : 'La richiesta non è andata a buon fine. Riprova.',
        response.status,
      )
    const data = (await response.json()) as T
    if (kept) keepCopy(path, data)
    return data
  } catch (error) {
    if (error instanceof HttpError && error.status < 500) {
      if (error.status === 401) dropCopies()
      else if (kept) dropCopy(path)
    } else if (copy !== undefined) {
      return copy
    }
    throw error
  }
}

/** GET a JSON path of the backend; shows the last answer for it (if any) while it reloads, and reloads when the path or reloadKey changes. */
export function useApi<T>(path: string, reloadKey = 0, fresh = false): ApiState<T> {
  const written = useSyncExternalStore(subscribe, () => writes)
  const [state, setState] = useState<ApiState<T>>(() =>
    cache.has(path) ? { status: 'ok', data: cache.get(path) as T } : { status: 'loading' },
  )
  // Which request the data on screen answers: it differs from the current one from the very render a write is known.
  const wanted = `${path} ${reloadKey} ${written}`
  const [answered, setAnswered] = useState<string>()
  useEffect(() => {
    let cancelled = false
    setState(cache.has(path) ? { status: 'ok', data: cache.get(path) as T } : { status: 'loading' })
    load<T>(path, fresh)
      .then((data) => {
        cache.set(path, data)
        if (cancelled) return
        setState({ status: 'ok', data })
        setAnswered(wanted)
      })
      .catch((error: unknown) => {
        // A 404 or a login request makes the old answer wrong; any other failure keeps showing what we had.
        const stale =
          error instanceof Error && (error.message === NOT_FOUND || error.message === NEEDS_LOGIN)
            ? false
            : cache.has(path)
        if (!stale) cache.delete(path)
        if (!cancelled && !stale) {
          setState({
            status: 'error',
            message:
              error instanceof HttpError ? error.message : 'Ghisa non risponde: controlla la connessione e riprova.',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [path, reloadKey, written, fresh])
  return state.status === 'ok' && answered !== wanted ? { ...state, stale: true } : state
}
