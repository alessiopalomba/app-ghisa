import { MoreHorizontal, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { formatInteger } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import { MEALS, type MealType, type SavedMeal, useDraft } from '../../../shared/model/nutrition'
import { API, messageOf } from '../api'

/** One tap logs a saved meal. A resend after a failure keeps its requestId, so the backend does not log it twice. */
export function SavedMeals({ date, meal }: { date: string; meal: MealType }) {
  const meals = useApi<SavedMeal[]>(`${API}/saved-meals`)
  const [pending, setPending] = useDraft<Record<string, string>>('meal-log', {})
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [menus, setMenus] = useState<Record<string, boolean>>({})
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
          {!menus[saved.id] ? (
            <button
              className="btn btn-ghost"
              type="button"
              aria-label={`Altre azioni ${saved.name}`}
              aria-expanded={false}
              onClick={() => setMenus({ ...menus, [saved.id]: true })}
            >
              <MoreHorizontal aria-hidden="true" />
            </button>
          ) : (
            <div className="food-menu">
              <button
                className="btn btn-ghost"
                type="button"
                aria-expanded={true}
                onClick={() => setMenus({ ...menus, [saved.id]: false })}
              >
                <MoreHorizontal aria-label="Chiudi le azioni" />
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
          )}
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
