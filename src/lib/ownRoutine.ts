/** Own routines (ADR 0029) seen as the shapes the existing pages already know. */
import { emptySet, normalize } from './routineEdit'
import { bounded } from './workout'
import type { OwnRoutine, RoutineArchiveEntry, RoutineEdit, RoutineFolder, RoutinePlan } from './types'

export function toEdit(own: OwnRoutine): RoutineEdit {
  return {
    id: own.id, title: own.title, folder: own.folder, updatedAt: own.updatedAt,
    exercises: own.exercises.map((e) => ({
      templateId: e.templateId, title: e.title, supersetId: null, restSeconds: e.restSeconds, notes: e.notes ? e.notes.split('\n') : [],
      sets: e.sets.map((s) => ({ ...emptySet(s.type), weightKg: s.weightKg, reps: s.reps, durationSeconds: s.durationSeconds, distanceMeters: s.distanceMeters })),
    })),
  }
}

/** The body of PUT /api/own-routines/{id}, numbers kept within the backend's limits. */
export function toOwnBody(draft: RoutineEdit) {
  const { title, folder, exercises } = normalize(draft)
  return {
    title, folder: folder?.trim() || null,
    exercises: exercises.map((e) => ({
      templateId: e.templateId, title: (e.title || e.templateId).slice(0, 200),
      restSeconds: e.restSeconds == null ? null : Math.min(3600, Math.max(0, Math.round(e.restSeconds))),
      notes: e.notes.join('\n').slice(0, 1000) || null,
      sets: e.sets.map((s) => ({
        type: s.type, weightKg: bounded('weightKg', s.weightKg), reps: bounded('reps', s.reps),
        durationSeconds: bounded('durationSeconds', s.durationSeconds), distanceMeters: bounded('distanceMeters', s.distanceMeters),
      })),
    })),
  }
}

/** As routines of the list, with a made-up numeric id for each folder name so the same grouping applies. */
export function asPlans(own: OwnRoutine[]): { plans: RoutinePlan[]; folders: RoutineFolder[] } {
  const names = [...new Set(own.flatMap((r) => (r.folder ? [r.folder] : [])))].sort((a, b) => a.localeCompare(b, 'it', { numeric: true }))
  return {
    folders: names.map((title, id) => ({ id, title, index: id })),
    plans: own.map((r) => ({
      id: r.id, title: r.title, sourceHevyId: r.sourceHevyId, folderId: r.folder ? names.indexOf(r.folder) : null,
      exercises: r.exercises.map((e, index) => ({ index, templateId: e.templateId, title: e.title, restSeconds: e.restSeconds, notes: e.notes, plannedSets: e.sets.length })),
    })),
  }
}

/**
 * The own routines to offer: those made in Ghisa always, a copy only if its Hevy original would show (not archived,
 * hidden or waiting for its phase). A copy whose original Hevy no longer has at all stays, or it would be lost.
 */
export function shownOwn(own: OwnRoutine[], hevy: RoutinePlan[], visible: RoutinePlan[], archive: RoutineArchiveEntry[]): OwnRoutine[] {
  const hidden = new Set([...hevy.map((r) => r.id), ...archive.filter((a) => a.movedOnHevy || a.hiddenInGhisa).map((a) => a.routineId)])
  for (const routine of visible) hidden.delete(routine.id)
  return own.filter((r) => r.sourceHevyId == null || !hidden.has(r.sourceHevyId))
}

/** The Hevy routines not imported yet, then the own ones. */
export function withOwn(hevy: RoutinePlan[], own: OwnRoutine[]): RoutinePlan[] {
  const imported = new Set(own.map((r) => r.sourceHevyId))
  return [...hevy.filter((r) => !imported.has(r.id)), ...asPlans(own).plans]
}
