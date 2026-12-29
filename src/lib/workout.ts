/** The state of the workout being done: plain data and pure functions, saved on the phone at every change (ADR 0028). */
import { fieldsFor } from './routineEdit'
import type { ExerciseTemplate, LastSets, RoutineEdit, SetItem } from './types'

export interface Values { weightKg: number | null; reps: number | null; durationSeconds: number | null; distanceMeters: number | null }
/** `typed` holds the text of a field that is not a valid number: the value is empty until it is corrected. */
export interface LiveSet extends Values { type: string; completedAt: string | null; previous: Values | null; typed?: Partial<Record<keyof Values, string>> }
export interface LiveExercise { templateId: string; title: string; kind: string | undefined; restSeconds: number | null; sets: LiveSet[] }
export interface LiveWorkout { id: string; routineId: string; title: string; exercises: LiveExercise[] }

/** The limits of the backend. */
const MAX: Record<keyof Values, number> = { weightKg: 1000, reps: 1000, durationSeconds: 86400, distanceMeters: 1_000_000 }
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const KEYS = Object.keys(MAX) as (keyof Values)[]

export function bounded(key: keyof Values, value: number | null): number | null {
  if (value == null) return null
  const inside = Math.min(MAX[key], Math.max(0, value))
  return whole(key) ? Math.round(inside) : inside
}

const whole = (key: keyof Values) => key === 'reps' || key === 'durationSeconds'

/**
 * What was typed, "" being no value. At most two decimals, so "1.000" is refused instead of read as 1.
 * A number that cannot be taken gives the message to show.
 */
export function readValue(key: keyof Values, text: string): { value: number | null; error?: string } {
  const typed = text.trim()
  if (typed === '') return { value: null }
  const value = Number(typed.replace(',', '.'))
  if ((whole(key) ? /^\d+$/ : /^\d+([.,]\d{0,2})?$/).test(typed) && value <= MAX[key]) return { value }
  return { value: null, error: whole(key) ? `un numero intero da 0 a ${MAX[key]}` : `un numero da 0 a ${MAX[key]}, es. 62,5` }
}

export const isInvalid = (set: LiveSet) => Object.values(set.typed ?? {}).some((text) => text != null)

const values = (from: Partial<Values>): Values => ({
  weightKg: from.weightKg ?? null, reps: from.reps ?? null, durationSeconds: from.durationSeconds ?? null, distanceMeters: from.distanceMeters ?? null,
})

/**
 * The rows of a routine, filled with what was done last time (the nth set of a type takes the nth of that type),
 * else with the numbers of the routine.
 */
export function startWorkout(routine: RoutineEdit, templates: ExerciseTemplate[], lastSets: LastSets[], id: string): LiveWorkout {
  const seen = new Map<string, number>()
  return {
    id, routineId: routine.id, title: (routine.title?.trim() || 'Allenamento').slice(0, 200),
    exercises: routine.exercises.map((exercise) => {
      const kind = templates.find((t) => t.id === exercise.templateId)?.type
      const fields = fieldsFor(kind)
      const shown: Record<keyof Values, boolean> = {
        weightKg: fields.weight, reps: fields.reps, durationSeconds: fields.duration, distanceMeters: fields.distance,
      }
      const before: SetItem[] = [...(lastSets.find((l) => l.templateId === exercise.templateId)?.sets ?? [])]
        .sort((a, b) => a.exerciseIndex - b.exerciseIndex || a.setIndex - b.setIndex)
      const planned = exercise.sets.length > 0 ? exercise.sets : [undefined]
      return {
        templateId: exercise.templateId, title: (exercise.title || exercise.templateId).slice(0, 200), kind, restSeconds: exercise.restSeconds,
        sets: planned.map((set) => {
          const type = set?.type ?? 'normal'
          const key = `${exercise.templateId} ${type}`
          const nth = seen.get(key) ?? 0
          seen.set(key, nth + 1)
          const found = before.filter((s) => s.type === type)[nth]
          const previous = found ? values(found) : null
          const fallback = values({ ...set, reps: set?.reps ?? set?.repRangeStart })
          const filled = values({})
          for (const k of KEYS) if (shown[k]) filled[k] = bounded(k, previous?.[k] ?? fallback[k])
          return { type, completedAt: null, previous, ...filled }
        }),
      }
    }),
  }
}

export function changeSet(workout: LiveWorkout, exercise: number, set: number, changes: Partial<LiveSet>): LiveWorkout {
  return {
    ...workout,
    exercises: workout.exercises.map((e, i) => (i !== exercise ? e : { ...e, sets: e.sets.map((s, j) => (j === set ? { ...s, ...changes } : s)) })),
  }
}

export function countSets(workout: LiveWorkout): { done: number; total: number } {
  const all = workout.exercises.flatMap((e) => e.sets)
  return { done: all.filter((s) => s.completedAt).length, total: all.length }
}

const ticksOf = (workout: LiveWorkout) => workout.exercises.flatMap((e) => e.sets).flatMap((s) => (s.completedAt ? [Date.parse(s.completedAt)] : []))

/** The workout starts at the first tick, not when the screen was opened; null before it. */
export function startOf(workout: LiveWorkout): Date | null {
  const ticks = ticksOf(workout)
  return ticks.length > 0 ? new Date(Math.min(...ticks)) : null
}

/** The body of PUT /api/workouts/{id}: only the ticked sets, numbered without gaps. Needs at least one. */
export function toPutBody(workout: LiveWorkout, now: Date) {
  const ticks = ticksOf(workout)
  const start = Math.min(...ticks)
  const last = Math.max(...ticks)
  // "Termina" tapped long after the last set: the workout ended with that set. Never longer than 24 hours.
  const stopped = now.getTime() - last > HOUR_MS ? last : now.getTime()
  const end = Math.min(start + DAY_MS, Math.max(start, stopped))
  const done = workout.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.completedAt) })).filter((e) => e.sets.length > 0)
  return {
    title: workout.title, routineId: workout.routineId, startTime: new Date(start).toISOString(), endTime: new Date(end).toISOString(),
    sets: done.flatMap((exercise, exerciseIndex) => exercise.sets.map((set, setIndex) => ({
      exerciseIndex, templateId: exercise.templateId, exerciseTitle: exercise.title, setIndex, type: set.type,
      ...values(set), completedAt: new Date(Math.min(end, Date.parse(set.completedAt!))).toISOString(),
    }))),
  }
}

/** Last time's sets, counting the finished workouts not sent yet when they are newer. */
export function withQueued(lastSets: LastSets[], queued: ReturnType<typeof toPutBody>[]): LastSets[] {
  const latest = new Map(lastSets.map((last) => [last.templateId, last]))
  for (const { startTime, sets } of queued) {
    for (const templateId of new Set(sets.map((set) => set.templateId))) {
      const known = latest.get(templateId)
      if (known && Date.parse(known.startTime) >= Date.parse(startTime)) continue
      latest.set(templateId, { templateId, workoutId: '', startTime, sets: sets.filter((s) => s.templateId === templateId).map((s) => ({ ...s, rpe: null })) })
    }
  }
  return [...latest.values()]
}
