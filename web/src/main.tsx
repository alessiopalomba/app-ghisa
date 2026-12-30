import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { AuthGate } from './components/AuthGate'
import { startKeepingOffline } from './lib/keepOffline'
import { markWorkout } from './lib/offlineCopy'
import { isUnderWay, readActive } from './lib/workoutStore'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthGate>
        <App />
      </AuthGate>
    </BrowserRouter>
  </StrictMode>,
)

// Ask the browser not to throw away what is kept on the phone when space runs short.
void navigator.storage?.persist?.()
startKeepingOffline()
void markWorkout(isUnderWay(readActive()))
// Not in development: the worker would serve old pages while working on them.
if (import.meta.env.PROD) void navigator.serviceWorker?.register('/sw.js')
