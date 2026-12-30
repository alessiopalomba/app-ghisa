import { Info, type LucideIcon, TrendingUp, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useIsAdmin } from '../components/AuthGate'
import { PhaseDueBanner } from '../components/PhaseDueBanner'
import { ResumeCard } from '../components/ResumeCard'
import { TodayCard } from '../components/TodayCard'
import { TodayPlan } from '../components/TodayPlan'
import { Empty, Kpi, Loaded, PageTitle } from '../components/ui'
import { WeekStrip } from '../components/WeekStrip'
import { formatDateCompact, formatDaysAgo } from '../lib/format'
import type { Signal, SignalLevel, Summary } from '../lib/types'
import { useApi } from '../lib/useApi'
import { CoachPanel } from './CoachPanel'

const LEVEL_LABEL: Record<SignalLevel, string> = { WARN: 'Da guardare', INFO: 'Da sapere', GOOD: 'Va bene' }
const LEVEL_ICON: Record<SignalLevel, LucideIcon> = { WARN: TriangleAlert, INFO: Info, GOOD: TrendingUp }

export function SignalCard({ signal }: { signal: Signal }) {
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

export function SummaryPage() {
  const summary = useApi<Summary>('/api/summary')
  const admin = useIsAdmin()
  return (
    <>
      <PageTitle title="Oggi" subtitle="A che punto sei e cosa guardare" />
      {admin && <PhaseDueBanner />}
      <ResumeCard />
      <TodayPlan />
      <TodayCard />
      <WeekStrip />
      <Loaded state={summary}>
        {(data) => (
          <>
            {/* Someone new has nothing to count yet: no empty tiles. */}
            {data.lastWorkoutOn && (
              <div className="kpis">
                <Kpi
                  label="Ultimo allenamento"
                  value={formatDateCompact(data.lastWorkoutOn)}
                  hint={data.daysSinceLastWorkout == null ? undefined : formatDaysAgo(data.daysSinceLastWorkout)}
                />
                <Kpi
                  label="Da guardare"
                  value={String(data.signals.filter((s) => s.level === 'WARN').length)}
                  hint={`su ${data.signals.length} segnalazioni`}
                />
              </div>
            )}
            {data.signals.length === 0 ? (
              data.lastWorkoutOn && <Empty>Nessuna segnalazione: con i dati che ho non c'è niente da correggere.</Empty>
            ) : (
              <ul className="signals">
                {data.signals.map((signal) => (
                  <SignalCard key={`${signal.code}-${signal.title}`} signal={signal} />
                ))}
              </ul>
            )}
            {admin && <CoachPanel />}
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
