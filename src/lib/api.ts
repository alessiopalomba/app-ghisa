/** Sends JSON to the backend and returns the JSON answer. Errors carry a message the user can read. */
export async function sendJson<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error('Il backend non risponde: è acceso su 127.0.0.1:8080?')
  }
  if (response.status === 400) throw new Error('Dati non validi: controlla i campi e riprova.')
  if (response.status === 404) throw new Error('Non trovato: ricarica la pagina.')
  if (response.status === 503) throw new Error(await claudeMessage(response))
  if (!response.ok) throw new Error(`Errore del server (${response.status})`)
  return response.json() as Promise<T>
}

/** The backend explains why Claude could not answer (busy, too slow, not installed...). */
async function claudeMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown }
    if (typeof body.message === 'string' && body.message) return body.message
  } catch {
    // The answer had no readable body: fall through to the generic text.
  }
  return 'Claude non è disponibile in questo momento: riprova.'
}
