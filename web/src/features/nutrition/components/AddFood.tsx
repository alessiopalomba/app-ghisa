import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { SaveStatus } from '../../../shared/feedback/Save'
import { formatInteger, formatNumber } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import {
  type Food,
  type MealType,
  type Portion,
  parseNumber,
  per100,
  portionOf,
  useDraft,
} from '../../../shared/model/nutrition'
import { sendJson } from '../../../shared/api/api'
import { API, isRefused, messageOf } from '../api'
import { FoodNumberInput } from './FoodNumberInput'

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

export function AddFood({ date, meal }: { date: string; meal: MealType }) {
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
      <FoodNumberInput label="Grammi" value={draft.grams} onChange={(value) => set({ grams: value })} />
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
            <FoodNumberInput label="Calorie" value={draft.kcal} onChange={(value) => set({ kcal: value })} />
            <FoodNumberInput label="Proteine (g)" value={draft.protein} onChange={(value) => set({ protein: value })} />
            <FoodNumberInput label="Carboidrati (g)" value={draft.carbs} onChange={(value) => set({ carbs: value })} />
            <FoodNumberInput label="Grassi (g)" value={draft.fat} onChange={(value) => set({ fat: value })} />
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
