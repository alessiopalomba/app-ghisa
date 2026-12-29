/** The state of the workout being done: plain data and pure functions, saved on the phone at every change (ADR 0028). */
import { fieldsFor } from './routineEdit'
import type { ExerciseTemplate, LastSets, RoutineEdit, SetItem } from './types'

export interface Values { weightKg: number | null; reps: number | null; durationSeconds: number | null; distanceMeters: number | null }
export interface LiveSet extends Values { type: string; completedAt: string | null; previous: Values | null }
export interface LiveExercise { templateId: string; title: string; kind: string | undefined; restSeconds: number | null; sets: LiveSet[] }
export interface LiveWorkout { id: string; routineId: string; title: string; startTime: string; exercises: LiveExercise[] }

/** The limits of the backend. */
const MAX: Record<keyof Values, number> = { weightKg: 1000, reps: 1000, durationSeconds: 86400, distanceMeters: 1_000_000 }
const DAY_MS = 24 * 60 * 60 * 1000
const KEYS = Object.keys(MAX) as (keyof Values)[]

export function bounded(key: keyof Values, value: number | null): number | null {
  if (value == null) return null
  const inside = Math.min(MAX[key], Math.max(0, value))
  return key === 'reps' || key === 'durationSeconds' ? Math.round(inside) : inside
}

const values = (from: Partial<Values>): Values => ({
  weightKg: from.weightKg ?? null, reps: from.reps ?? null, durationSeconds: from.durationSeconds ?? null, distanceMeters: from.distanceMeters ?? null,
})

/**
 * The rows of a routine, filled with what was done last time (the nth set of a type takes the nth of that type),
 * else with the numbers of the routine.
 */
export function startWorkout(routine: RoutineEdit, templates: ExerciseTemplate[], lastSets: LastSets[], id: string, now: Date): LiveWorkout {
  const seen = new Map<string, number>()
  return {
    id, routineId: routine.id, title: (routine.title?.trim() || 'Allenamento').slice(0, 200), startTime: now.toISOString(),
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

/** The body of PUT /api/workouts/{id}: only the ticked sets, numbered without gaps. */
export function toPutBody(workout: LiveWorkout, now: Date) {
  const start = Date.parse(workout.startTime)
  const ticks = workout.exercises.flatMap((e) => e.sets).flatMap((s) => (s.completedAt ? [Date.parse(s.completedAt)] : []))
  // Left open for more than a day: it ended at the last tick, and never later than 24 hours after the start.
  const stopped = now.getTime() - start > DAY_MS ? Math.max(start, ...ticks) : now.getTime()
  const end = Math.min(start + DAY_MS, Math.max(start, stopped))
  const done = workout.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.completedAt) })).filter((e) => e.sets.length > 0)
  return {
    title: workout.title, routineId: workout.routineId, startTime: workout.startTime, endTime: new Date(end).toISOString(),
    sets: done.flatMap((exercise, exerciseIndex) => exercise.sets.map((set, setIndex) => ({
      exerciseIndex, templateId: exercise.templateId, exerciseTitle: exercise.title, setIndex, type: set.type,
      ...values(set), completedAt: new Date(Math.min(end, Date.parse(set.completedAt!))).toISOString(),
    }))),
  }
}
