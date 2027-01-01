import { describe, expect, it } from 'vitest'
import type { Plan, PlanPhase, WorkoutSummary } from '../types/types'
import { addDays, dayKey, monthGrid, parseDay, phaseOn, shiftMonth, weekDays, workoutsByDay } from './calendar'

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
const plan = (phases: PlanPhase[]) =>
  ({
    id: 'p',
    name: 'Anno',
    goal: null,
    daysPerWeek: 4,
    startsOn: '2026-12-01',
    endsOn: '2027-01-04',
    status: 'ACTIVE',
    phases,
  }) as Plan
const workout = (id: string, startTime: string) => ({ id, title: id, routineId: null, startTime }) as WorkoutSummary

describe('days', () => {
  it('turns a date into a key and back without drifting a day', () => {
    expect(dayKey(new Date(2026, 11, 24, 23, 59))).toBe('2026-12-24')
    expect(parseDay('2026-12-24').getDate()).toBe(24)
    expect(parseDay('2026-12-24').getHours()).toBe(0)
  })

  it('adds days across the end of a month, a year and a leap February', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })
})

describe('monthGrid', () => {
  it('starts on a Monday and fills whole weeks (December 2026 begins on a Tuesday: 5 rows)', () => {
    const grid = monthGrid(2026, 11)

    expect(grid).toHaveLength(35)
    expect(grid[0]).toEqual({ key: '2026-11-30', inMonth: false })
    expect(grid[1]).toEqual({ key: '2026-12-01', inMonth: true })
    expect(grid.filter((d) => d.inMonth)).toHaveLength(31)
    expect(grid[34].key).toBe('2027-01-03')
  })

  it('needs only 4 rows for a February that starts on a Monday (2027), and 5 for a leap one (2028)', () => {
    expect(monthGrid(2027, 1)).toHaveLength(28)
    expect(monthGrid(2028, 1).filter((d) => d.inMonth)).toHaveLength(29)
    expect(monthGrid(2028, 1)).toHaveLength(35)
  })

  it('uses 6 rows when a 31-day month starts late in the week (May 2027 starts on a Saturday)', () => {
    expect(monthGrid(2027, 4)).toHaveLength(42)
  })
})

describe('shiftMonth', () => {
  it('moves across the year boundary both ways', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 })
    expect(shiftMonth(2027, 0, -1)).toEqual({ year: 2026, month: 11 })
    expect(shiftMonth(2026, 5, 0)).toEqual({ year: 2026, month: 5 })
  })
})

describe('weekDays', () => {
  it('is Monday to Sunday around the day, also over a month boundary and from a Sunday', () => {
    expect(weekDays(new Date(2026, 11, 24))).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ])
    expect(weekDays(new Date(2026, 11, 27))[0]).toBe('2026-12-21')
    expect(weekDays(new Date(2026, 11, 31))).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ])
  })
})

describe('phaseOn', () => {
  it('finds the phase with inclusive dates, also when it spans two months', () => {
    const p = plan([
      phase({ id: 'a', startsOn: '2026-12-01', endsOn: '2026-12-28' }),
      phase({ id: 'b', startsOn: '2026-12-29', endsOn: '2027-01-04' }),
    ])

    expect(phaseOn(p, '2026-12-01')?.id).toBe('a')
    expect(phaseOn(p, '2026-12-28')?.id).toBe('a')
    expect(phaseOn(p, '2026-12-29')?.id).toBe('b')
    expect(phaseOn(p, '2027-01-04')?.id).toBe('b')
    expect(phaseOn(p, '2026-11-30')).toBeUndefined()
    expect(phaseOn(p, '2027-01-05')).toBeUndefined()
    expect(phaseOn(undefined, '2026-12-01')).toBeUndefined()
  })
})

describe('workoutsByDay', () => {
  it('groups by local day, oldest first, and keeps two workouts of one day together', () => {
    const late = new Date(2026, 11, 24, 21, 0).toISOString()
    const early = new Date(2026, 11, 24, 7, 0).toISOString()
    const other = new Date(2026, 11, 22, 18, 0).toISOString()

    const days = workoutsByDay([workout('sera', late), workout('mattina', early), workout('altro', other)])

    expect(days.get('2026-12-24')?.map((w) => w.id)).toEqual(['mattina', 'sera'])
    expect(days.get('2026-12-22')?.map((w) => w.id)).toEqual(['altro'])
    expect(days.get('2026-12-23')).toBeUndefined()
  })
})
