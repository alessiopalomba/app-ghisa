import { Check, ChevronDown, Flag, Plus, Repeat, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMe } from '../components/AuthGate'
import { ConfirmAction } from '../components/ConfirmAction'
import { GuideButton } from '../components/ExerciseGuide'
import { ExerciseName } from '../components/ExerciseName'
import { RestTimer } from '../components/RestTimer'
import { ErrorState, Loaded, PageTitle, Panel } from '../components/ui'
import { formatNumber } from '../lib/format'
import { keepGuides } from '../lib/keepOffline'
import { toEdit } from '../lib/ownRoutine'
import { reveal } from '../lib/reveal'
import { fieldsFor, SET_TYPES } from '../lib/routineEdit'
import type { ExerciseTemplate, LastSets, OwnRoutine, RoutineEdit } from '../lib/types'
import { HttpError, load, useApi } from '../lib/useApi'
import { useWakeLock } from '../lib/useWakeLock'
import {
  addExercise,
  addLiveSet,
  changeSet,
  countSets,
  isInvalid,
  type LiveExercise,
  type LiveSet,
  type LiveWorkout,
  readValue,
  removeExercise,
  replaceExercise,
  startOf,
  startWorkout,
  type Values,
  withQueued,
} from '../lib/workout'
import {
  finishWorkout,
  isOwn,
  isUnderWay,
  readActive,
  readOutbox,
  saveActive,
  useActiveWorkout,
} from '../lib/workoutStore'
import { AddExercise } from './AddExercise'

const NOT_SAVED = 'Il telefono non riesce a salvare: libera spazio o esci dalla navigazione privata.'

const FIELDS = [
  { key: 'weightKg', field: 'weight', unit: 'kg', label: 'peso (kg)', mode: 'decimal' },
  { key: 'reps', field: 'reps', unit: 'rip.', label: 'ripetizioni', mode: 'numeric' },
  { key: 'durationSeconds', field: 'duration', unit: 's', label: 'durata (s)', mode: 'numeric' },
  { key: 'distanceMeters', field: 'distance', unit: 'm', label: 'distanza (m)', mode: 'decimal' },
] as const

const previousText = (previous: Values) =>
  FIELDS.flatMap(({ key, unit }) => (previous[key] == null ? [] : [`${formatNumber(previous[key])} ${unit}`])).join(
    ' · ',
  )

const shownNumber = (value: number | null) => String(value ?? '').replace('.', ',')

/** An error that appears under the fixed bar is brought out from there (styles.css gives the margins). */
const inView = (error: HTMLElement | null) => error?.scrollIntoView?.({ block: 'nearest' })

/** 1 to 10 in half points: the backend takes any number in that range. */
const RPE = Array.from({ length: 19 }, (_, i) => 1 + i / 2)

/** One set. With `onRemove` it belongs to a finished workout: a button takes it away, there is no tick and no "last time". */
export function SetLine({
  number,
  set,
  kind,
  onChange,
  onRemove,
  id,
}: {
  id?: string
  number: number
  set: LiveSet
  kind: string | undefined
  onChange: (changes: Partial<LiveSet>) => void
  onRemove?: () => void
}) {
  const shown = fieldsFor(kind)
  const done = !onRemove && set.completedAt != null
  const name = `Serie ${number}`
  const invalid = isInvalid(set)
  return (
    <li className="live-set" id={id} data-done={done || undefined}>
      <details className="live-more">
        <summary className="live-before">
          <span>
            <strong>{name}</strong>
            {set.type !== 'normal' && ` · ${SET_TYPES[set.type] ?? set.type}`}
            {set.rpe != null && ` · RPE ${shownNumber(set.rpe)}`}
          </span>
          <ChevronDown size={16} aria-hidden="true" />
          {!onRemove && (
            <span className="mute">
              {set.target && `obiettivo ${set.target} rip. · `}
              {set.previous ? `prima ${previousText(set.previous)}` : 'nessun precedente'}
            </span>
          )}
        </summary>
        <div className="live-extra">
          <label>
            Tipo
            <select
              className="input"
              aria-label={`${name}: tipo`}
              value={set.type}
              onChange={(e) => onChange({ type: e.target.value })}
            >
              {Object.entries(SET_TYPES).map(([type, label]) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            RPE (facoltativo)
            <select
              className="input"
              aria-label={`${name}: RPE`}
              value={set.rpe ?? ''}
              onChange={(e) => onChange({ rpe: e.target.value === '' ? null : Number(e.target.value) })}
            >
              <option value="">–</option>
              {(set.rpe == null || RPE.includes(set.rpe) ? RPE : [...RPE, set.rpe]).map((rpe) => (
                <option key={rpe} value={rpe}>
                  {shownNumber(rpe)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </details>
      <div className="live-values">
        {FIELDS.filter(({ field }) => shown[field]).map(({ key, unit, label, mode }) => (
          <label className="live-value" key={key}>
            {/* Uncontrolled, so "62," can be typed; on leaving it shows what was kept. */}
            <input
              className="input"
              type="text"
              inputMode={mode}
              aria-label={`${name}: ${label}`}
              defaultValue={set.typed?.[key] ?? shownNumber(set[key])}
              aria-invalid={set.typed?.[key] != null}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const { value, error } = readValue(key, e.target.value)
                onChange({ [key]: value, typed: { ...set.typed, [key]: error ? e.target.value : undefined } })
              }}
              onBlur={(e) => {
                if (set.typed?.[key] == null) e.target.value = shownNumber(set[key])
              }}
            />
            <span aria-hidden="true">{unit}</span>
          </label>
        ))}
        {onRemove ? (
          <button className="live-tick" type="button" aria-label={`${name}: togli`} onClick={onRemove}>
            <Trash2 size={24} aria-hidden="true" />
          </button>
        ) : (
          <button
            className="live-tick"
            type="button"
            aria-pressed={done}
            aria-label={`${name} fatta`}
            disabled={invalid && !done}
            onClick={() => onChange({ completedAt: done ? null : new Date().toISOString() })}
          >
            <Check size={28} aria-hidden="true" />
          </button>
        )}
      </div>
      {FIELDS.filter(({ key }) => set.typed?.[key] != null).map(({ key, label }) => (
        <p className="live-error" role="alert" key={key} ref={inView}>
          {name}, {label}: scrivi {readValue(key, set.typed![key]!).error}.
        </p>
      ))}
    </li>
  )
}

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
