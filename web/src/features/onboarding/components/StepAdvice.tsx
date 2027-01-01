import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { useApi } from '../../../shared/hooks/useApi'
import type { Answers, TopicId } from '../../../shared/model/interview'
import { WEEKDAYS } from '../../../shared/model/week'
import type { StepAdvice as Advice, Principle, StepSuggestion } from '../../../shared/types/types'

/** The screens with a «Chiedi al coach», by the name the backend gives them. */
const STEPS = { goal: 'GOAL', days: 'DAYS', session: 'SESSION', ache: 'ACHE', kitchen: 'KITCHEN' } as const
/** The longest the server takes. */
const MAX_ANSWERS = 4000

const proposal = ({ goals, weekdays, time, minutes }: StepSuggestion) =>
  [
    goals.join(', '),
    weekdays.map((d) => WEEKDAYS[d - 1]).join(', '),
    time && `alle ${time}`,
    minutes && `${minutes} minuti`,
  ]
    .filter(Boolean)
    .join(' ')

/** The coach never suggests it, so it never takes it away either. */
const OWN_GOAL = 'Perdere grasso'

/** Only what the suggestion names: the rest, and the user's own words, stay. */
const patch = ({ goals, weekdays, time, minutes }: StepSuggestion, answers: Answers): Partial<Answers> => ({
  ...(goals.length > 0 && {
    goal: { ...answers.goal, picked: [...goals, ...answers.goal.picked.filter((g) => g === OWN_GOAL)] },
  }),
  ...(weekdays.length > 0 && { weekdays }),
  ...(time && { time }),
  ...(minutes && { minutes }),
})

/** The fixed advice for who has no coach, each line with where it comes from. */
function Fixed({ step }: { step: string }) {
  const knowledge = useApi<Principle[]>('/api/coach/knowledge')
  const mine =
    knowledge.status === 'ok' && Array.isArray(knowledge.data) ? knowledge.data.filter((p) => p.step === step) : []
  if (mine.length === 0) return null
  return (
    <details>
      <summary>
        {step === 'ACHE' ? 'Quando sentire un medico o chiamare il 112' : 'Un consiglio'}
        <ChevronDown className="chevron" size={16} aria-hidden="true" />
      </summary>
      <ul className="coach-principles">
        {mine.map((p) => (
          <li key={p.text}>
            {p.text}
            <a className="link fineprint" href={p.url} target="_blank" rel="noreferrer">
              Fonte: {p.source} (in inglese)
            </a>
          </li>
        ))}
      </ul>
    </details>
  )
}

function Ask({
  step,
  onScreen,
  answers,
  onApply,
}: {
  step: string
  onScreen: () => string
  answers: Answers
  onApply: (next: Partial<Answers>) => void
}) {
  const coach = useCoach()
  const [advice, setAdvice] = useState<Advice | null>(null)
  const [choice, setChoice] = useState<'applied' | 'ignored' | null>(null)
  // «Riprova» runs the same function again: it must read what is on screen then.
  const screen = useRef(onScreen)
  screen.current = onScreen
  const ask = () => {
    setAdvice(null)
    setChoice(null)
    coach.ask(() => {
      const body = { step, answers: screen.current().slice(0, MAX_ANSWERS) }
      return sendJson<Advice>('POST', '/api/interview/advice', body).then(setAdvice)
    })
  }
  const suggestion = advice?.suggestion
  // The answer arrives below the fold, behind the buttons of the interview: brought into view once.
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    if (advice) box.current?.scrollIntoView?.({ block: 'nearest' })
  }, [advice])
  // The buttons that had the focus are gone once chosen.
  useEffect(() => {
    if (choice) box.current?.focus({ preventScroll: true })
  }, [choice])
  return (
    // No wrapper: the waiting box can stick only inside the whole question.
    <>
      <button className="btn btn-ghost advice-ask" type="button" disabled={coach.busy} onClick={ask}>
        Chiedi al coach
      </button>
      <CoachWaiting coach={coach} doing="Il coach legge le tue risposte…" />
      {/* Always there, or what arrives in it is not announced. */}
      <section
        className={advice ? 'coach-advice' : 'sr-only'}
        ref={box}
        tabIndex={-1}
        aria-label="Consiglio del coach"
        aria-live="polite"
      >
        {advice && (
          <>
            <p>{advice.answer}</p>
            {suggestion && !choice && (
              <>
                <p>
                  <strong>Proposta: {proposal(suggestion)}</strong>
                </p>
                <p className="mute fineprint">
                  Prende il posto di quello che hai scelto qui
                  {suggestion.goals.length > 0 ? `; «${OWN_GOAL}» e le tue parole restano.` : '.'}
                </p>
                <div className="coach-advice-actions">
                  <button
                    className="btn"
                    type="button"
                    onClick={() => {
                      onApply(patch(suggestion, answers))
                      setChoice('applied')
                    }}
                  >
                    Usa la proposta
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => setChoice('ignored')}>
                    Ignora
                  </button>
                </div>
              </>
            )}
            {choice === 'applied' && <p role="status">Proposta inserita: puoi ancora cambiarla.</p>}
            <p className="mute fineprint">Consiglio generale: non sono un medico né un professionista.</p>
          </>
        )}
      </section>
      {/* The fixed lines on when to call a doctor or 112 are for the administrator too. */}
      {step === 'ACHE' && <Fixed step={step} />}
    </>
  )
}

export function StepAdvice({
  topic,
  ...props
}: {
  topic: TopicId
  onScreen: () => string
  answers: Answers
  onApply: (next: Partial<Answers>) => void
}) {
  const admin = useIsAdmin()
  const step = topic in STEPS ? STEPS[topic as keyof typeof STEPS] : null
  if (!step) return null
  return admin ? <Ask step={step} {...props} /> : <Fixed step={step} />
}
