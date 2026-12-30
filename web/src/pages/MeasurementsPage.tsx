import { useState } from 'react'
import { useIsAdmin } from '../components/AuthGate'
import { TrendLine } from '../components/charts'
import { Chips, Empty, Loaded, PageTitle, Panel } from '../components/ui'
import { formatDate, formatNumber, formatShortDate } from '../lib/format'
import { measurementLabel } from '../lib/labels'
import type { BodyMeasurement } from '../lib/types'
import { useApi } from '../lib/useApi'

/** Measurement names that have at least one value, in the order of first appearance (weight first when present). */
export function availableKeys(list: BodyMeasurement[]): string[] {
  const keys = [...new Set(list.flatMap((m) => Object.keys(m.values)))]
  return keys.sort((a, b) => (a === 'weight_kg' ? -1 : b === 'weight_kg' ? 1 : 0))
}

export function MeasurementsPage() {
  const measurements = useApi<BodyMeasurement[]>('/api/measurements')
  const admin = useIsAdmin()
  return (
    <>
      <PageTitle
        title="Corpo"
        subtitle={
          admin
            ? 'Peso e misure nel tempo, come le hai registrate su Hevy'
            : 'Peso e misure arrivano da Hevy, collegato solo all’amministratore'
        }
      />
      <Loaded state={measurements}>
        {(list) => (list.length === 0 ? <Empty>Nessuna misura registrata.</Empty> : <Body list={list} />)}
      </Loaded>
    </>
  )
}

function Body({ list }: { list: BodyMeasurement[] }) {
  const keys = availableKeys(list)
  const [key, setKey] = useState(keys[0])
  const points = list
    .filter((m) => m.values[key] != null)
    .map((m) => ({ label: formatShortDate(m.date), value: m.values[key] }))
  return (
    <>
      <Panel
        title={measurementLabel(key)}
        actions={
          <Chips
            label="Misura"
            value={key}
            onChange={setKey}
            options={keys.map((k) => ({ value: k, label: measurementLabel(k) }))}
          />
        }
      >
        <TrendLine data={points} unit="" />
      </Panel>
      <Panel title="Tutte le misure">
        <div className="scroll">
          <table className="table table-stats">
            <thead>
              <tr>
                <th>Data</th>
                {keys.map((k) => (
                  <th key={k} className="num">
                    {measurementLabel(k)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...list].reverse().map((m) => (
                <tr key={m.date}>
                  <td>{formatDate(m.date)}</td>
                  {keys.map((k) => (
                    <td key={k} className="num">
                      {m.values[k] == null ? '–' : formatNumber(m.values[k])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  )
}
