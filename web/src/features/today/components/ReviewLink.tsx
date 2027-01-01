import { Link } from 'react-router-dom'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { Panel } from '../../../shared/ui/ui'

/** On Sunday and Monday, for who has a program: the week is closing. */
export function ReviewLink() {
  const items = useAgenda()
  const day = new Date().getDay()
  if (day > 1 || !items?.length) return null
  return (
    <Panel title="Com'è andata la settimana?">
      <Link className="btn btn-ghost" to="/piano/settimana#rivedi">
        Rivedi la settimana
      </Link>
    </Panel>
  )
}
