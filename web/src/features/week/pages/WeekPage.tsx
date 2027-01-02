import { Pencil, Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { sendJson } from '../../../shared/api/api'
import { SaveBar, SaveStatus } from '../../../shared/feedback/Save'
import { useUnsaved } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { followChange } from '../../../shared/model/linked'
import { useDraft } from '../../../shared/model/nutrition'
import { zoned } from '../../../shared/model/week'
import type { Session } from '../../../shared/types/types'
import { ImportCard } from '../../../shared/ui/ImportCard'
import { MorningIcon, RunIcon } from '../../../shared/ui/icons'
import { Loaded, PageTitle, Panel } from '../../../shared/ui/ui'
import { FirstUse } from '../components/FirstUse'
import { MoveSessions } from '../components/MoveSessions'
import { SessionFields } from '../components/SessionFields'
import { ThisWeek } from '../components/ThisWeek'
import { WeekRead } from '../components/WeekRead'
import { WeekReview } from '../components/WeekReview'
import { useRoutineChoices } from '../hooks/useRoutineChoices'
import {
  DAYS,
  type Draft,
  dayTitle,
  newSession,
  toDraft,
  toSession,
  twoStrengthOn,
  weekdayToday,
} from '../model/weekRules'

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
      <ImportCard compact />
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
