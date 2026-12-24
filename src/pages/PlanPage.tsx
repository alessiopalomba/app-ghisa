import { useState } from 'react'
import { Archive } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Loaded, PageTitle, Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import { formatDay, KIND_LABEL, phaseBrief, STATE_LABEL } from '../lib/plan'
import type { Plan, PlanPhase, RoutineArchiveResult } from '../lib/types'
import { NOT_FOUND, useApi } from '../lib/useApi'
import { NewPlan } from './NewPlan'

/** Archives the routines of a phase: a copy in Ghisa, then Hevy moves them to its Archivio folder. Asks first; nothing is deleted. */
function ArchivePhase({ plan, phase }: { plan: Plan; phase: PlanPhase }) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle')
  const [result, setResult] = useState<RoutineArchiveResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const count = phase.routineIds.length
  const run = () => {
    setStep('busy')
    setError(null)
    sendJson<RoutineArchiveResult>('POST', `/api/plans/${plan.id}/phases/${phase.id}/archive`, {})
      .then(setResult)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setStep('idle'))
  }
  const failed = result?.routines.some((r) => !r.movedOnHevy) ?? false
  return (
    <div className="stack">
      {step === 'idle' && (
        <button className="btn btn-ghost" type="button" onClick={() => { setResult(null); setError(null); setStep('confirm') }}>
          <Archive size={16} aria-hidden="true" />{failed ? 'Riprova ad archiviare' : 'Archivia la fase'}
        </button>
      )}
      {step !== 'idle' && (
        <p className="state" role="status">
          {count === 1 ? 'Salvo la copia della scheda' : `Salvo la copia di ${count} schede`} e {count === 1 ? 'la sposto' : 'le sposto'} su Hevy nella cartella «Archivio».
          Non cancello niente, e se Hevy non risponde la copia resta.
        </p>
      )}
      {step === 'confirm' && (
        <div className="form-actions">
          <button className="btn" type="button" onClick={run}>Sì, archivia</button>
          <button className="btn btn-ghost" type="button" onClick={() => setStep('idle')}>Annulla</button>
        </div>
      )}
      {step === 'busy' && <p className="mute" role="status">Archivio…</p>}
      {error && <p className="state state-error" role="alert">{error}</p>}
      {result && (
        <>
          <ul className="plain-list" aria-label="Esito dell'archiviazione">
            {result.routines.map((item) => (
              <li key={item.routineId}>
                {item.movedOnHevy ? `✓ ${item.title}: copia salvata e spostata su Hevy` : `✗ ${item.title}: ${item.message ?? 'non spostata'}`}
              </li>
            ))}
          </ul>
          <Link className="link" to="/schede/archivio">Vai all&apos;archivio</Link>
        </>
      )}
    </div>
  )
}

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
      {phase.routineIds.length > 0 && <ArchivePhase plan={plan} phase={phase} />}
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
