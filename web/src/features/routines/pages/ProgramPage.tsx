import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { sendJson } from '../../../shared/api/api'
import { useCoach } from '../../../shared/feedback/CoachWaiting'
import { bringIntoView } from '../../../shared/feedback/Save'
import { confirmLeave } from '../../../shared/hooks/unsaved'
import { HttpError, NOT_FOUND, useApi } from '../../../shared/hooks/useApi'
import { SPREAD } from '../../../shared/model/interview'
import { useDraft } from '../../../shared/model/nutrition'
import { ownExercises, toOwnBody } from '../../../shared/model/ownRoutine'
import { archivedByAdvance } from '../../../shared/model/phaseRoutines'
import { exerciseErrors } from '../../../shared/model/routineEdit'
import { hhmm, zoned } from '../../../shared/model/week'
import type { Profile } from '../../../shared/types/profile'
import type {
  ExerciseTemplate,
  OwnRoutine,
  Plan,
  ProgramProposal,
  RoutineEdit,
  Session,
} from '../../../shared/types/types'
import { PageTitle } from '../../../shared/ui/ui'
import { ProgramCalendarConfirm } from '../components/ProgramCalendarConfirm'
import { ProgramProposalEditor } from '../components/ProgramProposalEditor'
import { ProgramRequest } from '../components/ProgramRequest'
import type { Review } from '../components/ProgramTypes'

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
  const plan = useApi<Plan>('/api/plans/active')
  const phase =
    plan.status === 'ok' && params.get('plan') === plan.data.id
      ? plan.data.phases.find((p) => p.id === params.get('phase'))
      : undefined
  // From the banner of the change of phase: the confirm also passes this one and archives its routines.
  const from = params.get('from')
  const leaving = phase && plan.status === 'ok' ? plan.data.phases.find((p) => p.id === from) : undefined
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const closing = leaving?.state === 'ENDED' ? undefined : leaving
  const archives =
    closing && plan.status === 'ok'
      ? archivedByAdvance(plan.data, closing, own.status === 'ok' && Array.isArray(own.data) ? own.data : [])
      : 0
  const [days, setDays] = useState(3)
  const [goal, setGoal] = useState('')
  const [request, setRequest] = useState(brief)
  const planData = plan.status === 'ok' ? plan.data : null
  useEffect(() => {
    if (planData && (adapting || params.get('plan') === planData.id)) {
      setDays(planData.daysPerWeek)
      setGoal(planData.goal ?? '')
    }
  }, [planData, params, adapting])
  const profile = useApi<Profile>('/api/profile')
  const schedule = useApi<{ sessions: Session[] }>('/api/week/schedule')
  const me = profile.status === 'ok' && !Array.isArray(profile.data) ? profile.data : undefined
  useEffect(() => {
    if (me?.daysPerWeek && me.daysPerWeek <= 6 && !params.get('plan') && !adapting) setDays(me.daysPerWeek)
  }, [me?.daysPerWeek, params, adapting])
  const coach = useCoach()
  const form = useRef<HTMLFormElement>(null)
  const [review, keep, forget] = useDraft<Review | null>(`program.${params.get('phase') ?? 'new'}`, null)
  const program = review?.data
  // The latest review, for the editors that report after a render.
  const latest = useRef(review)
  latest.current = review
  const change = (patch: Partial<Review>) => {
    if (!latest.current) return
    latest.current = { ...latest.current, ...patch }
    keep(latest.current)
  }
  const [shown, setShown] = useState(0)
  /** A proposal has just arrived: it is brought on screen. */
  const [fresh, setFresh] = useState(false)
  const draftTop = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const title = draftTop.current?.querySelector('h2')
    if (!fresh || !title) return
    title.tabIndex = -1
    draftTop.current?.scrollIntoView?.({ block: 'start' })
    title.focus({ preventScroll: true })
    setFresh(false)
  }, [fresh])
  /** What was just saved. */
  const [saved, setSaved] = useState<{
    title: string
    count: number
    calendar: boolean
    closed?: string
  } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // A new answer replaces the one on screen and what was changed in it.
  const mayReplace = () => !review || confirmLeave()

  const ask = (event: React.FormEvent) => {
    event.preventDefault()
    if (!mayReplace()) return
    const body = { daysPerWeek: days, goal, request }
    coach.ask(() =>
      sendJson<ProgramProposal>('POST', '/api/program-proposals', body).then((data) => {
        setShown(0)
        setError(null)
        setSaved(null)
        setFresh(true)
        keep({
          data,
          // Each routine gets its id now: a retry replaces, never doubles.
          routineIds: data.days.map(() => crypto.randomUUID()),
          folderTitle: (phase ? phase.name : data.title).slice(0, 100),
          drafts: {},
        })
      }),
    )
  }

  // A wrong value may sit in a day that is not on screen: its chip and the message name it.
  const wrong = (i: number) => !!review?.drafts[i]?.exercises.some((e) => exerciseErrors(e).length > 0)
  const dayLabel = (i: number) => `Giorno ${i + 1} · ${program!.days[i].name}`
  const dayOptions = (program?.days ?? []).map((_, i) => ({
    value: String(i),
    label: wrong(i) ? `⚠ ${dayLabel(i)} · da correggere` : dayLabel(i),
  }))
  const count = program?.days.length ?? 0
  const original = (i: number): RoutineEdit => ({
    id: review!.routineIds[i],
    title: `Giorno ${i + 1} – ${program!.days[i].name}`,
    updatedAt: '',
    exercises: ownExercises(program!.days[i].exercises),
  })

  // The phase the routines go into: the one asked for, else the one being followed. Without a plan, one is made.
  const target = phase ?? planData?.phases?.find((p) => p.state !== 'ENDED')
  const noPlan = plan.status === 'error' && plan.message === NOT_FOUND
  const weekdays = review?.weekdays ?? me?.trainingWeekdays ?? SPREAD[count] ?? []
  const time = review?.time ?? (me?.trainingTime ? hhmm(me.trainingTime) : '18:00')
  const weeks = review?.weeks ?? '6'
  const calendar = review?.calendar ?? true
  const planned = (
    schedule.status === 'ok' && Array.isArray(schedule.data?.sessions) ? schedule.data.sessions : []
  ).filter((s) => s.kind === 'ROUTINE').length
  const fewDays = calendar && weekdays.length < count
  const badWeeks = noPlan && !(Number.isInteger(Number(weeks)) && Number(weeks) >= 1 && Number(weeks) <= 12)
  const wrongDays = (program?.days ?? []).map((_, i) => i).filter(wrong)
  // Why «Conferma» is off: one line for each cause.
  const causes = [
    review?.folderTitle.trim() === '' && 'Scrivi il nome del programma.',
    wrongDays.length > 0 && `Correggi i valori segnalati in: ${wrongDays.map(dayLabel).join(', ')}.`,
    fewDays && `Scegli almeno ${count} giorni.`,
    calendar && !time && 'Scegli l’orario di inizio.',
    badWeeks && 'Settimane della fase: un numero da 1 a 12.',
    !(target || noPlan) &&
      (plan.status === 'loading' ? 'Sto leggendo il piano…' : 'Non riesco a leggere il piano: ricarica la pagina.'),
  ].filter((c): c is string => !!c)

  const confirm = () => {
    const folder = review!.folderTitle.trim()
    const name = folder.slice(0, 80)
    setSaving(true)
    setError(null)
    sendJson('POST', zoned(from ? `/api/plan-start/after/${from}` : '/api/plan-start'), {
      plan: noPlan
        ? {
            name,
            goal,
            daysPerWeek: Math.min(6, calendar ? weekdays.length : count),
            phases: [{ kind: 'ACCUMULATION', name, weeks: Number(weeks) }],
          }
        : null,
      phaseId: target?.id ?? null,
      routines: program!.days.map((_, i) => ({
        ...toOwnBody(review!.drafts[i] ?? original(i)),
        id: review!.routineIds[i],
        folder,
      })),
      weekdays: calendar ? [...weekdays].sort() : [],
      time: calendar ? time : null,
    })
      .then(() => {
        setSaved({ title: folder, count, calendar, closed: closing?.name })
        latest.current = null
        forget()
      })
      .catch((e: unknown) => {
        const message = e instanceof Error ? e.message : ''
        // A change of phase refused is certain (for instance, already confirmed elsewhere).
        const refused = from && e instanceof HttpError && e.status < 500
        setError(refused ? message : `Non so se è stato salvato, riprova. ${message}`)
      })
      .finally(() => setSaving(false))
  }

  return (
    <>
      <PageTitle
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
      {review && program && (
        <>
          <ProgramProposalEditor
            program={program}
            review={review}
            count={count}
            days={days}
            dayOptions={dayOptions}
            shown={shown}
            setShown={setShown}
            draftTop={draftTop}
            templates={templates}
            change={change}
            original={original}
            latest={latest}
          />
          <ProgramCalendarConfirm
            noPlan={noPlan}
            weeks={weeks}
            calendar={calendar}
            weekdays={weekdays}
            time={time}
            count={count}
            planned={planned}
            closing={closing}
            causes={causes}
            saving={saving}
            error={error}
            change={change}
            confirm={confirm}
          />
        </>
      )}
    </>
  )
}
