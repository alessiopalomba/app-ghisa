import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

/** The way out of the pages opened from «Oggi». */
export function BackToToday() {
  return (
    <Link className="link back-link" to="/">
      <ChevronLeft size={18} aria-hidden="true" />
      Torna a Oggi
    </Link>
  )
}
