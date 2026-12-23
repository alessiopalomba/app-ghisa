import { Link } from 'react-router-dom'
import { Empty, Kpi, Loaded, PageTitle } from '../components/ui'
import { CoachPanel } from './CoachPanel'
import { formatDate } from '../lib/format'
import type { Signal, SignalLevel, Summary } from '../lib/types'
import { useApi } from '../lib/useApi'

const LEVEL_LABEL: Record<SignalLevel, string> = { WARN: 'Da guardare', INFO: 'Da sapere', GOOD: 'Va bene' }

export function SignalCard({ signal }: { signal: Signal }) {
  return (
    <li className={`signal signal-${signal.level.toLowerCase()}`}>
      <span className="signal-tag">{LEVEL_LABEL[signal.level]}</span>
      <h3>{signal.title}</h3>
      <p>{signal.detail}</p>
      {signal.templateId && <Link className="link" to={`/esercizi/${signal.templateId}`}>Apri l'esercizio</Link>}
      {signal.code.startsWith('INJURY') && <Link className="link" to="/infortuni">Apri gli infortuni</Link>}
    </li>
  )
}

export function SummaryPage() {
  const summary = useApi<Summary>('/api/summary')
  return (
    <>
      <PageTitle title="Oggi" subtitle="A che punto sei e cosa guardare" />
      <Loaded state={summary}>
        {(data) => (
          <>
            <div className="kpis">
              <Kpi label="Ultimo allenamento" value={data.lastWorkoutOn ? formatDate(data.lastWorkoutOn) : '–'}
                hint={data.daysSinceLastWorkout == null ? undefined : `${data.daysSinceLastWorkout} giorni fa`} />
              <Kpi label="Da guardare" value={String(data.signals.filter((s) => s.level === 'WARN').length)}
                hint={`su ${data.signals.length} segnalazioni`} />
            </div>
            {data.signals.length === 0 ? (
              <Empty>Nessuna segnalazione: con i dati che ho non c'è niente da correggere.</Empty>
            ) : (
              <ul className="signals">
                {data.signals.map((signal) => <SignalCard key={`${signal.code}-${signal.title}`} signal={signal} />)}
              </ul>
            )}
            <CoachPanel />
            <p className="mute fineprint">
              Le segnalazioni seguono regole fisse sui tuoi dati, con soglie provvisorie: con pochi allenamenti vanno
              prese come spunti, non come verdetti.
            </p>
          </>
        )}
      </Loaded>
    </>
  )
}
