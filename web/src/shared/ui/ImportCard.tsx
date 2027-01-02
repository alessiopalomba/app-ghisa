import { Link, useLocation } from 'react-router-dom'
import { useApi } from '../hooks/useApi'
import type { PendingImport } from '../types/types'
import { ImportRoutines } from './HevyActions'

/** «Porta le schede in Ghisa» wherever the plan or the program still use routines that are only on Hevy. */
export function ImportCard({ compact = false }: { compact?: boolean }) {
  const state = useApi<PendingImport>('/api/own-routines/pending')
  const count = state.status === 'ok' ? (state.data?.referenced?.length ?? 0) : 0
  // A link would lead out of the guide: there the routines are brought in on the spot.
  const guided = useLocation().pathname.startsWith('/guida')
  if (compact && !guided)
    return count > 0 ? (
      <p className="import-notice-compact">
        Schede su Hevy: <Link to="/schede">Apri Schede</Link>
      </p>
    ) : null
  return (
    <div className="form-actions">
      <ImportRoutines
        pending={count}
        why="Il piano o il programma usano ancora schede che stanno solo su Hevy. Portarle in Ghisa le copia qui: su Hevy non cambia niente."
      />
    </div>
  )
}
