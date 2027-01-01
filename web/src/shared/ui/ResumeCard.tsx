import { Link } from 'react-router-dom'
import { useMe } from '../api/AuthGate'
import { countSets } from '../model/workout'
import { isOwn, isUnderWay, useActiveWorkout } from '../offline/workoutStore'
import { Panel } from './ui'

/** My workout in progress, if any: then «Riprendi» is the only primary button on the page. */
export function useUnderWay() {
  const owner = useMe()?.email ?? null
  const active = useActiveWorkout()
  return isUnderWay(active) && isOwn(active, owner) ? active : null
}

/** The way back to the workout in progress, on "Oggi" and "Schede". */
export function ResumeCard() {
  const active = useUnderWay()
  if (!active) return null
  const { done, total } = countSets(active)
  return (
    <Panel title="Allenamento in corso">
      <p>
        {active.title}: {done} di {total} serie fatte.
      </p>
      <Link className="btn" to={`/allenati/${active.routineId}`}>
        Riprendi
      </Link>
    </Panel>
  )
}
