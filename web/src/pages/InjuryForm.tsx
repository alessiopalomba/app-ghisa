import { useState } from 'react'
import { reveal, SaveBar, StaleDraft } from '../components/Save'
import { sendJson } from '../lib/api'
import { INJURY_KINDS, INJURY_STATUSES, MUSCLE_KEYS, muscleLabel } from '../lib/labels'
import { followChange } from '../lib/linked'
import { useDraft } from '../lib/nutrition'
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
  const opened = {
    bodyArea: initial?.bodyArea ?? '',
    kind: initial?.kind ?? ('MUSCLE' as InjuryKind),
    status: initial?.status ?? ('ACTIVE' as InjuryStatus),
    muscleGroups: initial?.muscleGroups ?? [],
    description: initial?.description ?? '',
    currentCondition: initial?.currentCondition ?? '',
    startedOn: initial?.startedOn ?? todayIso(),
    days: initial?.estimatedRecoveryDays == null ? '' : String(initial.estimatedRecoveryDays),
  }
  const base = JSON.stringify(opened)
  // What is typed stays on the phone until saved or cancelled; one draft for each injury.
  const [draft, setDraft, clear] = useDraft<{ form: typeof opened; base: string } | null>(
    `injury.${initial?.id ?? 'new'}`,
    null,
  )
  const form = draft?.form ?? opened
  const { bodyArea, kind, status, muscleGroups, description, currentCondition, startedOn, days } = form
  const dirty = JSON.stringify(form) !== base
  // A new injury has nothing on the server that could have changed.
  const stale = initial != null && dirty && draft != null && draft.base !== base
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Leaving after being asked throws the draft away, or the next visit would open it again.
  useUnsaved(dirty, saving, clear)

  const set = (patch: Partial<typeof opened>) => {
    const next = { ...form, ...patch }
    if (JSON.stringify(next) === base) clear()
    else setDraft({ form: next, base: draft?.base ?? base })
  }
  const toggle = (key: string) =>
    set({
      muscleGroups: muscleGroups.includes(key) ? muscleGroups.filter((k) => k !== key) : [...muscleGroups, key],
    })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const input = buildInput(
      { bodyArea, kind, status, muscleGroups, description, currentCondition, startedOn, days },
      initial,
    )
    sendJson<Injury>(initial ? 'PUT' : 'POST', initial ? `/api/injuries/${initial.id}` : '/api/injuries', input)
      .then((answer) => {
        const id = initial?.id ?? answer?.id
        if (id)
          followChange({
            kind: 'INJURY',
            injuryId: id,
            injuryStatus: initial?.status ?? null,
            injuryMuscles: initial?.muscleGroups ?? null,
          })
        clear()
        onSaved()
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setSaving(false))
  }

  return (
    <form className="form reveal" ref={reveal} onSubmit={submit}>
      {stale && <StaleDraft onDrop={() => clear()} onKeep={() => setDraft({ form, base })} />}
      <label className="field">
        Zona del corpo
        <input
          className="input"
          value={bodyArea}
          maxLength={80}
          required
          placeholder="es. spalla destra"
          onChange={(e) => set({ bodyArea: e.target.value })}
        />
      </label>
      <div className="form-row">
        <label className="field">
          Tipo
          <select className="input" value={kind} onChange={(e) => set({ kind: e.target.value as InjuryKind })}>
            {Object.entries(INJURY_KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Stato
          <select className="input" value={status} onChange={(e) => set({ status: e.target.value as InjuryStatus })}>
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
            onChange={(e) => set({ startedOn: e.target.value })}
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
          onChange={(e) => set({ description: e.target.value })}
        />
      </label>
      <label className="field">
        Come stai ora
        <textarea
          className="input"
          rows={2}
          value={currentCondition}
          maxLength={1000}
          onChange={(e) => set({ currentCondition: e.target.value })}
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
          onChange={(e) => set({ days: e.target.value })}
        />
        <span className="mute fineprint">
          Lascia vuoto finché non lo sai. Un numero scritto qui a mano conta come stima del medico: il grado e i tempi
          li stabilisce lui, io non faccio diagnosi.
        </span>
      </label>
      <SaveBar dirty={dirty} saving={saving} error={error}>
        <button className="btn" type="submit" disabled={saving || stale}>
          {initial ? "Salva l'infortunio" : 'Aggiungi infortunio'}
        </button>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            clear()
            onCancel()
          }}
        >
          Annulla
        </button>
      </SaveBar>
    </form>
  )
}
