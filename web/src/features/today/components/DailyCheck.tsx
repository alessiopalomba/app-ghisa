import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useIsAdmin, useMe } from '../../../shared/api/AuthGate'
import { useApi } from '../../../shared/hooks/useApi'
import { useKeptFocus } from '../../../shared/hooks/useKeptFocus'
import { dayKey } from '../../../shared/model/calendar'
import { zoned } from '../../../shared/model/week'
import { queuePut, useOutbox } from '../../../shared/offline/workoutStore'
import type { DailyCheck, HealthSummary } from '../../../shared/types/types'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { Panel } from '../../../shared/ui/ui'
import { SCALES, type Values, VERDICTS } from '../model/dailyCheck'
import { Form } from './DailyCheckForm'
import { DailyReview } from './DailyReview'
import { SkipRow } from './SkipRow'

/** The day of the phone, read again when the app comes back: it may have been left open overnight. */
function useToday(): string {
  const [, setReturns] = useState(0)
  useEffect(() => {
    const back = () => setReturns((n) => n + 1)
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [])
  return dayKey(new Date())
}

/** «Come stai oggi?» (ADR 0040): saved on the phone first, then sent; the verdict comes from the backend. */
export function DailyCheckCard() {
  const checks = useApi<DailyCheck[]>('/api/week/checks')
  const owner = useMe()?.email ?? null
  const admin = useIsAdmin()
  const today = useToday()
  const id = `check-${today}`
  const queued = useOutbox().find((p) => p.id === id && p.owner === owner)
  // Shown beside the vote, never in place of it: how it felt is the person's to say.
  const health = useApi<HealthSummary>('/api/health/summary')
  const night = health.status === 'ok' ? health.data?.nights?.find((n) => n.date === today)?.sleepMinutes : null
  const planned = (useAgenda() ?? []).filter((i) => i.date === today && i.session.kind !== 'REST')
  // Between the send and the reload neither the queue nor the answer has what was just saved.
  const [kept, setSaved] = useState<{ day: string; values: Values } | null>(null)
  const saved = kept?.day === today ? kept.values : null
  const [editing, setEditing] = useState(false)
  const box = useKeptFocus()
  // After «Salva» the form gives way to a much shorter card: back to what it says, and again once the verdict comes.
  const summary = useRef<HTMLDivElement>(null)
  const justSaved = useRef(false)
  useEffect(() => {
    if (!justSaved.current || !summary.current) return
    summary.current.scrollIntoView?.({ block: 'nearest' })
    if (summary.current.querySelector('[data-verdict]')) justSaved.current = false
  })
  if (checks.status === 'loading') return null
  const server =
    checks.status === 'ok' && Array.isArray(checks.data) ? checks.data.find((c) => c.date === today) : undefined
  const waiting = queued?.body as unknown as Values | undefined
  const fresh = checks.status === 'ok' && !checks.stale
  const current: Values | undefined = waiting ?? (saved && !(server && fresh) ? saved : server)
  const result = current === server ? server : undefined
  const save = (values: Values) => {
    const queuedNow = queuePut(id, owner, zoned(`/api/week/checks/${today}`), {
      title: `Check del ${today}`,
      ...values,
    })
    if (queuedNow) {
      setSaved({ day: today, values })
      setEditing(false)
      justSaved.current = true
    }
    return queuedNow
  }
  let body: ReactNode
  if (!current || editing)
    body = <Form key={today} initial={current} save={save} cancel={current && (() => setEditing(false))} />
  else
    body = (
      <div className="stack check-summary into-view" ref={summary}>
        {result && (
          <p className="state" role="status" data-verdict>
            <strong>{VERDICTS[result.verdict]}.</strong> {result.reason}
          </p>
        )}
        {waiting && (
          <p className="state" role="status">
            Salvato sul telefono: il consiglio arriva appena viene inviato.
          </p>
        )}
        <p className="mute check-values">
          {SCALES.map((s) => `${s.label} ${current[s.key]}`).join(', ')}
          {current.note && `. ${current.note}`}
        </p>
        {result && result.verdict !== 'NORMAL' && planned.some((i) => i.status !== 'DONE') && (
          <ul className="plain-list" aria-label="Le sedute di oggi">
            {planned
              .filter((i) => i.status === 'PENDING' || i.status === 'SKIPPED')
              .map((item) => (
                <SkipRow key={`${item.session.id}-${item.recovery}`} item={item} />
              ))}
          </ul>
        )}
        <button className="link link-button" type="button" onClick={() => setEditing(true)}>
          Modifica il check
        </button>
      </div>
    )
  return (
    <Panel title="Come stai oggi?">
      <div className="stack check-card" {...box}>
        {night != null && (
          <p className="mute">
            Stanotte, secondo Salute: {Math.floor(night / 60)} h {night % 60} min di sonno.
          </p>
        )}
        {body}
        {/* A check still on the phone is not known to the coach yet. */}
        {admin && current && !waiting && !editing && (
          <DailyReview key={JSON.stringify([today, SCALES.map((s) => current[s.key])])} />
        )}
      </div>
    </Panel>
  )
}
