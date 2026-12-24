import { Link } from 'react-router-dom'
import { Panel } from './ui'
import { formatDay, KIND_LABEL, phaseBrief } from '../lib/plan'
import { followedPhase, nextRoutine, phaseProgress } from '../lib/today'
import type { Plan, RoutinePlan, WorkoutSummary } from '../lib/types'
import { NOT_FOUND, useApi } from '../lib/useApi'

/** The day's picture on "Oggi": the phase being followed with its progress, the routine to do next, and a nudge when something is missing. */
export function TodayCard() {
  const plan = useApi<Plan>('/api/plans/active')
  const routines = useApi<RoutinePlan[]>('/api/routines')
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  if (plan.status === 'error' && plan.message === NOT_FOUND) {
    return (
      <Panel title="Il tuo piano">
        <p>Non hai un piano attivo. Con un piano Ghisa ti dice in che fase sei e cosa fare oggi.</p>
        <Link className="btn" to="/piano">Crea il piano</Link>
      </Panel>
    )
  }
  if (plan.status !== 'ok' || !Array.isArray(plan.data.phases)) return null
  const phase = followedPhase(plan.data)
  if (!phase) return null
  const progress = phaseProgress(phase, new Date())
  const known = routines.status === 'ok' && Array.isArray(routines.data) ? routines.data : []
  const done = workouts.status === 'ok' && Array.isArray(workouts.data) ? workouts.data : []
  const next = nextRoutine(phase, known, done)
  const brief = phaseBrief(phase.name, phase.kind, phase.weeks, phase.notes)
  return (
    <Panel title={phase.name} actions={<span className="chip-static">{KIND_LABEL[phase.kind]}</span>}>
      {phase.state === 'UPCOMING' ? (
        <p className="mute">Parte il {formatDay(phase.startsOn)}</p>
      ) : (
        <>
          <p className="mute">
            Settimana {progress.week} di {progress.weeks}
            {phase.state === 'DUE' ? ' · le settimane previste sono finite'
              : phase.daysLeft === 0 ? " · l'ultimo giorno è oggi" : ` · restano ${phase.daysLeft} giorni`}
          </p>
          <div className="progress" role="progressbar" aria-label="Avanzamento della fase" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent}>
            <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </>
      )}
      {phase.routineIds.length === 0 ? (
        <>
          <p>Questa fase non ha ancora schede.</p>
          <Link className="btn" to={`/schede/programma?plan=${plan.data.id}&phase=${phase.id}`} state={{ brief }}>Crea le schede</Link>
        </>
      ) : next ? (
        <p>Prossima scheda: <Link className="link" to="/schede"><strong>{next.title ?? 'Senza nome'}</strong></Link></p>
      ) : (
        <p className="mute">Le schede della fase non sono ancora tra quelle sincronizzate: <Link className="link" to="/schede">apri Schede</Link> e sincronizza.</p>
      )}
    </Panel>
  )
}
