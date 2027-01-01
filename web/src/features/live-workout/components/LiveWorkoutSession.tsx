import { Flag, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMe } from '../../../shared/api/AuthGate'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { reveal } from '../../../shared/model/reveal'
import {
  addExercise,
  addLiveSet,
  changeSet,
  countMissingWeights,
  countSets,
  firstWeightAdvice,
  isInvalid,
  type LiveSet,
  type LiveWorkout,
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
import { WorkoutIntro } from './WorkoutIntro'

const NOT_SAVED = 'Il telefono non riesce a salvare: libera spazio o esci dalla navigazione privata.'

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
  const missing = countMissingWeights(workout)
  const question = [
    done < total && `Hai spuntato ${done} serie su ${total}: salvo solo quelle.`,
    missing > 0 && `Serie spuntate senza peso o con 0 kg: ${missing}.`,
    'Termino?',
  ]
    .filter(Boolean)
    .join(' ')
  const finishButton =
    done > 0 && (done < total || missing > 0) && !wrong ? (
      <ConfirmAction
        label="Termina allenamento"
        icon={Flag}
        confirm="Sì, termina"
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
      <WorkoutIntro workoutId={workout.id} started={done > 0} />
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
