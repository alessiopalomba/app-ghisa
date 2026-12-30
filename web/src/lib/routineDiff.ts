import { SET_TYPES } from './routineEdit'
import type { RoutineEdit, RoutineEditExercise, RoutineEditSet } from './types'

const num = (value: number): string => String(value).replace('.', ',')

/** One set in words, e.g. "90 kg × 6–8" or "Riscaldamento: 40 kg × 8". */
export function describeSet(set: RoutineEditSet): string {
  const parts: string[] = []
  if (set.weightKg != null) parts.push(`${num(set.weightKg)} kg`)
  if (set.reps != null) parts.push(`× ${set.reps}`)
  else if (set.repRangeStart != null || set.repRangeEnd != null)
    parts.push(`× ${set.repRangeStart ?? '?'}–${set.repRangeEnd ?? '?'}`)
  if (set.durationSeconds != null) parts.push(`${set.durationSeconds} s`)
  if (set.distanceMeters != null) parts.push(`${set.distanceMeters} m`)
  if (set.customMetric != null) parts.push(`valore ${num(set.customMetric)}`)
  const text = parts.length === 0 ? 'vuota' : parts.join(' ')
  return set.type === 'normal' ? text : `${SET_TYPES[set.type] ?? set.type}: ${text}`
}

const sameSet = (a: RoutineEditSet, b: RoutineEditSet): boolean => describeSet(a) === describeSet(b)
const nameOf = (exercise: RoutineEditExercise): string => exercise.title ?? exercise.templateId

/** The same exercise twice in a routine is told apart by how many came before it. */
function keyed(exercises: RoutineEditExercise[]): Map<string, RoutineEditExercise> {
  const seen = new Map<string, number>()
  return new Map(
    exercises.map((exercise) => {
      const count = (seen.get(exercise.templateId) ?? 0) + 1
      seen.set(exercise.templateId, count)
      return [`${exercise.templateId}#${count}`, exercise]
    }),
  )
}

function exerciseChanges(before: RoutineEditExercise, after: RoutineEditExercise): string[] {
  const name = nameOf(after)
  const lines: string[] = []
  if (before.restSeconds !== after.restSeconds)
    lines.push(`${name}: recupero ${before.restSeconds ?? 'nessuno'} → ${after.restSeconds ?? 'nessuno'} s`)
  if (before.supersetId !== after.supersetId)
    lines.push(`${name}: superserie ${before.supersetId ?? 'nessuna'} → ${after.supersetId ?? 'nessuna'}`)
  if (JSON.stringify(before.notes) !== JSON.stringify(after.notes)) lines.push(`${name}: note cambiate`)
  if (before.sets.length !== after.sets.length)
    lines.push(`${name}: serie ${before.sets.length} → ${after.sets.length}`)
  for (let i = 0; i < Math.min(before.sets.length, after.sets.length); i++) {
    if (!sameSet(before.sets[i], after.sets[i]))
      lines.push(`${name}, serie ${i + 1}: ${describeSet(before.sets[i])} → ${describeSet(after.sets[i])}`)
  }
  return lines
}

/** What will change on Hevy, in plain Italian lines; empty when nothing changed. */
export function describeChanges(before: RoutineEdit, after: RoutineEdit): string[] {
  const lines: string[] = []
  if ((before.title ?? '') !== (after.title ?? '')) lines.push(`Nome: «${before.title ?? ''}» → «${after.title ?? ''}»`)
  const was = keyed(before.exercises)
  const now = keyed(after.exercises)
  for (const [key, exercise] of was) if (!now.has(key)) lines.push(`Rimosso: ${nameOf(exercise)}`)
  for (const [key, exercise] of now)
    if (!was.has(key)) lines.push(`Aggiunto: ${nameOf(exercise)} (${exercise.sets.length} serie)`)
  const common = [...now.keys()].filter((key) => was.has(key))
  const orderBefore = [...was.keys()].filter((key) => now.has(key))
  if (common.some((key, i) => key !== orderBefore[i])) lines.push('Ordine degli esercizi cambiato')
  for (const key of common) lines.push(...exerciseChanges(was.get(key)!, now.get(key)!))
  return lines
}
