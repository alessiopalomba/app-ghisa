import { Footprints, Pencil, Plus, Sunrise, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { reveal, SaveBar, SaveStatus } from '../components/Save'
import { Loaded, PageTitle, Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import { parseNumber, useDraft } from '../lib/nutrition'
import type { OwnRoutine, RoutinePlan, RunKind, Session, SessionKind } from '../lib/types'
import { useApi } from '../lib/useApi'
import { amounts, hhmm, KINDS, RUN_KINDS, sessionName, WEEKDAYS, zoned } from '../lib/week'

/** A session as it is typed: numbers stay text until saved. */
interface Draft {
  id: string
  /** '' = every day. */
  weekday: string
  time: string
  kind: SessionKind
  routineId: string
  runKind: RunKind
  minutes: string
  km: string
  notes: string
}

const newSession = (over: Partial<Draft> = {}): Draft => ({
  id: crypto.randomUUID(),
  weekday: '1',
  time: '18:00',
  kind: 'ROUTINE',
  routineId: '',
  runKind: 'EASY',
  minutes: '',
  km: '',
  notes: '',
  ...over,
})

const toDraft = (s: Session): Draft => ({
  id: s.id,
  weekday: s.weekday == null ? '' : String(s.weekday),
  time: hhmm(s.time),
  kind: s.kind,
  routineId: s.routineId ?? '',
  runKind: s.runKind ?? 'EASY',
  minutes: s.durationSeconds == null ? '' : String(Math.round(s.durationSeconds / 60)),
  km: s.distanceMeters == null ? '' : String(s.distanceMeters / 1000).replace('.', ','),
  notes: s.notes ?? '',
})

/** The session to send, or what is wrong with it. */
function toSession(d: Draft): Session | string {
  if (!d.time) return 'Manca un orario.'
  if (d.kind === 'ROUTINE' && !d.routineId) return 'Scegli la scheda di ogni sessione di forza.'
  const run = d.kind === 'RUN'
  const minutes = run ? parseNumber(d.minutes) : null
  const km = run ? parseNumber(d.km) : null
  if (minutes != null && !(minutes >= 1 && minutes <= 1440)) return 'Minuti: da 1 a 1440.'
  if (km != null && !(km >= 0.1 && km <= 1000)) return 'Chilometri: da 0,1 a 1000.'
  return {
    id: d.id,
    weekday: d.weekday === '' ? null : Number(d.weekday),
    time: d.time,
    kind: d.kind,
    routineId: d.kind === 'ROUTINE' ? d.routineId : null,
    runKind: run ? d.runKind : null,
    durationSeconds: minutes == null ? null : Math.round(minutes * 60),
    distanceMeters: km == null ? null : Math.round(km * 1000),
    notes: d.notes.trim() || null,
  }
}

interface Choice {
  id: string
  title: string
}

/** The routines that can be planned; a Hevy one already copied stands as its copy. */
function useRoutineChoices() {
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const hevy = useApi<RoutinePlan[]>('/api/routines')
  const mine = own.status === 'ok' && Array.isArray(own.data) ? own.data : []
  const theirs = hevy.status === 'ok' && Array.isArray(hevy.data) ? hevy.data : []
  const copies = new Map(mine.flatMap((r) => (r.sourceHevyId ? [[r.sourceHevyId, r.id]] : [])))
  const choices: Choice[] = [
    ...mine.map((r) => ({ id: r.id, title: r.title })),
    ...theirs.filter((r) => !copies.has(r.id)).map((r) => ({ id: r.id, title: r.title ?? 'Senza nome' })),
  ]
  return { choices, canonical: (id: string) => copies.get(id) ?? id }
}

function SessionFields({
  draft,
  choices,
  onChange,
  onRemove,
}: {
  draft: Draft
  choices: Choice[]
  onChange: (next: Draft) => void
  onRemove: () => void
}) {
  const set = (over: Partial<Draft>) => onChange({ ...draft, ...over })
  return (
    <fieldset className="panel week-edit">
      <legend className="sr-only">Sessione</legend>
      <div className="form-row">
        <label className="field">
          Giorno
          <select className="input" value={draft.weekday} onChange={(e) => set({ weekday: e.target.value })}>
            <option value="">Tutti i giorni</option>
            {WEEKDAYS.map((day, i) => (
              <option key={day} value={i + 1}>
                {day}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Orario
          <input className="input" type="time" value={draft.time} onChange={(e) => set({ time: e.target.value })} />
        </label>
        <label className="field">
          Cosa
          <select
            className="input"
            value={draft.kind}
            onChange={(e) => {
              const kind = e.target.value as SessionKind
              // On waking, every day: the usual way to use it.
              set(kind === 'MORNING' ? { kind, weekday: '', time: '07:00' } : { kind })
            }}
          >
            {Object.entries(KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {draft.kind === 'ROUTINE' && (
          <label className="field">
            Quale scheda
            <select className="input" value={draft.routineId} onChange={(e) => set({ routineId: e.target.value })}>
              <option value="">Scegli…</option>
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {draft.kind === 'RUN' && (
          <>
            <label className="field">
              Tipo di corsa
              <select
                className="input"
                value={draft.runKind}
                onChange={(e) => set({ runKind: e.target.value as RunKind })}
              >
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
                inputMode="numeric"
                value={draft.minutes}
                onChange={(e) => set({ minutes: e.target.value })}
              />
            </label>
            <label className="field">
              Chilometri
              <input
                className="input"
                inputMode="decimal"
                value={draft.km}
                onChange={(e) => set({ km: e.target.value })}
              />
            </label>
          </>
        )}
        <label className="field">
          Note
          <input
            className="input"
            maxLength={1000}
            value={draft.notes}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </label>
      </div>
      <button className="btn btn-ghost" type="button" onClick={onRemove}>
        <Trash2 size={16} aria-hidden="true" />
        Togli
      </button>
    </fieldset>
  )
}

function WeekRead({ sessions, choices }: { sessions: Session[]; choices: Choice[] }) {
  const title = (s: Session) => choices.find((c) => c.id === s.routineId)?.title
  const days: (number | null)[] = [null, 1, 2, 3, 4, 5, 6, 7]
  return (
    <dl className="read-view">
      {days.map((day) => {
        const planned = sessions.filter((s) => s.weekday === day).sort((a, b) => a.time.localeCompare(b.time))
        if (day == null && planned.length === 0) return null
        const name = day == null ? 'Tutti i giorni' : WEEKDAYS[day - 1]
        return (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              {planned.length === 0 ? (
                <span className="mute">Niente</span>
              ) : (
                <ul className="plain-list">
                  {planned.map((s) => (
                    <li key={s.id}>
                      {hhmm(s.time)} {sessionName(s, title(s))}
                      <span className="mute">
                        {' '}
                        {[amounts(s.durationSeconds, s.distanceMeters), s.notes].filter(Boolean).join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/** The weekly program: read, «Modifica», «Salva» or «Annulla». What is being typed stays on the phone. */
export function WeekPage() {
  const schedule = useApi<{ sessions: Session[] }>('/api/week/schedule')
  const { choices, canonical } = useRoutineChoices()
  const [params, setParams] = useSearchParams()
  const [kept, keep, clear] = useDraft<Draft[] | null>('week', null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Coming from a routine ("Metti nel programma"): the editor opens with it already added.
  const adding = params.get('routine')
  const stored = schedule.status === 'ok' && Array.isArray(schedule.data?.sessions) ? schedule.data.sessions : null
  const fromStored = () =>
    (stored ?? []).map((s) => ({ ...toDraft(s), routineId: s.routineId ? canonical(s.routineId) : '' }))
  const draft = kept ?? (adding && stored ? [...fromStored(), newSession({ id: 'added', routineId: adding })] : null)
  const change = (next: Draft[]) => {
    setSaved(false)
    if (adding) setParams({}, { replace: true })
    keep(next.map((d) => (d.id === 'added' ? { ...d, id: crypto.randomUUID() } : d)))
  }
  const cancel = () => {
    setError(null)
    setParams({}, { replace: true })
    clear()
  }
  const save = () => {
    const sessions = draft!.map((d) => toSession(d.id === 'added' ? { ...d, id: crypto.randomUUID() } : d))
    const wrong = sessions.find((s) => typeof s === 'string')
    if (wrong) return setError(wrong as string)
    setSaving(true)
    setError(null)
    sendJson('PUT', zoned('/api/week/schedule'), { sessions })
      .then(() => {
        cancel()
        setSaved(true)
      })
      .catch((e: unknown) => setError(e instanceof Error ? `Non salvato. ${e.message}` : 'Non salvato.'))
      .finally(() => setSaving(false))
  }
  return (
    <>
      <PageTitle title="Programma settimanale" subtitle="Cosa fai in ogni giorno e a che ora" />
      <SaveStatus saved={saved && 'Programma salvato.'} />
      <div className="panel-actions">
        <Link className="btn btn-ghost" to="/mattino">
          <Sunrise size={16} aria-hidden="true" />
          Routine del mattino
        </Link>
        <Link className="btn btn-ghost" to="/corsa">
          <Footprints size={16} aria-hidden="true" />
          Corse
        </Link>
      </div>
      <Loaded state={schedule}>
        {() =>
          draft ? (
            <form
              className="stack"
              ref={reveal}
              onSubmit={(e) => {
                e.preventDefault()
                save()
              }}
            >
              {draft.map((session, i) => (
                <SessionFields
                  key={session.id}
                  draft={session}
                  choices={choices}
                  onChange={(next) => change(draft.map((d, j) => (j === i ? next : d)))}
                  onRemove={() => change(draft.filter((_, j) => j !== i))}
                />
              ))}
              <button className="btn btn-ghost" type="button" onClick={() => change([...draft, newSession()])}>
                <Plus size={16} aria-hidden="true" />
                Aggiungi una sessione
              </button>
              <SaveBar dirty saving={saving} error={error}>
                <button className="btn btn-ghost" type="button" onClick={cancel}>
                  Annulla
                </button>
                <button className="btn" type="submit" disabled={saving}>
                  Salva
                </button>
              </SaveBar>
            </form>
          ) : (
            <Panel>
              <div className="stack">
                <WeekRead sessions={stored ?? []} choices={choices} />
                <p className="mute fineprint">
                  Se salta una scheda ti chiedo se la recuperi; altrimenti le schede scalano. Corsa e mattina saltate
                  restano segnate e non spostano niente.
                </p>
                <div className="form-actions">
                  <button className="btn btn-ghost" type="button" onClick={() => change(fromStored())}>
                    <Pencil size={16} aria-hidden="true" />
                    Modifica
                  </button>
                </div>
              </div>
            </Panel>
          )
        }
      </Loaded>
    </>
  )
}
