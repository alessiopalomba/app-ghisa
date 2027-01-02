import { useEffect, useMemo, useRef, useState } from 'react'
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
  const [all, setAll] = useState(false)
  const newlyShown = useRef<HTMLAnchorElement>(null)
  const titles = useMemo(() => [...new Set(list.map((w) => w.title ?? 'Senza nome'))], [list])
  const shown = list.filter((w) => title === ALL || (w.title ?? 'Senza nome') === title)
  const visible = all ? shown : shown.slice(0, 6)
  useEffect(() => {
    if (all) newlyShown.current?.focus()
  }, [all])
  const months = useMemo(() => {
    const groups = new Map<string, WorkoutSummary[]>()
    for (const workout of visible) {
      const date = new Date(workout.startTime)
      const key = `${date.getFullYear()}-${date.getMonth()}`
      groups.set(key, [...(groups.get(key) ?? []), workout])
    }
    return [...groups.entries()]
  }, [visible])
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
      {months.map(([month, entries]) => {
        const [year, monthIndex] = month.split('-').map(Number)
        const label = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' }).format(
          new Date(year, monthIndex),
        )
        return (
          <section className="history-month" key={month}>
            <h2>{label}</h2>
            <ul className="rows list-rows">
              {entries.map((workout) => (
                <li key={workout.id}>
                  <Link
                    className="link"
                    to={`/allenamenti/${workout.id}`}
                    ref={all && shown.indexOf(workout) === 6 ? newlyShown : undefined}
                    tabIndex={all && shown.indexOf(workout) === 6 ? -1 : undefined}
                    data-focus-target={all && shown.indexOf(workout) === 6 ? 'new' : undefined}
                  >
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
          </section>
        )
      })}
      {!all && shown.length > 6 && (
        <button className="btn" type="button" onClick={() => setAll(true)}>
          Mostra tutte
        </button>
      )}
    </>
  )
}
