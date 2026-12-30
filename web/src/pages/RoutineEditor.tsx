import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SaveBar, SaveStatus } from '../components/Save'
import { Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import { useDraft } from '../lib/nutrition'
import { toOwnBody } from '../lib/ownRoutine'
import { describeChanges } from '../lib/routineDiff'
import {
  exerciseErrors,
  move,
  newExercise,
  normalize,
  removeAt,
  replaceAt,
  toCreateRequest,
  toRequest,
} from '../lib/routineEdit'
import type { ExerciseTemplate, RoutineEdit } from '../lib/types'
import { useUnsaved } from '../lib/unsaved'
import { HttpError } from '../lib/useApi'
import { AddExercise } from './AddExercise'
import { ExerciseEditor } from './ExerciseEditor'

type Step = 'edit' | 'review'

/**
 * The routine editor: edit, review what changes, save. In "update" mode it saves over a routine Hevy has; in "create"
 * mode {@code original} is the empty starting point (or a draft from Claude's proposal) and saving makes a new routine.
 * In "own" mode it is a routine of Ghisa: saved straight away (new or not, the id is ours), Hevy is not involved.
 */
export function RoutineEditor({
  original,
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
  templates: ExerciseTemplate[]
  mode: 'update' | 'create' | 'own'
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
  const [first] = useState(original)
  const [draft, keepDraft, dropDraft] = useDraft<RoutineEdit>(
    creating ? null : `routine.${own && !original.updatedAt ? 'new' : original.id}`,
    first,
  )
  const setDraft = (next: RoutineEdit) =>
    JSON.stringify(next) === JSON.stringify(original) ? dropDraft() : keepDraft(next)
  const [step, setStep] = useState<Step>('edit')
  const [error, setError] = useState<string | null>(null)
  // The routine changed (or went) since it was opened: only a reload, chosen by the user, gets past it.
  const [conflict, setConflict] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  // Which exercises are unfolded, in the order of the draft; a single one is never folded at the start.
  const [open, setOpen] = useState(() => draft.exercises.map(() => draft.exercises.length === 1))
  const dirty = JSON.stringify(draft) !== JSON.stringify(original)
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
  const invalid = draft.exercises.some((e) => exerciseErrors(e).length > 0)
  // A routine of Ghisa already saved and not touched: there is nothing to send.
  const unchanged = own && !!original.updatedAt && !dirty
  const report = useRef(onChange)
  report.current = onChange
  useEffect(() => {
    report.current?.(draft)
  }, [draft])
  const byId = new Map(templates.map((t) => [t.id, t]))
  const base: RoutineEdit = creating ? { ...original, title: '', exercises: [] } : original
  const changes = describeChanges(normalize(base), normalize(draft))
  const missing = [!draft.title?.trim() && 'un nome', draft.exercises.length === 0 && 'almeno un esercizio'].filter(
    Boolean,
  )

  const save = () => {
    setSaving(true)
    setError(null)
    const request = own
      ? sendJson<RoutineEdit>('PUT', `/api/own-routines/${draft.id}`, {
          ...toOwnBody(draft),
          expectedUpdatedAt: draft.updatedAt || undefined,
        })
      : creating
        ? sendJson<RoutineEdit>('POST', '/api/routines', toCreateRequest(draft))
        : sendJson<RoutineEdit>('PUT', `/api/routines/${original.id}`, toRequest(draft))
    request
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

  if (step === 'review') {
    return (
      <div className="stack">
        <Panel title="Rivedi le modifiche">
          {changes.length === 0 ? (
            <p className="state">Nessuna modifica rispetto a Hevy.</p>
          ) : (
            <ul className="changes">
              {changes.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
          <p className="mute fineprint">
            {creating
              ? "Creando, la scheda compare anche nell'app Hevy, nella cartella predefinita. Se la crei per sbaglio la cancelli da lì: Ghisa non cancella mai nulla su Hevy."
              : "Salvando, la scheda cambia anche nell'app Hevy. Prima di scrivere controllo che su Hevy non sia cambiato nulla e tengo copia della versione precedente."}
          </p>
          <SaveBar saving={saving} error={error} dirty={changes.length > 0 && 'Non ancora salvata su Hevy'}>
            <button className="btn" type="button" disabled={saving || invalid || changes.length === 0} onClick={save}>
              {creating ? 'Crea su Hevy' : 'Salva su Hevy'}
            </button>
            <button className="btn btn-ghost" type="button" disabled={saving} onClick={() => setStep('edit')}>
              Torna alle modifiche
            </button>
            {error && onReload && (
              <button className="btn btn-ghost btn-wide" type="button" onClick={onReload}>
                Ricarica la scheda da Hevy
              </button>
            )}
          </SaveBar>
        </Panel>
      </div>
    )
  }
  return (
    <div className="stack">
      <Panel title="Nome">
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
      </Panel>
      {draft.exercises.map((exercise, i) => (
        <Panel key={`${exercise.templateId}-${i}`}>
          <ExerciseEditor
            exercise={exercise}
            position={i + 1}
            template={byId.get(exercise.templateId)}
            open={!!open[i]}
            onToggle={() => setOpen(replaceAt(open, i, !open[i]))}
            first={i === 0}
            last={i === draft.exercises.length - 1}
            replaceWith={own ? templates : undefined}
            onChange={(next) => setDraft({ ...draft, exercises: replaceAt(draft.exercises, i, next) })}
            onMove={(by) => {
              setOpen(move(open, i, i + by))
              setDraft({ ...draft, exercises: move(draft.exercises, i, i + by) })
            }}
            onRemove={() => {
              setOpen(removeAt(open, i))
              setDraft({ ...draft, exercises: removeAt(draft.exercises, i) })
            }}
          />
        </Panel>
      ))}
      <Panel title="Aggiungi">
        {own && draft.exercises.length >= 50 ? (
          <p className="mute">Una scheda ha al massimo 50 esercizi: togline uno per aggiungerne un altro.</p>
        ) : (
          <AddExercise
            templates={templates}
            onAdd={(t) => {
              setOpen([...draft.exercises.map((_, i) => !!open[i]), true])
              setDraft({ ...draft, exercises: [...draft.exercises, newExercise(t)] })
            }}
          />
        )}
      </Panel>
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
      ) : (
        <SaveBar
          saving={saving}
          error={own ? error : null}
          dirty={(creating || dirty) && 'Modifiche non salvate'}
          idle={unchanged && 'Nessuna modifica'}
        >
          {own ? (
            <button
              className="btn"
              type="button"
              aria-describedby={missing.length > 0 ? 'routine-missing' : undefined}
              disabled={saving || invalid || unchanged || missing.length > 0}
              onClick={save}
            >
              Salva scheda
            </button>
          ) : (
            <button
              className="btn"
              type="button"
              aria-describedby={missing.length > 0 ? 'routine-missing' : undefined}
              disabled={invalid || missing.length > 0}
              onClick={() => setStep('review')}
            >
              Rivedi le modifiche
            </button>
          )}
          <Link className="btn btn-ghost" to={cancelTo} onClick={() => dropDraft()}>
            Annulla
          </Link>
          {own && conflict && onReload && (
            <button className="btn btn-ghost btn-wide" type="button" onClick={onReload}>
              Ricarica la scheda (perdi le modifiche)
            </button>
          )}
        </SaveBar>
      )}
    </div>
  )
}
