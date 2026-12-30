import { describe, expect, it } from 'vitest'
import { describeChanges, describeSet } from './routineDiff'
import {
  addSet,
  emptySet,
  fieldsFor,
  move,
  newExercise,
  normalize,
  parseNumber,
  removeAt,
  replaceAt,
  toRequest,
} from './routineEdit'
import type { ExerciseTemplate, RoutineEdit, RoutineEditExercise } from './types'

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
const bench = (): RoutineEditExercise => ({ ...squat(), templateId: 'tmpl-bench', title: 'Bench Press', notes: [] })
const routine = (exercises: RoutineEditExercise[], title = 'Gambe A'): RoutineEdit => ({
  id: 'r-1',
  title,
  updatedAt: '2026-12-01T10:00:00Z',
  exercises,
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

describe('request', () => {
  it('trims the title, drops blank notes and carries the version that was read', () => {
    const draft = routine([squat({ notes: ['  uno ', '', '   ', 'due'] })], '  Gambe B  ')
    const request = toRequest(draft)
    expect(request.title).toBe('Gambe B')
    expect(request.expectedUpdatedAt).toBe('2026-12-01T10:00:00Z')
    expect(request.exercises[0].notes).toEqual(['uno', 'due'])
    expect(normalize({ ...draft, title: null }).title).toBeNull()
  })
})

describe('what changes', () => {
  it('says nothing when nothing changed', () => {
    expect(describeChanges(routine([squat()]), routine([squat()]))).toEqual([])
  })

  it('describes sets in words', () => {
    expect(describeSet({ ...emptySet(), weightKg: 92.5, reps: 8 })).toBe('92,5 kg × 8')
    expect(describeSet({ ...emptySet('warmup'), weightKg: 40, reps: 8 })).toBe('Riscaldamento: 40 kg × 8')
    expect(describeSet({ ...emptySet(), weightKg: 90, repRangeStart: 6, repRangeEnd: 8 })).toBe('90 kg × 6–8')
    expect(describeSet({ ...emptySet(), repRangeStart: 6 })).toBe('× 6–?')
    expect(describeSet({ ...emptySet(), durationSeconds: 45, distanceMeters: 100, customMetric: 2.5 })).toBe(
      '45 s 100 m valore 2,5',
    )
    expect(describeSet(emptySet())).toBe('vuota')
    expect(describeSet({ ...emptySet('odd'), reps: 5 })).toBe('odd: × 5')
  })

  it('lists title, rest, superset, notes, sets and the order of exercises', () => {
    const before = routine([squat(), bench()])
    const after = routine(
      [
        bench(),
        squat({ restSeconds: 150, supersetId: 2, notes: ['altra'], sets: [{ ...emptySet(), weightKg: 95, reps: 5 }] }),
      ],
      'Gambe B',
    )
    const lines = describeChanges(before, after)
    expect(lines).toContain('Nome: «Gambe A» → «Gambe B»')
    expect(lines).toContain('Ordine degli esercizi cambiato')
    expect(lines).toContain('Squat (Barbell): recupero 120 → 150 s')
    expect(lines).toContain('Squat (Barbell): superserie nessuna → 2')
    expect(lines).toContain('Squat (Barbell): note cambiate')
    expect(lines).toContain('Squat (Barbell): serie 2 → 1')
    expect(lines).toContain('Squat (Barbell), serie 1: Riscaldamento: 40 kg × 8 → 95 kg × 5')
    expect(lines.some((l) => l.startsWith('Bench Press'))).toBe(false)
  })

  it('lists added and removed exercises, and tells the same exercise twice apart', () => {
    const before = routine([squat(), bench()])
    const after = routine([squat(), squat({ restSeconds: 60 })])
    const lines = describeChanges(before, after)
    expect(lines).toContain('Rimosso: Bench Press')
    expect(lines).toContain('Aggiunto: Squat (Barbell) (2 serie)')
    expect(lines).not.toContain('Ordine degli esercizi cambiato')
    const unnamed = describeChanges(routine([]), routine([{ ...squat(), title: null }]))
    expect(unnamed).toEqual(['Aggiunto: tmpl-squat (2 serie)'])
  })

  it('treats an empty and a missing rest or title alike only when both are empty', () => {
    expect(describeChanges(routine([squat({ restSeconds: null })]), routine([squat({ restSeconds: 60 })]))).toEqual([
      'Squat (Barbell): recupero nessuno → 60 s',
    ])
    expect(describeChanges({ ...routine([]), title: null }, routine([], ''))).toEqual([])
  })
})
