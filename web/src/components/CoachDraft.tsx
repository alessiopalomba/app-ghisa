import { type ReactNode, useEffect, useRef, useState } from 'react'
import { sendJson } from '../lib/api'
import { useIsAdmin } from './AuthGate'
import { CoachWaiting, useCoach } from './CoachWaiting'

interface Props<T> {
  path: string
  /** Said while waiting. */
  doing: string
  /** A hint of what can be asked. */
  example: string
  /** There is something to put in the form. */
  proposes: (advice: T) => boolean
  /** The form holds something typed and not saved: it is replaced only if the user says so. */
  typed: boolean
  fill: (advice: T) => void
  /** Said once the form holds the proposal. */
  filled: string
  /** What else the answer calls for. */
  children?: (advice: T) => ReactNode
}

/** «Chiedi al coach» above a form (#201): the answer is a draft for it, nothing is saved from here. */
function Ask<T extends { answer: string }>(props: Props<T>) {
  const coach = useCoach()
  const [request, setRequest] = useState('')
  const [advice, setAdvice] = useState<T | null>(null)
  const [choice, setChoice] = useState<'filled' | 'ask' | 'ignored' | null>(null)
  // The answer comes seconds later: what was typed meanwhile counts.
  const now = useRef(props)
  now.current = props
  // An answer for a page already left is dropped: it would write over what is typed there afterwards.
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  const put = (next: T) => {
    now.current.fill(next)
    setChoice('filled')
  }
  const ask = () => {
    setAdvice(null)
    setChoice(null)
    const body = { request: request.trim() || null }
    coach.ask(() =>
      sendJson<T>('POST', props.path, body).then((next) => {
        if (!here.current) return
        setAdvice(next)
        if (!now.current.proposes(next)) return
        if (now.current.typed) setChoice('ask')
        else put(next)
      }),
    )
  }
  const box = useRef<HTMLElement>(null)
  // After the form it may have opened, which scrolls to itself: the answer is what to read first.
  useEffect(() => {
    if (advice) box.current?.scrollIntoView?.({ block: 'nearest' })
  }, [advice])
  // The buttons that had the focus are gone once chosen.
  useEffect(() => {
    if (choice === 'ignored') box.current?.focus({ preventScroll: true })
  }, [choice])
  return (
    <div className="stack coach-draft">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!coach.busy) ask()
        }}
      >
        <label className="field">
          Richiesta per il coach (facoltativa)
          <input
            className="input"
            maxLength={500}
            placeholder={props.example}
            value={request}
            onChange={(e) => setRequest(e.target.value)}
          />
        </label>
        <button className="btn btn-ghost advice-ask" type="submit" disabled={coach.busy}>
          Chiedi al coach
        </button>
      </form>
      <CoachWaiting coach={coach} doing={props.doing} />
      {/* Always there, or what arrives in it is not announced. */}
      <section
        className={advice ? 'coach-advice' : 'sr-only'}
        ref={box}
        tabIndex={-1}
        aria-label="Risposta del coach"
        aria-live="polite"
      >
        {advice && (
          <>
            <p>{advice.answer}</p>
            {choice === 'ask' && (
              <>
                <p>Hai già scritto qualcosa che non è salvato: la proposta lo sostituisce.</p>
                <div className="coach-advice-actions">
                  <button className="btn" type="button" onClick={() => put(advice)}>
                    Usa la proposta
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => setChoice('ignored')}>
                    Ignora
                  </button>
                </div>
              </>
            )}
            {choice === 'filled' && <p role="status">{props.filled}</p>}
            {props.children?.(advice)}
            <p className="mute fineprint">Consiglio generale: non sono un medico né un professionista.</p>
          </>
        )}
      </section>
    </div>
  )
}

export function CoachDraft<T extends { answer: string }>(props: Props<T>) {
  return useIsAdmin() ? <Ask {...props} /> : null
}
