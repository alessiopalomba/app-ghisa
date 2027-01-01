import { Plus, Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatInteger } from '../../../shared/format/format'
import { type Day, kcalText, MACROS } from '../../../shared/model/nutrition'
import { Panel } from '../../../shared/ui/ui'
import { MEAL_FORM } from '../model/foodRules'

function toMeal() {
  const form = document.getElementById(MEAL_FORM)
  form?.scrollIntoView?.({ block: 'start' })
  form?.focus({ preventScroll: true })
}

export function Totals({ day }: { day: Day }) {
  const { totals, targets } = day
  return (
    <Panel title={kcalText(day)}>
      <button className="btn btn-ghost to-meal" type="button" onClick={toMeal}>
        <Plus size={16} aria-hidden="true" />
        Segna un pasto
      </button>
      <ul className="macros">
        {MACROS.map(({ key, label, unit }) => {
          const text = targets
            ? `${formatInteger(totals[key])} / ${formatInteger(targets[key])} ${unit}`
            : `${formatInteger(totals[key])} ${unit}`
          return (
            <li key={key}>
              <span>{label}</span>
              <span className="macro-value">{text}</span>
              {targets && (
                <div
                  className="progress"
                  role="progressbar"
                  aria-label={label}
                  aria-valuetext={text}
                  aria-valuemin={0}
                  aria-valuemax={targets[key]}
                  aria-valuenow={Math.min(totals[key], targets[key])}
                >
                  <div
                    className={totals[key] > targets[key] ? 'progress-fill over' : 'progress-fill'}
                    style={{ width: `${targets[key] > 0 ? Math.min(100, (totals[key] / targets[key]) * 100) : 100}%` }}
                  />
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {!targets && <p className="mute">Senza obiettivo non c'è un traguardo da confrontare.</p>}
      <Link className="btn btn-ghost" to="/cibo/obiettivo">
        <Target size={16} aria-hidden="true" />
        Obiettivo calorie
      </Link>
    </Panel>
  )
}
