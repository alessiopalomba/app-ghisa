/** Correcting a finished Ghisa workout: the whole of it is sent again with the same id (ADR 0028). Online only. */

import { type LiveSet, values } from '../../../shared/model/workout'
import type { SetItem, WorkoutDetail } from '../../../shared/types/types'

/** `key` keeps the fields on screen with their set when another one is removed. */
export interface EditSet extends LiveSet {
  key: string
}
export interface EditExercise {
  index: number
  templateId: string | null
  title: string
  sets: EditSet[]
}

/** The sets of a workout grouped by exercise, in the order they were done. */
export function groupByExercise(
  sets: SetItem[],
): { index: number; title: string; templateId: string | null; sets: SetItem[] }[] {
  const groups = new Map<number, SetItem[]>()
  for (const set of sets) groups.set(set.exerciseIndex, [...(groups.get(set.exerciseIndex) ?? []), set])
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([index, items]) => ({
      index,
      title: items[0].exerciseTitle ?? 'Esercizio',
      templateId: items[0].templateId,
      sets: [...items].sort((a, b) => a.setIndex - b.setIndex),
    }))
}

export const toDraft = (sets: SetItem[]): EditExercise[] =>
  groupByExercise(sets).map((group) => ({
    ...group,
    sets: group.sets.map((set) => ({
      ...values(set),
      key: crypto.randomUUID(),
      type: set.type,
      rpe: set.rpe,
      completedAt: set.completedAt ?? null,
      previous: null,
    })),
  }))

/** One more set with the numbers of the last one, ticked when that one was: inside the times of the workout. */
export function addEditSet(exercise: EditExercise, endTime: string): EditExercise {
  const last = exercise.sets[exercise.sets.length - 1]
  const set: EditSet = {
    ...values(last ?? {}),
    key: crypto.randomUUID(),
    type: last?.type ?? 'normal',
    completedAt: last?.completedAt ?? endTime,
    previous: null,
  }
  return { ...exercise, sets: [...exercise.sets, set] }
}

/** Title, routine, times and the ticks of the kept sets go back as they came; the numbering has no gaps. */
export function toEditBody({ summary }: WorkoutDetail, exercises: EditExercise[]) {
  return {
    title: summary.title,
    routineId: summary.routineId,
    startTime: summary.startTime,
    endTime: summary.endTime,
    sets: exercises
      .filter((e) => e.sets.length > 0)
      .flatMap((exercise, exerciseIndex) =>
        exercise.sets.map((set, setIndex) => ({
          exerciseIndex,
          templateId: exercise.templateId,
          exerciseTitle: exercise.title,
          setIndex,
          type: set.type,
          ...values(set),
          rpe: set.rpe ?? null,
          completedAt: set.completedAt,
        })),
      ),
  }
}
