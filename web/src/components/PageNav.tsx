import { ChevronLeft } from 'lucide-react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { isTopPage, sectionOf } from '../lib/sections'
import { confirmLeave } from '../lib/unsaved'
import { useIsAdmin } from './AuthGate'

/** A button, not a link: going back in the history asks about unsaved forms by itself (lib/unsaved), once. */
function Back({ to }: { to: string }) {
  const navigate = useNavigate()
  const { key } = useLocation()
  const back = () => {
    if (key !== 'default') navigate(-1)
    else if (confirmLeave()) navigate(to)
  }
  return (
    <button type="button" className="link back-link" onClick={back}>
      <ChevronLeft size={18} aria-hidden="true" />
      Indietro
    </button>
  )
}

/** Above every page: the views of its section, or on a sub-page the way back to where one came from. */
export function PageNav() {
  const { pathname } = useLocation()
  const admin = useIsAdmin()
  const section = sectionOf(pathname)
  if (!isTopPage(pathname)) return <Back to={section?.to ?? '/'} />
  const views = section?.views?.filter((view) => admin || !view.admin)
  if (!views) return null
  return (
    <nav className="chips views" aria-label={`Viste di ${section!.label}`}>
      {views.map((view) => (
        <NavLink key={view.to} to={view.to} className="chip" end>
          {view.label}
        </NavLink>
      ))}
    </nav>
  )
}
