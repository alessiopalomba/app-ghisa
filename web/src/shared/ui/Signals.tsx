import { Info, type LucideIcon, TrendingUp, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useIsAdmin } from '../api/AuthGate'
import { useApi } from '../hooks/useApi'
import { duePhase } from '../model/phaseRoutines'
import type { Plan, Signal, SignalLevel, Summary } from '../types/types'
import { Empty, Loaded } from './ui'

const LEVEL_LABEL: Record<SignalLevel, string> = { WARN: 'Da guardare', INFO: 'Da sapere', GOOD: 'Va bene' }
const LEVEL_ICON: Record<SignalLevel, LucideIcon> = { WARN: TriangleAlert, INFO: Info, GOOD: TrendingUp }

function SignalCard({ signal }: { signal: Signal }) {
  const Icon = LEVEL_ICON[signal.level]
  return (
    <li className={`signal signal-${signal.level.toLowerCase()}`}>
      <div className="signal-head">
        <span className="badge">
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="signal-tag">{LEVEL_LABEL[signal.level]}</span>
      </div>
      <h3>{signal.title}</h3>
      <p>{signal.detail}</p>
      {signal.templateId && (
        <Link className="link" to={`/esercizi/${signal.templateId}`}>
          Apri l'esercizio
        </Link>
      )}
      {(signal.code.startsWith('PHASE_') || signal.code.startsWith('PLAN_')) && (
        <Link className="link" to="/piano">
          Apri il piano
        </Link>
      )}
      {signal.code.startsWith('INJURY') && (
        <Link className="link" to="/infortuni">
          Apri gli infortuni
        </Link>
      )}
    </li>
  )
}

const IN_BANNER = ['PHASE_DUE', 'PLAN_DUE', 'PHASE_ENDING']

const keyOf = (signal: Signal) => `${signal.code}-${signal.title}`

/** On "Oggi": the one that matters most, and the way to the others. */
export function TopSignal() {
  const admin = useIsAdmin()
  const summary = useApi<Summary>('/api/summary')
  const plan = useApi<Plan>('/api/plans/active')
  if (summary.status !== 'ok' || !Array.isArray(summary.data.signals)) return null
  const { signals } = summary.data
  // What the banner above already asks is not said twice.
  const banner = admin && plan.status === 'ok' && Array.isArray(plan.data.phases) && !!duePhase(plan.data)
  const others = banner ? signals.filter((s) => !IN_BANNER.includes(s.code)) : signals
  const top = others.find((s) => s.level === 'WARN') ?? others[0]
  if (!top) return null
  return (
    <div className="stack">
      <h2 className="sr-only">Segnalazione</h2>
      <ul className="signals">
        <SignalCard signal={top} />
      </ul>
      {signals.length > 1 && (
        <Link className="btn btn-ghost" to="/panoramica">
          Vedi tutte ({signals.length})
        </Link>
      )}
    </div>
  )
}

export function AllSignals() {
  const summary = useApi<Summary>('/api/summary')
  return (
    <Loaded state={summary}>
      {({ signals = [], lastWorkoutOn }) =>
        signals.length === 0 ? (
          lastWorkoutOn && <Empty>Nessuna segnalazione: con i dati che ho non c'è niente da correggere.</Empty>
        ) : (
          <>
            <h2 className="sr-only">Segnalazioni</h2>
            <ul className="signals" aria-label="Segnalazioni">
              {signals.map((signal) => (
                <SignalCard key={keyOf(signal)} signal={signal} />
              ))}
            </ul>
            <p className="mute fineprint">
              Le segnalazioni seguono regole fisse sui tuoi dati, con soglie provvisorie: con pochi allenamenti vanno
              prese come spunti, non come verdetti.
            </p>
          </>
        )
      }
    </Loaded>
  )
}
