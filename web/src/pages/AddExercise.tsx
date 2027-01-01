import { Plus } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { GuideButton } from '../components/ExerciseGuide'
import { ExerciseName } from '../components/ExerciseName'
import { FUNDAMENTALS } from '../lib/basicExercises'
import { italianName, searchText, spokenName } from '../lib/exerciseNames'
import { muscleLabel } from '../lib/labels'
import type { ExerciseTemplate } from '../lib/types'

const MAX_SHOWN = 30

/** Lower is better: the title starts with the text, then a fundamental, then another title; other names last. */
function rank(t: ExerciseTemplate, needle: string): number | undefined {
  const titles = [t.title, italianName(t.title) ?? ''].map((name) => name.toLowerCase())
  const inTitle = searchText(t.title).includes(needle)
  // A copy kept on the phone before the catalogue has no aliases and no «selectable».
  if (!inTitle) return (t.aliases ?? []).some((name) => name.toLowerCase().includes(needle)) ? 3 : undefined
  if (titles.some((name) => name.startsWith(needle))) return 0
  return FUNDAMENTALS.includes(t.id) ? 1 : 2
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

type PickerProps = {
  templates: ExerciseTemplate[]
  onAdd: (template: ExerciseTemplate) => void
  label?: string
  action?: string
}

/**
 * Search the exercise catalogue by name or muscle and choose one, on a sheet that covers the page. Without
 * {@code onClose} it shows the button that opens it; with it the sheet is open and the caller owns that button.
 */
export function AddExercise({
  onClose,
  label = 'Aggiungi un esercizio',
  ...props
}: PickerProps & { onClose?: () => void }) {
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  if (onClose) return <PickerSheet {...props} label={label} onClose={onClose} />
  return (
    <div className="add-exercise">
      <button ref={opener} className="btn btn-ghost" type="button" onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        {label}
      </button>
      {open && (
        <PickerSheet
          {...props}
          label={label}
          onClose={() => {
            setOpen(false)
            opener.current?.focus()
          }}
        />
      )}
    </div>
  )
}

function PickerSheet({
  templates,
  onAdd,
  label,
  action = 'Aggiungi',
  onClose,
}: PickerProps & { label: string; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [shown, setShown] = useState(MAX_SHOWN)
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  // In the same tap that opened it, or the iPhone does not show the keyboard.
  useLayoutEffect(() => {
    const sheet = dialog.current!
    // Older engines and the tests have no modal dialog: it still shows.
    if (sheet.showModal) sheet.showModal()
    else sheet.setAttribute('open', '')
    field.current!.focus()
  }, [])
  // Closed before it goes, so the page is no longer inert when the focus moves back to it.
  const close = () => {
    dialog.current?.close?.()
    onClose()
  }
  const restart = () => {
    setShown(MAX_SHOWN)
    results.current!.scrollTop = 0
  }
  const more = () => {
    flushSync(() => setShown(shown + MAX_SHOWN))
    // The button may be gone: on to the first of the new ones.
    list.current!.children[shown].querySelector('button')!.focus()
  }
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
  const none = muscle === '' ? 'Nessun esercizio con questo nome.' : 'Nessun esercizio con questo nome e muscolo.'
  const count = found.length === 1 ? '1 risultato' : `${found.length} risultati`
  return createPortal(
    <dialog
      ref={dialog}
      className="linked-sheet picker-sheet"
      aria-label={label}
      // The events of the guide opened from here come through too: they are not for this sheet.
      onClose={(event) => event.target === event.currentTarget && onClose()}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        close()
      }}
    >
      <div className="picker-head">
        <h2>{label}</h2>
        <button className="btn btn-ghost" type="button" onClick={close}>
          Chiudi
        </button>
      </div>
      <label className="field">
        <span className="sr-only">{label}</span>
        <input
          ref={field}
          className="input"
          type="search"
          enterKeyHint="search"
          value={query}
          placeholder="Cerca per nome, es. squat"
          onChange={(e) => {
            setQuery(e.target.value)
            restart()
          }}
          // Puts the keyboard away, to see the results.
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </label>
      <label className="field">
        <span className="sr-only">Muscolo</span>
        <select
          className="input"
          value={muscle}
          onChange={(e) => {
            setMuscle(e.target.value)
            restart()
          }}
        >
          <option value="">Tutti i muscoli</option>
          {muscles.map((m) => (
            <option key={m} value={m}>
              {muscleLabel(m)}
            </option>
          ))}
        </select>
      </label>
      <div className="picker-results" ref={results}>
        <p className="mute fineprint" role="status">
          {asked && (found.length === 0 ? none : count)}
        </p>
        {!asked && <p className="mute">Scrivi un nome o scegli un muscolo.</p>}
        {found.length > 0 && (
          <ul className="rows picker-rows" ref={list}>
            {found.slice(0, shown).map((template) => (
              <li key={template.id}>
                <span>
                  <ExerciseName title={template.title} />
                  <span className="mute picker-muscle">
                    {template.primaryMuscleGroup ? muscleLabel(template.primaryMuscleGroup) : 'altro'}
                  </span>
                </span>
                <span className="row-actions">
                  <GuideButton id={template.id} title={template.title} />
                  <button
                    className="btn btn-ghost"
                    type="button"
                    aria-label={`${action} ${spokenName(template.title)}`}
                    onClick={() => {
                      close()
                      onAdd(template)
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
        {found.length > shown && (
          <button className="btn btn-ghost picker-more" type="button" onClick={more}>
            Mostra altri {Math.min(MAX_SHOWN, found.length - shown)}
          </button>
        )}
      </div>
    </dialog>,
    document.body,
  )
}
