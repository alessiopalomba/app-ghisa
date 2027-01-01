import { describe, expect, it } from 'vitest'
import type { Plan, PlanPhase, RoutinePlan, WorkoutSummary } from '../types/types'
import { followedPhase, nextRoutine, phaseProgress } from './today'

const phase = (over: Partial<PlanPhase>): PlanPhase => ({
  id: 'f',
  position: 0,
  kind: 'ACCUMULATION',
  name: 'Volume',
  weeks: 4,
  notes: null,
  startsOn: '2026-12-01',
  endsOn: '2026-12-28',
  state: 'CURRENT',
  daysLeft: 4,
  routineIds: [],
  ...over,
})
const routine = (id: string, title: string): RoutinePlan => ({ id, title, folderId: null, exercises: [] })
const workout = (routineId: string | null, title: string | null, startTime: string): WorkoutSummary =>
  ({
    id: `w-${startTime}`,
    title,
    routineId,
    startTime,
    durationMinutes: 60,
    exercises: 5,
    sets: 20,
    volumeKg: 5000,
  }) as WorkoutSummary

describe('followedPhase', () => {
  it('is the first phase that is not over', () => {
    const plan = {
      phases: [
        phase({ id: 'a', state: 'ENDED' }),
        phase({ id: 'b', state: 'DUE' }),
        phase({ id: 'c', state: 'UPCOMING' }),
      ],
    } as Plan

    expect(followedPhase(plan)?.id).toBe('b')
    expect(followedPhase({ phases: [phase({ state: 'ENDED' })] } as Plan)).toBeUndefined()
  })
})

describe('phaseProgress', () => {
  it('counts the week and the share of the phase gone by today', () => {
    expect(phaseProgress(phase({}), new Date(2026, 11, 1))).toEqual({ week: 1, weeks: 4, percent: 4 })
    expect(phaseProgress(phase({}), new Date(2026, 11, 9))).toEqual({ week: 2, weeks: 4, percent: 32 })
    expect(phaseProgress(phase({}), new Date(2026, 11, 28))).toEqual({ week: 4, weeks: 4, percent: 100 })
  })

  it('stays in range before the start and after the end', () => {
    expect(phaseProgress(phase({}), new Date(2026, 10, 20))).toEqual({ week: 1, weeks: 4, percent: 0 })
    expect(phaseProgress(phase({}), new Date(2027, 0, 20))).toEqual({ week: 4, weeks: 4, percent: 100 })
  })
})

describe('nextRoutine', () => {
  const routines = [routine('r1', 'Upper A'), routine('r2', 'Lower'), routine('r3', 'Upper B')]

  it('is the routine never done, else the one done longest ago', () => {
    const p = phase({ routineIds: ['r1', 'r2', 'r3'] })
    const done = [workout('r1', 'Upper A', '2026-12-20T10:00:00Z'), workout('r2', 'Lower', '2026-12-18T10:00:00Z')]

    expect(nextRoutine(p, routines, done)?.id).toBe('r3')
    expect(nextRoutine(p, routines, [...done, workout('r3', 'Upper B', '2026-12-21T10:00:00Z')])?.id).toBe('r2')
  })

  it('matches a workout without a routine id by its title, and keeps the phase order on a tie', () => {
    const p = phase({ routineIds: ['r1', 'r2'] })

    expect(nextRoutine(p, routines, [workout(null, 'Upper A', '2026-12-20T10:00:00Z')])?.id).toBe('r2')
    expect(nextRoutine(p, routines, [])?.id).toBe('r1')
  })

  it('ignores routines that are not stored, and is null when none is', () => {
    expect(nextRoutine(phase({ routineIds: ['x', 'r2'] }), routines, [])?.id).toBe('r2')
    expect(nextRoutine(phase({ routineIds: ['x'] }), routines, [])).toBeNull()
    expect(nextRoutine(phase({ routineIds: [] }), routines, [])).toBeNull()
  })
})
