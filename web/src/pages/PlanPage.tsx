import { CalendarArrowDown, CalendarDays, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArchiveAction } from '../components/ArchiveAction'
import { useIsAdmin } from '../components/AuthGate'
import { ConfirmAction } from '../components/ConfirmAction'
import { MonthCalendar } from '../components/MonthCalendar'
import { SaveStatus } from '../components/Save'
import { Empty, Loaded, PageTitle, Panel } from '../components/ui'
import { downloadPlanIcs } from '../lib/ics'
import { formatDay, KIND_LABEL, phaseBrief, STATE_LABEL, weeksText } from '../lib/plan'
import type { Plan, PlanPhase } from '../lib/types'
import { NOT_FOUND, useApi } from '../lib/useApi'
import { NewPlan } from './NewPlan'

function WeekLink() {
  return (
    <div className="panel-actions">
      <Link className="btn btn-ghost" to="/piano/settimana">
        <CalendarDays size={16} aria-hidden="true" />
        Programma settimanale
      </Link>
    </div>
  )
}

function PhaseCard({ plan, phase, onAdvanced }: { plan: Plan; phase: PlanPhase; onAdvanced: () => void }) {
  const admin = useIsAdmin()
  const last = phase.position === plan.phases.length - 1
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
        {phase.routineIds.length === 0
          ? 'Nessuna scheda ancora.'
          : `${phase.routineIds.length} ${phase.routineIds.length === 1 ? 'scheda creata' : 'schede create'}.`}
      </p>
      {admin && phase.state !== 'ENDED' && (
        <Link className="btn btn-ghost" to={to} state={{ brief }}>
          {phase.routineIds.length === 0 ? 'Crea le schede di questa fase' : 'Aggiungi altre schede'}
        </Link>
      )}
      {admin && (phase.state === 'CURRENT' || phase.state === 'DUE') && (
        <ArchiveAction
          advance
          path={`/api/plans/${plan.id}/advance`}
          count={phase.routineIds.length}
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
  const [creating, setCreating] = useState(false)
  const [done, setDone] = useState(false)
  const plan = useApi<Plan>('/api/plans/active', reload)
  const none = plan.status === 'error' && plan.message === NOT_FOUND
  const created = () => {
    setDone(true)
    setCreating(false)
    setReload((n) => n + 1)
  }
  return (
    <>
      <PageTitle
        title="Piano"
        subtitle={
          admin
            ? "L'anno diviso in fasi: quando una finisce, qui te lo dico e prepariamo le schede della prossima"
            : 'I giorni in cui ti sei allenato'
        }
      />
      <WeekLink />
      {none && !admin ? (
        <>
          <Empty action={{ to: '/schede', label: 'Apri le schede' }}>
            Non hai un piano a fasi: allenati con le tue schede, i giorni fatti compaiono nel calendario.
          </Empty>
          <MonthCalendar />
        </>
      ) : none ? (
        <NewPlan onCreated={created} />
      ) : (
        <Loaded state={plan}>
          {(current) => (
            <>
              <SaveStatus saved={done && 'Piano salvato.'} />
              <MonthCalendar />
              <Panel title={current.name}>
                <p className="mute">
                  {current.daysPerWeek} giorni a settimana · {formatDay(current.startsOn)} – {formatDay(current.endsOn)}
                  {current.goal && ` · ${current.goal}`}
                </p>
                <ol className="phase-timeline">
                  {current.phases.map((phase) => (
                    <PhaseCard key={phase.id} plan={current} phase={phase} onAdvanced={() => setReload((n) => n + 1)} />
                  ))}
                </ol>
                {admin && !creating && (
                  <div className="form-actions new-plan">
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
                  </div>
                )}
                <div className="plan-actions">
                  <div className="form-actions">
                    <button className="btn btn-ghost" type="button" onClick={() => downloadPlanIcs(current)}>
                      <CalendarArrowDown size={16} aria-hidden="true" />
                      Scarica il piano (.ics)
                    </button>
                  </div>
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
                    question={`Elimino il piano «${current.name}» e le sue fasi da Ghisa. Le schede su Hevy e le copie dell'archivio restano.`}
                    confirm="Sì, elimina il piano"
                  />
                </div>
              </Panel>
              {creating && (
                <>
                  <p className="state" role="status">
                    Se crei un piano nuovo, questo finisce nello storico e il nuovo prende il suo posto. Le schede su
                    Hevy non cambiano.
                  </p>
                  <NewPlan onCreated={created} onCancel={() => setCreating(false)} />
                </>
              )}
            </>
          )}
        </Loaded>
      )}
    </>
  )
}
