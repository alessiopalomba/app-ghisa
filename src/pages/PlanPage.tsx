import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArchiveAction } from '../components/ArchiveAction'
import { Loaded, PageTitle, Panel } from '../components/ui'
import { formatDay, KIND_LABEL, phaseBrief, STATE_LABEL } from '../lib/plan'
import type { Plan, PlanPhase } from '../lib/types'
import { NOT_FOUND, useApi } from '../lib/useApi'
import { NewPlan } from './NewPlan'

function PhaseCard({ plan, phase }: { plan: Plan; phase: PlanPhase }) {
  const brief = phaseBrief(phase.name, phase.kind, phase.weeks, phase.notes)
  const to = `/schede/programma?plan=${plan.id}&phase=${phase.id}`
  return (
    <li className={`phase-card phase-${phase.state.toLowerCase()}`}>
      <div className="phase-head">
        <span className="chip-static">{KIND_LABEL[phase.kind]}</span>
        <strong>{phase.name}</strong>
        <span className="mute">{STATE_LABEL[phase.state]}</span>
      </div>
      <p className="mute">
        {formatDay(phase.startsOn)} – {formatDay(phase.endsOn)} · {phase.weeks} settimane
        {phase.state === 'CURRENT' && ` · ${phase.daysLeft === 0 ? "l'ultimo giorno è oggi" : `restano ${phase.daysLeft} giorni`}`}
      </p>
      {phase.notes && <p>{phase.notes}</p>}
      <p className="mute">
        {phase.routineIds.length === 0 ? 'Nessuna scheda ancora.' : `${phase.routineIds.length} ${phase.routineIds.length === 1 ? 'scheda creata' : 'schede create'}.`}
      </p>
      {phase.state !== 'ENDED' && (
        <Link className="btn btn-ghost" to={to} state={{ brief }}>
          {phase.routineIds.length === 0 ? 'Crea le schede di questa fase' : 'Aggiungi altre schede'}
        </Link>
      )}
      {phase.routineIds.length > 0 && <ArchiveAction path={`/api/plans/${plan.id}/phases/${phase.id}/archive`} count={phase.routineIds.length} label="Archivia la fase" />}
    </li>
  )
}

/** The plan the user follows: its phases with dates, and the way to make the routines of each one. */
export function PlanPage() {
  const [reload, setReload] = useState(0)
  const [creating, setCreating] = useState(false)
  const plan = useApi<Plan>('/api/plans/active', reload)
  const none = plan.status === 'error' && plan.message === NOT_FOUND
  const done = () => { setCreating(false); setReload((n) => n + 1) }
  return (
    <>
      <PageTitle title="Piano" subtitle="L'anno diviso in fasi: quando una finisce, qui te lo dico e prepariamo le schede della prossima" />
      {none ? <NewPlan onCreated={done} /> : (
        <Loaded state={plan}>
          {(current) => (
            <>
              <Panel title={current.name}>
                <p className="mute">
                  {current.daysPerWeek} giorni a settimana · {formatDay(current.startsOn)} – {formatDay(current.endsOn)}
                  {current.goal && ` · ${current.goal}`}
                </p>
                <ol className="phase-timeline">{current.phases.map((phase) => <PhaseCard key={phase.id} plan={current} phase={phase} />)}</ol>
                {!creating && (
                  <div className="form-actions">
                    <button className="btn btn-ghost" type="button" onClick={() => setCreating(true)}>Un piano nuovo</button>
                  </div>
                )}
              </Panel>
              {creating && (
                <>
                  <p className="state" role="status">Se crei un piano nuovo, questo finisce nello storico e il nuovo prende il suo posto. Le schede su Hevy non cambiano.</p>
                  <NewPlan onCreated={done} />
                </>
              )}
            </>
          )}
        </Loaded>
      )}
    </>
  )
}
