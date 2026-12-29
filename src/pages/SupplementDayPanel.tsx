import { Circle, CircleCheck, Pill } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loaded, Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import { SUPPLEMENTS, doseText, type SupplementDay } from '../lib/supplements'
import { useApi } from '../lib/useApi'

/** The active supplements of a day: one tap marks one as taken, another takes it back. */
export function SupplementDayPanel({ date, today }: { date: string; today: boolean }) {
  const path = `${SUPPLEMENTS}/days/${date}`
  const day = useApi<SupplementDay>(path)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toggle = (id: string, taken: boolean) => {
    setBusy(true)
    setError(null)
    sendJson(taken ? 'DELETE' : 'PUT', `${path}/${id}`, taken ? undefined : {})
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setBusy(false))
  }
  return (
    <Panel title={today ? 'Integratori di oggi' : 'Integratori del giorno'}>
      <div className="stack supplements">
        <Loaded state={day}>
          {({ supplements }) => supplements.map(({ taken, supplement }) => (
            <div key={supplement.id}>
              <button type="button" className="btn btn-ghost take" aria-pressed={taken} disabled={busy}
                onClick={() => toggle(supplement.id, taken)}>
                {taken ? <CircleCheck aria-hidden="true" /> : <Circle aria-hidden="true" />}
                <span>{supplement.name}<small>{doseText(supplement)}</small></span>
              </button>
              {supplement.warning && <p className="state state-error dose-warning">{supplement.warning}</p>}
            </div>
          ))}
        </Loaded>
        {error && <p className="state state-error" role="alert">{error}</p>}
        <Link className="btn btn-ghost" to="/cibo/integratori"><Pill size={16} aria-hidden="true" />Gestisci integratori</Link>
      </div>
    </Panel>
  )
}
