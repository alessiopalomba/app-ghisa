import { Check, ChevronDown, Trash2 } from 'lucide-react'
import { formatNumber } from '../format/format'
import { fieldsFor, SET_TYPES } from '../model/routineEdit'
import { isInvalid, type LiveSet, readValue, type Values } from '../model/workout'

const FIELDS = [
  { key: 'weightKg', field: 'weight', unit: 'kg', label: 'peso (kg)', mode: 'decimal' },
  { key: 'reps', field: 'reps', unit: 'rip.', label: 'ripetizioni', mode: 'numeric' },
  { key: 'durationSeconds', field: 'duration', unit: 's', label: 'durata (s)', mode: 'numeric' },
  { key: 'distanceMeters', field: 'distance', unit: 'm', label: 'distanza (m)', mode: 'decimal' },
] as const

const previousText = (previous: Values) =>
  FIELDS.flatMap(({ key }) => (previous[key] == null ? [] : [formatNumber(previous[key])])).join(' × ')

const shownNumber = (value: number | null) => String(value ?? '').replace('.', ',')

/** An error that appears under the fixed bar is brought out from there (shared/shared.css gives the margins). */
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
              {[set.target && `obiettivo ${set.target} rip.`, set.previous && previousText(set.previous)]
                .filter(Boolean)
                .join(' · ')}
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
            <span className={onRemove ? undefined : 'sr-only'} aria-hidden="true">
              {unit}
            </span>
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
