import { ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { sendJson } from '../../../shared/api/api'
import { SaveBar, SaveStatus } from '../../../shared/feedback/Save'
import { useUnsaved } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { weekDays } from '../../../shared/model/calendar'
import { followChange } from '../../../shared/model/linked'
import { parseNumber, useDraft } from '../../../shared/model/nutrition'
import { amounts, dayName, hhmm, KINDS, RUN_KINDS, sessionName, WEEKDAYS, zoned } from '../../../shared/model/week'
import { pendingRoutines } from '../../../shared/offline/pending'
import type { OwnRoutine, PendingImport, RunKind, Session, SessionKind } from '../../../shared/types/types'
import { ImportCard } from '../../../shared/ui/ImportCard'
import { MorningIcon, RunIcon } from '../../../shared/ui/icons'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { Loaded, PageTitle, Panel } from '../../../shared/ui/ui'
import { MoveSessions } from '../components/MoveSessions'
import { WeekReview } from '../components/WeekReview'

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

/** The routines that can be planned; a reference to the Hevy routine one was copied from means the copy. */
function useRoutineChoices() {
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const mine = own.status === 'ok' && Array.isArray(own.data) ? own.data : []
  const copies = new Map(mine.flatMap((r) => (r.sourceHevyId ? [[r.sourceHevyId, r.id]] : [])))
  const pending = useApi<PendingImport>('/api/own-routines/pending')
  // Those not imported yet can still be planned, and a draft left half done keeps naming them.
  const choices: Choice[] = [
    ...mine.map((r) => ({ id: r.id, title: r.title })),
    ...pendingRoutines(pending).all.map((r) => ({ id: r.id, title: r.title ?? 'Senza nome' })),
  ]
  return {
    choices,
    canonical: (id: string) => copies.get(id) ?? id,
    ready: own.status !== 'loading' && pending.status !== 'loading',
  }
}

function SessionFields({
  draft,
  choices,
  open,
  added,
  error,
  onToggle,
  onChange,
  onRemove,
}: {
  draft: Draft
  choices: Choice[]
  open: boolean
  /** Just added: says what to do next. */
  added: boolean
  /** What is wrong with this session, after «Salva». */
  error: string | null
  onToggle: () => void
  onChange: (next: Draft) => void
  onRemove: () => void
}) {
  const set = (over: Partial<Draft>) => onChange({ ...draft, ...over })
  const what =
    draft.kind === 'ROUTINE'
      ? (choices.find((c) => c.id === draft.routineId)?.title ?? 'Scheda da scegliere')
      : draft.kind === 'RUN'
        ? `Corsa · ${RUN_KINDS[draft.runKind].toLowerCase()}`
        : KINDS[draft.kind]
  const title = `${draft.weekday === '' ? 'Ogni giorno' : WEEKDAYS[Number(draft.weekday) - 1]} ${draft.time} · ${what}`
  const head = (
    <button type="button" className="week-fold" data-session={draft.id} aria-expanded={open} onClick={onToggle}>
      <span>{title}</span>
      <ChevronDown className="chevron" size={18} aria-hidden="true" />
    </button>
  )
  if (!open)
    return (
      <div className="week-session">
        {head}
        {error && (
          <p className="state state-error" role="alert">
            {error}
          </p>
        )}
      </div>
    )
  return (
    <fieldset className="week-session week-edit" aria-label={title}>
      {head}
      {added && (
        <p className="state state-ok" role="status">
          Aggiunta: controlla giorno e ora, poi Salva.
        </p>
      )}
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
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

/** The days of the week the program is grouped by; `null` = every day. */
const DAYS: (number | null)[] = [null, 1, 2, 3, 4, 5, 6, 7]
const dayTitle = (day: number | null) => (day == null ? 'Tutti i giorni' : WEEKDAYS[day - 1])
/** Whether that day has more than one strength session, those of every day counted. */
const twoStrengthOn = (draft: Draft[], day: number) =>
  draft.filter((d) => d.kind === 'ROUTINE' && (d.weekday === '' || d.weekday === String(day))).length > 1
/** 1 = Monday. */
const weekdayToday = () => ((new Date().getDay() + 6) % 7) + 1

/** Only the days with something on them, today's marked. */
function WeekRead({
  sessions,
  choices,
  onEdit,
}: {
  sessions: Session[]
  choices: Choice[]
  onEdit: (id: string) => void
}) {
  const title = (s: Session) => choices.find((c) => c.id === s.routineId)?.title
  return (
    <dl className="read-view week-read">
      {DAYS.map((day) => {
        const planned = sessions.filter((s) => s.weekday === day).sort((a, b) => a.time.localeCompare(b.time))
        if (planned.length === 0) return null
        const today = day === weekdayToday()
        return (
          <div key={day ?? 0} data-today={today || undefined}>
            <dt>
              {dayTitle(day)}
              {today && ' · oggi'}
            </dt>
            <dd>
              <ul className="plain-list">
                {planned.map((s) => (
                  <li key={s.id}>
                    <button type="button" className="week-row" onClick={() => onEdit(s.id)}>
                      <span>
                        {hhmm(s.time)} {sessionName(s, title(s))}
                        <span className="mute">
                          {' '}
                          {[amounts(s.durationSeconds, s.distanceMeters), s.notes].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/** What this week is not as written below: the sessions moved on or made up. */
function ThisWeek() {
  const items = useAgenda() ?? []
  const days = weekDays(new Date())
  const inWeek = (date: string | null) => date != null && days.includes(date)
  const changed = items.flatMap((i) => {
    const name = sessionName(i.session, i.title)
    if (i.recovery) return inWeek(i.date) ? [`${capital(dayName(i.date))} recuperi «${name}».`] : []
    if (i.movedTo == null || i.movedTo === i.date || !(inWeek(i.date) || inWeek(i.movedTo))) return []
    // The recovery already says where it went.
    if (items.some((r) => r.recovery && r.date === i.movedTo && r.session.routineId === i.session.routineId)) return []
    // Several misses of a routine end on the same day: the same line, said once below.
    return [`«${name}» spostata a ${dayName(i.movedTo)}.`]
  })
  if (changed.length === 0) return null
  return (
    <Panel title="Questa settimana cambia">
      <ul className="plain-list">
        {[...new Set(changed)].map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </Panel>
  )
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Nothing planned yet: what the program is for and the way in. */
function FirstUse({ hasRoutines, onStart }: { hasRoutines: boolean; onStart: () => void }) {
  return (
    <Panel title="Il tuo programma è vuoto">
      <div className="stack">
        <p>Di' a Ghisa cosa fai e quando: ogni giorno «Oggi» ti mostra cosa tocca, in ordine di orario.</p>
        <button className="btn" type="button" onClick={onStart}>
          <Plus size={16} aria-hidden="true" />
          Aggiungi il primo allenamento
        </button>
        <ol className="week-steps setup-hide">
          <li>
            <Link className="link" to="/schede">
              Le schede
            </Link>
            <span className="mute">{hasRoutines ? ' · già pronte' : ' · creane almeno una'}</span>
          </li>
          <li>Giorni e ore, da qui</li>
          <li>
            <Link className="link" to="/mattino">
              La routine del mattino
            </Link>
            <span className="mute"> · se vuoi</span>
          </li>
        </ol>
      </div>
    </Panel>
  )
}

/** The weekly program: read, «Modifica», «Salva» or «Annulla». What is being typed stays on the phone. */
export function WeekPage() {
  const schedule = useApi<{ sessions: Session[] }>('/api/week/schedule')
  const { choices, canonical, ready } = useRoutineChoices()
  const [params, setParams] = useSearchParams()
  const [kept, keep, clear] = useDraft<Draft[] | null>('week', null)
  // A draft started before an import still names the Hevy routine: it means the copy.
  const draft = kept?.map((s) => (s.routineId ? { ...s, routineId: canonical(s.routineId) } : s)) ?? null
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<{ text: string; id?: string } | null>(null)
  const [open, setOpen] = useState<string[]>([])
  // The session just added: brought into view, with what to do next.
  const [added, setAdded] = useState<string | null>(null)
  // Coming from a routine ("Metti nel programma").
  const adding = params.get('routine')
  const stored = schedule.status === 'ok' && Array.isArray(schedule.data?.sessions) ? schedule.data.sessions : null
  const fromStored = () =>
    (stored ?? []).map((s) => ({ ...toDraft(s), routineId: s.routineId ? canonical(s.routineId) : '' }))
  const dirty = draft != null && stored != null && JSON.stringify(draft) !== JSON.stringify(fromStored())
  useUnsaved(dirty, saving, () => clear())
  const change = (next: Draft[]) => {
    setSaved(false)
    setError(null)
    keep(next)
  }
  const add = (over: Partial<Draft> = {}) => {
    // With one routine only there is nothing to choose.
    const session = newSession({ routineId: choices.length === 1 ? choices[0].id : '', ...over })
    change([...(draft ?? fromStored()), session])
    setOpen((ids) => [...ids, session.id])
    setAdded(session.id)
    setTarget({ id: session.id, block: 'start' })
  }
  // Added to the draft under way too: what was asked for is never dropped.
  const addAsked = useRef(add)
  addAsked.current = add
  const loaded = stored != null && ready
  useEffect(() => {
    if (!adding || !loaded) return
    setParams({}, { replace: true })
    addAsked.current({ routineId: canonical(adding) })
  }, [adding, loaded])
  // The row to bring into view and focus. In a layout effect: it moves in the same commit that shows the row, so a
  // later focus is never taken back.
  const [target, setTarget] = useState<{ id: string; block: ScrollLogicalPosition } | null>(null)
  useLayoutEffect(() => {
    if (!target) return
    const head = document.querySelector<HTMLElement>(`[data-session="${target.id}"]`)
    head?.scrollIntoView?.({ block: target.block })
    head?.focus({ preventScroll: true })
    setTarget(null)
  }, [target])
  const edit = (id: string) => {
    change(fromStored())
    setOpen([id])
    setTarget({ id, block: 'start' })
  }
  const cancel = () => {
    setError(null)
    setAdded(null)
    setOpen([])
    clear()
  }
  const save = () => {
    const sessions = draft!.map(toSession)
    const at = sessions.findIndex((s) => typeof s === 'string')
    if (at >= 0) {
      const id = draft![at].id
      setError({ text: sessions[at] as string, id })
      setOpen((ids) => [...ids, id])
      setAdded(null)
      setTarget({ id, block: 'center' })
      return
    }
    setSaving(true)
    setError(null)
    sendJson('PUT', zoned('/api/week/schedule'), { sessions })
      .then(() => {
        cancel()
        setSaved(true)
        if (stored) followChange({ kind: 'SCHEDULE', sessions: stored })
      })
      .catch((e: unknown) => setError({ text: e instanceof Error ? `Non salvato. ${e.message}` : 'Non salvato.' }))
      .finally(() => setSaving(false))
  }
  const fields = (d: Draft) => (
    <SessionFields
      key={d.id}
      draft={d}
      choices={choices}
      open={open.includes(d.id)}
      added={added === d.id}
      error={error?.id === d.id ? error.text : null}
      onToggle={() => setOpen((ids) => (ids.includes(d.id) ? ids.filter((i) => i !== d.id) : [...ids, d.id]))}
      onChange={(next) => change(draft!.map((x) => (x.id === d.id ? next : x)))}
      onRemove={() => change(draft!.filter((x) => x.id !== d.id))}
    />
  )
  return (
    <div className="week-page">
      <PageTitle title="Settimana" subtitle="Cosa fai in ogni giorno e a che ora" />
      <ImportCard />
      <SaveStatus saved={saved && 'Programma salvato.'} />
      <ThisWeek />
      {stored != null && (stored.length > 0 || draft) && <p className="mute">Vale per tutte le settimane.</p>}
      <Loaded state={schedule}>
        {() =>
          draft ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                save()
              }}
            >
              {DAYS.map((day) => {
                const planned = draft
                  .filter((d) => d.weekday === (day == null ? '' : String(day)))
                  .sort((a, b) => a.time.localeCompare(b.time))
                if (day == null && planned.length === 0) return null
                const name = dayTitle(day)
                return (
                  <section
                    className="panel week-day"
                    key={day ?? 0}
                    aria-label={name}
                    data-today={day === weekdayToday() || undefined}
                  >
                    <div className="week-day-head">
                      <h2>{name}</h2>
                      {day != null && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Aggiungi a ${name.toLowerCase()}`}
                          onClick={() => add({ weekday: String(day) })}
                        >
                          <Plus size={22} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    {day != null && twoStrengthOn(draft, day) && (
                      <p className="state">Due schede di forza in questo giorno.</p>
                    )}
                    {planned.map(fields)}
                  </section>
                )
              })}
              {DAYS.some((day) => day != null && twoStrengthOn(draft, day)) && (
                <p className="state" role="status">
                  In un giorno ci sono due schede di forza: controlla che sia voluto.
                </p>
              )}
              <SaveBar dirty={dirty} saving={saving} error={error?.text}>
                <button className="btn btn-ghost" type="button" onClick={cancel}>
                  Annulla
                </button>
                <button className="btn" type="submit" disabled={saving}>
                  Salva
                </button>
              </SaveBar>
            </form>
          ) : stored?.length === 0 ? (
            <FirstUse hasRoutines={choices.length > 0} onStart={() => add()} />
          ) : (
            <Panel>
              <div className="stack">
                <WeekRead sessions={stored ?? []} choices={choices} onEdit={edit} />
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
      {!draft && stored != null && <MoveSessions program={stored} />}
      {/* Not while editing: saving the draft would write over what was applied. */}
      {!draft && stored != null && stored.length > 0 && (
        <WeekReview ready={ready} title={(id) => choices.find((c) => c.id === canonical(id))?.title} />
      )}
      <div className="panel-actions setup-hide">
        <Link className="btn btn-ghost" to="/mattino">
          <MorningIcon size={16} aria-hidden="true" />
          Routine del mattino
        </Link>
        <Link className="btn btn-ghost" to="/corsa">
          <RunIcon size={16} aria-hidden="true" />
          Corse
        </Link>
      </div>
    </div>
  )
}
