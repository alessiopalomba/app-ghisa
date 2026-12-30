import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ExerciseName } from '../components/ExerciseName'
import { Chips, Empty, Loaded, PageTitle } from '../components/ui'
import { searchText } from '../lib/exerciseNames'
import { formatDate, formatKg, formatVolume } from '../lib/format'
import { muscleLabel } from '../lib/labels'
import type { ExerciseSummary } from '../lib/types'
import { useApi } from '../lib/useApi'

const ALL = 'all'
const NONE = 'none'

/** Filter the list by title text and by primary muscle; exported for the tests. */
export function filterExercises(list: ExerciseSummary[], text: string, muscle: string): ExerciseSummary[] {
  const needle = text.trim().toLowerCase()
  return list.filter(
    (e) =>
      (muscle === ALL || (e.primaryMuscleGroup ?? NONE) === muscle) &&
      (needle === '' || searchText(e.title).includes(needle)),
  )
}

export function ExercisesPage() {
  const exercises = useApi<ExerciseSummary[]>('/api/exercises')
  const [text, setText] = useState('')
  const [muscle, setMuscle] = useState(ALL)
  return (
    <>
      <PageTitle title="Esercizi" subtitle="Carichi, 1RM stimato e volume di ogni esercizio che hai fatto" />
      <Loaded state={exercises}>
        {(list) => {
          if (list.length === 0) return <Empty>Nessun esercizio ancora.</Empty>
          const muscles = [...new Set(list.map((e) => e.primaryMuscleGroup ?? NONE))].sort()
          const shown = filterExercises(list, text, muscle)
          return (
            <>
              <input
                className="search"
                type="search"
                placeholder="Cerca un esercizio"
                aria-label="Cerca un esercizio"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              <Chips
                label="Filtra per muscolo"
                value={muscle}
                onChange={setMuscle}
                options={[
                  { value: ALL, label: 'Tutti' },
                  ...muscles.map((m) => ({ value: m, label: muscleLabel(m === NONE ? null : m) })),
                ]}
              />
              <table className="table table-stats">
                <thead>
                  <tr>
                    <th>Esercizio</th>
                    <th>Muscolo</th>
                    <th>Sedute</th>
                    <th className="num">Max</th>
                    <th className="num">1RM stimato</th>
                    <th className="num">Volume</th>
                    <th>Ultima volta</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((e) => (
                    <tr key={e.templateId}>
                      <td>
                        <Link className="link" to={`/esercizi/${e.templateId}`}>
                          <ExerciseName title={e.title} />
                        </Link>
                      </td>
                      <td>{muscleLabel(e.primaryMuscleGroup)}</td>
                      <td>{e.sessions}</td>
                      <td className="num">{e.maxWeightKg > 0 ? formatKg(e.maxWeightKg) : '–'}</td>
                      <td className="num">{e.bestOneRepMaxKg > 0 ? formatKg(e.bestOneRepMaxKg) : '–'}</td>
                      <td className="num">{e.totalVolumeKg > 0 ? formatVolume(e.totalVolumeKg) : '–'}</td>
                      <td>{formatDate(e.lastDone)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {shown.length === 0 && <Empty>Nessun esercizio corrisponde ai filtri.</Empty>}
            </>
          )
        }}
      </Loaded>
    </>
  )
}
