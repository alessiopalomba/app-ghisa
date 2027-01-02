import { CalendarArrowDown, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { SaveStatus } from '../../../shared/feedback/Save'
import { NOT_FOUND, useApi } from '../../../shared/hooks/useApi'
import {
  advanceMessage,
  archivedByAdvance,
  onlyOnHevy,
  onlyOnHevyMessage,
  routinesOfPhase,
} from '../../../shared/model/phaseRoutines'
import { formatDay, KIND_LABEL, phaseBrief, STATE_LABEL, weeksText } from '../../../shared/model/plan'
import { pendingRoutines } from '../../../shared/offline/pending'
import type { ArchivedRoutine, OwnRoutine, PendingImport, Plan, PlanPhase } from '../../../shared/types/types'
import { ArchiveAction } from '../../../shared/ui/ArchiveAction'
import { ImportCard } from '../../../shared/ui/ImportCard'
import { Empty, Loaded, Menu, PageTitle, Panel } from '../../../shared/ui/ui'
import { NewPlan } from '../components/NewPlan'
import { downloadPlanIcs } from '../model/ics'

function PhaseCard({
  plan,
  phase,
  own,
  others,
  unimported,
  onAdvanced,
}: {
  plan: Plan
  phase: PlanPhase
  own: OwnRoutine[]
  /** Ids of routines that exist but are not in `own`: archived, or still only on Hevy. */
  others: string[]
  /** Stored Hevy routines not in Ghisa yet; undefined while not known. */
  unimported: { id: string }[] | undefined
  onAdvanced: (titles: string[]) => void
}) {
  const admin = useIsAdmin()
  const last = phase.position === plan.phases.length - 1
  const made = routinesOfPhase(phase, own, others).length
  const brief = phaseBrief(phase.name, phase.kind, phase.weeks, phase.notes)
  const to = `/schede/programma?plan=${plan.id}&phase=${phase.id}`
  const waiting = onlyOnHevy(phase, unimported ?? [])
  const passable = admin && (phase.state === 'CURRENT' || phase.state === 'DUE') && unimported !== undefined
  return (
    <li className={`phase-card phase-${phase.state.toLowerCase()}`}>
      <div className="phase-head">
        <span className="chip-static">{KIND_LABEL[phase.kind]}</span>
        <strong>{phase.name}</strong>
        <span className="mute">{STATE_LABEL[phase.state]}</span>
      </div>
      <p className="mute">
        {formatDay(phase.startsOn)} – {formatDay(phase.endsOn)} · {weeksText(phase.weeks)}
        {phase.state === 'CURRENT' &&
          ` · ${phase.daysLeft === 0 ? "l'ultimo giorno è oggi" : `restano ${phase.daysLeft} giorni`}`}
      </p>
      {phase.state === 'DUE' && (
        <p className="state" role="status">
          Le settimane previste sono finite:{' '}
          {last ? 'concludi il piano quando sei pronto' : 'passi alla prossima fase quando sei pronto'}. Finché non lo
          dici, questa resta la fase che segui.
        </p>
      )}
      {phase.notes && <p>{phase.notes}</p>}
      <p className="mute">
        {made === 0 ? 'Nessuna scheda ancora.' : `${made} ${made === 1 ? 'scheda creata' : 'schede create'}.`}
      </p>
      {admin && phase.state !== 'ENDED' && (
        <Link className="btn btn-ghost" to={to} state={{ brief }}>
          {made === 0 ? 'Crea le schede di questa fase' : 'Rifai le schede della fase'}
        </Link>
      )}
      {passable && waiting > 0 && <p className="mute">{onlyOnHevyMessage(waiting, 'in Schede', 'Copia in Ghisa')}</p>}
      {passable && waiting === 0 && (
        <ArchiveAction
          advance
          path={`/api/plans/${plan.id}/advance`}
          count={archivedByAdvance(plan, phase, own)}
          onDone={onAdvanced}
          label={last ? 'Concludi il piano' : 'Passa alla fase successiva'}
        />
      )}
    </li>
  )
}

/** The plan the user follows: its phases with dates, and the way to make the routines of each one. */
export function PlanPage() {
  const admin = useIsAdmin()
  const [reload, setReload] = useState(0)
  // From «Chiedi al coach di adeguare»: the form for a new plan is already open, with the request written.
  const request = (useLocation().state as { request?: string } | null)?.request
  const [creating, setCreating] = useState(admin && request != null)
  const [done, setDone] = useState(false)
  const [advanced, setAdvanced] = useState<string>()
  const plan = useApi<Plan>('/api/plans/active', reload)
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const archived = useApi<ArchivedRoutine[]>('/api/own-routines/archived')
  const pending = useApi<PendingImport>('/api/own-routines/pending')
  const mine = own.status === 'ok' && Array.isArray(own.data) ? own.data : []
  const others = [
    ...(archived.status === 'ok' && Array.isArray(archived.data) ? archived.data.map((a) => a.routine.id) : []),
    ...pendingRoutines(pending).all.map((r) => r.id),
  ]
  const none = plan.status === 'error' && plan.message === NOT_FOUND
  const created = () => {
    setDone(true)
    setCreating(false)
    setReload((n) => n + 1)
  }
  return (
    <>
      <PageTitle
        title="Piano a fasi"
        subtitle="Una fase è un blocco di alcune settimane. In «Accumulo» aggiungi lavoro poco alla volta, in «Scarico» vai più leggero. Quando una fase finisce te lo dico qui."
      />
      {none && !admin ? (
        <Empty action={{ to: '/schede', label: 'Apri le schede' }}>
          Non hai un piano a fasi: allenati con le tue schede, i giorni fatti compaiono in Progressi, nello Storico.
        </Empty>
      ) : none ? (
        <NewPlan onCreated={created} request={request} />
      ) : (
        <Loaded state={plan}>
          {(current) => (
            <>
              <SaveStatus saved={advanced ?? (done && 'Piano salvato.')} />
              <ImportCard compact />
              <Panel title={current.name}>
                <p className="mute">
                  {current.daysPerWeek} giorni a settimana · {formatDay(current.startsOn)} – {formatDay(current.endsOn)}
                  {current.goal && ` · ${current.goal}`}
                </p>
                <ol className="phase-timeline">
                  {current.phases.map((phase) => (
                    <PhaseCard
                      key={phase.id}
                      plan={current}
                      phase={phase}
                      own={mine}
                      others={others}
                      unimported={pending.status === 'loading' ? undefined : pendingRoutines(pending).all}
                      onAdvanced={(titles) => {
                        setAdvanced(advanceMessage(titles))
                        setReload((n) => n + 1)
                      }}
                    />
                  ))}
                </ol>
                <Menu label="Altre azioni">
                  {admin && !creating && (
                    <button
                      className="btn btn-ghost"
                      type="button"
                      onClick={() => {
                        setDone(false)
                        setCreating(true)
                      }}
                    >
                      Un piano nuovo
                    </button>
                  )}
                  <button className="btn btn-ghost" type="button" onClick={() => downloadPlanIcs(current)}>
                    <CalendarArrowDown size={16} aria-hidden="true" />
                    Scarica il piano (.ics)
                  </button>
                  <p className="mute fineprint">
                    Il file si importa in Google Calendar da «Impostazioni › Importa ed esporta». Contiene solo i nomi e
                    le date delle fasi.
                  </p>
                  <ConfirmAction
                    method="DELETE"
                    path={`/api/plans/${current.id}`}
                    icon={Trash2}
                    label="Elimina il piano"
                    onDone={() => setReload((n) => n + 1)}
                    question={`Elimino il piano «${current.name}» e le sue fasi da Ghisa. Le schede e l'archivio restano.`}
                    confirm="Sì, elimina il piano"
                  />
                </Menu>
              </Panel>
              {creating && (
                <>
                  <p className="state" role="status">
                    Se crei un piano nuovo, questo finisce nello storico e il nuovo prende il suo posto. Le schede non
                    cambiano.
                  </p>
                  <NewPlan
                    onCreated={created}
                    onCancel={() => setCreating(false)}
                    request={request}
                    like={request == null ? undefined : current}
                  />
                </>
              )}
            </>
          )}
        </Loaded>
      )}
    </>
  )
}
