import { useState } from 'react'
import { SaveBar } from '../components/Save'
import { sendJson } from '../lib/api'
import { INJURY_KINDS, INJURY_STATUSES, MUSCLE_KEYS, muscleLabel } from '../lib/labels'
import type { EstimateSource, Injury, InjuryInput, InjuryKind, InjuryStatus } from '../lib/types'
import { useUnsaved } from '../lib/unsaved'

export const todayIso = (): string => {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** What the form sends. A number typed by hand counts as the doctor's; an untouched Claude estimate stays Claude's. */
export function buildInput(
  form: {
    bodyArea: string
    kind: InjuryKind
    status: InjuryStatus
    muscleGroups: string[]
    description: string
    currentCondition: string
    startedOn: string
    days: string
  },
  initial: Injury | null,
): InjuryInput {
  const days = form.days.trim() === '' ? null : Number(form.days)
  const untouched = initial != null && days === initial.estimatedRecoveryDays
  const source: EstimateSource | null = days == null ? null : untouched ? initial.estimateSource : 'DOCTOR'
  return {
    bodyArea: form.bodyArea.trim(),
    kind: form.kind,
    status: form.status,
    muscleGroups: form.muscleGroups,
    description: form.description.trim() || null,
    currentCondition: form.currentCondition.trim() || null,
    startedOn: form.startedOn,
    estimatedRecoveryDays: days,
    estimateSource: source,
  }
}

export function InjuryForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial: Injury | null
  onSaved: () => void
  onCancel: () => void
}) {
  const [bodyArea, setBodyArea] = useState(initial?.bodyArea ?? '')
  const [kind, setKind] = useState<InjuryKind>(initial?.kind ?? 'MUSCLE')
  const [status, setStatus] = useState<InjuryStatus>(initial?.status ?? 'ACTIVE')
  const [muscleGroups, setMuscleGroups] = useState<string[]>(initial?.muscleGroups ?? [])
  const [description, setDescription] = useState(initial?.description ?? '')
  const [currentCondition, setCurrentCondition] = useState(initial?.currentCondition ?? '')
  const [startedOn, setStartedOn] = useState(initial?.startedOn ?? todayIso())
  const [days, setDays] = useState(initial?.estimatedRecoveryDays == null ? '' : String(initial.estimatedRecoveryDays))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const typed = JSON.stringify([bodyArea, kind, status, muscleGroups, description, currentCondition, startedOn, days])
  const [opened] = useState(typed)
  const dirty = typed !== opened
  useUnsaved(dirty)

  const toggle = (key: string) =>
    setMuscleGroups((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]))

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const input = buildInput(
      { bodyArea, kind, status, muscleGroups, description, currentCondition, startedOn, days },
      initial,
    )
    sendJson(initial ? 'PUT' : 'POST', initial ? `/api/injuries/${initial.id}` : '/api/injuries', input)
      .then(onSaved)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setSaving(false))
  }

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        Zona del corpo
        <input
          className="input"
          value={bodyArea}
          maxLength={80}
          required
          placeholder="es. spalla destra"
          onChange={(e) => setBodyArea(e.target.value)}
        />
      </label>
      <div className="form-row">
        <label className="field">
          Tipo
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as InjuryKind)}>
            {Object.entries(INJURY_KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Stato
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as InjuryStatus)}>
            {Object.entries(INJURY_STATUSES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Dal giorno
          <input
            className="input"
            type="date"
            value={startedOn}
            max={todayIso()}
            required
            onChange={(e) => setStartedOn(e.target.value)}
          />
        </label>
      </div>
      <fieldset className="field">
        <legend>Muscoli coinvolti</legend>
        <div className="chips">
          {MUSCLE_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              className="chip"
              aria-pressed={muscleGroups.includes(key)}
              onClick={() => toggle(key)}
            >
              {muscleLabel(key)}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="field">
        Cos'è successo
        <textarea
          className="input"
          rows={2}
          value={description}
          maxLength={1000}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <label className="field">
        Come stai ora
        <textarea
          className="input"
          rows={2}
          value={currentCondition}
          maxLength={1000}
          onChange={(e) => setCurrentCondition(e.target.value)}
        />
      </label>
      <label className="field">
        Giorni di recupero previsti
        <input
          className="input"
          type="number"
          min={1}
          max={730}
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />
        <span className="mute fineprint">
          Lascia vuoto finché non lo sai. Un numero scritto qui a mano conta come stima del medico: il grado e i tempi
          li stabilisce lui, io non faccio diagnosi.
        </span>
      </label>
      <SaveBar dirty={dirty} saving={saving} error={error}>
        <button className="btn" type="submit" disabled={saving}>
          {initial ? "Salva l'infortunio" : 'Aggiungi infortunio'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>
          Annulla
        </button>
      </SaveBar>
    </form>
  )
}
