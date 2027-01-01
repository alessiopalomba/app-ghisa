import { useState } from 'react'
import { sendJson } from '../../../shared/api/api'

/** The note Claude proposes to remember (ADR 0026): nothing is saved until "Ricordalo" is pressed. */
export function NoteOffer({ note, onClose }: { note: string; onClose: () => void }) {
  const [state, setState] = useState<'ask' | 'busy' | 'saved'>('ask')
  const [error, setError] = useState<string | null>(null)
  const save = () => {
    setState('busy')
    setError(null)
    sendJson('POST', '/api/coach-notes', { text: note })
      .then(() => setState('saved'))
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Errore sconosciuto')
        setState('ask')
      })
  }
  if (state === 'saved')
    return (
      <p className="mute" role="status">
        Me lo ricordo. Le note si gestiscono nel Profilo.
      </p>
    )
  return (
    <div className="stack" role="group" aria-label="Nota proposta">
      <p>
        Vuoi che me lo ricordi? <strong>«{note}»</strong>
      </p>
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button className="btn" type="button" disabled={state === 'busy'} onClick={save}>
          Ricordalo
        </button>
        <button className="btn btn-ghost" type="button" onClick={onClose}>
          No, lascia
        </button>
      </div>
    </div>
  )
}
