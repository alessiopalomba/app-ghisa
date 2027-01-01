import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { todayIso } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import { type Day, kcalText } from '../../../shared/model/nutrition'
import { SUPPLEMENTS, type SupplementDay } from '../../../shared/model/supplements'

function toTake(count: number, total: number): string {
  if (total === 0) return ''
  if (count === 0) return 'integratori presi'
  return count === 1 ? '1 integratore da prendere' : `${count} integratori da prendere`
}

/** Food on "Oggi" in one line: what is left to eat and to take. It opens Cibo. */
export function FoodRow() {
  const today = todayIso()
  const day = useApi<Day>(`/api/nutrition/days/${today}`)
  const supplements = useApi<SupplementDay>(`${SUPPLEMENTS}/days/${today}`)
  const list = supplements.status === 'ok' ? (supplements.data.supplements ?? []) : []
  const text = [
    // With no goal and nothing eaten, «0 kcal» says nothing.
    day.status === 'ok' && day.data.totals && (day.data.targets || day.data.entries?.length) ? kcalText(day.data) : '',
    toTake(list.filter((s) => !s.taken).length, list.length),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Link className="panel food-link" to="/cibo">
      <span>
        <strong>Cibo</strong>
        <span className="mute">{text || 'Segna il primo pasto'}</span>
      </span>
      <ChevronRight aria-hidden="true" />
    </Link>
  )
}
