import { Plus, Save } from 'lucide-react'
import { useRef, useState } from 'react'
import { csrfHeaders } from '../../../shared/api/csrf'
import { reveal, SaveBar, StaleDraft } from '../../../shared/feedback/Save'
import { formatDate } from '../../../shared/format/format'
import { useUnsaved } from '../../../shared/hooks/unsaved'
import { HttpError, invalidateApi, load } from '../../../shared/hooks/useApi'
import { useDraft } from '../../../shared/model/nutrition'
import { isInvalid } from '../../../shared/model/workout'
import { readOutbox } from '../../../shared/offline/workoutStore'
import type { ExerciseTemplate, WorkoutDetail } from '../../../shared/types/types'
import { ExerciseName } from '../../../shared/ui/ExerciseName'
import { SetLine } from '../../../shared/ui/SetLine'
import { PageTitle, Panel } from '../../../shared/ui/ui'
import { addEditSet, type EditExercise, toDraft, toEditBody } from '../model/workoutEdit'

const NO_NETWORK = 'Ghisa non risponde: per modificare serve la connessione.'
const EXPIRED = 'Sessione scaduta: accedi di nuovo in un’altra scheda, poi riprova.'
const GONE = 'Questo allenamento non esiste più.'
const SAVE_TIMEOUT_MS = 15_000

/** A reason to show as it is, not a network failure. */
class Stop extends Error {}

/** What a workout holds, in one form, to tell whether it changed. */
const contentOf = (detail: WorkoutDetail) => JSON.stringify(toEditBody(detail, toDraft(detail.sets)))

/** What the editor starts from, read afresh: never the copy on the phone, which would be written back. */
export async function loadForEdit(
  id: string,
): Promise<{ detail: WorkoutDetail; templates: ExerciseTemplate[]; owner: string | null | undefined }> {
  // A copy still waiting to be sent would later overwrite the correction.
  if (readOutbox().some((p) => p.id === id)) throw new Error('Questo allenamento è ancora da inviare: prima invialo.')
  try {
    const [detail, templates, me] = await Promise.all([
      load<WorkoutDetail>(`/api/workouts/${id}`, true),
      load<ExerciseTemplate[]>('/api/exercise-templates'),
      load<{ email: string | null }>('/api/me', true),
    ])
    return { detail, templates, owner: me.email }
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 0
    throw new Error(status === 401 ? EXPIRED : status === 404 ? GONE : NO_NETWORK)
  }
}

/**
 * Sends only if the account is still the one that opened the editor and the workout on the server is one of `known`.
 * Not sendJson: it reloads the page on a 401, losing what was typed.
 */
async function put(id: string, body: unknown, owner: string | null | undefined, known: string[]): Promise<void> {
  const signal = AbortSignal.timeout(SAVE_TIMEOUT_MS)
  const ask = async (path: string, init?: RequestInit) => {
    const response = await fetch(path, { ...init, signal })
    if (response.status === 401) throw new Stop(EXPIRED)
    if (response.status === 404) throw new Stop(GONE)
    if (!response.ok) {
      const answer = (await response.json().catch(() => null)) as { message?: string } | null
      throw new Stop(answer?.message || 'Non salvato: qualcosa è andato storto. Riprova tra poco.')
    }
    return response
  }
  try {
    // Asking who we are also renews the anti-forgery cookie the PUT needs.
    const me = (await (await ask('/api/me')).json()) as { email: string | null }
    if (me.email !== owner)
      throw new Stop('Ora sei entrato con un altro account: non salvo. Rientra con quello di prima.')
    const current = (await (await ask(`/api/workouts/${id}`)).json()) as WorkoutDetail
    if (!known.includes(contentOf(current)))
      throw new Stop(
        'L’allenamento è cambiato nel frattempo: non salvo. Segnati le correzioni, tocca «Annulla» e rifalle.',
      )
    await ask(`/api/workouts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...csrfHeaders() },
      body: JSON.stringify(body),
    })
  } catch (e) {
    if (e instanceof Stop) throw e
    throw new Error(signal.aborted ? 'Il salvataggio non ha risposto in tempo: riprova.' : NO_NETWORK)
  }
}

export function WorkoutEditor({
  detail,
  templates,
  owner,
  onClose,
}: Awaited<ReturnType<typeof loadForEdit>> & { onClose: (saved?: boolean) => void }) {
  const { summary } = detail
  const [opened] = useState(() => toDraft(detail.sets))
  // What is typed stays on the phone, with the workout it started from, until saved or cancelled.
  const [draft, setDraft, clear] = useDraft<{ exercises: EditExercise[]; base: string } | null>(
    `workout.${summary.id}`,
    null,
  )
  const exercises = draft?.exercises ?? opened
  const base = contentOf(detail)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // What the server may hold without it being someone else's change: what was opened, and what a save that got no answer sent.
  const known = useRef([base])
  const differs = (list: EditExercise[]) => JSON.stringify(toEditBody(detail, list)) !== base
  const change = (index: number, next: EditExercise) => {
    const list = exercises.map((e) => (e.index === index ? next : e))
    // A field with a wrong text is kept too, even when the numbers are those of before.
    if (differs(list) || list.some((e) => e.sets.some(isInvalid))) {
      setDraft({ exercises: list, base: draft?.base ?? base })
    } else clear()
  }
  const sets = exercises.flatMap((e) => e.sets)
  const wrong = sets.some(isInvalid)
  const dirty = differs(exercises)
  const stale = dirty && draft != null && draft.base !== base
  useUnsaved(dirty, saving)
  const save = () => {
    setSaving(true)
    setError(null)
    const body = toEditBody(detail, exercises)
    const sent = put(summary.id, body, owner, known.current)
    known.current = [...known.current, JSON.stringify(body)]
    sent
      .then(() => {
        clear()
        invalidateApi()
        void load('/api/last-sets').catch(() => {}) // renews the copy the phone uses without network
        onClose(true)
      })
      .catch((e: Error) => {
        setError(e.message)
        setSaving(false)
      })
  }
  return (
    <div className="stack reveal" ref={reveal} data-no-swipe>
      <PageTitle title={summary.title ?? 'Allenamento'} subtitle={`Modifica · ${formatDate(summary.startTime)}`} />
      {stale && <StaleDraft onDrop={() => clear()} onKeep={() => setDraft({ exercises, base })} />}
      {exercises.map((exercise) => (
        <Panel key={exercise.index} title={<ExerciseName title={exercise.title} />}>
          <ul className="live-sets">
            {exercise.sets.map((set, j) => (
              <SetLine
                key={set.key}
                number={j + 1}
                set={set}
                kind={templates.find((t) => t.id === exercise.templateId)?.type}
                onChange={(changes) =>
                  change(exercise.index, {
                    ...exercise,
                    sets: exercise.sets.map((s) => (s.key === set.key ? { ...s, ...changes } : s)),
                  })
                }
                onRemove={() =>
                  change(exercise.index, { ...exercise, sets: exercise.sets.filter((s) => s.key !== set.key) })
                }
              />
            ))}
          </ul>
          <div className="live-actions">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => change(exercise.index, addEditSet(exercise, summary.endTime!))}
            >
              <Plus size={16} aria-hidden="true" />
              Serie
            </button>
          </div>
        </Panel>
      ))}
      {/* What blocks the save is said in the bar, which would cover it anywhere else. */}
      <SaveBar
        dirty={dirty}
        saving={saving}
        error={
          error ??
          (wrong
            ? 'Correggi i valori segnalati prima di salvare.'
            : sets.length === 0
              ? 'Senza serie non si salva: per togliere l’allenamento usa «Elimina allenamento».'
              : null)
        }
      >
        <button className="btn" type="button" disabled={saving || wrong || stale || sets.length === 0} onClick={save}>
          <Save size={16} aria-hidden="true" />
          Salva
        </button>
        <button
          className="btn btn-ghost"
          type="button"
          disabled={saving}
          onClick={() => {
            clear()
            onClose()
          }}
        >
          Annulla
        </button>
      </SaveBar>
    </div>
  )
}
