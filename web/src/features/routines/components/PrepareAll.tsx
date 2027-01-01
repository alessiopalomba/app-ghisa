import { Sparkles } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { bringIntoView } from '../../../shared/feedback/Save'
import { confirmLeave } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { plannedDays, plannedGoal } from '../../../shared/model/plan'
import type { Profile } from '../../../shared/types/profile'
import type { ExerciseTemplate, Injury, ProgramProposal } from '../../../shared/types/types'
import { Panel } from '../../../shared/ui/ui'
import { useProgramTarget } from '../hooks/useProgramTarget'
import { useReview } from '../hooks/useReview'
import { ProgramReview, type SavedProgram } from './ProgramReview'

const ARRIVED = 'È arrivato il nuovo programma. Sostituisce quello che stai guardando?'

/** The request on its way: it outlives the step, so coming back shows it instead of a second button. */
let inFlight: { starter: boolean; answer: Promise<ProgramProposal> } | null = null

/**
 * One button for routines, plan and calendar from the answers already given: the coach for who has it, else (and when
 * the coach fails) the starter programme of fixed rules (ADR 0043). Then the preview and one confirm.
 */
export function PrepareAll({
  onSaved,
  routines,
  manual,
  children,
}: {
  onSaved: (saved: SavedProgram) => void
  /** How many routines there already are. */
  routines: number
  /** The way by hand, always one link away. */
  manual: ReactNode
  /** Shown while there is nothing under review. */
  children: ReactNode
}) {
  const admin = useIsAdmin()
  const state = useReview('program.setup')
  const { review } = state
  const profile = useApi<Profile>('/api/profile')
  const injuries = useApi<Injury[]>('/api/injuries')
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  const { target } = useProgramTarget()
  const coach = useCoach()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fresh, setFresh] = useState(false)
  // A ref: a second tap arrives before the next render.
  const running = useRef(false)
  const me = profile.status === 'ok' && !Array.isArray(profile.data) ? profile.data : undefined
  const days = plannedDays(me) ?? 3
  const goal = plannedGoal(me)
  const waiting = busy || coach.busy || profile.status === 'loading'

  const button = useRef<HTMLButtonElement>(null)

  /** `returned`: the step was left and opened again while this was on its way. */
  const follow = (answer: Promise<ProgramProposal>, starter: boolean, returned = false) => {
    running.current = true
    setBusy(true)
    return answer
      .then((data) => {
        if (returned && state.latest.current && !window.confirm(ARRIVED)) return
        coach.reset()
        setError(null)
        setFresh(true)
        state.replace(data, data.title, starter || undefined)
      })
      .finally(() => {
        running.current = false
        setBusy(false)
      })
  }
  const prepare = (path: string, body: object, starter: boolean) => {
    const answer = sendJson<ProgramProposal>('POST', path, body).finally(() => {
      inFlight = null
    })
    inFlight = { starter, answer }
    return follow(answer, starter)
  }
  const failed = (e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto')
  const followed = useRef(false)
  useEffect(() => {
    if (!inFlight || followed.current) return
    followed.current = true
    const { answer, starter } = inFlight
    if (starter) follow(answer, starter, true).catch(failed)
    else coach.ask(() => follow(answer, starter, true))
  }, [])
  // The coach's failure stays on screen until the answer: nothing moves under the finger meanwhile.
  const starter = () => {
    if (running.current || coach.busy || (review && !confirmLeave())) return
    setError(null)
    prepare('/api/plan-start/starter', {}, true).catch(failed)
  }
  const withCoach = () => {
    if (running.current || waiting || (review && !confirmLeave())) return
    setError(null)
    coach.ask(() => prepare('/api/program-proposals', { daysPerWeek: days, goal, request: '' }, false))
  }
  const discard = () => {
    state.drop()
    button.current?.focus()
  }

  // Also an injury declared after the proposal was made.
  const declared = (
    injuries.status === 'ok' && Array.isArray(injuries.data)
      ? injuries.data
      : ((review?.data as { injuries?: Injury[] } | undefined)?.injuries ?? [])
  ).filter((i) => i.status !== 'RESOLVED')

  return (
    <>
      <div className="prepare">
        <Panel>
          <div className="stack">
            {routines > 0 && !review && <p>Hai già {routines === 1 ? '1 scheda' : `${routines} schede`}.</p>}
            <p>Controlli tutto prima di salvare.</p>
            <button
              ref={button}
              className={review || coach.error || routines > 0 ? 'btn btn-ghost' : 'btn'}
              type="button"
              aria-disabled={waiting}
              onClick={admin ? withCoach : starter}
            >
              <Sparkles size={16} aria-hidden="true" />
              {/* With the coach's failure below, a label that changes would move it under the finger. */}
              {busy && !coach.error
                ? 'Sto preparando…'
                : review
                  ? 'Prepara di nuovo'
                  : routines > 0
                    ? 'Prepara un nuovo programma'
                    : 'Prepara tutto'}
            </button>
            {error && (
              <p className="state state-error into-view" role="alert" tabIndex={-1} ref={bringIntoView}>
                Non sono riuscito a preparare il programma. {error}
              </p>
            )}
          </div>
        </Panel>
      </div>
      <CoachWaiting
        coach={coach}
        doing="Il coach sta preparando il programma…"
        onRetry={withCoach}
        other={
          <button className="btn" type="button" aria-disabled={busy} onClick={starter}>
            {busy ? 'Sto preparando…' : 'Usa il programma base'}
          </button>
        }
      />
      {review ? (
        <ProgramReview
          key={review.routineIds[0]}
          state={state}
          templates={templates}
          days={review.starter ? review.data.days.length : days}
          goal={goal}
          oneEach
          fresh={fresh}
          onSaved={onSaved}
          onDiscard={discard}
          note={
            target &&
            `Quando confermi, le schede vanno nella fase «${target.name}» del piano e prendono il posto di quelle della fase. Le vecchie restano fra le tue schede.`
          }
          notice={
            declared.length > 0 && (
              <div className="state state-error prepare" role="note">
                <p>
                  Hai segnalato: {[...new Set(declared.map((i) => i.bodyArea))].join(', ')}.{' '}
                  {review.starter
                    ? 'Gli esercizi NON sono stati cambiati per questo: controllali e togli quelli che danno fastidio.'
                    : 'Controlla che gli esercizi ne tengano conto.'}
                </p>
                <Link className="link prepare-link" to="/infortuni">
                  Vedi gli infortuni
                </Link>
              </div>
            )
          }
        />
      ) : null}
      {manual}
      {!review && children}
    </>
  )
}
