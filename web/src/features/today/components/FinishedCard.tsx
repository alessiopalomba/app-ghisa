import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useIsAdmin, useMe } from '../../../shared/api/AuthGate'
import { bringIntoView } from '../../../shared/feedback/Save'
import { dayKey } from '../../../shared/model/calendar'
import { dayName, nextWorkout, sessionName } from '../../../shared/model/week'
import type { Finished } from '../../../shared/model/workout'
import { useOutbox } from '../../../shared/offline/workoutStore'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { Panel } from '../../../shared/ui/ui'

/** Right after a workout: well done, what was done, what comes next. Only what the phone knows. */
export function FinishedCard({ finished, focus = false }: { finished: Finished; focus?: boolean }) {
  const card = useRef<HTMLDivElement>(null)
  const owner = useMe()?.email ?? null
  const admin = useIsAdmin()
  const outbox = useOutbox().filter((p) => p.owner === owner)
  const queued = outbox.find((p) => !p.path && p.id === finished.id)
  const next = nextWorkout(useAgenda() ?? [], dayKey(new Date()), outbox)
  const { sets, exercises } = finished
  useEffect(() => {
    if (focus) bringIntoView(card.current)
  }, [focus])
  return (
    <div className={`finished${focus ? ' into-view' : ''}`} tabIndex={-1} ref={card}>
      <Panel title="Ben fatto!">
        <div className="stack">
          <p>
            {sets} serie, {exercises} {exercises === 1 ? 'esercizio' : 'esercizi'}
          </p>
          {next && (
            <p>
              Prossimo: {dayName(next.date)}, {sessionName(next.session, next.title)}
            </p>
          )}
          {/* A refused one is explained above, by the send status. */}
          {queued && !queued.error && <p className="mute">Salvato sul telefono</p>}
          {admin && !queued && (
            <Link className="btn btn-ghost" to={`/allenamenti/${finished.id}`}>
              Chiedi al coach com&apos;è andata
            </Link>
          )}
        </div>
      </Panel>
    </div>
  )
}
