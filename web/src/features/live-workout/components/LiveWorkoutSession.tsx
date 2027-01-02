import { Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMe } from '../../../shared/api/AuthGate'
import { dayKey } from '../../../shared/model/calendar'
import { reveal } from '../../../shared/model/reveal'
import { fieldsFor } from '../../../shared/model/routineEdit'
import {
  addExercise,
  addLiveSet,
  changeSet,
  countSets,
  type Finished,
  isInvalid,
  type LiveSet,
  type LiveWorkout,
  missingWeights,
  removeExercise,
  replaceExercise,
} from '../../../shared/model/workout'
import { keepGuides } from '../../../shared/offline/keepOffline'
import { finishWorkout, saveActive, saveFinished } from '../../../shared/offline/workoutStore'
import { useWakeLock } from '../hooks/useWakeLock'
import { listSets, setId, showNext } from '../model/liveWorkoutView'
import { Picker } from './LiveExerciseActions'
import { LiveWorkoutExercises } from './LiveWorkoutExercises'
import { LiveWorkoutFinishBar } from './LiveWorkoutFinishBar'
import { LiveWorkoutHeader } from './LiveWorkoutHeader'
import { markHowtoSeen, WorkoutIntro } from './WorkoutIntro'

const NOT_SAVED = 'Il telefono non riesce a salvare: libera spazio o esci dalla navigazione privata.'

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
  const leave = (finished?: Finished, saved?: boolean) =>
    navigate('/', { replace: true, state: finished && { finished, owner, saved } })
  const finish = () => {
    const now = new Date()
    // Not queued: the workout stays on screen, nothing is thrown away.
    if (!finishWorkout(workout, owner, now)) return setFailed(true)
    const finished = {
      id: workout.id,
      title: workout.title,
      sets: done,
      exercises: workout.exercises.filter((e) => e.sets.some((s) => s.completedAt)).length,
      day: dayKey(now),
    }
    const saved = saveFinished(finished, owner)
    markHowtoSeen()
    leave(finished, saved)
  }
  const wrong = workout.exercises.some((e) => e.sets.some((s) => s.completedAt && isInvalid(s)))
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
  return (
    <>
      <LiveWorkoutHeader workout={workout} done={done} total={total} failed={failed} />
      {failed && (
        <p className="state state-error" role="alert">
          {NOT_SAVED}
        </p>
      )}
      <WorkoutIntro
        seconds={workout.exercises.some((e) => fieldsFor(e.kind).duration)}
        metres={workout.exercises.some((e) => fieldsFor(e.kind).distance)}
      />
      <LiveWorkoutExercises
        workout={workout}
        onChange={change}
        onAddSet={(i) => keep(addLiveSet(workout, i))}
        onRemove={(i) => keep(removeExercise(workout, i))}
        onReplace={(i, template, lastSets) => {
          arrived.current = i
          keep(replaceExercise(workout, i, template, lastSets))
        }}
      />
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
      <LiveWorkoutFinishBar
        workout={workout}
        done={done}
        total={total}
        wrong={wrong}
        question={question}
        onKeep={keep}
        onFinish={finish}
        onLeave={leave}
      />
    </>
  )
}
