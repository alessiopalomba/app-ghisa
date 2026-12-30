import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ProgressSwitch } from '../components/ProgressSwitch'
import { Chips, Empty, Loaded, PageTitle } from '../components/ui'
import { formatDate, formatDuration, formatVolume } from '../lib/format'
import type { WorkoutSummary } from '../lib/types'
import { useApi } from '../lib/useApi'

const ALL = 'all'

export function WorkoutsPage() {
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const [title, setTitle] = useState(ALL)

  return (
    <>
      <PageTitle title="Allenamenti" subtitle="Tutte le sedute, dalla più recente" />
      <ProgressSwitch />
      <Loaded state={workouts}>{(list) => <WorkoutList list={list} title={title} onTitle={setTitle} />}</Loaded>
    </>
  )
}

function WorkoutList({
  list,
  title,
  onTitle,
}: {
  list: WorkoutSummary[]
  title: string
  onTitle: (value: string) => void
}) {
  const titles = useMemo(() => [...new Set(list.map((w) => w.title ?? 'Senza nome'))], [list])
  const shown = list.filter((w) => title === ALL || (w.title ?? 'Senza nome') === title)
  if (list.length === 0)
    return <Empty action={{ to: '/schede', label: 'Apri le schede' }}>Nessun allenamento ancora.</Empty>
  return (
    <>
      <Chips
        label="Filtra per scheda"
        value={title}
        onChange={onTitle}
        options={[{ value: ALL, label: 'Tutti' }, ...titles.map((t) => ({ value: t, label: t }))]}
      />
      <table className="table table-stats">
        <thead>
          <tr>
            <th>Data</th>
            <th>Scheda</th>
            <th>Durata</th>
            <th>Esercizi</th>
            <th>Serie</th>
            <th className="num">Volume</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((workout) => (
            <tr key={workout.id}>
              <td>{formatDate(workout.startTime)}</td>
              <td>
                <Link className="link" to={`/allenamenti/${workout.id}`}>
                  {workout.title ?? 'Senza nome'}
                </Link>
              </td>
              <td>{formatDuration(workout.durationMinutes)}</td>
              <td>{workout.exercises}</td>
              <td>{workout.sets}</td>
              <td className="num">{formatVolume(workout.volumeKg)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
