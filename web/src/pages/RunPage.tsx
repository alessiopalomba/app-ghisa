import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMe } from '../components/AuthGate'
import { ConfirmAction } from '../components/ConfirmAction'
import { SaveStatus } from '../components/Save'
import { Loaded, PageTitle, Panel } from '../components/ui'
import { dayKey } from '../lib/calendar'
import { formatDate } from '../lib/format'
import { parseNumber, useDraft } from '../lib/nutrition'
import type { Run, RunKind } from '../lib/types'
import { useApi } from '../lib/useApi'
import { pace, RUN_KINDS, runText, zoned } from '../lib/week'
import { queuePut } from '../lib/workoutStore'

const SHOWN = 20

/** A run typed in by hand: kept on the phone first, then sent, so it holds without network. */
export function RunPage() {
  const runs = useApi<Run[]>('/api/week/runs')
  const owner = useMe()?.email ?? null
  const [params] = useSearchParams()
  const initial = {
    id: '',
    date: dayKey(new Date()),
    kind: (params.get('tipo') ?? 'EASY') as RunKind,
    minutes: params.get('minuti') ?? '',
    km: params.get('km')?.replace('.', ',') ?? '',
    effort: '',
    notes: '',
  }
  const [run, keep, clear] = useDraft('run', initial)
  const [message, setMessage] = useState<{ saved?: boolean; error?: string }>({})
  const set = (over: Partial<typeof initial>) => {
    setMessage({})
    keep({ ...run, ...over })
  }
  const minutes = parseNumber(run.minutes)
  const km = parseNumber(run.km)
  const effort = parseNumber(run.effort)
  const seconds = minutes == null ? null : Math.round(minutes * 60)
  const meters = km == null ? null : Math.round(km * 1000)
  const problem = () => {
    if (!run.date || run.date > dayKey(new Date())) return 'Scegli il giorno: oggi o prima.'
    if (seconds == null && meters == null) return 'Scrivi quanti minuti o quanti chilometri.'
    if (seconds != null && !(seconds >= 1 && seconds <= 86400)) return 'Minuti: fino a 1440.'
    if (meters != null && !(meters >= 1 && meters <= 1_000_000)) return 'Chilometri: fino a 1000.'
    if (effort != null && !(Number.isInteger(effort) && effort >= 1 && effort <= 10)) return 'Sforzo: da 1 a 10.'
    return null
  }
  const save = () => {
    const error = problem()
    if (error) return setMessage({ error })
    const id = crypto.randomUUID()
    const queued = queuePut(id, owner, zoned(`/api/week/runs/${id}`), {
      title: `Corsa del ${run.date}`,
      date: run.date,
      kind: run.kind,
      durationSeconds: seconds,
      distanceMeters: meters,
      effort,
      notes: run.notes.trim() || null,
    })
    if (!queued) return setMessage({ error: 'Il telefono non riesce a salvare: libera spazio e riprova.' })
    clear()
    setMessage({ saved: true })
  }
  const speed = pace(seconds, meters)
  return (
    <>
      <PageTitle title="Corsa" subtitle="Scrivi com'è andata" />
      <Panel title="Registra una corsa">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="form-row">
            <label className="field">
              Giorno
              <input
                className="input"
                type="date"
                value={run.date}
                max={dayKey(new Date())}
                onChange={(e) => set({ date: e.target.value })}
              />
            </label>
            <label className="field">
              Tipo
              <select className="input" value={run.kind} onChange={(e) => set({ kind: e.target.value as RunKind })}>
                {Object.entries(RUN_KINDS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Minuti
              <input
                className="input"
                inputMode="decimal"
                value={run.minutes}
                onChange={(e) => set({ minutes: e.target.value })}
              />
            </label>
            <label className="field">
              Chilometri
              <input
                className="input"
                inputMode="decimal"
                value={run.km}
                onChange={(e) => set({ km: e.target.value })}
              />
            </label>
            <label className="field">
              Sforzo da 1 a 10
              <input
                className="input"
                inputMode="numeric"
                value={run.effort}
                onChange={(e) => set({ effort: e.target.value })}
              />
            </label>
            <label className="field">
              Note
              <input
                className="input"
                maxLength={1000}
                value={run.notes}
                onChange={(e) => set({ notes: e.target.value })}
              />
            </label>
          </div>
          {speed && <p>Passo: {speed}</p>}
          <button className="btn" type="submit">
            Salva la corsa
          </button>
          <SaveStatus saved={message.saved && 'Corsa salvata.'} error={message.error} />
        </form>
      </Panel>
      <Panel title="Le ultime corse">
        <Loaded state={runs}>
          {(list) =>
            list.length === 0 ? (
              <p className="mute">Nessuna corsa registrata.</p>
            ) : (
              <ul className="stack morning-list">
                {[...list]
                  .reverse()
                  .slice(0, SHOWN)
                  .map((r) => (
                    <li key={r.id}>
                      <strong>{formatDate(r.date)}</strong>
                      <p className="mute">
                        {[runText(r), r.effort && `sforzo ${r.effort}`, r.notes].filter(Boolean).join(' · ')}
                      </p>
                      <ConfirmAction
                        method="DELETE"
                        path={`/api/week/runs/${r.id}`}
                        icon={Trash2}
                        label="Elimina"
                        question={`Elimino la corsa del ${formatDate(r.date)}. Non si può recuperare.`}
                        confirm="Sì, eliminala"
                      />
                    </li>
                  ))}
              </ul>
            )
          }
        </Loaded>
      </Panel>
    </>
  )
}
