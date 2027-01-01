import { Archive, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { sendJson } from '../api/api'
import { bringIntoView } from '../feedback/Save'
import type { RoutineArchiveResult } from '../types/types'

interface Props {
  path: string
  body?: unknown
  count: number
  label: string
  /** Passing on from a phase: it is closed together with the archive. */
  advance?: boolean
  /** Told what was archived, to say it: this button often leaves the screen together with what it archived. */
  onDone?: (titles: string[]) => void
}

/** Archives routines (a folder, or those of the phase being left). Asks first; nothing is deleted. */
export function ArchiveAction({ path, body = {}, count, label, advance = false, onDone }: Props) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle')
  const [error, setError] = useState<string | null>(null)
  const run = () => {
    setStep('busy')
    setError(null)
    sendJson<RoutineArchiveResult>('POST', path, body)
      .then((answer) => {
        onDone?.(answer.titles)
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
            ? 'nessuna scheda va in archivio.'
            : `${advance ? 'metto' : 'Metto'} in archivio ${count === 1 ? '1 scheda' : `${count} schede`}. Non cancello niente: le rimetti dall’Archivio quando vuoi.`}
          {advance && count > 0 && ' Le loro sedute escono dal programma settimanale: rimettile da lì.'}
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
        <p className="state state-error into-view" role="alert" tabIndex={-1} ref={bringIntoView}>
          {error}
        </p>
      )}
    </div>
  )
}
