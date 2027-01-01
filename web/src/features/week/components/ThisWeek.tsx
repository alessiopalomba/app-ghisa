import { weekDays } from '../../../shared/model/calendar'
import { dayName, doneWhereMoved, sessionName } from '../../../shared/model/week'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { Panel } from '../../../shared/ui/ui'
import { capital } from '../model/weekRules'

/** What this week is not as written below: the sessions moved on or made up. */
export function ThisWeek() {
  const items = useAgenda() ?? []
  const days = weekDays(new Date())
  const inWeek = (date: string | null) => date != null && days.includes(date)
  const changed = items.flatMap((i) => {
    const name = sessionName(i.session, i.title)
    if (i.recovery) return inWeek(i.date) ? [`${capital(dayName(i.date))} recuperi «${name}».`] : []
    if (i.movedTo == null || i.movedTo === i.date || !(inWeek(i.date) || inWeek(i.movedTo))) return []
    if (doneWhereMoved(items, i)) return []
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
