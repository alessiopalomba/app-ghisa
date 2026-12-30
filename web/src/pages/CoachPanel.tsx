import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import type { ChatReply } from '../lib/types'

export const QUICK_QUESTION =
  'Guardando i miei dati e il mio stato di forma, dammi i 3 consigli più importanti per questa settimana, in un elenco breve.'

/** One tap to ask Claude what matters most this week; the full conversation lives on the chat page. */
export function CoachPanel() {
  const [reply, setReply] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ask = () => {
    setBusy(true)
    setError(null)
    sendJson<ChatReply>('POST', '/api/chat', { messages: [{ role: 'user', content: QUICK_QUESTION }] })
      .then((r) => setReply(r.reply))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setBusy(false))
  }

  return (
    <Panel title="Il consiglio di Claude">
      {reply == null && (
        <button className="btn btn-ghost" type="button" disabled={busy} onClick={ask}>
          <Sparkles size={16} aria-hidden="true" />
          {busy ? 'Claude sta pensando… (10-60 secondi)' : 'Cosa devo migliorare questa settimana?'}
        </button>
      )}
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      {reply != null && (
        <div className="bubble bubble-assistant">
          <p>{reply}</p>
        </div>
      )}
      <p className="mute fineprint">
        Non è un medico.{' '}
        <Link className="link" to="/chiedi">
          Continua nella chat
        </Link>
      </p>
    </Panel>
  )
}
