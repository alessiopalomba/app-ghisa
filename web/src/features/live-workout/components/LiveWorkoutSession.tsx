import { Flag, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMe } from '../../../shared/api/AuthGate'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { spokenName } from '../../../shared/format/exerciseNames'
import { dayKey } from '../../../shared/model/calendar'
import { reveal } from '../../../shared/model/reveal'
import { fieldsFor } from '../../../shared/model/routineEdit'
import {
  addExercise,
  addLiveSet,
  changeSet,
  countSets,
  type Finished,
  firstWeightAdvice,
  isInvalid,
  type LiveSet,
  type LiveWorkout,
  missingWeights,
  removeExercise,
  replaceExercise,
  startOf,
} from '../../../shared/model/workout'
import { keepGuides } from '../../../shared/offline/keepOffline'
import { finishWorkout, saveActive } from '../../../shared/offline/workoutStore'
import { GuideButton } from '../../../shared/ui/ExerciseGuide'
import { ExerciseName } from '../../../shared/ui/ExerciseName'
import { SetLine } from '../../../shared/ui/SetLine'
import { Panel } from '../../../shared/ui/ui'
import { useWakeLock } from '../hooks/useWakeLock'
import { ExerciseActions, Picker } from './LiveExerciseActions'
import { RestTimer } from './RestTimer'
import { markHowtoSeen, WorkoutIntro } from './WorkoutIntro'

const NOT_SAVED = 'Il telefono non riesce a salvare: libera spazio o esci dalla navigazione privata.'

const setId = (exercise: string, set: number) => `set-${exercise}-${set}`

const NAMED_SETS = 3

/** "Squat serie 1, Panca serie 2 e altre 4": enough to find them, short enough for the bottom bar. */
function listSets(sets: ReturnType<typeof missingWeights>) {
  const named = sets.slice(0, NAMED_SETS).map((s) => `${spokenName(s.title)} serie ${s.number}`)
  const more = sets.length - named.length
  return named.join(', ') + (more > 0 ? ` e altre ${more}` : '')
}

/** Centers a set in what is left between the header and the bottom bar, as tall as it is now. */
function centerBetweenBars(set: HTMLElement) {
  const edge = (selector: string, side: 'top' | 'bottom') => {
    const bar = document.querySelector<HTMLElement>(selector)
    return bar ? (Number.parseFloat(getComputedStyle(bar)[side]) || 0) + bar.offsetHeight : 0
  }
  set.style.scrollMarginTop = `${edge('.live-head', 'top')}px`
  set.style.scrollMarginBottom = `${edge('.live-bar', 'bottom')}px`
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  set.scrollIntoView?.({ block: 'center', behavior: still ? 'auto' : 'smooth' })
}

/** Brings the next set still to do into view: the first after the one just ticked, else the first left behind. */
function showNext(workout: LiveWorkout, i: number, j: number) {
  const all = workout.exercises.flatMap((e, x) => e.sets.map((set, y) => ({ x, y, set, id: setId(e.key, y) })))
  const from = all.findIndex((s) => s.x === i && s.y === j)
  const next = [...all.slice(from + 1), ...all.slice(0, from)].find((s) => !s.set.completedAt)
  if (!next) return
  // On the next frame: the tick has just put the rest timer in the bar.
  requestAnimationFrame(() => {
    const set = document.getElementById(next.id)
    if (set) centerBetweenBars(set)
  })
}

export function Live({ workout }: { workout: LiveWorkout }) {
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
  const leave = (finished?: Finished) => navigate('/', { replace: true, state: finished && { finished } })
  const finish = () => {
    if (!finishWorkout(workout, owner, new Date())) return setFailed(true)
    markHowtoSeen()
    leave({
      id: workout.id,
      title: workout.title,
      sets: done,
      exercises: workout.exercises.filter((e) => e.sets.some((s) => s.completedAt)).length,
      day: dayKey(new Date()),
    })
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
  const missing = missingWeights(workout)
  const question = [
    done < total && `Hai spuntato ${done} serie su ${total}: salvo solo quelle.`,
    missing.length > 0 && `Senza peso o con 0 kg: ${listSets(missing)}.`,
    'Termino?',
  ]
    .filter(Boolean)
    .join(' ')
  const finishButton =
    done > 0 && (done < total || missing.length > 0) && !wrong ? (
      <ConfirmAction
        label="Termina allenamento"
        icon={Flag}
        confirm="Sì, termina"
        safe
        action={finish}
        question={question}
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
      <WorkoutIntro
        seconds={workout.exercises.some((e) => fieldsFor(e.kind).duration)}
        metres={workout.exercises.some((e) => fieldsFor(e.kind).distance)}
      />
      {workout.exercises.map((exercise, i) => (
        <Panel
          key={exercise.key}
          title={<ExerciseName title={exercise.title} />}
          actions={<GuideButton id={exercise.templateId} title={exercise.title} />}
        >
          {!!exercise.notes?.length && <p className="mute live-notes">{exercise.notes.join('\n')}</p>}
          {firstWeightAdvice(exercise) && <p className="mute live-notes">{firstWeightAdvice(exercise)}</p>}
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
