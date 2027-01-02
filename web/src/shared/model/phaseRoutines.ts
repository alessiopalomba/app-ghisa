import type { OwnRoutine, Plan, PlanPhase } from '../types/types'

/** The phase the banner of «Oggi» asks about: over by its dates, or in its last week with another one after it. */
export const duePhase = (plan: Plan): PlanPhase | undefined =>
  plan.phases.find(
    (p) => p.state === 'DUE' || (p.state === 'CURRENT' && p.daysLeft <= 6 && p.position < plan.phases.length - 1),
  )

/** The phase's references that still name a routine: an own one (or the Hevy one it came from), or one of `others`. */
export function routinesOfPhase(phase: PlanPhase, own: OwnRoutine[], others: string[]): string[] {
  const found = phase.routineIds.map((id) => own.find((r) => r.id === id || r.sourceHevyId === id)?.id ?? id)
  const known = new Set([...own.map((r) => r.id), ...others])
  return [...new Set(found)].filter((id) => known.has(id))
}

/** How many routines of the phase are still only on Hevy: until imported, the phase cannot be passed or archived. */
export const onlyOnHevy = (phase: PlanPhase, pending: { id: string }[]): number =>
  pending.filter((r) => phase.routineIds.includes(r.id)).length

export const onlyOnHevyMessage = (count: number, where: string, button = 'Porta le schede in Ghisa'): string =>
  `Prima di passare oltre porta in Ghisa ${count === 1 ? 'la scheda di questa fase che sta' : `le ${count} schede di questa fase che stanno`} solo su Hevy: «${button}», ${where}.`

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
