import { Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMe } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { SaveStatus } from '../../../shared/feedback/Save'
import { formatDate } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import { dayKey } from '../../../shared/model/calendar'
import { parseNumber, useDraft } from '../../../shared/model/nutrition'
import { pace, RUN_KINDS, runText, zoned } from '../../../shared/model/week'
import { queuePut, useOutbox } from '../../../shared/offline/workoutStore'
import type { Run, RunAdvice, RunKind } from '../../../shared/types/types'
import { NOT_KEPT, useAgenda } from '../../../shared/ui/TodayPlan'
import { Loaded, PageTitle, Panel } from '../../../shared/ui/ui'
import { CoachDraft } from '../components/CoachDraft'

const SHOWN = 20

function RunList({ runs }: { runs: (Run & { waiting?: boolean })[] }) {
  return (
    <ul className="stack morning-list">
      {runs.map((r) => (
        <li key={r.id}>
          <strong>{formatDate(r.date)}</strong>
          <p className="mute">
            {[runText(r), r.effort && `sforzo ${r.effort}`, r.notes, r.waiting && 'da inviare']
              .filter(Boolean)
              .join(' · ')}
          </p>
          {!r.waiting && (
            <ConfirmAction
              method="DELETE"
              path={`/api/week/runs/${r.id}`}
              icon={Trash2}
              label="Elimina"
              question={`Elimino la corsa del ${formatDate(r.date)}. Non si può recuperare.`}
              confirm="Sì, eliminala"
            />
          )}
        </li>
      ))}
    </ul>
  )
}

/** «Oggi riposa»: one tap skips what the program has for today. */
function SkipToday() {
  const today = dayKey(new Date())
  const planned = (useAgenda() ?? []).filter(
    (i) => i.date === today && i.session.kind === 'RUN' && i.status === 'PENDING',
  )
  const [state, setState] = useState<{
    busy?: boolean
    done?: boolean
    error?: string
  }>({})
  if (state.done)
    return (
      <p className="state state-ok" role="status">
        Corsa di oggi saltata. Puoi annullare da Oggi.
      </p>
    )
  if (planned.length === 0) return null
  const skip = () => {
    setState({ busy: true })
    Promise.all(planned.map((i) => sendJson('PUT', zoned(`/api/week/days/${i.date}/${i.session.id}/skip`), {})))
      .then(() => setState({ done: true }))
      .catch((e: unknown) =>
        setState({
          error: e instanceof Error ? `Non salvato. ${e.message}` : 'Non salvato.',
        }),
      )
  }
  return (
    <div className="skip-today">
      <button className="btn" type="button" disabled={state.busy} onClick={skip}>
        Salta la corsa di oggi
      </button>
      <SaveStatus saving={state.busy} error={state.error} />
    </div>
  )
}

/** A run typed in by hand: kept on the phone first, then sent, so it holds without network. */
export function RunPage() {
  const runs = useApi<Run[]>('/api/week/runs')
  const owner = useMe()?.email ?? null
  const [params] = useSearchParams()
  // Still on the phone: shown with the others, or it would look lost.
  const waiting = useOutbox().flatMap((p) => {
    const id = p.owner === owner ? p.path?.match(/^\/api\/week\/runs\/([^?]+)/)?.[1] : undefined
    return id ? [{ ...(p.body as unknown as Omit<Run, 'id'>), id, waiting: true }] : []
  })
  const today = dayKey(new Date())
  // A start from the program wins over what was typed before for something else.
  const from = params.size > 0 ? `${params}|${today}` : ''
  const initial = {
    from,
    date: today,
    kind: (params.get('tipo') ?? 'EASY') as RunKind,
    minutes: params.get('minuti') ?? '',
    km: params.get('km')?.replace('.', ',') ?? '',
    effort: '',
    notes: '',
  }
  const [kept, keep, clear] = useDraft<typeof initial | null>('run', null)
  const run = kept && (!from || kept.from === from) ? kept : initial
  // A second tap on «Salva la corsa» right after the first says and saves nothing.
  const justSaved = useRef(false)
  const [message, setMessage] = useState<{ saved?: boolean; error?: string }>({})
  const set = (over: Partial<typeof initial>) => {
    justSaved.current = false
    setMessage({})
    keep({ ...run, ...over, from })
  }
  // Anything changed from what the page opened with: the coach's proposal does not overwrite it by itself.
  // A draft kept from another start is not on screen, but filling the form would replace it.
  const typed =
    (kept != null && kept !== run) ||
    (['date', 'kind', 'minutes', 'km', 'effort', 'notes'] as const).some((k) => run[k] !== initial[k])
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
    if (justSaved.current) return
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
    if (!queued) return setMessage({ error: NOT_KEPT })
    justSaved.current = true
    clear()
    setMessage({ saved: true })
  }
  const speed = pace(seconds, meters)
  return (
    <>
      <PageTitle title="Corsa" subtitle="Scrivi com'è andata" />
      <CoachDraft<RunAdvice>
        path={zoned('/api/coach/run')}
        label="Proponi una corsa"
        replaces="sostituisce giorno, tipo, minuti e chilometri; sforzo e note restano"
        doing="Il coach guarda le tue corse…"
        example="es. ho solo 30 minuti"
        proposes={(a) => !a.rest && (a.kind != null || a.durationSeconds != null || a.distanceMeters != null)}
        typed={typed}
        fill={(a) => {
          const noAmounts = a.durationSeconds == null && a.distanceMeters == null
          set({
            date: dayKey(new Date()),
            kind: a.kind ?? run.kind,
            minutes: noAmounts ? run.minutes : a.durationSeconds ? String(Math.round(a.durationSeconds / 60)) : '',
            km: noAmounts
              ? run.km
              : a.distanceMeters
                ? String(Math.round(a.distanceMeters / 10) / 100).replace('.', ',')
                : '',
          })
        }}
        filled="Proposta inserita nel modulo qui sotto: salvala dopo aver corso."
      >
        {(a) =>
          a.rest && (
            <>
              <p>
                <strong>Oggi riposa.</strong>
              </p>
              <SkipToday />
            </>
          )
        }
      </CoachDraft>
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
        {waiting.length > 0 && <RunList runs={waiting} />}
        <Loaded state={runs}>
          {(list) => {
            const sent = list.filter((r) => !waiting.some((w) => w.id === r.id))
            if (sent.length === 0 && waiting.length === 0) return <p className="mute">Nessuna corsa registrata.</p>
            return <RunList runs={[...sent].sort((a, b) => b.date.localeCompare(a.date)).slice(0, SHOWN)} />
          }}
        </Loaded>
      </Panel>
    </>
  )
}
