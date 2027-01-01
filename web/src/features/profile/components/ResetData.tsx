import { Download, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useIsAdmin, useMe } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { abandonUnsaved, confirmLeave } from '../../../shared/hooks/unsaved'
import { dayKey } from '../../../shared/model/calendar'
import { forgetPersonalData } from '../../../shared/offline/offlineCopy'
import { hasUnsent } from '../../../shared/offline/workoutStore'
import { Panel } from '../../../shared/ui/ui'

const WORD = 'CANCELLA'
const RESET_KEY = 'ghisa.reset'

// Another tab of this browser reset everything: what is open here would write the old data back.
window.addEventListener('storage', (e) => {
  if (e.key !== RESET_KEY || !e.newValue) return
  abandonUnsaved()
  window.location.assign('/')
})

/**
 * Downloads everything as one file. Two taps on purpose: an iPhone app opens the share sheet only right after one, and a
 * plain download link would leave the app on a page with no way back.
 */
function ExportData() {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const prepare = async () => {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/account/export', { cache: 'no-store' })
      if (!response.ok) throw new Error()
      const name = `ghisa-dati-${dayKey(new Date())}.json`
      setFile(new File([await response.blob()], name, { type: 'application/json' }))
    } catch {
      setError('Non riesco a preparare il file: controlla la connessione e riprova.')
    } finally {
      setBusy(false)
    }
  }
  const save = () => {
    const share = { files: [file!] }
    if (window.matchMedia?.('(pointer: coarse)').matches && navigator.canShare?.(share)) {
      // Closing the sheet without choosing is not an error.
      void navigator.share(share).catch(() => {})
      return
    }
    const url = URL.createObjectURL(file!)
    const link = document.createElement('a')
    link.href = url
    link.download = file!.name
    link.click()
    URL.revokeObjectURL(url)
  }
  return (
    <>
      <button className="btn btn-ghost" type="button" disabled={busy} onClick={file ? save : prepare}>
        <Download size={16} aria-hidden="true" />
        {busy ? 'Preparo il file…' : file ? 'Salva il file sul telefono' : 'Scarica prima i tuoi dati'}
      </button>
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

/** At the bottom of Profilo: every piece of data goes, account and sign-in stay (ADR 0034). */
export function ResetData() {
  const me = useMe()
  const admin = useIsAdmin()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = typed.trim().toUpperCase() === WORD
  const reset = (event: React.FormEvent) => {
    event.preventDefault()
    // First, or a form left open could write its draft again after the phone was cleared.
    if (!ready || !confirmLeave()) return
    setBusy(true)
    setError(null)
    sendJson('POST', '/api/account/reset', { confirm: WORD })
      .then(() => {
        forgetPersonalData(me?.email)
        try {
          // Said to the other tabs, after the clearing that would take it away.
          localStorage.setItem(RESET_KEY, String(Date.now()))
        } catch {
          // Storage blocked: the other tabs share nothing anyway.
        }
        window.location.assign('/guida?azzerato')
      })
      .catch((e: unknown) => {
        setError(
          `${e instanceof Error ? e.message : 'Errore sconosciuto'} Potrebbe essere già avvenuto: ricarica per controllare.`,
        )
        setBusy(false)
      })
  }
  return (
    <Panel title="Ricomincia da zero">
      {!open ? (
        <div className="stack">
          <p className="mute">Cancella tutti i tuoi dati. L'account e l'accesso restano.</p>
          <button className="btn btn-ghost" type="button" onClick={() => setOpen(true)}>
            <RotateCcw size={16} aria-hidden="true" />
            Ricomincia da zero
          </button>
        </div>
      ) : (
        <form className="form" onSubmit={reset}>
          <p>Perdi, senza poterli recuperare (restano l'account e l'elenco degli esercizi di base):</p>
          <ul>
            <li>allenamenti, corse, schede, piano e programma della settimana;</li>
            <li>routine del mattino, orari di sveglia e pasti;</li>
            <li>diario del cibo, alimenti, pasti salvati, obiettivo e integratori;</li>
            <li>profilo, infortuni{admin ? ', note e conversazioni del coach' : ''};</li>
            {admin && <li>lo storico importato da Hevy e le copie di sicurezza delle modifiche fatte su Hevy.</li>}
          </ul>
          {admin && (
            <p>Su Hevy non cambia niente. Per riavere lo storico di Hevy tocca «Importa da Hevy», in Profilo.</p>
          )}
          {me && hasUnsent(me.email) && (
            <p className="state state-error">Hai un allenamento non ancora inviato: lo perdi, e non è nel file.</p>
          )}
          <p className="mute">Se un altro telefono ha allenamenti non inviati, potrebbe rimandarli dopo.</p>
          <ExportData />
          <label className="field">
            Per confermare scrivi {WORD}
            <input
              className="input"
              autoCapitalize="characters"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          </label>
          {error && (
            <p className="state state-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button className="btn btn-danger" type="submit" disabled={!ready || busy}>
              {busy ? 'Cancello…' : 'Cancella tutti i miei dati'}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              disabled={busy}
              onClick={() => {
                setOpen(false)
                setTyped('')
              }}
            >
              Annulla
            </button>
          </div>
        </form>
      )}
    </Panel>
  )
}
