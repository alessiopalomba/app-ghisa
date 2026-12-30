import { csrfHeaders } from './csrf'
import { HttpError, invalidateApi } from './useApi'

/** What the user is told when the backend answers with an error. Messages the backend wrote for the user win. */
const FALLBACK: Record<number, string> = {
  400: 'Dati non validi: controlla i campi e riprova.',
  403: 'Non permesso.',
  404: 'Non trovato: ricarica la pagina.',
  409: 'La scheda è cambiata nel frattempo: ricaricala e rifai le modifiche.',
  502: 'Hevy non ha risposto come previsto: riprova tra poco.',
  503: 'Il servizio non è disponibile in questo momento: riprova.',
}

/** Sends JSON to the backend and returns the JSON answer. Errors carry a message the user can read. */
export async function sendJson<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json', ...csrfHeaders() },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error('Ghisa non risponde: controlla la connessione e riprova.')
  }
  if (response.status === 401) {
    window.location.reload() // the session is over: the login page takes over (ADR 0021)
    throw new Error('Sessione scaduta: accedi di nuovo.')
  }
  if (!response.ok) throw new HttpError(await errorMessage(response), response.status)
  // A write changes what the pages show; asking Claude or computing a proposal does not.
  // Looking for the suggestion of the meal (ADR 0036) is not a write either: the box itself asks for it.
  if (!/\/(chat|advice)$|proposals$|linked-changes$|meal-coach\/now/.test(path)) invalidateApi()
  if (response.status === 204) return undefined as T
  try {
    return (await response.json()) as T
  } catch {
    throw new Error('Ghisa ha risposto in modo illeggibile: ricarica per controllare, poi riprova.')
  }
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown }
    if (typeof body.message === 'string' && body.message) return body.message
  } catch {
    // No readable body: use the generic text for the status.
  }
  return FALLBACK[response.status] ?? 'Qualcosa è andato storto. Riprova tra poco.'
}
