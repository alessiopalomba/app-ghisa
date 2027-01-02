import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { formatDate, formatDuration, formatInteger, formatNumber, formatVolume } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import type { Overview, WeekSummary, WorkoutSummary } from '../../../shared/types/types'
import { CoachPanel } from '../../../shared/ui/CoachPanel'
import { WeeklyBars, weekLabel } from '../../../shared/ui/charts'
import { AllSignals } from '../../../shared/ui/Signals'
import { Chips, Empty, Kpi, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'

type Metric = 'volumeKg' | 'sets' | 'workouts' | 'durationMinutes'

const METRICS: { value: Metric; label: string; unit: string }[] = [
  { value: 'volumeKg', label: 'Volume', unit: 'kg' },
  { value: 'sets', label: 'Serie', unit: 'serie' },
  { value: 'workouts', label: 'Allenamenti', unit: '' },
  { value: 'durationMinutes', label: 'Durata', unit: 'min' },
]

export function OverviewPage() {
  const overview = useApi<Overview>('/api/overview')
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const admin = useIsAdmin()
  const [metric, setMetric] = useState<Metric>('volumeKg')
  const current = METRICS.find((m) => m.value === metric)!

  return (
    <>
      <PageTitle title="Riepilogo" subtitle="A che punto sei e cosa guardare" />
      <AllSignals />
      {admin && <CoachPanel />}
      <Link className="panel food-link" to="/muscoli">
        <span>
          <strong>Muscoli</strong>
          <span className="mute">Quante serie hai fatto per ogni muscolo</span>
        </span>
        <ChevronRight aria-hidden="true" />
      </Link>
      {admin && (
        <Link className="panel food-link" to="/corpo">
          <span>
            <strong>Corpo</strong>
            <span className="mute">Peso e misure nel tempo</span>
          </span>
          <ChevronRight aria-hidden="true" />
        </Link>
      )}
      <Loaded state={overview}>
        {(data) =>
          data.workouts === 0 ? (
            <Empty action={{ to: '/schede', label: 'Apri le schede' }}>
              {admin
                ? 'Nessun allenamento ancora: compaiono qui quando ne registri uno.'
                : 'Nessun allenamento ancora: compaiono qui appena ne finisci uno.'}
            </Empty>
          ) : (
            <>
              <div className="kpis overview-kpis">
                <Kpi
                  label="Allenamenti"
                  value={formatInteger(data.workouts)}
                  hint={data.lastWorkout ? `ultimo: ${formatDate(data.lastWorkout)}` : undefined}
                />
                <Kpi label="Serie" value={formatInteger(data.sets)} />
                <Kpi
                  label="Volume totale"
                  value={formatVolume(data.totalVolumeKg)}
                  hint="Peso × ripetizioni, nelle serie di lavoro (quelle dopo il riscaldamento)."
                />
                <Kpi label="Media a settimana" value={formatNumber(data.averageWorkoutsPerWeek)} hint="allenamenti" />
              </div>
              <Panel
                title="Settimana per settimana"
                actions={<Chips label="Metrica" options={METRICS} value={metric} onChange={setMetric} />}
              >
                <WeeklyBars
                  unit={current.unit}
                  data={data.weeks.map((week: WeekSummary) => ({
                    label: weekLabel(week.weekStart),
                    value: week[metric],
                  }))}
                />
              </Panel>
              <Panel title="Ogni quanto fai le tue schede">
                <ul className="rows">
                  {data.routines.map((routine) => (
                    <li key={routine.routineId}>
                      <span>{routine.title ?? 'Senza nome'}</span>
                      <span className="mute">{routine.sessions} sedute</span>
                      <strong>
                        {routine.averageGapDays == null ? '–' : `ogni ${formatNumber(routine.averageGapDays)} giorni`}
                      </strong>
                    </li>
                  ))}
                </ul>
              </Panel>
            </>
          )
        }
      </Loaded>
      {overview.status !== 'error' && (
        <Loaded state={workouts}>
          {(list) =>
            list.length > 0 && (
              <Panel
                title="Ultimi allenamenti"
                actions={
                  <Link className="link" to="/allenamenti">
                    Vedi tutti
                  </Link>
                }
              >
                <ul className="rows">
                  {list.slice(0, 5).map((workout) => (
                    <li key={workout.id}>
                      <Link className="link" to={`/allenamenti/${workout.id}`}>
                        {workout.title ?? 'Allenamento'}
                      </Link>
                      <span className="mute">{formatDate(workout.startTime)}</span>
                      <span className="mute">{formatDuration(workout.durationMinutes)}</span>
                      <strong>{formatVolume(workout.volumeKg)}</strong>
                    </li>
                  ))}
                </ul>
              </Panel>
            )
          }
        </Loaded>
      )}
    </>
  )
}
