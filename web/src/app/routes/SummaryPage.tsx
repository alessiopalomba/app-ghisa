import { useLocation } from 'react-router-dom'
import { FoodRow } from '../../features/nutrition/components/FoodRow'
import { PhaseDueBanner } from '../../features/plan/components/PhaseDueBanner'
import { DailyCheckCard } from '../../features/today/components/DailyCheck'
import { FinishedCard } from '../../features/today/components/FinishedCard'
import { ReviewLink } from '../../features/today/components/ReviewLink'
import { WeekStrip } from '../../features/today/components/WeekStrip'
import { useIsAdmin } from '../../shared/api/AuthGate'
import type { Finished } from '../../shared/model/workout'
import { ImportCard } from '../../shared/ui/ImportCard'
import { ResumeCard } from '../../shared/ui/ResumeCard'
import { SetupRow } from '../../shared/ui/Setup'
import { TopSignal } from '../../shared/ui/Signals'
import { TodayPlan } from '../../shared/ui/TodayPlan'
import { PageTitle } from '../../shared/ui/ui'

/** «Oggi»: what to do now, from the top. The numbers and the full list of signals are in Progressi. */
export function SummaryPage() {
  const admin = useIsAdmin()
  const finished = (useLocation().state as { finished?: Finished } | null)?.finished
  const date = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <>
      <PageTitle title="Oggi" subtitle={date.charAt(0).toUpperCase() + date.slice(1)} />
      {finished && <FinishedCard key={finished.id} finished={finished} />}
      <ResumeCard />
      <SetupRow />
      {admin && <PhaseDueBanner />}
      <DailyCheckCard />
      <TodayPlan />
      <ReviewLink />
      <ImportCard />
      <FoodRow />
      <WeekStrip />
      <TopSignal />
    </>
  )
}
