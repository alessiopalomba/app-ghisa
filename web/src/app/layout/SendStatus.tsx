import { Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useMe } from '../../shared/api/AuthGate'
import { ConfirmAction } from '../../shared/feedback/ConfirmAction'
import { formatDate } from '../../shared/format/format'
import { useFinished } from '../../shared/hooks/useFinished'
import { keepOffline } from '../../shared/offline/keepOffline'
import { mark, type SendResult, sendWorkouts } from '../../shared/offline/sendWorkouts'
import { clearFinished, readOutbox, saveOutbox, useOutbox } from '../../shared/offline/workoutStore'

const RETRY_MS = 30_000

function waitingText(waiting: { path?: string }[]): string {
  const [n, workouts] = [waiting.length, waiting.every((p) => !p.path)]
  if (n === 1) return workouts ? 'Allenamento salvato sul telefono, da inviare.' : 'Salvato sul telefono, da inviare.'
  return `${n} ${workouts ? 'allenamenti salvati' : 'registrazioni salvate'} sul telefono, da inviare.`
}

/** Sends what is queued (at start, when the network or the app comes back, every half minute) and says where it stands. */
export function SendStatus() {
  const owner = useMe()?.email ?? null
  // The card after a workout already says how it went.
  const finished = useFinished()
  const outbox = useOutbox().filter((p) => p.owner === owner) // another account's stay on the phone, unseen
  const waiting = outbox.filter((p) => !p.error).length
  const [result, setResult] = useState<SendResult>({ sent: 0, workouts: 0, workoutIds: [], needsLogin: false })
  const send = useCallback(() => {
    void sendWorkouts().then((sent) => {
      setResult(sent)
      if (sent.sent > 0) void keepOffline() // the copy of "last time" now includes it
    })
  }, [])

  useEffect(() => {
    if (waiting === 0) return
    send()
    const visible = () => {
      if (document.visibilityState === 'visible') send()
    }
    window.addEventListener('online', send)
    document.addEventListener('visibilitychange', visible)
    const timer = window.setInterval(send, RETRY_MS)
    return () => {
      window.removeEventListener('online', send)
      document.removeEventListener('visibilitychange', visible)
      window.clearInterval(timer)
    }
  }, [waiting, send])

  return (
    <>
      {/* Not when all that waits is what the card is about. A login to renew is always said. */}
      {waiting > 0 && (result.needsLogin || !outbox.every((p) => p.error || p.id === finished?.id)) && (
        <div className="state send-status" role="status">
          <p>{waitingText(outbox.filter((p) => !p.error))}</p>
          {result.needsLogin ? (
            <>
              <p>La sessione è scaduta: accedi per inviare.</p>
              <a className="btn" href="/api/auth/google">
                Accedi con Google
              </a>
            </>
          ) : (
            <button className="btn btn-ghost" type="button" onClick={send}>
              Invia ora
            </button>
          )}
        </div>
      )}
      {/* Runs and the morning routine say it on their own page: one message is enough. */}
      {waiting === 0 && result.workouts > 0 && (!finished || result.workoutIds.some((id) => id !== finished.id)) && (
        <p className="state state-ok" role="status">
          Allenamento inviato.
        </p>
      )}
      {outbox
        .filter((p) => p.error)
        .map((item) => (
          <div className="state state-error send-status" role="alert" key={item.id}>
            <p>
              Non inviato: «{item.body.title}»{item.body.startTime && ` del ${formatDate(item.body.startTime)}`}.{' '}
              {item.error} Resta salvato sul telefono.
            </p>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                mark(item, undefined)
              }}
            >
              Riprova
            </button>
            <ConfirmAction
              label={item.path ? 'Elimina' : 'Elimina allenamento'}
              icon={Trash2}
              confirm="Sì, eliminalo"
              question="Lo elimino dal telefono. Non si può recuperare."
              action={() => {
                saveOutbox(readOutbox().filter((p) => p.id !== item.id || p.owner !== item.owner))
                clearFinished(item.id, item.owner)
              }}
            />
          </div>
        ))}
    </>
  )
}
