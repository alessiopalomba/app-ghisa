import { Download, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { sendJson } from '../lib/api'

type Message = { text: string; error: boolean } | null

const messageOf = (e: unknown) => ({ text: e instanceof Error ? e.message : 'Errore sconosciuto', error: true })

function Outcome({ message }: { message: Message }) {
  if (!message) return null
  return (
    <span role={message.error ? 'alert' : 'status'} className={message.error ? 'state state-error' : 'mute'}>
      {message.text}
    </span>
  )
}

/** The copy of the routines still only on Hevy. */
function ImportRoutines() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<Message>(null)
  const run = () => {
    setBusy(true)
    setMessage(null)
    sendJson<{ imported: number; skipped?: number }>('POST', '/api/own-routines/import', {})
      .then(({ imported, skipped = 0 }) => {
        const done =
          imported > 0 ? `Schede importate: ${imported}.` : skipped > 0 ? '' : 'Niente di nuovo da importare.'
        const left = skipped > 0 ? `Non importate perché non leggibili: ${skipped}.` : ''
        setMessage({ text: [done, left].filter(Boolean).join(' '), error: false })
      })
      .catch((e: unknown) => setMessage(messageOf(e)))
      .finally(() => setBusy(false))
  }
  return (
    <>
      <button className="btn btn-ghost" type="button" disabled={busy} onClick={run}>
        <Download size={16} aria-hidden="true" />
        {busy ? 'Importo…' : 'Importa da Hevy'}
      </button>
      <Outcome message={message} />
    </>
  )
}

/** Pulls the latest from Hevy now (the schedule does it too). */
function SyncNow() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<Message>(null)
  const run = () => {
    setBusy(true)
    setMessage(null)
    sendJson<{ message: string }>('POST', '/api/sync', {})
      .then((answer) => setMessage({ text: answer.message, error: false }))
      .catch((e: unknown) => setMessage(messageOf(e)))
      .finally(() => setBusy(false))
  }
  return (
    <>
      <button className="btn btn-ghost" type="button" disabled={busy} onClick={run}>
        <RefreshCw size={16} aria-hidden="true" />
        {busy ? 'Sincronizzo…' : 'Sincronizza ora'}
      </button>
      <Outcome message={message} />
    </>
  )
}

export function HevyActions() {
  return (
    <div className="form-actions">
      <SyncNow />
      <ImportRoutines />
    </div>
  )
}
