import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Loaded, PageTitle } from '../components/ui'
import { toEdit } from '../lib/ownRoutine'
import type { ExerciseTemplate, OwnRoutine } from '../lib/types'
import { useApi } from '../lib/useApi'
import { RoutineEditor } from './RoutineEditor'

/** Creates ("nuova") or edits a routine of Ghisa. The id of a new one is made here, so saving twice makes one routine. */
export function OwnRoutinePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [newId] = useState(() => crypto.randomUUID())
  const routines = useApi<OwnRoutine[]>('/api/own-routines')
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  const creating = id === 'nuova'
  return (
    <>
      <PageTitle title={creating ? 'Nuova scheda' : 'Modifica scheda'} subtitle="Resta in Ghisa: Hevy non cambia" />
      <Loaded state={routines}>
        {(all) => (
          <Loaded state={templates}>
            {(list) => {
              const found = all.find((r) => r.id === id)
              if (!creating && !found) return <p className="state state-error" role="alert">Scheda non trovata.</p>
              return (
                <RoutineEditor key={id} mode="own" templates={list}
                  original={found ? toEdit(found) : { id: newId, title: '', folder: null, updatedAt: '', exercises: [] }}
                  folders={[...new Set(all.flatMap((r) => (r.folder ? [r.folder] : [])))]}
                  onSaved={() => navigate('/schede')} />
              )
            }}
          </Loaded>
        )}
      </Loaded>
    </>
  )
}
