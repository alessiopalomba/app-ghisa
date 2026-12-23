import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { ChatPage } from './pages/ChatPage'
import { ExercisePage } from './pages/ExercisePage'
import { ExercisesPage } from './pages/ExercisesPage'
import { MeasurementsPage } from './pages/MeasurementsPage'
import { MusclesPage } from './pages/MusclesPage'
import { InjuriesPage } from './pages/InjuriesPage'
import { OverviewPage } from './pages/OverviewPage'
import { RoutinesPage } from './pages/RoutinesPage'
import { SummaryPage } from './pages/SummaryPage'
import { WorkoutPage } from './pages/WorkoutPage'
import { WorkoutsPage } from './pages/WorkoutsPage'

export const SECTIONS = [
  { to: '/', label: 'Oggi' },
  { to: '/panoramica', label: 'Panoramica' },
  { to: '/allenamenti', label: 'Allenamenti' },
  { to: '/esercizi', label: 'Esercizi' },
  { to: '/muscoli', label: 'Muscoli' },
  { to: '/schede', label: 'Schede' },
  { to: '/corpo', label: 'Corpo' },
  { to: '/infortuni', label: 'Infortuni' },
  { to: '/chiedi', label: 'Chiedi a Claude' },
]

export function App() {
  return (
    <>
      <nav className="nav" aria-label="Sezioni">
        <span className="brand">GHISA</span>
        <div className="nav-links">
          {SECTIONS.map((section) => (
            <NavLink key={section.to} to={section.to} end={section.to === '/'}>{section.label}</NavLink>
          ))}
        </div>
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
          <Route path="/schede" element={<RoutinesPage />} />
          <Route path="/corpo" element={<MeasurementsPage />} />
          <Route path="/infortuni" element={<InjuriesPage />} />
          <Route path="/chiedi" element={<ChatPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}