import { useState } from 'react'
import { Link } from 'react-router-dom'
import { sendJson } from '../../../shared/api/api'
import { bringIntoView } from '../../../shared/feedback/Save'
import { HttpError, useApi } from '../../../shared/hooks/useApi'
import {
  advanceMessage,
  archivedByAdvance,
  duePhase,
  onlyOnHevy,
  onlyOnHevyMessage,
} from '../../../shared/model/phaseRoutines'
import { formatDay, phaseBrief } from '../../../shared/model/plan'
import { pendingRoutines } from '../../../shared/offline/pending'
import type { OwnRoutine, PendingImport, Plan } from '../../../shared/types/types'
import { ArchiveAction } from '../../../shared/ui/ArchiveAction'
import { CoachIcon } from '../../../shared/ui/icons'
import { Panel } from '../../../shared/ui/ui'

/**
 * On "Oggi", from the last week of a phase until the user passes on (ADR 0023, 0039): put it off by one week, or change
 * now. The coach prepares the next phase's routines; nothing is written until a confirm.
 */
export function PhaseDueBanner() {
  const [reload, setReload] = useState(0)
  const [done, setDone] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const plan = useApi<Plan>('/api/plans/active', reload)
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const pending = useApi<PendingImport>('/api/own-routines/pending')
  // The banner leaves with the change: what was done is said here.
  const said = done && (
    <p className="state state-ok into-view" role="status" tabIndex={-1} ref={bringIntoView}>
      {done}
    </p>
  )
  if (plan.status !== 'ok' || !Array.isArray(plan.data.phases)) return said || null
  if (own.status === 'loading' || pending.status === 'loading') return said || null
  const due = duePhase(plan.data)
  if (!due) return said || null
  const next = plan.data.phases.find((p) => p.position === due.position + 1)
  const waiting = onlyOnHevy(due, pendingRoutines(pending).all)
  const count = archivedByAdvance(plan.data, due, own.status === 'ok' && Array.isArray(own.data) ? own.data : [])
  const toCoach = next?.routineIds.length === 0
  const ends = due.daysLeft === 0 ? 'oggi' : due.daysLeft === 1 ? 'domani' : `tra ${due.daysLeft} giorni`

  const postpone = () => {
    setBusy(true)
    setError(undefined)
    setDone(undefined)
    sendJson<Plan>('POST', `/api/plans/${plan.data.id}/phases/${due.id}/postpone?weeks=${due.weeks}`)
      .then((after) => {
        const end = after.phases.find((p) => p.id === due.id)?.endsOn
        setDone(`Rimandato: «${due.name}» ora finisce il ${end ? formatDay(end) : 'più avanti'}.`)
        setReload((n) => n + 1)
      })
      .catch((e: unknown) => {
        const message = e instanceof Error ? e.message : ''
        // A refusal is certain; with no answer, or a server error, it may have gone through.
        setError(
          e instanceof HttpError && e.status < 500 ? message : `Non so se è stato rimandato, riprova. ${message}`,
        )
      })
      .finally(() => setBusy(false))
  }
  const advance = (label: string) => (
    <ArchiveAction
      advance
      path={`/api/plans/${plan.data.id}/advance`}
      count={count}
      label={label}
      onDone={(titles) => {
        setDone(advanceMessage(titles))
        setReload((n) => n + 1)
      }}
    />
  )
  return (
    <>
      {said}
      <Panel
        title={
          due.state === 'DUE'
            ? `La fase «${due.name}» è finita secondo le date`
            : `La fase «${due.name}» finisce ${ends}`
        }
      >
        <p>{next ? `Passi a «${next.name}»?` : "È l'ultima fase: concludi il piano?"}</p>
        {waiting > 0 && <p className="mute">{onlyOnHevyMessage(waiting, 'qui sotto')}</p>}
        {waiting === 0 && next && toCoach && (
          <>
            <Link
              className="btn"
              to={`/schede/programma?plan=${plan.data.id}&phase=${next.id}&from=${due.id}`}
              state={{
                brief: phaseBrief(next.name, next.kind, next.weeks, next.notes),
              }}
            >
              <CoachIcon size={16} aria-hidden="true" />
              Cambia ora
            </Link>
            <p className="mute fineprint">
              Il coach prepara le nuove schede: le rivedi, e finché non confermi non cambia niente.
            </p>
          </>
        )}
        <div className="stack">
          <div className="form-actions">
            <button className="btn btn-ghost" type="button" disabled={busy} onClick={postpone}>
              {busy ? 'Rimando…' : 'Rimanda di una settimana'}
            </button>
          </div>
          {waiting === 0 && advance(!next ? 'Concludi il piano' : toCoach ? 'Cambia senza il coach' : 'Cambia ora')}
        </div>
        {error && (
          <p className="state state-error into-view" role="alert" tabIndex={-1} ref={bringIntoView}>
            {error}
          </p>
        )}
      </Panel>
    </>
  )
}
