import { Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { sendJson } from '../../../shared/api/api'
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
import { API, isRefused, messageOf } from '../api'
import { FoodNumberInput } from './FoodNumberInput'
import { FoodSearch } from './FoodSearch'

interface AddDraft {
  /** A saved food; '' for any other. */
  foodId: string
  /** The food chosen in the search, values per 100 g: it works also before the saved ones arrive. */
  food?: Food | null
  byHand?: boolean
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
  const food = list.find((f) => f.id === draft.foodId) ?? draft.food ?? undefined
  // A draft of the earlier version has only the id: wait for the list, do not turn it into a hand-written one.
  const chosen = food != null || draft.foodId !== ''
  // A draft of the earlier version was by hand as soon as something was written.
  const byHand = !chosen && (draft.byHand ?? [draft.name, draft.kcal, draft.protein, draft.carbs].some(Boolean))
  const search = useRef<HTMLInputElement>(null)
  const grams = useRef<HTMLDivElement>(null)
  const name = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLFormElement>(null)
  // The tapped button goes away: the focus follows, inside the same tap so that iOS opens the keyboard.
  const then = (over: () => void, target: () => HTMLElement | null | undefined) => {
    flushSync(over)
    const field = target()
    field?.focus()
    // WebKit can leave the focused field out of view.
    field?.scrollIntoView?.({ block: 'center' })
  }
  const reset = () => {
    clear()
    setError(null)
  }
  const [done, setDone] = useState<string | null>(null)
  // `food` is null once given up with «Cambia»: that is still a blank form.
  const { sent: _sent, food: picked, ...typed } = draft
  const dirty = picked != null || JSON.stringify(typed) !== JSON.stringify(BLANK)
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem('ghisa.draft.food') != null
    } catch {
      return false
    }
  })
  const set = (over: Partial<AddDraft>) => {
    setError(null)
    setDone(null)
    setDraft({ ...draft, ...over })
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const eaten = parseNumber(draft.grams)!
    if (!byHand && !food) return setError('Gli alimenti salvati non sono ancora arrivati: riprova tra poco.')
    const portion: Portion = food
      ? portionOf(food, eaten)
      : {
          name: draft.name.trim(),
          grams: eaten,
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
      // The submit button goes away with the chosen food.
      form.current?.focus({ preventScroll: true })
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
    <div className="food-add">
      {!open && (
        <button className="btn btn-ghost" type="button" aria-expanded="false" onClick={() => setOpen(true)}>
          Segna un pasto
        </button>
      )}
      {(open || dirty) && (
        <>
          <form className="form" ref={form} tabIndex={-1} onSubmit={submit}>
            {!chosen && !byHand && (
              <FoodSearch
                saved={list}
                input={search}
                onPick={({ source, also: _also, ...picked }) =>
                  then(
                    () => set({ foodId: source === 'saved' ? picked.id : '', food: picked }),
                    () => grams.current?.querySelector('input'),
                  )
                }
                onByHand={(typedName) =>
                  then(
                    () => set({ byHand: true, name: typedName }),
                    () => name.current,
                  )
                }
              />
            )}
            {chosen && (
              <p className="food-chosen">
                <span>
                  <strong>{food?.name ?? 'Alimento scelto'}</strong>
                  {food && <span className="mute fineprint">{formatInteger(food.kcal)} kcal per 100 g</span>}
                </span>
                <button
                  className="btn btn-ghost"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    then(
                      () => set({ foodId: '', food: null }),
                      () => search.current,
                    )
                  }
                >
                  Cambia
                </button>
              </p>
            )}
            {byHand && (
              <label className="field">
                Nome
                <input
                  ref={name}
                  className="input"
                  required
                  maxLength={200}
                  value={draft.name}
                  onChange={(e) => set({ name: e.target.value })}
                />
              </label>
            )}
            {(chosen || byHand) && (
              <div ref={grams}>
                <FoodNumberInput label="Grammi" value={draft.grams} onChange={(value) => set({ grams: value })} />
              </div>
            )}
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
                  <FoodNumberInput
                    label="Proteine (g)"
                    value={draft.protein}
                    onChange={(value) => set({ protein: value })}
                  />
                  <FoodNumberInput
                    label="Carboidrati (g)"
                    value={draft.carbs}
                    onChange={(value) => set({ carbs: value })}
                  />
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
              {(chosen || byHand) && (
                <button className="btn" type="submit" disabled={busy}>
                  Aggiungi al diario
                </button>
              )}
              {(dirty || byHand) && (
                <button
                  className="btn btn-ghost"
                  type="button"
                  disabled={busy}
                  onClick={() => then(reset, () => search.current)}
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
            {food && draft.foodId !== '' && (
              <ConfirmAction
                method="DELETE"
                path={`${API}/foods/${draft.foodId}`}
                icon={Trash2}
                label="Elimina questo alimento"
                confirm="Sì, elimina"
                question={`Elimino «${food.name}» dai tuoi alimenti. Il diario non cambia.`}
                onDone={() =>
                  then(
                    () => set({ foodId: '', food: null }),
                    () => search.current,
                  )
                }
              />
            )}
          </form>
          {!dirty && (
            <button className="btn btn-ghost" type="button" aria-expanded="true" onClick={() => setOpen(false)}>
              Chiudi il modulo
            </button>
          )}
        </>
      )}
    </div>
  )
}
