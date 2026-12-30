import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ExerciseName } from '../components/ExerciseName'
import { searchText } from '../lib/exerciseNames'
import { muscleLabel } from '../lib/labels'
import type { ExerciseTemplate } from '../lib/types'

const MAX_SHOWN = 30

/** Search the exercise catalogue by name and add one to the routine. */
export function AddExercise({
  templates,
  onAdd,
  label = 'Aggiungi un esercizio',
  action = 'Aggiungi',
}: {
  templates: ExerciseTemplate[]
  onAdd: (template: ExerciseTemplate) => void
  label?: string
  action?: string
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const found = needle === '' ? [] : templates.filter((t) => searchText(t.title).includes(needle))
  return (
    <div className="add-exercise">
      <label className="field">
        {label}
        <input
          className="input"
          type="search"
          value={query}
          placeholder="Cerca per nome, es. squat"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {found.length > 0 && (
        <ul className="rows">
          {found.slice(0, MAX_SHOWN).map((template) => (
            <li key={template.id}>
              <span>
                <ExerciseName title={template.title} />
                <span className="mute">
                  {' '}
                  · {template.primaryMuscleGroup ? muscleLabel(template.primaryMuscleGroup) : 'altro'}
                </span>
              </span>
              <button
                className="btn btn-ghost"
                type="button"
                aria-label={`${action} ${template.title}`}
                onClick={() => {
                  onAdd(template)
                  setQuery('')
                }}
              >
                <Plus size={16} aria-hidden="true" />
                {action}
              </button>
            </li>
          ))}
        </ul>
      )}
      {found.length > MAX_SHOWN && (
        <p className="mute fineprint">Altri {found.length - MAX_SHOWN} risultati: scrivi di più per restringere.</p>
      )}
      {needle !== '' && found.length === 0 && <p className="mute fineprint">Nessun esercizio con questo nome.</p>}
    </div>
  )
}
