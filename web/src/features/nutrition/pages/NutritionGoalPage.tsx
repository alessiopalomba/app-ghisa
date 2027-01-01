import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { ReadView, reveal, SaveBar, SaveStatus, StaleDraft } from '../../../shared/feedback/Save'
import { formatInteger } from '../../../shared/format/format'
import { useUnsaved } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { dietFor } from '../../../shared/model/interview'
import { followChange } from '../../../shared/model/linked'
import {
  DECIMAL,
  type GoalInput,
  type GoalType,
  type GoalView,
  INTEGER,
  MACROS,
  parseNumber,
  useDraft,
} from '../../../shared/model/nutrition'
import type { Profile } from '../../../shared/types/profile'
import type { LinkedRequest } from '../../../shared/types/types'
import { Guidance } from '../../../shared/ui/Guidance'
import { Chips, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'

const GOALS: { value: GoalType; label: string }[] = [
  { value: 'CUT', label: 'Definizione' },
  { value: 'MAINTAIN', label: 'Mantenimento' },
  { value: 'BULK', label: 'Massa' },
]

const ACTIVITY: [number, string][] = [
  [1.2, 'Quasi fermo'],
  [1.375, 'Poco attivo (1-3 allenamenti)'],
  [1.55, 'Attivo (3-5 allenamenti)'],
  [1.725, 'Molto attivo (6-7 allenamenti)'],
  [1.9, 'Lavoro fisico e allenamenti'],
]

const MISSING: Record<string, string> = {
  goal: "l'obiettivo",
  activityFactor: 'quanto ti muovi',
  weightKg: 'il peso',
  sex: 'il sesso (uomo o donna, per la formula)',
  birthYear: "l'anno di nascita",
  heightCm: "l'altezza",
}
const IN_PROFILE = ['sex', 'birthYear', 'heightCm']

const MANUAL = [
  { key: 'manualKcal', label: 'Calorie' },
  { key: 'manualProtein', label: 'Proteine (g)' },
  { key: 'manualCarbs', label: 'Carboidrati (g)' },
  { key: 'manualFat', label: 'Grassi (g)' },
] as const

type Form = Record<'goal' | 'activityFactor' | 'weightKg' | (typeof MANUAL)[number]['key'], string>

function toForm(goal: GoalInput | null): Form {
  const text = (value: number | null | undefined) => (value == null ? '' : String(value))
  return {
    goal: goal?.goal ?? '',
    activityFactor: text(goal?.activityFactor), // With the comma: "72.125" would be read back as thousands.
    weightKg: text(goal?.weightKg).replace('.', ','),
    manualKcal: text(goal?.manualKcal),
    manualProtein: text(goal?.manualProtein),
    manualCarbs: text(goal?.manualCarbs),
    manualFat: text(goal?.manualFat),
  }
}

function GoalForm({ saved, suggested }: { saved: GoalInput | null; suggested: GoalType | '' }) {
  // What is typed stays on the phone with the data it started from.
  const [kept, keep, clear] = useDraft<{ form: Form; base: string } | Form | null>('goal', null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const admin = useIsAdmin()
  // Just after a save from here `saved` is still the old one: what was written wins until new data arrives.
  const [written, setWritten] = useState<{ over: GoalInput | null; goal: GoalInput | null } | null>(null)
  const last = written && written.over === saved ? written.goal : saved
  const stored = toForm(last)
  const base = JSON.stringify(stored)
  // A draft of the earlier version has no base: the user says which wins.
  const draft = kept && ('form' in kept ? kept : { form: kept, base: '' })
  const proposed = stored.goal ? '' : suggested
  const start = proposed ? { ...stored, goal: proposed } : stored
  const form = draft?.form ?? start
  const dirty = (Object.keys(start) as (keyof Form)[]).some((key) => form[key] !== start[key])
  const stale = dirty && draft != null && draft.base !== base
  // Nothing saved yet, or a draft left from before: straight to the form.
  const [editing, setEditing] = useState(saved == null || dirty)
  // In the guide «Salta per ora» looks like giving up: it asks. Elsewhere the draft waits in silence.
  const guided = useLocation().pathname.startsWith('/guida')
  useUnsaved(guided && editing && dirty, busy)
  const set = (over: Partial<Form>) => {
    setError(null)
    setDone(false)
    keep({ form: { ...form, ...over }, base: draft?.base ?? base })
  }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.goal) return setError('Scegli un obiettivo.')
    setBusy(true)
    setError(null)
    const body = {
      goal: form.goal,
      activityFactor: Number(form.activityFactor),
      weightKg: parseNumber(form.weightKg),
      ...Object.fromEntries(MANUAL.map(({ key }) => [key, parseNumber(form[key])])),
    }
    sendJson<GoalView>('PUT', '/api/nutrition/goal', body)
      .then((view) => {
        setWritten({ over: saved, goal: view.goal })
        clear()
        setDone(true)
        setEditing(false)
        if (last) followChange({ kind: 'NUTRITION_GOAL', goal: last as LinkedRequest['goal'] })
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setBusy(false))
  }
  const custom = form.activityFactor && !ACTIVITY.some(([value]) => String(value) === form.activityFactor)
  if (!editing) {
    return (
      <>
        <SaveStatus saved={done && 'Obiettivo salvato.'} />
        <ReadView
          onEdit={() => {
            setDone(false)
            setEditing(true)
          }}
          items={[
            ['Obiettivo', GOALS.find((g) => g.value === form.goal)?.label],
            [
              'Quanto ti muovi',
              ACTIVITY.find(([value]) => String(value) === form.activityFactor)?.[1] ??
                form.activityFactor.replace('.', ','),
            ],
            ['Peso (kg)', form.weightKg],
            ...MANUAL.filter(({ key }) => form[key]).map(({ key, label }) => [label, form[key]] as [string, string]),
          ]}
        />
      </>
    )
  }
  return (
    <form className="form reveal" ref={saved ? reveal : undefined} onSubmit={submit}>
      {stale && <StaleDraft onDrop={() => clear()} onKeep={() => keep({ form, base })} />}
      <div className="goal-choice">
        <Chips label="Obiettivo" options={GOALS} value={form.goal as GoalType} onChange={(goal) => set({ goal })} />
        {proposed && form.goal === proposed && (
          <p className="mute fineprint">Scelto da quello che hai già detto: cambialo se vuoi.</p>
        )}
      </div>
      <label className="field">
        Quanto ti muovi
        <select
          className="input"
          required
          value={form.activityFactor}
          onChange={(e) => set({ activityFactor: e.target.value })}
        >
          <option value="">Scegli</option>
          {ACTIVITY.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
          {custom && (
            <option value={form.activityFactor}>Personalizzato ({form.activityFactor.replace('.', ',')})</option>
          )}
        </select>
      </label>
      <label className="field">
        Peso (kg)
        <input
          className="input"
          inputMode="decimal"
          pattern={DECIMAL}
          placeholder={admin ? 'ultima misura in Corpo' : 'es. 72,5'}
          value={form.weightKg}
          onChange={(e) => set({ weightKg: e.target.value })}
        />
      </label>
      <details open={MANUAL.some(({ key }) => form[key] !== '')}>
        <summary>
          Decido io i numeri
          <ChevronDown className="chevron" size={16} aria-hidden="true" />
        </summary>
        <p className="mute fineprint">Facoltativi: quelli che lasci vuoti li calcola Ghisa.</p>
        <div className="food-values">
          {MANUAL.map(({ key, label }) => (
            <label className="field" key={key}>
              {label}
              <input
                className="input"
                inputMode="numeric"
                pattern={INTEGER}
                value={form[key]}
                onChange={(e) => set({ [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </details>
      <SaveBar dirty={dirty} saving={busy} error={error}>
        <button className="btn" type="submit" disabled={busy || stale}>
          Salva l'obiettivo
        </button>
        {(saved != null || dirty) && (
          <button
            className="btn btn-ghost"
            type="button"
            disabled={busy}
            onClick={() => {
              clear()
              setError(null)
              setEditing(saved == null)
            }}
          >
            Annulla
          </button>
        )}
      </SaveBar>
    </form>
  )
}

export function NutritionGoalPage() {
  const view = useApi<GoalView>('/api/nutrition/goal')
  // Nothing saved: what was already said about the goal is preselected, and saved only on the button.
  const profile = useApi<Profile>('/api/profile')
  const suggested = dietFor(profile.status === 'ok' ? profile.data.goal : null)
  return (
    <>
      <PageTitle title="Obiettivo calorie" subtitle="Quanto mangiare in un giorno" />
      <Guidance />
      <Loaded state={view}>
        {({ goal, targets, missing, notes }) => {
          // A preselected goal is not missing: it only has to be saved.
          const lacking = goal || !suggested ? missing : missing.filter((key) => key !== 'goal')
          return (
            <>
              <Panel title="I tuoi numeri">
                {targets && (
                  <ul className="plain-list">
                    {MACROS.map(({ key, label, unit }) => (
                      <li key={key}>
                        {label}:{' '}
                        <strong>
                          {formatInteger(targets[key])} {unit}
                        </strong>
                      </li>
                    ))}
                  </ul>
                )}
                {missing.length > 0 && (
                  <>
                    <p>
                      {lacking.length > 0
                        ? `Per calcolarli manca: ${lacking.map((key) => MISSING[key] ?? key).join(', ')}.`
                        : "Tocca «Salva l'obiettivo» per calcolarli."}
                    </p>
                    {missing.some((key) => IN_PROFILE.includes(key)) && (
                      <Link className="btn btn-ghost setup-hide" to="/profilo">
                        Completa il Profilo
                      </Link>
                    )}
                  </>
                )}
                {notes.map((note) => (
                  <p className="mute" key={note}>
                    {note}
                  </p>
                ))}
              </Panel>
              <Panel title="Cosa vuoi fare">
                <GoalForm saved={goal} suggested={suggested} />
              </Panel>
            </>
          )
        }}
      </Loaded>
    </>
  )
}
