import { UserX } from 'lucide-react'
import { forgetPersonalData } from '../lib/offlineCopy'
import { hasUnsent } from '../lib/workoutStore'
import { useMe } from './AuthGate'
import { ConfirmAction } from './ConfirmAction'
import { Panel } from './ui'

/** Deleting one's own account, on Profilo. Not there without a login; the administrator's cannot be deleted. */
export function DeleteAccount() {
  const me = useMe()
  if (!me?.login) return null
  const done = () => {
    forgetPersonalData(me.email)
    window.location.assign('/')
  }
  return (
    <Panel title="Il tuo account">
      <p className="mute">
        {me.email}.{' '}
        <a className="link" href="/privacy">
          Quali dati tiene Ghisa
        </a>
      </p>
      {me.role === 'ADMIN' ? (
        <p className="mute">
          L&apos;account dell&apos;amministratore non si può cancellare: possiede i dati importati da Hevy.
        </p>
      ) : (
        <ConfirmAction
          method="DELETE"
          path="/api/account"
          icon={UserX}
          label="Cancella l'account"
          confirm="Sì, cancella tutto"
          onDone={done}
          question={`${hasUnsent(me.email) ? 'Hai un allenamento non ancora inviato: lo perdi. ' : ''}Cancello il tuo account e tutti i tuoi dati: allenamenti, schede, cibo, integratori, profilo, infortuni. Non si può recuperare.`}
        />
      )}
    </Panel>
  )
}
