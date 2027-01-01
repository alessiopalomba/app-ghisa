import type { Profile } from '../types/profile'
import type { PhaseKind, PhaseState } from '../types/types'

export const KIND_LABEL: Record<PhaseKind, string> = {
  ACCUMULATION: 'Accumulo',
  INTENSIFICATION: 'Intensificazione',
  DELOAD: 'Scarico',
  RETURN: 'Rientro',
  OTHER: 'Altro',
}

export const STATE_LABEL: Record<PhaseState, string> = {
  UPCOMING: 'In arrivo',
  CURRENT: 'In corso',
  DUE: 'Da confermare',
  ENDED: 'Finita',
}

/** The limits the backend enforces (ADR 0020): the form stops the user before the server has to. */
export const MAX_PHASES = 12
export const MAX_PHASE_WEEKS = 12
export const MAX_TOTAL_WEEKS = 60

/** The training days the profile already says, as many as a programme can have; undefined when it does not. */
export function plannedDays(profile: Profile | undefined): number | undefined {
  const days = profile?.daysPerWeek || profile?.trainingWeekdays?.length
  return days ? Math.min(6, days) : undefined
}

/** The profile's goal, cut to what a plan and a programme accept. */
export const plannedGoal = (profile: Profile | undefined): string => (profile?.goal ?? '').slice(0, 200)

/** A day as people say it: 23 dic 2026. */
export function formatDay(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const weeksText = (weeks: number) => (weeks === 1 ? '1 settimana' : `${weeks} settimane`)

/** What to tell Claude about a phase when asking for its routines. */
export function phaseBrief(name: string, kind: PhaseKind, weeks: number, notes: string | null): string {
  return `Schede per la fase «${name}» (${KIND_LABEL[kind].toLowerCase()}, ${weeksText(weeks)})${notes ? `: ${notes}` : '.'}`
}
