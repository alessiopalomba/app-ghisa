import { Pencil } from 'lucide-react'
import { amounts, hhmm, sessionName } from '../../../shared/model/week'
import type { Session } from '../../../shared/types/types'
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
