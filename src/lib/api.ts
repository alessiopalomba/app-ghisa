/** Sends JSON to the backend and returns the JSON answer. A 400 means the data was refused, with a message for the user. */
export async function sendJson<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error('Il backend non risponde: è acceso su 127.0.0.1:8080?')
  }
  if (response.status === 400) throw new Error('Dati non validi: controlla i campi e riprova.')
  if (response.status === 404) throw new Error('Non trovato: ricarica la pagina.')
  if (!response.ok) throw new Error(`Errore del server (${response.status})`)
  return response.json() as Promise<T>
}
