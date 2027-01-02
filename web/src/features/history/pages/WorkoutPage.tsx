import { Pencil, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { SaveStatus } from '../../../shared/feedback/Save'
import { formatDate, formatDuration, formatSet, formatVolume } from '../../../shared/format/format'
import { setTypeLabel } from '../../../shared/format/labels'
import { useApi } from '../../../shared/hooks/useApi'
import { dropDraft, hasDraft } from '../../../shared/model/nutrition'
import { clearFinished } from '../../../shared/offline/workoutStore'
import type { WorkoutDetail } from '../../../shared/types/types'
import { ExerciseName } from '../../../shared/ui/ExerciseName'
import { Kpi, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'
import { NOT_SENT, useUnsent, WorkoutDebrief } from '../components/WorkoutDebrief'
import { loadForEdit, WorkoutEditor } from '../components/WorkoutEditor'
import { groupByExercise } from '../model/workoutEdit'

export function WorkoutPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const detail = useApi<WorkoutDetail>(`/api/workouts/${id}`)
  const admin = useIsAdmin()
  const unsent = useUnsent(id!)
  const [editing, setEditing] = useState<Awaited<ReturnType<typeof loadForEdit>> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const [done, setDone] = useState(false)
  const edit = () => {
    setOpening(true)
    setDone(false)
    setError(null)
    loadForEdit(id!)
      .then(setEditing)
      .catch((e: Error) => setError(e.message))
      .finally(() => setOpening(false))
  }
  // A correction left half written opens again.
  useEffect(() => {
    if (hasDraft(`workout.${id}`)) edit()
  }, [id])
  if (editing) {
    const close = (saved?: boolean) => {
      setDone(!!saved)
      setEditing(null)
    }
    return <WorkoutEditor {...editing} onClose={close} />
  }
  if (unsent && detail.status === 'error')
    return (
      <>
        <PageTitle title="Allenamento" />
        <p className="state" role="status">
          {NOT_SENT}
        </p>
        <Link className="btn" to="/allenamenti">
          Torna agli allenamenti
        </Link>
      </>
    )
  return (
    <Loaded
      state={detail}
      page={{ title: 'Allenamento non caricato', notFound: 'Allenamento non trovato' }}
      back={{ to: '/allenamenti', label: 'Torna agli allenamenti' }}
    >
      {({ summary, sets }) => (
        <>
          <PageTitle title={summary.title ?? 'Allenamento'} subtitle={formatDate(summary.startTime)} />
          <SaveStatus saved={done && 'Allenamento salvato.'} />
          <div className="kpis">
            <Kpi label="Durata" value={formatDuration(summary.durationMinutes)} />
            <Kpi label="Esercizi" value={String(summary.exercises)} />
            <Kpi label="Serie" value={String(summary.sets)} />
            <Kpi label="Volume" value={formatVolume(summary.volumeKg)} hint="solo serie di lavoro" />
          </div>
          {admin && <WorkoutDebrief key={summary.id} workoutId={summary.id} />}
          {groupByExercise(sets).map((group) => (
            <Panel
              key={group.index}
              className="workout-exercise"
              title={<ExerciseName title={group.title} />}
              actions={
                group.templateId && (
                  <Link className="link workout-progress" to={`/esercizi/${group.templateId}`}>
                    Progressi
                  </Link>
                )
              }
            >
              <table className="table workout-sets">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Tipo</th>
                    <th>Carico</th>
                    <th className="num">RPE</th>
                  </tr>
                </thead>
                <tbody>
                  {group.sets.map((set) => (
                    <tr key={set.setIndex} className={set.type === 'normal' ? undefined : 'dim'}>
                      <td>{set.setIndex + 1}</td>
                      <td>{setTypeLabel(set.type)}</td>
                      <td>{formatSet(set)}</td>
                      <td className="num">{set.rpe ?? '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          ))}
          {summary.source === 'GHISA' && (
            <div className="stack">
              <button className="btn" type="button" disabled={opening} onClick={edit}>
                <Pencil size={16} aria-hidden="true" />
                Modifica allenamento
              </button>
              {error && (
                <p className="state state-error" role="alert">
                  {error}
                </p>
              )}
            </div>
          )}
          {summary.source === 'GHISA' && (
            <ConfirmAction
              method="DELETE"
              path={`/api/workouts/${summary.id}`}
              icon={Trash2}
              label="Elimina allenamento"
              confirm="Sì, elimina"
              question="Elimino questo allenamento da Ghisa. Non si può recuperare."
              onDone={() => {
                dropDraft(`workout.${summary.id}`)
                clearFinished(summary.id)
                navigate('/allenamenti', { replace: true })
              }}
            />
          )}
        </>
      )}
    </Loaded>
  )
}
