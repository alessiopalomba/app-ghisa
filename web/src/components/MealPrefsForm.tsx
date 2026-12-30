import { useState } from 'react'
import { sendJson } from '../lib/api'
import { hasDraft, useDraft } from '../lib/nutrition'
import type { MealPrefs } from '../lib/types'
import { useUnsaved } from '../lib/unsaved'
import { useApi } from '../lib/useApi'
import { ReadView, SaveStatus } from './Save'
import { Loaded } from './ui'

export const PREFS = '/api/meal-coach/preferences'

interface Form {
  allergies: string
  avoid: string
  minutes: string
  onRequestOnly: boolean
}

/** Allergies, foods to avoid, time to cook and whether to suggest only on request. Typed text stays until saved. */
export function MealPrefsForm({ saved, onSaved }: { saved: MealPrefs | null; onSaved?: (saved: MealPrefs) => void }) {
  const [draft, keep, clear] = useDraft<Form | null>('meal-prefs', null)
  const [sent, setSent] = useState<Form | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const stored: Form = sent ?? {
    allergies: saved?.allergies ?? '',
    avoid: saved?.avoid ?? '',
    minutes: String(saved?.cookingMinutes ?? 30),
    onRequestOnly: saved?.onRequestOnly ?? false,
  }
  const form = draft ?? stored
  const dirty = draft != null && JSON.stringify(draft) !== JSON.stringify(stored)
  useUnsaved(dirty, saving)
  const set = (over: Partial<Form>) => {
    setDone(false)
    setError(null)
    keep({ ...form, ...over })
  }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const body: MealPrefs = {
      allergies: form.allergies.trim(),
      avoid: form.avoid.trim(),
      cookingMinutes: Number(form.minutes),
      onRequestOnly: form.onRequestOnly,
    }
    sendJson('PUT', PREFS, body)
      .then(() => {
        setSent(form)
        clear()
        setDone(true)
        onSaved?.(body)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setSaving(false))
  }
  const text = (key: 'allergies' | 'avoid', label: string, hint: string) => (
    <label className="field">
      {label}
      <textarea
        className="input"
        rows={2}
        maxLength={500}
        placeholder={hint}
        value={form[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </label>
  )
  return (
    <form className="form" onSubmit={submit}>
      {text('allergies', 'Allergie e intolleranze (separate da virgole)', 'es. arachidi, lattosio')}
      {text('avoid', 'Cibi da evitare', 'es. fegato, cipolla cruda')}
      <label className="field">
        Minuti per cucinare
        <input
          className="input"
          type="number"
          inputMode="numeric"
          min={5}
          max={180}
          required
          value={form.minutes}
          onChange={(e) => set({ minutes: e.target.value })}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={form.onRequestOnly}
          onChange={(e) => set({ onRequestOnly: e.target.checked })}
        />
        Suggerisci solo quando lo chiedo
      </label>
      <SaveStatus saving={saving} error={error} saved={done && 'Preferenze salvate.'} />
      <div className="form-actions">
        <button className="btn" type="submit" disabled={saving}>
          Salva le preferenze
        </button>
      </div>
    </form>
  )
}

/** Read, or the form: empty until answered once, then behind «Modifica», like the rest of the profile. */
function Saved({ saved }: { saved: MealPrefs | null }) {
  const [editing, setEditing] = useState(() => !saved || hasDraft('meal-prefs'))
  const [latest, setLatest] = useState<MealPrefs | null>(null)
  const current = latest ?? saved
  if (!editing && current)
    return (
      <ReadView
        onEdit={() => setEditing(true)}
        items={[
          ['Allergie e intolleranze', current.allergies || 'nessuna'],
          ['Cibi da evitare', current.avoid || 'nessuno'],
          ['Minuti per cucinare', String(current.cookingMinutes)],
          ['Suggerimenti', current.onRequestOnly ? 'solo quando li chiedo' : "all'ora dei pasti"],
        ]}
      />
    )
  return (
    <MealPrefsForm
      saved={current}
      onSaved={(answer) => {
        setLatest(answer)
        setEditing(false)
      }}
    />
  )
}

export function MealPrefsSection() {
  const prefs = useApi<{ preferences?: MealPrefs | null }>(PREFS)
  return (
    <Loaded state={prefs}>
      {(data) => (data.preferences === undefined ? null : <Saved saved={data.preferences} />)}
    </Loaded>
  )
}
