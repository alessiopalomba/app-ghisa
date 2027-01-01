import { Check, Circle, CircleCheck, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useMe } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { reveal, SaveBar, SaveStatus } from '../../../shared/feedback/Save'
import { useUnsaved } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { dayKey } from '../../../shared/model/calendar'
import { parseNumber, useDraft } from '../../../shared/model/nutrition'
import { useOutbox } from '../../../shared/offline/workoutStore'
import type { Morning, MorningAdvice, MorningExercise } from '../../../shared/types/types'
import { NOT_KEPT, useMorningDone } from '../../../shared/ui/TodayPlan'
import { Loaded, PageTitle, Panel } from '../../../shared/ui/ui'
import { CoachDraft } from '../components/CoachDraft'

interface Draft {
  key: string
  name: string
  sets: string
  mode: 'reps' | 'seconds'
  amount: string
}

const blank = (): Draft => ({
  key: crypto.randomUUID(),
  name: '',
  sets: '1',
  mode: 'reps',
  amount: '',
})

const toDraft = (e: MorningExercise): Draft => ({
  key: crypto.randomUUID(),
  name: e.name,
  sets: String(e.sets),
  mode: e.seconds == null ? 'reps' : 'seconds',
  amount: String(e.seconds ?? e.reps),
})

/** The exercise to send, or what is wrong with it. */
function toExercise(d: Draft): MorningExercise | string {
  const sets = parseNumber(d.sets)
  const amount = parseNumber(d.amount)
  if (!d.name.trim()) return 'Ogni esercizio ha un nome.'
  if (sets == null || !Number.isInteger(sets) || sets < 1 || sets > 20) return 'Serie: da 1 a 20.'
  const max = d.mode === 'reps' ? 1000 : 3600
  if (amount == null || !Number.isInteger(amount) || amount < 1 || amount > max)
    return d.mode === 'reps' ? 'Ripetizioni: da 1 a 1000.' : 'Secondi: da 1 a 3600.'
  return {
    name: d.name.trim(),
    sets,
    reps: d.mode === 'reps' ? amount : null,
    seconds: d.mode === 'seconds' ? amount : null,
  }
}

const amountText = (e: MorningExercise) =>
  `${e.sets > 1 ? `${e.sets} × ` : ''}${e.seconds == null ? `${e.reps} ripetizioni` : `${e.seconds} secondi`}`

/** Today's routine: each exercise can be ticked while doing it, one button marks the whole as done. */
function Today({ exercises }: { exercises: MorningExercise[] }) {
  const today = dayKey(new Date())
  const morning = useMorningDone()
  // The server knows the days done, planned or not; the phone knows what it has queued.
  const days = useApi<string[]>('/api/week/morning/days')
  const recorded = days.status === 'ok' && Array.isArray(days.data) && days.data.includes(today)
  const owner = useMe()?.email ?? null
  const queued = useOutbox().some((p) => p.id === `morning-${today}` && p.owner === owner)
  const [tapped, setTapped] = useState(false)
  // Kept on the phone for the day: leaving the page half way loses nothing.
  const [ticked, setTicked] = useDraft<number[]>(`morning-ticks.${today}`, [])
  const [error, setError] = useState<string | null>(null)
  const done = recorded || queued || tapped
  const undo = () => {
    setError(null)
    morning
      .undo(today)
      .then(() => {
        setTapped(false)
        setTicked([])
      })
      .catch((e: unknown) => setError(e instanceof Error ? `Non salvato. ${e.message}` : 'Non salvato.'))
  }
  return (
    <>
      <ul className="stack morning-list">
        {exercises.map((e, i) => (
          <li key={i}>
            <button
              type="button"
              className="btn btn-ghost take"
              aria-pressed={done || ticked.includes(i)}
              onClick={() => setTicked(ticked.includes(i) ? ticked.filter((t) => t !== i) : [...ticked, i])}
            >
              {done || ticked.includes(i) ? <CircleCheck aria-hidden="true" /> : <Circle aria-hidden="true" />}
              <span>
                {e.name}
                <small>{amountText(e)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {done ? (
        <>
          <p className="state state-ok" role="status">
            Fatta per oggi.
          </p>
          <button className="btn btn-ghost" type="button" onClick={undo}>
            Non l'ho fatta
          </button>
        </>
      ) : (
        <button
          className="btn"
          type="button"
          onClick={() => {
            setError(null)
            if (morning.done(today)) setTapped(true)
            else setError(NOT_KEPT)
          }}
        >
          <Check size={16} aria-hidden="true" />
          Segna fatta
        </button>
      )}
      <SaveStatus error={error} />
    </>
  )
}

export function MorningPage() {
  const routine = useApi<Morning>('/api/week/morning')
  const [draft, keep, clear] = useDraft<Draft[] | null>('morning', null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A form the coach opened does not take the screen: its answer is read first.
  const [fromCoach, setFromCoach] = useState(false)
  const change = (next: Draft[]) => {
    setSaved(false)
    keep(next)
  }
  const cancel = () => {
    setError(null)
    clear()
  }
  // Keys are made anew each time: they are not a change.
  const content = (list: Draft[]) => JSON.stringify(list.map(({ key, ...rest }) => rest))
  const stored = routine.status === 'ok' ? (routine.data.exercises ?? []) : null
  const dirty =
    draft != null && stored != null && content(draft) !== content(stored.length ? stored.map(toDraft) : [blank()])
  useUnsaved(dirty, saving, () => clear())
  // Without the saved routine to compare with, any draft counts as typed.
  const typed = saving || (draft != null && (stored == null || dirty))
  const save = () => {
    const exercises = draft!.map(toExercise)
    const wrong = exercises.find((e) => typeof e === 'string')
    if (wrong) return setError(wrong as string)
    setSaving(true)
    setError(null)
    sendJson('PUT', '/api/week/morning', { exercises })
      .then(() => {
        clear()
        setSaved(true)
      })
      .catch((e: unknown) => setError(e instanceof Error ? `Non salvato. ${e.message}` : 'Non salvato.'))
      .finally(() => setSaving(false))
  }
  const set = (i: number, over: Partial<Draft>) => change(draft!.map((d, j) => (j === i ? { ...d, ...over } : d)))
  return (
    <>
      <PageTitle title="Routine del mattino" subtitle="Da fare appena sveglio" />
      <SaveStatus saved={saved && 'Routine salvata.'} />
      <CoachDraft<MorningAdvice>
        path="/api/coach/morning"
        label="Proponi una routine"
        replaces="sostituisce gli esercizi del modulo"
        doing="Il coach prepara la routine…"
        example="es. ho solo 5 minuti"
        proposes={(a) => a.exercises.length > 0}
        typed={typed}
        fill={(a) => {
          setError(null)
          setFromCoach(true)
          change(a.exercises.map(toDraft))
        }}
        filled="Proposta inserita nel modulo: cambiala se vuoi, poi tocca «Salva»."
      />
      <Loaded state={routine}>
        {({ exercises = [] }) =>
          draft ? (
            <form
              className="stack"
              ref={fromCoach ? undefined : reveal}
              onSubmit={(e) => {
                e.preventDefault()
                save()
              }}
            >
              {draft.map((d, i) => (
                <fieldset className="panel week-edit" key={d.key}>
                  <legend className="sr-only">Esercizio {i + 1}</legend>
                  <div className="form-row">
                    <label className="field">
                      Esercizio
                      <input
                        className="input"
                        maxLength={200}
                        value={d.name}
                        onChange={(e) => set(i, { name: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      Serie
                      <input
                        className="input"
                        inputMode="numeric"
                        value={d.sets}
                        onChange={(e) => set(i, { sets: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      Si conta in
                      <select
                        className="input"
                        value={d.mode}
                        onChange={(e) => set(i, { mode: e.target.value as Draft['mode'] })}
                      >
                        <option value="reps">Ripetizioni</option>
                        <option value="seconds">Secondi</option>
                      </select>
                    </label>
                    <label className="field">
                      {d.mode === 'reps' ? 'Quante ripetizioni' : 'Quanti secondi'}
                      <input
                        className="input"
                        inputMode="numeric"
                        value={d.amount}
                        onChange={(e) => set(i, { amount: e.target.value })}
                      />
                    </label>
                  </div>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    onClick={() => change(draft.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    Togli
                  </button>
                </fieldset>
              ))}
              <button className="btn btn-ghost" type="button" onClick={() => change([...draft, blank()])}>
                <Plus size={16} aria-hidden="true" />
                Aggiungi un esercizio
              </button>
              <SaveBar dirty={dirty} saving={saving} error={error}>
                <button className="btn btn-ghost" type="button" onClick={cancel}>
                  Annulla
                </button>
                <button className="btn" type="submit" disabled={saving}>
                  Salva
                </button>
              </SaveBar>
            </form>
          ) : (
            <Panel>
              <div className="stack">
                {exercises.length === 0 ? (
                  <p>Non hai ancora esercizi: aggiungi stretching, addominali o quello che fai per svegliarti.</p>
                ) : (
                  <Today exercises={exercises} />
                )}
                <div className="form-actions">
                  <button
                    className="btn btn-ghost"
                    type="button"
                    onClick={() => {
                      setFromCoach(false)
                      change(exercises.length === 0 ? [blank()] : exercises.map(toDraft))
                    }}
                  >
                    {exercises.length === 0 ? (
                      <Plus size={16} aria-hidden="true" />
                    ) : (
                      <Pencil size={16} aria-hidden="true" />
                    )}
                    {exercises.length === 0 ? 'Aggiungi un esercizio' : 'Modifica'}
                  </button>
                </div>
              </div>
            </Panel>
          )
        }
      </Loaded>
    </>
  )
}
