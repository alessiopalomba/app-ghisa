import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthGate } from '../shared/api/AuthGate'
import { startKeepingOffline } from '../shared/offline/keepOffline'
import { markWorkout } from '../shared/offline/offlineCopy'
import { isUnderWay, readActive } from '../shared/offline/workoutStore'
import { App } from './App'
import '../styles.css'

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
