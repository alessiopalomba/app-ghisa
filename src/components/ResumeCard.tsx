import { Link } from 'react-router-dom'
import { countSets } from '../lib/workout'
import { isUnderWay, useActiveWorkout } from '../lib/workoutStore'
import { Panel } from './ui'

/** The way back to the workout in progress, on "Oggi". */
export function ResumeCard() {
  const active = useActiveWorkout()
  if (!isUnderWay(active)) return null
  const { done, total } = countSets(active)
  return (
    <Panel title="Allenamento in corso">
      <p>{active.title}: {done} di {total} serie fatte.</p>
      <Link className="btn" to={`/allenati/${active.routineId}`}>Riprendi</Link>
    </Panel>
  )
}
