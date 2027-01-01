import { useEffect, useState } from 'react'
import { todayIso } from '../../../shared/format/format'

/** Today's date, also when the app stays open (or asleep) past midnight. */
export function useToday(): string {
  const [today, setToday] = useState(todayIso)
  useEffect(() => {
    const check = () => setToday(todayIso())
    const timer = window.setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}
