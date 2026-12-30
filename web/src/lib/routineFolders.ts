import type { RoutineArchiveEntry, RoutineFolder, RoutinePlan } from './types'

export interface RoutineGroup {
  key: string
  title: string
  routines: RoutinePlan[]
}

/**
 * The routines grouped as Hevy shows them: one group per folder, in Hevy's order, then the routines with no folder.
 * A folder we do not know yet (created on Hevy since the last sync) still gets its own group, after the known ones.
 */
export function groupByFolder(routines: RoutinePlan[], folders: RoutineFolder[]): RoutineGroup[] {
  const known = folders.filter((f) => typeof f.id === 'number')
  const groups: RoutineGroup[] = known.map((f) => ({
    key: String(f.id),
    title: f.title ?? 'Cartella senza nome',
    routines: [],
  }))
  const byKey = new Map(groups.map((g) => [g.key, g]))
  const loose: RoutinePlan[] = []
  for (const routine of routines) {
    if (routine.folderId == null) {
      loose.push(routine)
      continue
    }
    const key = String(routine.folderId)
    let group = byKey.get(key)
    if (!group) {
      group = { key, title: "Un'altra cartella di Hevy", routines: [] }
      byKey.set(key, group)
      groups.push(group)
    }
    group.routines.push(routine)
  }
  // shortcut: Hevy's API gives no order inside a folder (newest first), so by name, numbers as numbers; upgrade if Hevy exposes the index
  const byName = (a: RoutinePlan, b: RoutinePlan) =>
    (a.title ?? '').localeCompare(b.title ?? '', 'it', { numeric: true })
  const shown = groups
    .filter((g) => g.routines.length > 0)
    .map((g) => ({ ...g, routines: [...g.routines].sort(byName) }))
  return loose.length > 0 ? [...shown, { key: 'none', title: 'Senza cartella', routines: loose.sort(byName) }] : shown
}

/**
 * The routines still in use: not the archived or hidden ones, nor those in Hevy's Archivio folder (which stay out even if
 * their copy in Ghisa was deleted).
 */
export function activeRoutines(
  routines: RoutinePlan[],
  folders: RoutineFolder[],
  archive: RoutineArchiveEntry[],
): RoutinePlan[] {
  const archived = new Set(archive.filter((a) => a.movedOnHevy || a.hiddenInGhisa).map((a) => a.routineId))
  const archiveFolders = new Set(folders.filter((f) => f.title?.toLowerCase() === 'archivio').map((f) => f.id))
  return routines.filter((r) => !archived.has(r.id) && !(r.folderId != null && archiveFolders.has(r.folderId)))
}
