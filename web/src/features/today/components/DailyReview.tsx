import { useEffect, useRef, useState } from 'react'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { useKeptFocus } from '../../../shared/hooks/useKeptFocus'
import { dayKey } from '../../../shared/model/calendar'
import { zoned } from '../../../shared/model/week'
import type { TodayAdvice, Verdict } from '../../../shared/types/types'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { type Change, changes, VERDICTS } from '../model/dailyCheck'

const message = (e: unknown) => (e instanceof Error ? e.message : 'Errore sconosciuto')

const send = (change: Change) =>
  change.action === 'SKIP'
    ? sendJson('PUT', zoned(`/api/week/days/${change.date}/${change.sessionId}/skip`), {})
    : sendJson('PUT', zoned(`/api/week/days/${change.date}/${change.sessionId}/move`), {
        on: change.to,
        time: change.time,
      })

/** The coach's look at today: its changes are applied only with «Applica», all together. */
export function DailyReview() {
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
