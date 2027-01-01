import { Trash2 } from 'lucide-react'
import { Fragment } from 'react'
import { fieldsFor, type Limited, limitError, parseNumber, SET_TYPES } from '../../../shared/model/routineEdit'
import type { RoutineEditSet } from '../../../shared/types/types'

function NumberInput({
  label,
  value,
  step,
  field,
  onChange,
  placeholder,
  invalid,
}: {
  placeholder?: string
  /** Wrong for a reason the field alone cannot tell. */
  invalid?: boolean
  label: string
  field: Limited
  value: number | null
  step?: string
  onChange: (value: number | null) => void
}) {
  return (
    <input
      className="input input-num"
      type="number"
      min={0}
      step={step ?? 'any'}
      aria-label={label}
      aria-invalid={invalid || limitError(field, value) != null}
      placeholder={placeholder}
      value={value ?? ''}
      onChange={(e) => onChange(parseNumber(e.target.value))}
    />
  )
}

/** One set: the numbers shown depend on what the exercise logs (weight and reps, time, distance...). */
export function SetRow({
  index,
  set,
  exerciseType,
  onChange,
  onRemove,
}: {
  index: number
  set: RoutineEditSet
  exerciseType: string | undefined
  onChange: (set: RoutineEditSet) => void
  onRemove: () => void
}) {
  const fields = fieldsFor(exerciseType)
  const name = `Serie ${index + 1}`
  const patch = (changes: Partial<RoutineEditSet>) => onChange({ ...set, ...changes })
  const shown = [
    fields.weight && (
      <NumberInput
        field="weightKg"
        label={`${name}: peso (kg)`}
        value={set.weightKg}
        onChange={(weightKg) => patch({ weightKg })}
      />
    ),
    // Two numbers for a range: the iPhone's number pad has no «-».
    fields.reps && (
      <span className="rep-range">
        <NumberInput
          field="reps"
          label={`${name}: ripetizioni`}
          value={set.reps}
          step="1"
          onChange={(reps) => patch({ reps })}
        />
        <span aria-hidden="true">-</span>
        <NumberInput
          field="reps"
          label={`${name}: ripetizioni massime (facoltative)`}
          value={set.repRangeEnd ?? null}
          step="1"
          placeholder="max"
          invalid={set.repRangeEnd != null && (set.reps == null || set.repRangeEnd < set.reps)}
          onChange={(repRangeEnd) => patch({ repRangeEnd })}
        />
      </span>
    ),
    fields.duration && (
      <NumberInput
        field="durationSeconds"
        label={`${name}: durata (s)`}
        value={set.durationSeconds}
        step="1"
        onChange={(durationSeconds) => patch({ durationSeconds })}
      />
    ),
    fields.distance && (
      <NumberInput
        field="distanceMeters"
        label={`${name}: distanza (m)`}
        value={set.distanceMeters}
        onChange={(distanceMeters) => patch({ distanceMeters })}
      />
    ),
  ].filter(Boolean)
  return (
    <li className="set-line">
      <select
        className="input"
        aria-label={`${name}: tipo`}
        value={set.type}
        onChange={(e) => patch({ type: e.target.value })}
      >
        {Object.entries(SET_TYPES).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <span className="set-values">
        {shown.map((input, i) => (
          <Fragment key={i}>
            {i > 0 && <span aria-hidden="true">×</span>}
            {input}
          </Fragment>
        ))}
      </span>
      <button className="btn btn-ghost btn-icon" type="button" aria-label={`Rimuovi ${name}`} onClick={onRemove}>
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </li>
  )
}
