import { useEffect, useState } from 'react'
import { useMe } from '../../../shared/api/AuthGate'
import { HttpError, load } from '../../../shared/hooks/useApi'
import { toEdit } from '../../../shared/model/ownRoutine'
import { startWorkout, withQueued } from '../../../shared/model/workout'
import { readActive, readOutbox, saveActive } from '../../../shared/offline/workoutStore'
import type { ExerciseTemplate, LastSets, OwnRoutine, RoutineEdit } from '../../../shared/types/types'
import { ErrorState } from '../../../shared/ui/ui'

const NOT_SAVED = 'Il telefono non riesce a salvare: libera spazio o esci dalla navigazione privata.'

/** Reads the routine and last time's sets afresh (the phone's copy only without network), then starts. */
export function Start({ routineId }: { routineId: string }) {
  const owner = useMe()?.email ?? null
  const [error, setError] = useState<{ title: string; message: string } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const fail = (message: string, title = 'Allenamento non avviato') => setError({ title, message })
  useEffect(() => {
    let cancelled = false
    // An own routine wins, also when asked by the id of the Hevy one it was copied from.
    const routine = load<OwnRoutine[]>('/api/own-routines')
      .catch(() => [])
      .then((own) => {
        const mine = Array.isArray(own)
          ? (own.find((r) => r.id === routineId) ?? own.find((r) => r.sourceHevyId === routineId))
          : undefined
        return mine ? toEdit(mine) : load<RoutineEdit>(`/api/routines/${encodeURIComponent(routineId)}`)
      })
    Promise.all([routine, load<ExerciseTemplate[]>('/api/exercise-templates'), load<LastSets[]>('/api/last-sets')])
      .then(([routine, templates, lastSets]) => {
        if (cancelled || readActive()) return
        const workout = startWorkout(
          routine,
          templates,
          withQueued(
            lastSets,
            readOutbox()
              .filter((p) => p.owner === owner && !p.path)
              .map((p) => p.body),
          ),
          crypto.randomUUID(),
        )
        if (!saveActive({ ...workout, owner })) fail(NOT_SAVED)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        if (!(e instanceof HttpError)) fail('Ghisa non risponde e sul telefono non c’è una copia di questa scheda.')
        else if (e.status !== 404) fail(e.message)
        else fail('Forse è stata eliminata, o il link è sbagliato.', 'Scheda non trovata')
      })
    return () => {
      cancelled = true
    }
  }, [routineId, owner, attempt])
  return error ? (
    <ErrorState
      title={error.title}
      message={error.message}
      back={{ to: '/schede', label: 'Torna alle schede' }}
      onRetry={() => {
        setError(null)
        setAttempt((n) => n + 1)
      }}
    />
  ) : (
    <p className="state" role="status">
      Preparo l&apos;allenamento…
    </p>
  )
}
