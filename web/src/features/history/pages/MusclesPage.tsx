import { useState } from 'react'
import { formatInteger, formatVolume } from '../../../shared/format/format'
import { muscleLabel } from '../../../shared/format/labels'
import { useApi } from '../../../shared/hooks/useApi'
import type { MuscleVolume } from '../../../shared/types/types'
import { OTHER_KEY, SERIES_COLORS, StackedBars, weekLabel } from '../../../shared/ui/charts'
import { Chips, Empty, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'

type Metric = 'sets' | 'volumeKg'

const METRICS: { value: Metric; label: string; unit: string }[] = [
  { value: 'sets', label: 'Serie', unit: 'serie' },
  { value: 'volumeKg', label: 'Volume', unit: 'kg' },
]

/** One row per week, one column per muscle: the shape the stacked chart needs. Exported for the tests.
 *  Muscles are ranked by their total sets, whatever the metric shown, so a muscle keeps its colour when the metric changes;
 *  past the seventh they are folded into one "other" column. */
export function pivotByWeek(
  rows: MuscleVolume[],
  metric: Metric,
): { data: Record<string, number | string>[]; muscles: string[] } {
  const totalSets = new Map<string, number>()
  for (const r of rows) totalSets.set(r.muscleGroup, (totalSets.get(r.muscleGroup) ?? 0) + r.sets)
  const ranked = [...totalSets.keys()].sort((a, b) => totalSets.get(b)! - totalSets.get(a)! || a.localeCompare(b))
  const shown = ranked.slice(0, SERIES_COLORS.length)
  const folded = new Set(ranked.slice(SERIES_COLORS.length))
  const weeks = [...new Set(rows.map((r) => r.weekStart))].sort()
  const data = weeks.map((week) => {
    const row: Record<string, number | string> = { label: weekLabel(week) }
    for (const r of rows) {
      if (r.weekStart !== week) continue
      const key = folded.has(r.muscleGroup) ? OTHER_KEY : r.muscleGroup
      row[key] = ((row[key] as number | undefined) ?? 0) + r[metric]
    }
    return row
  })
  return { data, muscles: folded.size > 0 ? [...shown, OTHER_KEY] : shown }
}

export function MusclesPage() {
  const muscles = useApi<MuscleVolume[]>('/api/muscles')
  const [metric, setMetric] = useState<Metric>('sets')
  const current = METRICS.find((m) => m.value === metric)!
  return (
    <>
      <PageTitle
        title="Muscoli"
        subtitle="Quanto alleni ogni gruppo muscolare, settimana per settimana (solo il muscolo primario)"
      />
      <Loaded state={muscles}>
        {(rows) => {
          if (rows.length === 0)
            return (
              <Empty action={{ to: '/schede', label: 'Apri le schede' }}>
                Nessun dato ancora: finisci un allenamento e qui vedi quali muscoli alleni.
              </Empty>
            )
          const { data, muscles: keys } = pivotByWeek(rows, metric)
          const totals = [...new Set(rows.map((r) => r.muscleGroup))]
            .map((m) => ({
              muscle: m,
              sets: rows.filter((r) => r.muscleGroup === m).reduce((sum, r) => sum + r.sets, 0),
              volumeKg: rows.filter((r) => r.muscleGroup === m).reduce((sum, r) => sum + r.volumeKg, 0),
            }))
            .sort((a, b) => b.sets - a.sets)
          return (
            <>
              <Panel
                title="Settimana per settimana"
                actions={<Chips label="Metrica" options={METRICS} value={metric} onChange={setMetric} />}
              >
                <StackedBars
                  data={data}
                  keys={keys}
                  labelOf={(key) => (key === OTHER_KEY ? 'Altri' : muscleLabel(key))}
                  unit={current.unit}
                />
              </Panel>
              <Panel className="muscle-summary" title="Totale per muscolo">
                <table className="table table-stats muscle-totals">
                  <thead>
                    <tr>
                      <th>Muscolo</th>
                      <th className="num">Serie</th>
                      <th className="num">Volume</th>
                    </tr>
                  </thead>
                  <tbody>
                    {totals.map((t) => (
                      <tr key={t.muscle}>
                        <td>{muscleLabel(t.muscle)}</td>
                        <td className="num">{formatInteger(t.sets)}</td>
                        <td className="num">{t.volumeKg > 0 ? formatVolume(t.volumeKg) : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            </>
          )
        }}
      </Loaded>
    </>
  )
}
