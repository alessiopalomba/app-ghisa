import { useState } from 'react'
import { StackedBars, weekLabel } from '../components/charts'
import { Chips, Empty, Loaded, PageTitle, Panel } from '../components/ui'
import { formatInteger, formatVolume } from '../lib/format'
import { muscleLabel } from '../lib/labels'
import type { MuscleVolume } from '../lib/types'
import { useApi } from '../lib/useApi'

type Metric = 'sets' | 'volumeKg'

const METRICS: { value: Metric; label: string; unit: string }[] = [
  { value: 'sets', label: 'Serie', unit: 'serie' },
  { value: 'volumeKg', label: 'Volume', unit: 'kg' },
]

/** One row per week, one column per muscle: the shape the stacked chart needs. Exported for the tests. */
export function pivotByWeek(rows: MuscleVolume[], metric: Metric): { data: Record<string, number | string>[]; muscles: string[] } {
  const muscles = [...new Set(rows.map((r) => r.muscleGroup))].sort()
  const weeks = [...new Set(rows.map((r) => r.weekStart))].sort()
  const data = weeks.map((week) => {
    const row: Record<string, number | string> = { label: weekLabel(week) }
    for (const r of rows) if (r.weekStart === week) row[r.muscleGroup] = r[metric]
    return row
  })
  return { data, muscles }
}

export function MusclesPage() {
  const muscles = useApi<MuscleVolume[]>('/api/muscles')
  const [metric, setMetric] = useState<Metric>('sets')
  const current = METRICS.find((m) => m.value === metric)!
  return (
    <>
      <PageTitle title="Muscoli" subtitle="Quanto alleni ogni gruppo muscolare, settimana per settimana (solo il muscolo primario)" />
      <Loaded state={muscles}>
        {(rows) => {
          if (rows.length === 0) return <Empty>Nessun dato: servono allenamenti con esercizi di cui Hevy conosce il muscolo.</Empty>
          const { data, muscles: keys } = pivotByWeek(rows, metric)
          const totals = keys.map((m) => ({
            muscle: m,
            sets: rows.filter((r) => r.muscleGroup === m).reduce((sum, r) => sum + r.sets, 0),
            volumeKg: rows.filter((r) => r.muscleGroup === m).reduce((sum, r) => sum + r.volumeKg, 0),
          })).sort((a, b) => b.sets - a.sets)
          return (
            <>
              <Panel title="Settimana per settimana"
                actions={<Chips label="Metrica" options={METRICS} value={metric} onChange={setMetric} />}>
                <StackedBars data={data} keys={keys} labelOf={muscleLabel} unit={current.unit} />
              </Panel>
              <Panel title="Totale per muscolo">
                <table className="table">
                  <thead><tr><th>Muscolo</th><th className="num">Serie</th><th className="num">Volume</th></tr></thead>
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