import { type FormEvent, useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { SaveStatus } from '../../../shared/feedback/Save'
import { formatDate, formatNumber, formatShortDate, todayIso } from '../../../shared/format/format'
import { measurementLabel } from '../../../shared/format/labels'
import { useApi } from '../../../shared/hooks/useApi'
import { zoned } from '../../../shared/model/week'
import type { BodyMeasurement } from '../../../shared/types/types'
import { TrendLine } from '../../../shared/ui/charts'
import { Chips, Empty, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'

/** Measurement names that have at least one value, in the order of first appearance (weight first when present). */
export function availableKeys(list: BodyMeasurement[]): string[] {
  const keys = [...new Set(list.flatMap((m) => Object.keys(m.values)))]
  return keys.sort((a, b) => (a === 'weight_kg' ? -1 : b === 'weight_kg' ? 1 : 0))
}

export function MeasurementsPage() {
  const measurements = useApi<BodyMeasurement[]>('/api/measurements')
  return (
    <>
      <PageTitle title="Corpo" subtitle="Peso e misure nel tempo" />
      <WeightForm />
      <Loaded state={measurements}>
        {(list) => (list.length === 0 ? <Empty>Nessuna misura registrata.</Empty> : <Body list={list} />)}
      </Loaded>
    </>
  )
}

/** Today's weight, typed by hand. */
function WeightForm() {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [asked, setAsked] = useState<number | null>(null)
  // The weight read from Hevy wins on its day: say it, instead of a silent «Salvato».
  const measurements = useApi<BodyMeasurement[]>('/api/measurements')
  const shown =
    measurements.status === 'ok' ? measurements.data.find((m) => m.date === todayIso())?.values.weight_kg : undefined
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    // The button stays enabled while saving, or the focus would be lost.
    if (busy) return
    setSaved(false)
    const typed = value.trim().replace(',', '.')
    const weightKg = Math.round(Number(typed) * 10) / 10
    if (!/^\d+(\.\d*)?$/.test(typed) || !(weightKg >= 30 && weightKg <= 300)) {
      setError('Scrivi un peso da 30 a 300 kg.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await sendJson('POST', zoned('/api/body-weight'), { weightKg })
      // Not what was typed in the meantime.
      setValue((now) => (now === value ? '' : now))
      setSaved(true)
      setAsked(weightKg)
    } catch (e) {
      setError(e instanceof Error ? `Non salvato. ${e.message}` : 'Non salvato.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title="Aggiungi il peso">
      <form className="stack" onSubmit={submit} noValidate>
        <label className="field">
          Peso di oggi (kg)
          <input
            className="input"
            inputMode="decimal"
            placeholder="es. 72,5"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError(null)
            }}
          />
        </label>
        <SaveStatus saving={busy} saved={saved} error={error} />
        {saved && shown != null && shown !== asked && (
          <p className="state" role="status">
            Per oggi vale il peso letto da Hevy: {formatNumber(shown)} kg.
          </p>
        )}
        <div className="form-actions">
          <button className="btn" type="submit" aria-disabled={busy}>
            Salva il peso
          </button>
        </div>
      </form>
    </Panel>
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
            options={keys.map((k) => ({
              value: k,
              label: measurementLabel(k),
            }))}
          />
        }
      >
        <TrendLine data={points} unit="" />
      </Panel>
      <Panel className="compact-rows" title="Tutte le misure">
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
