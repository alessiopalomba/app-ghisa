import { Download, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { sendJson } from '../api/api'
import { invalidateApi, load, useApi } from '../hooks/useApi'
import { keepOffline } from '../offline/keepOffline'
import type { PendingImport, SyncStatus } from '../types/types'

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
export function ImportRoutines({
  pending,
  label,
  why,
  first = false,
  ghost = false,
  onMessage,
}: {
  pending?: number
  label?: string
  why?: string
  /** Nothing was ever imported: this brings in the history too, and there is no earlier reading to fall back on. */
  first?: boolean
  /** Use a secondary treatment when embedded in a compact feature row. */
  ghost?: boolean
  onMessage?: (message: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<Message>(null)
  const report = (next: Message) => {
    setMessage(next)
    if (next) onMessage?.(next.text)
  }
  const run = async () => {
    setBusy(true)
    report(null)
    let read = true
    try {
      await sendJson('POST', '/api/sync', {}).catch((e: unknown) => {
        if (first) throw e
        read = false
      })
      const {
        imported,
        skipped = 0,
        cut = [],
      } = await sendJson<{ imported: number; skipped?: number; cut?: string[] }>('POST', '/api/own-routines/import', {})
      // The phone's copies of today and of the program still point to the Hevy routines.
      void keepOffline()
      const copied = imported === 1 ? '1 scheda ora è' : `${imported} schede ora sono`
      const nothing = skipped > 0 || first ? '' : 'Niente di nuovo da portare.'
      const done = imported > 0 ? `Fatto: ${copied} in Ghisa.` : nothing
      const history = first ? 'Storico importato da Hevy.' : ''
      const left = skipped > 0 ? `Non copiate perché non leggibili: ${skipped}.` : ''
      const old = read
        ? ''
        : 'Hevy in questo momento non risponde: ho usato le schede come le avevo lette l’ultima volta.'
      const partly =
        cut.length > 0
          ? `Copiate solo in parte (Ghisa non tiene superserie, misure personalizzate e quello che supera i suoi limiti): ${cut.join(', ')}.`
          : ''
      report({ text: [history, done, left, partly, old].filter(Boolean).join(' '), error: false })
    } catch (e) {
      // The history may have arrived before what failed: then the schedule already keeps it up to date.
      const arrived =
        first &&
        (await load<SyncStatus>('/api/sync').then(
          (s) => s.imported,
          () => false,
        ))
      if (arrived) invalidateApi()
      const { text } = messageOf(e)
      const kept = 'Lo storico degli allenamenti è arrivato e si aggiorna da solo; per le schede riprova tra poco.'
      report({ text: arrived ? `${text} ${kept}` : text, error: true })
    } finally {
      setBusy(false)
    }
  }
  if (pending === 0 && !message && !busy) return null
  return (
    <>
      {first && (
        <p className="mute">
          Porta in Ghisa lo storico degli allenamenti e le schede di Hevy. Poi lo storico si aggiorna da solo.
        </p>
      )}
      {pending !== 0 && why && <p className="mute">{why}</p>}
      {pending !== 0 && (
        <button
          className={pending && !why && !ghost ? 'btn' : 'btn btn-ghost'}
          type="button"
          disabled={busy}
          onClick={run}
        >
          <Download size={16} aria-hidden="true" />
          {busy
            ? first
              ? 'Importo…'
              : 'Porto le schede…'
            : first
              ? 'Importa da Hevy'
              : (label ?? 'Porta le schede in Ghisa')}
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
  const status = useApi<SyncStatus>('/api/sync')
  const pending = useApi<PendingImport>('/api/own-routines/pending')
  // With nothing known to copy, the button says what it does then: look on Hevy.
  const none = pending.status === 'ok' && pending.data?.count === 0
  if (status.status === 'loading') return null
  // Before the first import there is one thing to do, and one button.
  const first = status.status === 'ok' && status.data?.imported === false
  return (
    <div className="form-actions">
      {!first && <SyncNow />}
      <ImportRoutines first={first} label={none ? 'Cerca schede nuove su Hevy' : undefined} />
    </div>
  )
}
