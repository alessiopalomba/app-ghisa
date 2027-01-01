import { useState } from 'react'
import { Link } from 'react-router-dom'
import { GuideButton } from '../components/ExerciseGuide'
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
          if (list.length === 0)
            return (
              <Empty action={{ to: '/schede', label: 'Apri le schede' }}>
                Nessun esercizio ancora: compaiono dopo il primo allenamento.
              </Empty>
            )
          const muscles = [...new Set(list.map((e) => e.primaryMuscleGroup ?? NONE))].sort()
          const shown = filterExercises(list, text, muscle)
          return (
            <>
              <label className="field">
                Cerca un esercizio
                <input
                  className="search"
                  type="search"
                  placeholder="Nome, es. squat"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </label>
              <Chips
                label="Filtra per muscolo"
                value={muscle}
                onChange={setMuscle}
                options={[
                  { value: ALL, label: 'Tutti' },
                  ...muscles.map((m) => ({ value: m, label: muscleLabel(m === NONE ? null : m) })),
                ]}
              />
              <ul className="rows list-rows">
                {shown.map((e) => (
                  <li key={e.templateId}>
                    <Link className="link" to={`/esercizi/${e.templateId}`}>
                      <ExerciseName id={e.templateId} title={e.title} />
                    </Link>
                    <small className="mute">
                      {[
                        muscleLabel(e.primaryMuscleGroup),
                        e.sessions === 1 ? '1 seduta' : `${e.sessions} sedute`,
                        e.maxWeightKg > 0 && `max ${formatKg(e.maxWeightKg)}`,
                        e.bestOneRepMaxKg > 0 && `1RM stimato ${formatKg(e.bestOneRepMaxKg)}`,
                        e.totalVolumeKg > 0 && `volume ${formatVolume(e.totalVolumeKg)}`,
                        `ultima ${formatDate(e.lastDone)}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                    <GuideButton id={e.templateId} title={e.title} />
                  </li>
                ))}
              </ul>
              {shown.length === 0 && <Empty>Nessun esercizio corrisponde ai filtri.</Empty>}
            </>
          )
        }}
      </Loaded>
    </>
  )
}
