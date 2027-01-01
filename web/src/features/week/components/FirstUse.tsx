import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Panel } from '../../../shared/ui/ui'

/** Nothing planned yet: what the program is for and the way in. */
export function FirstUse({ hasRoutines, onStart }: { hasRoutines: boolean; onStart: () => void }) {
  return (
    <Panel title="Il tuo programma è vuoto">
      <div className="stack">
        <p>Di' a Ghisa cosa fai e quando: ogni giorno «Oggi» ti mostra cosa tocca, in ordine di orario.</p>
        <button className="btn" type="button" onClick={onStart}>
          <Plus size={16} aria-hidden="true" />
          Aggiungi il primo allenamento
        </button>
        <ol className="week-steps setup-hide">
          <li>
            <Link className="link" to="/schede">
              Le schede
            </Link>
            <span className="mute">{hasRoutines ? ' · già pronte' : ' · creane almeno una'}</span>
          </li>
          <li>Giorni e ore, da qui</li>
          <li>
            <Link className="link" to="/mattino">
              La routine del mattino
            </Link>
            <span className="mute"> · se vuoi</span>
          </li>
        </ol>
      </div>
    </Panel>
  )
}
