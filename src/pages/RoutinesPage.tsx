import { Link } from 'react-router-dom'
import { Empty, Loaded, PageTitle, Panel } from '../components/ui'
import { formatRest } from '../lib/format'
import type { RoutinePlan } from '../lib/types'
import { useApi } from '../lib/useApi'

export function RoutinesPage() {
  const routines = useApi<RoutinePlan[]>('/api/routines')
  return (
    <>
      <PageTitle title="Schede" subtitle="Le tue routine come sono ora su Hevy: serie previste e recupero pianificato" />
      <Loaded state={routines}>
        {(list) => list.length === 0 ? <Empty>Nessuna scheda salvata.</Empty> : (
          <>
            {list.map((routine) => (
              <Panel key={routine.id} title={routine.title ?? 'Senza nome'}>
                <table className="table">
                  <thead><tr><th>#</th><th>Esercizio</th><th className="num">Serie</th><th className="num">Recupero</th><th>Note</th></tr></thead>
                  <tbody>
                    {routine.exercises.map((exercise) => (
                      <tr key={exercise.index}>
                        <td>{exercise.index + 1}</td>
                        <td>{exercise.templateId
                          ? <Link className="link" to={`/esercizi/${exercise.templateId}`}>{exercise.title ?? exercise.templateId}</Link>
                          : exercise.title ?? '–'}</td>
                        <td className="num">{exercise.plannedSets}</td>
                        <td className="num">{exercise.restSeconds == null ? '–' : formatRest(exercise.restSeconds)}</td>
                        <td className="mute">{exercise.notes ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            ))}
          </>
        )}
      </Loaded>
    </>
  )
}