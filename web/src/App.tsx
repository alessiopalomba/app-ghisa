import { Sparkles } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { AdminOnly, useIsAdmin } from './components/AuthGate'
import { ErrorBoundary } from './components/ErrorBoundary'
import { LinkedSheet } from './components/LinkedSheet'
import { OfflineBanner } from './components/OfflineBanner'
import { PageNav } from './components/PageNav'
import { SendStatus } from './components/SendStatus'
import { TabBar } from './components/TabBar'
import { isInSection, SECTIONS, sectionOf } from './lib/sections'
import { useSwipeTabs } from './lib/swipe'
import { useTableLabels } from './lib/tableLabels'
import { ArchivePage } from './pages/ArchivePage'
import { ChatPage } from './pages/ChatPage'
import { ExercisePage } from './pages/ExercisePage'
import { ExercisesPage } from './pages/ExercisesPage'
import { FoodPage } from './pages/FoodPage'
import { InjuriesPage } from './pages/InjuriesPage'
import { LiveWorkoutPage } from './pages/LiveWorkoutPage'
import { MeasurementsPage } from './pages/MeasurementsPage'
import { MorningPage } from './pages/MorningPage'
import { MusclesPage } from './pages/MusclesPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { NutritionGoalPage } from './pages/NutritionGoalPage'
import { OverviewPage } from './pages/OverviewPage'
import { OwnRoutinePage } from './pages/OwnRoutinePage'
import { PlanPage } from './pages/PlanPage'
import { ProfilePage } from './pages/ProfilePage'
import { ProgramPage } from './pages/ProgramPage'
import { ProposeRoutinePage } from './pages/ProposeRoutinePage'
import { RoutineEditorPage } from './pages/RoutineEditorPage'
import { RoutinesPage } from './pages/RoutinesPage'
import { RunPage } from './pages/RunPage'
import { SetupPage } from './pages/SetupPage'
import { SummaryPage } from './pages/SummaryPage'
import { SupplementsPage } from './pages/SupplementsPage'
import { WeekPage } from './pages/WeekPage'
import { WorkoutPage } from './pages/WorkoutPage'
import { WorkoutsPage } from './pages/WorkoutsPage'

export function App() {
  const admin = useIsAdmin()
  useSwipeTabs()
  const { pathname } = useLocation()
  // The guided setup takes the whole screen: no bars, only its own steps.
  const setup = pathname.startsWith('/guida')
  useTableLabels()
  // The colour of the whole page follows the section (styles.css).
  useEffect(() => {
    document.documentElement.dataset.section = sectionOf(pathname)?.to ?? '/'
  }, [pathname])
  return (
    <>
      {!setup && (
        <nav className="nav" aria-label="Sezioni">
          <span className="brand">GHISA</span>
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
              <Sparkles size={16} aria-hidden="true" />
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
                <AdminOnly title="Nuova scheda con Claude">
                  <ProposeRoutinePage />
                </AdminOnly>
              }
            />
            <Route
              path="/schede/programma"
              element={
                <AdminOnly title="Nuovo programma con Claude">
                  <ProgramPage />
                </AdminOnly>
              }
            />
            <Route
              path="/schede/:id/modifica"
              element={
                <AdminOnly title="Modifica scheda">
                  <RoutineEditorPage />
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
                <AdminOnly title="Chiedi a Claude">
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
