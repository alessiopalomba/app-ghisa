import { useApi } from '../../../shared/hooks/useApi'
import { pendingRoutines } from '../../../shared/offline/pending'
import type { OwnRoutine, PendingImport } from '../../../shared/types/types'
import type { Choice } from '../model/weekRules'

/** The routines that can be planned; a reference to the Hevy routine one was copied from means the copy. */
export function useRoutineChoices() {
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const mine = own.status === 'ok' && Array.isArray(own.data) ? own.data : []
  const copies = new Map(mine.flatMap((r) => (r.sourceHevyId ? [[r.sourceHevyId, r.id]] : [])))
  const pending = useApi<PendingImport>('/api/own-routines/pending')
  // Those not imported yet can still be planned, and a draft left half done keeps naming them.
  const choices: Choice[] = [
    ...mine.map((r) => ({ id: r.id, title: r.title })),
    ...pendingRoutines(pending).all.map((r) => ({ id: r.id, title: r.title ?? 'Senza nome' })),
  ]
  return {
    choices,
    canonical: (id: string) => copies.get(id) ?? id,
    ready: own.status !== 'loading' && pending.status !== 'loading',
  }
}
