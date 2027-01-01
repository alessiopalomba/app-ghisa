import type { OwnRoutine, Plan, PlanPhase, RoutinePlan, WorkoutSummary } from '../types/types'
import { asPlans } from './ownRoutine'

const DAY_MS = 24 * 60 * 60 * 1000
const day = (iso: string): number => new Date(`${iso}T00:00:00`).getTime()

/** The phase being followed: the first one that is not over (in progress, due to be confirmed, or about to start). */
export function followedPhase(plan: Plan): PlanPhase | undefined {
  return plan.phases.find((p) => p.state !== 'ENDED')
}

export interface PhaseProgress {
  week: number
  weeks: number
  percent: number
}

/** Where today falls in a phase: week number (at most the last one) and how much of it has gone, 0-100. */
export function phaseProgress(phase: PlanPhase, today: Date): PhaseProgress {
  const start = day(phase.startsOn)
  const total = Math.max(1, Math.round((day(phase.endsOn) - start) / DAY_MS) + 1)
  const elapsed = Math.min(
    total,
    Math.max(
      0,
      Math.floor((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - start) / DAY_MS) + 1,
    ),
  )
  return {
    week: Math.min(phase.weeks, Math.floor(Math.max(0, elapsed - 1) / 7) + 1),
    weeks: phase.weeks,
    percent: Math.round((elapsed / total) * 100),
  }
}

/**
 * The routine of the phase that was done least recently: the one never done comes first. A workout belongs to a routine by its
 * routine id, else by the same title. Null when the phase has no routine among the stored ones.
 */
export function nextRoutine(phase: PlanPhase, routines: RoutinePlan[], workouts: WorkoutSummary[]): RoutinePlan | null {
  const candidates = phase.routineIds
    .map((id) => routines.find((r) => r.id === id))
    .filter((r): r is RoutinePlan => r != null)
  return leastRecent(candidates, workouts)
}

/**
 * The phase's next routine; a reference to the Hevy routine an own one was copied from means the copy. `pending`: the
 * Hevy routines not imported yet, which stay in use until then.
 */
export function nextOfPhase(
  phase: PlanPhase,
  own: OwnRoutine[],
  workouts: WorkoutSummary[],
  pending: RoutinePlan[] = [],
): RoutinePlan | null {
  const routineIds = phase.routineIds.map((id) => own.find((r) => r.sourceHevyId === id)?.id ?? id)
  return nextRoutine({ ...phase, routineIds }, [...asPlans(own).plans, ...pending], workouts)
}

/** The routine done longest ago, or never. */
export function leastRecent(routines: RoutinePlan[], workouts: WorkoutSummary[]): RoutinePlan | null {
  const lastDone = (routine: RoutinePlan): number =>
    workouts
      .filter(
        (w) =>
          w.routineId === routine.id ||
          (w.routineId != null && w.routineId === routine.sourceHevyId) ||
          (w.routineId == null && w.title != null && w.title === routine.title),
      )
      .reduce((latest, w) => Math.max(latest, new Date(w.startTime).getTime()), 0)
  return routines.reduce<RoutinePlan | null>(
    (best, r) => (best == null || lastDone(r) < lastDone(best) ? r : best),
    null,
  )
}
