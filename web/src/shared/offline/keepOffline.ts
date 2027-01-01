import { load } from '../hooks/useApi'
import { FUNDAMENTALS } from '../model/basicExercises'
import { AGENDA } from '../model/week'
import type { OwnRoutine, PendingImport } from '../types/types'
import { guidePath, readCopy } from './offlineCopy'
import { readActive } from './workoutStore'

/** Keeps «Come si fa» of these exercises; those already on the phone are not asked again (opening one refreshes it). */
export async function keepGuides(ids: string[]): Promise<void> {
  for (const path of new Set(ids.filter(Boolean).map(guidePath)))
    if (readCopy(path) === undefined) await load(path).catch(() => undefined)
}

/** Downloads what starting a workout without network needs, the routines included. Failures keep the older copy. */
export async function keepOffline(): Promise<void> {
  const quietly = (path: string) => load(path).catch(() => undefined)
  const [own, , pending] = await Promise.all(
    [
      '/api/own-routines',
      '/api/own-routines/archived',
      '/api/own-routines/pending',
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
      '/api/week/checks',
    ].map(quietly),
  )
  // Those not imported yet are started from their own copy, one by one.
  for (const routine of (pending as PendingImport | undefined)?.routines ?? [])
    await quietly(`/api/routines/${encodeURIComponent(routine.id)}`)
  // A workout can be started without network: how to do its exercises is kept beforehand.
  const routines = Array.isArray(own) ? (own as OwnRoutine[]) : []
  const active = readActive()
  await keepGuides([
    ...[...routines, ...(active ? [active] : [])].flatMap((r) => r.exercises?.map((e) => e.templateId) ?? []),
    // One added or put in place of another without network: at least the common ones can be read.
    ...FUNDAMENTALS,
  ])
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
