import { Plus, Repeat, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useMe } from '../../../shared/api/AuthGate'
import { useApi } from '../../../shared/hooks/useApi'
import { type LiveExercise, withQueued } from '../../../shared/model/workout'
import { readOutbox } from '../../../shared/offline/workoutStore'
import type { ExerciseTemplate, LastSets } from '../../../shared/types/types'
import { AddExercise } from '../../../shared/ui/AddExercise'
import { Loaded } from '../../../shared/ui/ui'

/** The catalogue, to add an exercise or to take the place of one. */
export function Picker({
  label,
  action,
  onPick,
  onClose,
}: {
  label: string
  action: string
  onClose: () => void
  onPick: (template: ExerciseTemplate, lastSets: LastSets[]) => void
}) {
  const owner = useMe()?.email ?? null
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  const lastSets = useApi<LastSets[]>('/api/last-sets')
  return (
    <Loaded state={templates}>
      {(list) => (
        <AddExercise
          templates={list}
          label={label}
          action={action}
          onClose={onClose}
          onAdd={(template) =>
            onPick(
              template,
              withQueued(
                lastSets.status === 'ok' ? lastSets.data : [],
                readOutbox()
                  .filter((p) => p.owner === owner && !p.path)
                  .map((p) => p.body),
              ),
            )
          }
        />
      )}
    </Loaded>
  )
}

// Where the focus lands when a question takes the place of the buttons.
const focusOnShow = (button: HTMLButtonElement | null) => button?.focus()

/** Under each exercise: one more set, another exercise in its place, or none. Ticked sets are lost only after a yes. */
export function ExerciseActions({
  exercise,
  onAddSet,
  onReplace,
  onRemove,
}: {
  exercise: LiveExercise
  onAddSet: () => void
  onReplace: (template: ExerciseTemplate, lastSets: LastSets[]) => void
  onRemove: () => void
}) {
  const [step, setStep] = useState<'idle' | 'replace' | 'askRemove'>('idle')
  // The exercise chosen while there are ticked sets: it waits for a yes.
  const [chosen, setChosen] = useState<[ExerciseTemplate, LastSets[]] | null>(null)
  const ticked = exercise.sets.some((s) => s.completedAt)
  // Set when a question is cancelled: its button comes back and takes the focus.
  const refocus = useRef(false)
  const replaceButton = useRef<HTMLButtonElement | null>(null)
  const close = () => {
    setChosen(null)
    setStep('idle')
  }
  const replace = (template: ExerciseTemplate, lastSets: LastSets[]) => {
    close()
    onReplace(template, lastSets)
  }
  if (chosen || step === 'askRemove') {
    return (
      <div className="live-ask">
        <p className="state" role="status">
          Le serie spuntate di questo esercizio verranno tolte.
        </p>
        <div className="form-actions">
          <button className="btn btn-danger" type="button" onClick={() => (chosen ? replace(...chosen) : onRemove())}>
            {chosen ? 'Sì, sostituiscilo' : 'Sì, toglilo'}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            ref={focusOnShow}
            onClick={() => {
              refocus.current = true
              close()
            }}
          >
            Annulla
          </button>
        </div>
      </div>
    )
  }
  return (
    <>
      <div className="live-actions">
        <button className="btn btn-ghost" type="button" aria-label="Aggiungi serie" onClick={onAddSet}>
          <Plus size={16} aria-hidden="true" />
          Serie
        </button>
        <button
          ref={(button) => {
            replaceButton.current = button
            if (button && refocus.current) {
              refocus.current = false
              button.focus()
            }
          }}
          className="btn btn-ghost"
          type="button"
          aria-label="Sostituisci esercizio"
          aria-expanded={step === 'replace'}
          onClick={() => setStep(step === 'replace' ? 'idle' : 'replace')}
        >
          <Repeat size={16} aria-hidden="true" />
          Sostituisci
        </button>
        <button
          className="btn btn-ghost"
          type="button"
          aria-label="Togli esercizio"
          onClick={() => (ticked ? setStep('askRemove') : onRemove())}
        >
          <Trash2 size={16} aria-hidden="true" />
          Togli
        </button>
      </div>
      {step === 'replace' && (
        <Picker
          label="Sostituisci con"
          action="Scegli"
          onClose={() => {
            setStep('idle')
            replaceButton.current?.focus()
          }}
          onPick={(template, lastSets) => (ticked ? setChosen([template, lastSets]) : replace(template, lastSets))}
        />
      )}
    </>
  )
}
