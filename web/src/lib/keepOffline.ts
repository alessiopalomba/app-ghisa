import type { RoutinePlan } from './types'
import { load } from './useApi'
import { AGENDA } from './week'

/** Downloads what starting a workout without network needs, each routine included. Failures keep the older copy. */
export async function keepOffline(): Promise<void> {
  const quietly = (path: string) => load(path).catch(() => undefined)
  const [routines] = await Promise.all(
    [
      '/api/routines',
      '/api/exercise-templates',
      '/api/last-sets',
      '/api/routine-folders',
      '/api/routine-archive',
      '/api/plans/active',
      '/api/workouts',
      '/api/own-routines',
      AGENDA,
      '/api/week/schedule',
      '/api/week/morning',
      '/api/week/morning/days',
      '/api/week/runs',
    ].map(quietly),
  )
  if (!Array.isArray(routines)) return
  for (const routine of routines as RoutinePlan[]) await quietly(`/api/routines/${encodeURIComponent(routine.id)}`)
}

/** At start, and whenever the network or the app comes back. */
export function startKeepingOffline(): void {
  const refresh = () => {
    if (document.visibilityState === 'visible') void keepOffline()
  }
  refresh()
  window.addEventListener('online', refresh)
  document.addEventListener('visibilitychange', refresh)
}
