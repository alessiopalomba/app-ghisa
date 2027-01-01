import type { ApiState } from '../hooks/useApi'
import type { PendingImport, RoutinePlan } from '../types/types'

/** The stored Hevy routines not yet in Ghisa; `used` are those the plan or the program still point to. */
export function pendingRoutines(state: ApiState<PendingImport>): { all: RoutinePlan[]; used: RoutinePlan[] } {
  const all = state.status === 'ok' && Array.isArray(state.data?.routines) ? state.data.routines : []
  const referenced = new Set(state.status === 'ok' ? (state.data?.referenced ?? []) : [])
  return { all, used: all.filter((r) => referenced.has(r.id)) }
}
