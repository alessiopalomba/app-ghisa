import {
  Archive,
  CalendarDays,
  ChevronDown,
  EyeOff,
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
import { ArchiveAction } from '../components/ArchiveAction'
import { useIsAdmin } from '../components/AuthGate'
import { ConfirmAction } from '../components/ConfirmAction'
import { ExerciseName } from '../components/ExerciseName'
import { ResumeCard, useUnderWay } from '../components/ResumeCard'
import { SaveStatus } from '../components/Save'
import { Empty, Loaded, Menu, PageTitle, Panel } from '../components/ui'
import { formatRest } from '../lib/format'
import { followChange } from '../lib/linked'
import { asPlans } from '../lib/ownRoutine'
import { activeRoutines, groupByFolder, type RoutineGroup } from '../lib/routineFolders'
import { leastRecent, nextOfPhase } from '../lib/today'
import type {
  OwnRoutine,
  Plan,
  RoutineArchiveEntry,
  RoutineExercise,
  RoutineFolder,
  RoutinePlan,
  Session,
  WorkoutSummary,
} from '../lib/types'
import { type ApiState, useApi } from '../lib/useApi'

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
            <td className="num">{exercise.plannedSets}</td>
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
  const actions = (
    <>
      <Link className={next && !busy ? 'btn' : 'btn btn-ghost'} to={`/allenati/${routine.id}`}>
        <Play size={16} aria-hidden="true" />
        Inizia
      </Link>
      <Menu label="Altro">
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
    <details className="panel routine routine-closed">
      <summary>
        <h2>{title}</h2>
        <ChevronDown className="chevron" size={20} aria-hidden="true" />
      </summary>
      <div className="panel-actions">{actions}</div>
      <RoutineTable exercises={routine.exercises} />
    </details>
  )
}

/** A routine of Ghisa (ADR 0029): start, edit, delete. */
function OwnPanel({ routine, next }: { routine: RoutinePlan; next: boolean }) {
  const schedule = useApi<{ sessions: Session[] }>('/api/week/schedule')
  const planned = schedule.status === 'ok' && schedule.data?.sessions?.some((s) => s.routineId === routine.id)
  return (
    <RoutinePanel routine={routine} next={next}>
      <Link className="btn btn-ghost" to={`/schede/mie/${routine.id}`}>
        <Pencil size={16} aria-hidden="true" />
        Modifica scheda
      </Link>
      <ConfirmAction
        method="DELETE"
        path={`/api/own-routines/${routine.id}`}
        icon={Trash2}
        label="Elimina scheda"
        question={`Elimino «${routine.title ?? 'Senza nome'}» da Ghisa. Non si può recuperare.${
          planned ? ' È nel programma settimanale: esce dalla rotazione e le altre schede scalano.' : ''
        }`}
        confirm="Sì, eliminala"
        onDone={() => followChange({ kind: 'ROUTINE_DELETED', routineId: routine.id })}
      />
    </RoutinePanel>
  )
}

/** Own and Hevy routines in one section per folder name: Hevy's folders in Hevy's order, then the own ones, then no folder. */
function sections(hevy: RoutineGroup[], own: RoutineGroup[]) {
  const all = hevy.map((g) => ({ ...g, own: [] as RoutinePlan[] }))
  for (const group of own) {
    const same = all.find((g) => g.title.toLowerCase() === group.title.toLowerCase())
    if (same) same.own = [...same.own, ...group.routines]
    else all.push({ ...group, key: `own-${group.key}`, routines: [], own: group.routines })
  }
  const last = (g: { title: string }) => Number(g.title === 'Senza cartella')
  return all.sort((a, b) => last(a) - last(b))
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
  const [reload, setReload] = useState(0)
  const routines = useSettled(useApi<RoutinePlan[]>('/api/routines', reload))
  const folders = useSettled(useApi<RoutineFolder[]>('/api/routine-folders', reload))
  const archive = useSettled(useApi<RoutineArchiveEntry[]>('/api/routine-archive', reload))
  const planState = useSettled(useApi<Plan>('/api/plans/active', reload))
  const ownState = useSettled(useApi<OwnRoutine[]>('/api/own-routines', reload))
  const workouts = useApi<WorkoutSummary[]>('/api/workouts', reload)
  const own = ownState.status === 'ok' && Array.isArray(ownState.data) ? ownState.data : []
  const imported = new Set(own.map((r) => r.sourceHevyId))
  // No plan (404), an error or an unreadable answer: every active routine shows.
  const plan =
    planState.status === 'ok' && Array.isArray(planState.data.phases) ? planState : { status: 'none' as const }
  const known = folders.status === 'ok' && Array.isArray(folders.data) ? folders.data : []
  // A routine that Hevy has moved to its Archivio folder is not active any more: it lives on the Archivio page.
  // With a plan, only the routines of the phase being followed show, plus those that belong to no phase: the rest wait for their phase.
  const open = plan.status === 'ok' ? plan.data.phases.find((p) => p.state !== 'ENDED') : undefined
  const inAPhase = new Set(plan.status === 'ok' ? plan.data.phases.flatMap((p) => p.routineIds) : [])
  const followed = new Set(open?.routineIds ?? [])
  const visibleNow = (id: string) => plan.status !== 'ok' || followed.has(id) || !inAPhase.has(id)
  const entries = archive.status === 'ok' && Array.isArray(archive.data) ? archive.data : []
  const all = routines.status === 'ok' && Array.isArray(routines.data) ? routines.data : []
  const visible = activeRoutines(all, known, entries).filter((r) => visibleNow(r.id))
  // A copy waits only when its original belongs to another phase: archived or hidden, it still holds the user's changes.
  const mine = asPlans(own.filter((r) => r.sourceHevyId == null || visibleNow(r.sourceHevyId)))
  const shown = sections(
    groupByFolder(
      visible.filter((r) => !imported.has(r.id)),
      known,
    ),
    groupByFolder(mine.plans, mine.folders),
  )
  // What «Oggi» would start, at the top of the page: the followed phase's next routine, else the one done longest ago.
  const waiting = [ownState, routines, folders, archive, planState, workouts].some((s) => s.status === 'loading')
  const done = workouts.status === 'ok' && Array.isArray(workouts.data) ? workouts.data : []
  const next =
    open && open.routineIds.length > 0
      ? nextOfPhase(open, all, own, done)
      : leastRecent(
          shown.flatMap((g) => [...g.own, ...g.routines]),
          done,
        )
  // Its folder comes first, and it first in the folder.
  const isNext = (r: RoutinePlan) => r.id === next?.id
  const nextFirst = (list: RoutinePlan[]) => [...list].sort((a, b) => Number(isNext(b)) - Number(isNext(a)))
  const hasNext = (g: (typeof shown)[number]) => Number([...g.own, ...g.routines].some(isNext))
  const ordered = [...shown].sort((a, b) => hasNext(b) - hasNext(a))
  // With nothing to show, the only invitation is to make the first one.
  const first = !waiting && shown.length === 0 && routines.status === 'ok' && ownState.status === 'ok'
  return (
    <>
      <PageTitle
        title="Schede"
        subtitle={admin ? 'Le tue schede di Ghisa e quelle di Hevy non ancora importate' : 'Le tue schede di Ghisa'}
      />
      <SaveStatus saved={saved} />
      <ResumeCard />
      <div className="panel-actions">
        {!first && (
          <Link className="btn btn-ghost" to="/schede/mie/nuova">
            <Plus size={16} aria-hidden="true" />
            Nuova scheda
          </Link>
        )}
        {admin && (
          <Menu label="Altre azioni">
            <Link className="btn btn-ghost" to="/schede/programma">
              <Sparkles size={16} aria-hidden="true" />
              Crea più schede con Claude
            </Link>
            <Link className="btn btn-ghost" to="/schede/nuova">
              <Sparkles size={16} aria-hidden="true" />
              Una scheda con Claude
            </Link>
            <Link className="btn btn-ghost" to="/schede/archivio">
              <Archive size={16} aria-hidden="true" />
              Archivio
            </Link>
          </Menu>
        )}
      </div>
      {open && (
        <p className="mute">
          Piano «{plan.status === 'ok' ? plan.data.name : ''}»: ti mostro le schede della fase «{open.name}».{' '}
          {admin && ' Le altre fasi sono in Piano a fasi.'}
        </p>
      )}
      {ownState.status === 'error' && (
        <p className="state state-error" role="alert">
          Le tue schede non si leggono: {ownState.message}
        </p>
      )}
      {/* Wait for everything that decides what shows, or an imported routine would show twice, or come and go. */}
      {waiting ? (
        <Loaded state={{ status: 'loading' }}>{() => null}</Loaded>
      ) : (
        <>
          {routines.status === 'error' && <Loaded state={routines}>{() => null}</Loaded>}
          {shown.length === 0 && routines.status === 'ok' && (
            <Empty action={{ to: '/schede/mie/nuova', label: 'Crea la prima scheda' }}>
              {admin ? 'Nessuna scheda attiva. Quelle archiviate sono nell’Archivio.' : 'Non hai ancora schede.'}
            </Empty>
          )}
          {ordered.map((group) => (
            <section key={group.key} className="stack folder-group" aria-label={group.title}>
              <h2 className="folder-title">
                <Folder size={20} aria-hidden="true" />
                {group.title}
                <span className="mute">
                  {group.routines.length + group.own.length === 1
                    ? '1 scheda'
                    : `${group.routines.length + group.own.length} schede`}
                </span>
              </h2>
              {admin && /^\d+$/.test(group.key) && group.title.toLowerCase() !== 'archivio' && (
                <ArchiveAction
                  path={`/api/routine-folders/${group.key}/archive`}
                  count={group.routines.length}
                  label="Archivia la cartella"
                />
              )}
              {nextFirst(group.own).map((routine) => (
                <OwnPanel key={routine.id} routine={routine} next={isNext(routine)} />
              ))}
              {nextFirst(group.routines).map((routine) => (
                <RoutinePanel key={routine.id} routine={routine} next={isNext(routine)}>
                  <Link className="btn btn-ghost" to={`/schede/${routine.id}/modifica`}>
                    <Pencil size={16} aria-hidden="true" />
                    Modifica scheda
                  </Link>
                  <ConfirmAction
                    method="POST"
                    path={`/api/routines/${routine.id}/hide`}
                    icon={EyeOff}
                    label="Nascondi scheda"
                    onDone={() => setReload((n) => n + 1)}
                    question={`Nascondo «${routine.title ?? 'Senza nome'}» da Ghisa e ne tengo una copia nell'archivio. Su Hevy la scheda resta dov'è; dall'archivio la fai riapparire.`}
                    confirm="Sì, nascondila"
                  />
                </RoutinePanel>
              ))}
            </section>
          ))}
        </>
      )}
      <Panel title="Altre attività">
        <div className="form-actions">
          <Link className="btn btn-ghost" to="/corsa">
            <Footprints size={16} aria-hidden="true" />
            Corsa
          </Link>
          <Link className="btn btn-ghost" to="/mattino">
            <Sunrise size={16} aria-hidden="true" />
            Routine del mattino
          </Link>
        </div>
      </Panel>
    </>
  )
}
