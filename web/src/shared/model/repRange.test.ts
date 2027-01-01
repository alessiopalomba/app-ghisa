import { describe, expect, it } from 'vitest'
import type { ExerciseTemplate, LastSets, OwnRoutine } from '../types/types'
import { asPlans, ownExercises, toEdit, toOwnBody } from './ownRoutine'
import { exerciseErrors } from './routineEdit'
import { addLiveSet, startWorkout, toPutBody } from './workout'

const set = { type: 'normal', weightKg: 40, reps: 8, repsMax: 12, durationSeconds: null, distanceMeters: null }
const own = (sets: object[]) =>
  ({
    id: 'own-1',
    title: 'Spinta',
    folder: null,
    sourceHevyId: null,
    updatedAt: '2026-12-29T10:00:00Z',
    exercises: [{ templateId: 'T1', title: 'Panca', restSeconds: 90, notes: null, sets }],
  }) as OwnRoutine
const templates = [{ id: 'T1', title: 'Panca', type: 'weight_reps' }] as ExerciseTemplate[]

describe('rep ranges', () => {
  it('survive opening and saving a routine, and show in the list', () => {
    expect(toOwnBody(toEdit(own([set]))).exercises[0].sets[0]).toEqual(set)
    expect(asPlans([own([set])]).plans[0].exercises[0]).toMatchObject({ repRanges: '8-12' })
  })

  it('are optional: data kept from before has no field at all', () => {
    const { repsMax: _, ...old } = set
    const edit = toEdit(own([old]))
    expect(toOwnBody(edit).exercises[0].sets[0].repsMax).toBeNull()
    expect(exerciseErrors(edit.exercises[0])).toEqual([])
    expect(asPlans([own([old])]).plans[0].exercises[0]).toMatchObject({ repRanges: null })
    expect(startWorkout(edit, templates, [], 'w').exercises[0].sets[0].target).toBeUndefined()
  })

  it('of a proposal are saved whole', () => {
    const proposed = toEdit(own([set])).exercises.map((e) => ({
      ...e,
      sets: [{ ...e.sets[0], reps: null, repRangeStart: 6, repRangeEnd: 10 }],
    }))
    const edit = { ...toEdit(own([set])), exercises: ownExercises(proposed) }
    expect(toOwnBody(edit).exercises[0].sets[0]).toMatchObject({ reps: 6, repsMax: 10 })
  })

  it('must have a minimum not above the maximum', () => {
    const errors = (reps: number | null, repRangeEnd: number) => {
      const [exercise] = toEdit(own([set])).exercises
      return exerciseErrors({ ...exercise, sets: [{ ...exercise.sets[0], reps, repRangeEnd }] })
    }
    expect(errors(8, 7)).toEqual(['Serie 1, ripetizioni: il massimo non può essere meno del minimo.'])
    expect(errors(null, 12)).toEqual(['Serie 1, ripetizioni: scrivi anche il minimo.'])
    expect(errors(8, 1001)).toHaveLength(1)
    expect(errors(8, 8)).toEqual([])
  })

  it('start a workout with the minimum or last time, showing the target, which is not sent', () => {
    const first = startWorkout(toEdit(own([set])), templates, [], 'w')
    expect(first.exercises[0].sets[0]).toMatchObject({ reps: 8, target: '8-12' })

    const last = [
      { templateId: 'T1', workoutId: 'x', startTime: '2026-12-20T10:00:00Z', sets: [{ ...set, reps: 11 }] },
    ] as unknown as LastSets[]
    const again = addLiveSet(startWorkout(toEdit(own([set])), templates, last, 'w'), 0)
    expect(again.exercises[0].sets.map((s) => [s.reps, s.target])).toEqual([
      [11, '8-12'],
      [11, '8-12'],
    ])
    again.exercises[0].sets[0].completedAt = '2026-12-31T10:00:00Z'
    expect(toPutBody(again, new Date('2026-12-31T10:05:00Z')).sets[0]).not.toHaveProperty('target')
  })
})
