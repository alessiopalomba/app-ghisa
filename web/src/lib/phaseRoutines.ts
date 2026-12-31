import type { OwnRoutine, Plan, PlanPhase } from './types'

/** The phase's references that still name a routine: an own one (or the Hevy one it came from), or one of `others`. */
export function routinesOfPhase(phase: PlanPhase, own: OwnRoutine[], others: string[]): string[] {
  const found = phase.routineIds.map((id) => own.find((r) => r.id === id || r.sourceHevyId === id)?.id ?? id)
  const known = new Set([...own.map((r) => r.id), ...others])
  return [...new Set(found)].filter((id) => known.has(id))
}

/** What passing on from the phase archives: its routines in use that no other phase still ahead also has. */
export function archivedByAdvance(plan: Plan, phase: PlanPhase, own: OwnRoutine[]): number {
  const later = new Set(
    plan.phases.filter((p) => p.id !== phase.id && p.state !== 'ENDED').flatMap((p) => routinesOfPhase(p, own, [])),
  )
  return routinesOfPhase(phase, own, []).filter((id) => !later.has(id)).length
}

export const advanceMessage = (titles: string[]): string =>
  titles.length > 0
    ? `Fase chiusa. In archivio: ${titles.join(', ')}.`
    : 'Fase chiusa. Nessuna scheda è andata in archivio.'
