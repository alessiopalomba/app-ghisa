import { Circle, CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { SupplementIcon } from '../components/icons'
import { SaveStatus } from '../components/Save'
import { Loaded, Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import {
  type CatalogEntry,
  doseText,
  isDoseUnchecked,
  SUPPLEMENTS,
  type SupplementDay,
  UNCHECKED,
} from '../lib/supplements'
import { useApi } from '../lib/useApi'

/** The active supplements of a day: one tap marks one as taken, another takes it back. */
export function SupplementDayPanel({
  date,
  today,
  diaryFailed,
}: {
  date: string
  today: boolean
  diaryFailed: boolean
}) {
  const path = `${SUPPLEMENTS}/days/${date}`
  const day = useApi<SupplementDay>(path)
  const catalogState = useApi<CatalogEntry[]>(`${SUPPLEMENTS}/catalog`)
  const catalog = catalogState.status === 'ok' && Array.isArray(catalogState.data) ? catalogState.data : []
  const stale = day.status === 'ok' && !!day.stale
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const toggle = (id: string, taken: boolean) => {
    setBusy(true)
    setError(null)
    setDone(false)
    sendJson(taken ? 'DELETE' : 'PUT', `${path}/${id}`, taken ? undefined : {})
      .then(() => setDone(true))
      .catch((e: unknown) => setError(e instanceof Error ? `Non salvato. ${e.message}` : 'Non salvato.'))
      .finally(() => setBusy(false))
  }
  // The diary above already says it failed, and its «Riprova» reloads this too.
  if (diaryFailed && day.status === 'error') return null
  return (
    <Panel title={today ? 'Integratori di oggi' : 'Integratori del giorno'}>
      <div className="stack supplements">
        <Loaded state={day}>
          {({ supplements }) =>
            supplements.map(({ taken, supplement }) => (
              <div key={supplement.id}>
                <button
                  type="button"
                  className="btn btn-ghost take"
                  aria-pressed={taken}
                  disabled={busy || stale}
                  onClick={() => toggle(supplement.id, taken)}
                >
                  {taken ? <CircleCheck aria-hidden="true" /> : <Circle aria-hidden="true" />}
                  <span>
                    {supplement.name}
                    <small>{doseText(supplement)}</small>
                  </span>
                </button>
                {supplement.warning && <p className="state state-error dose-warning">{supplement.warning}</p>}
                {isDoseUnchecked(supplement, catalog) && <p className="mute fineprint">{UNCHECKED}</p>}
              </div>
            ))
          }
        </Loaded>
        {stale && (
          <p className="mute fineprint" role="status">
            Aspetto lo stato aggiornato dalla rete: poi la spunta si attiva.
          </p>
        )}
        <p className="mute fineprint">Le spunte si salvano da sole.</p>
        <SaveStatus saving={busy} saved={done} error={error} />
        <Link className="btn btn-ghost" to="/cibo/integratori">
          <SupplementIcon size={16} aria-hidden="true" />
          Gestisci integratori
        </Link>
      </div>
    </Panel>
  )
}
