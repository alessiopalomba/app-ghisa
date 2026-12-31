import { LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

/** One request to Claude at a time: where it stands, and how to send the very same one again. */
export function useCoach() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const last = useRef<() => Promise<unknown>>(undefined)
  const ask = (request: () => Promise<unknown>) => {
    last.current = request
    setBusy(true)
    setError(null)
    void request()
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Errore sconosciuto'))
      .finally(() => setBusy(false))
  }
  const retry = () => {
    if (last.current) ask(last.current)
  }
  return { busy, error, ask, retry, reset: () => setError(null) }
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** Mounted only while waiting, so the time starts from zero at every try. */
function Waiting({ doing }: { doing: string }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    // From the clock, not from the ticks: a phone in the pocket slows the timers down.
    const start = Date.now()
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <div className="coach-box">
      <LoaderCircle className="coach-spinner" size={28} aria-hidden="true" />
      <div>
        <p role="status">{doing}</p>
        {/* Outside the status: readable on demand, never announced at every second. */}
        <p className="mute fineprint">Trascorsi {clock(seconds)}, di solito da 10 a 60 secondi</p>
      </div>
    </div>
  )
}

/**
 * Put where Claude's answer will appear. It stays on screen by being sticky, never by scrolling the page: a scroll would
 * move another control under a finger that taps twice.
 */
export function CoachWaiting({
  coach,
  doing,
  onRetry = coach.retry,
}: {
  coach: ReturnType<typeof useCoach>
  doing: string
  onRetry?: () => void
}) {
  if (coach.busy) return <Waiting doing={doing} />
  if (!coach.error) return null
  return (
    <div className="coach-box coach-failed">
      <p role="alert">{coach.error}</p>
      <button className="btn btn-ghost" type="button" onClick={onRetry}>
        Riprova
      </button>
    </div>
  )
}
