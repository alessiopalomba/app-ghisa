import { Link } from 'react-router-dom'
import { useIsAdmin, useMe } from '../../../shared/api/AuthGate'
import { bringIntoView } from '../../../shared/feedback/Save'
import { dayKey } from '../../../shared/model/calendar'
import { nextWorkout, nextWorkoutText } from '../../../shared/model/week'
import type { Finished } from '../../../shared/model/workout'
import { useOutbox } from '../../../shared/offline/workoutStore'
import { useAgenda } from '../../../shared/ui/TodayPlan'
import { Panel } from '../../../shared/ui/ui'

/** Right after a workout: well done, what was done, what comes next. Only what the phone knows. */
export function FinishedCard({ finished }: { finished: Finished }) {
  const owner = useMe()?.email ?? null
  const admin = useIsAdmin()
  const queued = useOutbox().find((p) => !p.path && p.id === finished.id && p.owner === owner)
  const next = nextWorkout(useAgenda() ?? [], dayKey(new Date()))
  const { sets, exercises } = finished
  return (
    <div className="into-view" tabIndex={-1} ref={bringIntoView}>
      <Panel title="Ben fatto!">
        <div className="stack">
          <p>
            «{finished.title}»: {sets === 1 ? '1 serie completata' : `${sets} serie completate`} in{' '}
            {exercises === 1 ? '1 esercizio' : `${exercises} esercizi`}.
          </p>
          {/* A refused one is explained above, by the send status. */}
          {queued && !queued.error && <p>È salvato sul telefono: lo invio appena c'è rete.</p>}
          {next && <p>{nextWorkoutText(next)}</p>}
          {admin && (
            <p>
              {queued ? (
                "Dopo l'invio, per il commento del coach apri l'allenamento in Storico e tocca «Com'è andata?»."
              ) : (
                <>
                  Per il commento del coach tocca «Com'è andata?» nella pagina dell'
                  <Link className="link" to={`/allenamenti/${finished.id}`}>
                    allenamento
                  </Link>
                  .
                </>
              )}
            </p>
          )}
        </div>
      </Panel>
    </div>
  )
}
