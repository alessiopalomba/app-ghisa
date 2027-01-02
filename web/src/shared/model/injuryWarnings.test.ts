import { describe, expect, it } from 'vitest'
import type { ExerciseTemplate, Injury } from '../types/types'
import { injuriesForExercise } from './injuryWarnings'

const template = {
  id: 'press',
  primaryMuscleGroup: 'chest',
  secondaryMuscleGroups: ['shoulders'],
} as ExerciseTemplate
const injury = (status: Injury['status'], muscleGroups: string[]): Injury =>
  ({ status, muscleGroups, bodyArea: 'Spalla' }) as Injury

describe('injuriesForExercise', () => {
  it('matches primary and secondary muscles and ignores resolved injuries', () => {
    expect(
      injuriesForExercise(
        [injury('ACTIVE', ['shoulders']), injury('ACTIVE', ['legs']), injury('RESOLVED', ['chest'])],
        template,
      ),
    ).toHaveLength(1)
    expect(injuriesForExercise([injury('ACTIVE', ['chest'])], template)).toHaveLength(1)
  })

  it('returns no matches when templates are unavailable', () => {
    expect(injuriesForExercise([injury('ACTIVE', ['shoulders'])], undefined)).toEqual([])
  })
})
