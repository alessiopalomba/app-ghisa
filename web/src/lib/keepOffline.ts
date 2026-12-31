import { load } from './useApi'
import { AGENDA } from './week'

/** Downloads what starting a workout without network needs, the routines included. Failures keep the older copy. */
export async function keepOffline(): Promise<void> {
  const quietly = (path: string) => load(path).catch(() => undefined)
  await Promise.all(
    [
      '/api/own-routines',
      '/api/own-routines/archived',
      '/api/exercise-templates',
      '/api/last-sets',
      '/api/routine-archive',
      '/api/plans/active',
      '/api/workouts',
      AGENDA,
      '/api/week/schedule',
      '/api/week/morning',
      '/api/week/morning/days',
      '/api/week/runs',
    ].map(quietly),
  )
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
