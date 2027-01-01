import { ChevronDown } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { type Choice, excess, limitOf, NONE } from '../../../shared/model/interview'

export const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item]

export function Pick({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  )
}

/** What is not needed at first: folded, open if something is already there. */
export function Fold({ label, filled = false, children }: { label: string; filled?: boolean; children: ReactNode }) {
  const [open] = useState(filled)
  return (
    <details open={open}>
      <summary>
        {label}
        <ChevronDown className="chevron" size={16} aria-hidden="true" />
      </summary>
      <div className="stack">{children}</div>
    </details>
  )
}

/** Free text folded away; the counter shows only near the longest length. */
export function OwnWords({
  label,
  value,
  onChange,
  max,
  summary = 'Aggiungi con parole tue',
}: {
  label: string
  value: string
  onChange: (next: string) => void
  max: number
  summary?: string
}) {
  return (
    <Fold label={summary} filled={value !== ''}>
      <label className="field">
        {label}
        <textarea className="input" rows={2} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
      {value.length >= max * 0.8 && (
        <span className="mute fineprint">
          {value.length} di {max} caratteri
        </span>
      )}
    </Fold>
  )
}

/** Large choices and, under them, the user's own words. */
export function Choices({
  legend,
  options,
  value,
  onChange,
  single = false,
  other,
  field,
}: {
  legend: string
  options: readonly string[]
  value: Choice
  onChange: (next: Choice) => void
  single?: boolean
  other?: string
  field: Parameters<typeof excess>[0]
}) {
  const press = (option: string) => {
    let picked = toggle(value.picked, option)
    if (picked.includes(option)) picked = single || option === NONE ? [option] : picked.filter((o) => o !== NONE)
    onChange({ ...value, picked })
  }
  const chosen = value.picked.join(', ').length
  const room = Math.max(0, limitOf(field) - (chosen && chosen + 2))
  const over = excess(field, value)
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="chips">
        {options.map((option) => (
          <Pick key={option} pressed={value.picked.includes(option)} onClick={() => press(option)}>
            {option}
          </Pick>
        ))}
      </div>
      {other && (
        <OwnWords
          label={other}
          max={room}
          value={value.other}
          onChange={(text) => onChange({ ...value, other: text })}
        />
      )}
      {over > 0 && (
        <p className="state state-error" role="alert">
          Testo troppo lungo: togli {over} caratteri, oppure una scelta.
        </p>
      )}
    </fieldset>
  )
}
