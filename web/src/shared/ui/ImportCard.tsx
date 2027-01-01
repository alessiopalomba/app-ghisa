import { useApi } from '../hooks/useApi'
import type { PendingImport } from '../types/types'
import { ImportRoutines } from './HevyActions'

/** «Porta le schede in Ghisa» wherever the plan or the program still use routines that are only on Hevy. */
export function ImportCard() {
  const state = useApi<PendingImport>('/api/own-routines/pending')
  const count = state.status === 'ok' ? (state.data?.referenced?.length ?? 0) : 0
  return (
    <div className="form-actions">
      <ImportRoutines
        pending={count}
        why="Il piano o il programma usano ancora schede che stanno solo su Hevy. Portarle in Ghisa le copia qui: su Hevy non cambia niente."
      />
    </div>
  )
}
