import { Link } from 'react-router-dom'
import { countSets } from '../lib/workout'
import { isOwn, isUnderWay, useActiveWorkout } from '../lib/workoutStore'
import { useMe } from './AuthGate'
import { Panel } from './ui'

/** The way back to the workout in progress, on "Oggi". */
export function ResumeCard() {
  const owner = useMe()?.email ?? null
  const active = useActiveWorkout()
  if (!isUnderWay(active) || !isOwn(active, owner)) return null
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
