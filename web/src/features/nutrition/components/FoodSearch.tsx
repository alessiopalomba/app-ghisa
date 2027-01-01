import { type RefObject, useState } from 'react'
import { formatInteger } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import type { Food, Portion } from '../../../shared/model/nutrition'
import { API } from '../api'
import { type Found, SOURCE_LABEL, searchFoods } from '../model/search'

const counted = (n: number) =>
  n === 0 ? 'Nessun alimento con questo nome.' : n === 1 ? '1 alimento trovato.' : `${n} alimenti trovati.`

/** Type, tap the food. Writing the values by hand is the last way. */
export function FoodSearch({
  saved,
  input,
  onPick,
  onByHand,
}: {
  saved: Food[]
  input: RefObject<HTMLInputElement | null>
  onPick: (food: Found) => void
  onByHand: (name: string) => void
}) {
  const eaten = useApi<Portion[]>(`${API}/eaten`)
  const [query, setQuery] = useState('')
  const found = searchFoods(query, saved, eaten.status === 'ok' && Array.isArray(eaten.data) ? eaten.data : [])
  return (
    <>
      <label className="field">
        Cerca un alimento
        <input
          ref={input}
          className="input"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          placeholder="es. petto di pollo"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // «Invio» closes the keyboard: it must not send the form.
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
            }
          }}
        />
      </label>
      {found.length > 0 && (
        <ul className="food-found" aria-label="Alimenti trovati">
          {found.map((food) => (
            <li key={`${food.source}-${food.name}`}>
              <button className="btn btn-ghost" type="button" onClick={() => onPick(food)}>
                <span>{food.name}</span>{' '}
                <span className="mute fineprint">
                  {SOURCE_LABEL[food.source]} · {formatInteger(food.kcal)} kcal per 100 g
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* Always there, so that a screen reader says what changes in it. */}
      <p className="mute fineprint food-count" role="status">
        {query.trim() === '' ? '' : counted(found.length)}
      </p>
      {found.some((f) => f.source === 'table') && (
        <p className="mute fineprint">
          Tabella: valori medi da USDA FoodData Central. I carboidrati comprendono le fibre.
        </p>
      )}
      <button className="btn btn-ghost" type="button" onClick={() => onByHand(query.trim())}>
        Scrivi i valori a mano
      </button>
    </>
  )
}
