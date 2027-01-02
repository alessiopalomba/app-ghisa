import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { sendJson } from '../../../shared/api/api'
import { SaveBar, SaveStatus } from '../../../shared/feedback/Save'
import { useUnsaved } from '../../../shared/hooks/unsaved'
import { HttpError } from '../../../shared/hooks/useApi'
import { useDraft } from '../../../shared/model/nutrition'
import { toOwnBody } from '../../../shared/model/ownRoutine'
import { reveal } from '../../../shared/model/reveal'
import { exerciseErrors, move, newExercise, removeAt, replaceAt } from '../../../shared/model/routineEdit'
import type { ExerciseTemplate, RoutineEdit } from '../../../shared/types/types'
import { AddExercise } from '../../../shared/ui/AddExercise'
import { Panel } from '../../../shared/ui/ui'
import { ExerciseEditor } from './ExerciseEditor'

/**
 * The routine editor. In "own" mode it is a routine of Ghisa: saved straight away (new or not, the id is ours). In
 * "create" mode {@code original} is a draft from Claude's proposal, with its new id, saved the same way.
 */
export function RoutineEditor({
  original,
  resume,
  templates,
  mode,
  folders = [],
  onSaved,
  onReload,
  onChange,
  hideActions,
  cancelTo = '/schede',
}: {
  original: RoutineEdit
  /** "create" mode: the draft as it was left, when the page keeps it. */
  resume?: RoutineEdit
  templates: ExerciseTemplate[]
  mode: 'create' | 'own'
  folders?: string[]
  onSaved: (saved: RoutineEdit) => void
  onReload?: () => void
  /** The draft after each edit, for a page that saves several routines together; {@code hideActions} then leaves saving to that page. */
  onChange?: (draft: RoutineEdit) => void
  hideActions?: boolean
  cancelTo?: string
}) {
  const creating = mode === 'create'
  const own = mode === 'own'
  // Changes to an existing routine, or a new one of Ghisa, stay on the phone until saved or cancelled. A draft keeps the
  // version it started from, so the backend refuses it if the routine changed since. A proposal is not kept.
  // As it was at the start: a page may build `original` anew at every render, and the draft must not change with it.
  const [first] = useState(resume ?? original)
  const [draft, keepDraft, dropDraft] = useDraft<RoutineEdit>(
    creating ? null : `routine.${own && !original.updatedAt ? 'new' : original.id}`,
    first,
  )
  // A proposal has no stored copy to fall back to: going back to the original is an edit like any other.
  const setDraft = (next: RoutineEdit) =>
    !creating && JSON.stringify(next) === JSON.stringify(original) ? dropDraft() : keepDraft(next)
  const [error, setError] = useState<string | null>(null)
  // The routine changed (or went) since it was opened: only a reload, chosen by the user, gets past it.
  const [conflict, setConflict] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  // Which exercises are unfolded, in the order of the draft; a single one is never folded at the start.
  const [open, setOpen] = useState(() => draft.exercises.map(() => draft.exercises.length === 1))
  const dirty = JSON.stringify(draft) !== JSON.stringify(original)
  const newOwn = own && !original.updatedAt
  // A routine to create is not saved anywhere, edited or not.
  useUnsaved(!saved && (creating || dirty), saving)
  // Leaving while it saves must not bring the user back when the answer arrives.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  // The exercise just added or put in the place of another, to show once it is on screen.
  const arrived = useRef<number | null>(null)
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (arrived.current === null) return
    reveal(page.current?.querySelectorAll('.exercise-editor')[arrived.current])
    arrived.current = null
  })
  const invalid = draft.exercises.some((e) => exerciseErrors(e).length > 0)
  // A routine of Ghisa already saved and not touched: there is nothing to send.
  const unchanged = own && !!original.updatedAt && !dirty
  const report = useRef(onChange)
  report.current = onChange
  useEffect(() => {
    report.current?.(draft)
  }, [draft])
  const byId = new Map(templates.map((t) => [t.id, t]))
  const missing = [!draft.title?.trim() && 'un nome', draft.exercises.length === 0 && 'almeno un esercizio'].filter(
    Boolean,
  )

  const save = () => {
    setSaving(true)
    setError(null)
    sendJson<RoutineEdit>('PUT', `/api/own-routines/${draft.id}`, {
      ...toOwnBody(draft),
      expectedUpdatedAt: draft.updatedAt || undefined,
    })
      .then((routine) => {
        dropDraft(draft)
        if (!mounted.current) return
        setSaved(true)
        onSaved(routine)
      })
      .catch((e: unknown) => {
        setConflict(e instanceof HttpError && e.status === 409)
        setError(e instanceof Error ? e.message : 'Errore sconosciuto')
      })
      .finally(() => setSaving(false))
  }

  return (
    <div className="stack" ref={page}>
      <Panel className="routine-name">
        <div className="stack">
          <label className="field">
            Nome della scheda
            <input
              className="input"
              value={draft.title ?? ''}
              maxLength={120}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          {own && (
            <label className="field">
              Cartella (facoltativa)
              <input
                className="input"
                list="folders"
                value={draft.folder ?? ''}
                maxLength={100}
                onChange={(e) => setDraft({ ...draft, folder: e.target.value })}
              />
              <datalist id="folders">
                {folders.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </label>
          )}
        </div>
      </Panel>
      <div className="routine-exercise-list">
        {draft.exercises.map((exercise, i) => (
          <div className="routine-exercise-row" key={`${exercise.templateId}-${i}`}>
            <ExerciseEditor
              exercise={exercise}
              position={i + 1}
              template={byId.get(exercise.templateId)}
              open={!!open[i]}
              onToggle={() => setOpen(replaceAt(open, i, !open[i]))}
              first={i === 0}
              last={i === draft.exercises.length - 1}
              replaceWith={templates}
              onChange={(next) => {
                if (next.templateId !== exercise.templateId) arrived.current = i
                setDraft({ ...draft, exercises: replaceAt(draft.exercises, i, next) })
              }}
              onMove={(by) => {
                setOpen(move(open, i, i + by))
                setDraft({ ...draft, exercises: move(draft.exercises, i, i + by) })
              }}
              onRemove={() => {
                setOpen(removeAt(open, i))
                setDraft({ ...draft, exercises: removeAt(draft.exercises, i) })
              }}
            />
          </div>
        ))}
      </div>
      <div className="routine-add">
        {draft.exercises.length >= 50 ? (
          <p className="mute">Una scheda ha al massimo 50 esercizi: togline uno per aggiungerne un altro.</p>
        ) : (
          <AddExercise
            templates={templates}
            onAdd={(t) => {
              arrived.current = draft.exercises.length
              setOpen([...draft.exercises.map((_, i) => !!open[i]), true])
              setDraft({ ...draft, exercises: [...draft.exercises, newExercise(t)] })
            }}
          />
        )}
      </div>
      {own && conflict && onReload && (
        <p className="mute">
          Quello che hai scritto è ancora qui. Se avevi già premuto «Salva» senza risposta, forse è già salvato.
        </p>
      )}
      {!hideActions && missing.length > 0 && (
        <p className="mute" id="routine-missing">
          Per salvare serve {missing.join(' e ')}.
        </p>
      )}
      {invalid && <p className="state state-error">Correggi i valori segnalati prima di salvare.</p>}
      {hideActions ? (
        <SaveStatus dirty="Bozza non salvata" />
      ) : dirty || creating || newOwn || saving || error ? (
        <SaveBar saving={saving} error={error} dirty={(creating || dirty) && 'Modifiche non salvate'}>
          <button
            className="btn"
            type="button"
            aria-describedby={missing.length > 0 ? 'routine-missing' : undefined}
            disabled={saving || invalid || unchanged || missing.length > 0}
            onClick={save}
          >
            Salva scheda
          </button>
          <Link className="btn btn-ghost" to={cancelTo} onClick={() => dropDraft()}>
            Annulla
          </Link>
          {own && conflict && onReload && (
            <button className="btn btn-ghost btn-wide" type="button" onClick={onReload}>
              Ricarica la scheda (perdi le modifiche)
            </button>
          )}
        </SaveBar>
      ) : null}
    </div>
  )
}
