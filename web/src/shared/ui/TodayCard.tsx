import { Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useIsAdmin } from '../api/AuthGate'
import { useApi } from '../hooks/useApi'
import { asPlans } from '../model/ownRoutine'
import { phaseBrief } from '../model/plan'
import { followedPhase, leastRecent, nextOfPhase } from '../model/today'
import { pendingRoutines } from '../offline/pending'
import type { OwnRoutine, PendingImport, Plan, RoutinePlan, WorkoutSummary } from '../types/types'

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

/** The guided step that makes routines, plan and calendar in one go. */
function PrepareLink({ primary }: { primary: boolean }) {
  return (
    <Link className={primary ? 'btn' : 'btn btn-ghost'} to="/guida/allenamento">
      Prepara tutto
    </Link>
  )
}

const list = <T,>(state: { status: string; data?: T[] }): T[] =>
  state.status === 'ok' && Array.isArray(state.data) ? state.data : []

/** Without a plan to follow: the routine done longest ago, ready to start. */
function QuickStart({ primary }: { primary: boolean }) {
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const pending = useApi<PendingImport>('/api/own-routines/pending')
  // Wait for all, or the suggestion would change under the finger.
  if ([workouts, own, pending].some((s) => s.status === 'loading')) return null
  const next = leastRecent([...asPlans(list(own)).plans, ...pendingRoutines(pending).used], list(workouts))
  if (next)
    return (
      <>
        <Start routine={next} primary={primary} />
        <PrepareLink primary={false} />
      </>
    )
  // No routine yet: the way in. Not when the list just could not be read.
  if (own.status !== 'ok') return null
  if (pendingRoutines(pending).all.length > 0)
    return (
      <>
        <p>Le tue schede non sono ancora in Ghisa.</p>
        <Link className={primary ? 'btn' : 'btn btn-ghost'} to="/schede">
          Porta le schede in Ghisa
        </Link>
      </>
    )
  return (
    <>
      <p>Non hai ancora schede: Ghisa le prepara per te e da qui le avvii con un tocco.</p>
      <PrepareLink primary={primary} />
      <Link className="btn btn-ghost" to="/schede/mie/nuova">
        Crea una scheda a mano
      </Link>
    </>
  )
}

/** What to train when the weekly program does not say: the followed phase's next routine, else the one done longest ago. */
export function Suggestion({ primary }: { primary: boolean }) {
  const plan = useApi<Plan>('/api/plans/active')
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const pending = useApi<PendingImport>('/api/own-routines/pending')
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
  if (own.status === 'loading' || pending.status === 'loading') return null
  const next = nextOfPhase(phase, list(own), list(workouts), pendingRoutines(pending).used)
  if (next) return <Start routine={next} primary={primary} />
  return (
    <p className="mute">
      Le schede della fase non sono tra quelle in uso:{' '}
      <Link className="link" to="/schede">
        apri Schede
      </Link>
      .
    </p>
  )
}
