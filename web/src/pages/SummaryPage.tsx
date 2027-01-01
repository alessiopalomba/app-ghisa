import { useIsAdmin } from '../components/AuthGate'
import { DailyCheckCard } from '../components/DailyCheck'
import { FoodRow } from '../components/FoodRow'
import { ImportCard } from '../components/ImportCard'
import { PhaseDueBanner } from '../components/PhaseDueBanner'
import { ResumeCard } from '../components/ResumeCard'
import { ReviewLink } from '../components/ReviewLink'
import { SetupRow } from '../components/Setup'
import { TopSignal } from '../components/Signals'
import { TodayPlan } from '../components/TodayPlan'
import { PageTitle } from '../components/ui'
import { WeekStrip } from '../components/WeekStrip'

/** «Oggi»: what to do now, from the top. The numbers and the full list of signals are in Progressi. */
export function SummaryPage() {
  const admin = useIsAdmin()
  const date = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <>
      <PageTitle title="Oggi" subtitle={date.charAt(0).toUpperCase() + date.slice(1)} />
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
