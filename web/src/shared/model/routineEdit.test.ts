import { describe, expect, it } from 'vitest'
import type { ExerciseTemplate, RoutineEditExercise } from '../types/types'
import { addSet, emptySet, fieldsFor, move, newExercise, parseNumber, removeAt, replaceAt } from './routineEdit'

const squat = (overrides: Partial<RoutineEditExercise> = {}): RoutineEditExercise => ({
  templateId: 'tmpl-squat',
  title: 'Squat (Barbell)',
  supersetId: null,
  restSeconds: 120,
  notes: ['Pausa in buca'],
  sets: [
    { ...emptySet('warmup'), weightKg: 40, reps: 8 },
    { ...emptySet(), weightKg: 90, repRangeStart: 6, repRangeEnd: 8 },
  ],
  ...overrides,
})
describe('list helpers', () => {
  it('moves, replaces and removes without touching the original, and ignores out-of-range moves', () => {
    const list = ['a', 'b', 'c']
    expect(move(list, 0, 1)).toEqual(['b', 'a', 'c'])
    expect(move(list, 2, 1)).toEqual(['a', 'c', 'b'])
    expect(move(list, 0, -1)).toBe(list)
    expect(move(list, 2, 3)).toBe(list)
    expect(move(list, 3, 0)).toBe(list)
    expect(replaceAt(list, 1, 'x')).toEqual(['a', 'x', 'c'])
    expect(removeAt(list, 1)).toEqual(['a', 'c'])
    expect(list).toEqual(['a', 'b', 'c'])
  })

  it('a new set copies the last one, or starts empty', () => {
    const copy = addSet(squat())
    expect(copy.sets).toHaveLength(3)
    expect(copy.sets[2]).toEqual(copy.sets[1])
    expect(copy.sets[2]).not.toBe(copy.sets[1])
    expect(addSet(squat({ sets: [] })).sets).toEqual([emptySet()])
  })

  it('a new exercise starts with three empty sets and 90 s of rest', () => {
    const template = { id: 't', title: 'Plank', type: 'duration' } as ExerciseTemplate
    const exercise = newExercise(template)
    expect(exercise).toMatchObject({ templateId: 't', title: 'Plank', restSeconds: 90, notes: [], supersetId: null })
    expect(exercise.sets).toHaveLength(3)
  })

  it('parses numbers: empty is no value, comma is a decimal point, junk is no value', () => {
    expect(parseNumber('')).toBeNull()
    expect(parseNumber('  ')).toBeNull()
    expect(parseNumber('92,5')).toBe(92.5)
    expect(parseNumber('0')).toBe(0)
    expect(parseNumber('abc')).toBeNull()
  })

  it('shows only the numbers an exercise type logs', () => {
    expect(fieldsFor('weight_reps')).toEqual({ weight: true, reps: true, distance: false, duration: false })
    expect(fieldsFor('reps_only').weight).toBe(false)
    expect(fieldsFor('bodyweight_reps').reps).toBe(true)
    expect(fieldsFor('duration')).toEqual({ weight: false, reps: false, distance: false, duration: true })
    expect(fieldsFor('weight_duration')).toMatchObject({ weight: true, duration: true, reps: false })
    expect(fieldsFor('distance_duration')).toMatchObject({ distance: true, duration: true, weight: false })
    expect(fieldsFor('short_distance_weight')).toMatchObject({ distance: true, weight: true, duration: false })
    expect(fieldsFor('bodyweight_assisted_reps')).toMatchObject({ weight: true, reps: true })
    expect(fieldsFor(undefined)).toEqual({ weight: true, reps: true, distance: true, duration: true })
  })
})
