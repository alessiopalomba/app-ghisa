import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { invalidateApi } from '../../shared/hooks/useApi'

/** Says so when the phone has no connection, instead of leaving every page with its own error; going back online reloads what is shown. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  useEffect(() => {
    const down = () => setOffline(true)
    const up = () => {
      setOffline(false)
      invalidateApi()
    }
    window.addEventListener('offline', down)
    window.addEventListener('online', up)
    return () => {
      window.removeEventListener('offline', down)
      window.removeEventListener('online', up)
    }
  }, [])
  if (!offline) return null
  return (
    <div className="offline-banner" role="status">
      <WifiOff size={16} aria-hidden="true" />
      <span>Sei offline: vedi gli ultimi dati caricati.</span>
      <button
        type="button"
        onClick={() => {
          if (navigator.onLine) {
            setOffline(false)
            invalidateApi()
          }
        }}
      >
        Riprova
      </button>
    </div>
  )
}
