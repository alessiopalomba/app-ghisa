import { Download, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { sendJson } from '../lib/api'
import { keepOffline } from '../lib/keepOffline'
import type { PendingImport } from '../lib/types'
import { useApi } from '../lib/useApi'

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

/**
 * Brings the routines still only on Hevy into Ghisa: reads Hevy, then copies. If Hevy does not answer, what was read
 * before is copied. With {@code pending} at 0 there is nothing to offer, but the result of a run stays on screen.
 */
export function ImportRoutines({ pending, label, why }: { pending?: number; label?: string; why?: string }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<Message>(null)
  const run = async () => {
    setBusy(true)
    setMessage(null)
    let read = true
    await sendJson('POST', '/api/sync', {}).catch(() => {
      read = false
    })
    try {
      const {
        imported,
        skipped = 0,
        cut = [],
      } = await sendJson<{ imported: number; skipped?: number; cut?: string[] }>('POST', '/api/own-routines/import', {})
      // The phone's copies of today and of the program still point to the Hevy routines.
      void keepOffline()
      const copied = imported === 1 ? '1 scheda ora è' : `${imported} schede ora sono`
      const done = imported > 0 ? `Fatto: ${copied} in Ghisa.` : skipped > 0 ? '' : 'Niente di nuovo da portare.'
      const left = skipped > 0 ? `Non copiate perché non leggibili: ${skipped}.` : ''
      const old = read
        ? ''
        : 'Hevy in questo momento non risponde: ho usato le schede come le avevo lette l’ultima volta.'
      const partly =
        cut.length > 0
          ? `Copiate solo in parte (Ghisa non tiene superserie, misure personalizzate e quello che supera i suoi limiti): ${cut.join(', ')}.`
          : ''
      setMessage({ text: [done, left, partly, old].filter(Boolean).join(' '), error: false })
    } catch (e) {
      setMessage(messageOf(e))
    } finally {
      setBusy(false)
    }
  }
  if (pending === 0 && !message && !busy) return null
  return (
    <>
      {pending !== 0 && why && <p className="mute">{why}</p>}
      {pending !== 0 && (
        <button className={pending && !why ? 'btn' : 'btn btn-ghost'} type="button" disabled={busy} onClick={run}>
          <Download size={16} aria-hidden="true" />
          {busy ? 'Porto le schede…' : (label ?? 'Porta le schede in Ghisa')}
        </button>
      )}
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
  const pending = useApi<PendingImport>('/api/own-routines/pending')
  // With nothing known to copy, the button says what it does then: look on Hevy.
  const none = pending.status === 'ok' && pending.data?.count === 0
  return (
    <div className="form-actions">
      <SyncNow />
      <ImportRoutines label={none ? 'Cerca schede nuove su Hevy' : undefined} />
    </div>
  )
}
