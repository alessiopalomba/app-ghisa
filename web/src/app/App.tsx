import { useEffect, useLayoutEffect, useRef } from 'react'
import { NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { ChatPage } from '../features/coach/pages/ChatPage'
import { ExercisePage } from '../features/exercises/pages/ExercisePage'
import { ExercisesPage } from '../features/exercises/pages/ExercisesPage'
import { MeasurementsPage } from '../features/history/pages/MeasurementsPage'
import { MusclesPage } from '../features/history/pages/MusclesPage'
import { OverviewPage } from '../features/history/pages/OverviewPage'
import { WorkoutPage } from '../features/history/pages/WorkoutPage'
import { WorkoutsPage } from '../features/history/pages/WorkoutsPage'
import { LiveWorkoutPage } from '../features/live-workout/pages/LiveWorkoutPage'
import { FoodPage } from '../features/nutrition/pages/FoodPage'
import { NutritionGoalPage } from '../features/nutrition/pages/NutritionGoalPage'
import { PlanPage } from '../features/plan/pages/PlanPage'
import { InjuriesPage } from '../features/profile/pages/InjuriesPage'
import { ProfilePage } from '../features/profile/pages/ProfilePage'
import { ArchivePage } from '../features/routines/pages/ArchivePage'
import { OwnRoutinePage } from '../features/routines/pages/OwnRoutinePage'
import { ProgramPage } from '../features/routines/pages/ProgramPage'
import { ProposeRoutinePage } from '../features/routines/pages/ProposeRoutinePage'
import { RoutinesPage } from '../features/routines/pages/RoutinesPage'
import { SupplementsPage } from '../features/supplements/pages/SupplementsPage'
import { MorningPage } from '../features/week/pages/MorningPage'
import { RunPage } from '../features/week/pages/RunPage'
import { WeekPage } from '../features/week/pages/WeekPage'
import { AdminOnly, useIsAdmin } from '../shared/api/AuthGate'
import { isInSection, SECTIONS, sectionOf } from '../shared/model/sections'
import { CoachIcon } from '../shared/ui/icons'
import { Brand } from './layout/Brand'
import { ErrorBoundary } from './layout/ErrorBoundary'
import { LinkedSheet } from './layout/LinkedSheet'
import { OfflineBanner } from './layout/OfflineBanner'
import { PageNav } from './layout/PageNav'
import { SendStatus } from './layout/SendStatus'
import { useSwipeTabs } from './layout/swipe'
import { TabBar } from './layout/TabBar'
import { useTableLabels } from './layout/tableLabels'
import { NotFoundPage } from './routes/NotFoundPage'
import { SetupPage } from './routes/SetupPage'
import { SummaryPage } from './routes/SummaryPage'

export function App() {
  const admin = useIsAdmin()
  useSwipeTabs()
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  // The guided setup takes the whole screen: no bars, only its own steps.
  const setup = pathname.startsWith('/guida')
  useTableLabels()
  // The colour of the whole page follows the section (styles/tokens.css).
  useEffect(() => {
    document.documentElement.dataset.section = sectionOf(pathname)?.to ?? '/'
  }, [pathname])
  // A page opened going forward starts at the top. Only a change of page counts: back, `#section` links and a
  // replaced query string stay where they are. Pages that scroll on purpose do it after this.
  const shown = useRef(pathname)
  useLayoutEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    if (navigationType !== 'POP' && !hash) window.scrollTo({ top: 0, left: 0 })
  }, [hash, navigationType, pathname])
  return (
    <>
      {!setup && (
        <nav className="nav" aria-label="Sezioni">
          <Brand />
          <div className="nav-links">
            {SECTIONS.map((section) => (
              <NavLink key={section.to} to={section.to} className={isInSection(section, pathname) ? 'active' : ''}>
                <section.icon size={16} aria-hidden="true" />
                <span>{section.label}</span>
              </NavLink>
            ))}
          </div>
          {/* Not on the workout screen: there nothing must take the thumb away. */}
          {admin && !pathname.startsWith('/allenati/') && (
            <NavLink to="/chiedi" className="btn btn-ghost ask">
              <CoachIcon size={16} aria-hidden="true" />
              Chiedi al coach
            </NavLink>
          )}
        </nav>
      )}
      <OfflineBanner />
      <main className={setup ? 'main setup' : 'main'}>
        {!setup && <PageNav />}
        <SendStatus />
        <ErrorBoundary key={pathname}>
          <Routes>
            <Route path="/" element={<SummaryPage />} />
            <Route path="/guida/:passo?" element={<SetupPage />} />
            <Route path="/panoramica" element={<OverviewPage />} />
            <Route path="/allenamenti" element={<WorkoutsPage />} />
            <Route path="/allenamenti/:id" element={<WorkoutPage />} />
            <Route path="/allenati/:routineId" element={<LiveWorkoutPage />} />
            <Route path="/esercizi" element={<ExercisesPage />} />
            <Route path="/esercizi/:templateId" element={<ExercisePage />} />
            <Route path="/muscoli" element={<MusclesPage />} />
            <Route path="/piano" element={<PlanPage />} />
            <Route path="/piano/settimana" element={<WeekPage />} />
            <Route path="/mattino" element={<MorningPage />} />
            <Route path="/corsa" element={<RunPage />} />
            <Route path="/schede" element={<RoutinesPage />} />
            <Route path="/schede/archivio" element={<ArchivePage />} />
            <Route
              path="/schede/nuova"
              element={
                <AdminOnly title="Nuova scheda con il coach">
                  <ProposeRoutinePage />
                </AdminOnly>
              }
            />
            <Route
              path="/schede/programma"
              element={
                <AdminOnly title="Nuovo programma con il coach">
                  <ProgramPage />
                </AdminOnly>
              }
            />
            <Route path="/schede/mie/:id" element={<OwnRoutinePage />} />
            <Route
              path="/corpo"
              element={
                <AdminOnly title="Corpo">
                  <MeasurementsPage />
                </AdminOnly>
              }
            />
            <Route path="/cibo" element={<FoodPage />} />
            <Route path="/cibo/obiettivo" element={<NutritionGoalPage />} />
            <Route path="/cibo/integratori" element={<SupplementsPage />} />
            <Route path="/infortuni" element={<InjuriesPage />} />
            <Route path="/profilo" element={<ProfilePage />} />
            <Route
              path="/chiedi"
              element={
                <AdminOnly title="Chiedi al coach">
                  <ChatPage />
                </AdminOnly>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {!setup && <TabBar />}
      <LinkedSheet />
    </>
  )
}
