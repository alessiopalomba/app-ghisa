import { Link } from 'react-router-dom'
import { PageTitle } from '../../shared/ui/ui'

export function NotFoundPage() {
  return (
    <>
      <PageTitle title="Pagina non trovata" subtitle="Questo indirizzo non esiste" />
      <section className="panel notice">
        <p className="mute">Forse il link è vecchio o è stato scritto male.</p>
        <div className="form-actions">
          <Link className="btn" to="/">
            Vai a Oggi
          </Link>
        </div>
      </section>
    </>
  )
}
