import { useEffect, useState } from 'react'

/** The backend answered, but with an error: unlike a network failure, no hint about the backend being off. */
class HttpError extends Error {}

/** The message of a 404: lets a page treat "nothing there yet" as an answer, not a failure. */
export const NOT_FOUND = 'Non trovato'

/** The message of a 401: the session is missing or over, the login page takes over (ADR 0021). */
export const NEEDS_LOGIN = 'Accesso richiesto'

export type ApiState<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; data: T }

/** GET a JSON path of the backend; reloads when the path or reloadKey changes. */
export function useApi<T>(path: string, reloadKey = 0): ApiState<T> {
  const [state, setState] = useState<ApiState<T>>({ status: 'loading' })
  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    fetch(path)
      .then((response) => {
        if (response.status === 401) throw new HttpError(NEEDS_LOGIN)
        if (!response.ok) throw new HttpError(response.status === 404 ? NOT_FOUND : `Errore del server (${response.status})`)
        return response.json() as Promise<T>
      })
      .then((data) => !cancelled && setState({ status: 'ok', data }))
      .catch((error: unknown) => !cancelled && setState({
        status: 'error',
        message: error instanceof HttpError ? error.message : 'Il backend non risponde: è acceso su 127.0.0.1:8080?',
      }))
    return () => {
      cancelled = true
    }
  }, [path, reloadKey])
  return state
}