import type { RoutineFolder, RoutinePlan } from '../../../shared/types/types'

export interface RoutineGroup {
  key: string
  title: string
  routines: RoutinePlan[]
}

/**
 * The routines grouped by folder, in the folders' order, then the routines with no folder. A folder not in the list
 * still gets its own group, after the known ones.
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
      group = { key, title: 'Un’altra cartella', routines: [] }
      byKey.set(key, group)
      groups.push(group)
    }
    group.routines.push(routine)
  }
  // By name inside a folder, numbers as numbers.
  const byName = (a: RoutinePlan, b: RoutinePlan) =>
    (a.title ?? '').localeCompare(b.title ?? '', 'it', { numeric: true })
  const shown = groups
    .filter((g) => g.routines.length > 0)
    .map((g) => ({ ...g, routines: [...g.routines].sort(byName) }))
  return loose.length > 0 ? [...shown, { key: 'none', title: 'Senza cartella', routines: loose.sort(byName) }] : shown
}
