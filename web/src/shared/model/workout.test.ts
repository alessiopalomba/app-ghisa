import { describe, expect, it } from 'vitest'
import type { ExerciseTemplate, LastSets, RoutineEdit, SetItem } from '../types/types'
import { emptySet } from './routineEdit'
import {
  addLiveSet,
  bounded,
  changeSet,
  countSets,
  firstWeightAdvice,
  missingWeights,
  readValue,
  replaceExercise,
  startWorkout,
  toPutBody,
} from './workout'

const template = (id: string, type: string) => ({ id, title: id, type }) as ExerciseTemplate
const exercise = (templateId: string, sets: RoutineEdit['exercises'][number]['sets']) => ({
  templateId,
  title: templateId,
  supersetId: null,
  restSeconds: 90,
  notes: [],
  sets,
})
const routine: RoutineEdit = {
  id: 'r-1',
  title: 'Spinta',
  updatedAt: '',
  exercises: [
    exercise('panca', [
      { ...emptySet('warmup'), weightKg: 20, reps: 10 },
      { ...emptySet(), weightKg: 50, repRangeStart: 6, repRangeEnd: 8 },
      { ...emptySet(), weightKg: 50, reps: 8 },
    ]),
    exercise('plank', [{ ...emptySet(), durationSeconds: 30, weightKg: 5 }]),
    exercise('trazioni', []),
  ],
}
const done = (setIndex: number, over: Partial<SetItem>) =>
  ({
    exerciseIndex: 0,
    setIndex,
    type: 'normal',
    weightKg: null,
    reps: null,
    durationSeconds: null,
    distanceMeters: null,
    ...over,
  }) as SetItem
const last: LastSets[] = [
  { templateId: 'panca', workoutId: 'w', startTime: '', sets: [done(0, { weightKg: 60, reps: 7 })] },
]
const templates = [
  template('panca', 'weight_reps'),
  template('plank', 'duration'),
  template('trazioni', 'bodyweight_reps'),
]
const started = () => startWorkout(routine, templates, last, 'id-1')

describe('live workout', () => {
  it('fills the rows with last time, matching by set type, else with the routine', () => {
    const [panca, plank, trazioni] = started().exercises
    expect(panca.sets[0]).toMatchObject({ type: 'warmup', weightKg: 20, reps: 10, previous: null })
    expect(panca.sets[1]).toMatchObject({ weightKg: 60, reps: 7, previous: { weightKg: 60, reps: 7 } })
    expect(panca.sets[2]).toMatchObject({ weightKg: 50, reps: 8, previous: null })
    expect(plank.sets[0]).toMatchObject({ durationSeconds: 30, weightKg: null, reps: null })
    expect(trazioni.sets).toHaveLength(1)
  })

  it('matches last time by position, keeping apart only the warmups', () => {
    const sets = [
      done(0, { type: 'warmup', weightKg: 25, reps: 10 }),
      done(1, { weightKg: 60, reps: 8 }),
      done(2, { type: 'failure', weightKg: 62.5, reps: 6 }),
    ]
    const [panca] = startWorkout(routine, templates, [{ ...last[0], sets }], 'id-3').exercises
    expect(panca.sets.map((s) => [s.type, s.weightKg, s.reps])).toEqual([
      ['warmup', 25, 10],
      ['normal', 60, 8],
      ['normal', 62.5, 6],
    ])
  })

  it('sends only the ticked sets, numbered without gaps', () => {
    let workout = changeSet(started(), 0, 2, { completedAt: '2026-12-29T18:05:00.000Z' })
    workout = changeSet(workout, 2, 0, { reps: 9, completedAt: '2026-12-29T18:10:00.000Z' })
    expect(countSets(workout)).toEqual({ done: 2, total: 5 })
    const body = toPutBody(workout, new Date('2026-12-29T18:30:00Z'))
    expect(body).toMatchObject({
      title: 'Spinta',
      routineId: 'r-1',
      startTime: '2026-12-29T18:05:00.000Z',
      endTime: '2026-12-29T18:30:00.000Z',
    })
    expect(body.sets.map((s) => [s.exerciseIndex, s.setIndex, s.templateId])).toEqual([
      [0, 0, 'panca'],
      [1, 0, 'trazioni'],
    ])
    expect(body.sets[1]).toMatchObject({ reps: 9, weightKg: null, completedAt: '2026-12-29T18:10:00.000Z' })
    expect(body.sets[0]).not.toHaveProperty('previous')
  })

  it('sends type and RPE, and copies neither RPE nor notes where they do not belong', () => {
    const noted = { ...routine, exercises: [{ ...routine.exercises[0], notes: ['Scapole chiuse'] }] }
    let workout = startWorkout(noted, templates, [{ ...last[0], sets: [done(0, { rpe: 9 })] }], 'id-2')
    expect(workout.exercises[0].notes).toEqual(['Scapole chiuse'])
    expect(workout.exercises[0].sets[1].rpe).toBeUndefined()
    workout = changeSet(workout, 0, 2, { completedAt: '2026-12-29T18:05:00.000Z' })
    workout = changeSet(workout, 0, 2, { type: 'failure', rpe: 9.5 })
    expect(workout).toMatchObject({ edited: true })
    expect(toPutBody(workout, new Date('2026-12-29T18:30:00Z')).sets[0]).toMatchObject({
      type: 'failure',
      rpe: 9.5,
      completedAt: '2026-12-29T18:05:00.000Z',
    })
    expect(addLiveSet(workout, 0).exercises[0].sets[3]).toMatchObject({ type: 'failure', completedAt: null })
    expect(addLiveSet(workout, 0).exercises[0].sets[3].rpe).toBeUndefined()
    expect(replaceExercise(workout, 0, templates[2], []).exercises[0].notes).toEqual([])
  })

  it('ends at the last tick when "Termina" comes more than an hour later', () => {
    const workout = changeSet(started(), 0, 0, { completedAt: '2026-12-29T19:00:00.000Z' })
    expect(toPutBody(workout, new Date('2026-12-29T19:59:00Z')).endTime).toBe('2026-12-29T19:59:00.000Z')
    expect(toPutBody(workout, new Date('2027-01-02T09:00:00Z')).endTime).toBe('2026-12-29T19:00:00.000Z')
  })

  it('never lasts more than a day', () => {
    const workout = changeSet(started(), 0, 0, { completedAt: '2026-12-29T19:00:00.000Z' })
    const late = changeSet(workout, 0, 1, { completedAt: '2027-01-02T09:00:00.000Z' })
    const body = toPutBody(late, new Date('2027-01-02T09:00:00Z'))
    expect(body.endTime).toBe('2026-12-30T19:00:00.000Z')
    expect(body.sets[1].completedAt).toBe(body.endTime)
  })

  it('refuses what is not a number it can keep, instead of guessing', () => {
    for (const text of ['abc', '1.000,5', '1.000', '-5', '1001'])
      expect(readValue('weightKg', text)).toMatchObject({ value: null, error: expect.any(String) })
    expect(readValue('reps', '8,5').error).toBeDefined()
    expect([
      readValue('weightKg', '62,').value,
      readValue('weightKg', '62,5').value,
      readValue('reps', '').value,
    ]).toEqual([62, 62.5, null])
  })

  it('keeps the numbers of the server inside its limits, whole where asked', () => {
    expect([bounded('weightKg', 1200.5), bounded('reps', 8.6), bounded('reps', -1), bounded('weightKg', null)]).toEqual(
      [1000, 9, 0, null],
    )
  })

  it('lists only ticked sets of exercises where the weight is lifted', () => {
    const none = { weightKg: null, reps: 8, durationSeconds: null, distanceMeters: null }
    const done = { ...none, type: 'normal', completedAt: '2027-01-01T10:00:00Z', previous: null }
    const of = (kind: string | undefined) => ({
      key: 'k',
      templateId: 'T',
      title: 'T',
      kind,
      restSeconds: 90,
      sets: [done],
    })
    const exercises = ['weight_reps', 'weight_duration', 'bodyweight_reps', 'bodyweight_assisted_reps', undefined].map(
      of,
    )
    expect(missingWeights({ id: 'w', routineId: 'r', title: 'r', exercises })).toEqual([
      { title: 'T', number: 1 },
      { title: 'T', number: 1 },
    ])
    expect(firstWeightAdvice(of('bodyweight_reps'))).toBeNull()
    expect(firstWeightAdvice(of('bodyweight_assisted_reps'))).toMatch(/aiuto/)
    expect(firstWeightAdvice({ ...of('weight_reps'), sets: [{ ...done, previous: none }] })).toBeNull()
  })
})
