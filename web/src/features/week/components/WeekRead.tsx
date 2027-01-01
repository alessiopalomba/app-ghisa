import { Pencil } from 'lucide-react'
import { dayKey } from '../../../shared/model/calendar'
import { amounts, hhmm, sessionName } from '../../../shared/model/week'
import type { Session } from '../../../shared/types/types'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { type Choice, DAYS, dayTitle, weekdayToday } from '../model/weekRules'

/** Only the days with something on them, today's marked. */
export function WeekRead({
  sessions,
  choices,
  onEdit,
}: {
  sessions: Session[]
  choices: Choice[]
  onEdit: (id: string) => void
}) {
  const agenda = useAgenda() ?? []
  const today = dayKey(new Date())
  const written = (s: Session) => choices.find((c) => c.id === s.routineId)?.title
  // Strength goes in rotation (ADR 0033): the routine of a day is the one the agenda gives it next, as «Prossimi 7
  // giorni» does, which after a mid-week start or a skip is not the one written on that day.
  const due = (s: Session) =>
    s.kind === 'ROUTINE'
      ? agenda.find(
          (i) =>
            i.session.id === s.id &&
            i.date >= today &&
            !i.recovery &&
            !i.movedFrom &&
            (i.status === 'PENDING' || i.status === 'DONE'),
        )
      : undefined
  const title = (s: Session) => due(s)?.title ?? written(s)
  const rotated = sessions.some((s) => title(s) !== written(s))
  return (
    <>
      {rotated && (
        <p className="mute fineprint">
          Le schede vanno a rotazione: qui vedi quella che tocca la prossima volta, in «Modifica» ne scegli l'ordine.
        </p>
      )}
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
    </>
  )
}
