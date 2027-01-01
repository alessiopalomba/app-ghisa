import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { readFlag, writeFlag } from '../../../shared/model/setup'

/** The id of the first workout started on this phone, or "closed". */
const HOWTO_KEY = 'ghisa.live.howto'

/** The words of the workout screen explained (open during the first workout on this phone) and the warm-up line. */
export function WorkoutIntro({ workoutId, started }: { workoutId: string; started: boolean }) {
  const [open] = useState(() => [null, workoutId].includes(readFlag(HOWTO_KEY)))
  useEffect(() => {
    if (started && readFlag(HOWTO_KEY) === null) writeFlag(HOWTO_KEY, workoutId)
  }, [started, workoutId])
  return (
    <>
      <details
        className="live-howto"
        open={open}
        onToggle={(e) => {
          if (!e.currentTarget.open) writeFlag(HOWTO_KEY, 'closed')
        }}
      >
        <summary>
          Come si legge
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <dl>
          <dt>Serie</dt>
          <dd>Un gruppo di ripetizioni fatte di fila. Quando l’hai finita, tocca la spunta.</dd>
          <dt>Ripetizioni (rip.)</dt>
          <dd>Quante volte fai il movimento in una serie.</dd>
          <dt>Kg</dt>
          <dd>Il peso che usi in quella serie.</dd>
          <dt>Recupero</dt>
          <dd>La pausa prima della serie dopo: il conto alla rovescia parte con la spunta.</dd>
        </dl>
      </details>
      <p className="live-intro">Prima di iniziare scaldati: un po’ di movimento e qualche ripetizione leggera.</p>
    </>
  )
}
