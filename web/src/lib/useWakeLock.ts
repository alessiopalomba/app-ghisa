import { useEffect } from 'react'

/** Keeps the screen on while the page is visible, where the browser allows it; the lock is lost whenever the page is hidden. */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let gone = false
    const hold = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock
        ?.request('screen')
        .then((taken) => {
          if (gone) void taken.release()
          else lock = taken
        })
        .catch(() => {}) // refused (battery saver): the screen locks as usual
    }
    hold()
    document.addEventListener('visibilitychange', hold)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', hold)
      void lock?.release()
    }
  }, [])
}
