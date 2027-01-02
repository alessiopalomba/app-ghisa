import type { ExerciseTemplate, Injury } from '../types/types'

const clean = (value: string) => value.trim().toLocaleLowerCase('it-IT')

/** Active injuries that overlap an exercise's primary or secondary muscle groups. */
export function injuriesForExercise(injuries: Injury[], template: ExerciseTemplate | undefined): Injury[] {
  if (!template) return []
  const muscles = new Set(
    // Older copies kept on the phone may lack a list: the workout must open all the same.
    [template.primaryMuscleGroup, ...(template.secondaryMuscleGroups ?? [])]
      .filter((muscle): muscle is string => muscle != null)
      .map(clean),
  )
  return injuries.filter(
    (injury) => injury.status !== 'RESOLVED' && injury.muscleGroups?.some((muscle) => muscles.has(clean(muscle))),
  )
}
