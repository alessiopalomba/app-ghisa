import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useIsAdmin } from '../../shared/api/AuthGate'
import { applyChange, dismiss, dismissAll, type Pending, usePending } from '../../shared/model/linked'
import { CoachIcon } from '../../shared/ui/icons'

const PAGES: Record<string, string> = { ROUTINE: '/schede/nuova', PROGRAM: '/schede/programma', PLAN: '/piano' }

function Entry({ entry, onBusy, busy }: { entry: Pending; busy: boolean; onBusy: (busy: boolean) => void }) {
  const { item } = entry
  const admin = useIsAdmin()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const apply = () => {
    onBusy(true)
    setError(null)
    applyChange(entry)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => onBusy(false))
  }
  const ask = () => {
    dismissAll()
    navigate(PAGES[item.page ?? 'PROGRAM'], { state: { request: item.request } })
  }
  const coach = item.action === 'COACH' && admin
  return (
    <li className="linked-item">
      <h3>{item.title}</h3>
      {item.to != null && (
        <p className="linked-values">
          {item.from != null && (
            <>
              <span className="mute">da {item.from}</span>{' '}
            </>
          )}
          <strong>a {item.to}</strong>
        </p>
      )}
      <p className="mute">{item.why}</p>
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      {item.action !== 'INFO' && (
        <div className="form-actions">
          {item.action === 'APPLY' && (
            <button className="btn" type="button" disabled={busy} onClick={apply}>
              Aggiorna
            </button>
          )}
          {coach && (
            <button className="btn linked-coach" type="button" disabled={busy} onClick={ask}>
              <CoachIcon size={16} aria-hidden="true" />
              Chiedi al coach di adeguare
            </button>
          )}
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => dismiss(item.id)}>
            {item.action === 'COACH' && !admin ? 'Ho capito' : 'Lascia così'}
          </button>
        </div>
      )}
    </li>
  )
}

/** The sheet that opens after a save when something else depends on it. Nothing changes without a tap. */
export function LinkedSheet() {
  const pending = usePending()
  const [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const open = pending.length > 0
  useEffect(() => {
    const sheet = dialog.current
    if (!sheet) return
    // Older engines and the tests have no modal dialog: it still shows.
    if (sheet.showModal) sheet.showModal()
    else sheet.setAttribute('open', '')
    // The title, not the first "Aggiorna": Enter must not change anything by chance.
    sheet.querySelector('h2')?.focus()
  }, [open])
  if (!open) return null
  const asks = pending.some((p) => p.item.action !== 'INFO')
  return (
    <dialog
      ref={dialog}
      className="linked-sheet"
      aria-labelledby="linked-title"
      // Esc twice or «back» can close it without asking: the list follows.
      onClose={dismissAll}
      onCancel={(event) => {
        event.preventDefault()
        dismissAll()
      }}
    >
      <h2 id="linked-title" tabIndex={-1}>
        {asks ? 'Cambia anche questo' : 'Si è aggiornato da solo'}
      </h2>
      {asks && <p className="mute">Il salvataggio è fatto. Qui scegli se cambiare anche altro.</p>}
      <ul>
        {pending.map((entry) => (
          <Entry key={entry.item.id} entry={entry} busy={busy} onBusy={setBusy} />
        ))}
      </ul>
      <button className="btn btn-ghost linked-close" type="button" disabled={busy} onClick={dismissAll}>
        {asks ? 'Lascia tutto così' : 'Chiudi'}
      </button>
    </dialog>
  )
}
