import { Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ConfirmAction } from '../components/ConfirmAction'
import { Kpi, Loaded, PageTitle, Panel } from '../components/ui'
import { formatDate, formatDuration, formatSet, formatVolume } from '../lib/format'
import { setTypeLabel } from '../lib/labels'
import type { SetItem, WorkoutDetail } from '../lib/types'
import { useApi } from '../lib/useApi'
import { ExerciseName } from '../components/ExerciseName'

/** The sets of a workout grouped by exercise, in the order they were done. */
export function groupByExercise(sets: SetItem[]): { index: number; title: string; templateId: string | null; sets: SetItem[] }[] {
  const groups = new Map<number, SetItem[]>()
  for (const set of sets) groups.set(set.exerciseIndex, [...(groups.get(set.exerciseIndex) ?? []), set])
  return [...groups.entries()].sort(([a], [b]) => a - b).map(([index, items]) => ({
    index,
    title: items[0].exerciseTitle ?? 'Esercizio',
    templateId: items[0].templateId,
    sets: [...items].sort((a, b) => a.setIndex - b.setIndex),
  }))
}

export function WorkoutPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const detail = useApi<WorkoutDetail>(`/api/workouts/${id}`)
  return (
    <Loaded state={detail}>
      {({ summary, sets }) => (
        <>
          <PageTitle title={summary.title ?? 'Allenamento'} subtitle={formatDate(summary.startTime)} />
          <div className="kpis">
            <Kpi label="Durata" value={formatDuration(summary.durationMinutes)} />
            <Kpi label="Esercizi" value={String(summary.exercises)} />
            <Kpi label="Serie" value={String(summary.sets)} />
            <Kpi label="Volume" value={formatVolume(summary.volumeKg)} hint="solo serie di lavoro" />
          </div>
          {groupByExercise(sets).map((group) => (
            <Panel key={group.index} title={<ExerciseName title={group.title} />}
              actions={group.templateId && <Link className="link" to={`/esercizi/${group.templateId}`}>Progressi</Link>}>
              <table className="table">
                <thead><tr><th>#</th><th>Tipo</th><th>Serie</th><th className="num">RPE</th></tr></thead>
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
            <ConfirmAction method="DELETE" path={`/api/workouts/${summary.id}`} icon={Trash2} label="Cancella" confirm="Sì, cancella"
              question="Cancello questo allenamento da Ghisa. Non si può recuperare." onDone={() => navigate('/allenamenti', { replace: true })} />
          )}
        </>
      )}
    </Loaded>
  )
}