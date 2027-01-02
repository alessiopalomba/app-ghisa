import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FoodRow } from '../../features/nutrition/components/FoodRow'
import { PhaseDueBanner } from '../../features/plan/components/PhaseDueBanner'
import { DailyCheckCard } from '../../features/today/components/DailyCheck'
import { FinishedCard } from '../../features/today/components/FinishedCard'
import { ReviewLink } from '../../features/today/components/ReviewLink'
import { WeekStrip } from '../../features/today/components/WeekStrip'
import { useIsAdmin } from '../../shared/api/AuthGate'
import { useFinished, useJustFinished } from '../../shared/hooks/useFinished'
import { ImportCard } from '../../shared/ui/ImportCard'
import { ResumeCard } from '../../shared/ui/ResumeCard'
import { SetupRow } from '../../shared/ui/Setup'
import { TopSignal } from '../../shared/ui/Signals'
import { TodayPlan } from '../../shared/ui/TodayPlan'
import { PageTitle } from '../../shared/ui/ui'

/** «Oggi»: what to do now, from the top. The numbers and the full list of signals are in Progressi. */
export function SummaryPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const admin = useIsAdmin()
  const finished = useFinished()
  const justFinished = useJustFinished()
  useEffect(() => {
    const state = location.state as { saved?: boolean } | null
    if (justFinished && state?.saved) navigate(location.pathname, { replace: true, state: null })
  }, [justFinished, location.pathname, location.state, navigate])
  const date = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <>
      <PageTitle title="Oggi" subtitle={date.charAt(0).toUpperCase() + date.slice(1)} />
      {finished && <FinishedCard key={finished.id} finished={finished} focus={justFinished} />}
      <ResumeCard />
      <SetupRow />
      {admin && <PhaseDueBanner />}
      <TodayPlan />
      <DailyCheckCard />
      <ReviewLink />
      <ImportCard compact />
      <FoodRow />
      <WeekStrip />
      <TopSignal />
    </>
  )
}
