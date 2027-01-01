import type { Plan, PlanPhase, WorkoutSummary } from '../types/types'

/** A calendar day as `YYYY-MM-DD`, in the user's time zone: strings of this form sort and compare as dates. */
export type DayKey = string

const pad = (n: number): string => String(n).padStart(2, '0')

export function dayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Local midnight of a day (never `new Date('YYYY-MM-DD')`, which is UTC and can land on the day before). */
export function parseDay(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: DayKey, days: number): DayKey {
  const date = parseDay(key)
  date.setDate(date.getDate() + days)
  return dayKey(date)
}

export const MONTH_NAMES = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
]
export const WEEKDAY_SHORT = ['L', 'M', 'M', 'G', 'V', 'S', 'D']

export interface CalendarDay {
  key: DayKey
  inMonth: boolean
}

/** The month as whole weeks, Monday first: 4 to 6 rows of 7 days, with the days of the neighbouring months that fill them. `month` is 0-11. */
export function monthGrid(year: number, month: number): CalendarDay[] {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7 // Monday = 0
  const length = new Date(year, month + 1, 0).getDate()
  const cells = Math.ceil((offset + length) / 7) * 7
  return Array.from({ length: cells }, (_, i) => {
    const date = new Date(year, month, 1 - offset + i)
    return { key: dayKey(date), inMonth: date.getMonth() === month }
  })
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(year, month + delta, 1)
  return { year: date.getFullYear(), month: date.getMonth() }
}

/** The seven days of the week that contains `day`, Monday to Sunday. */
export function weekDays(day: Date): DayKey[] {
  const monday = new Date(day.getFullYear(), day.getMonth(), day.getDate() - ((day.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) =>
    dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)),
  )
}

/** The phase a day falls in (its dates are inclusive), or undefined outside the plan. */
export function phaseOn(plan: Plan | undefined, key: DayKey): PlanPhase | undefined {
  return plan?.phases.find((p) => p.startsOn <= key && key <= p.endsOn)
}

/** Workouts grouped by the day they started, oldest first inside a day. */
export function workoutsByDay(workouts: WorkoutSummary[]): Map<DayKey, WorkoutSummary[]> {
  const days = new Map<DayKey, WorkoutSummary[]>()
  for (const w of [...workouts].sort((a, b) => a.startTime.localeCompare(b.startTime))) {
    const key = dayKey(new Date(w.startTime))
    days.set(key, [...(days.get(key) ?? []), w])
  }
  return days
}

/** "mercoledì 24 dicembre" */
export function longDay(key: DayKey): string {
  return parseDay(key).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
}
