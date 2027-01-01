import { LoaderCircle } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'

/** How long a second tap may still be coming: the page does not move before. */
export const SETTLE_MS = 600

/** One request to Claude at a time: where it stands, and how to send the very same one again. */
export function useCoach() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const last = useRef<() => Promise<unknown>>(undefined)
  // Set by «Riprova»: the height of the failure it was on, so that nothing moves under it, and the focus to keep.
  const retried = useRef<number | null>(null)
  const ask = (request: () => Promise<unknown>) => {
    last.current = request
    setBusy(true)
    setError(null)
    void request()
      .then(() => {
        retried.current = null
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setBusy(false))
  }
  const retry = () => {
    if (last.current) ask(last.current)
  }
  return { busy, error, ask, retry, retried, reset: () => setError(null) }
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

type Coach = ReturnType<typeof useCoach>

/** Mounted only while waiting, so the time starts from zero at every try. */
function Waiting({ doing, retried }: { doing: string; retried: Coach['retried'] }) {
  const [seconds, setSeconds] = useState(0)
  const [held] = useState(() => retried.current)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // The «Riprova» that had the focus is gone.
    if (held !== null) box.current?.focus({ preventScroll: true })
    // From the clock, not from the ticks: a phone in the pocket slows the timers down.
    const start = Date.now()
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [held])
  return (
    <div className="coach-box" ref={box} tabIndex={-1} style={{ minHeight: held ?? undefined }}>
      <LoaderCircle className="coach-spinner" size={28} aria-hidden="true" />
      <div>
        <p role="status">{doing}</p>
        {/* Outside the status: readable on demand, never announced at every second. */}
        <p className="mute fineprint">Trascorsi {clock(seconds)}, di solito da 10 a 60 secondi</p>
      </div>
    </div>
  )
}

/** In the flow of the page, so that it covers nothing: brought into view only once a second tap cannot follow. */
function Failed({
  error,
  retried,
  onRetry,
  reveal,
  other,
}: {
  error: string
  retried: Coach['retried']
  onRetry: () => void
  reveal?: () => void
  other?: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const show = useRef(reveal)
  show.current = reveal
  useEffect(() => {
    if (retried.current !== null) box.current?.focus({ preventScroll: true })
    retried.current = null
    const timer = window.setTimeout(() => {
      if (show.current) show.current()
      else box.current?.scrollIntoView?.({ block: 'nearest' })
    }, SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [retried])
  return (
    <div className="coach-box coach-failed" ref={box} tabIndex={-1}>
      <p role="alert">{error}</p>
      <div className="form-actions">
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            retried.current = box.current?.offsetHeight ?? 0
            onRetry()
          }}
        >
          Riprova
        </button>
        {other}
      </div>
    </div>
  )
}

/**
 * Put where Claude's answer will appear. While waiting it stays on screen by being sticky, never by scrolling the page: a
 * scroll would move another control under a finger that taps twice.
 */
export function CoachWaiting({
  coach,
  doing,
  onRetry = coach.retry,
  reveal,
  other,
}: {
  coach: Coach
  doing: string
  /** Another way out, next to «Riprova». */
  other?: ReactNode
  onRetry?: () => void
  /** How to bring the failure into view, where scrolling just to it is not enough. */
  reveal?: () => void
}) {
  if (coach.busy) return <Waiting doing={doing} retried={coach.retried} />
  if (!coach.error) return null
  return <Failed error={coach.error} retried={coach.retried} onRetry={onRetry} reveal={reveal} other={other} />
}
