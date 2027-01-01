import { Plus } from 'lucide-react'
import { useState } from 'react'
import { GuideButton } from '../components/ExerciseGuide'
import { ExerciseName } from '../components/ExerciseName'
import { FUNDAMENTALS } from '../lib/basicExercises'
import { italianName, searchText } from '../lib/exerciseNames'
import { muscleLabel } from '../lib/labels'
import type { ExerciseTemplate } from '../lib/types'

const MAX_SHOWN = 30

/** Lower is better: the title starts with the text, then a fundamental, then another title; other names last. */
function rank(t: ExerciseTemplate, needle: string): number | undefined {
  const titles = [t.title, italianName(t.title) ?? ''].map((name) => name.toLowerCase())
  const inTitle = searchText(t.title).includes(needle)
  // A copy kept on the phone before the catalogue has no aliases and no «selectable».
  if (!inTitle && !(t.aliases ?? []).some((name) => name.toLowerCase().includes(needle))) return undefined
  if (titles.some((name) => name.startsWith(needle))) return 0
  if (FUNDAMENTALS.includes(t.id)) return 1
  return inTitle ? 2 : 3
}

const commonness = (id: string) => {
  const at = FUNDAMENTALS.indexOf(id)
  return at < 0 ? FUNDAMENTALS.length : at
}

/** What matches, best first: only the first ones are shown, so the basic exercises must not be lost below them. */
function search(templates: ExerciseTemplate[], needle: string): ExerciseTemplate[] {
  return templates
    .flatMap((t) => {
      const tier = rank(t, needle)
      return tier === undefined ? [] : [{ t, tier }]
    })
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        commonness(a.t.id) - commonness(b.t.id) ||
        a.t.title.length - b.t.title.length ||
        a.t.title.localeCompare(b.t.title, 'it'),
    )
    .map(({ t }) => t)
}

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
    ? search(
        selectable.filter((t) => muscle === '' || t.primaryMuscleGroup === muscle),
        needle,
      )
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
