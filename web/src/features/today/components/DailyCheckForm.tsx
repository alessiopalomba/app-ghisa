import { useState } from 'react'
import { NOT_KEPT } from '../../../shared/ui/TodayPlan'
import { SCALES, type Values } from '../model/dailyCheck'

export function Form({
  initial,
  save,
  cancel,
}: {
  initial: Values | undefined
  save: (values: Values) => boolean
  cancel: (() => void) | undefined
}) {
  const [values, setValues] = useState<Partial<Values>>(initial ?? {})
  const [error, setError] = useState<string | null>(null)
  const [noteOpen, setNoteOpen] = useState(Boolean(initial?.note))
  return (
    <form
      className="stack check-form"
      onSubmit={(e) => {
        e.preventDefault()
        const { sleep, energy, soreness } = values
        if (!sleep || !energy || !soreness) return setError('Scegli un voto per tutte e tre le righe.')
        if (!save({ sleep, energy, soreness, note: values.note?.trim() || null })) setError(NOT_KEPT)
      }}
    >
      {SCALES.map((scale) => (
        <fieldset className="field check-field" key={scale.key}>
          <legend>
            <span>{scale.label}</span>
            <span className="check-extremes mute fineprint">
              <span>1 {scale.low}</span>
              <span>5 {scale.high}</span>
            </span>
          </legend>
          <div className="check-scale">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                className="chip"
                type="button"
                aria-label={`${scale.label}: ${n} su 5`}
                aria-pressed={values[scale.key] === n}
                onClick={() => {
                  setError(null)
                  setValues({ ...values, [scale.key]: n })
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      {noteOpen ? (
        <label className="field">
          Nota (facoltativa)
          <input
            className="input"
            maxLength={500}
            value={values.note ?? ''}
            onChange={(e) => setValues({ ...values, note: e.target.value })}
          />
        </label>
      ) : (
        <button className="btn btn-ghost check-add-note" type="button" onClick={() => setNoteOpen(true)}>
          Aggiungi nota
        </button>
      )}
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button className="btn" type="submit">
          Salva
        </button>
        {cancel && (
          <button className="btn btn-ghost" type="button" onClick={cancel}>
            Annulla
          </button>
        )}
      </div>
    </form>
  )
}
