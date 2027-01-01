import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'

interface Props<T> {
  path: string
  /** The button, in the words of the page. */
  label: string
  /** What «Usa la proposta» writes over. */
  replaces: string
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

/** A request to the coach above a form (#201): the answer is a draft for it, nothing is saved from here. */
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
    asked.current = true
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
  // A disabled or removed button drops the focus on the page: it goes to what took its place.
  const asked = useRef(false)
  const button = useRef<HTMLButtonElement>(null)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const at = document.activeElement
    if (!asked.current || (at !== document.body && at !== button.current)) return
    const waiting = coach.busy || coach.error ? root.current?.querySelector<HTMLElement>('.coach-box') : null
    ;(waiting ?? (advice ? box.current : null))?.focus({ preventScroll: true })
  }, [coach.busy, coach.error, advice])
  // The two buttons are gone once one is tapped.
  const choose = (then: () => void) => {
    box.current?.focus({ preventScroll: true })
    then()
  }
  return (
    <div className="stack coach-draft" ref={root}>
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
        <button className="btn btn-ghost advice-ask" type="submit" disabled={coach.busy} ref={button}>
          {props.label}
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
            {/* Before the answer: a long one would push the buttons off the screen. */}
            {choice === 'ask' && (
              <>
                <p>Hai già scritto qualcosa che non è salvato: la proposta {props.replaces}.</p>
                <div className="coach-advice-actions">
                  <button className="btn" type="button" onClick={() => choose(() => put(advice))}>
                    Usa la proposta
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => choose(() => setChoice('ignored'))}>
                    Ignora
                  </button>
                </div>
              </>
            )}
            <p>{advice.answer}</p>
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
