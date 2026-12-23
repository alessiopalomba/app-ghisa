import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Loaded, PageTitle, Panel } from '../components/ui'
import { sendJson } from '../lib/api'
import { describeChanges } from '../lib/routineDiff'
import { move, newExercise, normalize, removeAt, replaceAt, toRequest } from '../lib/routineEdit'
import type { ExerciseTemplate, RoutineEdit } from '../lib/types'
import { useApi } from '../lib/useApi'
import { AddExercise } from './AddExercise'
import { ExerciseEditor } from './ExerciseEditor'

type Step = 'edit' | 'review'

function Editor({ original, templates, onSaved, onReload }: {
  original: RoutineEdit; templates: ExerciseTemplate[]; onSaved: (saved: RoutineEdit) => void; onReload: () => void
}) {
  const [draft, setDraft] = useState<RoutineEdit>(original)
  const [step, setStep] = useState<Step>('edit')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const byId = new Map(templates.map((t) => [t.id, t]))
  const changes = describeChanges(normalize(original), normalize(draft))

  const save = () => {
    setSaving(true)
    setError(null)
    sendJson<RoutineEdit>('PUT', `/api/routines/${original.id}`, toRequest(draft))
      .then(onSaved)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setSaving(false))
  }

  if (step === 'review') {
    return (
      <Panel title="Rivedi le modifiche">
        {changes.length === 0 ? <p className="state">Nessuna modifica rispetto a Hevy.</p> : (
          <ul className="changes">{changes.map((line) => <li key={line}>{line}</li>)}</ul>
        )}
        <p className="mute fineprint">
          Salvando, la scheda cambia anche nell'app Hevy. Prima di scrivere controllo che su Hevy non sia cambiato nulla e
          tengo copia della versione precedente.
        </p>
        {error && <p className="state state-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button className="btn" type="button" disabled={saving || changes.length === 0} onClick={save}>Salva su Hevy</button>
          <button className="btn btn-ghost" type="button" disabled={saving} onClick={() => setStep('edit')}>Torna alle modifiche</button>
          {error && <button className="btn btn-ghost" type="button" onClick={onReload}>Ricarica la scheda da Hevy</button>}
        </div>
      </Panel>
    )
  }
  return (
    <>
      <Panel title="Nome">
        <label className="field">Nome della scheda
          <input className="input" value={draft.title ?? ''} maxLength={120} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </label>
      </Panel>
      {draft.exercises.map((exercise, i) => (
        <Panel key={`${exercise.templateId}-${i}`} title={`Esercizio ${i + 1}`}>
          <ExerciseEditor exercise={exercise} template={byId.get(exercise.templateId)} first={i === 0} last={i === draft.exercises.length - 1}
            onChange={(next) => setDraft({ ...draft, exercises: replaceAt(draft.exercises, i, next) })}
            onMove={(by) => setDraft({ ...draft, exercises: move(draft.exercises, i, i + by) })}
            onRemove={() => setDraft({ ...draft, exercises: removeAt(draft.exercises, i) })} />
        </Panel>
      ))}
      <Panel title="Aggiungi">
        <AddExercise templates={templates} onAdd={(t) => setDraft({ ...draft, exercises: [...draft.exercises, newExercise(t)] })} />
      </Panel>
      <div className="form-actions">
        <button className="btn" type="button" onClick={() => setStep('review')}>Rivedi le modifiche</button>
        <Link className="btn btn-ghost" to="/schede">Annulla</Link>
      </div>
    </>
  )
}

export function RoutineEditorPage() {
  const { id } = useParams()
  const [reload, setReload] = useState(0)
  const [saved, setSaved] = useState(false)
  const routine = useApi<RoutineEdit>(`/api/routines/${id}`, reload)
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  return (
    <>
      <PageTitle title="Modifica scheda" subtitle="Le modifiche passano anche su Hevy, dopo la tua conferma" />
      {saved && (
        <p className="state state-ok" role="status">
          Salvata anche su Hevy. <Link className="link" to="/schede">Torna alle schede</Link>
        </p>
      )}
      <Loaded state={routine}>
        {(current) => (
          <Loaded state={templates}>
            {(list) => (
              <Editor key={current.updatedAt} original={current} templates={list}
                onSaved={() => { setSaved(true); setReload((n) => n + 1) }}
                onReload={() => { setSaved(false); setReload((n) => n + 1) }} />
            )}
          </Loaded>
        )}
      </Loaded>
    </>
  )
}
