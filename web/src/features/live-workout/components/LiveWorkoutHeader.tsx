import { type LiveWorkout, startOf } from '../../../shared/model/workout'

export function LiveWorkoutHeader({
  workout,
  done,
  total,
  failed,
}: {
  workout: LiveWorkout
  done: number
  total: number
  failed: boolean
}) {
  const start = startOf(workout)
  const started = start
    ? `Iniziato alle ${start.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} · `
    : ''
  const complete = workout.exercises.filter((e) => e.sets.length > 0 && e.sets.every((s) => s.completedAt)).length
  return (
    <header className="live-head">
      <h1>{workout.title}</h1>
      <p>
        <strong>
          {complete} di {workout.exercises.length} esercizi
        </strong>
        {` · ${done} di ${total} serie`}
      </p>
      <p className="mute live-saved">
        {started}
        {failed ? 'Non salvato' : 'Salvato sul telefono a ogni tocco'}
      </p>
    </header>
  )
}
