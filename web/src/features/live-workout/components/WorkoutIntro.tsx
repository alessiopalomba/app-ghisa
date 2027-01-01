import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { readFlag, writeFlag } from '../../../shared/model/setup'

/** Set once the words have been seen: closed by hand, or a workout finished on this phone. */
const HOWTO_KEY = 'ghisa.live.howto'

export const markHowtoSeen = () => writeFlag(HOWTO_KEY, 'seen')

/** The words of the workout screen explained (open until closed or a first workout is done) and the warm-up line. */
export function WorkoutIntro({ seconds, metres }: { seconds: boolean; metres: boolean }) {
  const [open] = useState(() => readFlag(HOWTO_KEY) === null)
  return (
    <>
      <details
        className="live-howto"
        open={open}
        onToggle={(e) => {
          if (!e.currentTarget.open) markHowtoSeen()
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
          {seconds && (
            <>
              <dt>s</dt>
              <dd>Secondi: quanto dura la serie.</dd>
            </>
          )}
          {metres && (
            <>
              <dt>m</dt>
              <dd>Metri: la distanza della serie.</dd>
            </>
          )}
          <dt>Recupero</dt>
          <dd>La pausa prima della serie dopo: il conto alla rovescia parte con la spunta.</dd>
        </dl>
      </details>
      <p className="live-intro">Prima di iniziare scaldati: un po’ di movimento e qualche ripetizione leggera.</p>
    </>
  )
}
