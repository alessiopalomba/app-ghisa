import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { load } from '../../../shared/hooks/useApi'
import { useKeptFocus } from '../../../shared/hooks/useKeptFocus'
import { dayKey } from '../../../shared/model/calendar'
import { followChange } from '../../../shared/model/linked'
import { dayName, sessionName, zoned } from '../../../shared/model/week'
import type { AgendaItem, Morning, Review, ReviewState, Session } from '../../../shared/types/types'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { changes, dayLabel, exerciseLine } from '../model/review'

const OFFLINE = 'Serve la rete per rivedere la settimana: riprova quando torna.'

type Title = (routineId: string) => string | undefined

interface Shown {
  before: ReviewState
  review: Review
}

/** The proposal is shown against what is read right now: «Applica tutto» is refused if it moved meanwhile. */
async function review(): Promise<Shown> {
  if (!navigator.onLine) throw new Error(OFFLINE)
  const [schedule, morning] = await Promise.all([
    load<{ sessions: Session[] }>('/api/week/schedule', true),
    load<Morning>('/api/week/morning', true),
  ])
  const answer = await sendJson<Review>('POST', zoned('/api/coach/review'), { request: null })
  return { before: { schedule: schedule.sessions, morning: morning.exercises }, review: answer }
}

function Coach({ title }: { title: Title }) {
  const coach = useCoach()
  const [shown, setShown] = useState<Shown | null>(null)
  const [applying, setApplying] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const box = useKeptFocus()
  const answer = useRef<HTMLElement>(null)
  useEffect(() => {
    if (shown || done) answer.current?.scrollIntoView?.({ block: 'nearest' })
  }, [shown, done])
  // An answer for a page already left is dropped.
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  const clear = () => {
    setShown(null)
    setError(null)
    setDone(null)
  }
  const ask = () => {
    clear()
    coach.ask(() =>
      review().then((next) => {
        if (here.current) setShown(next)
      }),
    )
  }
  const apply = ({ before, review }: Shown) => {
    setApplying(true)
    setError(null)
    sendJson('POST', zoned('/api/coach/review/apply'), {
      before,
      schedule: review.schedule,
      morning: review.morning,
    })
      .then(() => {
        // Saved also when the page is gone: what depends on it is still proposed.
        if (review.schedule) followChange({ kind: 'SCHEDULE', sessions: before.schedule })
        if (!here.current) return
        setShown(null)
        setDone('Applicato: il programma è aggiornato.')
      })
      .catch((e: unknown) => {
        if (here.current) setError(e instanceof Error ? e.message : 'Errore sconosciuto')
      })
      .finally(() => {
        if (here.current) setApplying(false)
      })
  }
  const schedule = shown?.review.schedule
  const morning = shown?.review.morning
  const list = shown && schedule ? changes(shown.before.schedule, schedule, title) : []
  const days = [...new Set(list.map((c) => c.weekday))]
  // As the backend does on saving: a strength session that changes or goes loses its moves still to come.
  const agenda = useAgenda() ?? []
  const today = dayKey(new Date())
  const losesMoves = list.some(
    (c) =>
      shown?.before.schedule.some((s) => s.id === c.id && s.kind === 'ROUTINE') &&
      agenda.some((i) => i.session.id === c.id && i.movedFrom != null && i.date >= today),
  )
  return (
    <div className="stack review" {...box}>
      <p className="mute">
        Il coach guarda gli ultimi 7 giorni e propone cosa cambiare. Serve la rete; senza il tuo sì non cambia nulla.
      </p>
      <button className="btn btn-ghost" type="button" disabled={coach.busy || applying} onClick={ask}>
        Chiedi la revisione
      </button>
      <CoachWaiting coach={coach} doing="Il coach rivede la tua settimana" />
      {/* Always there, or what arrives in it is not announced. */}
      <section
        ref={answer}
        className={shown || done ? 'stack review-answer into-view' : 'sr-only'}
        aria-label="La settimana secondo il coach"
        aria-live="polite"
      >
        {done && <p className="state state-ok">{done}</p>}
        {shown && (
          <>
            <p>{shown.review.answer}</p>
            {days.map((day) => (
              <div key={day ?? 0}>
                <h3>{dayLabel(day)}</h3>
                <ul className="plain-list">
                  {list
                    .filter((c) => c.weekday === day)
                    .map((c) => (
                      <li key={c.id}>
                        <strong>{c.what}:</strong> {c.from && <span className="mute">{c.from}</span>}
                        {c.from && c.to && ' → '}
                        {c.to}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
            {morning && (
              <div>
                <h3>Nuova routine del mattino</h3>
                <ul className="plain-list">
                  {morning.map((e, i) => (
                    // Two exercises may read the same.
                    <li key={`${i}-${e.name}`}>{exerciseLine(e)}</li>
                  ))}
                </ul>
                <p className="mute fineprint">
                  Prima: {shown.before.morning.map(exerciseLine).join('; ') || 'nessun esercizio'}
                </p>
              </div>
            )}
            {losesMoves && <p>Gli spostamenti futuri di queste sedute vengono annullati.</p>}
            {!schedule && !morning && <p>Nessuna modifica: la prossima settimana resta com&apos;è.</p>}
            {error && (
              <p className="state state-error" role="alert">
                {error}
              </p>
            )}
            <p className="mute fineprint">Consiglio generale: non sono un medico né un professionista.</p>
            {(schedule || morning) && (
              <div className="form-actions">
                <button className="btn" type="button" disabled={applying} onClick={() => apply(shown)}>
                  Applica tutto
                </button>
                <button className="btn btn-ghost" type="button" disabled={applying} onClick={clear}>
                  Lascia così
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}

/** The last seven days as recorded, without Claude. */
function Summary() {
  const items = useAgenda() ?? []
  const now = new Date()
  const today = dayKey(now)
  const first = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6))
  const week = items.filter((i) => i.date >= first && i.date <= today && i.session.kind !== 'REST')
  const group = (label: string, list: AgendaItem[]) => (
    <div>
      <h3>
        {label}: {list.length}
      </h3>
      <ul className="plain-list">
        {list.map((i) => (
          <li key={`${i.date}-${i.session.id}`}>
            {dayName(i.date)} · {sessionName(i.session, i.title)}
          </li>
        ))}
      </ul>
    </div>
  )
  return (
    <div className="stack review">
      <p className="mute">Gli ultimi 7 giorni.</p>
      {group(
        'Fatte',
        week.filter((i) => i.status === 'DONE'),
      )}
      {group(
        'Saltate',
        week.filter((i) => i.status === 'SKIPPED' || i.status === 'MOVED'),
      )}
    </div>
  )
}

/** «Rivedi la settimana», on the program page; «Oggi» links here on Sunday and Monday. */
export function WeekReview({ title, ready = true }: { title: Title; ready?: boolean }) {
  const admin = useIsAdmin()
  const { hash } = useLocation()
  const root = useRef<HTMLElement>(null)
  // What loads above pushes the panel down: go to it again once everything is there.
  const loaded = useAgenda() != null && ready
  useEffect(() => {
    if (hash !== '#rivedi') return
    root.current?.scrollIntoView?.({ block: 'start' })
    root.current?.focus({ preventScroll: true })
  }, [hash, loaded])
  return (
    <section className="panel into-view" id="rivedi" ref={root} tabIndex={-1} aria-labelledby="rivedi-title">
      <div className="panel-head">
        <h2 id="rivedi-title">Rivedi la settimana</h2>
      </div>
      {admin ? <Coach title={title} /> : <Summary />}
    </section>
  )
}
