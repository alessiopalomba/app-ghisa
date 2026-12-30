import { Archive, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { sendJson } from '../lib/api'
import type { PlanAdvance, RoutineArchiveResult } from '../lib/types'

interface Props {
  path: string
  count: number
  label: string
  /** Passing on from a phase: the answer also says whether the phase was closed, and the page reloads when it was. */
  advance?: boolean
  onDone?: () => void
}

/**
 * Archives routines (a plan phase, a whole Hevy folder, or the phase being left): a copy in Ghisa, then Hevy moves them to its
 * Archivio folder. Asks first; nothing is deleted.
 */
export function ArchiveAction({ path, count, label, advance = false, onDone }: Props) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle')
  const [result, setResult] = useState<RoutineArchiveResult | null>(null)
  const [closed, setClosed] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const run = () => {
    setStep('busy')
    setError(null)
    sendJson<RoutineArchiveResult | PlanAdvance>('POST', path, {})
      .then((answer) => {
        if (advance) {
          const moved = answer as PlanAdvance
          setResult(moved.archive)
          setClosed(moved.advanced)
          if (moved.advanced) onDone?.()
        } else {
          setResult(answer as RoutineArchiveResult)
        }
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setStep('idle'))
  }
  const failed = result?.routines.some((r) => !r.movedOnHevy && !r.gone) ?? false
  const Icon = advance ? ArrowRight : Archive
  return (
    <div className="stack">
      {step === 'idle' && (
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            setResult(null)
            setClosed(null)
            setError(null)
            setStep('confirm')
          }}
        >
          <Icon size={16} aria-hidden="true" />
          {failed ? (advance ? 'Riprova a passare oltre' : 'Riprova ad archiviare') : label}
        </button>
      )}
      {step !== 'idle' && (
        <p className="state" role="status">
          {advance && 'Passo oltre: '}
          {count === 0
            ? 'Non ci sono schede da archiviare'
            : count === 1
              ? 'Salvo la copia della scheda'
              : `Salvo la copia di ${count} schede`}
          {count > 0 && <> e {count === 1 ? 'la sposto' : 'le sposto'} su Hevy nella cartella «Archivio»</>}. Non
          cancello niente, e se Hevy non risponde la copia resta{advance && ' e la fase resta quella che segui'}.
        </p>
      )}
      {step === 'confirm' && (
        <div className="form-actions">
          <button className="btn" type="button" onClick={run}>
            {advance ? 'Sì, passa oltre' : 'Sì, archivia'}
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => setStep('idle')}>
            Annulla
          </button>
        </div>
      )}
      {step === 'busy' && (
        <p className="mute" role="status">
          {advance ? 'Passo oltre…' : 'Archivio…'}
        </p>
      )}
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      {result && (
        <>
          <ul className="plain-list" aria-label="Esito dell'archiviazione">
            {result.routines.map((item) => (
              <li key={item.routineId}>
                {item.movedOnHevy
                  ? `✓ ${item.title}: copia salvata e spostata su Hevy`
                  : item.gone
                    ? `– ${item.title}: non c'è più su Hevy, niente da archiviare`
                    : `✗ ${item.title}: ${item.message ?? 'non spostata'}`}
              </li>
            ))}
          </ul>
          {closed === true && (
            <p className="state" role="status">
              Fase chiusa: ora segui la successiva.
            </p>
          )}
          {closed === false && (
            <p className="state state-error" role="alert">
              La fase non è stata chiusa perché qualche scheda non è stata spostata: riprova.
            </p>
          )}
          <Link className="link" to="/schede/archivio">
            Vai all&apos;archivio
          </Link>
        </>
      )}
    </div>
  )
}
