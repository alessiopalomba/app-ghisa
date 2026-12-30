import { Plus, Save } from 'lucide-react'
import { useState } from 'react'
import { ExerciseName } from '../components/ExerciseName'
import { PageTitle, Panel } from '../components/ui'
import { csrfHeaders } from '../lib/csrf'
import { formatDate } from '../lib/format'
import type { ExerciseTemplate, WorkoutDetail } from '../lib/types'
import { invalidateApi, load } from '../lib/useApi'
import { isInvalid } from '../lib/workout'
import { addEditSet, toDraft, toEditBody, type EditExercise } from '../lib/workoutEdit'
import { readOutbox } from '../lib/workoutStore'
import { SetLine } from './LiveWorkoutPage'

const NO_NETWORK = 'Il backend non risponde: per modificare serve la connessione.'

/** What the editor starts from, read afresh: never the copy on the phone, which would be written back. */
export async function loadForEdit(id: string): Promise<{ detail: WorkoutDetail; templates: ExerciseTemplate[] }> {
  // A copy still waiting to be sent would later overwrite the correction.
  if (readOutbox().some((p) => p.id === id)) throw new Error('Questo allenamento è ancora da inviare: prima mandalo al backend.')
  try {
    const [detail, templates] = await Promise.all([
      load<WorkoutDetail>(`/api/workouts/${id}`, true), load<ExerciseTemplate[]>('/api/exercise-templates'),
    ])
    return { detail, templates }
  } catch {
    throw new Error(NO_NETWORK)
  }
}

/** Not sendJson: it reloads the page on a 401, losing what was typed. */
async function put(id: string, body: unknown): Promise<void> {
  const expired = 'Sessione scaduta: accedi di nuovo in un’altra scheda, poi salva.'
  let response: Response
  try {
    // Asking who we are also renews the anti-forgery cookie the PUT needs.
    if ((await fetch('/api/me')).status === 401) throw new Error(expired)
    response = await fetch(`/api/workouts/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...csrfHeaders() }, body: JSON.stringify(body) })
  } catch (e) {
    throw e instanceof Error && e.message === expired ? e : new Error(NO_NETWORK)
  }
  if (response.status === 401) throw new Error(expired)
  if (!response.ok) {
    const answer = (await response.json().catch(() => null)) as { message?: string } | null
    throw new Error(answer?.message || `Non salvato: errore del server (${response.status}).`)
  }
}

export function WorkoutEditor({ detail, templates, onClose }: { detail: WorkoutDetail; templates: ExerciseTemplate[]; onClose: () => void }) {
  const { summary } = detail
  const [exercises, setExercises] = useState(() => toDraft(detail.sets))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const change = (index: number, next: EditExercise) => setExercises(exercises.map((e) => (e.index === index ? next : e)))
  const sets = exercises.flatMap((e) => e.sets)
  const wrong = sets.some(isInvalid)
  const save = () => {
    setSaving(true)
    setError(null)
    put(summary.id, toEditBody(detail, exercises)).then(() => {
      invalidateApi()
      void load('/api/last-sets').catch(() => {}) // renews the copy the phone uses without network
      onClose()
    }).catch((e: Error) => { setError(e.message); setSaving(false) })
  }
  return (
    <div className="stack" data-no-swipe>
      <PageTitle title={summary.title ?? 'Allenamento'} subtitle={`Modifica · ${formatDate(summary.startTime)}`} />
      {exercises.map((exercise) => (
        <Panel key={exercise.index} title={<ExerciseName title={exercise.title} />}>
          <ul className="live-sets">
            {exercise.sets.map((set, j) => (
              <SetLine key={set.key} number={j + 1} set={set} kind={templates.find((t) => t.id === exercise.templateId)?.type}
                onChange={(changes) => change(exercise.index, { ...exercise, sets: exercise.sets.map((s) => (s.key === set.key ? { ...s, ...changes } : s)) })}
                onRemove={() => change(exercise.index, { ...exercise, sets: exercise.sets.filter((s) => s.key !== set.key) })} />
            ))}
          </ul>
          <div className="live-actions">
            <button className="btn btn-ghost" type="button" onClick={() => change(exercise.index, addEditSet(exercise, summary.endTime!))}>
              <Plus size={16} aria-hidden="true" />Serie
            </button>
          </div>
        </Panel>
      ))}
      {sets.length === 0 && <p className="state state-error">Senza serie non si salva: per togliere l&apos;allenamento usa «Cancella».</p>}
      {wrong && <p className="state state-error">Correggi i valori segnalati prima di salvare.</p>}
      {error && <p className="state state-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="btn" type="button" disabled={saving || wrong || sets.length === 0} onClick={save}><Save size={16} aria-hidden="true" />Salva</button>
        <button className="btn btn-ghost" type="button" disabled={saving} onClick={onClose}>Annulla</button>
      </div>
    </div>
  )
}
