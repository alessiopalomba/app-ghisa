import type { LucideIcon } from 'lucide-react'
import { type MouseEvent, useEffect, useRef, useState } from 'react'
import { sendJson } from '../api/api'

interface Props {
  /** The call to make; or `action`, for what happens only on the phone. */
  method?: 'POST' | 'DELETE'
  path?: string
  action?: () => void
  label: string
  icon: LucideIcon
  /** What happens, said plainly: shown with the two buttons before anything is done. */
  question: string
  /** The button that does it, e.g. "Sì, cancella". */
  confirm: string
  onDone?: () => void
  /** Asked before doing it; false stops. */
  guard?: () => boolean
  /** Bring an opened confirmation above fixed navigation on a small screen. */
  revealConfirm?: boolean
  /** The action saves instead of destroying: the confirm button is not red (as with POST). */
  safe?: boolean
}

// Stable, so it runs only when the question appears. The question, not a button: a second Enter must not answer.
const takeFocus = (question: HTMLElement | null) => question?.focus()

/** Longer than the gap of a double tap, shorter than reading the question. */
const DOUBLE_TAP_MS = 500

/** A button that asks first: it says what will happen, and only the second tap does it. Used for deleting and hiding. */
export function ConfirmAction({
  method,
  path,
  action,
  label,
  icon: Icon,
  question,
  confirm,
  onDone,
  guard,
  safe,
  revealConfirm = false,
}: Props) {
  const cancelled = useRef(false)
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle')
  const [error, setError] = useState<string | null>(null)
  const askedAt = useRef(0)
  const confirmation = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (step === 'confirm' && revealConfirm) confirmation.current?.scrollIntoView?.({ block: 'center' })
  }, [revealConfirm, step])
  const run = (e: MouseEvent) => {
    // The confirm button can appear under the finger: the second tap of a double tap is not an answer.
    // A keyboard activation has no coordinates.
    if ((e.clientX || e.clientY) && performance.now() - askedAt.current < DOUBLE_TAP_MS) return
    if (guard && !guard()) return
    if (action) {
      setStep('idle')
      action()
      return
    }
    setStep('busy')
    setError(null)
    sendJson(method!, path!)
      .then(() => {
        setStep('idle')
        onDone?.()
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Errore sconosciuto')
        setStep('idle')
      })
  }
  return (
    <div className={step === 'idle' ? 'stack' : 'stack confirming'}>
      {step === 'idle' && (
        <button
          className="btn btn-ghost"
          type="button"
          ref={(button) => {
            // After «Annulla» the focus comes back here.
            if (!button || !cancelled.current) return
            cancelled.current = false
            button.focus()
          }}
          onClick={() => {
            setError(null)
            askedAt.current = performance.now()
            setStep('confirm')
          }}
        >
          <Icon size={16} aria-hidden="true" />
          {label}
        </button>
      )}
      {step !== 'idle' && (
        <p className="state" role="status" tabIndex={-1} ref={takeFocus}>
          {question}
        </p>
      )}
      {step === 'confirm' && (
        <div className="form-actions" ref={confirmation}>
          <button className={safe || method === 'POST' ? 'btn' : 'btn btn-danger'} type="button" onClick={run}>
            {confirm}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              cancelled.current = true
              setStep('idle')
            }}
          >
            Annulla
          </button>
        </div>
      )}
      {step === 'busy' && (
        <p className="mute" role="status">
          Un attimo…
        </p>
      )}
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
