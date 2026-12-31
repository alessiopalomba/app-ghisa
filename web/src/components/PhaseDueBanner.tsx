import { useState } from 'react'
import { advanceMessage, archivedByAdvance } from '../lib/phaseRoutines'
import type { OwnRoutine, Plan } from '../lib/types'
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
  // The banner leaves with the phase: what was done is said here.
  if (closed)
    return (
      <p className="state" role="status">
        {closed}
      </p>
    )
  if (plan.status !== 'ok' || !Array.isArray(plan.data.phases) || own.status === 'loading') return null
  const due = plan.data.phases.find((p) => p.state === 'DUE')
  if (!due || (snoozed >= 0 && localStorage.getItem(key(due.id)) === today())) return null
  const next = plan.data.phases.find((p) => p.position === due.position + 1)
  return (
    <Panel title={`La fase «${due.name}» è finita secondo le date`}>
      <p>
        {next ? `Passi a «${next.name}»?` : "È l'ultima fase: concludi il piano?"} Le schede di questa fase vanno in
        archivio e vedrai solo quelle che segui.
      </p>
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
