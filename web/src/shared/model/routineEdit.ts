import type { ExerciseTemplate, RoutineEdit, RoutineEditExercise, RoutineEditSet } from '../types/types'

export const SET_TYPES: Record<string, string> = {
  normal: 'Normale',
  warmup: 'Riscaldamento',
  failure: 'Cedimento',
  dropset: 'Dropset',
}

export interface SetFields {
  weight: boolean
  reps: boolean
  distance: boolean
  duration: boolean
}

/** Which numbers an exercise logs, by the type Hevy gives its template. An unknown type shows everything. */
export function fieldsFor(type: string | undefined): SetFields {
  switch (type) {
    case 'weight_reps':
    case 'bodyweight_assisted_reps':
      return { weight: true, reps: true, distance: false, duration: false }
    case 'reps_only':
    case 'bodyweight_reps':
      return { weight: false, reps: true, distance: false, duration: false }
    case 'duration':
      return { weight: false, reps: false, distance: false, duration: true }
    case 'weight_duration':
      return { weight: true, reps: false, distance: false, duration: true }
    case 'distance_duration':
      return { weight: false, reps: false, distance: true, duration: true }
    case 'short_distance_weight':
      return { weight: true, reps: false, distance: true, duration: false }
    default:
      return { weight: true, reps: true, distance: true, duration: true }
  }
}

export function emptySet(type = 'normal'): RoutineEditSet {
  return {
    type,
    weightKg: null,
    reps: null,
    repRangeStart: null,
    repRangeEnd: null,
    distanceMeters: null,
    durationSeconds: null,
    customMetric: null,
  }
}

export function newExercise(template: ExerciseTemplate): RoutineEditExercise {
  return {
    templateId: template.id,
    title: template.title,
    supersetId: null,
    restSeconds: 90,
    notes: [],
    sets: [emptySet(), emptySet(), emptySet()],
  }
}

/** A copy of the list with the item at {@code from} moved to {@code to}; out-of-range moves change nothing. */
export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from < 0 || from >= list.length) return list
  const copy = [...list]
  const [item] = copy.splice(from, 1)
  copy.splice(to, 0, item)
  return copy
}

export function replaceAt<T>(list: T[], index: number, item: T): T[] {
  return list.map((existing, i) => (i === index ? item : existing))
}

export function removeAt<T>(list: T[], index: number): T[] {
  return list.filter((_, i) => i !== index)
}

/** A new set copies the last one (the usual way to add a set), without the numbers if there is none. */
export function addSet(exercise: RoutineEditExercise): RoutineEditExercise {
  const last = exercise.sets[exercise.sets.length - 1]
  return { ...exercise, sets: [...exercise.sets, last ? { ...last } : emptySet()] }
}

/** Notes are sent one per line without blank ones: the backend refuses empty notes. */
export function normalize(draft: RoutineEdit): RoutineEdit {
  return {
    ...draft,
    title: draft.title?.trim() ?? null,
    exercises: draft.exercises.map((exercise) => ({
      ...exercise,
      notes: exercise.notes.map((n) => n.trim()).filter((n) => n !== ''),
    })),
  }
}

/** The backend's limits of each number of a routine: the maximum, and whether it must be whole. */
const LIMITS = {
  restSeconds: [3600, true],
  weightKg: [1000, false],
  reps: [1000, true],
  durationSeconds: [86_400, true],
  distanceMeters: [1_000_000, false],
} as const

export type Limited = keyof typeof LIMITS

/** What to write under a field whose number cannot be saved as it is; null when it can. */
export function limitError(key: Limited, value: number | null | undefined): string | null {
  if (value == null) return null
  const [max, whole] = LIMITS[key]
  if (value >= 0 && value <= max && (!whole || Number.isInteger(value))) return null
  return `un numero${whole ? ' intero' : ''} da 0 a ${max}`
}

const SET_FIELDS = [
  ['weightKg', 'peso (kg)'],
  ['reps', 'ripetizioni'],
  ['durationSeconds', 'durata (s)'],
  ['distanceMeters', 'distanza (m)'],
] as const

function rangeErrors({ reps, repRangeEnd: max }: RoutineEditExercise['sets'][number]): string[] {
  if (max == null) return []
  const error = limitError('reps', max)
  if (error) return [`ripetizioni massime: scrivi ${error}.`]
  if (reps == null) return ['ripetizioni: scrivi anche il minimo.']
  return max < reps ? ['ripetizioni: il massimo non può essere meno del minimo.'] : []
}

/** Every number out of limits of an exercise, said with where it is. */
export function exerciseErrors(exercise: RoutineEditExercise): string[] {
  const rest = limitError('restSeconds', exercise.restSeconds)
  const own = rest ? [`Recupero: scrivi ${rest}.`] : []
  const sets = exercise.sets.flatMap((set, i) => [
    ...SET_FIELDS.flatMap(([key, label]) => {
      const error = limitError(key, set[key])
      return error ? [`Serie ${i + 1}, ${label}: scrivi ${error}.`] : []
    }),
    ...rangeErrors(set).map((error) => `Serie ${i + 1}, ${error}`),
  ])
  return [...own, ...sets]
}

/** "" gives null: an empty field means "no value", not zero. */
export function parseNumber(text: string): number | null {
  if (text.trim() === '') return null
  const value = Number(text.replace(',', '.'))
  return Number.isFinite(value) ? value : null
}
