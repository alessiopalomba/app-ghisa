import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Loaded, PageTitle } from '../components/ui'
import { dropDraft } from '../lib/nutrition'
import type { ExerciseTemplate, RoutineEdit } from '../lib/types'
import { useApi } from '../lib/useApi'
import { RoutineEditor } from './RoutineEditor'

export function RoutineEditorPage() {
  const { id } = useParams()
  const [reload, setReload] = useState(0)
  const navigate = useNavigate()
  const routine = useApi<RoutineEdit>(`/api/routines/${id}`, reload)
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  // A reload asked by the user: the draft goes only once the routine has been read again, before the editor is made anew.
  const discard = useRef(false)
  if (discard.current && routine.status === 'ok' && !routine.stale) {
    discard.current = false
    dropDraft(`routine.${id}`)
  }
  return (
    <>
      <PageTitle title="Modifica scheda" subtitle="Le modifiche passano anche su Hevy, dopo la tua conferma" />
      <Loaded state={routine} back={{ to: '/schede', label: 'Torna alle schede' }}>
        {(current) => (
          <Loaded state={templates} back={{ to: '/schede', label: 'Torna alle schede' }}>
            {(list) => (
              <RoutineEditor
                key={current.updatedAt}
                original={current}
                templates={list}
                mode="update"
                onSaved={() => navigate('/schede', { state: { saved: 'Salvata anche su Hevy.' } })}
                onReload={() => {
                  discard.current = true
                  setReload((n) => n + 1)
                }}
              />
            )}
          </Loaded>
        )}
      </Loaded>
    </>
  )
}
