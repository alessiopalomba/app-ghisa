import { DECIMAL } from '../../../shared/model/nutrition'

export function FoodNumberInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="field">
      {label}
      <input
        className="input"
        inputMode="decimal"
        pattern={DECIMAL}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}
