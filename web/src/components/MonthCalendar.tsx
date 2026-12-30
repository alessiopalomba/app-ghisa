import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  dayKey,
  longDay,
  MONTH_NAMES,
  monthGrid,
  phaseOn,
  shiftMonth,
  WEEKDAY_SHORT,
  workoutsByDay,
} from '../lib/calendar'
import { formatDuration } from '../lib/format'
import { KIND_LABEL } from '../lib/plan'
import type { Plan, WorkoutSummary } from '../lib/types'
import { useApi } from '../lib/useApi'
import { Panel } from './ui'

/** The month with the phases of the plan as coloured bands and a dot for each workout done; a tap on a day lists what was done. */
export function MonthCalendar() {
  const plan = useApi<Plan>('/api/plans/active')
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const today = new Date()
  const [shown, setShown] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [selected, setSelected] = useState(dayKey(today))
  const current = plan.status === 'ok' && Array.isArray(plan.data.phases) ? plan.data : undefined
  const done = useMemo(
    () => workoutsByDay(workouts.status === 'ok' && Array.isArray(workouts.data) ? workouts.data : []),
    [workouts],
  )
  const grid = monthGrid(shown.year, shown.month)
  const todayKey = dayKey(today)
  const inMonth = new Set(grid.filter((d) => d.inMonth).map((d) => phaseOn(current, d.key)?.id))
  const legend = current?.phases.filter((p) => inMonth.has(p.id)) ?? []
  const selectedPhase = phaseOn(current, selected)
  const selectedWorkouts = done.get(selected) ?? []
  const move = (delta: number) => setShown((s) => shiftMonth(s.year, s.month, delta))
  const title = `${MONTH_NAMES[shown.month]} ${shown.year}`

  return (
    <Panel
      title="Calendario"
      actions={
        <div className="cal-nav">
          <button className="icon-btn" type="button" aria-label="Mese precedente" onClick={() => move(-1)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button
            className="chip"
            type="button"
            onClick={() => {
              setShown({ year: today.getFullYear(), month: today.getMonth() })
              setSelected(todayKey)
            }}
          >
            Oggi
          </button>
          <button className="icon-btn" type="button" aria-label="Mese successivo" onClick={() => move(1)}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      }
    >
      <p className="cal-title" aria-live="polite">
        {title}
      </p>
      <div className="cal-grid cal-dow" aria-hidden="true">
        {WEEKDAY_SHORT.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="cal-grid" role="group" aria-label={title}>
        {grid.map((day) => {
          const phase = phaseOn(current, day.key)
          const count = done.get(day.key)?.length ?? 0
          const label = `${longDay(day.key)}${count ? `, ${count === 1 ? '1 allenamento' : `${count} allenamenti`}` : ''}${phase ? `, fase ${phase.name}` : ''}`
          return (
            <button
              key={day.key}
              type="button"
              className="cal-day"
              aria-label={label}
              aria-pressed={day.key === selected}
              aria-current={day.key === todayKey ? 'date' : undefined}
              data-out={!day.inMonth || undefined}
              data-kind={phase?.kind}
              onClick={() => setSelected(day.key)}
            >
              <span className="cal-num">{Number(day.key.slice(8))}</span>
              <span className="cal-dots" aria-hidden="true">
                {Array.from({ length: Math.min(count, 3) }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      {legend.length > 0 && (
        <ul className="cal-legend" aria-label="Fasi del mese">
          {legend.map((p) => (
            <li key={p.id}>
              <i className="cal-swatch" data-kind={p.kind} aria-hidden="true" />
              {p.name}
              {p.name.toLowerCase() !== KIND_LABEL[p.kind].toLowerCase() && (
                <span className="mute"> · {KIND_LABEL[p.kind]}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="cal-detail" aria-live="polite">
        <h3>{longDay(selected)}</h3>
        {selectedPhase && <p className="mute">Fase «{selectedPhase.name}»</p>}
        {selectedWorkouts.length === 0 ? (
          <p className="mute">Nessun allenamento registrato.</p>
        ) : (
          <ul className="plain-list">
            {selectedWorkouts.map((w) => (
              <li key={w.id}>
                <Link className="link" to={`/allenamenti/${w.id}`}>
                  {w.title ?? 'Allenamento'}
                </Link>{' '}
                <span className="mute">· {formatDuration(w.durationMinutes)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}
