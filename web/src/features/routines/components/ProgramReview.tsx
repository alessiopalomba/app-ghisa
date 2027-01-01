import { type ReactNode, useEffect, useRef, useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { type ApiState, HttpError, useApi } from '../../../shared/hooks/useApi'
import { SPREAD } from '../../../shared/model/interview'
import { ownExercises, toOwnBody } from '../../../shared/model/ownRoutine'
import { exerciseErrors } from '../../../shared/model/routineEdit'
import { hhmm, zoned } from '../../../shared/model/week'
import type { Profile } from '../../../shared/types/profile'
import type { ExerciseTemplate, RoutineEdit, Session } from '../../../shared/types/types'
import { useProgramTarget } from '../hooks/useProgramTarget'
import type { useReview } from '../hooks/useReview'
import { ProgramCalendarConfirm } from './ProgramCalendarConfirm'
import { ProgramProposalEditor } from './ProgramProposalEditor'
import { NAME_CAUSE } from './ProgramTypes'

export interface SavedProgram {
  title: string
  count: number
  calendar: boolean
  closed?: string
}

/** The confirm on its way: it outlives the page, so coming back does not offer to send it again. */
let sending: { id: string; done: Promise<SavedProgram> } | null = null

/** As many of the usual days as there are routines, spread over them; with too few, an even week. */
function oneSessionEach(usual: number[] | null | undefined, count: number): number[] {
  if (!usual || usual.length < count) return SPREAD[count] ?? []
  const sorted = [...usual].sort((a, b) => a - b)
  return Array.from({ length: count }, (_, i) => sorted[Math.floor((i * sorted.length) / count)])
}

/**
 * The proposal: each day to correct, then one confirm that saves routines, phase and calendar together, or nothing
 * (ADR 0039). Mount it with a key that changes with the proposal.
 */
export function ProgramReview({
  state,
  templates,
  days,
  goal,
  planId,
  phaseId,
  from,
  oneEach,
  fresh,
  onSaved,
  notice,
  note,
  onDiscard,
}: {
  state: ReturnType<typeof useReview>
  /** Loaded by the page before any proposal, so the editors are there as soon as it arrives. */
  templates: ApiState<ExerciseTemplate[]>
  /** The days that were asked for. */
  days: number
  goal: string
  planId?: string | null
  phaseId?: string | null
  from?: string | null
  /** The calendar proposes one session for each routine, also when the usual days are more. */
  oneEach?: boolean
  /** The proposal has just arrived: it is brought on screen. */
  fresh: boolean
  onSaved: (saved: SavedProgram) => void
  notice?: ReactNode
  /** What the confirm will do, said next to it. */
  note?: string
  onDiscard?: () => void
}) {
  const { latest, change, drop, mounted } = state
  const review = state.review!
  const program = review.data
  const profile = useApi<Profile>('/api/profile')
  const schedule = useApi<{ sessions: Session[] }>('/api/week/schedule')
  const me = profile.status === 'ok' && !Array.isArray(profile.data) ? profile.data : undefined
  const { target, closing, noPlan, loading } = useProgramTarget(planId, phaseId, from)
  const [shown, setShown] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const draftTop = useRef<HTMLDivElement>(null)
  const arrived = useRef(fresh)
  useEffect(() => {
    const title = draftTop.current?.querySelector('h2')
    if (!arrived.current || !title) return
    title.tabIndex = -1
    draftTop.current?.scrollIntoView?.({ block: 'start' })
    title.focus({ preventScroll: true })
    arrived.current = false
  })

  // A wrong value may sit in a day that is not on screen: its chip and the message name it.
  const wrong = (i: number) => !!review.drafts[i]?.exercises.some((e) => exerciseErrors(e).length > 0)
  const dayLabel = (i: number) => `Giorno ${i + 1} · ${program.days[i].name}`
  const dayOptions = program.days.map((_, i) => ({
    value: String(i),
    label: wrong(i) ? `⚠ ${dayLabel(i)} · da correggere` : dayLabel(i),
  }))
  const count = program.days.length
  const original = (i: number): RoutineEdit => ({
    id: review.routineIds[i],
    title: `Giorno ${i + 1} – ${program.days[i].name}`,
    updatedAt: '',
    exercises: ownExercises(program.days[i].exercises),
  })

  const usual = oneEach ? oneSessionEach(me?.trainingWeekdays, count) : me?.trainingWeekdays
  const weekdays = review.weekdays ?? usual ?? SPREAD[count] ?? []
  const time = review.time ?? (me?.trainingTime ? hhmm(me.trainingTime) : '18:00')
  const weeks = review.weeks ?? '6'
  const calendar = review.calendar ?? true
  const planned = (
    schedule.status === 'ok' && Array.isArray(schedule.data?.sessions) ? schedule.data.sessions : []
  ).filter((s) => s.kind === 'ROUTINE').length
  const fewDays = calendar && weekdays.length < count
  const badWeeks = noPlan && !(Number.isInteger(Number(weeks)) && Number(weeks) >= 1 && Number(weeks) <= 12)
  const wrongDays = program.days.map((_, i) => i).filter(wrong)
  // Why «Conferma» is off: one line for each cause.
  const causes = [
    review.folderTitle.trim() === '' && NAME_CAUSE,
    wrongDays.length > 0 && `Correggi i valori segnalati in: ${wrongDays.map(dayLabel).join(', ')}.`,
    fewDays && `Scegli almeno ${count} giorni.`,
    calendar && !time && 'Scegli l’orario di inizio.',
    badWeeks && 'Settimane della fase: un numero da 1 a 12.',
    !(target || noPlan) && (loading ? 'Sto leggendo il piano…' : 'Non riesco a leggere il piano: ricarica la pagina.'),
  ].filter((c): c is string => !!c)

  const follow = (done: Promise<SavedProgram>) => {
    setSaving(true)
    setError(null)
    done
      .then((saved) => {
        // A page left meanwhile is not told, and nobody is moved from where they are now.
        if (!mounted.current) return
        drop()
        onSaved(saved)
      })
      .catch((e: unknown) => {
        const message = e instanceof Error ? e.message : ''
        // A change of phase refused is certain (for instance, already confirmed elsewhere).
        const refused = from && e instanceof HttpError && e.status < 500
        setError(refused ? message : `Non so se è stato salvato, riprova. ${message}`)
      })
      .finally(() => setSaving(false))
  }
  useEffect(() => {
    if (sending?.id === review.routineIds[0]) follow(sending.done)
  }, [])

  const confirm = () => {
    const folder = review.folderTitle.trim()
    const name = folder.slice(0, 80)
    const done = sendJson('POST', zoned(from ? `/api/plan-start/after/${from}` : '/api/plan-start'), {
      plan: noPlan
        ? {
            name,
            goal,
            daysPerWeek: Math.min(6, calendar ? weekdays.length : count),
            phases: [{ kind: 'ACCUMULATION', name, weeks: Number(weeks) }],
          }
        : null,
      phaseId: target?.id ?? null,
      routines: program.days.map((_, i) => ({
        ...toOwnBody(review.drafts[i] ?? original(i)),
        id: review.routineIds[i],
        folder,
      })),
      weekdays: calendar ? [...weekdays].sort() : [],
      time: calendar ? time : null,
    })
      .then(() => {
        drop()
        return { title: folder, count, calendar, closed: closing?.name }
      })
      .finally(() => {
        sending = null
      })
    sending = { id: review.routineIds[0], done }
    follow(done)
  }

  // What was typed since makes an old failure stale.
  const edit: typeof change = (patch) => {
    setError(null)
    change(patch)
  }
  const edited = () =>
    review.folderTitle !== program.title.slice(0, 100) ||
    [review.calendar, review.weekdays, review.time, review.weeks].some((v) => v !== undefined) ||
    program.days.some((_, i) => review.drafts[i] && JSON.stringify(review.drafts[i]) !== JSON.stringify(original(i)))
  const discard = () => {
    if (!edited() || window.confirm('Scartare la bozza con le tue modifiche?')) onDiscard!()
  }

  return (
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
        change={edit}
        original={original}
        latest={latest}
        notice={notice}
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
        change={edit}
        confirm={confirm}
        note={note}
      />
      {onDiscard && (
        <button className="btn btn-ghost" type="button" disabled={saving} onClick={discard}>
          Scarta la bozza
        </button>
      )}
    </>
  )
}
