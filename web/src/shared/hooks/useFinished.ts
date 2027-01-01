import { useLocation } from 'react-router-dom'
import { dayKey } from '../model/calendar'
import type { Finished } from '../model/workout'

/** The workout just ended, only on its own day: the navigation state survives a reload and a step back. */
export function useFinished(): Finished | undefined {
  const finished = (useLocation().state as { finished?: Finished } | null)?.finished
  return finished?.day === dayKey(new Date()) ? finished : undefined
}
