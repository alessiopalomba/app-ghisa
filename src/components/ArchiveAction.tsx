import { Archive } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { sendJson } from '../lib/api'
import type { RoutineArchiveResult } from '../lib/types'

/** Archives routines (a plan phase, or a whole Hevy folder): a copy in Ghisa, then Hevy moves them to its Archivio folder. Asks first; nothing is deleted. */
export function ArchiveAction({ path, count, label }: { path: string; count: number; label: string }) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle')
  const [result, setResult] = useState<RoutineArchiveResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const run = () => {
    setStep('busy')
    setError(null)
    sendJson<RoutineArchiveResult>('POST', path, {})
      .then(setResult)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setStep('idle'))
  }
  const failed = result?.routines.some((r) => !r.movedOnHevy) ?? false
  return (
    <div className="stack">
      {step === 'idle' && (
        <button className="btn btn-ghost" type="button" onClick={() => { setResult(null); setError(null); setStep('confirm') }}>
          <Archive size={16} aria-hidden="true" />{failed ? 'Riprova ad archiviare' : label}
        </button>
      )}
      {step !== 'idle' && (
        <p className="state" role="status">
          {count === 1 ? 'Salvo la copia della scheda' : `Salvo la copia di ${count} schede`} e {count === 1 ? 'la sposto' : 'le sposto'} su Hevy nella cartella «Archivio».
          Non cancello niente, e se Hevy non risponde la copia resta.
        </p>
      )}
      {step === 'confirm' && (
        <div className="form-actions">
          <button className="btn" type="button" onClick={run}>Sì, archivia</button>
          <button className="btn btn-ghost" type="button" onClick={() => setStep('idle')}>Annulla</button>
        </div>
      )}
      {step === 'busy' && <p className="mute" role="status">Archivio…</p>}
      {error && <p className="state state-error" role="alert">{error}</p>}
      {result && (
        <>
          <ul className="plain-list" aria-label="Esito dell'archiviazione">
            {result.routines.map((item) => (
              <li key={item.routineId}>
                {item.movedOnHevy ? `✓ ${item.title}: copia salvata e spostata su Hevy` : `✗ ${item.title}: ${item.message ?? 'non spostata'}`}
              </li>
            ))}
          </ul>
          <Link className="link" to="/schede/archivio">Vai all&apos;archivio</Link>
        </>
      )}
    </div>
  )
}
