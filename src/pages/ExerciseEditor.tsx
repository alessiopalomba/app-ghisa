import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { addSet, parseNumber, removeAt, replaceAt } from '../lib/routineEdit'
import type { ExerciseTemplate, RoutineEditExercise } from '../lib/types'
import { SetRow } from './SetRow'
import { ExerciseName } from '../components/ExerciseName'

/** One exercise of the routine: rest, superset, notes (one per line) and its sets. */
export function ExerciseEditor({ exercise, position, template, first, last, onChange, onMove, onRemove }: {
  exercise: RoutineEditExercise; position: number; template: ExerciseTemplate | undefined; first: boolean; last: boolean
  onChange: (exercise: RoutineEditExercise) => void; onMove: (by: -1 | 1) => void; onRemove: () => void
}) {
  const name = exercise.title ?? exercise.templateId
  return (
    <section className="exercise-editor" aria-label={name}>
      <div className="panel-head">
        <h3><span className="ex-index" aria-hidden="true">{position}</span><ExerciseName title={name} /></h3>
        <span className="row-actions">
          <button className="btn btn-ghost btn-icon" type="button" aria-label={`Sposta su ${name}`} disabled={first} onClick={() => onMove(-1)}>
            <ArrowUp size={16} aria-hidden="true" />
          </button>
          <button className="btn btn-ghost btn-icon" type="button" aria-label={`Sposta giù ${name}`} disabled={last} onClick={() => onMove(1)}>
            <ArrowDown size={16} aria-hidden="true" />
          </button>
          <button className="btn btn-ghost btn-icon" type="button" aria-label={`Rimuovi ${name}`} onClick={onRemove}>
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </span>
      </div>
      <div className="form-row">
        <label className="field">Recupero (secondi)
          <input className="input" type="number" min={0} max={3600} value={exercise.restSeconds ?? ''}
            onChange={(e) => onChange({ ...exercise, restSeconds: parseNumber(e.target.value) })} />
        </label>
        <label className="field">Superserie (numero del gruppo)
          <input className="input" type="number" min={0} max={30} value={exercise.supersetId ?? ''}
            onChange={(e) => onChange({ ...exercise, supersetId: parseNumber(e.target.value) })} />
        </label>
      </div>
      <label className="field">Note (una per riga)
        <textarea className="input" rows={2} value={exercise.notes.join('\n')}
          onChange={(e) => onChange({ ...exercise, notes: e.target.value.split('\n') })} />
      </label>
      <div className="table-scroll">
        <table className="table">
          <thead><tr><th>#</th><th>Tipo</th><th>Kg</th><th>Rip.</th><th>Fascia rip.</th><th>Sec.</th><th>Metri</th><th /></tr></thead>
          <tbody>
            {exercise.sets.map((set, i) => (
              <SetRow key={i} index={i} set={set} exerciseType={template?.type}
                onChange={(next) => onChange({ ...exercise, sets: replaceAt(exercise.sets, i, next) })}
                onRemove={() => onChange({ ...exercise, sets: removeAt(exercise.sets, i) })} />
            ))}
          </tbody>
        </table>
      </div>
      <button className="btn btn-ghost" type="button" onClick={() => onChange(addSet(exercise))}>
        <Plus size={16} aria-hidden="true" />Aggiungi serie
      </button>
    </section>
  )
}
