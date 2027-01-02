import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { sendJson } from '../../../shared/api/api'
import { useCoach } from '../../../shared/feedback/CoachWaiting'
import { bringIntoView } from '../../../shared/feedback/Save'
import { confirmLeave } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { plannedDays, plannedGoal } from '../../../shared/model/plan'
import type { Profile } from '../../../shared/types/profile'
import type { ExerciseTemplate, ProgramProposal } from '../../../shared/types/types'
import { PageTitle } from '../../../shared/ui/ui'
import { ProgramRequest } from '../components/ProgramRequest'
import { ProgramReview, type SavedProgram } from '../components/ProgramReview'
import { useProgramTarget } from '../hooks/useProgramTarget'
import { useReview } from '../hooks/useReview'

/**
 * Ask Claude for a program (one routine per training day), edit each day, then confirm once: routines, phase and
 * calendar are saved together, or nothing is (ADR 0039).
 */
export function ProgramPage() {
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  const [params] = useSearchParams()
  // `brief` comes from a phase of the plan, `request` from «Chiedi al coach di adeguare».
  const state = useLocation().state as {
    brief?: string
    request?: string
  } | null
  const brief = state?.request ?? state?.brief ?? ''
  const adapting = state?.request != null
  const from = params.get('from')
  const { planData, phase, target, closing, archives } = useProgramTarget(params.get('plan'), params.get('phase'), from)
  const [days, setDays] = useState(3)
  // Null until typed or taken from the plan: the profile's goal shows meanwhile.
  const [typedGoal, setGoal] = useState<string | null>(null)
  const [request, setRequest] = useState(brief)
  useEffect(() => {
    if (planData && (adapting || params.get('plan') === planData.id)) {
      setDays(planData.daysPerWeek)
      setGoal(planData.goal)
    }
  }, [planData, params, adapting])
  const profile = useApi<Profile>('/api/profile')
  const me = profile.status === 'ok' && !Array.isArray(profile.data) ? profile.data : undefined
  const known = plannedDays(me)
  useEffect(() => {
    if (known && !params.get('plan') && !adapting) setDays(known)
  }, [known, params, adapting])
  const goal = typedGoal ?? plannedGoal(me)
  const coach = useCoach()
  const form = useRef<HTMLFormElement>(null)
  const proposal = useReview(`program.${params.get('phase') ?? 'new'}`)
  const { review } = proposal
  /** A proposal has just arrived: it is brought on screen. */
  const [fresh, setFresh] = useState(false)
  /** What was just saved. */
  const [saved, setSaved] = useState<SavedProgram | null>(null)

  // A new answer replaces the one on screen and what was changed in it.
  const mayReplace = () => !review || confirmLeave()

  const ask = (event: React.FormEvent) => {
    event.preventDefault()
    if (!mayReplace()) return
    const body = { daysPerWeek: days, goal, request }
    coach.ask(() =>
      sendJson<ProgramProposal>('POST', '/api/program-proposals', body).then((data) => {
        setSaved(null)
        setFresh(true)
        proposal.replace(data, phase ? phase.name : data.title)
      }),
    )
  }

  return (
    <>
      <PageTitle
        className="routine-page-title"
        title="Nuovo programma con il coach"
        subtitle="Un allenamento per ogni giorno: li rivedi e con una sola conferma vanno in schede, piano e calendario"
      />
      {target && !saved && (
        <p className="state" role="status">
          {closing
            ? `Cambio di fase: quando confermi chiudi «${closing.name}», passi a «${target.name}» e ${
                archives === 1 ? '1 vecchia scheda va' : `${archives} vecchie schede vanno`
              } in archivio. Non cancello niente; prima della conferma non cambia niente.`
            : `Schede per la fase «${target.name}» del piano «${planData?.name}»: quelle che salvi prendono il posto delle schede della fase. Le vecchie restano fra le tue schede.`}
        </p>
      )}
      {saved && (
        <div className="state state-ok into-view" role="status" tabIndex={-1} ref={bringIntoView}>
          <p>
            <Check size={16} aria-hidden="true" /> Programma «{saved.title}» salvato: {saved.count} schede nella stessa
            cartella
            {saved.calendar ? ' e in calendario' : ''}.
            {saved.closed && ` Fase «${saved.closed}» chiusa: le sue schede sono in Archivio.`}
          </p>
          <div className="form-actions">
            {saved.calendar && (
              <Link className="btn" to="/piano/settimana">
                Vai al calendario
              </Link>
            )}
            <Link className="btn btn-ghost" to="/schede">
              Vai alle schede
            </Link>
          </div>
        </div>
      )}
      <ProgramRequest
        form={form}
        days={days}
        setDays={setDays}
        goal={goal}
        setGoal={setGoal}
        request={request}
        setRequest={setRequest}
        coach={coach}
        review={review}
        ask={ask}
      />
      {review && (
        <ProgramReview
          key={review.routineIds[0]}
          state={proposal}
          templates={templates}
          days={days}
          goal={goal}
          planId={params.get('plan')}
          phaseId={params.get('phase')}
          from={from}
          fresh={fresh}
          onSaved={setSaved}
        />
      )}
    </>
  )
}
