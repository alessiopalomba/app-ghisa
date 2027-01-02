import { MoreHorizontal, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { formatInteger, formatNumber } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import type { Day, Entry } from '../../../shared/model/nutrition'
import { SupplementDayPanel } from '../../../shared/ui/SupplementDayPanel'
import { Loaded, Panel } from '../../../shared/ui/ui'
import { API, messageOf } from '../api'
import { mealOptions } from '../model/foodRules'
import { Totals } from './FoodTotals'

/** Keeps the portions of one meal of the day, to log them again with one tap. */
function SaveMeal({ label, entries }: { label: string; entries: Entry[] }) {
  const [draft, setDraft] = useState<{ id: string; name: string } | null>(null)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [menu, setMenu] = useState(false)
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
      ) : !menu ? (
        <button
          className="btn btn-ghost"
          type="button"
          aria-label={`Altre azioni ${label}`}
          aria-expanded={false}
          onClick={() => setMenu(true)}
        >
          <MoreHorizontal aria-hidden="true" />
        </button>
      ) : (
        <div className="food-menu">
          <button className="btn btn-ghost" type="button" aria-expanded={true} onClick={() => setMenu(false)}>
            <MoreHorizontal aria-label="Chiudi le azioni" />
          </button>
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
        </div>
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
export function DayTotals({ date }: { date: string }) {
  const day = useApi<Day>(`${API}/days/${date}`)
  return <Loaded state={day}>{(data) => <Totals day={data} />}</Loaded>
}

/** The day's diary and supplements. A failure is said once, above: the supplements come back with the diary. */
export function DayView({ date, today }: { date: string; today: boolean }) {
  const day = useApi<Day>(`${API}/days/${date}`)
  return (
    <>
      {day.status === 'ok' && day.data.entries.length > 0 && (
        <Panel title="Diario">
          {mealOptions.map(({ value, label }) => {
            const entries = day.data.entries.filter((e) => e.meal === value)
            return (
              entries.length > 0 && (
                <section key={value} className="food-meal">
                  <h3>{label}</h3>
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
                </section>
              )
            )
          })}
        </Panel>
      )}
      <SupplementDayPanel date={date} today={today} diaryFailed={day.status === 'error'} />
    </>
  )
}
