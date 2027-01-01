import { useRef, useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { bringIntoView } from '../../../shared/feedback/Save'
import { dayKey, parseDay } from '../../../shared/model/calendar'
import { dayName, hhmm, sessionName, zoned } from '../../../shared/model/week'
import type { AgendaItem, Session } from '../../../shared/types/types'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { Panel } from '../../../shared/ui/ui'

const after = (day: string, days: number) => {
  const date = parseDay(day)
  date.setDate(date.getDate() + days)
  return dayKey(date)
}

/** The sessions of the next seven days, each movable to another day or time: only that once (ADR 0039). */
export function MoveSessions({ program }: { program: Session[] }) {
  const agenda = useAgenda() ?? []
  const today = dayKey(new Date())
  const [moving, setMoving] = useState<{ key: string; on: string; time: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  // Where the focus goes when what had it leaves the page: the day just opened, or the button of the row closed.
  const focusOn = useRef<string | null>(null)
  const take = (name: string) => (box: HTMLElement | null) => {
    if (box && focusOn.current === name) {
      focusOn.current = null
      box.focus()
    }
  }
  // The morning routine is there every day and a make-up session has its own answer: neither is moved from here.
  const items = agenda.filter(
    (i) =>
      i.status === 'PENDING' &&
      !i.recovery &&
      i.session.kind !== 'REST' &&
      i.session.kind !== 'MORNING' &&
      i.date >= today &&
      i.date < after(today, 7),
  )
  if (items.length === 0 && !done) return null

  const move = (item: AgendaItem, on: string, time: string) => {
    setBusy(true)
    setError(null)
    sendJson('PUT', zoned(`/api/week/days/${item.movedFrom ?? item.date}/${item.session.id}/move`), { on, time })
      .then(() => {
        setMoving(null)
        setDone(`Spostata a ${dayName(on)} alle ${time}.`)
      })
      .catch((e: unknown) => setError(e instanceof Error ? `Non spostata. ${e.message}` : 'Non spostata.'))
      .finally(() => setBusy(false))
  }

  return (
    <Panel title="Prossimi 7 giorni">
      <p className="mute fineprint">Spostare vale solo per quella volta: il programma resta com'è.</p>
      {done && (
        <p key={done} className="state state-ok into-view" role="status" tabIndex={-1} ref={bringIntoView}>
          {done}
        </p>
      )}
      <ul className="plain-list move-list">
        {items.map((item) => {
          const key = `${item.date}-${item.session.id}`
          const name = sessionName(item.session, item.title)
          const usual = program.find((s) => s.id === item.session.id)
          const original = item.movedFrom ?? item.date
          const clash =
            moving?.key === key &&
            item.session.kind === 'ROUTINE' &&
            agenda.some((a) => a !== item && a.date === moving.on && a.session.kind === 'ROUTINE')
          return (
            <li key={key}>
              <div className="move-row">
                <span>
                  {dayName(item.date)} {hhmm(item.session.time)} · {name}
                  {item.movedFrom && <span className="mute"> (spostata)</span>}
                </span>
                {moving?.key !== key && (
                  <button
                    className="btn btn-ghost"
                    type="button"
                    aria-label={`Sposta: ${name}, ${dayName(item.date)}`}
                    ref={take(`row ${key}`)}
                    onClick={() => {
                      focusOn.current = `form ${key}`
                      setDone(null)
                      setError(null)
                      setMoving({ key, on: item.date, time: hhmm(item.session.time) })
                    }}
                  >
                    Sposta
                  </button>
                )}
              </div>
              {moving?.key === key && (
                <div className="form">
                  <label className="field">
                    Nuovo giorno
                    <input
                      className="input"
                      type="date"
                      ref={take(`form ${key}`)}
                      min={today}
                      max={after(original, 7)}
                      value={moving.on}
                      onChange={(e) => {
                        setError(null)
                        setMoving({ ...moving, on: e.target.value })
                      }}
                    />
                  </label>
                  <label className="field">
                    Nuovo orario
                    <input
                      className="input"
                      type="time"
                      value={moving.time}
                      onChange={(e) => {
                        setError(null)
                        setMoving({ ...moving, time: e.target.value })
                      }}
                    />
                  </label>
                  {clash && (
                    <p className="state" role="status">
                      Quel giorno hai già una scheda: ne avresti due.
                    </p>
                  )}
                  {error && (
                    <p className="state state-error" role="alert">
                      {error}
                    </p>
                  )}
                  <div className="form-actions">
                    <button
                      className="btn"
                      type="button"
                      disabled={busy || !moving.on || !moving.time}
                      onClick={() => move(item, moving.on, moving.time)}
                    >
                      Sposta qui
                    </button>
                    {item.movedFrom && original >= today && usual && (
                      <button
                        className="btn btn-ghost"
                        type="button"
                        disabled={busy}
                        onClick={() => move(item, original, hhmm(usual.time))}
                      >
                        Rimetti al suo posto
                      </button>
                    )}
                    <button
                      className="btn btn-ghost"
                      type="button"
                      onClick={() => {
                        focusOn.current = `row ${key}`
                        setMoving(null)
                      }}
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
