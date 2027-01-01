import { Sparkles } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { bringIntoView } from '../../../shared/feedback/Save'
import { confirmLeave } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import type { Profile } from '../../../shared/types/profile'
import type { ExerciseTemplate, Injury, ProgramProposal } from '../../../shared/types/types'
import { Panel } from '../../../shared/ui/ui'
import { useProgramTarget } from '../hooks/useProgramTarget'
import { useReview } from '../hooks/useReview'
import { ProgramReview, type SavedProgram } from './ProgramReview'

/**
 * One button for routines, plan and calendar from the answers already given: the coach for who has it, else (and when
 * the coach fails) the starter programme of fixed rules (ADR 0043). Then the preview and one confirm.
 */
export function PrepareAll({
  onSaved,
  children,
}: {
  onSaved: (saved: SavedProgram) => void
  /** The other ways, shown while there is nothing under review. */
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
  const days = Math.min(6, me?.daysPerWeek || me?.trainingWeekdays?.length || 3)
  const goal = (me?.goal ?? '').slice(0, 200)
  const waiting = busy || coach.busy || profile.status === 'loading'

  const prepare = (path: string, body: object, starter: boolean) => {
    running.current = true
    setBusy(true)
    return sendJson<ProgramProposal>('POST', path, body)
      .then((data) => {
        setError(null)
        setFresh(true)
        state.replace(data, data.title, starter || undefined)
      })
      .finally(() => {
        running.current = false
        setBusy(false)
      })
  }
  const starter = () => {
    if (running.current || coach.busy || (review && !confirmLeave())) return
    coach.reset()
    setError(null)
    prepare('/api/plan-start/starter', {}, true).catch((e: unknown) =>
      setError(e instanceof Error ? e.message : 'Errore sconosciuto'),
    )
  }
  const withCoach = () => {
    if (running.current || waiting || (review && !confirmLeave())) return
    setError(null)
    coach.ask(() => prepare('/api/program-proposals', { daysPerWeek: days, goal, request: '' }, false))
  }

  // Also an injury declared after the proposal was made.
  const declared = (
    injuries.status === 'ok' && Array.isArray(injuries.data)
      ? injuries.data
      : ((review?.data as { injuries?: Injury[] } | undefined)?.injuries ?? [])
  ).filter((i) => i.status !== 'RESOLVED')

  return (
    <>
      <Panel>
        <div className="stack">
          <p>
            Un tocco prepara schede, piano e calendario con le risposte che hai già dato. Controlli tutto prima di
            salvare.
          </p>
          <button
            className={review ? 'btn btn-ghost' : 'btn'}
            type="button"
            aria-disabled={waiting}
            onClick={admin ? withCoach : starter}
          >
            <Sparkles size={16} aria-hidden="true" />
            {busy ? 'Sto preparando…' : review ? 'Prepara di nuovo' : 'Prepara tutto'}
          </button>
          {admin && coach.error && (
            <button className="btn btn-ghost" type="button" aria-disabled={busy} onClick={starter}>
              Usa il programma base
            </button>
          )}
          {error && (
            <p className="state state-error into-view" role="alert" tabIndex={-1} ref={bringIntoView}>
              Non sono riuscito a preparare il programma. {error}
            </p>
          )}
        </div>
      </Panel>
      <CoachWaiting coach={coach} doing="Il coach sta preparando il programma…" />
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
          notice={
            <>
              {declared.length > 0 && (
                <div className="state state-error" role="note">
                  <p>
                    Hai segnalato: {[...new Set(declared.map((i) => i.bodyArea))].join(', ')}.{' '}
                    {review.starter
                      ? 'Gli esercizi NON sono stati cambiati per questo: controllali e togli quelli che danno fastidio.'
                      : 'Controlla che gli esercizi ne tengano conto.'}
                  </p>
                  <Link className="link" to="/infortuni">
                    Vedi gli infortuni
                  </Link>
                </div>
              )}
              {target && (
                <p className="state" role="status">
                  Quando confermi, le schede vanno nella fase «{target.name}» del piano e prendono il posto di quelle
                  della fase. Le vecchie restano fra le tue schede.
                </p>
              )}
            </>
          }
        />
      ) : (
        children
      )}
    </>
  )
}
