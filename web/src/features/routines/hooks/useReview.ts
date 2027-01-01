import { useEffect, useRef } from 'react'
import { hasDraft, useDraft } from '../../../shared/model/nutrition'
import type { ProgramProposal } from '../../../shared/types/types'
import type { Review } from '../components/ProgramTypes'

/** The proposal under review, kept on the phone under `name` until it is confirmed or replaced. */
export function useReview(name: string) {
  const [review, keep, forget] = useDraft<Review | null>(name, null)
  // The latest review, for the editors that report after a render.
  const latest = useRef(review)
  latest.current = review
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const change = (patch: Partial<Review>) => {
    if (!latest.current) return
    latest.current = { ...latest.current, ...patch }
    keep(latest.current)
  }
  /** A proposal has arrived. One that arrives after the page was left never replaces what was kept meanwhile. */
  const replace = (data: ProgramProposal, folderTitle: string, starter?: boolean) => {
    if (!mounted.current && hasDraft(name)) return
    keep({
      data,
      // Each routine gets its id now: a retry replaces, never doubles.
      routineIds: data.days.map(() => crypto.randomUUID()),
      folderTitle: folderTitle.slice(0, 100),
      drafts: {},
      starter,
    })
  }
  const drop = () => {
    latest.current = null
    forget()
  }
  return { review, latest, change, replace, drop, mounted }
}
