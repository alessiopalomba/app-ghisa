import { ChevronLeft } from 'lucide-react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useIsAdmin } from '../../shared/api/AuthGate'
import { confirmLeave } from '../../shared/hooks/unsaved'
import { isTopPage, sectionOf } from '../../shared/model/sections'

/**
 * A button, not a link: going back in the history asks about unsaved forms by itself (lib/unsaved), once. It goes back only
 * inside the app (the router numbers its entries); a page opened directly is replaced by the one it belongs to.
 */
function Back({ to }: { to: string }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const back = () => {
    if (((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0) navigate(-1)
    else if (confirmLeave()) navigate(to, { replace: true })
  }
  return (
    // On the workout screen the sticky header is the exercise's: there it scrolls away.
    <button
      type="button"
      className={pathname.startsWith('/allenati/') ? 'link back-link' : 'link back-link stuck'}
      onClick={back}
    >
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
  // The view the page hangs from (an exercise from Esercizi), else its section.
  const parent = section?.views
    ?.filter((v) => pathname.startsWith(`${v.to}/`))
    .sort((a, b) => b.to.length - a.to.length)
  if (!isTopPage(pathname)) return <Back to={parent?.[0]?.to ?? section?.to ?? '/'} />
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
