import { Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { NOT_FOUND, useApi } from '../../../shared/hooks/useApi'
import { dayKey, parseDay, WEEKDAY_SHORT, weekDays, workoutsByDay } from '../../../shared/model/calendar'
import { formatDay } from '../../../shared/model/plan'
import { followedPhase, phaseProgress } from '../../../shared/model/today'
import type { Plan, WorkoutSummary } from '../../../shared/types/types'
import { Panel } from '../../../shared/ui/ui'

/** This week on "Oggi": which days had a workout, and how many against the plan's weekly goal. */
export function WeekStrip() {
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const plan = useApi<Plan>('/api/plans/active')
  const admin = useIsAdmin()
  if (workouts.status !== 'ok' || !Array.isArray(workouts.data)) return null
  const today = new Date()
  const days = weekDays(today)
  const done = workoutsByDay(workouts.data)
  const count = days.reduce((sum, d) => sum + (done.get(d)?.length ?? 0), 0)
  const goal = plan.status === 'ok' && Array.isArray(plan.data.phases) ? plan.data.daysPerWeek : null
  const noPlan = plan.status === 'error' && plan.message === NOT_FOUND
  const todayKey = dayKey(today)
  const phase = plan.status === 'ok' && Array.isArray(plan.data.phases) ? followedPhase(plan.data) : undefined
  const progress = phase && phaseProgress(phase, today)
  return (
    <Panel
      title="Questa settimana"
      actions={
        <Link className="link" to="/allenamenti">
          Storico
        </Link>
      }
    >
      <ol className="week-strip" aria-label="Giorni della settimana">
        {days.map((key, i) => {
          const n = done.get(key)?.length ?? 0
          return (
            <li
              key={key}
              data-done={n > 0 || undefined}
              data-today={key === todayKey || undefined}
              aria-label={`${parseDay(key).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' })}${n ? `: ${n === 1 ? '1 allenamento' : `${n} allenamenti`}` : ''}`}
            >
              <span className="week-dow" aria-hidden="true">
                {WEEKDAY_SHORT[i]}
              </span>
              <span className="week-num" aria-hidden="true">
                {Number(key.slice(8))}
              </span>
              {n > 0 && <Check size={12} aria-hidden="true" />}
            </li>
          )
        })}
      </ol>
      <p>
        <strong>{count}</strong>
        {goal ? ` di ${goal}` : ''} {(goal || count) === 1 ? 'allenamento' : 'allenamenti'}
        {goal ? (count >= goal ? ' · obiettivo raggiunto' : ` · ne mancano ${goal - count}`) : ' questa settimana'}
      </p>
      {phase && progress && (
        <p className="mute">
          {phase.name}
          {phase.state === 'UPCOMING'
            ? `: parte il ${formatDay(phase.startsOn)}`
            : phase.state === 'DUE'
              ? ': le settimane previste sono finite'
              : ` · settimana ${progress.week} di ${progress.weeks}`}
        </p>
      )}
      {admin && noPlan && (
        <p className="mute fineprint">
          Con un piano attivo qui vedi anche l&apos;obiettivo della settimana.{' '}
          <Link className="link" to="/piano">
            Crea il piano
          </Link>
        </p>
      )}
    </Panel>
  )
}
