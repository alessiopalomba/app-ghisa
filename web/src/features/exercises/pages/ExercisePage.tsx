import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { formatDate, formatKg, formatRest, formatShortDate, formatVolume } from '../../../shared/format/format'
import { muscleLabel } from '../../../shared/format/labels'
import { useApi } from '../../../shared/hooks/useApi'
import type { ExerciseDetail, ExercisePoint } from '../../../shared/types/types'
import { TrendLine } from '../../../shared/ui/charts'
import { GuideButton } from '../../../shared/ui/ExerciseGuide'
import { ExerciseName } from '../../../shared/ui/ExerciseName'
import { Chips, Kpi, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'

type Metric = 'maxWeightKg' | 'oneRepMaxKg' | 'volumeKg' | 'sets'

const METRICS: { value: Metric; label: string; unit: string }[] = [
  { value: 'oneRepMaxKg', label: '1RM stimato', unit: 'kg' },
  { value: 'maxWeightKg', label: 'Carico massimo', unit: 'kg' },
  { value: 'volumeKg', label: 'Volume', unit: 'kg' },
  { value: 'sets', label: 'Serie', unit: 'serie' },
]

export function ExercisePage() {
  const { templateId } = useParams()
  const detail = useApi<ExerciseDetail>(`/api/exercises/${templateId}`)
  const [metric, setMetric] = useState<Metric>('oneRepMaxKg')
  const current = METRICS.find((m) => m.value === metric)!
  return (
    <Loaded
      state={detail}
      page={{ title: 'Esercizio non caricato', notFound: 'Esercizio non trovato' }}
      back={{ to: '/esercizi', label: 'Torna agli esercizi' }}
    >
      {({ summary, history, plannedRestSeconds }) => (
        <>
          <PageTitle
            title={<ExerciseName title={summary.title} />}
            subtitle={[muscleLabel(summary.primaryMuscleGroup), ...summary.secondaryMuscleGroups.map(muscleLabel)].join(
              ' · ',
            )}
          />
          <GuideButton id={summary.templateId} title={summary.title} />
          <div className="kpis">
            <Kpi label="Sedute" value={String(summary.sessions)} hint={`ultima: ${formatDate(summary.lastDone)}`} />
            <Kpi label="Carico massimo" value={formatKg(summary.maxWeightKg)} />
            <Kpi label="1RM stimato" value={formatKg(summary.bestOneRepMaxKg)} hint="formula di Epley" />
            {plannedRestSeconds != null && (
              <Kpi
                label="Recupero pianificato"
                value={formatRest(plannedRestSeconds)}
                hint="dalla scheda, non misurato"
              />
            )}
          </div>
          <Panel
            title="Progressi seduta per seduta"
            actions={<Chips label="Metrica" options={METRICS} value={metric} onChange={setMetric} />}
          >
            <TrendLine
              unit={current.unit}
              data={history.map((p: ExercisePoint) => ({ label: formatShortDate(p.date), value: p[metric] }))}
            />
          </Panel>
          <Panel className="exercise-history" title="Storico">
            <div className="scroll">
              <table className="table table-stats">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th className="num">Max</th>
                    <th className="num">1RM</th>
                    <th className="num">Serie</th>
                    <th className="num">Volume</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {[...history].reverse().map((p) => (
                    <tr key={p.workoutId}>
                      <td>{formatDate(p.date)}</td>
                      <td className="num">{formatKg(p.maxWeightKg)}</td>
                      <td className="num">{p.oneRepMaxKg == null ? '–' : formatKg(p.oneRepMaxKg)}</td>
                      <td className="num">{p.sets}</td>
                      <td className="num">{formatVolume(p.volumeKg)}</td>
                      <td>
                        <Link className="link" to={`/allenamenti/${p.workoutId}`}>
                          Apri
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </Loaded>
  )
}
