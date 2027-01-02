import {
  Archive,
  CalendarDays,
  ChevronDown,
  Folder,
  Footprints,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Sunrise,
  Trash2,
} from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { SaveStatus } from '../../../shared/feedback/Save'
import { formatRest } from '../../../shared/format/format'
import { type ApiState, useApi } from '../../../shared/hooks/useApi'
import { followChange } from '../../../shared/model/linked'
import { asPlans } from '../../../shared/model/ownRoutine'
import { leastRecent, nextOfPhase } from '../../../shared/model/today'
import { pendingRoutines } from '../../../shared/offline/pending'
import type {
  OwnRoutine,
  PendingImport,
  Plan,
  RoutineExercise,
  RoutinePlan,
  Session,
  WorkoutSummary,
} from '../../../shared/types/types'
import { ArchiveAction } from '../../../shared/ui/ArchiveAction'
import { ExerciseName } from '../../../shared/ui/ExerciseName'
import { ImportRoutines } from '../../../shared/ui/HevyActions'
import { ResumeCard, useUnderWay } from '../../../shared/ui/ResumeCard'
import { Empty, Loaded, Menu, PageTitle, Panel } from '../../../shared/ui/ui'
import { groupByFolder } from '../model/routineFolders'

function RoutineTable({ exercises }: { exercises: RoutineExercise[] }) {
  return (
    <table className="table table-compact">
      <thead>
        <tr>
          <th>#</th>
          <th>Esercizio</th>
          <th className="num">Serie</th>
          <th className="num">Recupero</th>
          <th>Note</th>
        </tr>
      </thead>
      <tbody>
        {exercises.map((exercise) => (
          <tr key={exercise.index}>
            <td>{exercise.index + 1}</td>
            <td>
              {exercise.templateId ? (
                <Link className="link" to={`/esercizi/${exercise.templateId}`}>
                  <ExerciseName title={exercise.title ?? exercise.templateId} />
                </Link>
              ) : exercise.title ? (
                <ExerciseName title={exercise.title} />
              ) : (
                '–'
              )}
            </td>
            <td className="num">
              {exercise.plannedSets}
              {'repRanges' in exercise && typeof exercise.repRanges === 'string' && (
                <small className="mute rep-target">{exercise.repRanges} rip.</small>
              )}
            </td>
            <td className="num">{exercise.restSeconds == null ? '–' : formatRest(exercise.restSeconds)}</td>
            <td className="mute">{exercise.notes ?? ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The next routine is open, with the one primary button; the others are closed, their actions inside. */
function RoutinePanel({ routine, next, children }: { routine: RoutinePlan; next: boolean; children: ReactNode }) {
  const busy = useUnderWay() != null
  const [open, setOpen] = useState(false)
  const actions = (
    <>
      <Link className={next && !busy ? 'btn' : 'btn btn-ghost'} to={`/allenati/${routine.id}`}>
        <Play size={16} aria-hidden="true" />
        Inizia
      </Link>
      <Menu label="Altro" compact>
        <Link className="btn btn-ghost" to={`/piano/settimana?routine=${routine.id}`}>
          <CalendarDays size={16} aria-hidden="true" />
          Metti nel programma
        </Link>
        {children}
      </Menu>
    </>
  )
  const title = routine.title ?? 'Senza nome'
  if (next)
    return (
      <Panel className="routine" title={title} actions={actions}>
        <RoutineTable exercises={routine.exercises} />
      </Panel>
    )
  return (
    <section className="panel routine routine-closed">
      <div className="routine-row">
        <h2>
          <button className="routine-toggle" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
            {title}
            <ChevronDown className="chevron" size={20} aria-hidden="true" />
          </button>
        </h2>
        <div className="panel-actions">{actions}</div>
      </div>
      {open && <RoutineTable exercises={routine.exercises} />}
    </section>
  )
}

/** A routine of Ghisa (ADR 0029): start, edit, archive, delete. */
function OwnPanel({
  routine,
  next,
  onDone,
}: {
  routine: RoutinePlan
  next: boolean
  /** The panel leaves with what was done: the page says it. */
  onDone: (message: string) => void
}) {
  const schedule = useApi<{ sessions: Session[] }>('/api/week/schedule')
  const planned = schedule.status === 'ok' && schedule.data?.sessions?.some((s) => s.routineId === routine.id)
  const title = routine.title ?? 'Senza nome'
  return (
    <RoutinePanel routine={routine} next={next}>
      <Link className="btn btn-ghost" to={`/schede/mie/${routine.id}`}>
        <Pencil size={16} aria-hidden="true" />
        Modifica scheda
      </Link>
      <ConfirmAction
        method="POST"
        path={`/api/own-routines/${routine.id}/archive`}
        icon={Archive}
        label="Archivia scheda"
        question={`Metto «${title}» in archivio: non la vedi più tra le schede finché non la rimetti. Non cancello niente.${
          planned ? ' È nel programma settimanale: finché è in archivio esce dalla rotazione.' : ''
        }`}
        confirm="Sì, archivia"
        onDone={() => onDone(`«${title}» è in archivio.`)}
      />
      <ConfirmAction
        method="DELETE"
        path={`/api/own-routines/${routine.id}`}
        icon={Trash2}
        label="Elimina scheda"
        question={`Elimino «${title}» da Ghisa. Non si può recuperare.${
          planned ? ' È nel programma settimanale: la sua sessione viene tolta dal programma.' : ''
        }`}
        confirm="Sì, eliminala"
        onDone={() => {
          onDone(`«${title}» eliminata.`)
          // The server has taken its sessions off the program: what follows is what follows from a changed program.
          if (planned) followChange({ kind: 'SCHEDULE', sessions: schedule.data.sessions })
        }}
      />
    </RoutinePanel>
  )
}

/**
 * The last answer that came, so a reload after a write keeps the page as it is: an error (the 404 of "no plan" too) is not
 * cached, and would put the list back to loading.
 */
function useSettled<T>(state: ApiState<T>): ApiState<T> {
  const last = useRef(state)
  if (state.status !== 'loading') last.current = state
  return last.current
}

export function RoutinesPage() {
  const admin = useIsAdmin()
  const saved = (useLocation().state as { saved?: string } | null)?.saved
  const [message, setMessage] = useState<string>()
  const [importMessage, setImportMessage] = useState<string>()
  const planState = useSettled(useApi<Plan>('/api/plans/active'))
  const ownState = useSettled(useApi<OwnRoutine[]>('/api/own-routines'))
  const pendingState = useSettled(useApi<PendingImport>('/api/own-routines/pending'))
  const workouts = useApi<WorkoutSummary[]>('/api/workouts')
  const own = ownState.status === 'ok' && Array.isArray(ownState.data) ? ownState.data : []
  const pending = pendingState.status === 'ok' ? (pendingState.data.count ?? 0) : 0
  const onlyHevy = pendingRoutines(pendingState).used
  // No plan (404), an error or an unreadable answer: every routine shows.
  const plan =
    planState.status === 'ok' && Array.isArray(planState.data.phases) ? planState : { status: 'none' as const }
  // With a plan, only the routines of the phase being followed show, plus those that belong to no phase: the rest wait for their phase.
  const open = plan.status === 'ok' ? plan.data.phases.find((p) => p.state !== 'ENDED') : undefined
  const inAPhase = new Set(plan.status === 'ok' ? plan.data.phases.flatMap((p) => p.routineIds) : [])
  const followed = new Set(open?.routineIds ?? [])
  const visibleNow = (id: string) => plan.status !== 'ok' || followed.has(id) || !inAPhase.has(id)
  const mine = asPlans(own.filter((r) => visibleNow(r.id)))
  const shown = groupByFolder(mine.plans, mine.folders)
  // What «Oggi» would start, at the top of the page: the followed phase's next routine, else the one done longest ago.
  const waiting = [ownState, planState, workouts].some((s) => s.status === 'loading')
  const done = workouts.status === 'ok' && Array.isArray(workouts.data) ? workouts.data : []
  const hevyShown = onlyHevy.filter((r) => visibleNow(r.id))
  const next =
    open && open.routineIds.length > 0
      ? nextOfPhase(open, own, done, onlyHevy)
      : leastRecent([...mine.plans, ...hevyShown], done)
  // Its folder comes first, and it first in the folder.
  const isNext = (r: RoutinePlan) => r.id === next?.id
  const nextFirst = (list: RoutinePlan[]) => [...list].sort((a, b) => Number(isNext(b)) - Number(isNext(a)))
  const hasNext = (g: (typeof shown)[number]) => Number(g.routines.some(isNext))
  const ordered = [...shown].sort((a, b) => hasNext(b) - hasNext(a))
  // With nothing to show, the only invitation is to make the first one.
  const first = !waiting && shown.length === 0 && ownState.status === 'ok' && pending === 0
  // The whole folder is archived, also the routines that wait for their phase.
  const inFolder = (title: string) => own.filter((r) => r.folder === title).length
  return (
    <>
      <PageTitle
        title="Schede"
        subtitle={
          open && plan.status === 'ok' ? `Fase «${open.name}» del piano «${plan.data.name}»` : 'Le tue schede di Ghisa'
        }
      />
      <SaveStatus saved={message ?? saved} />
      <ResumeCard />
      <div className="panel-actions">
        {!first && (
          <Link className="btn btn-ghost" to="/schede/mie/nuova">
            <Plus size={16} aria-hidden="true" />
            Nuova scheda
          </Link>
        )}
        <Menu label="Altre azioni">
          {admin && (
            <>
              <Link className="btn btn-ghost" to="/schede/programma">
                <Sparkles size={16} aria-hidden="true" />
                Crea più schede con il coach
              </Link>
              <Link className="btn btn-ghost" to="/schede/nuova">
                <Sparkles size={16} aria-hidden="true" />
                Una scheda con il coach
              </Link>
            </>
          )}
          <Link className="btn btn-ghost" to="/schede/archivio">
            <Archive size={16} aria-hidden="true" />
            Archivio
          </Link>
        </Menu>
      </div>
      {waiting ? (
        <Loaded state={{ status: 'loading' }}>{() => null}</Loaded>
      ) : (
        <>
          {ownState.status === 'error' && (
            <p className="state state-error" role="alert">
              Le tue schede non si leggono: {ownState.message}
            </p>
          )}
          {shown.length === 0 && ownState.status === 'ok' && pending === 0 && (
            <Empty action={{ to: '/schede/mie/nuova', label: 'Crea la prima scheda' }}>
              {own.length > 0 || inAPhase.size > 0
                ? 'Nessuna scheda attiva. Quelle archiviate sono nell’Archivio.'
                : 'Non hai ancora schede.'}
            </Empty>
          )}
          {(hevyShown.length > 0 || pending > 0 || importMessage) && (
            <section className="stack folder-group" aria-label="Ancora da portare in Ghisa">
              <div className="routine-folder-head">
                <h2 className="folder-title">
                  <Folder size={20} aria-hidden="true" />
                  Solo su Hevy
                </h2>
                <ImportRoutines pending={pending} label="Copia in Ghisa" ghost onMessage={setImportMessage} />
              </div>
              {hevyShown.length > 0 && (
                <p className="mute">
                  Le usano il piano o il programma. Si avviano come sempre; per modificarle vanno prima portate in
                  Ghisa.
                </p>
              )}
              {nextFirst(hevyShown).map((routine) => (
                <RoutinePanel key={routine.id} routine={routine} next={isNext(routine)}>
                  {null}
                </RoutinePanel>
              ))}
            </section>
          )}
          {ordered.map((group) => (
            <section key={group.key} className="stack folder-group" aria-label={group.title}>
              <div className="routine-folder-head">
                <h2 className="folder-title">
                  <Folder size={20} aria-hidden="true" />
                  {group.title}
                  <span className="mute">
                    {group.routines.length === 1 ? '1 scheda' : `${group.routines.length} schede`}
                  </span>
                </h2>
                {group.key !== 'none' && (
                  <ArchiveAction
                    path="/api/own-routines/folder-archive"
                    body={{ folder: group.title }}
                    count={inFolder(group.title)}
                    label="Archivia la cartella"
                    onDone={(titles) => setMessage(`In archivio: ${titles.join(', ')}.`)}
                  />
                )}
              </div>
              {nextFirst(group.routines).map((routine) => (
                <OwnPanel key={routine.id} routine={routine} next={isNext(routine)} onDone={setMessage} />
              ))}
            </section>
          ))}
        </>
      )}
      <div className="form-actions routine-other">
        <Link className="btn btn-ghost" to="/corsa">
          <Footprints size={16} aria-hidden="true" />
          Corsa
        </Link>
        <Link className="btn btn-ghost" to="/mattino">
          <Sunrise size={16} aria-hidden="true" />
          Routine del mattino
        </Link>
      </div>
    </>
  )
}
