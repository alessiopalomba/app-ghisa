import { useIsAdmin } from '../api/AuthGate'
import { guidance } from '../model/nutrition'

export function Guidance() {
  const admin = useIsAdmin()
  return (
    <p className="mute fineprint">
      {guidance(admin)}
      {admin && (
        <>
          {' '}
          <a className="link" href="/privacy">
            Chi riceve i dati
          </a>
        </>
      )}
    </p>
  )
}
