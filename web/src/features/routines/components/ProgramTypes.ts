import type { ProgramProposal, RoutineEdit } from '../../../shared/types/types'

/** The proposal under review: kept on the phone until confirmed or replaced. */
export interface Review {
  data: ProgramProposal
  routineIds: string[]
  folderTitle: string
  drafts: Record<number, RoutineEdit>
  /** Built by fixed rules, without the coach. */
  starter?: boolean
  /** What the user chose about the calendar; missing = the suggested value. */
  calendar?: boolean
  weekdays?: number[]
  time?: string
  weeks?: string
}
