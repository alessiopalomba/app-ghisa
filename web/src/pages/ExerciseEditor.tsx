import { ArrowDown, ArrowUp, ChevronDown, Plus, Repeat, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ExerciseName } from '../components/ExerciseName'
import {
  addSet,
  emptySet,
  exerciseErrors,
  fieldsFor,
  limitError,
  parseNumber,
  removeAt,
  replaceAt,
} from '../lib/routineEdit'
import type { ExerciseTemplate, RoutineEditExercise } from '../lib/types'
import { AddExercise } from './AddExercise'
import { SetRow } from './SetRow'

/** One exercise of the routine: rest, superset, notes (one per line) and its sets. */
export function ExerciseEditor({
  exercise,
  position,
  template,
  open,
  onToggle,
  first,
  last,
  replaceWith,
  onChange,
  onMove,
  onRemove,
}: {
  exercise: RoutineEditExercise
  position: number
  template: ExerciseTemplate | undefined
  open: boolean
  onToggle: () => void
  first: boolean
  last: boolean
  onChange: (exercise: RoutineEditExercise) => void
  onMove: (by: -1 | 1) => void
  onRemove: () => void
  /** Given for own routines: the exercise can be replaced, and what only Hevy has (superset, rep range) is not shown. */
  replaceWith?: ExerciseTemplate[]
}) {
  const [replacing, setReplacing] = useState(false)
  const own = replaceWith != null
  // Same number and type of sets, reps and rest; loads and notes belonged to the other exercise.
  const replace = (next: ExerciseTemplate) => {
    setReplacing(false)
    const usesReps = fieldsFor(next.type).reps
    onChange({
      ...exercise,
      templateId: next.id,
      title: next.title,
      notes: [],
      sets: exercise.sets.map((s) => ({ ...emptySet(s.type), reps: usesReps ? s.reps : null })),
    })
  }
  const name = exercise.title ?? exercise.templateId
  const fields = fieldsFor(template?.type)
  const columns = [fields.weight && 'Kg', fields.reps && 'Rip.', fields.duration && 'Sec.', fields.distance && 'Metri']
  // A value to correct keeps its exercise open.
  // Opened for good: it must not fold while the field is emptied to write it again.
  const errors = exerciseErrors(exercise)
  const wrong = errors.length > 0
  const shown = open || wrong
  useEffect(() => {
    if (wrong && !open) onToggle()
  }, [wrong, open])
  return (
    <section className="exercise-editor" aria-label={name}>
      <div className="panel-head">
        <h3>
          <button className="ex-toggle" type="button" aria-expanded={shown} onClick={onToggle}>
            <span className="ex-index" aria-hidden="true">
              {position}
            </span>
            <span className="ex-title">
              <ExerciseName title={name} />
              <small className="mute">{exercise.sets.length} serie</small>
            </span>
            <ChevronDown className="chevron" size={20} aria-hidden="true" />
          </button>
        </h3>
        <span className="row-actions">
          <button
            className="btn btn-ghost btn-icon"
            type="button"
            aria-label={`Sposta su ${name}`}
            disabled={first}
            onClick={() => onMove(-1)}
          >
            <ArrowUp size={16} aria-hidden="true" />
          </button>
          <button
            className="btn btn-ghost btn-icon"
            type="button"
            aria-label={`Sposta giù ${name}`}
            disabled={last}
            onClick={() => onMove(1)}
          >
            <ArrowDown size={16} aria-hidden="true" />
          </button>
          {own && (
            <button
              className="btn btn-ghost btn-icon"
              type="button"
              aria-label={`Sostituisci ${name}`}
              aria-expanded={replacing}
              onClick={() => setReplacing(!replacing)}
            >
              <Repeat size={16} aria-hidden="true" />
            </button>
          )}
          <button className="btn btn-ghost btn-icon" type="button" aria-label={`Rimuovi ${name}`} onClick={onRemove}>
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </span>
      </div>
      {replacing && replaceWith && (
        <AddExercise templates={replaceWith} label="Sostituisci con" action="Scegli" onAdd={replace} />
      )}
      <div className="stack" hidden={!shown}>
        <div className="form-row">
          <label className="field">
            Recupero (secondi)
            <input
              className="input"
              type="number"
              min={0}
              max={3600}
              value={exercise.restSeconds ?? ''}
              aria-invalid={limitError('restSeconds', exercise.restSeconds) != null}
              onChange={(e) => onChange({ ...exercise, restSeconds: parseNumber(e.target.value) })}
            />
          </label>
          {!own && (
            <label className="field">
              Superserie (numero del gruppo)
              <input
                className="input"
                type="number"
                min={0}
                max={30}
                value={exercise.supersetId ?? ''}
                aria-invalid={limitError('supersetId', exercise.supersetId) != null}
                onChange={(e) => onChange({ ...exercise, supersetId: parseNumber(e.target.value) })}
              />
            </label>
          )}
        </div>
        <label className="field">
          Note (una per riga)
          <textarea
            className="input"
            rows={2}
            value={exercise.notes.join('\n')}
            maxLength={own ? 1000 : undefined}
            onChange={(e) => onChange({ ...exercise, notes: e.target.value.split('\n') })}
          />
        </label>
        <div className="set-head" aria-hidden="true">
          <span>Tipo</span>
          <span>{columns.filter(Boolean).join(' × ')}</span>
        </div>
        <ul className="set-lines">
          {exercise.sets.map((set, i) => (
            <SetRow
              key={i}
              index={i}
              set={set}
              exerciseType={template?.type}
              noRange={own}
              onChange={(next) => onChange({ ...exercise, sets: replaceAt(exercise.sets, i, next) })}
              onRemove={() => onChange({ ...exercise, sets: removeAt(exercise.sets, i) })}
            />
          ))}
        </ul>
        {errors.map((error) => (
          <p className="live-error" role="alert" key={error}>
            {error}
          </p>
        ))}
        <button className="btn btn-ghost" type="button" onClick={() => onChange(addSet(exercise))}>
          <Plus size={16} aria-hidden="true" />
          Aggiungi serie
        </button>
      </div>
    </section>
  )
}
