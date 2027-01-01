import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useIsAdmin, useMe } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { useApi } from '../../../shared/hooks/useApi'
import { useKeptFocus } from '../../../shared/hooks/useKeptFocus'
import { dayKey } from '../../../shared/model/calendar'
import { dayName, hhmm, sessionName, zoned } from '../../../shared/model/week'
import { queuePut, useOutbox } from '../../../shared/offline/workoutStore'
import type {
  AgendaItem,
  DailyCheck,
  HealthSummary,
  TodayAction,
  TodayAdvice,
  Verdict,
} from '../../../shared/types/types'
import { NOT_KEPT, useAgenda } from '../../../shared/ui/TodayPlan'
import { Panel } from '../../../shared/ui/ui'

const SCALES = [
  { key: 'sleep', label: 'Sonno', low: 'pessimo', high: 'ottimo' },
  { key: 'energy', label: 'Energia', low: 'a terra', high: 'al massimo' },
  { key: 'soreness', label: 'Dolori muscolari', low: 'nessuno', high: 'forti' },
] as const

const VERDICTS: Record<Verdict, string> = {
  NORMAL: 'Giornata normale',
  LIGHT: 'Vai leggero',
  REST: 'Meglio riposare',
}

type Values = Pick<DailyCheck, 'sleep' | 'energy' | 'soreness' | 'note'>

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

const message = (e: unknown) => (e instanceof Error ? e.message : 'Errore sconosciuto')

function Form({
  initial,
  save,
  cancel,
}: {
  initial: Values | undefined
  save: (values: Values) => boolean
  cancel: (() => void) | undefined
}) {
  const [values, setValues] = useState<Partial<Values>>(initial ?? {})
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="stack check-form"
      onSubmit={(e) => {
        e.preventDefault()
        const { sleep, energy, soreness } = values
        if (!sleep || !energy || !soreness) return setError('Scegli un voto per tutte e tre le righe.')
        if (!save({ sleep, energy, soreness, note: values.note?.trim() || null })) setError(NOT_KEPT)
      }}
    >
      {SCALES.map((scale) => (
        <fieldset className="field check-field" key={scale.key}>
          <legend>{scale.label}</legend>
          <div className="check-scale">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                className="chip"
                type="button"
                aria-label={`${scale.label}: ${n} su 5`}
                aria-pressed={values[scale.key] === n}
                onClick={() => {
                  setError(null)
                  setValues({ ...values, [scale.key]: n })
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="check-ends mute fineprint">
            <span>1 {scale.low}</span>
            <span>5 {scale.high}</span>
          </p>
        </fieldset>
      ))}
      <label className="field">
        Nota (facoltativa)
        <input
          className="input"
          maxLength={500}
          value={values.note ?? ''}
          onChange={(e) => setValues({ ...values, note: e.target.value })}
        />
      </label>
      {error && (
        <p className="state state-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button className="btn" type="submit">
          Salva
        </button>
        {cancel && (
          <button className="btn btn-ghost" type="button" onClick={cancel}>
            Annulla
          </button>
        )}
      </div>
    </form>
  )
}

/** One planned session of today, skipped only after a second tap. */
function SkipRow({ item }: { item: AgendaItem }) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle')
  const [error, setError] = useState<string | null>(null)
  const box = useKeptFocus()
  const name = sessionName(item.session, item.title)
  const skip = () => {
    setStep('busy')
    setError(null)
    sendJson('PUT', zoned(`/api/week/days/${item.date}/${item.session.id}/skip`), {})
      .catch((e: unknown) => setError(`Non salvato. ${message(e)}`))
      .finally(() => setStep('idle'))
  }
  return (
    <li>
      <div className="stack check-skip" {...box}>
        {item.status === 'SKIPPED' ? (
          <p className="mute" role="status">
            {name}: saltata. Puoi annullare da «Cosa fai oggi».
          </p>
        ) : step === 'idle' ? (
          <button className="btn btn-ghost" type="button" onClick={() => setStep('confirm')}>
            Salta: {name}
          </button>
        ) : (
          <>
            <p role="status">{step === 'busy' ? 'Un attimo…' : `Salto «${name}» di oggi?`}</p>
            {step === 'confirm' && (
              <div className="form-actions">
                <button className="btn" type="button" onClick={skip}>
                  Sì, salta
                </button>
                <button className="btn btn-ghost" type="button" onClick={() => setStep('idle')}>
                  Annulla
                </button>
              </div>
            )}
          </>
        )}
        {error && (
          <p className="state state-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </li>
  )
}

interface Change extends TodayAction {
  text: string
  time: string
}

/** The proposed actions as the phone can say and send them; one it does not know the session of is left out. */
function changes(actions: TodayAction[], items: AgendaItem[], today: string): Change[] {
  return actions.flatMap((a) => {
    const item = items.find((i) => i.date === today && i.session.id === a.sessionId)
    if (!item) return []
    const name = sessionName(item.session, item.title)
    const time = hhmm(item.session.time)
    const text = a.action === 'SKIP' || !a.to ? `Salta «${name}»` : `Sposta «${name}» a ${dayName(a.to)} alle ${time}`
    return [{ ...a, text, time }]
  })
}

const send = (change: Change) =>
  change.action === 'SKIP'
    ? sendJson('PUT', zoned(`/api/week/days/${change.date}/${change.sessionId}/skip`), {})
    : sendJson('PUT', zoned(`/api/week/days/${change.date}/${change.sessionId}/move`), {
        on: change.to,
        time: change.time,
      })

/** The coach's look at today: its changes are applied only with «Applica», all together. */
function Review() {
  const coach = useCoach()
  const items = useAgenda() ?? []
  const today = dayKey(new Date())
  const [advice, setAdvice] = useState<{
    day: string
    answer: string
    verdict: Verdict
    list: Change[]
    lost: boolean
  } | null>(null)
  const [done, setDone] = useState<number[]>([])
  const [failed, setFailed] = useState<string[]>([])
  const [applying, setApplying] = useState(false)
  const box = useKeptFocus()
  const answer = useRef<HTMLElement>(null)
  // It arrives below the button, often behind the tab bar.
  useEffect(() => {
    if (advice) answer.current?.scrollIntoView?.({ block: 'nearest' })
  }, [advice])
  const now = useRef(items)
  now.current = items
  // An answer for a card already left, or for another check, is dropped.
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  const ask = () => {
    setAdvice(null)
    setDone([])
    setFailed([])
    coach.ask(() =>
      sendJson<TodayAdvice>('POST', zoned('/api/coach/today'), { request: null }).then((next) => {
        if (!here.current || dayKey(new Date()) !== today) return
        const list = changes(next.actions, now.current, today)
        setAdvice({
          day: today,
          answer: next.answer,
          verdict: next.verdict,
          list,
          lost: list.length < next.actions.length,
        })
      }),
    )
  }
  // Those already applied are not sent again; the others can be retried.
  const apply = async (day: string, list: Change[]) => {
    // Past midnight the proposals are about yesterday.
    if (day !== dayKey(new Date())) return setAdvice(null)
    setApplying(true)
    setFailed([])
    const applied = [...done]
    const errors: string[] = []
    for (const [i, change] of list.entries()) {
      if (applied.includes(i)) continue
      try {
        await send(change)
        applied.push(i)
      } catch (e) {
        errors.push(`${change.text}: ${message(e)}`)
      }
    }
    if (!here.current) return
    setDone(applied)
    setFailed(errors)
    setApplying(false)
  }
  return (
    <div className="stack check-review" {...box}>
      <button className="btn btn-ghost" type="button" disabled={coach.busy || applying} onClick={ask}>
        Rivedi la giornata
      </button>
      <CoachWaiting coach={coach} doing="Il coach guarda la tua giornata" />
      {/* Always there, or what arrives in it is not announced. */}
      <section
        ref={answer}
        className={advice ? 'coach-advice' : 'sr-only'}
        aria-label="La giornata secondo il coach"
        aria-live="polite"
      >
        {advice && (
          <>
            <p>
              <strong>{VERDICTS[advice.verdict]}.</strong> {advice.answer}
            </p>
            {advice.list.length > 0 && (
              <>
                <ul>
                  {advice.list.map((c, i) => (
                    <li key={c.sessionId}>
                      {c.text}
                      {done.includes(i) && ' (fatto)'}
                    </li>
                  ))}
                </ul>
                {done.length === advice.list.length ? (
                  <p className="state state-ok" role="status">
                    Applicato.
                  </p>
                ) : (
                  <button
                    className="btn"
                    type="button"
                    disabled={applying}
                    onClick={() => void apply(advice.day, advice.list)}
                  >
                    Applica
                  </button>
                )}
              </>
            )}
            {failed.length > 0 && (
              <div className="state state-error" role="alert">
                <p>
                  Applicate {done.length} di {advice.list.length}. Tocca di nuovo «Applica» per le altre.
                </p>
                {failed.map((f) => (
                  <p key={f}>{f}</p>
                ))}
              </div>
            )}
            {advice.lost && <p className="mute">Una proposta non corrisponde più al programma: non è in elenco.</p>}
            <p className="mute fineprint">Consiglio generale: non sono un medico né un professionista.</p>
          </>
        )}
      </section>
    </div>
  )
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
          <Review key={JSON.stringify([today, SCALES.map((s) => current[s.key])])} />
        )}
      </div>
    </Panel>
  )
}
