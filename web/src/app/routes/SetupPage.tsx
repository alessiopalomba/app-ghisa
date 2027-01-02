import { CalendarCheck, ChevronDown, ChevronLeft, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { NutritionGoalPage } from '../../features/nutrition/pages/NutritionGoalPage'
import { Interview } from '../../features/onboarding/components/Interview'
import { DayTimes } from '../../features/profile/components/DayTimes'
import { NEEDED, ProfileSection } from '../../features/profile/pages/ProfilePage'
import { PrepareAll } from '../../features/routines/components/PrepareAll'
import { SupplementsPage } from '../../features/supplements/pages/SupplementsPage'
import { MorningPage } from '../../features/week/pages/MorningPage'
import { WeekPage } from '../../features/week/pages/WeekPage'
import { useIsAdmin } from '../../shared/api/AuthGate'
import { sendJson } from '../../shared/api/api'
import { SaveStatus } from '../../shared/feedback/Save'
import { confirmLeave } from '../../shared/hooks/unsaved'
import { useApi } from '../../shared/hooks/useApi'
import { isOptional, readFlag, STEP_KEY, STEPS, type StepId, useSetup, writeFlag } from '../../shared/model/setup'
import { hhmm, zoned } from '../../shared/model/week'
import type { Profile } from '../../shared/types/profile'
import type { Morning, Session, DayTimes as Times } from '../../shared/types/types'
import { HevyActions } from '../../shared/ui/HevyActions'
import { Loaded, Panel } from '../../shared/ui/ui'

type Needed = keyof typeof NEEDED

function ProfileStep() {
  const profile = useApi<Profile>('/api/profile')
  return (
    <Panel>
      <Loaded state={profile}>
        {(data) => (
          <ProfileSection initial={data} guided open={Object.keys(NEEDED).some((key) => data[key as Needed] == null)} />
        )}
      </Loaded>
    </Panel>
  )
}

/** One button prepares everything; making a routine by hand stays one link away. */
function TrainingStep() {
  const admin = useIsAdmin()
  const navigate = useNavigate()
  const routines = useApi<unknown[]>('/api/own-routines')
  const count = routines.status === 'ok' && Array.isArray(routines.data) ? routines.data.length : 0
  // Back from «Salva scheda»: it says so, and what to do next.
  const saved = (useLocation().state as { saved?: string } | null)?.saved
  return (
    <>
      {saved && (
        <p className="state state-ok" role="status">
          {saved} Ora mettila in un giorno, qui sotto in «Giorni e orari».
        </p>
      )}
      <PrepareAll
        routines={count}
        manual={
          <Link className="link prepare-link" to="/schede/mie/nuova" state={{ back: '/guida/allenamento' }}>
            <Plus size={16} aria-hidden="true" />
            Crea una scheda a mano
          </Link>
        }
        onSaved={(program) =>
          navigate('/guida/orari', {
            replace: true,
            state: {
              prepared: `Programma «${program.title}» salvato: ${program.count} schede${program.calendar ? ', già in calendario' : ''}.`,
            },
          })
        }
      >
        <p className="mute">Una scheda è l'elenco degli esercizi, delle serie e delle ripetizioni di un allenamento.</p>
        {admin && (
          <details>
            <summary>
              Hai già Hevy?
              <ChevronDown className="chevron" size={16} aria-hidden="true" />
            </summary>
            <HevyActions />
          </details>
        )}
        {count > 0 && (
          <>
            <h2 className="setup-part">Giorni e orari</h2>
            <WeekPage />
          </>
        )}
      </PrepareAll>
    </>
  )
}

/** The routine shows on «Oggi» only when it is in the week: one tap, at the wake-up time. */
function MorningInToday() {
  const times = useApi<Times>('/api/day-times')
  const morning = useApi<Morning>('/api/week/morning')
  const schedule = useApi<{ sessions: Session[] }>('/api/week/schedule')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const wake = times.status === 'ok' ? times.data.wakeTime : null
  const sessions = schedule.status === 'ok' ? schedule.data.sessions : null
  if (!wake || !sessions || morning.status !== 'ok' || !morning.data.exercises?.length) return null
  if (sessions.some((s) => s.kind === 'MORNING'))
    return <p className="state state-ok">La routine del mattino è già in «Oggi».</p>
  const add = () => {
    setBusy(true)
    setError(null)
    const session: Session = {
      id: crypto.randomUUID(),
      weekday: null,
      time: hhmm(wake),
      kind: 'MORNING',
      routineId: null,
      runKind: null,
      durationSeconds: null,
      distanceMeters: null,
      notes: null,
    }
    sendJson('PUT', zoned('/api/week/schedule'), { sessions: [...sessions, session] })
      .catch((e: unknown) => setError(e instanceof Error ? `Non salvato. ${e.message}` : 'Non salvato.'))
      .finally(() => setBusy(false))
  }
  return (
    <div className="stack">
      <button className="btn btn-ghost" type="button" disabled={busy} onClick={add}>
        <CalendarCheck size={16} aria-hidden="true" />
        Metti la routine del mattino in «Oggi» alle {hhmm(wake)}
      </button>
      <SaveStatus saving={busy} error={error} />
    </div>
  )
}

const CONTENT: Record<StepId, () => React.ReactNode> = {
  coach: Interview,
  profilo: ProfileStep,
  obiettivo: NutritionGoalPage,
  allenamento: TrainingStep,
  mattino: MorningPage,
  orari: () => (
    <>
      <Panel>
        <DayTimes open />
      </Panel>
      <MorningInToday />
    </>
  ),
  integratori: SupplementsPage,
}

/** The end: what is still missing, and on to «Oggi». */
function Finished() {
  const { status } = useSetup()
  return (
    <>
      <h1>Ci sei</h1>
      {/* Nothing is said before the data are here. */}
      {!status ? null : status.missing.length > 0 ? (
        <>
          <p>Puoi già usare Ghisa. Quando vuoi, da Profilo completi quello che manca:</p>
          <ul className="plain-list">
            {status.missing.map((step) => (
              <li key={step.id}>
                <Link className="link" to={`/guida/${step.id}`}>
                  {step.title}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Ghisa ha quello che le serve. Ogni dato si cambia quando vuoi, nel suo posto.</p>
      )}
      <Link className="btn" to="/">
        Vai a Oggi
      </Link>
    </>
  )
}

/** The guided setup (ADR 0034): the whole screen, one topic for each step, every one of them can be skipped. */
export function SetupPage() {
  const { passo } = useParams()
  const navigate = useNavigate()
  const { status, loading } = useSetup()
  const top = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const { search, state } = useLocation()
  const erased = new URLSearchParams(search).has('azzerato')
  const index = STEPS.findIndex((s) => s.id === passo)
  const step = STEPS[index]
  useEffect(() => {
    if (passo !== 'fine' && index < 0) return
    writeFlag(STEP_KEY, passo === 'fine' ? 'done' : passo!)
    top.current?.scrollIntoView?.({ block: 'start' })
    // A new step: said by the screen reader, and where the keyboard goes on from.
    title.current?.focus({ preventScroll: true })
  }, [passo, index])

  if (passo === 'fine')
    return (
      <div className="setup-body stack" ref={top}>
        <Finished />
      </div>
    )
  if (!step) {
    // Where one stopped; else the first thing missing.
    const stopped = STEPS.find((s) => s.id === readFlag(STEP_KEY))
    if (!stopped && loading) return <p className="state">Carico…</p>
    const to = stopped ?? STEPS.find((s) => !status?.done[s.id]) ?? STEPS[0]
    return <Navigate to={`/guida/${to.id}${search}`} replace />
  }

  // The interview has its own questions, progress and buttons.
  if (step.id === 'coach')
    return (
      <div className="setup-body" ref={top}>
        {erased && (
          <p className="state state-ok" role="status">
            Tutti i dati sono stati cancellati.
          </p>
        )}
        <Interview />
      </div>
    )

  const go = (to: string) => {
    if (confirmLeave()) navigate(`/guida/${to}`, { replace: true })
  }
  const done = status?.done[step.id] ?? false
  const next: string = STEPS[index + 1]?.id ?? 'fine'
  const Content = CONTENT[step.id]
  return (
    <>
      <div className="setup-head" ref={top}>
        <div className="setup-bar">
          <span className="mute">
            Passo {index + 1} di {STEPS.length}
            {isOptional(step) && ', facoltativo'}
          </span>
          <Link className="link" to="/">
            Esci dalla guida
          </Link>
        </div>
        <nav className="setup-progress" aria-label="Passi">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-current={i === index ? 'step' : undefined}
              aria-label={`Passo ${i + 1}: ${s.title}${status?.done[s.id] ? ', fatto' : ''}`}
              data-done={status?.done[s.id] || undefined}
              onClick={() => go(s.id)}
            />
          ))}
        </nav>
        {erased && (
          <p className="state state-ok" role="status">
            Tutti i dati sono stati cancellati.
          </p>
        )}
        {(state as { answered?: boolean } | null)?.answered && (
          <p className="state state-ok" role="status">
            Risposte salvate.
          </p>
        )}
        {(state as { prepared?: string } | null)?.prepared && (
          <p className="state state-ok" role="status">
            {(state as { prepared: string }).prepared}
          </p>
        )}
        <h1 ref={title} tabIndex={-1}>
          {step.title}
        </h1>
        <p>{step.why}</p>
        {index === 1 && <p className="mute">Puoi saltare ogni passo e riprendere quando vuoi.</p>}
      </div>
      <div className="setup-body stack" key={step.id}>
        <Content />
      </div>
      <div className="setup-nav">
        {index > 0 && (
          <button className="btn btn-ghost" type="button" onClick={() => go(STEPS[index - 1].id)}>
            <ChevronLeft size={16} aria-hidden="true" />
            Indietro
          </button>
        )}
        <button className={done ? 'btn' : 'btn btn-ghost'} type="button" onClick={() => go(next)}>
          {done ? (next === 'fine' ? 'Fine' : 'Avanti') : 'Salta per ora'}
        </button>
      </div>
    </>
  )
}
