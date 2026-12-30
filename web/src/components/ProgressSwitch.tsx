import { NavLink } from 'react-router-dom'
import { PROGRESS_VIEWS } from '../lib/sections'

/** The switch at the top of the three views of the training data (summary, workouts, muscles): same section, three ways to look. */
export function ProgressSwitch() {
  return (
    <nav className="chips" aria-label="Progressi">
      {PROGRESS_VIEWS.map((view) => (
        <NavLink key={view.to} to={view.to} className="chip">
          {view.label}
        </NavLink>
      ))}
    </nav>
  )
}
