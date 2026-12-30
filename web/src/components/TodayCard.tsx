import { Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { withOwn } from '../lib/ownRoutine'
import { phaseBrief } from '../lib/plan'
import { activeRoutines } from '../lib/routineFolders'
import { followedPhase, leastRecent, nextOfPhase } from '../lib/today'
import type { OwnRoutine, Plan, RoutineArchiveEntry, RoutineFolder, RoutinePlan, WorkoutSummary } from '../lib/types'
import { useApi } from '../lib/useApi'
import { useIsAdmin } from './AuthGate'

/** `primary` is false when the page already has its one full button. */
function StartLink({ routine, primary }: { routine: RoutinePlan; primary: boolean }) {
  return (
    <Link className={primary ? 'btn' : 'btn btn-ghost'} to={`/allenati/${routine.id}`}>
      <Play size={16} aria-hidden="true" />
      Inizia {routine.title ?? 'la scheda'}
    </Link>
  )
}

/** The suggested routine, and the way to another one. */
function Start({ routine, primary }: { routine: RoutinePlan; primary: boolean }) {
  return (
    <>
      <StartLink routine={routine} primary={primary} />
      <Link className="btn btn-ghost" to="/schede">
        Scegli una scheda
      </Link>
    </>
  )
}

const list = <T,>(state: { status: string; data?: T[] }): T[] =>
  state.status === 'ok' && Array.isArray(state.data) ? state.data : []

/** Without a plan to follow: the routine done longest ago, ready to start. */
function QuickStart({ primary }: { primary: boolean }) {
  const routines = useApi<RoutinePlan[]>('/api/routines')
  const folders = useApi<RoutineFolder[]>('/api/routine-folders')
  const archive = useApi<RoutineArchiveEntry[]>('/api/routine-archive')
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  // Wait for all five, or the suggestion would change under the finger.
  if ([routines, folders, archive, workouts, own].some((s) => s.status === 'loading')) return null
  const next = leastRecent(
    withOwn(activeRoutines(list(routines), list(folders), list(archive)), list(own)),
    list(workouts),
  )
  if (next) return <Start routine={next} primary={primary} />
  // No routine yet: the way in. Not when the list just could not be read.
  if (own.status !== 'ok') return null
  return (
    <>
      <p>Non hai ancora schede: creane una e da qui la avvii con un tocco.</p>
      <Link className={primary ? 'btn' : 'btn btn-ghost'} to="/schede/mie/nuova">
        Crea la prima scheda
      </Link>
    </>
  )
}

/** What to train when the weekly program does not say: the followed phase's next routine, else the one done longest ago. */
export function Suggestion({ primary }: { primary: boolean }) {
  const plan = useApi<Plan>('/api/plans/active')
  const routines = useApi<RoutinePlan[]>('/api/routines')
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const admin = useIsAdmin()
  if (plan.status === 'loading') return null
  // No plan, or no answer and no copy: a workout can still be started from the copy of the routines.
  const phase = plan.status === 'ok' && Array.isArray(plan.data.phases) ? followedPhase(plan.data) : undefined
  if (plan.status !== 'ok' || !phase) return <QuickStart primary={primary} />
  if (phase.routineIds.length === 0) {
    if (!admin) return <QuickStart primary={primary} />
    return (
      <>
        <p>La fase «{phase.name}» non ha ancora schede.</p>
        <Link
          className={primary ? 'btn' : 'btn btn-ghost'}
          to={`/schede/programma?plan=${plan.data.id}&phase=${phase.id}`}
          state={{ brief: phaseBrief(phase.name, phase.kind, phase.weeks, phase.notes) }}
        >
          Crea le schede
        </Link>
      </>
    )
  }
  // Wait for the own routines, or "Inizia" would change under the finger.
  if (own.status === 'loading') return null
  const next = nextOfPhase(phase, list(routines), list(own), list(workouts))
  if (next) return <Start routine={next} primary={primary} />
  return (
    <p className="mute">
      Le schede della fase non sono ancora tra quelle sincronizzate:{' '}
      <Link className="link" to="/schede">
        apri Schede
      </Link>
      {admin && (
        <>
          {' '}
          o sincronizza da{' '}
          <Link className="link" to="/profilo">
            Profilo
          </Link>
        </>
      )}
      .
    </p>
  )
}
