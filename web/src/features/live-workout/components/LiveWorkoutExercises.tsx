import { fieldsFor } from '../../../shared/model/routineEdit'
import { firstWeightAdvice, type LiveSet, type LiveWorkout } from '../../../shared/model/workout'
import type { ExerciseTemplate, LastSets } from '../../../shared/types/types'
import { GuideButton } from '../../../shared/ui/ExerciseGuide'
import { ExerciseName } from '../../../shared/ui/ExerciseName'
import { SetLine } from '../../../shared/ui/SetLine'
import { Panel } from '../../../shared/ui/ui'
import { ExerciseActions } from './LiveExerciseActions'

export function LiveWorkoutExercises({
  workout,
  onChange,
  onAddSet,
  onRemove,
  onReplace,
  warningFor,
}: {
  workout: LiveWorkout
  onChange: (exercise: number, set: number, changes: Partial<LiveSet>) => void
  onAddSet: (exercise: number) => void
  onRemove: (exercise: number) => void
  onReplace: (exercise: number, template: ExerciseTemplate, lastSets: LastSets[]) => void
  /** What to watch out for on an exercise, for an open injury. */
  warningFor: (templateId: string) => string | undefined
}) {
  return (
    <>
      {workout.exercises.map((exercise, i) => (
        <Panel
          key={exercise.key}
          title={<ExerciseName title={exercise.title} />}
          actions={<GuideButton id={exercise.templateId} title={exercise.title} />}
        >
          {warningFor(exercise.templateId) && <p className="live-injury">{warningFor(exercise.templateId)}</p>}
          {!!exercise.notes?.length && <p className="mute live-notes">{exercise.notes.join('\n')}</p>}
          {firstWeightAdvice(exercise) && <p className="mute live-notes">{firstWeightAdvice(exercise)}</p>}
          <div className="live-set-head" aria-hidden="true">
            <span>Serie · prima</span>
            <span>
              {[
                fieldsFor(exercise.kind).weight && 'kg',
                fieldsFor(exercise.kind).reps && 'rip.',
                fieldsFor(exercise.kind).duration && 's',
                fieldsFor(exercise.kind).distance && 'm',
                'fatta',
              ]
                .filter(Boolean)
                .map((unit) => (
                  <span key={String(unit)}>{unit}</span>
                ))}
            </span>
          </div>
          <ul className="live-sets">
            {exercise.sets.map((set, j) => (
              <SetLine
                key={j}
                id={`set-${exercise.key}-${j}`}
                number={j + 1}
                set={set}
                kind={exercise.kind}
                onChange={(changes) => onChange(i, j, changes)}
              />
            ))}
          </ul>
          <ExerciseActions
            exercise={exercise}
            onAddSet={() => onAddSet(i)}
            onRemove={() => onRemove(i)}
            onReplace={(template, lastSets) => onReplace(i, template, lastSets)}
          />
        </Panel>
      ))}
    </>
  )
}
