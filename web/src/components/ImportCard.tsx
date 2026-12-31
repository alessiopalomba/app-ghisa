import type { PendingImport } from '../lib/types'
import { useApi } from '../lib/useApi'
import { ImportRoutines } from './HevyActions'

/** «Porta le schede in Ghisa» wherever the plan or the program still use routines that are only on Hevy. */
export function ImportCard() {
  const state = useApi<PendingImport>('/api/own-routines/pending')
  const count = state.status === 'ok' ? (state.data?.referenced?.length ?? 0) : 0
  return (
    <div className="form-actions">
      <ImportRoutines pending={count} />
    </div>
  )
}
