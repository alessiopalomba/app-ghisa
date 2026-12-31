import { Archive, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { sendJson } from '../lib/api'
import type { RoutineArchiveResult } from '../lib/types'

interface Props {
  path: string
  body?: unknown
  count: number
  label: string
  /** Passing on from a phase: it is closed together with the archive. */
  advance?: boolean
  onDone?: () => void
}

/** Archives routines (a folder, or those of the phase being left). Asks first; nothing is deleted. */
export function ArchiveAction({ path, body = {}, count, label, advance = false, onDone }: Props) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle')
  const [result, setResult] = useState<RoutineArchiveResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const run = () => {
    setStep('busy')
    setError(null)
    sendJson<RoutineArchiveResult>('POST', path, body)
      .then((answer) => {
        setResult(answer)
        onDone?.()
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setStep('idle'))
  }
  const Icon = advance ? ArrowRight : Archive
  return (
    <div className="stack">
      {step === 'idle' && (
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            setResult(null)
            setError(null)
            setStep('confirm')
          }}
        >
          <Icon size={16} aria-hidden="true" />
          {label}
        </button>
      )}
      {step !== 'idle' && (
        <p className="state" role="status">
          {advance && 'Passo oltre: '}
          {count === 0
            ? 'non ci sono schede da archiviare.'
            : `${advance ? 'metto' : 'Metto'} in archivio ${count === 1 ? '1 scheda' : `${count} schede`}. Non cancello niente: le rimetti dall’Archivio quando vuoi.`}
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
          <p className="state state-ok" role="status">
            {advance && 'Fase chiusa. '}
            {result.titles.length === 0 ? 'Nessuna scheda da archiviare.' : `In archivio: ${result.titles.join(', ')}.`}
          </p>
          <Link className="link" to="/schede/archivio">
            Vai all&apos;archivio
          </Link>
        </>
      )}
    </div>
  )
}
