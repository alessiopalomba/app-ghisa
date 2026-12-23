import { Activity, CalendarDays, CalendarRange, ClipboardList, Dumbbell, HeartPulse, LayoutDashboard, Ruler, Sparkles, Sun, type LucideIcon } from 'lucide-react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { LogoutButton } from './components/AuthGate'
import { ThemeToggle } from './components/ThemeToggle'
import { ChatPage } from './pages/ChatPage'
import { ExercisePage } from './pages/ExercisePage'
import { ExercisesPage } from './pages/ExercisesPage'
import { MeasurementsPage } from './pages/MeasurementsPage'
import { MusclesPage } from './pages/MusclesPage'
import { InjuriesPage } from './pages/InjuriesPage'
import { OverviewPage } from './pages/OverviewPage'
import { PlanPage } from './pages/PlanPage'
import { ProgramPage } from './pages/ProgramPage'
import { ProposeRoutinePage } from './pages/ProposeRoutinePage'
import { RoutineEditorPage } from './pages/RoutineEditorPage'
import { RoutinesPage } from './pages/RoutinesPage'
import { SummaryPage } from './pages/SummaryPage'
import { WorkoutPage } from './pages/WorkoutPage'
import { WorkoutsPage } from './pages/WorkoutsPage'

export const SECTIONS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Oggi', icon: Sun },
  { to: '/panoramica', label: 'Panoramica', icon: LayoutDashboard },
  { to: '/allenamenti', label: 'Allenamenti', icon: CalendarDays },
  { to: '/esercizi', label: 'Esercizi', icon: Dumbbell },
  { to: '/muscoli', label: 'Muscoli', icon: Activity },
  { to: '/piano', label: 'Piano', icon: CalendarRange },
  { to: '/schede', label: 'Schede', icon: ClipboardList },
  { to: '/corpo', label: 'Corpo', icon: Ruler },
  { to: '/infortuni', label: 'Infortuni', icon: HeartPulse },
  { to: '/chiedi', label: 'Chiedi a Claude', icon: Sparkles },
]

export function App() {
  return (
    <>
      <nav className="nav" aria-label="Sezioni">
        <span className="brand">GHISA</span>
        <div className="nav-links">
          {SECTIONS.map((section) => (
            <NavLink key={section.to} to={section.to} end={section.to === '/'}>
              <section.icon size={16} aria-hidden="true" />
              <span>{section.label}</span>
            </NavLink>
          ))}
        </div>
        <ThemeToggle />
        <LogoutButton />
      </nav>
      <main className="main">
        <Routes>
          <Route path="/" element={<SummaryPage />} />
          <Route path="/panoramica" element={<OverviewPage />} />
          <Route path="/allenamenti" element={<WorkoutsPage />} />
          <Route path="/allenamenti/:id" element={<WorkoutPage />} />
          <Route path="/esercizi" element={<ExercisesPage />} />
          <Route path="/esercizi/:templateId" element={<ExercisePage />} />
          <Route path="/muscoli" element={<MusclesPage />} />
          <Route path="/piano" element={<PlanPage />} />
          <Route path="/schede" element={<RoutinesPage />} />
          <Route path="/schede/nuova" element={<ProposeRoutinePage />} />
          <Route path="/schede/programma" element={<ProgramPage />} />
          <Route path="/schede/:id/modifica" element={<RoutineEditorPage />} />
          <Route path="/corpo" element={<MeasurementsPage />} />
          <Route path="/infortuni" element={<InjuriesPage />} />
          <Route path="/chiedi" element={<ChatPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}