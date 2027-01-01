/** The state of the workout being done: plain data and pure functions, saved on the phone at every change (ADR 0028). */

import type { ExerciseTemplate, LastSets, RoutineEdit, RoutineEditExercise, SetItem } from '../types/types'
import { emptySet, fieldsFor, newExercise, removeAt, replaceAt } from './routineEdit'

export interface Values {
  weightKg: number | null
  reps: number | null
  durationSeconds: number | null
  distanceMeters: number | null
}
/** `typed` holds the text of a field that is not a valid number: the value is empty until it is corrected. */
export interface LiveSet extends Values {
  type: string
  rpe?: number | null
  completedAt: string | null
  previous: Values | null
  /** The planned rep range, "8-12"; absent with a single number. */
  target?: string
  typed?: Partial<Record<keyof Values, string>>
}
export interface LiveExercise {
  key: string
  templateId: string
  title: string
  notes?: string[]
  kind: string | undefined
  restSeconds: number | null
  sets: LiveSet[]
}
/** `restUntil` is when the rest ends (ms): the time left is read from the clock, so it holds through a locked screen or a reload. */
export interface LiveWorkout {
  id: string
  routineId: string
  owner?: string | null
  title: string
  exercises: LiveExercise[]
  restUntil?: number | null
  restFrom?: string
  edited?: boolean
}

const DEFAULT_REST = 90

/** The limits of the backend. */
const MAX: Record<keyof Values, number> = {
  weightKg: 1000,
  reps: 1000,
  durationSeconds: 86400,
  distanceMeters: 1_000_000,
}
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
  return {
    value: null,
    error: whole(key) ? `un numero intero da 0 a ${MAX[key]}` : `un numero da 0 a ${MAX[key]}, es. 62,5`,
  }
}

/** "8-12" for a range, "8" for a single number. */
export const repsText = (min: number, max: number | null | undefined) =>
  max != null && max > min ? `${min}-${max}` : String(min)

export const isInvalid = (set: LiveSet) => Object.values(set.typed ?? {}).some((text) => text != null)

export const values = (from: Partial<Values>): Values => ({
  weightKg: from.weightKg ?? null,
  reps: from.reps ?? null,
  durationSeconds: from.durationSeconds ?? null,
  distanceMeters: from.distanceMeters ?? null,
})

/**
 * The rows of an exercise, filled with what was done last time, else with the numbers planned. The nth warmup takes the
 * nth warmup and the nth working set the nth working set: normal, failure and dropset say how a set went, not which it was.
 * `seen` counts the sets already given to each exercise and group.
 */
function fill(
  exercise: RoutineEditExercise,
  templates: ExerciseTemplate[],
  lastSets: LastSets[],
  seen: Map<string, number>,
): LiveExercise {
  const kind = templates.find((t) => t.id === exercise.templateId)?.type
  const fields = fieldsFor(kind)
  const shown: Record<keyof Values, boolean> = {
    weightKg: fields.weight,
    reps: fields.reps,
    durationSeconds: fields.duration,
    distanceMeters: fields.distance,
  }
  const before: SetItem[] = [...(lastSets.find((l) => l.templateId === exercise.templateId)?.sets ?? [])].sort(
    (a, b) => a.exerciseIndex - b.exerciseIndex || a.setIndex - b.setIndex,
  )
  const planned = exercise.sets.length > 0 ? exercise.sets : [emptySet()]
  return {
    key: crypto.randomUUID(),
    templateId: exercise.templateId,
    title: (exercise.title || exercise.templateId).slice(0, 200),
    kind,
    notes: exercise.notes,
    restSeconds: exercise.restSeconds,
    sets: planned.map((set) => {
      const warmup = set.type === 'warmup'
      const id = `${exercise.templateId} ${warmup}`
      const nth = seen.get(id) ?? 0
      seen.set(id, nth + 1)
      const found = before.filter((s) => (s.type === 'warmup') === warmup)[nth]
      const previous = found ? values(found) : null
      const fallback = values({ ...set, reps: set.reps ?? set.repRangeStart })
      const filled = values({})
      for (const k of KEYS) if (shown[k]) filled[k] = bounded(k, previous?.[k] ?? fallback[k])
      const min = fallback.reps
      const range = shown.reps && min != null && set.repRangeEnd != null && set.repRangeEnd > min
      return {
        type: set.type,
        completedAt: null,
        previous,
        ...(range && { target: repsText(min, set.repRangeEnd) }),
        ...filled,
      }
    }),
  }
}

export function startWorkout(
  routine: RoutineEdit,
  templates: ExerciseTemplate[],
  lastSets: LastSets[],
  id: string,
): LiveWorkout {
  const seen = new Map<string, number>()
  return {
    id,
    routineId: routine.id,
    title: (routine.title?.trim() || 'Allenamento').slice(0, 200),
    exercises: routine.exercises.map((exercise) => fill(exercise, templates, lastSets, seen)),
  }
}

/** Ticking a set starts the rest of its exercise; unticking that same set stops it. Anything typed is worth keeping. */
export function changeSet(workout: LiveWorkout, exercise: number, set: number, changes: Partial<LiveSet>): LiveWorkout {
  const { restSeconds, sets } = workout.exercises[exercise]
  const rest = restSeconds ?? DEFAULT_REST
  let timer: Partial<LiveWorkout> = {}
  if (changes.completedAt) {
    timer = {
      restUntil: rest > 0 ? Date.parse(changes.completedAt) + rest * 1000 : null,
      restFrom: changes.completedAt,
    }
  } else if (changes.completedAt === null && sets[set].completedAt === workout.restFrom) {
    timer = { restUntil: null }
  }
  return {
    ...workout,
    ...timer,
    ...(Object.keys(changes).some((key) => key !== 'completedAt') && { edited: true }),
    exercises: workout.exercises.map((e, i) =>
      i !== exercise ? e : { ...e, sets: e.sets.map((s, j) => (j === set ? { ...s, ...changes } : s)) },
    ),
  }
}

// The changes below are for this workout only: the routine is never written.

const editExercises = (workout: LiveWorkout, exercises: LiveExercise[]): LiveWorkout => ({
  ...workout,
  edited: true,
  exercises,
})

/** Same number and type of sets and same rest, with the numbers of the other exercise. */
export function replaceExercise(
  workout: LiveWorkout,
  index: number,
  template: ExerciseTemplate,
  lastSets: LastSets[],
): LiveWorkout {
  const old = workout.exercises[index]
  const next = {
    ...newExercise(template),
    restSeconds: old.restSeconds,
    sets: old.sets.map((set) => emptySet(set.type)),
  }
  return editExercises(workout, replaceAt(workout.exercises, index, fill(next, [template], lastSets, new Map())))
}

export function addExercise(workout: LiveWorkout, template: ExerciseTemplate, lastSets: LastSets[]): LiveWorkout {
  return editExercises(workout, [...workout.exercises, fill(newExercise(template), [template], lastSets, new Map())])
}

export function removeExercise(workout: LiveWorkout, index: number): LiveWorkout {
  return editExercises(workout, removeAt(workout.exercises, index))
}

/** One more set, with the numbers of the last one. */
export function addLiveSet(workout: LiveWorkout, index: number): LiveWorkout {
  const exercise = workout.exercises[index]
  const last = exercise.sets[exercise.sets.length - 1]
  const set: LiveSet = { ...values(last), type: last.type, target: last.target, completedAt: null, previous: null }
  return editExercises(workout, replaceAt(workout.exercises, index, { ...exercise, sets: [...exercise.sets, set] }))
}

/** The weight is what is lifted: not for bodyweight, nor for assisted machines (0 help is fine), nor an unknown kind. */
const liftsWeight = (kind: string | undefined) =>
  kind !== undefined && kind !== 'bodyweight_assisted_reps' && fieldsFor(kind).weight

/** What to say about the first weight: nothing when there is a "last time" or no weight to choose. */
export function firstWeightAdvice({ kind, sets }: LiveExercise): string | null {
  if (kind === undefined || !fieldsFor(kind).weight || sets.some((s) => s.previous)) return null
  return kind === 'bodyweight_assisted_reps'
    ? 'Qui i kg sono l’aiuto della macchina: più sono, più è facile. Parti con un aiuto che ti lascia controllare tutte le ripetizioni previste.'
    : 'Primo peso: parti leggero, con un peso che controlli bene fino alla fine della serie. Se è troppo, abbassalo.'
}

/** Ticked sets that would be saved with no weight or 0: which exercise, and which of its sets. */
export const missingWeights = (workout: LiveWorkout) =>
  workout.exercises
    .filter((e) => liftsWeight(e.kind))
    .flatMap((e) => e.sets.flatMap((s, i) => (s.completedAt && !s.weightKg ? [{ title: e.title, number: i + 1 }] : [])))

export function countSets(workout: LiveWorkout): { done: number; total: number } {
  const all = workout.exercises.flatMap((e) => e.sets)
  return { done: all.filter((s) => s.completedAt).length, total: all.length }
}

const ticksOf = (workout: LiveWorkout) =>
  workout.exercises.flatMap((e) => e.sets).flatMap((s) => (s.completedAt ? [Date.parse(s.completedAt)] : []))

/** What «Oggi» says about the workout just ended; passed in the navigation state. */
export interface Finished {
  id: string
  title: string
  sets: number
  exercises: number
  /** The day it ended. */
  day: string
}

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
  const done = workout.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.completedAt) }))
    .filter((e) => e.sets.length > 0)
  return {
    title: workout.title,
    routineId: workout.routineId,
    startTime: new Date(start).toISOString(),
    endTime: new Date(end).toISOString(),
    sets: done.flatMap((exercise, exerciseIndex) =>
      exercise.sets.map((set, setIndex) => ({
        exerciseIndex,
        templateId: exercise.templateId,
        exerciseTitle: exercise.title,
        setIndex,
        type: set.type,
        ...values(set),
        ...(set.rpe != null && { rpe: set.rpe }),
        completedAt: new Date(Math.min(end, Date.parse(set.completedAt!))).toISOString(),
      })),
    ),
  }
}

/** Last time's sets, counting the finished workouts not sent yet when they are newer. */
export function withQueued(lastSets: LastSets[], queued: ReturnType<typeof toPutBody>[]): LastSets[] {
  const latest = new Map(lastSets.map((last) => [last.templateId, last]))
  for (const { startTime, sets } of queued) {
    for (const templateId of new Set(sets.map((set) => set.templateId))) {
      const known = latest.get(templateId)
      if (known && Date.parse(known.startTime) >= Date.parse(startTime)) continue
      latest.set(templateId, {
        templateId,
        workoutId: '',
        startTime,
        sets: sets.filter((s) => s.templateId === templateId).map((s) => ({ ...s, rpe: null })),
      })
    }
  }
  return [...latest.values()]
}
