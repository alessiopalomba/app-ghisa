import { useEffect, useRef, useState } from 'react'
import { useMe } from '../../../shared/api/AuthGate'
import { sendJson } from '../../../shared/api/api'
import { CoachWaiting, useCoach } from '../../../shared/feedback/CoachWaiting'
import { useKeptFocus } from '../../../shared/hooks/useKeptFocus'
import { zoned } from '../../../shared/model/week'
import { useOutbox } from '../../../shared/offline/workoutStore'
import type { Debrief } from '../../../shared/types/types'

const OFFLINE = 'Serve la rete per chiedere al coach: riprova quando torna.'
export const NOT_SENT = 'Allenamento non ancora inviato: chiedi al coach quando è arrivato a Ghisa.'

/** Whether this workout is still on the phone, waiting to be sent. */
export function useUnsent(workoutId: string) {
  const owner = useMe()?.email ?? null
  return useOutbox().some((p) => !p.path && p.id === workoutId && p.owner === owner)
}

async function debrief(workoutId: string): Promise<Debrief> {
  if (!navigator.onLine) throw new Error(OFFLINE)
  return sendJson<Debrief>('POST', zoned(`/api/coach/debrief/${workoutId}`), { request: null })
}

/** «Com'è andata?»: the coach's look at one workout. Give it the workout's id as key. */
export function WorkoutDebrief({ workoutId }: { workoutId: string }) {
  const coach = useCoach()
  const unsent = useUnsent(workoutId)
  const [advice, setAdvice] = useState<Debrief | null>(null)
  const box = useKeptFocus()
  const answer = useRef<HTMLElement>(null)
  // It arrives below the button, often behind the tab bar.
  useEffect(() => {
    if (advice) answer.current?.scrollIntoView?.({ block: 'nearest' })
  }, [advice])
  // An answer for a page already left is dropped.
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  const ask = () => {
    setAdvice(null)
    coach.ask(() =>
      debrief(workoutId).then((next) => {
        if (here.current) setAdvice(next)
      }),
    )
  }
  if (unsent) return <p className="state">{NOT_SENT}</p>
  return (
    <div className="stack debrief" {...box}>
      <button className="btn btn-ghost" type="button" disabled={coach.busy} onClick={ask}>
        Chiedi al coach com&apos;è andata
      </button>
      <CoachWaiting coach={coach} doing="Il coach guarda il tuo allenamento" />
      {/* Always there, or what arrives in it is not announced. */}
      <section
        ref={answer}
        className={advice ? 'stack debrief-answer into-view' : 'sr-only'}
        aria-label="L'allenamento secondo il coach"
        aria-live="polite"
      >
        {advice && (
          <>
            <p>{advice.answer}</p>
            <p>
              <strong>Da mangiare adesso.</strong> {advice.food}
            </p>
            {advice.supplements.length > 0 && (
              <ul aria-label="I tuoi integratori">
                {advice.supplements.map((s) => (
                  <li key={s.name}>
                    <strong>{s.name}:</strong> {s.advice}
                  </li>
                ))}
              </ul>
            )}
            <p className="mute fineprint">Consiglio generale: non sono un medico né un professionista.</p>
          </>
        )}
      </section>
    </div>
  )
}
