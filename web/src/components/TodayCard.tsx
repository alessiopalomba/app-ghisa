import { Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { withOwn } from '../lib/ownRoutine'
import { formatDay, KIND_LABEL, phaseBrief } from '../lib/plan'
import { activeRoutines } from '../lib/routineFolders'
import { followedPhase, leastRecent, nextOfPhase, phaseProgress } from '../lib/today'
import type { OwnRoutine, Plan, RoutineArchiveEntry, RoutineFolder, RoutinePlan, WorkoutSummary } from '../lib/types'
import { NOT_FOUND, useApi } from '../lib/useApi'
import { useIsAdmin } from './AuthGate'
import { useUnderWay } from './ResumeCard'
import { useAgenda } from './TodayPlan'
import { Panel } from './ui'

export function StartLink({ routine }: { routine: RoutinePlan }) {
  const busy = useUnderWay() != null
  return (
    <Link className={busy ? 'btn btn-ghost' : 'btn'} to={`/allenati/${routine.id}`}>
      <Play size={16} aria-hidden="true" />
      Inizia {routine.title ?? 'la scheda'}
    </Link>
  )
}

const list = <T,>(state: { status: string; data?: T[] }): T[] =>
  state.status === 'ok' && Array.isArray(state.data) ? state.data : []

/** With strength sessions in the weekly program, «Il programma di oggi» says what to start: no second suggestion. */
const useStrengthPlanned = () => useAgenda()?.some((i) => i.session.kind === 'ROUTINE') ?? false

/** Without a plan to follow: the routine done longest ago, ready to start. */
function QuickStart() {
  const routines = useApi<RoutinePlan[]>('/api/routines')
  const folders = useApi<RoutineFolder[]>('/api/routine-folders')
  const archive = useApi<RoutineArchiveEntry[]>('/api/routine-archive')
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const admin = useIsAdmin()
  if (useStrengthPlanned()) return null
  // Wait for all five, or the suggestion would change under the finger.
  if ([routines, folders, archive, workouts, own].some((s) => s.status === 'loading')) return null
  const next = leastRecent(
    withOwn(activeRoutines(list(routines), list(folders), list(archive)), list(own)),
    list(workouts),
  )
  if (next)
    return (
      <p>
        <StartLink routine={next} />
      </p>
    )
  // Someone new, with no routine yet: the way in. Not when the list just could not be read.
  if (admin || own.status !== 'ok') return null
  return (
    <Panel title="La tua prima scheda">
      <p>Non hai ancora schede: creane una e da qui la avvii con un tocco.</p>
      <Link className="btn" to="/schede/mie/nuova">
        Crea la prima scheda
      </Link>
    </Panel>
  )
}

/** The day's picture on "Oggi": the phase being followed with its progress, the routine to do next, and a nudge when something is missing. */
export function TodayCard() {
  const plan = useApi<Plan>('/api/plans/active')
  const routines = useApi<RoutinePlan[]>('/api/routines')
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const admin = useIsAdmin()
  const busy = useUnderWay() != null
  const planned = useStrengthPlanned()
  if (plan.status === 'error' && plan.message === NOT_FOUND) {
    if (!admin) return <QuickStart />
    return (
      <Panel title="Il tuo piano">
        <p>Non hai un piano attivo. Con un piano Ghisa ti dice in che fase sei e cosa fare oggi.</p>
        <Link className="btn btn-ghost" to="/piano">
          Crea il piano
        </Link>
        <QuickStart />
      </Panel>
    )
  }
  // No answer and no copy: a workout can still be started from the copy of the routines.
  if (plan.status === 'error') return <QuickStart />
  if (plan.status !== 'ok' || !Array.isArray(plan.data.phases)) return null
  const phase = followedPhase(plan.data)
  if (!phase) return <QuickStart />
  const progress = phaseProgress(phase, new Date())
  const known = routines.status === 'ok' && Array.isArray(routines.data) ? routines.data : []
  const done = workouts.status === 'ok' && Array.isArray(workouts.data) ? workouts.data : []
  // Wait for the own routines, or "Inizia" would change under the finger.
  const next = own.status === 'loading' ? null : nextOfPhase(phase, known, list(own), done)
  const brief = phaseBrief(phase.name, phase.kind, phase.weeks, phase.notes)
  return (
    <Panel title={phase.name} actions={<span className="chip-static">{KIND_LABEL[phase.kind]}</span>}>
      {phase.routineIds.length === 0 ? (
        <>
          <p>Questa fase non ha ancora schede.</p>
          {admin && (
            <Link
              className={busy ? 'btn btn-ghost' : 'btn'}
              to={`/schede/programma?plan=${plan.data.id}&phase=${phase.id}`}
              state={{ brief }}
            >
              Crea le schede
            </Link>
          )}
        </>
      ) : planned ? null : next ? (
        <>
          <StartLink routine={next} />
          <p>
            Prossima scheda:{' '}
            <Link className="link" to="/schede">
              <strong>{next.title ?? 'Senza nome'}</strong>
            </Link>
          </p>
        </>
      ) : own.status === 'loading' ? null : (
        <p className="mute">
          Le schede della fase non sono ancora tra quelle sincronizzate:{' '}
          <Link className="link" to="/schede">
            apri Schede
          </Link>
          {admin && ' e sincronizza'}.
        </p>
      )}
      {phase.state === 'UPCOMING' ? (
        <p className="mute">Parte il {formatDay(phase.startsOn)}</p>
      ) : (
        <>
          <p className="mute">
            Settimana {progress.week} di {progress.weeks}
            {phase.state === 'DUE'
              ? ' · le settimane previste sono finite'
              : phase.daysLeft === 0
                ? " · l'ultimo giorno è oggi"
                : ` · restano ${phase.daysLeft} giorni`}
          </p>
          <div
            className="progress"
            role="progressbar"
            aria-label="Avanzamento della fase"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
          >
            <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </>
      )}
    </Panel>
  )
}
