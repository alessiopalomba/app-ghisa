import { useEffect, useState } from 'react'
import { formatRest } from '../../../shared/format/format'

/** The countdown to the end of the rest, read from the clock. A web page cannot ring with the screen locked: it says so. */
export function RestTimer({ until, onChange }: { until: number; onChange: (until: number | null) => void }) {
  const [now, setNow] = useState(Date.now)
  const left = Math.max(0, Math.ceil((until - now) / 1000))
  const over = left === 0

  useEffect(() => {
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [until])

  useEffect(() => {
    // Only when it ends now, not when an old one is found again. iPhones have no vibration.
    if (over && Date.now() - until < 2000) navigator.vibrate?.([200, 100, 200])
  }, [over, until])

  return (
    <div className="rest" data-over={over || undefined}>
      <span className="rest-label" aria-hidden="true">
        Recupero
      </span>
      <span className="rest-time" role="timer" aria-label="Recupero">
        {over ? 'Vai!' : formatRest(left)}
      </span>
      {over ? (
        <span />
      ) : (
        <button
          className="btn btn-ghost"
          type="button"
          aria-label="Recupero: 15 secondi in meno"
          onClick={() => onChange(until - 15_000)}
        >
          -15
        </button>
      )}
      <button
        className="btn btn-ghost"
        type="button"
        aria-label="Recupero: 15 secondi in più"
        onClick={() => onChange(Math.max(until, Date.now()) + 15_000)}
      >
        +15
      </button>
      <button className="btn btn-ghost" type="button" onClick={() => onChange(null)}>
        {over ? 'Chiudi' : 'Salta'}
      </button>
      <small>A schermo bloccato non avvisa.</small>
    </div>
  )
}
