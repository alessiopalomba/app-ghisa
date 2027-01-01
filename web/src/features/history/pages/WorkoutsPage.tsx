import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, formatDuration, formatVolume } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import type { WorkoutSummary } from '../../../shared/types/types'
import { Chips, Empty, Loaded, PageTitle } from '../../../shared/ui/ui'
import { MonthCalendar } from '../components/MonthCalendar'

const ALL = 'all'

export function WorkoutsPage() {
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const [title, setTitle] = useState(ALL)

  return (
    <>
      <PageTitle title="Storico" subtitle="Il mese e tutti gli allenamenti, dal più recente" />
      <MonthCalendar />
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
      <ul className="rows list-rows">
        {shown.map((workout) => (
          <li key={workout.id}>
            <Link className="link" to={`/allenamenti/${workout.id}`}>
              {workout.title ?? 'Senza nome'}
            </Link>
            <small className="mute">
              {[
                formatDate(workout.startTime),
                formatDuration(workout.durationMinutes),
                `${workout.exercises} esercizi`,
                `${workout.sets} serie`,
                formatVolume(workout.volumeKg),
              ].join(' · ')}
            </small>
          </li>
        ))}
      </ul>
    </>
  )
}
