import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useIsAdmin } from '../components/AuthGate'
import { Guidance } from '../components/Guidance'
import { Chips, Loaded, PageTitle, Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import { formatInteger } from '../lib/format'
import {
  DECIMAL,
  type GoalInput,
  type GoalType,
  type GoalView,
  INTEGER,
  MACROS,
  parseNumber,
  useDraft,
} from '../lib/nutrition'
import { useApi } from '../lib/useApi'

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

function GoalForm({ saved }: { saved: GoalInput | null }) {
  const [form, setForm, clear] = useDraft<Form>('goal', toForm(saved))
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const admin = useIsAdmin()
  const set = (over: Partial<Form>) => {
    setMessage(null)
    setForm({ ...form, ...over })
  }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.goal) return setMessage({ text: 'Scegli un obiettivo.', error: true })
    setBusy(true)
    setMessage(null)
    const body = {
      goal: form.goal,
      activityFactor: Number(form.activityFactor),
      weightKg: parseNumber(form.weightKg),
      ...Object.fromEntries(MANUAL.map(({ key }) => [key, parseNumber(form[key])])),
    }
    sendJson<GoalView>('PUT', '/api/nutrition/goal', body)
      .then((view) => {
        clear(toForm(view.goal))
        setMessage({ text: 'Obiettivo salvato.', error: false })
      })
      .catch((e: unknown) => setMessage({ text: e instanceof Error ? e.message : 'Errore sconosciuto', error: true }))
      .finally(() => setBusy(false))
  }
  const custom = form.activityFactor && !ACTIVITY.some(([value]) => String(value) === form.activityFactor)
  return (
    <form className="form" onSubmit={submit}>
      <Chips label="Obiettivo" options={GOALS} value={form.goal as GoalType} onChange={(goal) => set({ goal })} />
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
      {message && (
        <p className={message.error ? 'state state-error' : 'state state-ok'} role="status">
          {message.text}
        </p>
      )}
      <div className="form-actions">
        <button className="btn" type="submit" disabled={busy}>
          Salva l'obiettivo
        </button>
      </div>
    </form>
  )
}

export function NutritionGoalPage() {
  const view = useApi<GoalView>('/api/nutrition/goal')
  return (
    <>
      <PageTitle title="Obiettivo" subtitle="Quanto mangiare in un giorno" />
      <Link className="link" to="/cibo">
        Torna al diario
      </Link>
      <Guidance />
      <Loaded state={view}>
        {({ goal, targets, missing, notes }) => (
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
                  <p>Per calcolarli manca: {missing.map((key) => MISSING[key] ?? key).join(', ')}.</p>
                  {missing.some((key) => IN_PROFILE.includes(key)) && (
                    <Link className="btn btn-ghost" to="/profilo">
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
              <GoalForm saved={goal} />
            </Panel>
          </>
        )}
      </Loaded>
    </>
  )
}
