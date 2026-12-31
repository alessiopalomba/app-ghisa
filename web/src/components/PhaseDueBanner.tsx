import { useState } from 'react'
import { pendingRoutines } from '../lib/pending'
import { advanceMessage, archivedByAdvance, onlyOnHevy, onlyOnHevyMessage } from '../lib/phaseRoutines'
import type { OwnRoutine, PendingImport, Plan } from '../lib/types'
import { useApi } from '../lib/useApi'
import { ArchiveAction } from './ArchiveAction'
import { Panel } from './ui'

const key = (phaseId: string) => `ghisa.phaseDue.${phaseId}`
const today = () => new Date().toISOString().slice(0, 10)

/**
 * On "Oggi": when a phase is over by its dates the app asks before passing on (ADR 0023). "Non ancora" only silences the question
 * for today; nothing changes until the user says yes.
 */
export function PhaseDueBanner() {
  const [reload, setReload] = useState(0)
  const [snoozed, setSnoozed] = useState(0)
  const [closed, setClosed] = useState<string>()
  const plan = useApi<Plan>('/api/plans/active', reload)
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const pending = useApi<PendingImport>('/api/own-routines/pending')
  // The banner leaves with the phase: what was done is said here.
  if (closed)
    return (
      <p className="state" role="status">
        {closed}
      </p>
    )
  if (plan.status !== 'ok' || !Array.isArray(plan.data.phases)) return null
  if (own.status === 'loading' || pending.status === 'loading') return null
  const due = plan.data.phases.find((p) => p.state === 'DUE')
  if (!due || (snoozed >= 0 && localStorage.getItem(key(due.id)) === today())) return null
  const next = plan.data.phases.find((p) => p.position === due.position + 1)
  const waiting = onlyOnHevy(due, pendingRoutines(pending).all)
  return (
    <Panel title={`La fase «${due.name}» è finita secondo le date`}>
      <p>{next ? `Passi a «${next.name}»?` : "È l'ultima fase: concludi il piano?"}</p>
      {waiting > 0 ? (
        <p className="mute">{onlyOnHevyMessage(waiting, 'qui sotto')}</p>
      ) : (
        <ArchiveAction
          advance
          path={`/api/plans/${plan.data.id}/advance`}
          count={archivedByAdvance(plan.data, due, own.status === 'ok' && Array.isArray(own.data) ? own.data : [])}
          label={next ? 'Passa alla fase successiva' : 'Concludi il piano'}
          onDone={(titles) => {
            setClosed(advanceMessage(titles))
            setReload((n) => n + 1)
          }}
        />
      )}
      <div className="form-actions">
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            localStorage.setItem(key(due.id), today())
            setSnoozed((n) => n + 1)
          }}
        >
          Non ancora
        </button>
      </div>
    </Panel>
  )
}
