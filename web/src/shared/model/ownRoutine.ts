/** Own routines (ADR 0029) seen as the shapes the existing pages already know. */

import type { OwnRoutine, RoutineEdit, RoutineFolder, RoutinePlan } from '../types/types'
import { emptySet, normalize } from './routineEdit'
import { bounded, repsText } from './workout'

export function toEdit(own: OwnRoutine): RoutineEdit {
  return {
    id: own.id,
    title: own.title,
    folder: own.folder,
    updatedAt: own.updatedAt,
    exercises: own.exercises.map((e) => ({
      templateId: e.templateId,
      title: e.title,
      supersetId: null,
      restSeconds: e.restSeconds,
      notes: e.notes ? e.notes.split('\n') : [],
      sets: e.sets.map((s) => ({
        ...emptySet(s.type),
        weightKg: s.weightKg,
        reps: s.reps,
        // With a range `reps` is its lower end and `repRangeEnd` its upper one.
        repRangeEnd: s.repsMax ?? null,
        durationSeconds: s.durationSeconds,
        distanceMeters: s.distanceMeters,
      })),
    })),
  }
}

/** The body of PUT /api/own-routines/{id}, numbers kept within the backend's limits. */
export function toOwnBody(draft: RoutineEdit) {
  const { title, folder, exercises } = normalize(draft)
  return {
    title,
    folder: folder?.trim() || null,
    exercises: exercises.map((e) => ({
      templateId: e.templateId,
      title: (e.title || e.templateId).slice(0, 200),
      restSeconds: e.restSeconds == null ? null : Math.min(3600, Math.max(0, Math.round(e.restSeconds))),
      notes: e.notes.join('\n').slice(0, 1000) || null,
      sets: e.sets.map((s) => ({
        type: s.type,
        weightKg: bounded('weightKg', s.weightKg),
        reps: bounded('reps', s.reps ?? s.repRangeStart),
        repsMax: bounded('reps', s.repRangeEnd),
        durationSeconds: bounded('durationSeconds', s.durationSeconds),
        distanceMeters: bounded('distanceMeters', s.distanceMeters),
      })),
    })),
  }
}

/** The targets of the working sets, "8-12" or "8-12, 15", when at least one is a range. */
function repRanges(sets: OwnRoutine['exercises'][number]['sets']): string | null {
  const working = sets.filter((s) => s.type !== 'warmup' && s.reps != null)
  if (!working.some((s) => repsText(s.reps!, s.repsMax).includes('-'))) return null
  return [...new Set(working.map((s) => repsText(s.reps!, s.repsMax)))].join(', ')
}

/** As routines of the list, with a made-up numeric id for each folder name so the same grouping applies. */
export function asPlans(own: OwnRoutine[]): { plans: RoutinePlan[]; folders: RoutineFolder[] } {
  const names = [...new Set(own.flatMap((r) => (r.folder ? [r.folder] : [])))].sort((a, b) =>
    a.localeCompare(b, 'it', { numeric: true }),
  )
  return {
    folders: names.map((title, id) => ({ id, title, index: id })),
    plans: own.map((r) => ({
      id: r.id,
      title: r.title,
      sourceHevyId: r.sourceHevyId,
      folderId: r.folder ? names.indexOf(r.folder) : null,
      exercises: r.exercises.map((e, index) => ({
        repRanges: repRanges(e.sets),
        index,
        templateId: e.templateId,
        title: e.title,
        restSeconds: e.restSeconds,
        notes: e.notes,
        plannedSets: e.sets.length,
      })),
    })),
  }
}

/** The exercises of a proposal, ready to be saved: of a range, its lower end is `reps` and `repRangeEnd` stays. */
export function ownExercises(exercises: RoutineEdit['exercises']): RoutineEdit['exercises'] {
  return exercises.map((e) => ({
    ...e,
    sets: e.sets.map((s) => ({ ...s, reps: s.repRangeStart ?? s.reps, repRangeStart: null })),
  }))
}
