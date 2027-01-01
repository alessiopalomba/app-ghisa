import { ChevronLeft, ChevronRight, Copy, Plus, Target, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { sendJson } from '../../../shared/api/api'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { SaveStatus } from '../../../shared/feedback/Save'
import { formatInteger, formatNumber, toDate, todayIso } from '../../../shared/format/format'
import { HttpError, useApi } from '../../../shared/hooks/useApi'
import {
  type Day,
  DECIMAL,
  type Entry,
  type Food,
  kcalText,
  MACROS,
  MEALS,
  type MealType,
  type Portion,
  parseNumber,
  per100,
  portionOf,
  type SavedMeal,
  shiftDate,
  useDraft,
} from '../../../shared/model/nutrition'
import { Guidance } from '../../../shared/ui/Guidance'
import { SupplementDayPanel } from '../../../shared/ui/SupplementDayPanel'
import { Chips, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'

const API = '/api/nutrition'
const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Errore sconosciuto')
/** The server will not take this food however often it is sent. */
const isRefused = (e: unknown) => e instanceof HttpError && e.status === 400
const mealOptions = Object.entries(MEALS).map(([value, label]) => ({ value: value as MealType, label }))

function mealNow(hour = new Date().getHours()): MealType {
  return hour < 11 ? 'BREAKFAST' : hour < 15 ? 'LUNCH' : hour >= 18 && hour < 22 ? 'DINNER' : 'SNACK'
}

const MEAL_FORM = 'segna-pasto'
/** The form is below the numbers: one tap brings it up. */
function toMeal() {
  const form = document.getElementById(MEAL_FORM)
  form?.scrollIntoView?.({ block: 'start' })
  form?.focus({ preventScroll: true })
}

function Totals({ day }: { day: Day }) {
  const { totals, targets } = day
  return (
    <Panel title={kcalText(day)}>
      <button className="btn btn-ghost to-meal" type="button" onClick={toMeal}>
        <Plus size={16} aria-hidden="true" />
        Segna un pasto
      </button>
      <ul className="macros">
        {MACROS.map(({ key, label, unit }) => {
          const text = targets
            ? `${formatInteger(totals[key])} / ${formatInteger(targets[key])} ${unit}`
            : `${formatInteger(totals[key])} ${unit}`
          return (
            <li key={key}>
              <span>{label}</span>
              <span className="macro-value">{text}</span>
              {targets && (
                <div
                  className="progress"
                  role="progressbar"
                  aria-label={label}
                  aria-valuetext={text}
                  aria-valuemin={0}
                  aria-valuemax={targets[key]}
                  aria-valuenow={Math.min(totals[key], targets[key])}
                >
                  <div
                    className={totals[key] > targets[key] ? 'progress-fill over' : 'progress-fill'}
                    style={{ width: `${targets[key] > 0 ? Math.min(100, (totals[key] / targets[key]) * 100) : 100}%` }}
                  />
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {!targets && <p className="mute">Senza obiettivo non c'è un traguardo da confrontare.</p>}
      <Link className="btn btn-ghost" to="/cibo/obiettivo">
        <Target size={16} aria-hidden="true" />
        Obiettivo calorie
      </Link>
    </Panel>
  )
}

/** Keeps the portions of one meal of the day, to log them again with one tap. */
function SaveMeal({ label, entries }: { label: string; entries: Entry[] }) {
  const [draft, setDraft] = useState<{ id: string; name: string } | null>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    const items = entries.map(({ name, grams, kcal, protein, carbs, fat }) => ({
      name,
      grams,
      kcal,
      protein,
      carbs,
      fat,
    }))
    sendJson('PUT', `${API}/saved-meals/${draft!.id}`, { name: draft!.name.trim(), items })
      .then(() => {
        setDraft(null)
        setMessage({ text: 'Pasto salvato.', error: false })
      })
      .catch((e: unknown) => setMessage({ text: messageOf(e), error: true }))
      .finally(() => setBusy(false))
  }
  return (
    <>
      {draft ? (
        <form className="form" onSubmit={submit}>
          <label className="field">
            Nome del pasto
            <input
              className="input"
              value={draft.name}
              required
              maxLength={200}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <div className="form-actions">
            <button className="btn" type="submit" disabled={busy}>
              Salva il pasto
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setDraft(null)}>
              Annulla
            </button>
          </div>
        </form>
      ) : (
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            setMessage(null)
            setDraft({ id: crypto.randomUUID(), name: label })
          }}
        >
          Salva come pasto
        </button>
      )}
      {message && (
        <p className={message.error ? 'state state-error' : 'mute'} role="status">
          {message.text}
        </p>
      )}
    </>
  )
}

/** The calories of the day, first thing on the page. */
function DayTotals({ date }: { date: string }) {
  const day = useApi<Day>(`${API}/days/${date}`)
  return <Loaded state={day}>{(data) => <Totals day={data} />}</Loaded>
}

/** The day's diary and supplements. A failure is said once, above: the supplements come back with the diary. */
function DayView({ date, today }: { date: string; today: boolean }) {
  const day = useApi<Day>(`${API}/days/${date}`)
  return (
    <>
      {day.status === 'ok' &&
        mealOptions.map(({ value, label }) => {
          const entries = day.data.entries.filter((e) => e.meal === value)
          return (
            entries.length > 0 && (
              <Panel key={value} title={label}>
                <ul className="rows food-rows">
                  {entries.map((e) => (
                    <li key={e.id}>
                      <span>
                        {e.name}
                        <small className="mute">
                          {formatNumber(e.grams)} g, {formatInteger(e.kcal)} kcal
                        </small>
                      </span>
                      <ConfirmAction
                        method="DELETE"
                        path={`${API}/entries/${e.id}`}
                        icon={Trash2}
                        label="Togli"
                        confirm="Sì, togli"
                        question={`Tolgo «${e.name}» dal diario.`}
                      />
                    </li>
                  ))}
                </ul>
                <SaveMeal label={label} entries={entries} />
              </Panel>
            )
          )
        })}
      <SupplementDayPanel date={date} today={today} diaryFailed={day.status === 'error'} />
    </>
  )
}

/** One tap logs a saved meal. A resend after a failure keeps its requestId, so the backend does not log it twice. */
function SavedMeals({ date, meal }: { date: string; meal: MealType }) {
  const meals = useApi<SavedMeal[]>(`${API}/saved-meals`)
  const [pending, setPending] = useDraft<Record<string, string>>('meal-log', {})
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const log = (saved: SavedMeal) => {
    // The items are part of the key: a meal changed since the failed attempt is a new registration.
    const key = `${saved.id}/${date}/${meal}/${JSON.stringify(saved.items)}`
    const requestId = pending[key] ?? crypto.randomUUID()
    setPending({ ...pending, [key]: requestId })
    setBusy(true)
    setMessage(null)
    sendJson('POST', `${API}/saved-meals/${saved.id}/log`, { requestId, date, meal })
      .then(() => {
        const { [key]: _done, ...rest } = pending
        setPending(rest)
        setMessage({ text: `«${saved.name}» aggiunto a ${MEALS[meal].toLowerCase()}.`, error: false })
      })
      .catch((e: unknown) => setMessage({ text: messageOf(e), error: true }))
      .finally(() => setBusy(false))
  }
  if (meals.status !== 'ok' || meals.data.length === 0) return null
  return (
    <div className="stack saved-meals">
      <h3>Pasti salvati</h3>
      {meals.data.map((saved) => (
        <div className="saved-meal" key={saved.id}>
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => log(saved)}>
            {saved.name}, {formatInteger(saved.items.reduce((sum, i) => sum + i.kcal, 0))} kcal
          </button>
          <ConfirmAction
            method="DELETE"
            path={`${API}/saved-meals/${saved.id}`}
            icon={Trash2}
            label="Elimina pasto"
            confirm="Sì, elimina"
            question={`Elimino il pasto salvato «${saved.name}». Il diario non cambia.`}
          />
        </div>
      ))}
      {message && (
        <p className={message.error ? 'state state-error' : 'state state-ok'} role="status">
          {message.text}
        </p>
      )}
    </div>
  )
}

interface AddDraft {
  foodId: string
  name: string
  grams: string
  kcal: string
  protein: string
  carbs: string
  fat: string
  keep: boolean
  /** The ids of the last attempt, reused only to send the very same thing again: it overwrites instead of adding a line. */
  sent?: { content: string; entry: string; food: string }
}
const BLANK: AddDraft = { foodId: '', name: '', grams: '', kcal: '', protein: '', carbs: '', fat: '', keep: false }

function AddFood({ date, meal }: { date: string; meal: MealType }) {
  const foods = useApi<Food[]>(`${API}/foods`)
  const [draft, setDraft, clear] = useDraft<AddDraft>('food', BLANK)
  // A line already in the diary whose food could not be kept: only the food is sent again.
  const [unkept, setUnkept, forgetUnkept] = useDraft<{ id: string; food: ReturnType<typeof per100> } | null>(
    'food-unkept',
    null,
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const list = foods.status === 'ok' ? foods.data : []
  const food = list.find((f) => f.id === draft.foodId)
  // The chosen food may not be loaded yet (no network): do not turn it into a hand-written one.
  const byHand = draft.foodId === ''
  const [done, setDone] = useState<string | null>(null)
  const { sent: _sent, ...typed } = draft
  const dirty = JSON.stringify(typed) !== JSON.stringify(BLANK)
  const set = (over: Partial<AddDraft>) => {
    setError(null)
    setDone(null)
    setDraft({ ...draft, ...over })
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const grams = parseNumber(draft.grams)!
    if (!byHand && !food) return setError('Gli alimenti salvati non sono ancora arrivati: riprova tra poco.')
    const portion: Portion = food
      ? portionOf(food, grams)
      : {
          name: draft.name.trim(),
          grams,
          kcal: parseNumber(draft.kcal)!,
          protein: parseNumber(draft.protein)!,
          carbs: parseNumber(draft.carbs)!,
          fat: parseNumber(draft.fat)!,
        }
    const body = { date, meal, ...portion }
    const content = JSON.stringify(body)
    const sent =
      draft.sent?.content === content ? draft.sent : { content, entry: crypto.randomUUID(), food: crypto.randomUUID() }
    setDraft({ ...draft, sent })
    setBusy(true)
    setError(null)
    let logged = false
    try {
      await sendJson('PUT', `${API}/entries/${sent.entry}`, body)
      logged = true
      clear()
      setDone(date)
      if (byHand && draft.keep) await sendJson('PUT', `${API}/foods/${sent.food}`, per100(portion))
    } catch (e) {
      if (logged && !isRefused(e)) setUnkept({ id: sent.food, food: per100(portion) })
      setError(logged ? `Aggiunto al diario, ma non salvato tra i tuoi alimenti: ${messageOf(e)}` : messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  const keepFood = () => {
    setBusy(true)
    setError(null)
    sendJson('PUT', `${API}/foods/${unkept!.id}`, unkept!.food)
      .then(() => forgetUnkept())
      .catch((e: unknown) => {
        if (isRefused(e)) forgetUnkept()
        setError(messageOf(e))
      })
      .finally(() => setBusy(false))
  }

  const number = (key: 'grams' | 'kcal' | 'protein' | 'carbs' | 'fat', label: string) => (
    <label className="field">
      {label}
      <input
        className="input"
        inputMode="decimal"
        pattern={DECIMAL}
        required
        value={draft[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </label>
  )
  const preview = food && (parseNumber(draft.grams) ?? 0) > 0 ? portionOf(food, parseNumber(draft.grams)!) : null

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        Alimento
        <select className="input" value={draft.foodId} onChange={(e) => set({ foodId: e.target.value })}>
          <option value="">Scrivo a mano</option>
          {draft.foodId && !food && <option value={draft.foodId}>Alimento scelto</option>}
          {list.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      {byHand && (
        <label className="field">
          Nome
          <input
            className="input"
            required
            maxLength={200}
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </label>
      )}
      {number('grams', 'Grammi')}
      {preview && (
        <p className="mute">
          {formatInteger(preview.kcal)} kcal, proteine {formatNumber(preview.protein)} g, carboidrati{' '}
          {formatNumber(preview.carbs)} g, grassi {formatNumber(preview.fat)} g
        </p>
      )}
      {byHand && (
        <>
          <p className="mute fineprint">Valori della porzione che hai mangiato, non per 100 g.</p>
          <div className="food-values">
            {number('kcal', 'Calorie')}
            {number('protein', 'Proteine (g)')}
            {number('carbs', 'Carboidrati (g)')}
            {number('fat', 'Grassi (g)')}
          </div>
          <label className="check">
            <input type="checkbox" checked={draft.keep} onChange={(e) => set({ keep: e.target.checked })} />
            Salva tra i miei alimenti
          </label>
        </>
      )}
      <SaveStatus
        saving={busy}
        error={error}
        dirty={dirty && 'Non ancora nel diario (la bozza resta sul telefono)'}
        saved={done === date && 'Salvato nel diario.'}
      />
      <div className="form-actions">
        <button className="btn" type="submit" disabled={busy}>
          Aggiungi al diario
        </button>
        {dirty && (
          <button
            className="btn btn-ghost"
            type="button"
            disabled={busy}
            onClick={() => {
              clear()
              setError(null)
            }}
          >
            Annulla
          </button>
        )}
        {unkept && (
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={keepFood}>
            Salva «{unkept.food.name}» tra i miei alimenti
          </button>
        )}
      </div>
      {food && (
        <ConfirmAction
          method="DELETE"
          path={`${API}/foods/${food.id}`}
          icon={Trash2}
          label="Elimina questo alimento"
          confirm="Sì, elimina"
          question={`Elimino «${food.name}» dai tuoi alimenti. Il diario non cambia.`}
          onDone={() => set({ foodId: '' })}
        />
      )}
    </form>
  )
}

function CopyPrevious({ date }: { date: string }) {
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const copy = () => {
    setBusy(true)
    setMessage(null)
    sendJson<Day>('POST', `${API}/days/${date}/copy-from/${shiftDate(date, -1)}`, {})
      .then((day) =>
        setMessage({
          text: day.entries.length === 0 ? 'Il giorno prima è vuoto: niente da copiare.' : 'Copiato.',
          error: false,
        }),
      )
      .catch((e: unknown) => setMessage({ text: messageOf(e), error: true }))
      .finally(() => setBusy(false))
  }
  return (
    <>
      <button className="btn btn-ghost" type="button" disabled={busy} onClick={copy}>
        <Copy size={16} aria-hidden="true" />
        {date === todayIso() ? 'Ripeti ieri' : 'Ripeti il giorno prima'}
      </button>
      {message && (
        <p className={message.error ? 'state state-error' : 'mute'} role="status">
          {message.text}
        </p>
      )}
    </>
  )
}

/** Today's date, also when the app stays open (or asleep) past midnight. */
function useToday(): string {
  const [today, setToday] = useState(todayIso)
  useEffect(() => {
    const check = () => setToday(todayIso())
    const timer = window.setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}

export function FoodPage() {
  const [params, setParams] = useSearchParams()
  const today = useToday()
  const asked = params.get('giorno')
  const date = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(toDate(asked).getTime()) ? asked : today
  const [picked, setPicked] = useState(() => ({ on: today, meal: mealNow() }))
  const meal = picked.on === today ? picked.meal : mealNow()
  const setMeal = (value: MealType) => setPicked({ on: today, meal: value })
  const go = (days: number) => {
    const next = shiftDate(date, days)
    setParams(next === today ? {} : { giorno: next }, { replace: true })
  }
  const title =
    date === today
      ? 'Oggi'
      : date === shiftDate(today, -1)
        ? 'Ieri'
        : toDate(date).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })
  return (
    <>
      <PageTitle title="Cibo" />
      <div className="day-nav">
        <button className="btn btn-ghost btn-icon" type="button" aria-label="Giorno precedente" onClick={() => go(-1)}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <h2 aria-live="polite">{title}</h2>
        <button className="btn btn-ghost btn-icon" type="button" aria-label="Giorno successivo" onClick={() => go(1)}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <DayTotals key={`totali/${date}`} date={date} />
      {/* The coach's suggestion for this meal goes here. */}
      <section id={MEAL_FORM} className="meal-form" tabIndex={-1} aria-label="Segna un pasto">
        <Panel title="Segna un pasto">
          <div className="stack">
            <CopyPrevious key={date} date={date} />
            <Chips label="Pasto" options={mealOptions} value={meal} onChange={setMeal} />
            <SavedMeals key={`${date}/${meal}`} date={date} meal={meal} />
            <AddFood date={date} meal={meal} />
          </div>
        </Panel>
      </section>
      <DayView key={`diario/${date}`} date={date} today={date === today} />
      <Guidance />
    </>
  )
}
