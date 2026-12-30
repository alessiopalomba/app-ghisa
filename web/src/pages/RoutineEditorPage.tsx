import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Loaded, PageTitle } from '../components/ui'
import type { ExerciseTemplate, RoutineEdit } from '../lib/types'
import { useApi } from '../lib/useApi'
import { RoutineEditor } from './RoutineEditor'

export function RoutineEditorPage() {
  const { id } = useParams()
  const [reload, setReload] = useState(0)
  const [saved, setSaved] = useState(false)
  const routine = useApi<RoutineEdit>(`/api/routines/${id}`, reload)
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  return (
    <>
      <PageTitle title="Modifica scheda" subtitle="Le modifiche passano anche su Hevy, dopo la tua conferma" />
      {saved && (
        <p className="state state-ok" role="status">
          Salvata anche su Hevy.{' '}
          <Link className="link" to="/schede">
            Torna alle schede
          </Link>
        </p>
      )}
      <Loaded state={routine} back={{ to: '/schede', label: 'Torna alle schede' }}>
        {(current) => (
          <Loaded state={templates} back={{ to: '/schede', label: 'Torna alle schede' }}>
            {(list) => (
              <RoutineEditor
                key={current.updatedAt}
                original={current}
                templates={list}
                mode="update"
                onSaved={() => {
                  setSaved(true)
                  setReload((n) => n + 1)
                }}
                onReload={() => {
                  setSaved(false)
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
