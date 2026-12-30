import { Trash2 } from 'lucide-react'
import { fieldsFor, parseNumber, SET_TYPES } from '../lib/routineEdit'
import type { RoutineEditSet } from '../lib/types'

function NumberInput({
  label,
  value,
  step,
  onChange,
}: {
  label: string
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
  noRange,
  onChange,
  onRemove,
}: {
  index: number
  set: RoutineEditSet
  exerciseType: string | undefined
  noRange?: boolean
  onChange: (set: RoutineEditSet) => void
  onRemove: () => void
}) {
  const fields = fieldsFor(exerciseType)
  const name = `Serie ${index + 1}`
  const patch = (changes: Partial<RoutineEditSet>) => onChange({ ...set, ...changes })
  return (
    <tr>
      <td>{index + 1}</td>
      <td>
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
      </td>
      <td>
        {fields.weight && (
          <NumberInput label={`${name}: peso (kg)`} value={set.weightKg} onChange={(weightKg) => patch({ weightKg })} />
        )}
      </td>
      <td>
        {fields.reps && (
          <NumberInput label={`${name}: ripetizioni`} value={set.reps} step="1" onChange={(reps) => patch({ reps })} />
        )}
      </td>
      {!noRange && (
        <td>
          {fields.reps && (
            <span className="range">
              <NumberInput
                label={`${name}: ripetizioni da`}
                value={set.repRangeStart}
                step="1"
                onChange={(repRangeStart) => patch({ repRangeStart })}
              />
              <span aria-hidden="true">–</span>
              <NumberInput
                label={`${name}: ripetizioni a`}
                value={set.repRangeEnd}
                step="1"
                onChange={(repRangeEnd) => patch({ repRangeEnd })}
              />
            </span>
          )}
        </td>
      )}
      <td>
        {fields.duration && (
          <NumberInput
            label={`${name}: durata (s)`}
            value={set.durationSeconds}
            step="1"
            onChange={(durationSeconds) => patch({ durationSeconds })}
          />
        )}
      </td>
      <td>
        {fields.distance && (
          <NumberInput
            label={`${name}: distanza (m)`}
            value={set.distanceMeters}
            onChange={(distanceMeters) => patch({ distanceMeters })}
          />
        )}
      </td>
      <td>
        <button className="btn btn-ghost btn-icon" type="button" aria-label={`Rimuovi ${name}`} onClick={onRemove}>
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </td>
    </tr>
  )
}
