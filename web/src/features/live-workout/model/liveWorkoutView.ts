import { spokenName } from '../../../shared/format/exerciseNames'
import type { LiveWorkout, missingWeights } from '../../../shared/model/workout'

const NAMED_SETS = 3

export const setId = (exercise: string, set: number) => `set-${exercise}-${set}`

/** "Squat serie 1, Panca serie 2 e altre 4": enough to find them, short enough for the bottom bar. */
export function listSets(sets: ReturnType<typeof missingWeights>) {
  const named = sets.slice(0, NAMED_SETS).map((s) => `${spokenName(s.title)} serie ${s.number}`)
  const more = sets.length - named.length
  return named.join(', ') + (more > 0 ? ` e altre ${more}` : '')
}

/** Centers a set in what is left between the header and the bottom bar, as tall as it is now. */
function centerBetweenBars(set: HTMLElement) {
  const edge = (selector: string, side: 'top' | 'bottom') => {
    const bar = document.querySelector<HTMLElement>(selector)
    return bar ? (Number.parseFloat(getComputedStyle(bar)[side]) || 0) + bar.offsetHeight : 0
  }
  set.style.scrollMarginTop = `${edge('.live-head', 'top')}px`
  set.style.scrollMarginBottom = `${edge('.live-bar', 'bottom')}px`
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  set.scrollIntoView?.({ block: 'center', behavior: still ? 'auto' : 'smooth' })
}

/** Brings the next set still to do into view: the first after the one just ticked, else the first left behind. */
export function showNext(workout: LiveWorkout, i: number, j: number) {
  const all = workout.exercises.flatMap((e, x) => e.sets.map((set, y) => ({ x, y, set, id: setId(e.key, y) })))
  const from = all.findIndex((s) => s.x === i && s.y === j)
  const next = [...all.slice(from + 1), ...all.slice(0, from)].find((s) => !s.set.completedAt)
  if (!next) return
  // On the next frame: the tick has just put the rest timer in the bar.
  requestAnimationFrame(() => {
    const set = document.getElementById(next.id)
    if (set) centerBetweenBars(set)
  })
}
