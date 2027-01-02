import { useLocation } from 'react-router-dom'
import { useMe } from '../api/AuthGate'
import { dayKey } from '../model/calendar'
import type { Finished } from '../model/workout'
import { useSavedFinished } from '../offline/workoutStore'

type FinishedState = { finished?: Finished; owner?: string | null; saved?: boolean }

/** The last workout ended today, for this account; navigation state is the write failure fallback. */
export function useFinished(): Finished | undefined {
  const state = useLocation().state as FinishedState | null
  const owner = useMe()?.email ?? null
  const saved = useSavedFinished(owner)
  const fromState = state?.owner === owner && !state.saved ? state.finished : undefined
  const finished = fromState ?? saved
  return finished?.day === dayKey(new Date()) ? finished : undefined
}

/** True only on the navigation immediately after finishing, so returning to Oggi does not steal focus. */
export function useJustFinished(): boolean {
  const state = useLocation().state as FinishedState | null
  const owner = useMe()?.email ?? null
  return state?.owner === owner && state.finished?.day === dayKey(new Date())
}
