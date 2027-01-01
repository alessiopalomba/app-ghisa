/** The ways into the guided setup: the card on Profilo, and on «Oggi» the first start and a line that can be closed. */
import { Check, ChevronRight, Circle, X } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { HIDDEN_KEY, isOptional, readFlag, STEP_KEY, STEPS, useSetup, writeFlag } from '../model/setup'
import { Panel } from './ui'

export function SetupRow() {
  const { status } = useSetup()
  const [hidden, setHidden] = useState(() => readFlag(HIDDEN_KEY) != null)
  if (!status) return null
  if (status.fresh && readFlag(STEP_KEY) == null) return <Navigate to="/guida" replace />
  const left = status.missing.length
  if (hidden || left === 0) return null
  return (
    <div className="panel setup-row">
      <Link to="/guida">
        <span>
          <strong>Completa il profilo</strong>
          <span className="mute">{left === 1 ? 'Manca 1 passo' : `Mancano ${left} passi`}</span>
        </span>
        <ChevronRight aria-hidden="true" />
      </Link>
      <button
        className="icon-btn"
        type="button"
        aria-label="Chiudi l'avviso"
        onClick={() => {
          writeFlag(HIDDEN_KEY, 'yes')
          setHidden(true)
        }}
      >
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  )
}

/** Shown until nothing required is missing. */
export function SetupCard() {
  const { status } = useSetup()
  if (!status || status.missing.length === 0) return null
  return (
    <Panel title="Completa il profilo">
      <div className="stack">
        <p>Per usare Ghisa al meglio manca ancora qualcosa. Ci vogliono pochi minuti.</p>
        <ul className="setup-list">
          {STEPS.map((step) => (
            <li key={step.id}>
              <Link to={`/guida/${step.id}`}>
                {status.done[step.id] ? (
                  <Check className="setup-ok" size={20} aria-hidden="true" />
                ) : (
                  <Circle className="mute" size={20} aria-hidden="true" />
                )}
                <span>
                  <strong>{step.title}</strong>
                  <span className="mute">
                    {status.done[step.id] ? 'Fatto' : `${isOptional(step) ? 'Facoltativo. ' : ''}${step.todo}`}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link className="btn" to="/guida">
          Continua la configurazione
        </Link>
      </div>
    </Panel>
  )
}
