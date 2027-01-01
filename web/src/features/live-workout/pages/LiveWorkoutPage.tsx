import { Flag, Plus, Repeat, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMe } from '../../../shared/api/AuthGate'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { HttpError, load, useApi } from '../../../shared/hooks/useApi'
import { toEdit } from '../../../shared/model/ownRoutine'
import { reveal } from '../../../shared/model/reveal'
import {
  addExercise,
  addLiveSet,
  changeSet,
  countSets,
  isInvalid,
  type LiveExercise,
  type LiveSet,
  type LiveWorkout,
  removeExercise,
  replaceExercise,
  startOf,
  startWorkout,
  withQueued,
} from '../../../shared/model/workout'
import { keepGuides } from '../../../shared/offline/keepOffline'
import {
  finishWorkout,
  isOwn,
  isUnderWay,
  readActive,
  readOutbox,
  saveActive,
  useActiveWorkout,
} from '../../../shared/offline/workoutStore'
import type { ExerciseTemplate, LastSets, OwnRoutine, RoutineEdit } from '../../../shared/types/types'
import { AddExercise } from '../../../shared/ui/AddExercise'
import { GuideButton } from '../../../shared/ui/ExerciseGuide'
import { ExerciseName } from '../../../shared/ui/ExerciseName'
import { SetLine } from '../../../shared/ui/SetLine'
import { ErrorState, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'
import { RestTimer } from '../components/RestTimer'
import { useWakeLock } from '../hooks/useWakeLock'

const NOT_SAVED = 'Il telefono non riesce a salvare: libera spazio o esci dalla navigazione privata.'

/** The catalogue, to add an exercise or to take the place of one. */
function Picker({
  label,
  action,
  onPick,
  onClose,
}: {
  label: string
  action: string
  onClose: () => void
  onPick: (template: ExerciseTemplate, lastSets: LastSets[]) => void
}) {
  const owner = useMe()?.email ?? null
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  const lastSets = useApi<LastSets[]>('/api/last-sets')
  return (
    <Loaded state={templates}>
      {(list) => (
        <AddExercise
          templates={list}
          label={label}
          action={action}
          onClose={onClose}
          onAdd={(template) =>
            onPick(
              template,
              withQueued(
                lastSets.status === 'ok' ? lastSets.data : [],
                readOutbox()
                  .filter((p) => p.owner === owner && !p.path)
                  .map((p) => p.body),
              ),
            )
          }
        />
      )}
    </Loaded>
  )
}

// Where the focus lands when a question takes the place of the buttons.
const focusOnShow = (button: HTMLButtonElement | null) => button?.focus()

/** Under each exercise: one more set, another exercise in its place, or none. Ticked sets are lost only after a yes. */
function ExerciseActions({
  exercise,
  onAddSet,
  onReplace,
  onRemove,
}: {
  exercise: LiveExercise
  onAddSet: () => void
  onReplace: (template: ExerciseTemplate, lastSets: LastSets[]) => void
  onRemove: () => void
}) {
  const [step, setStep] = useState<'idle' | 'replace' | 'askRemove'>('idle')
  // The exercise chosen while there are ticked sets: it waits for a yes.
  const [chosen, setChosen] = useState<[ExerciseTemplate, LastSets[]] | null>(null)
  const ticked = exercise.sets.some((s) => s.completedAt)
  // Set when a question is cancelled: its button comes back and takes the focus.
  const refocus = useRef(false)
  const replaceButton = useRef<HTMLButtonElement | null>(null)
  const close = () => {
    setChosen(null)
    setStep('idle')
  }
  const replace = (template: ExerciseTemplate, lastSets: LastSets[]) => {
    close()
    onReplace(template, lastSets)
  }
  if (chosen || step === 'askRemove') {
    return (
      <div className="live-ask">
        <p className="state" role="status">
          Le serie spuntate di questo esercizio verranno tolte.
        </p>
        <div className="form-actions">
          <button className="btn btn-danger" type="button" onClick={() => (chosen ? replace(...chosen) : onRemove())}>
            {chosen ? 'Sì, sostituiscilo' : 'Sì, toglilo'}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            ref={focusOnShow}
            onClick={() => {
              refocus.current = true
              close()
            }}
          >
            Annulla
          </button>
        </div>
      </div>
    )
  }
  return (
    <>
      <div className="live-actions">
        <button className="btn btn-ghost" type="button" onClick={onAddSet}>
          <Plus size={16} aria-hidden="true" />
          Aggiungi serie
        </button>
        <button
          ref={(button) => {
            replaceButton.current = button
            if (button && refocus.current) {
              refocus.current = false
              button.focus()
            }
          }}
          className="btn btn-ghost"
          type="button"
          aria-expanded={step === 'replace'}
          onClick={() => setStep(step === 'replace' ? 'idle' : 'replace')}
        >
          <Repeat size={16} aria-hidden="true" />
          Sostituisci esercizio
        </button>
        <button className="btn btn-ghost" type="button" onClick={() => (ticked ? setStep('askRemove') : onRemove())}>
          <Trash2 size={16} aria-hidden="true" />
          Togli esercizio
        </button>
      </div>
      {step === 'replace' && (
        <Picker
          label="Sostituisci con"
          action="Scegli"
          onClose={() => {
            setStep('idle')
            replaceButton.current?.focus()
          }}
          onPick={(template, lastSets) => (ticked ? setChosen([template, lastSets]) : replace(template, lastSets))}
        />
      )}
    </>
  )
}

const setId = (exercise: string, set: number) => `set-${exercise}-${set}`

/** Brings the next set still to do into view: the first after the one just ticked, else the first left behind. */
function showNext(workout: LiveWorkout, i: number, j: number) {
  const all = workout.exercises.flatMap((e, x) => e.sets.map((set, y) => ({ x, y, set, id: setId(e.key, y) })))
  const from = all.findIndex((s) => s.x === i && s.y === j)
  const next = [...all.slice(from + 1), ...all.slice(0, from)].find((s) => !s.set.completedAt)
  if (!next) return
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  document.getElementById(next.id)?.scrollIntoView?.({ block: 'center', behavior: still ? 'auto' : 'smooth' })
}

function Live({ workout }: { workout: LiveWorkout }) {
  const navigate = useNavigate()
  const owner = useMe()?.email ?? null
  const [failed, setFailed] = useState(false)
  const [adding, setAdding] = useState(false)
  const keep = (next: LiveWorkout) => setFailed(!saveActive(next))
  const addButton = useRef<HTMLButtonElement>(null)
  // The exercise just added or put in the place of another, to show once it is on screen.
  const arrived = useRef<number | null>(null)
  useEffect(() => {
    if (arrived.current === null) return
    const added = workout.exercises[arrived.current]
    reveal(added && document.getElementById(setId(added.key, 0))?.closest('.panel'))
    arrived.current = null
  })
  useWakeLock()
  // «Come si fa» of these exercises must open without network too, also after one is added or replaced.
  const ids = workout.exercises.map((e) => e.templateId).join()
  useEffect(() => {
    void keepGuides(ids.split(','))
  }, [ids])
  const { done, total } = countSets(workout)
  const leave = () => navigate('/', { replace: true })
  const finish = () => {
    if (finishWorkout(workout, owner, new Date())) leave()
    else setFailed(true)
  }
  const start = startOf(workout)
  const started = start
    ? `Iniziato alle ${start.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} · `
    : ''
  const wrong = workout.exercises.some((e) => e.sets.some((s) => s.completedAt && isInvalid(s)))
  const complete = workout.exercises.filter((e) => e.sets.length > 0 && e.sets.every((s) => s.completedAt)).length
  const change = (i: number, j: number, changes: Partial<LiveSet>) => {
    keep(changeSet(workout, i, j, changes))
    if (changes.completedAt) showNext(workout, i, j)
  }
  const finishButton =
    done > 0 && done < total && !wrong ? (
      <ConfirmAction
        label="Termina allenamento"
        icon={Flag}
        confirm="Sì, termina"
        action={finish}
        question={`Hai spuntato ${done} serie su ${total}: salvo solo quelle. Termino?`}
      />
    ) : (
      <button className="btn" type="button" disabled={done === 0 || wrong} onClick={finish}>
        <Flag size={16} aria-hidden="true" />
        Termina allenamento
      </button>
    )
  return (
    <>
      <header className="live-head">
        <h1>{workout.title}</h1>
        <p>
          <strong>
            {complete} di {workout.exercises.length} esercizi
          </strong>
          {` · ${done} di ${total} serie`}
        </p>
        <p className="mute">
          {started}
          {failed ? 'Non salvato' : 'Salvato sul telefono a ogni tocco'}
        </p>
      </header>
      {failed && (
        <p className="state state-error" role="alert">
          {NOT_SAVED}
        </p>
      )}
      {workout.exercises.map((exercise, i) => (
        <Panel
          key={exercise.key}
          title={<ExerciseName title={exercise.title} />}
          actions={<GuideButton id={exercise.templateId} title={exercise.title} />}
        >
          {!!exercise.notes?.length && <p className="mute live-notes">{exercise.notes.join('\n')}</p>}
          <ul className="live-sets">
            {exercise.sets.map((set, j) => (
              <SetLine
                key={j}
                id={setId(exercise.key, j)}
                number={j + 1}
                set={set}
                kind={exercise.kind}
                onChange={(changes) => change(i, j, changes)}
              />
            ))}
          </ul>
          <ExerciseActions
            exercise={exercise}
            onAddSet={() => keep(addLiveSet(workout, i))}
            onRemove={() => keep(removeExercise(workout, i))}
            onReplace={(template, lastSets) => {
              arrived.current = i
              keep(replaceExercise(workout, i, template, lastSets))
            }}
          />
        </Panel>
      ))}
      <button
        ref={addButton}
        className="btn btn-ghost"
        type="button"
        aria-expanded={adding}
        onClick={() => setAdding(true)}
      >
        <Plus size={16} aria-hidden="true" />
        Aggiungi esercizio
      </button>
      {adding && (
        <Picker
          label="Aggiungi un esercizio"
          action="Aggiungi"
          onClose={() => {
            setAdding(false)
            addButton.current?.focus()
          }}
          onPick={(template, lastSets) => {
            arrived.current = workout.exercises.length
            keep(addExercise(workout, template, lastSets))
          }}
        />
      )}
      {done === 0 && <p className="mute">Spunta almeno una serie per terminare.</p>}
      <p className="mute fineprint">Entra nel diario quando tocchi «Termina allenamento».</p>
      <div className="save-bar live-bar">
        {workout.restUntil != null && (
          <RestTimer until={workout.restUntil} onChange={(restUntil) => keep({ ...workout, restUntil })} />
        )}
        {wrong && <p className="state state-error">Correggi i valori segnalati prima di terminare.</p>}
        {finishButton}
      </div>
      <ConfirmAction
        label="Scarta allenamento"
        icon={Trash2}
        confirm="Sì, scartalo"
        question="Butto via questo allenamento. Non si può recuperare."
        action={() => {
          saveActive(null)
          leave()
        }}
      />
    </>
  )
}

/** Reads the routine and last time's sets afresh (the phone's copy only without network), then starts. */
function Start({ routineId }: { routineId: string }) {
  const owner = useMe()?.email ?? null
  const [error, setError] = useState<{ title: string; message: string } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const fail = (message: string, title = 'Allenamento non avviato') => setError({ title, message })
  useEffect(() => {
    let cancelled = false
    // An own routine wins, also when asked by the id of the Hevy one it was copied from.
    const routine = load<OwnRoutine[]>('/api/own-routines')
      .catch(() => [])
      .then((own) => {
        const mine = Array.isArray(own)
          ? (own.find((r) => r.id === routineId) ?? own.find((r) => r.sourceHevyId === routineId))
          : undefined
        return mine ? toEdit(mine) : load<RoutineEdit>(`/api/routines/${encodeURIComponent(routineId)}`)
      })
    Promise.all([routine, load<ExerciseTemplate[]>('/api/exercise-templates'), load<LastSets[]>('/api/last-sets')])
      .then(([routine, templates, lastSets]) => {
        if (cancelled || readActive()) return
        const workout = startWorkout(
          routine,
          templates,
          withQueued(
            lastSets,
            readOutbox()
              .filter((p) => p.owner === owner && !p.path)
              .map((p) => p.body),
          ),
          crypto.randomUUID(),
        )
        if (!saveActive({ ...workout, owner })) fail(NOT_SAVED)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        if (!(e instanceof HttpError)) fail('Ghisa non risponde e sul telefono non c’è una copia di questa scheda.')
        else if (e.status !== 404) fail(e.message)
        else fail('Forse è stata eliminata, o il link è sbagliato.', 'Scheda non trovata')
      })
    return () => {
      cancelled = true
    }
  }, [routineId, owner, attempt])
  return error ? (
    <ErrorState
      title={error.title}
      message={error.message}
      back={{ to: '/schede', label: 'Torna alle schede' }}
      onRetry={() => {
        setError(null)
        setAttempt((n) => n + 1)
      }}
    />
  ) : (
    <p className="state" role="status">
      Preparo l&apos;allenamento…
    </p>
  )
}

export function LiveWorkoutPage() {
  const { routineId = '' } = useParams()
  const owner = useMe()?.email ?? null
  const active = useActiveWorkout()
  const shown = useRef(false) // once a workout was on screen, its disappearing (ended here or in another tab) starts nothing
  const [ready, setReady] = useState(false)
  useEffect(() => {
    // Opened with nothing ticked: make it again, with today's numbers.
    const kept = readActive()
    if (kept && !isUnderWay(kept)) saveActive(null)
    setReady(true)
  }, [])
  if (!ready) return null
  if (!active) {
    if (!shown.current) return <Start routineId={routineId} />
    return (
      <>
        <p className="state" role="status">
          Questo allenamento è stato chiuso.
        </p>
        <Link className="btn" to="/">
          Torna a Oggi
        </Link>
      </>
    )
  }
  if (!isOwn(active, owner)) {
    return (
      <>
        <p className="state" role="status">
          Su questo telefono c&apos;è un allenamento iniziato da un altro account. Per tenerlo, esci e accedi con
          quell&apos;account.
        </p>
        <ConfirmAction
          label="Scartalo e inizia il tuo"
          icon={Trash2}
          confirm="Sì, scartalo"
          action={() => {
            shown.current = false
            saveActive(null)
          }}
          question="Butto via l'allenamento dell'altro account. Non si può recuperare."
        />
      </>
    )
  }
  if (active.routineId !== routineId) {
    return (
      <>
        <PageTitle title="Allenamento in corso" subtitle={`Hai già iniziato «${active.title}»`} />
        <Link className="btn" to={`/allenati/${active.routineId}`}>
          Riprendi
        </Link>
        <ConfirmAction
          label="Scartalo e inizia questo"
          icon={Trash2}
          confirm="Sì, scartalo"
          action={() => {
            saveActive(null)
          }}
          question={`Butto via «${active.title}». Non si può recuperare.`}
        />
      </>
    )
  }
  shown.current = true
  return <Live key={active.id} workout={active} />
}
