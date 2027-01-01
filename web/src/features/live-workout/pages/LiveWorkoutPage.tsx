import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMe } from '../../../shared/api/AuthGate'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { isOwn, isUnderWay, readActive, saveActive, useActiveWorkout } from '../../../shared/offline/workoutStore'
import { PageTitle } from '../../../shared/ui/ui'

import { Live } from '../components/LiveWorkoutSession'
import { Start } from '../components/StartWorkout'

export function LiveWorkoutPage() {
  const { routineId = '' } = useParams()
  const owner = useMe()?.email ?? null
  const active = useActiveWorkout()
  const shown = useRef(false) // once a workout was on screen, its disappearing (ended here or in another tab) starts nothing
  const [ready, setReady] = useState(false)
  useEffect(() => {
    // Opened with nothing ticked: make it again, with today's numbers.
    const kept = readActive()
    if (kept && !isUnderWay(kept)) saveActive(null)
    setReady(true)
  }, [])
  if (!ready) return null
  if (!active) {
    if (!shown.current) return <Start routineId={routineId} />
    return (
      <>
        <p className="state" role="status">
          Questo allenamento è stato chiuso.
        </p>
        <Link className="btn" to="/">
          Torna a Oggi
        </Link>
      </>
    )
  }
  if (!isOwn(active, owner)) {
    return (
      <>
        <p className="state" role="status">
          Su questo telefono c&apos;è un allenamento iniziato da un altro account. Per tenerlo, esci e accedi con
          quell&apos;account.
        </p>
        <ConfirmAction
          label="Scartalo e inizia il tuo"
          icon={Trash2}
          confirm="Sì, scartalo"
          action={() => {
            shown.current = false
            saveActive(null)
          }}
          question="Butto via l'allenamento dell'altro account. Non si può recuperare."
        />
      </>
    )
  }
  if (active.routineId !== routineId) {
    return (
      <>
        <PageTitle title="Allenamento in corso" subtitle={`Hai già iniziato «${active.title}»`} />
        <Link className="btn" to={`/allenati/${active.routineId}`}>
          Riprendi
        </Link>
        <ConfirmAction
          label="Scartalo e inizia questo"
          icon={Trash2}
          confirm="Sì, scartalo"
          action={() => {
            saveActive(null)
          }}
          question={`Butto via «${active.title}». Non si può recuperare.`}
        />
      </>
    )
  }
  shown.current = true
  return <Live key={active.id} workout={active} />
}
