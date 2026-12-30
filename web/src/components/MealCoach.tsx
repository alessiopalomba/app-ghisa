import { ChevronDown, RefreshCw, Utensils } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { sendJson } from '../lib/api'
import { formatInteger, formatNumber } from '../lib/format'
import { DECIMAL, parseNumber } from '../lib/nutrition'
import type { MealBox, MealDish } from '../lib/types'
import { zoned } from '../lib/week'
import { useIsAdmin } from './AuthGate'
import { MealPrefsForm } from './MealPrefsForm'
import { Chips, Panel } from './ui'

const API = '/api/meal-coach'
const POLL_MS = 4000
/** Two minutes of waiting for another tab's call, then it is the user who asks again. */
const MAX_POLLS = 30
const OPTIONS = [
  { value: 'main' as const, label: 'Proposta' },
  { value: 'quick' as const, label: 'Alternativa veloce' },
]
const VALUES = [
  { key: 'grams', label: 'Grammi' },
  { key: 'kcal', label: 'Calorie' },
  { key: 'protein', label: 'Proteine (g)' },
  { key: 'carbs', label: 'Carboidrati (g)' },
  { key: 'fat', label: 'Grassi (g)' },
] as const

const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Errore sconosciuto')
const macros = (m: { kcal: number; protein: number; carbs: number; fat: number }) =>
  `${formatInteger(m.kcal)} kcal, proteine ${formatInteger(m.protein)} g, carboidrati ${formatInteger(m.carbs)} g, grassi ${formatInteger(m.fat)} g`

/** The dish chosen, with its values open to correction before it goes in the diary. */
function Dish({ box, dish, onEaten }: { box: MealBox; dish: MealDish; onEaten: () => void }) {
  const estimate = {
    grams: Math.round(dish.ingredients.reduce((sum, i) => sum + i.grams, 0)),
    kcal: dish.kcal,
    protein: dish.protein,
    carbs: dish.carbs,
    fat: dish.fat,
  }
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(VALUES.map(({ key }) => [key, String(estimate[key]).replace('.', ',')])),
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    sendJson('POST', `${API}/eaten`, {
      date: box.date,
      time: box.time,
      name: dish.name,
      ...Object.fromEntries(VALUES.map(({ key }) => [key, parseNumber(values[key])])),
    })
      .then(onEaten)
      .catch((e: unknown) => setError(messageOf(e)))
      .finally(() => setBusy(false))
  }
  return (
    <form className="stack" onSubmit={submit}>
      <h3>{dish.name}</h3>
      <p className="mute">Stima: {macros(dish)}</p>
      <ul className="meal-ingredients" aria-label="Ingredienti">
        {dish.ingredients.map((i) => (
          <li key={i.name}>
            <span>{i.name}</span>
            <span>{formatNumber(i.grams)} g</span>
          </li>
        ))}
      </ul>
      <ol className="meal-steps" aria-label="Passi">
        {dish.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {box.supplements.length > 0 && (
        <p className="meal-supplements">
          <strong>Integratori da prendere ora:</strong>{' '}
          {box.supplements
            .map(({ supplement: s }) =>
              s.doseAmount
                ? `${s.name} (${formatNumber(s.doseAmount)} ${s.doseUnit?.toLowerCase()} al giorno)`
                : s.name,
            )
            .join(', ')}
        </p>
      )}
      <details>
        <summary>
          Correggi i valori
          <ChevronDown className="chevron" size={16} aria-hidden="true" />
        </summary>
        <div className="food-values">
          {VALUES.map(({ key, label }) => (
            <label className="field" key={key}>
              {label}
              <input
                className="input"
                inputMode="decimal"
                pattern={DECIMAL}
                required
                value={values[key]}
                onChange={(e) => setValues({ ...values, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </details>
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn" type="submit" disabled={busy}>
        <Utensils size={16} aria-hidden="true" />
        L'ho mangiato
      </button>
    </form>
  )
}

function Box() {
  const [box, setBox] = useState<MealBox | null>(null)
  const [busy, setBusy] = useState(false)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [option, setOption] = useState<'main' | 'quick'>('main')
  const polls = useRef(0)

  /** A POST: the server decides whether Claude is asked, and never twice for the same thing. */
  const load = useCallback((ask = false, another = false) => {
    setBusy(true)
    setError(null)
    const timer = window.setTimeout(() => setSlow(true), 800)
    return sendJson<MealBox>('POST', zoned(`${API}/now`), { ask, another })
      .then((answer) => {
        if (answer?.state) setBox(answer)
      })
      .catch((e: unknown) => {
        // Unasked, a failure says nothing: the page has its own notice when there is no network.
        if (ask) setError(messageOf(e))
      })
      .finally(() => {
        window.clearTimeout(timer)
        setSlow(false)
        setBusy(false)
      })
  }, [])

  useEffect(() => {
    void load()
    const seen = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', seen)
    return () => document.removeEventListener('visibilitychange', seen)
  }, [load])

  useEffect(() => {
    if (box?.state !== 'PENDING') {
      polls.current = 0
      return
    }
    if (polls.current >= MAX_POLLS) return
    const timer = window.setTimeout(() => {
      polls.current += 1
      void load()
    }, POLL_MS)
    return () => window.clearTimeout(timer)
  }, [box, load])

  const waiting = (
    <p className="state" role="status">
      Sto preparando la proposta…
    </p>
  )
  if (!box || box.state === 'OUTSIDE') {
    if (error) return <p className="state state-error">{error}</p>
    return slow && !box ? waiting : null
  }
  if (box.state === 'NO_TIMES')
    return (
      <Panel title="Consigli sui pasti">
        <div className="stack">
          <p>Indica quando mangi: all'ora dei pasti ti propongo cosa cucinare.</p>
          <Link className="btn btn-ghost" to="/profilo">
            Imposta gli orari dei pasti
          </Link>
        </div>
      </Panel>
    )

  const title = `È ora di ${box.meal}`
  if (box.eaten)
    return (
      <Panel title={title}>
        <p className="state state-ok">
          Segnato nel diario.{' '}
          <Link className="link" to="/cibo">
            Apri il diario
          </Link>
        </p>
      </Panel>
    )

  const another = (label: string) => (
    <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => void load(true, true)}>
      <RefreshCw size={16} aria-hidden="true" />
      {label}
    </button>
  )
  const dish = box[option]
  return (
    <Panel title={title} className="meal-coach">
      <div className="stack">
        {box.state === 'SETUP' && (
          <>
            <p>Prima di proporti qualcosa mi servono tre cose. Le cambi quando vuoi in Profilo.</p>
            <MealPrefsForm saved={null} onSaved={() => void load()} />
          </>
        )}
        {box.state === 'ON_REQUEST' && (
          <button className="btn" type="button" disabled={busy} onClick={() => void load(true)}>
            Cosa mangio?
          </button>
        )}
        {(box.state === 'PENDING' || busy) && box.state !== 'SETUP' && waiting}
        {error && (
          <p className="state state-error" role="alert">
            {error}
          </p>
        )}
        {box.message && (
          <p className="state state-error" role="alert">
            {box.message}
          </p>
        )}
        {box.state === 'FAILED' && box.othersLeft > 0 && another('Riprova')}
        {box.state === 'READY' && dish && (
          <>
            {box.left && <p>Oggi ti restano {macros(box.left)}.</p>}
            <Chips label="Quale piatto" options={OPTIONS} value={option} onChange={setOption} />
            <Dish key={`${box.date}/${box.time}/${dish.name}`} box={box} dish={dish} onEaten={() => void load()} />
            {box.othersLeft > 0 && another(`Altra proposta (${box.othersLeft} rimaste)`)}
            <p className="mute fineprint">
              Sono stime, non un parere medico. Controlla sempre gli ingredienti.{' '}
              <Link className="link" to="/profilo">
                Allergie e preferenze
              </Link>
            </p>
          </>
        )}
      </div>
    </Panel>
  )
}

/** The coach at meal times (ADR 0036), for the administrator only. */
export function MealCoach() {
  return useIsAdmin() ? <Box /> : null
}
