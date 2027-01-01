import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { ReadView, SaveBar, SaveStatus, StaleDraft } from '../../../shared/feedback/Save'
import { useUnsaved } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { followChange } from '../../../shared/model/linked'
import { hasDraft, useDraft } from '../../../shared/model/nutrition'
import { hhmm } from '../../../shared/model/week'
import type { DayTimes as Times } from '../../../shared/types/types'
import { Loaded } from '../../../shared/ui/ui'

interface Form {
  wake: string
  meals: { name: string; time: string }[]
}

const MAX_MEALS = 10

/** What an empty form proposes: nothing is saved until «Salva». */
const SUGGESTED: Form = {
  wake: '07:00',
  meals: [
    { name: 'Colazione', time: '07:30' },
    { name: 'Pranzo', time: '13:00' },
    { name: 'Cena', time: '20:00' },
  ],
}

const toForm = (times: Times): Form => ({
  wake: times.wakeTime ? hhmm(times.wakeTime) : '',
  meals: times.meals.map((m) => ({ name: m.name, time: hhmm(m.time) })),
})

function TimesForm({ saved, open }: { saved: Times; open: boolean }) {
  const [sent, setSent] = useState<Times | null>(null)
  const current = sent ?? saved
  const empty = !current.wakeTime && current.meals.length === 0
  const stored = toForm(current)
  const base = JSON.stringify(stored)
  const [draft, keep, clear] = useDraft<{ form: Form; base: string } | null>('daytimes', null)
  const [editing, setEditing] = useState(() => hasDraft('daytimes') || (open && empty))
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const form = draft?.form ?? (empty ? SUGGESTED : stored)
  const dirty = draft != null && JSON.stringify(draft.form) !== base
  const stale = dirty && draft.base !== base
  useUnsaved(editing && dirty, saving)
  const change = (next: Form) => {
    setError(null)
    keep({ form: next, base: draft?.base ?? base })
  }
  const setMeal = (at: number, over: Partial<Form['meals'][number]>) =>
    change({ ...form, meals: form.meals.map((m, i) => (i === at ? { ...m, ...over } : m)) })
  const close = () => {
    clear()
    setError(null)
    setEditing(false)
  }
  if (!editing)
    return (
      <>
        <SaveStatus saved={done && 'Orari salvati.'} />
        <ReadView
          onEdit={() => {
            setDone(false)
            setEditing(true)
          }}
          items={[
            ['Sveglia', stored.wake],
            ...(stored.meals.length
              ? stored.meals.map((m) => [m.name, m.time] as [string, string])
              : [['Pasti', null] as [string, null]]),
          ]}
        />
      </>
    )
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (form.meals.some((m) => !m.name.trim() || !m.time)) return setError('Ogni pasto ha un nome e un orario.')
    setSaving(true)
    setError(null)
    sendJson<Times>('PUT', '/api/day-times', { wakeTime: form.wake || null, meals: form.meals })
      .then((answer) => {
        setSent(answer)
        close()
        setDone(true)
        followChange({ kind: 'DAY_TIMES', dayTimes: current })
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setSaving(false))
  }
  return (
    <form className="form" onSubmit={submit}>
      {stale && <StaleDraft onDrop={() => clear()} onKeep={() => keep({ form, base })} />}
      {empty && <p className="mute">Orari proposti: correggili e premi «Salva gli orari».</p>}
      <label className="field">
        Sveglia
        <input
          className="input"
          type="time"
          value={form.wake}
          onChange={(e) => change({ ...form, wake: e.target.value })}
        />
      </label>
      {form.meals.map((meal, i) => (
        <fieldset className="meal-time" key={i}>
          <legend className="sr-only">Pasto {i + 1}</legend>
          <label className="field">
            Pasto
            <input
              className="input"
              maxLength={50}
              value={meal.name}
              onChange={(e) => setMeal(i, { name: e.target.value })}
            />
          </label>
          <label className="field">
            Ora
            <input
              className="input"
              type="time"
              value={meal.time}
              onChange={(e) => setMeal(i, { time: e.target.value })}
            />
          </label>
          <button
            className="icon-btn"
            type="button"
            aria-label={`Togli ${meal.name || `il pasto ${i + 1}`}`}
            onClick={() => change({ ...form, meals: form.meals.filter((_, j) => j !== i) })}
          >
            <Trash2 size={20} aria-hidden="true" />
          </button>
        </fieldset>
      ))}
      {form.meals.length < MAX_MEALS && (
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => change({ ...form, meals: [...form.meals, { name: '', time: '' }] })}
        >
          <Plus size={16} aria-hidden="true" />
          Aggiungi un pasto
        </button>
      )}
      <SaveBar dirty={dirty} saving={saving} error={error}>
        <button className="btn" type="submit" disabled={saving || stale}>
          Salva gli orari
        </button>
        {(!empty || dirty) && (
          <button className="btn btn-ghost" type="button" disabled={saving} onClick={close}>
            Annulla
          </button>
        )}
      </SaveBar>
    </form>
  )
}

/** Wake-up and meal times: read, or a form. With `open` an empty one starts in the form. */
export function DayTimes({ open = false }: { open?: boolean }) {
  const times = useApi<Times>('/api/day-times')
  return <Loaded state={times}>{(data) => (data.meals ? <TimesForm saved={data} open={open} /> : null)}</Loaded>
}
