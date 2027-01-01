import { Plus } from 'lucide-react'
import { useState } from 'react'
import { GuideButton } from '../components/ExerciseGuide'
import { ExerciseName } from '../components/ExerciseName'
import { searchText } from '../lib/exerciseNames'
import { muscleLabel } from '../lib/labels'
import type { ExerciseTemplate } from '../lib/types'

const MAX_SHOWN = 30

/** What the search box matches: the title (Hevy's also in Italian) and the other names. */
const matches = (t: ExerciseTemplate, needle: string) =>
  // A copy kept on the phone before the catalogue has no aliases and no «selectable».
  [searchText(t.title), ...(t.aliases ?? [])].some((name) => name.toLowerCase().includes(needle))

/** Search the exercise catalogue by name or muscle and add one to the routine. */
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
  const [muscle, setMuscle] = useState('')
  const needle = query.trim().toLowerCase()
  const selectable = templates.filter((t) => t.selectable !== false)
  const muscles = [...new Set(selectable.flatMap((t) => t.primaryMuscleGroup ?? []))].sort((a, b) =>
    muscleLabel(a).localeCompare(muscleLabel(b), 'it'),
  )
  const asked = needle !== '' || muscle !== ''
  const found = asked
    ? selectable.filter((t) => (muscle === '' || t.primaryMuscleGroup === muscle) && matches(t, needle))
    : []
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
      <label className="field">
        Muscolo
        <select className="input" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
          <option value="">Tutti i muscoli</option>
          {muscles.map((m) => (
            <option key={m} value={m}>
              {muscleLabel(m)}
            </option>
          ))}
        </select>
      </label>
      {found.length > 0 && (
        <ul className="rows picker-rows">
          {found.slice(0, MAX_SHOWN).map((template) => (
            <li key={template.id}>
              <span>
                <ExerciseName id={template.id} title={template.title} />
                <span className="mute">
                  {' '}
                  · {template.primaryMuscleGroup ? muscleLabel(template.primaryMuscleGroup) : 'altro'}
                </span>
              </span>
              <span className="row-actions">
                <GuideButton id={template.id} title={template.title} />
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
              </span>
            </li>
          ))}
        </ul>
      )}
      {found.length > MAX_SHOWN && (
        <p className="mute fineprint">Altri {found.length - MAX_SHOWN} risultati: scrivi di più per restringere.</p>
      )}
      {asked && found.length === 0 && (
        <p className="mute fineprint">
          {muscle === '' ? 'Nessun esercizio con questo nome.' : 'Nessun esercizio con questo nome e muscolo.'}
        </p>
      )}
    </div>
  )
}
