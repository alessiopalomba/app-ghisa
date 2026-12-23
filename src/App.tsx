import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { ExercisePage } from './pages/ExercisePage'
import { ExercisesPage } from './pages/ExercisesPage'
import { MeasurementsPage } from './pages/MeasurementsPage'
import { MusclesPage } from './pages/MusclesPage'
import { OverviewPage } from './pages/OverviewPage'
import { RoutinesPage } from './pages/RoutinesPage'
import { WorkoutPage } from './pages/WorkoutPage'
import { WorkoutsPage } from './pages/WorkoutsPage'

export const SECTIONS = [
  { to: '/', label: 'Panoramica' },
  { to: '/allenamenti', label: 'Allenamenti' },
  { to: '/esercizi', label: 'Esercizi' },
  { to: '/muscoli', label: 'Muscoli' },
  { to: '/schede', label: 'Schede' },
  { to: '/corpo', label: 'Corpo' },
]

export function App() {
  return (
    <>
      <nav className="nav" aria-label="Sezioni">
        <span className="brand">HEVY INSIGHTS</span>
        <div className="nav-links">
          {SECTIONS.map((section) => (
            <NavLink key={section.to} to={section.to} end={section.to === '/'}>{section.label}</NavLink>
          ))}
        </div>
      </nav>
      <main className="main">
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/allenamenti" element={<WorkoutsPage />} />
          <Route path="/allenamenti/:id" element={<WorkoutPage />} />
          <Route path="/esercizi" element={<ExercisesPage />} />
          <Route path="/esercizi/:templateId" element={<ExercisePage />} />
          <Route path="/muscoli" element={<MusclesPage />} />
          <Route path="/schede" element={<RoutinesPage />} />
          <Route path="/corpo" element={<MeasurementsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}